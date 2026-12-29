const assert = require('node:assert/strict');
const { once } = require('node:events');
const path = require('node:path');
const Vinyl = require('vinyl');
const inlineCss = require('../index');

const htmlFile = (file, html) => new Vinyl({
    path: path.resolve(file),
    cwd: path.resolve('test'),
    contents: Buffer.from(html)
});

async function render(html, options = {}, file = 'test/fixtures/in.html') {
    const stream = inlineCss(options);
    const output = once(stream, 'data');

    stream.end(htmlFile(file, html));
    const [result] = await output;

    return result.contents.toString();
}

async function renderError(html, options = {}, file = 'test/fixtures/in.html') {
    const stream = inlineCss(options);
    const failure = once(stream, 'error');

    stream.end(htmlFile(file, html));
    const [err] = await failure;

    return err;
}

describe('inline-css 5 compatibility', () => {
    const fixtures = path.resolve('test/fixtures');
    const resourcePolicy = { fileRoot: fixtures };

    it('allows relative local stylesheets above the input directory with an explicit root', async () => {
        const html = await render('<html><body><p>Hi</p></body></html><link rel="stylesheet" href="../../file.css">', {
            resourcePolicy: { fileRoot: path.resolve('test') }
        }, 'test/fixtures/multiple/one/in.html');

        assert.match(html, /<body style="font-family: Arial;">/);
        assert.doesNotMatch(html, /<link/);
    });

    it('honors a user-supplied fileRoot and propagates denial errors', async () => {
        const err = await renderError('<link rel="stylesheet" href="file.css"><p>Hi</p>', {
            resourcePolicy: { fileRoot: path.resolve('test/fixtures/multiple/one') }
        });

        assert.equal(err.plugin, 'gulp-inline-css');
        assert.equal(err.code, 'ERR_INLINE_CSS_RESOURCE_DENIED');
    });

    it('allows explicitly disabling local file access', async () => {
        const err = await renderError('<link rel="stylesheet" href="file.css"><p>Hi</p>', {
            resourcePolicy: { fileRoot: null }
        });

        assert.equal(err.code, 'ERR_INLINE_CSS_RESOURCE_DENIED');
    });

    it('propagates resource limit errors', async () => {
        const err = await renderError('<link rel="stylesheet" href="file.css"><p>Hi</p>', {
            resourcePolicy: { ...resourcePolicy, maxStylesheetBytes: 10 }
        });

        assert.equal(err.code, 'ERR_INLINE_CSS_RESOURCE_LIMIT');
    });

    it('propagates selector retention conflicts', async () => {
        const err = await renderError('<style data-embed>p { color: red }</style><p>Hi</p>', {
            removeHtmlSelectors: true
        });

        assert.equal(err.code, 'ERR_INLINE_CSS_SELECTOR_RETENTION_CONFLICT');
    });

    it('keeps data-embed stylesheet links untouched (#66)', async () => {
        const html = await render('<link rel="stylesheet" href="https://fonts.example.com/font.css" data-embed><p>Hi</p>', {
            resourcePolicy
        });

        assert.match(html, /<link rel="stylesheet" href="https:\/\/fonts\.example\.com\/font\.css" data-embed=""/);
    });

    it('applies width attributes to th elements (#72)', async () => {
        const html = await render('<table><tr><th class="w">Col</th></tr></table>', {
            applyWidthAttributes: true,
            extraCss: '.w { width: 320px }'
        });

        assert.match(html, /<th[^>]*width="320"/);
    });

    it('preserves HTML fragments without document wrappers', async () => {
        const html = await render('<tr><td>{{price}}</td></tr>', {
            extraCss: 'td { color: red }'
        });

        assert.equal(html, '<tr><td style="color: red;">{{price}}</td></tr>');
    });
});
