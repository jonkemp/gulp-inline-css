const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const acorn = require('acorn');
const { createFileCoverage } = require('istanbul-lib-coverage');

const source = 'index.js';
const floor = { covered: 35, total: 38 }; // master at e696576, before migration
const git = (...args) => execFileSync('git', ['--literal-pathspecs', ...args], { encoding: 'utf8' }).trimEnd();

function comparison(event, payload, head = git('rev-parse', 'HEAD')) {
    const commit = sha => {
        assert.match(sha, /^[0-9a-f]{40}$/);
        return git('rev-parse', '--verify', '--quiet', sha + '^{commit}');
    };
    assert.equal(git('rev-parse', '--is-shallow-repository'), 'false', 'Fetch full history for coverage');
    assert.equal(commit(head), git('rev-parse', 'HEAD'), 'Wrong candidate checkout');
    if (event === 'pull_request') {
        return git('merge-base', head, commit(payload.pull_request.base.sha));
    }
    if (event === 'push') {
        assert.equal(payload.after, head, 'Unexpected push revision');
        return /^0{40}$/.test(payload.before) ? null : commit(payload.before);
    }
    assert.ok(['local', 'workflow_dispatch'].includes(event), 'Unsupported coverage event');
    return git('rev-list', '--parents', '-1', head).split(' ')[1] || null;
}

function changedLines(base, file, count) {
    if (!base) return new Set(Array.from({ length: count }, (_, i) => i + 1));
    // Discover the old path before limiting the diff to the production file.
    const paths = [file];
    const changes = git('diff', '--name-status', '-z', '--find-renames', base, '--').split('\0');
    for (let i = 0; changes[i];) {
        const status = changes[i++];
        const old = changes[i++];
        if (status.startsWith('R') && changes[i++] === file) paths.push(old);
    }
    const diff = git('diff', '--no-color', '--no-ext-diff', '--no-textconv', '--text',
        '--find-renames', '--unified=0', base, '--', ...paths);
    const lines = new Set();
    for (const [, first, length = '1'] of diff.matchAll(/^@@ -\d+(?:,\d+)? \+(\d+)(?:,(\d+))? @@/gm)) {
        for (let i = 0; i < Number(length); i++) lines.add(Number(first) + i);
    }
    return lines;
}

function score(report, code, changed) {
    const filename = path.resolve(source);
    assert.deepEqual(Object.keys(report), [filename], 'Missing or foreign production file');
    const file = report[filename];
    assert.equal(file.path, filename);
    // c8 emits one statement per physical line, including comments and blanks.
    const size = code.replace(/\r?\n$/, '').split(/\r?\n/).length;
    for (const [map, hits] of [['statementMap', 's'], ['branchMap', 'b'], ['fnMap', 'f']]) {
        assert.deepEqual(Object.keys(file[map]), Object.keys(file[hits]), 'Incomplete hit map');
        for (const [key, value] of Object.entries(file[hits])) {
            const counts = hits === 'b' ? value : [value];
            if (hits === 'b') assert.equal(counts.length, file[map][key].locations.length);
            assert.ok(counts.length && counts.every(n => Number.isSafeInteger(n) && n >= 0), 'Invalid hits');
        }
    }
    const coverage = createFileCoverage(file);
    const hits = coverage.getLineCoverage();
    assert.equal(Object.keys(hits).length, size, 'Incomplete line map');
    for (let line = 1; line <= size; line++) assert.ok(Object.hasOwn(hits, line), 'Missing line');
    const metrics = coverage.toSummary().toJSON();
    const tokens = [];
    acorn.parse(code, { ecmaVersion: 'latest', locations: true, onToken: tokens });
    const eligible = new Set();
    for (const token of tokens) {
        if (['eof', '{', '}', '(', ')', '[', ']', ',', ';'].includes(token.type.label)) continue;
        for (let line = token.loc.start.line; line <= token.loc.end.line; line++) {
            if (changed.has(line)) eligible.add(line);
        }
    }
    const missed = [...eligible].filter(line => !hits[line]);
    const total = eligible.size;
    const covered = total - missed.length;
    const overall = metrics.lines;
    return {
        metrics, missed, covered, total, floor,
        overallPass: overall.total > 0 && overall.covered * floor.total >= overall.total * floor.covered,
        changedPass: total ? covered * 100 >= total * 80 : null
    };
}

function run() {
    for (const name of ['gate.json', 'coverage-final.json', 'lcov.info']) {
        fs.rmSync(path.join('coverage', name), { force: true });
    }
    const pkg = require('../package.json');
    assert.equal(pkg.main, source);
    assert.deepEqual(pkg.files, [source], 'Update coverage inventory for new runtime files');
    const head = git('rev-parse', 'HEAD');
    const ci = process.env.GITHUB_ACTIONS === 'true';
    const event = ci ? process.env.GITHUB_EVENT_NAME : 'local';
    const payload = ci ? JSON.parse(fs.readFileSync(process.env.GITHUB_EVENT_PATH, 'utf8')) : {};
    if (ci) assert.equal(head, process.env.GITHUB_SHA, 'Wrong CI revision');
    const dirty = () => git('status', '--porcelain', '--untracked-files=normal');
    const localChanges = !ci && !!dirty();
    const base = localChanges ? head : comparison(event, payload, head);
    if (ci) assert.equal(dirty(), '', 'Unexpected uncommitted inputs');
    const code = fs.readFileSync(source, 'utf8');
    execFileSync(process.execPath, [process.env.npm_execpath, 'run', 'coverage'], { stdio: 'inherit' });
    assert.equal(git('rev-parse', 'HEAD'), head);
    if (ci) assert.equal(dirty(), '', 'Inputs changed during coverage');
    assert.equal(fs.readFileSync(source, 'utf8'), code);
    const report = JSON.parse(fs.readFileSync('coverage/coverage-final.json', 'utf8'));
    const lcov = fs.readFileSync('coverage/lcov.info', 'utf8');
    assert.match(lcov, /^SF:index\.js\r?$/m, 'Missing LCOV source');
    assert.match(lcov, /end_of_record\s*$/, 'Incomplete LCOV report');
    const result = score(report, code, changedLines(base, source, code.split('\n').length));
    const { metrics, covered, total, missed, overallPass, changedPass } = result;
    const candidate = localChanges ? head + ' (working tree)' : head;
    const summary = [
        '## c8 coverage for `index.js`',
        '',
        `Base: ${base || 'initial'} · Candidate: ${candidate}`,
        '',
        '| Metric | Covered | Result |', '| --- | ---: | --- |',
        ...['lines', 'statements', 'functions', 'branches'].map(name => {
            const m = metrics[name];
            return `| ${name} | ${m.covered}/${m.total} | ${m.pct}% |`;
        }),
        '', `Line floor (35/38): ${overallPass ? 'pass' : 'fail'}`,
        '', 'Changed lines (80%): ' + (total ? `${covered}/${total} — ${changedPass ? 'pass' : 'fail'}` : 'N/A'),
        '', 'Uncovered changes: ' + (missed.map(n => `index.js:${n}`).join(', ') || 'none'), ''
    ].join('\n');
    fs.writeFileSync('coverage/gate.json', JSON.stringify({
        provider: 'c8', source, base, candidate, threshold: 80, ...result
    }, null, 2) + '\n');
    console.log(summary);
    if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, summary);
    if (!overallPass || changedPass === false) process.exitCode = 1;
}

if (require.main === module) run();
module.exports = { comparison, changedLines, score };
