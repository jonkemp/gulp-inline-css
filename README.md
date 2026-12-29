# [gulp](https://github.com/wearefractal/gulp)-inline-css ![Build Status](https://github.com/jonkemp/gulp-inline-css/actions/workflows/main.yml/badge.svg?branch=master)

[![NPM](https://nodei.co/npm/gulp-inline-css.png?downloads=true)](https://nodei.co/npm/gulp-inline-css/)

> Inline your CSS properties into the `style` attribute in an html file. Useful for emails.

Inspired by the grunt plugin [grunt-inline-css](https://github.com/jgallen23/grunt-inline-css). Uses the [inline-css](https://github.com/jonkemp/inline-css) module.

## Breaking changes for the next major release

Use Node 22.12.0 or newer. This branch pins `inline-css@5.0.0-rc.6`.
Check rendered email templates before upgrading. HTML serialization can add
`<head>` and `<tbody>`, change whitespace and reorder CSS declarations.
Files containing inline styles alone need no resource permissions.

Standalone rows, cells and Outlook conditional comments can be inlined as
partials. Supply a doctype or explicit `html`, `head` or `body` element for
document parsing, including when targeting the body in CSS.

Linked stylesheets require explicit permission. Set `resourcePolicy.fileRoot`
to an absolute directory containing only trusted stylesheet files. For HTTPS,
list trusted origins in `resourcePolicy.allowedOrigins`. The document URL
sets the base for relative paths and grants no access by itself. Denied reads
produce a plugin error. Finite default limits cover load time, decoded bytes,
stylesheet count, concurrency and redirects; set finite overrides in
`resourcePolicy` for larger workloads. Built-in fetching is direct-only and
ignores proxy environment variables. See the [upstream migration guide](https://github.com/jonkemp/inline-css/blob/master/docs/migration-5.md) for error codes and the application-owned prefetch pattern for proxy setups.

RC6 also leaves `<link rel="stylesheet" data-embed>` tags in place without
fetching them and applies CSS pixel widths to `<th>` elements when
`applyWidthAttributes` is enabled.

## How It Works

This example assumes `resourcePolicy.fileRoot` is set to `/path/to`. The plugin inlines CSS into the style attribute.

`/path/to/file.html`:
```html
<html>
<head>
  <style>
    p { color: red; }
  </style>
  <link rel="stylesheet" href="style.css">
</head>
<body>
  <p>Test</p>
</body>
</html>
```

`style.css`
```css
p {
  text-decoration: underline;
}
```

Output:
```html
<html>
<head>
</head>
<body>
  <p style="color: red; text-decoration: underline;">Test</p>
</body>
</html>
```

## What is this useful for ?

- HTML emails. For a comprehensive list of supported selectors see
[here](http://www.campaignmonitor.com/css/)
- Embedding HTML in 3rd-party websites.
- Performance. Downloading external stylesheets delays the rendering of the page in the browser. Inlining CSS speeds up this process because the browser doesn't have to wait to download an external stylesheet to start rendering the page.


## Install

Install with [npm](https://npmjs.org/package/gulp-inline-css)

```
npm install --save-dev gulp-inline-css
```


## Usage

```js
var gulp = require('gulp'),
    inlineCss = require('gulp-inline-css');

gulp.task('default', function() {
    return gulp.src('./templates/*.html')
        .pipe(inlineCss({
            resourcePolicy: { fileRoot: require('node:path').resolve('templates') }
        }))
        .pipe(gulp.dest('build/'));
});
```

With options:

```js
var gulp = require('gulp'),
    inlineCss = require('gulp-inline-css');

gulp.task('default', function() {
    return gulp.src('./templates/*.html')
        .pipe(inlineCss({
            resourcePolicy: {
                fileRoot: require('node:path').resolve('templates'),
                allowedOrigins: ['https://cdn.example.com']
            },
            applyStyleTags: true,
            applyLinkTags: true,
            removeStyleTags: true,
            removeLinkTags: true
        }))
        .pipe(gulp.dest('build/'));
});
```

Options are passed directly to [inline-css](https://github.com/jonkemp/inline-css).


## API

### inlineCss(options)


#### options.extraCss

Type: `String`  
Default: `""`

Extra css to apply to the file.


#### options.applyStyleTags

Type: `Boolean`  
Default: `true`

Whether to inline styles in `<style></style>`.


#### options.applyLinkTags

Type: `Boolean`  
Default: `true`

Whether to resolve `<link rel="stylesheet">` tags and inline the resulting styles.


#### options.removeStyleTags

Type: `Boolean`  
Default: `true`

Whether to remove the original `<style></style>` tags after (possibly) inlining the css from them.


#### options.removeLinkTags

Type: `Boolean`  
Default: `true`

Whether to remove the original `<link rel="stylesheet">` tags after (possibly) inlining the css from them.


#### options.url

Type: `String`  
Default is the file URL derived separately from each Vinyl path.
Supply a URL string for pathless inputs or to override the base.
In `inline-css` 5 this sets the base for relative hrefs but grants no
stylesheet access; see `options.resourcePolicy`.

#### options.resourcePolicy

Type: `Object`  
Default: none (external stylesheet access is denied)

Permissions and finite resource limits passed through to `inline-css`.
Set `fileRoot` to an existing absolute directory to allow local stylesheets
beneath it (canonical paths, including symlinks, must remain beneath it),
`allowedOrigins` to exact HTTP(S) origins, and `allowPrivateNetworks: true`
to opt in to nonpublic destinations. Override `timeoutMs`,
`maxStylesheetBytes`, `maxTotalBytes`, `maxStylesheets`, `concurrency` or
`maxRedirects` with positive integers for larger workloads. See the
[inline-css 5 migration guide](https://github.com/jonkemp/inline-css/blob/master/docs/migration-5.md#explicit-external-stylesheet-permissions) for details.

#### options.preserveMediaQueries

Type: `Boolean`  
Default: `false`

Preserves all media queries (and contained styles) within `<style></style>` tags as a refinement when `removeStyleTags` is `true`. In `inline-css` 5 this also preserves conditional rules from linked stylesheets and `extraCss`. A base declaration moved into a `style` attribute can still override a retained mobile or print rule; `preserveMediaCascade: true` keeps competing base declarations in stylesheets when target email clients retain style blocks.

#### options.preserveMediaCascade

Defaults to `false`. Set to `true` to retain competing base rules alongside
media queries. Check mobile and print output. Clients that strip style
blocks can lose those base styles.

#### options.applyWidthAttributes

Type: `Boolean`  
Default: `false`

Whether to use any CSS pixel widths to create `width` attributes on `table`, `th`, `td` and `img` elements.

#### options.applyTableAttributes

Type: `Boolean`  
Default: `false`

Adds missing `border`, `cellpadding` and `cellspacing` attributes to tables. This option also moves some CSS declarations into HTML attributes. For example, a cell matching `.innerContainer { text-align: right; padding: 12px }` gets `align="right"` and keeps the padding in its inline style. Check both places when debugging a selector.

Table conversion works independently of `applyWidthAttributes`. A table with `width: 49px` and `height: 49px` gets `width="49" height="49"`. To keep dimensions in CSS, leave both options off.

**Using `!important`** — Table conversion can produce invalid attributes such as `align="right !important"`. To keep priority in the inline style, leave `applyTableAttributes` off and set the attributes you need directly in your template, for example `<table border="0" cellpadding="0" cellspacing="0">`.

#### options.removeHtmlSelectors

Type: `Boolean`  
Default: `false`

Whether to remove the `class` and `id` attributes from the markup.
Leave this off when retaining stylesheets or media rules. The plugin
reports an error if removing selectors would break retained CSS.

#### options.codeBlocks

Type: `Object`  
Default: `{ EJS: { start: '<%', end: '%>' }, HBS: { start: '{{', end: '}}' } }`

An object where each value has a `start` and `end` to specify fenced code blocks that should be ignored during parsing and inlining. For example, Handlebars (hbs) templates are `HBS: {start: '{{', end: '}}'}`. `codeBlocks` can fix problems where otherwise inline-css might interpret code like `<=` as HTML, when it is meant to be template language code. Note that `codeBlocks` is a dictionary which can contain many different code blocks, so don't do `codeBlocks: {...}` do `codeBlocks.myBlock = {...}`.

If a comparison such as `{% if balance < 5 %}` fails during minification, inspect the HTML immediately after inlining. Each pipeline step parses templates separately. For Volt blocks with `gulp-htmlmin` using `html-minifier`, protect the delimiters in both steps.

```js
.pipe(inlineCss({
    codeBlocks: { volt: { start: '{%', end: '%}' } }
}))
.pipe(htmlmin({
    collapseWhitespace: true,
    minifyCSS: true,
    ignoreCustomFragments: [/{%[\s\S]*?%}/]
}))
```

Include any other delimiters your template uses in both configurations. For directives around table rows, render the template before inlining when possible. Some HTML parsers move text outside the table.

### Special markup

#### data-embed

When a `data-embed` attribute is present on a `<style></style>` tag, inline-css will not inline the styles and will not remove the `<style></style>` tag.

When present on a `<link rel="stylesheet">` tag, inline-css will not fetch or remove the link. This keeps external font links out of inlining while allowed local stylesheets are still processed.

This can be used to embed email client support hacks that rely on css selectors into your email templates.

### Parser options

Set `xmlMode: true` for XML parsing. `inline-css` 5 uses parse5 for HTML and htmlparser2 for XML instead of Cheerio; Cheerio-specific selectors such as `:eq()` are no longer supported.

## License

MIT © [Jonathan Kemp](http://jonkemp.com)

## Coverage

Use Node 22.13+ or 24.x for development and `npm ci`. Run `npm run coverage` for a fresh
Mocha run under c8, or `npm run coverage:gate` to collect and enforce in
one pass. `npm run test:coverage-gate` exercises the policy with Git fixtures.

The published runtime is `index.js`. The gate checks the package entry and
file list so expanding that scope requires a policy update. The overall
c8 line floor is 35/38, measured at `e696576`. It includes all lines c8
counts. At least 80% of changed code lines must also have hits. For this
metric, blanks, comments and lines containing only grouping delimiters,
commas or semicolons do not count. No eligible changes shows N/A. Branches,
functions and statements are reported for context.

The Node 22 CI job compares the tested checkout with the PR merge base or
the previous push tip. Manual runs and clean local runs use the first
parent. An initial revision counts the entire file. Local edits compare
the working tree with HEAD. Use full Git history. A missing comparison or
incomplete report fails the check. Node 24 runs the ordinary compatibility
suite. Both jobs must pass.

Look in the Actions summary for uncovered line numbers. The coverage job
retains `coverage/gate.json`, `coverage/coverage-final.json` and
`coverage/lcov.info` for seven days. Fix missed cases in `test/` and
rerun the gate. Discuss any baseline change in the PR with before and
after counts.
