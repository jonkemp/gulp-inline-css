const { pathToFileURL } = require('node:url');
const PluginError = require('plugin-error');
const through = require('through2');
const inlineCss = require('inline-css');

module.exports = opt => through.obj(function (file, enc, cb) {
    if (file.isNull()) {
        cb(null, file);
        return;
    }

    if (file.isStream()) {
        cb(new PluginError('gulp-inline-css', 'Streaming not supported'));
        return;
    }

    const options = { ...opt };

    if (!options.url && !file.path) {
        cb(new PluginError('gulp-inline-css', 'Provide a file path or options.url'));
        return;
    }

    if (!options.url) {
        options.url = pathToFileURL(file.path).href;
    }

    inlineCss(String(file.contents), options)
        .then(html => {
            file.contents = Buffer.from(html);
            cb(null, file);
        }, err => cb(new PluginError('gulp-inline-css', err)));
});
