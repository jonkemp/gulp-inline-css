const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const PluginError = require('plugin-error');
const through = require('through2');
const inlineCss = require('inline-css');

const isDirectory = directory => fs.existsSync(directory) && fs.statSync(directory).isDirectory();

const isInside = (child, parent) => {
    const relative = path.relative(parent, child);

    if (relative === '..' || relative.startsWith(`..${path.sep}`) || path.isAbsolute(relative)) {
        return false;
    }

    return true;
};

const defaultFileRoot = file => {
    if (!file.path) {
        return undefined;
    }
    const filePath = path.resolve(file.path);
    const candidates = [ file.cwd && path.resolve(file.cwd), path.dirname(filePath) ];
    const root = candidates.find(directory => directory && isDirectory(directory) && isInside(filePath, directory));

    return root || undefined;
};

const optionsFor = (opt, file) => {
    const _opt = JSON.parse(JSON.stringify(opt || {}));

    // 'url' option is required
    // set it automatically if not provided
    if (!_opt.url && file.path) {
        _opt.url = pathToFileURL(path.resolve(file.path)).href;
    }

    // inline-css 5 requires an explicit root for local stylesheet access.
    // Default to the gulp working directory (or the file's own directory),
    // so relative local links work without granting broader file access.
    const fileRoot = defaultFileRoot(file);

    if (fileRoot) {
        _opt.resourcePolicy = Object.assign({ fileRoot }, _opt.resourcePolicy);
    }

    return _opt;
};

module.exports = opt => through.obj(function (file, enc, cb) {
    const self = this;

    if (file.isNull()) {
        cb(null, file);
        return;
    }

    if (file.isStream()) {
        cb(new PluginError('gulp-inline-css', 'Streaming not supported'));
        return;
    }

    const _opt = optionsFor(opt, file);

    inlineCss(String(file.contents), _opt)
        .then(html => {
            file.contents = Buffer.from(html);

            self.push(file);

            return cb();
        })
        .catch(err => {
            if (err) {
                self.emit('error', new PluginError('gulp-inline-css', err));
            }
        });
});
