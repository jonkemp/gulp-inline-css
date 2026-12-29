/* eslint-disable */
/* global describe, it */

const { once } = require('node:events');
const { pathToFileURL } = require('node:url');
const assert = require('node:assert/strict');
const should = require('should');
const fs = require('fs');
const path = require('path');
const { Readable } = require('stream');
const Vinyl = require('vinyl');
const es = require('event-stream');
const inlineCss = require('../index');

function getFile(filePath) {
    return new Vinyl({
        path: path.resolve(filePath),
        cwd: './test/',
        base: path.dirname(filePath),
        contents: Buffer.from(String(fs.readFileSync(filePath)))
    });
}

const fixtures = path.resolve('test/fixtures');
const resourcePolicy = { fileRoot: fixtures };

async function compare(fixturePath, expectedPath, options) {
    const stream = inlineCss(options);
    const result = once(stream, 'data');

    stream.end(getFile(fixturePath));
    const [file] = await result;

    assert.ok(file.isBuffer());
    assert.equal(file.contents.toString(), fs.readFileSync(expectedPath, 'utf8'));
}

describe('gulp-inline-css', () => {
    it('file should pass through', done => {
        let a = 0;

        const fakeFile = new Vinyl({
            path: '/test/fixture/file.html',
            cwd: '/test/',
            base: '/test/fixture/',
            contents: Buffer.from('Hello World!')
        });

        const stream = inlineCss();

        stream.on('data', newFile => {
            should.ok(newFile.contents);
            should.equal(newFile.path, path.normalize('/test/fixture/file.html'));
            should.equal(newFile.relative, 'file.html');
            ++a;
        });

        stream.once('end', () => {
            should.equal(a, 1);
            done();
        });

        stream.write(fakeFile);
        stream.end();
    });

    it('should let null files pass through', done => {
        const stream = inlineCss();
        let n = 0;

        stream.pipe(es.through(file => {
            should.equal(file.path, 'null.md');
            should.equal(file.contents,  null);
            n++;
        }, () => {
            should.equal(n, 1);
            done();
        }));

        stream.write(new Vinyl({
            path: 'null.md',
            contents: null
         }));

        stream.end();
    });

    it('should emit error on streamed file', done => {
        const stream = inlineCss();

        stream.once('error', ({ message }) => {
            message.should.equal('Streaming not supported');
            done();
        });

        stream.end(new Vinyl({
            path: 'in.html',
            contents: Readable.from(['<html></html>'])
        }));
    });

    it('inlines explicitly allowed linked CSS', () =>
        compare('test/fixtures/in.html', 'test/expected/out.html', { resourcePolicy }));

    it('resolves each input directory independently in one stream', async () => {
        const options = { resourcePolicy };
        const stream = inlineCss(options);
        const files = [];
        const ended = once(stream, 'end');

        stream.on('data', file => files.push(file.contents.toString()));
        stream.write(getFile('test/fixtures/multiple/one/in.html'));
        stream.end(getFile('test/fixtures/multiple/two/in.html'));
        await ended;
        assert.deepEqual(files, ['one', 'two'].map(dir =>
            fs.readFileSync('test/expected/multiple/' + dir + '/out.html', 'utf8')));
        assert.equal(options.url, undefined);
    });

    it('uses an explicit URL ahead of the Vinyl path', async () => {
        const url = pathToFileURL(path.join(fixtures, 'multiple/two/in.html')).href;
        const stream = inlineCss({ url, resourcePolicy });
        const result = once(stream, 'data');

        stream.end(getFile('test/fixtures/multiple/one/in.html'));
        const [file] = await result;

        assert.match(file.contents.toString(), /color: red/);
    });

    it('reports a missing base without throwing out of the transform', async () => {
        const stream = inlineCss();
        const error = once(stream, 'error');

        stream.end(new Vinyl({ contents: Buffer.from('<p>Hello</p>') }));
        const [err] = await error;

        assert.equal(err.plugin, 'gulp-inline-css');
        assert.match(err.message, /file path or options.url/);
    });

    it('reports denied file reads as plugin errors by default', async () => {
        const stream = inlineCss();
        const error = once(stream, 'error');

        stream.end(getFile('test/fixtures/in.html'));
        const [err] = await error;

        assert.equal(err.plugin, 'gulp-inline-css');
        assert.match(err.message, /fileRoot/);
    });

    it('preserves hbs code blocks', () =>
        compare('test/fixtures/codeblocks.html', 'test/expected/codeblocks.html', { resourcePolicy }));

    it('preserves user defined code blocks', () =>
        compare('test/fixtures/codeblocks-external.html', 'test/expected/codeblocks-external.html', {
            codeBlocks: { craze: { start: '<<', end: '>>' } }
        }));
});
