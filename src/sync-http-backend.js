/**
 * An i18next backend that reads a translation file with a synchronous request.
 *
 * The Ext JS overrides read their texts once, when their file runs (a class's config). That is
 * right only if i18next already holds the translations: `initAsync: false` loads them inside
 * `init()`, but only from backends that answer at once. The localStorage cache does; the HTTP
 * backend never does (its request, even its load path, goes through a promise). On a cache miss,
 * a first load or the first after a version change, the overrides that ran before the files
 * arrived kept the key ("panel.ok") until the page was loaded again. This backend answers
 * before `read()` returns, so `init()` returns with every translation in.
 *
 * It sits behind the cache, so it is used only on a miss. Options: `loadPath` (a string or a
 * function of the languages and namespaces, with `{{lng}}` and `{{ns}}`) and
 * `queryStringParams`. A language or namespace that is not a plain code is refused, never put
 * into the URL.
 */
const SAFE_NAME = /^[A-Za-z0-9_-]+$/;

class SyncHttpBackend {
    constructor(services, options) {
        this.type = 'backend';
        this.init(services, options);
    }

    init(services, options) {
        this.services = services;
        this.options = Object.assign({ loadPath: '/locales/{{lng}}/{{ns}}.json', queryStringParams: {} }, options);
    }

    read(language, namespace, callback) {
        if (!SAFE_NAME.test(language) || !SAFE_NAME.test(namespace)) {
            return callback('refused to load language "' + language + '", namespace "' + namespace + '"', false);
        }

        const loadPath = this.options.loadPath;
        const path = typeof loadPath === 'function' ? loadPath([language], [namespace]) : loadPath;
        const params = this.options.queryStringParams || {};
        const query = Object.keys(params)
            .map((name) => encodeURIComponent(name) + '=' + encodeURIComponent(params[name]))
            .join('&');
        let url = path.replace(/\{\{lng\}\}/g, language).replace(/\{\{ns\}\}/g, namespace);

        if (query) {
            url += (url.indexOf('?') === -1 ? '?' : '&') + query;
        }

        let xhr;
        try {
            xhr = new XMLHttpRequest();
            xhr.open('GET', url, false);
            xhr.send();
        } catch (e) {
            // No answer at all: i18next tries again later
            return callback('failed loading ' + url + ': ' + e.message, true);
        }

        if (xhr.status < 200 || xhr.status >= 300) {
            // A server error or no status may pass, a missing file will not
            return callback('failed loading ' + url + '; status code: ' + xhr.status, !xhr.status || xhr.status >= 500);
        }

        let data;
        try {
            data = JSON.parse(xhr.responseText);
        } catch (e) {
            return callback('failed parsing ' + url + ' to json: ' + e.message, false);
        }

        return callback(null, data);
    }
}

SyncHttpBackend.type = 'backend';

module.exports = SyncHttpBackend;
