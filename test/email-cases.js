const assert = require('node:assert/strict');
const { once } = require('node:events');
const Vinyl = require('vinyl');
const inlineCss = require('../index');

async function render(html, options) {
    const stream = inlineCss(options);
    const result = once(stream, 'data');

    stream.end(new Vinyl({ path: '/email.html', contents: Buffer.from(html) }));
    const [file] = await result;

    return file.contents.toString();
}

describe('email templates', () => {
    const tables = { applyTableAttributes: true, applyWidthAttributes: false };

    it('keeps numeric table dimensions unitless (#47)', async () => {
        for (const extraCss of ['', 'table { width:49px; height:49px }']) {
            const html = await render('<table width="49" height="49"></table>',
                { ...tables, applyStyleTags: false, extraCss });

            assert.match(html, /<table[^>]* width="49"/);
            assert.match(html, /<table[^>]* height="49"/);
        }
    });

    it('matches a mixed-case class on both early and late cells (#53)', async () => {
        const cell = '<td class="samwise innerContainer">Content</td>';
        const html = await render('<table><tr>' + cell + '<td>Other</td>' + cell + '</tr></table>',
            { ...tables, extraCss: '.innerContainer { padding:12px; text-align:right }' });
        const cells = html.match(/<td\b[^>]*>/g);

        for (const tag of [cells[0], cells[2]]) {
            assert.match(tag, /padding: 12px/);
            assert.match(tag, /align="right"/);
        }
        assert.doesNotMatch(cells[1], /padding|align/);
    });

    it('preserves priority with explicit table attributes (#57)', async () => {
        const html = await render('<table border="0"><tr><td>Hi</td></tr></table>', {
            applyTableAttributes: false,
            extraCss: 'table { width:49px !important } td { text-align:right !important }'
        });

        assert.match(html, /<table[^>]* border="0"/);
        assert.match(html, /width: 49px !important/);
        assert.match(html, /text-align: right !important/);
    });

    it('preserves a less-than comparison in a Volt block (#69)', async () => {
        const template = '{% if balance < 5 %}<span>Low</span>{% endif %}';
        const html = await render(template, {
            applyStyleTags: false,
            removeStyleTags: true,
            preserveMediaQueries: true,
            removeLinkTags: false,
            codeBlocks: { volt: { start: '{%', end: '%}' } }
        });

        assert.ok(html.includes(template), html);
    });
});

describe('HTML partials through Vinyl', () => {
    it('inlines an individual receipt row', async () => {
        assert.equal(await render('<tr><td class="price">{{price}}</td></tr>', { extraCss: '.price{color:red}' }),
            '<tr><td class="price" style="color: red;">{{price}}</td></tr>');
    });

    it('preserves an Outlook conditional table around a partial', async () => {
        const partial = '<!--[if mso]><table><tr><td><![endif]--><p>Hi</p><!--[if mso]></td></tr></table><![endif]-->';

        assert.equal(await render(partial), partial);
    });
});
