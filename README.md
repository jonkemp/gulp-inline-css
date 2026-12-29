# [gulp](https://github.com/wearefractal/gulp)-inline-css ![Build Status](https://github.com/jonkemp/gulp-inline-css/actions/workflows/main.yml/badge.svg?branch=master) [![Coverage Status](https://coveralls.io/repos/jonkemp/gulp-inline-css/badge.svg?branch=master&service=github)](https://coveralls.io/github/jonkemp/gulp-inline-css?branch=master)

[![NPM](https://nodei.co/npm/gulp-inline-css.png?downloads=true)](https://nodei.co/npm/gulp-inline-css/)

> Inline your CSS properties into the `style` attribute in an html file. Useful for emails.

Inspired by the grunt plugin [grunt-inline-css](https://github.com/jgallen23/grunt-inline-css). Uses the [inline-css](https://github.com/jonkemp/inline-css) module.

## Upgrading to 5.0

Version 5 requires Node.js 22.12.0 or newer and uses `inline-css` 5. Upgrade the Node version used to run Gulp locally and in CI before updating the plugin.

`inline-css` 5 introduces several breaking changes:

- **External stylesheet permissions:** local and HTTP(S) `<link>` stylesheets are denied by default. This plugin supplies a default `resourcePolicy.fileRoot` (the Gulp working directory when the input file is inside it, otherwise the input file's directory) so relative local stylesheets continue to work. Pass `options.resourcePolicy` to widen or restrict access; set `fileRoot: null` to disable local file access. `options.url` is still required for href resolution but is not a permission grant.
- **Finite resource limits:** stylesheet loads have default limits for time, bytes, count and redirects, with errors carrying `ERR_INLINE_CSS_*` codes. Set finite overrides in `options.resourcePolicy` for larger workloads. Built-in fetching is direct-only and ignores proxy environment variables; see the [inline-css 5 migration guide](https://github.com/jonkemp/inline-css/blob/master/docs/migration-5.md) for the application-owned prefetch pattern.
- **HTML/CSS output:** fragments are preserved without adding `html`, `head` or `body` wrappers; full documents may still gain an implicit `<head>` or `<tbody>` and moved whitespace. Corrected CSS cascade can change declaration order and retain fallback declarations. Conditional CSS with `media` attributes stays conditional, and `removeHtmlSelectors: true` is rejected when CSS or stylesheet links are retained.

Review representative templates, especially email tables and template blocks, and regenerate snapshots after reviewing the output.

## How It Works

This gulp plugin takes an html file and inlines the CSS properties into the style attribute.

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
<html><head>


</head>
<body>
  <p style="color: red; text-decoration: underline;">Test</p>


</body></html>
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
    return gulp.src('./*.html')
        .pipe(inlineCss())
        .pipe(gulp.dest('build/'));
});
```

With options:

```js
var gulp = require('gulp'),
    inlineCss = require('gulp-inline-css');

gulp.task('default', function() {
    return gulp.src('./*.html')
        .pipe(inlineCss({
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
Default: `file://` URL for `file.path`

How to resolve hrefs. **Required**. In `inline-css` 5 this is not a permission grant; see `options.resourcePolicy`.

#### options.resourcePolicy

Type: `Object`  
Default: `{ fileRoot: <gulp working directory or input file directory> }`

Permissions and resource limits for external stylesheets, passed through to `inline-css`. Set `fileRoot` to an existing absolute directory to allow local stylesheets beneath it (symlinks must remain beneath it), `allowedOrigins` to an array of exact HTTP(S) origins, and `allowPrivateNetworks: true` to opt in to nonpublic destinations. Finite limits (`timeoutMs`, `maxStylesheetBytes`, `maxTotalBytes`, `maxStylesheets`, `concurrency`, `maxRedirects`) can be overridden in the same object; set `fileRoot: null` to deny local file access. See the [inline-css 5 migration guide](https://github.com/jonkemp/inline-css/blob/master/docs/migration-5.md#explicit-external-stylesheet-permissions) for details and proxy guidance.

#### options.preserveMediaQueries

Type: `Boolean`  
Default: `false`

Preserves all media queries (and contained styles) within `<style></style>` tags as a refinement when `removeStyleTags` is `true`. In `inline-css` 5 this also preserves conditional rules from linked stylesheets and `extraCss`. A base declaration moved into a `style` attribute can still override a retained mobile or print rule; `preserveMediaCascade: true` keeps competing base declarations in stylesheets when target email clients retain style blocks.

#### options.preserveMediaCascade

Type: `Boolean`  
Default: `false`

Enables `preserveMediaQueries` and keeps competing base properties in stylesheets so mobile and print rules can override them without `!important`. Other properties still inline.

#### options.resolveCssVariables

Type: `Boolean`  
Default: `false`

Substitutes static `var()` references in inline property values. References to variables defined in retained style blocks stay dynamic.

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

Whether to remove the `class` and `id` attributes from the markup. `inline-css` 5 rejects this option when CSS or stylesheet links are retained (`ERR_INLINE_CSS_SELECTOR_RETENTION_CONFLICT`).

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

When present on a `<link rel="stylesheet">` tag, inline-css will not fetch or remove the link, so external font links can be kept while local stylesheets are still processed.

This can be used to embed email client support hacks that rely on css selectors into your email templates.

### Parser options

Set `xmlMode: true` for XML parsing. `inline-css` 5 uses parse5 for HTML and htmlparser2 for XML instead of Cheerio; Cheerio-specific selectors such as `:eq()` are no longer supported.

## License

MIT © [Jonathan Kemp](http://jonkemp.com)
