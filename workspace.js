window.launchWorkspace=function(session){
'use strict';const localStorage=session.store;

'use strict';
/* JSZip is dual licensed. At your choice you may use it under the MIT license *or* the GPLv3
license.

The MIT License
===============

Copyright (c) 2009-2016 Stuart Knightley, David Duponchel, Franz Buchinger, António Afonso

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in
all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN
THE SOFTWARE.



(The MIT License)

Copyright (C) 2014-2017 by Vitaly Puzrin and Andrei Tuputcyn

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in
all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN
THE SOFTWARE.
 */
const JSZip=(()=>{const setImmediate=(fn,...args)=>setTimeout(fn,0,...args),pool=[],modules=[function(module,exports,take){
"use strict";

/**
 * Representation a of zip file in js
 * @constructor
 */
function JSZip() {
    // if this constructor is used without `new`, it adds `new` before itself:
    if(!(this instanceof JSZip)) {
        return new JSZip();
    }

    if(arguments.length) {
        throw new Error("The constructor with parameters has been removed in JSZip 3.0, please check the upgrade guide.");
    }

    // object containing the files :
    // {
    //   "folder/" : {...},
    //   "folder/data.txt" : {...}
    // }
    // NOTE: we use a null prototype because we do not
    // want filenames like "toString" coming from a zip file
    // to overwrite methods and attributes in a normal Object.
    this.files = Object.create(null);

    this.comment = null;

    // Where we are in the hierarchy
    this.root = "";
    this.clone = function() {
        var newObj = new JSZip();
        for (var i in this) {
            if (typeof this[i] !== "function") {
                newObj[i] = this[i];
            }
        }
        return newObj;
    };
}
JSZip.prototype = take(1);
JSZip.prototype.loadAsync = take(41);
JSZip.support = take(4);
JSZip.defaults = take(12);

// TODO find a better way to handle this version,
// a {}.version doesn't work with webpack, see #327
JSZip.version = "3.10.1";

JSZip.loadAsync = function (content, options) {
    return new JSZip().loadAsync(content, options);
};

JSZip.external = take(7);
module.exports = JSZip;

},
function(module,exports,take){
"use strict";
var utf8 = take(2);
var utils = take(3);
var GenericWorker = take(8);
var StreamHelper = take(9);
var defaults = take(12);
var CompressedObject = take(13);
var ZipObject = take(18);
var generate = take(19);
var nodejsUtils = take(6);
var NodejsStreamInputAdapter = take(40);


/**
 * Add a file in the current folder.
 * @private
 * @param {string} name the name of the file
 * @param {String|ArrayBuffer|Uint8Array|Buffer} data the data of the file
 * @param {Object} originalOptions the options of the file
 * @return {Object} the new file.
 */
var fileAdd = function(name, data, originalOptions) {
    // be sure sub folders exist
    var dataType = utils.getTypeOf(data),
        parent;


    /*
     * Correct options.
     */

    var o = utils.extend(originalOptions || {}, defaults);
    o.date = o.date || new Date();
    if (o.compression !== null) {
        o.compression = o.compression.toUpperCase();
    }

    if (typeof o.unixPermissions === "string") {
        o.unixPermissions = parseInt(o.unixPermissions, 8);
    }

    // UNX_IFDIR  0040000 see zipinfo.c
    if (o.unixPermissions && (o.unixPermissions & 0x4000)) {
        o.dir = true;
    }
    // Bit 4    Directory
    if (o.dosPermissions && (o.dosPermissions & 0x0010)) {
        o.dir = true;
    }

    if (o.dir) {
        name = forceTrailingSlash(name);
    }
    if (o.createFolders && (parent = parentFolder(name))) {
        folderAdd.call(this, parent, true);
    }

    var isUnicodeString = dataType === "string" && o.binary === false && o.base64 === false;
    if (!originalOptions || typeof originalOptions.binary === "undefined") {
        o.binary = !isUnicodeString;
    }


    var isCompressedEmpty = (data instanceof CompressedObject) && data.uncompressedSize === 0;

    if (isCompressedEmpty || o.dir || !data || data.length === 0) {
        o.base64 = false;
        o.binary = true;
        data = "";
        o.compression = "STORE";
        dataType = "string";
    }

    /*
     * Convert content to fit.
     */

    var zipObjectContent = null;
    if (data instanceof CompressedObject || data instanceof GenericWorker) {
        zipObjectContent = data;
    } else if (nodejsUtils.isNode && nodejsUtils.isStream(data)) {
        zipObjectContent = new NodejsStreamInputAdapter(name, data);
    } else {
        zipObjectContent = utils.prepareContent(name, data, o.binary, o.optimizedBinaryString, o.base64);
    }

    var object = new ZipObject(name, zipObjectContent, o);
    this.files[name] = object;
    /*
    TODO: we can't throw an exception because we have async promises
    (we can have a promise of a Date() for example) but returning a
    promise is useless because file(name, data) returns the JSZip
    object for chaining. Should we break that to allow the user
    to catch the error ?

    return external.Promise.resolve(zipObjectContent)
    .then(function () {
        return object;
    });
    */
};

/**
 * Find the parent folder of the path.
 * @private
 * @param {string} path the path to use
 * @return {string} the parent folder, or ""
 */
var parentFolder = function (path) {
    if (path.slice(-1) === "/") {
        path = path.substring(0, path.length - 1);
    }
    var lastSlash = path.lastIndexOf("/");
    return (lastSlash > 0) ? path.substring(0, lastSlash) : "";
};

/**
 * Returns the path with a slash at the end.
 * @private
 * @param {String} path the path to check.
 * @return {String} the path with a trailing slash.
 */
var forceTrailingSlash = function(path) {
    // Check the name ends with a /
    if (path.slice(-1) !== "/") {
        path += "/"; // IE doesn't like substr(-1)
    }
    return path;
};

/**
 * Add a (sub) folder in the current folder.
 * @private
 * @param {string} name the folder's name
 * @param {boolean=} [createFolders] If true, automatically create sub
 *  folders. Defaults to false.
 * @return {Object} the new folder.
 */
var folderAdd = function(name, createFolders) {
    createFolders = (typeof createFolders !== "undefined") ? createFolders : defaults.createFolders;

    name = forceTrailingSlash(name);

    // Does this folder already exist?
    if (!this.files[name]) {
        fileAdd.call(this, name, null, {
            dir: true,
            createFolders: createFolders
        });
    }
    return this.files[name];
};

/**
* Cross-window, cross-Node-context regular expression detection
* @param  {Object}  object Anything
* @return {Boolean}        true if the object is a regular expression,
* false otherwise
*/
function isRegExp(object) {
    return Object.prototype.toString.call(object) === "[object RegExp]";
}

// return the actual prototype of JSZip
var out = {
    /**
     * @see loadAsync
     */
    load: function() {
        throw new Error("This method has been removed in JSZip 3.0, please check the upgrade guide.");
    },


    /**
     * Call a callback function for each entry at this folder level.
     * @param {Function} cb the callback function:
     * function (relativePath, file) {...}
     * It takes 2 arguments : the relative path and the file.
     */
    forEach: function(cb) {
        var filename, relativePath, file;
        // ignore warning about unwanted properties because this.files is a null prototype object
        /* eslint-disable-next-line guard-for-in */
        for (filename in this.files) {
            file = this.files[filename];
            relativePath = filename.slice(this.root.length, filename.length);
            if (relativePath && filename.slice(0, this.root.length) === this.root) { // the file is in the current root
                cb(relativePath, file); // TODO reverse the parameters ? need to be clean AND consistent with the filter search fn...
            }
        }
    },

    /**
     * Filter nested files/folders with the specified function.
     * @param {Function} search the predicate to use :
     * function (relativePath, file) {...}
     * It takes 2 arguments : the relative path and the file.
     * @return {Array} An array of matching elements.
     */
    filter: function(search) {
        var result = [];
        this.forEach(function (relativePath, entry) {
            if (search(relativePath, entry)) { // the file matches the function
                result.push(entry);
            }

        });
        return result;
    },

    /**
     * Add a file to the zip file, or search a file.
     * @param   {string|RegExp} name The name of the file to add (if data is defined),
     * the name of the file to find (if no data) or a regex to match files.
     * @param   {String|ArrayBuffer|Uint8Array|Buffer} data  The file data, either raw or base64 encoded
     * @param   {Object} o     File options
     * @return  {JSZip|Object|Array} this JSZip object (when adding a file),
     * a file (when searching by string) or an array of files (when searching by regex).
     */
    file: function(name, data, o) {
        if (arguments.length === 1) {
            if (isRegExp(name)) {
                var regexp = name;
                return this.filter(function(relativePath, file) {
                    return !file.dir && regexp.test(relativePath);
                });
            }
            else { // text
                var obj = this.files[this.root + name];
                if (obj && !obj.dir) {
                    return obj;
                } else {
                    return null;
                }
            }
        }
        else { // more than one argument : we have data !
            name = this.root + name;
            fileAdd.call(this, name, data, o);
        }
        return this;
    },

    /**
     * Add a directory to the zip file, or search.
     * @param   {String|RegExp} arg The name of the directory to add, or a regex to search folders.
     * @return  {JSZip} an object with the new directory as the root, or an array containing matching folders.
     */
    folder: function(arg) {
        if (!arg) {
            return this;
        }

        if (isRegExp(arg)) {
            return this.filter(function(relativePath, file) {
                return file.dir && arg.test(relativePath);
            });
        }

        // else, name is a new folder
        var name = this.root + arg;
        var newFolder = folderAdd.call(this, name);

        // Allow chaining by returning a new object with this folder as the root
        var ret = this.clone();
        ret.root = newFolder.name;
        return ret;
    },

    /**
     * Delete a file, or a directory and all sub-files, from the zip
     * @param {string} name the name of the file to delete
     * @return {JSZip} this JSZip object
     */
    remove: function(name) {
        name = this.root + name;
        var file = this.files[name];
        if (!file) {
            // Look for any folders
            if (name.slice(-1) !== "/") {
                name += "/";
            }
            file = this.files[name];
        }

        if (file && !file.dir) {
            // file
            delete this.files[name];
        } else {
            // maybe a folder, delete recursively
            var kids = this.filter(function(relativePath, file) {
                return file.name.slice(0, name.length) === name;
            });
            for (var i = 0; i < kids.length; i++) {
                delete this.files[kids[i].name];
            }
        }

        return this;
    },

    /**
     * @deprecated This method has been removed in JSZip 3.0, please check the upgrade guide.
     */
    generate: function() {
        throw new Error("This method has been removed in JSZip 3.0, please check the upgrade guide.");
    },

    /**
     * Generate the complete zip file as an internal stream.
     * @param {Object} options the options to generate the zip file :
     * - compression, "STORE" by default.
     * - type, "base64" by default. Values are : string, base64, uint8array, arraybuffer, blob.
     * @return {StreamHelper} the streamed zip file.
     */
    generateInternalStream: function(options) {
        var worker, opts = {};
        try {
            opts = utils.extend(options || {}, {
                streamFiles: false,
                compression: "STORE",
                compressionOptions : null,
                type: "",
                platform: "DOS",
                comment: null,
                mimeType: "application/zip",
                encodeFileName: utf8.utf8encode
            });

            opts.type = opts.type.toLowerCase();
            opts.compression = opts.compression.toUpperCase();

            // "binarystring" is preferred but the internals use "string".
            if(opts.type === "binarystring") {
                opts.type = "string";
            }

            if (!opts.type) {
                throw new Error("No output type specified.");
            }

            utils.checkSupport(opts.type);

            // accept nodejs `process.platform`
            if(
                opts.platform === "darwin" ||
                opts.platform === "freebsd" ||
                opts.platform === "linux" ||
                opts.platform === "sunos"
            ) {
                opts.platform = "UNIX";
            }
            if (opts.platform === "win32") {
                opts.platform = "DOS";
            }

            var comment = opts.comment || this.comment || "";
            worker = generate.generateWorker(this, opts, comment);
        } catch (e) {
            worker = new GenericWorker("error");
            worker.error(e);
        }
        return new StreamHelper(worker, opts.type || "string", opts.mimeType);
    },
    /**
     * Generate the complete zip file asynchronously.
     * @see generateInternalStream
     */
    generateAsync: function(options, onUpdate) {
        return this.generateInternalStream(options).accumulate(onUpdate);
    },
    /**
     * Generate the complete zip file asynchronously.
     * @see generateInternalStream
     */
    generateNodeStream: function(options, onUpdate) {
        options = options || {};
        if (!options.type) {
            options.type = "nodebuffer";
        }
        return this.generateInternalStream(options).toNodejsStream(onUpdate);
    }
};
module.exports = out;

},
function(module,exports,take){
"use strict";

var utils = take(3);
var support = take(4);
var nodejsUtils = take(6);
var GenericWorker = take(8);

/**
 * The following functions come from pako, from pako/lib/utils/strings
 * released under the MIT license, see pako https://github.com/nodeca/pako/
 */

// Table with utf8 lengths (calculated by first byte of sequence)
// Note, that 5 & 6-byte values and some 4-byte values can not be represented in JS,
// because max possible codepoint is 0x10ffff
var _utf8len = new Array(256);
for (var i=0; i<256; i++) {
    _utf8len[i] = (i >= 252 ? 6 : i >= 248 ? 5 : i >= 240 ? 4 : i >= 224 ? 3 : i >= 192 ? 2 : 1);
}
_utf8len[254]=_utf8len[254]=1; // Invalid sequence start

// convert string to array (typed, when possible)
var string2buf = function (str) {
    var buf, c, c2, m_pos, i, str_len = str.length, buf_len = 0;

    // count binary size
    for (m_pos = 0; m_pos < str_len; m_pos++) {
        c = str.charCodeAt(m_pos);
        if ((c & 0xfc00) === 0xd800 && (m_pos+1 < str_len)) {
            c2 = str.charCodeAt(m_pos+1);
            if ((c2 & 0xfc00) === 0xdc00) {
                c = 0x10000 + ((c - 0xd800) << 10) + (c2 - 0xdc00);
                m_pos++;
            }
        }
        buf_len += c < 0x80 ? 1 : c < 0x800 ? 2 : c < 0x10000 ? 3 : 4;
    }

    // allocate buffer
    if (support.uint8array) {
        buf = new Uint8Array(buf_len);
    } else {
        buf = new Array(buf_len);
    }

    // convert
    for (i=0, m_pos = 0; i < buf_len; m_pos++) {
        c = str.charCodeAt(m_pos);
        if ((c & 0xfc00) === 0xd800 && (m_pos+1 < str_len)) {
            c2 = str.charCodeAt(m_pos+1);
            if ((c2 & 0xfc00) === 0xdc00) {
                c = 0x10000 + ((c - 0xd800) << 10) + (c2 - 0xdc00);
                m_pos++;
            }
        }
        if (c < 0x80) {
            /* one byte */
            buf[i++] = c;
        } else if (c < 0x800) {
            /* two bytes */
            buf[i++] = 0xC0 | (c >>> 6);
            buf[i++] = 0x80 | (c & 0x3f);
        } else if (c < 0x10000) {
            /* three bytes */
            buf[i++] = 0xE0 | (c >>> 12);
            buf[i++] = 0x80 | (c >>> 6 & 0x3f);
            buf[i++] = 0x80 | (c & 0x3f);
        } else {
            /* four bytes */
            buf[i++] = 0xf0 | (c >>> 18);
            buf[i++] = 0x80 | (c >>> 12 & 0x3f);
            buf[i++] = 0x80 | (c >>> 6 & 0x3f);
            buf[i++] = 0x80 | (c & 0x3f);
        }
    }

    return buf;
};

// Calculate max possible position in utf8 buffer,
// that will not break sequence. If that's not possible
// - (very small limits) return max size as is.
//
// buf[] - utf8 bytes array
// max   - length limit (mandatory);
var utf8border = function(buf, max) {
    var pos;

    max = max || buf.length;
    if (max > buf.length) { max = buf.length; }

    // go back from last position, until start of sequence found
    pos = max-1;
    while (pos >= 0 && (buf[pos] & 0xC0) === 0x80) { pos--; }

    // Fuckup - very small and broken sequence,
    // return max, because we should return something anyway.
    if (pos < 0) { return max; }

    // If we came to start of buffer - that means vuffer is too small,
    // return max too.
    if (pos === 0) { return max; }

    return (pos + _utf8len[buf[pos]] > max) ? pos : max;
};

// convert array to string
var buf2string = function (buf) {
    var i, out, c, c_len;
    var len = buf.length;

    // Reserve max possible length (2 words per char)
    // NB: by unknown reasons, Array is significantly faster for
    //     String.fromCharCode.apply than Uint16Array.
    var utf16buf = new Array(len*2);

    for (out=0, i=0; i<len;) {
        c = buf[i++];
        // quick process ascii
        if (c < 0x80) { utf16buf[out++] = c; continue; }

        c_len = _utf8len[c];
        // skip 5 & 6 byte codes
        if (c_len > 4) { utf16buf[out++] = 0xfffd; i += c_len-1; continue; }

        // apply mask on first byte
        c &= c_len === 2 ? 0x1f : c_len === 3 ? 0x0f : 0x07;
        // join the rest
        while (c_len > 1 && i < len) {
            c = (c << 6) | (buf[i++] & 0x3f);
            c_len--;
        }

        // terminated by end of string?
        if (c_len > 1) { utf16buf[out++] = 0xfffd; continue; }

        if (c < 0x10000) {
            utf16buf[out++] = c;
        } else {
            c -= 0x10000;
            utf16buf[out++] = 0xd800 | ((c >> 10) & 0x3ff);
            utf16buf[out++] = 0xdc00 | (c & 0x3ff);
        }
    }

    // shrinkBuf(utf16buf, out)
    if (utf16buf.length !== out) {
        if(utf16buf.subarray) {
            utf16buf = utf16buf.subarray(0, out);
        } else {
            utf16buf.length = out;
        }
    }

    // return String.fromCharCode.apply(null, utf16buf);
    return utils.applyFromCharCode(utf16buf);
};


// That's all for the pako functions.


/**
 * Transform a javascript string into an array (typed if possible) of bytes,
 * UTF-8 encoded.
 * @param {String} str the string to encode
 * @return {Array|Uint8Array|Buffer} the UTF-8 encoded string.
 */
exports.utf8encode = function utf8encode(str) {
    if (support.nodebuffer) {
        return nodejsUtils.newBufferFrom(str, "utf-8");
    }

    return string2buf(str);
};


/**
 * Transform a bytes array (or a representation) representing an UTF-8 encoded
 * string into a javascript string.
 * @param {Array|Uint8Array|Buffer} buf the data de decode
 * @return {String} the decoded string.
 */
exports.utf8decode = function utf8decode(buf) {
    if (support.nodebuffer) {
        return utils.transformTo("nodebuffer", buf).toString("utf-8");
    }

    buf = utils.transformTo(support.uint8array ? "uint8array" : "array", buf);

    return buf2string(buf);
};

/**
 * A worker to decode utf8 encoded binary chunks into string chunks.
 * @constructor
 */
function Utf8DecodeWorker() {
    GenericWorker.call(this, "utf-8 decode");
    // the last bytes if a chunk didn't end with a complete codepoint.
    this.leftOver = null;
}
utils.inherits(Utf8DecodeWorker, GenericWorker);

/**
 * @see GenericWorker.processChunk
 */
Utf8DecodeWorker.prototype.processChunk = function (chunk) {

    var data = utils.transformTo(support.uint8array ? "uint8array" : "array", chunk.data);

    // 1st step, re-use what's left of the previous chunk
    if (this.leftOver && this.leftOver.length) {
        if(support.uint8array) {
            var previousData = data;
            data = new Uint8Array(previousData.length + this.leftOver.length);
            data.set(this.leftOver, 0);
            data.set(previousData, this.leftOver.length);
        } else {
            data = this.leftOver.concat(data);
        }
        this.leftOver = null;
    }

    var nextBoundary = utf8border(data);
    var usableData = data;
    if (nextBoundary !== data.length) {
        if (support.uint8array) {
            usableData = data.subarray(0, nextBoundary);
            this.leftOver = data.subarray(nextBoundary, data.length);
        } else {
            usableData = data.slice(0, nextBoundary);
            this.leftOver = data.slice(nextBoundary, data.length);
        }
    }

    this.push({
        data : exports.utf8decode(usableData),
        meta : chunk.meta
    });
};

/**
 * @see GenericWorker.flush
 */
Utf8DecodeWorker.prototype.flush = function () {
    if(this.leftOver && this.leftOver.length) {
        this.push({
            data : exports.utf8decode(this.leftOver),
            meta : {}
        });
        this.leftOver = null;
    }
};
exports.Utf8DecodeWorker = Utf8DecodeWorker;

/**
 * A worker to endcode string chunks into utf8 encoded binary chunks.
 * @constructor
 */
function Utf8EncodeWorker() {
    GenericWorker.call(this, "utf-8 encode");
}
utils.inherits(Utf8EncodeWorker, GenericWorker);

/**
 * @see GenericWorker.processChunk
 */
Utf8EncodeWorker.prototype.processChunk = function (chunk) {
    this.push({
        data : exports.utf8encode(chunk.data),
        meta : chunk.meta
    });
};
exports.Utf8EncodeWorker = Utf8EncodeWorker;

},
function(module,exports,take){
"use strict";

var support = take(4);
var base64 = take(5);
var nodejsUtils = take(6);
var external = take(7);
({});


/**
 * Convert a string that pass as a "binary string": it should represent a byte
 * array but may have > 255 char codes. Be sure to take only the first byte
 * and returns the byte array.
 * @param {String} str the string to transform.
 * @return {Array|Uint8Array} the string in a binary format.
 */
function string2binary(str) {
    var result = null;
    if (support.uint8array) {
        result = new Uint8Array(str.length);
    } else {
        result = new Array(str.length);
    }
    return stringToArrayLike(str, result);
}

/**
 * Create a new blob with the given content and the given type.
 * @param {String|ArrayBuffer} part the content to put in the blob. DO NOT use
 * an Uint8Array because the stock browser of android 4 won't accept it (it
 * will be silently converted to a string, "[object Uint8Array]").
 *
 * Use only ONE part to build the blob to avoid a memory leak in IE11 / Edge:
 * when a large amount of Array is used to create the Blob, the amount of
 * memory consumed is nearly 100 times the original data amount.
 *
 * @param {String} type the mime type of the blob.
 * @return {Blob} the created blob.
 */
exports.newBlob = function(part, type) {
    exports.checkSupport("blob");

    try {
        // Blob constructor
        return new Blob([part], {
            type: type
        });
    }
    catch (e) {

        try {
            // deprecated, browser only, old way
            var Builder = self.BlobBuilder || self.WebKitBlobBuilder || self.MozBlobBuilder || self.MSBlobBuilder;
            var builder = new Builder();
            builder.append(part);
            return builder.getBlob(type);
        }
        catch (e) {

            // well, fuck ?!
            throw new Error("Bug : can't construct the Blob.");
        }
    }


};
/**
 * The identity function.
 * @param {Object} input the input.
 * @return {Object} the same input.
 */
function identity(input) {
    return input;
}

/**
 * Fill in an array with a string.
 * @param {String} str the string to use.
 * @param {Array|ArrayBuffer|Uint8Array|Buffer} array the array to fill in (will be mutated).
 * @return {Array|ArrayBuffer|Uint8Array|Buffer} the updated array.
 */
function stringToArrayLike(str, array) {
    for (var i = 0; i < str.length; ++i) {
        array[i] = str.charCodeAt(i) & 0xFF;
    }
    return array;
}

/**
 * An helper for the function arrayLikeToString.
 * This contains static information and functions that
 * can be optimized by the browser JIT compiler.
 */
var arrayToStringHelper = {
    /**
     * Transform an array of int into a string, chunk by chunk.
     * See the performances notes on arrayLikeToString.
     * @param {Array|ArrayBuffer|Uint8Array|Buffer} array the array to transform.
     * @param {String} type the type of the array.
     * @param {Integer} chunk the chunk size.
     * @return {String} the resulting string.
     * @throws Error if the chunk is too big for the stack.
     */
    stringifyByChunk: function(array, type, chunk) {
        var result = [], k = 0, len = array.length;
        // shortcut
        if (len <= chunk) {
            return String.fromCharCode.apply(null, array);
        }
        while (k < len) {
            if (type === "array" || type === "nodebuffer") {
                result.push(String.fromCharCode.apply(null, array.slice(k, Math.min(k + chunk, len))));
            }
            else {
                result.push(String.fromCharCode.apply(null, array.subarray(k, Math.min(k + chunk, len))));
            }
            k += chunk;
        }
        return result.join("");
    },
    /**
     * Call String.fromCharCode on every item in the array.
     * This is the naive implementation, which generate A LOT of intermediate string.
     * This should be used when everything else fail.
     * @param {Array|ArrayBuffer|Uint8Array|Buffer} array the array to transform.
     * @return {String} the result.
     */
    stringifyByChar: function(array){
        var resultStr = "";
        for(var i = 0; i < array.length; i++) {
            resultStr += String.fromCharCode(array[i]);
        }
        return resultStr;
    },
    applyCanBeUsed : {
        /**
         * true if the browser accepts to use String.fromCharCode on Uint8Array
         */
        uint8array : (function () {
            try {
                return support.uint8array && String.fromCharCode.apply(null, new Uint8Array(1)).length === 1;
            } catch (e) {
                return false;
            }
        })(),
        /**
         * true if the browser accepts to use String.fromCharCode on nodejs Buffer.
         */
        nodebuffer : (function () {
            try {
                return support.nodebuffer && String.fromCharCode.apply(null, nodejsUtils.allocBuffer(1)).length === 1;
            } catch (e) {
                return false;
            }
        })()
    }
};

/**
 * Transform an array-like object to a string.
 * @param {Array|ArrayBuffer|Uint8Array|Buffer} array the array to transform.
 * @return {String} the result.
 */
function arrayLikeToString(array) {
    // Performances notes :
    // --------------------
    // String.fromCharCode.apply(null, array) is the fastest, see
    // see http://jsperf.com/converting-a-uint8array-to-a-string/2
    // but the stack is limited (and we can get huge arrays !).
    //
    // result += String.fromCharCode(array[i]); generate too many strings !
    //
    // This code is inspired by http://jsperf.com/arraybuffer-to-string-apply-performance/2
    // TODO : we now have workers that split the work. Do we still need that ?
    var chunk = 65536,
        type = exports.getTypeOf(array),
        canUseApply = true;
    if (type === "uint8array") {
        canUseApply = arrayToStringHelper.applyCanBeUsed.uint8array;
    } else if (type === "nodebuffer") {
        canUseApply = arrayToStringHelper.applyCanBeUsed.nodebuffer;
    }

    if (canUseApply) {
        while (chunk > 1) {
            try {
                return arrayToStringHelper.stringifyByChunk(array, type, chunk);
            } catch (e) {
                chunk = Math.floor(chunk / 2);
            }
        }
    }

    // no apply or chunk error : slow and painful algorithm
    // default browser on android 4.*
    return arrayToStringHelper.stringifyByChar(array);
}

exports.applyFromCharCode = arrayLikeToString;


/**
 * Copy the data from an array-like to an other array-like.
 * @param {Array|ArrayBuffer|Uint8Array|Buffer} arrayFrom the origin array.
 * @param {Array|ArrayBuffer|Uint8Array|Buffer} arrayTo the destination array which will be mutated.
 * @return {Array|ArrayBuffer|Uint8Array|Buffer} the updated destination array.
 */
function arrayLikeToArrayLike(arrayFrom, arrayTo) {
    for (var i = 0; i < arrayFrom.length; i++) {
        arrayTo[i] = arrayFrom[i];
    }
    return arrayTo;
}

// a matrix containing functions to transform everything into everything.
var transform = {};

// string to ?
transform["string"] = {
    "string": identity,
    "array": function(input) {
        return stringToArrayLike(input, new Array(input.length));
    },
    "arraybuffer": function(input) {
        return transform["string"]["uint8array"](input).buffer;
    },
    "uint8array": function(input) {
        return stringToArrayLike(input, new Uint8Array(input.length));
    },
    "nodebuffer": function(input) {
        return stringToArrayLike(input, nodejsUtils.allocBuffer(input.length));
    }
};

// array to ?
transform["array"] = {
    "string": arrayLikeToString,
    "array": identity,
    "arraybuffer": function(input) {
        return (new Uint8Array(input)).buffer;
    },
    "uint8array": function(input) {
        return new Uint8Array(input);
    },
    "nodebuffer": function(input) {
        return nodejsUtils.newBufferFrom(input);
    }
};

// arraybuffer to ?
transform["arraybuffer"] = {
    "string": function(input) {
        return arrayLikeToString(new Uint8Array(input));
    },
    "array": function(input) {
        return arrayLikeToArrayLike(new Uint8Array(input), new Array(input.byteLength));
    },
    "arraybuffer": identity,
    "uint8array": function(input) {
        return new Uint8Array(input);
    },
    "nodebuffer": function(input) {
        return nodejsUtils.newBufferFrom(new Uint8Array(input));
    }
};

// uint8array to ?
transform["uint8array"] = {
    "string": arrayLikeToString,
    "array": function(input) {
        return arrayLikeToArrayLike(input, new Array(input.length));
    },
    "arraybuffer": function(input) {
        return input.buffer;
    },
    "uint8array": identity,
    "nodebuffer": function(input) {
        return nodejsUtils.newBufferFrom(input);
    }
};

// nodebuffer to ?
transform["nodebuffer"] = {
    "string": arrayLikeToString,
    "array": function(input) {
        return arrayLikeToArrayLike(input, new Array(input.length));
    },
    "arraybuffer": function(input) {
        return transform["nodebuffer"]["uint8array"](input).buffer;
    },
    "uint8array": function(input) {
        return arrayLikeToArrayLike(input, new Uint8Array(input.length));
    },
    "nodebuffer": identity
};

/**
 * Transform an input into any type.
 * The supported output type are : string, array, uint8array, arraybuffer, nodebuffer.
 * If no output type is specified, the unmodified input will be returned.
 * @param {String} outputType the output type.
 * @param {String|Array|ArrayBuffer|Uint8Array|Buffer} input the input to convert.
 * @throws {Error} an Error if the browser doesn't support the requested output type.
 */
exports.transformTo = function(outputType, input) {
    if (!input) {
        // undefined, null, etc
        // an empty string won't harm.
        input = "";
    }
    if (!outputType) {
        return input;
    }
    exports.checkSupport(outputType);
    var inputType = exports.getTypeOf(input);
    var result = transform[inputType][outputType](input);
    return result;
};

/**
 * Resolve all relative path components, "." and "..", in a path. If these relative components
 * traverse above the root then the resulting path will only contain the final path component.
 *
 * All empty components, e.g. "//", are removed.
 * @param {string} path A path with / or \ separators
 * @returns {string} The path with all relative path components resolved.
 */
exports.resolve = function(path) {
    var parts = path.split("/");
    var result = [];
    for (var index = 0; index < parts.length; index++) {
        var part = parts[index];
        // Allow the first and last component to be empty for trailing slashes.
        if (part === "." || (part === "" && index !== 0 && index !== parts.length - 1)) {
            continue;
        } else if (part === "..") {
            result.pop();
        } else {
            result.push(part);
        }
    }
    return result.join("/");
};

/**
 * Return the type of the input.
 * The type will be in a format valid for JSZip.utils.transformTo : string, array, uint8array, arraybuffer.
 * @param {Object} input the input to identify.
 * @return {String} the (lowercase) type of the input.
 */
exports.getTypeOf = function(input) {
    if (typeof input === "string") {
        return "string";
    }
    if (Object.prototype.toString.call(input) === "[object Array]") {
        return "array";
    }
    if (support.nodebuffer && nodejsUtils.isBuffer(input)) {
        return "nodebuffer";
    }
    if (support.uint8array && input instanceof Uint8Array) {
        return "uint8array";
    }
    if (support.arraybuffer && input instanceof ArrayBuffer) {
        return "arraybuffer";
    }
};

/**
 * Throw an exception if the type is not supported.
 * @param {String} type the type to check.
 * @throws {Error} an Error if the browser doesn't support the requested type.
 */
exports.checkSupport = function(type) {
    var supported = support[type.toLowerCase()];
    if (!supported) {
        throw new Error(type + " is not supported by this platform");
    }
};

exports.MAX_VALUE_16BITS = 65535;
exports.MAX_VALUE_32BITS = -1; // well, "\xFF\xFF\xFF\xFF\xFF\xFF\xFF\xFF" is parsed as -1

/**
 * Prettify a string read as binary.
 * @param {string} str the string to prettify.
 * @return {string} a pretty string.
 */
exports.pretty = function(str) {
    var res = "",
        code, i;
    for (i = 0; i < (str || "").length; i++) {
        code = str.charCodeAt(i);
        res += "\\x" + (code < 16 ? "0" : "") + code.toString(16).toUpperCase();
    }
    return res;
};

/**
 * Defer the call of a function.
 * @param {Function} callback the function to call asynchronously.
 * @param {Array} args the arguments to give to the callback.
 */
exports.delay = function(callback, args, self) {
    setImmediate(function () {
        callback.apply(self || null, args || []);
    });
};

/**
 * Extends a prototype with an other, without calling a constructor with
 * side effects. Inspired by nodejs' `utils.inherits`
 * @param {Function} ctor the constructor to augment
 * @param {Function} superCtor the parent constructor to use
 */
exports.inherits = function (ctor, superCtor) {
    var Obj = function() {};
    Obj.prototype = superCtor.prototype;
    ctor.prototype = new Obj();
};

/**
 * Merge the objects passed as parameters into a new one.
 * @private
 * @param {...Object} var_args All objects to merge.
 * @return {Object} a new object with the data of the others.
 */
exports.extend = function() {
    var result = {}, i, attr;
    for (i = 0; i < arguments.length; i++) { // arguments is not enumerable in some browsers
        for (attr in arguments[i]) {
            if (Object.prototype.hasOwnProperty.call(arguments[i], attr) && typeof result[attr] === "undefined") {
                result[attr] = arguments[i][attr];
            }
        }
    }
    return result;
};

/**
 * Transform arbitrary content into a Promise.
 * @param {String} name a name for the content being processed.
 * @param {Object} inputData the content to process.
 * @param {Boolean} isBinary true if the content is not an unicode string
 * @param {Boolean} isOptimizedBinaryString true if the string content only has one byte per character.
 * @param {Boolean} isBase64 true if the string content is encoded with base64.
 * @return {Promise} a promise in a format usable by JSZip.
 */
exports.prepareContent = function(name, inputData, isBinary, isOptimizedBinaryString, isBase64) {

    // if inputData is already a promise, this flatten it.
    var promise = external.Promise.resolve(inputData).then(function(data) {


        var isBlob = support.blob && (data instanceof Blob || ["[object File]", "[object Blob]"].indexOf(Object.prototype.toString.call(data)) !== -1);

        if (isBlob && typeof FileReader !== "undefined") {
            return new external.Promise(function (resolve, reject) {
                var reader = new FileReader();

                reader.onload = function(e) {
                    resolve(e.target.result);
                };
                reader.onerror = function(e) {
                    reject(e.target.error);
                };
                reader.readAsArrayBuffer(data);
            });
        } else {
            return data;
        }
    });

    return promise.then(function(data) {
        var dataType = exports.getTypeOf(data);

        if (!dataType) {
            return external.Promise.reject(
                new Error("Can't read the data of '" + name + "'. Is it " +
                          "in a supported JavaScript type (String, Blob, ArrayBuffer, etc) ?")
            );
        }
        // special case : it's way easier to work with Uint8Array than with ArrayBuffer
        if (dataType === "arraybuffer") {
            data = exports.transformTo("uint8array", data);
        } else if (dataType === "string") {
            if (isBase64) {
                data = base64.decode(data);
            }
            else if (isBinary) {
                // optimizedBinaryString === true means that the file has already been filtered with a 0xFF mask
                if (isOptimizedBinaryString !== true) {
                    // this is a string, not in a base64 format.
                    // Be sure that this is a correct "binary string"
                    data = string2binary(data);
                }
            }
        }
        return data;
    });
};

},
function(module,exports,take){
"use strict";

exports.base64 = true;
exports.array = true;
exports.string = true;
exports.arraybuffer = typeof ArrayBuffer !== "undefined" && typeof Uint8Array !== "undefined";
exports.nodebuffer = typeof Buffer !== "undefined";
// contains true if JSZip can read/generate Uint8Array, false otherwise.
exports.uint8array = typeof Uint8Array !== "undefined";

if (typeof ArrayBuffer === "undefined") {
    exports.blob = false;
}
else {
    var buffer = new ArrayBuffer(0);
    try {
        exports.blob = new Blob([buffer], {
            type: "application/zip"
        }).size === 0;
    }
    catch (e) {
        try {
            var Builder = self.BlobBuilder || self.WebKitBlobBuilder || self.MozBlobBuilder || self.MSBlobBuilder;
            var builder = new Builder();
            builder.append(buffer);
            exports.blob = builder.getBlob("application/zip").size === 0;
        }
        catch (e) {
            exports.blob = false;
        }
    }
}

try {
    exports.nodestream = !!({}).Readable;
} catch(e) {
    exports.nodestream = false;
}

},
function(module,exports,take){
"use strict";
var utils = take(3);
var support = take(4);
// private property
var _keyStr = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/=";


// public method for encoding
exports.encode = function(input) {
    var output = [];
    var chr1, chr2, chr3, enc1, enc2, enc3, enc4;
    var i = 0, len = input.length, remainingBytes = len;

    var isArray = utils.getTypeOf(input) !== "string";
    while (i < input.length) {
        remainingBytes = len - i;

        if (!isArray) {
            chr1 = input.charCodeAt(i++);
            chr2 = i < len ? input.charCodeAt(i++) : 0;
            chr3 = i < len ? input.charCodeAt(i++) : 0;
        } else {
            chr1 = input[i++];
            chr2 = i < len ? input[i++] : 0;
            chr3 = i < len ? input[i++] : 0;
        }

        enc1 = chr1 >> 2;
        enc2 = ((chr1 & 3) << 4) | (chr2 >> 4);
        enc3 = remainingBytes > 1 ? (((chr2 & 15) << 2) | (chr3 >> 6)) : 64;
        enc4 = remainingBytes > 2 ? (chr3 & 63) : 64;

        output.push(_keyStr.charAt(enc1) + _keyStr.charAt(enc2) + _keyStr.charAt(enc3) + _keyStr.charAt(enc4));

    }

    return output.join("");
};

// public method for decoding
exports.decode = function(input) {
    var chr1, chr2, chr3;
    var enc1, enc2, enc3, enc4;
    var i = 0, resultIndex = 0;

    var dataUrlPrefix = "data:";

    if (input.substr(0, dataUrlPrefix.length) === dataUrlPrefix) {
        // This is a common error: people give a data url
        // (data:image/png;base64,iVBOR...) with a {base64: true} and
        // wonders why things don't work.
        // We can detect that the string input looks like a data url but we
        // *can't* be sure it is one: removing everything up to the comma would
        // be too dangerous.
        throw new Error("Invalid base64 input, it looks like a data url.");
    }

    input = input.replace(/[^A-Za-z0-9+/=]/g, "");

    var totalLength = input.length * 3 / 4;
    if(input.charAt(input.length - 1) === _keyStr.charAt(64)) {
        totalLength--;
    }
    if(input.charAt(input.length - 2) === _keyStr.charAt(64)) {
        totalLength--;
    }
    if (totalLength % 1 !== 0) {
        // totalLength is not an integer, the length does not match a valid
        // base64 content. That can happen if:
        // - the input is not a base64 content
        // - the input is *almost* a base64 content, with a extra chars at the
        //   beginning or at the end
        // - the input uses a base64 variant (base64url for example)
        throw new Error("Invalid base64 input, bad content length.");
    }
    var output;
    if (support.uint8array) {
        output = new Uint8Array(totalLength|0);
    } else {
        output = new Array(totalLength|0);
    }

    while (i < input.length) {

        enc1 = _keyStr.indexOf(input.charAt(i++));
        enc2 = _keyStr.indexOf(input.charAt(i++));
        enc3 = _keyStr.indexOf(input.charAt(i++));
        enc4 = _keyStr.indexOf(input.charAt(i++));

        chr1 = (enc1 << 2) | (enc2 >> 4);
        chr2 = ((enc2 & 15) << 4) | (enc3 >> 2);
        chr3 = ((enc3 & 3) << 6) | enc4;

        output[resultIndex++] = chr1;

        if (enc3 !== 64) {
            output[resultIndex++] = chr2;
        }
        if (enc4 !== 64) {
            output[resultIndex++] = chr3;
        }

    }

    return output;
};

},
function(module,exports,take){
"use strict";

module.exports = {
    /**
     * True if this is running in Nodejs, will be undefined in a browser.
     * In a browser, browserify won't include this file and the whole module
     * will be resolved an empty object.
     */
    isNode : typeof Buffer !== "undefined",
    /**
     * Create a new nodejs Buffer from an existing content.
     * @param {Object} data the data to pass to the constructor.
     * @param {String} encoding the encoding to use.
     * @return {Buffer} a new Buffer.
     */
    newBufferFrom: function(data, encoding) {
        if (Buffer.from && Buffer.from !== Uint8Array.from) {
            return Buffer.from(data, encoding);
        } else {
            if (typeof data === "number") {
                // Safeguard for old Node.js versions. On newer versions,
                // Buffer.from(number) / Buffer(number, encoding) already throw.
                throw new Error("The \"data\" argument must not be a number");
            }
            return new Buffer(data, encoding);
        }
    },
    /**
     * Create a new nodejs Buffer with the specified size.
     * @param {Integer} size the size of the buffer.
     * @return {Buffer} a new Buffer.
     */
    allocBuffer: function (size) {
        if (Buffer.alloc) {
            return Buffer.alloc(size);
        } else {
            var buf = new Buffer(size);
            buf.fill(0);
            return buf;
        }
    },
    /**
     * Find out if an object is a Buffer.
     * @param {Object} b the object to test.
     * @return {Boolean} true if the object is a Buffer, false otherwise.
     */
    isBuffer : function(b){
        return Buffer.isBuffer(b);
    },

    isStream : function (obj) {
        return obj &&
            typeof obj.on === "function" &&
            typeof obj.pause === "function" &&
            typeof obj.resume === "function";
    }
};

},
function(module,exports,take){
"use strict";

// load the global object first:
// - it should be better integrated in the system (unhandledRejection in node)
// - the environment may have a custom Promise implementation (see zone.js)
var ES6Promise = null;
if (typeof Promise !== "undefined") {
    ES6Promise = Promise;
} else {
    ES6Promise = Promise;
}

/**
 * Let the user use/change some implementations.
 */
module.exports = {
    Promise: ES6Promise
};

},
function(module,exports,take){
"use strict";

/**
 * A worker that does nothing but passing chunks to the next one. This is like
 * a nodejs stream but with some differences. On the good side :
 * - it works on IE 6-9 without any issue / polyfill
 * - it weights less than the full dependencies bundled with browserify
 * - it forwards errors (no need to declare an error handler EVERYWHERE)
 *
 * A chunk is an object with 2 attributes : `meta` and `data`. The former is an
 * object containing anything (`percent` for example), see each worker for more
 * details. The latter is the real data (String, Uint8Array, etc).
 *
 * @constructor
 * @param {String} name the name of the stream (mainly used for debugging purposes)
 */
function GenericWorker(name) {
    // the name of the worker
    this.name = name || "default";
    // an object containing metadata about the workers chain
    this.streamInfo = {};
    // an error which happened when the worker was paused
    this.generatedError = null;
    // an object containing metadata to be merged by this worker into the general metadata
    this.extraStreamInfo = {};
    // true if the stream is paused (and should not do anything), false otherwise
    this.isPaused = true;
    // true if the stream is finished (and should not do anything), false otherwise
    this.isFinished = false;
    // true if the stream is locked to prevent further structure updates (pipe), false otherwise
    this.isLocked = false;
    // the event listeners
    this._listeners = {
        "data":[],
        "end":[],
        "error":[]
    };
    // the previous worker, if any
    this.previous = null;
}

GenericWorker.prototype = {
    /**
     * Push a chunk to the next workers.
     * @param {Object} chunk the chunk to push
     */
    push : function (chunk) {
        this.emit("data", chunk);
    },
    /**
     * End the stream.
     * @return {Boolean} true if this call ended the worker, false otherwise.
     */
    end : function () {
        if (this.isFinished) {
            return false;
        }

        this.flush();
        try {
            this.emit("end");
            this.cleanUp();
            this.isFinished = true;
        } catch (e) {
            this.emit("error", e);
        }
        return true;
    },
    /**
     * End the stream with an error.
     * @param {Error} e the error which caused the premature end.
     * @return {Boolean} true if this call ended the worker with an error, false otherwise.
     */
    error : function (e) {
        if (this.isFinished) {
            return false;
        }

        if(this.isPaused) {
            this.generatedError = e;
        } else {
            this.isFinished = true;

            this.emit("error", e);

            // in the workers chain exploded in the middle of the chain,
            // the error event will go downward but we also need to notify
            // workers upward that there has been an error.
            if(this.previous) {
                this.previous.error(e);
            }

            this.cleanUp();
        }
        return true;
    },
    /**
     * Add a callback on an event.
     * @param {String} name the name of the event (data, end, error)
     * @param {Function} listener the function to call when the event is triggered
     * @return {GenericWorker} the current object for chainability
     */
    on : function (name, listener) {
        this._listeners[name].push(listener);
        return this;
    },
    /**
     * Clean any references when a worker is ending.
     */
    cleanUp : function () {
        this.streamInfo = this.generatedError = this.extraStreamInfo = null;
        this._listeners = [];
    },
    /**
     * Trigger an event. This will call registered callback with the provided arg.
     * @param {String} name the name of the event (data, end, error)
     * @param {Object} arg the argument to call the callback with.
     */
    emit : function (name, arg) {
        if (this._listeners[name]) {
            for(var i = 0; i < this._listeners[name].length; i++) {
                this._listeners[name][i].call(this, arg);
            }
        }
    },
    /**
     * Chain a worker with an other.
     * @param {Worker} next the worker receiving events from the current one.
     * @return {worker} the next worker for chainability
     */
    pipe : function (next) {
        return next.registerPrevious(this);
    },
    /**
     * Same as `pipe` in the other direction.
     * Using an API with `pipe(next)` is very easy.
     * Implementing the API with the point of view of the next one registering
     * a source is easier, see the ZipFileWorker.
     * @param {Worker} previous the previous worker, sending events to this one
     * @return {Worker} the current worker for chainability
     */
    registerPrevious : function (previous) {
        if (this.isLocked) {
            throw new Error("The stream '" + this + "' has already been used.");
        }

        // sharing the streamInfo...
        this.streamInfo = previous.streamInfo;
        // ... and adding our own bits
        this.mergeStreamInfo();
        this.previous =  previous;
        var self = this;
        previous.on("data", function (chunk) {
            self.processChunk(chunk);
        });
        previous.on("end", function () {
            self.end();
        });
        previous.on("error", function (e) {
            self.error(e);
        });
        return this;
    },
    /**
     * Pause the stream so it doesn't send events anymore.
     * @return {Boolean} true if this call paused the worker, false otherwise.
     */
    pause : function () {
        if(this.isPaused || this.isFinished) {
            return false;
        }
        this.isPaused = true;

        if(this.previous) {
            this.previous.pause();
        }
        return true;
    },
    /**
     * Resume a paused stream.
     * @return {Boolean} true if this call resumed the worker, false otherwise.
     */
    resume : function () {
        if(!this.isPaused || this.isFinished) {
            return false;
        }
        this.isPaused = false;

        // if true, the worker tried to resume but failed
        var withError = false;
        if(this.generatedError) {
            this.error(this.generatedError);
            withError = true;
        }
        if(this.previous) {
            this.previous.resume();
        }

        return !withError;
    },
    /**
     * Flush any remaining bytes as the stream is ending.
     */
    flush : function () {},
    /**
     * Process a chunk. This is usually the method overridden.
     * @param {Object} chunk the chunk to process.
     */
    processChunk : function(chunk) {
        this.push(chunk);
    },
    /**
     * Add a key/value to be added in the workers chain streamInfo once activated.
     * @param {String} key the key to use
     * @param {Object} value the associated value
     * @return {Worker} the current worker for chainability
     */
    withStreamInfo : function (key, value) {
        this.extraStreamInfo[key] = value;
        this.mergeStreamInfo();
        return this;
    },
    /**
     * Merge this worker's streamInfo into the chain's streamInfo.
     */
    mergeStreamInfo : function () {
        for(var key in this.extraStreamInfo) {
            if (!Object.prototype.hasOwnProperty.call(this.extraStreamInfo, key)) {
                continue;
            }
            this.streamInfo[key] = this.extraStreamInfo[key];
        }
    },

    /**
     * Lock the stream to prevent further updates on the workers chain.
     * After calling this method, all calls to pipe will fail.
     */
    lock: function () {
        if (this.isLocked) {
            throw new Error("The stream '" + this + "' has already been used.");
        }
        this.isLocked = true;
        if (this.previous) {
            this.previous.lock();
        }
    },

    /**
     *
     * Pretty print the workers chain.
     */
    toString : function () {
        var me = "Worker " + this.name;
        if (this.previous) {
            return this.previous + " -> " + me;
        } else {
            return me;
        }
    }
};

module.exports = GenericWorker;

},
function(module,exports,take){
"use strict";

var utils = take(3);
var ConvertWorker = take(10);
var GenericWorker = take(8);
var base64 = take(5);
var support = take(4);
var external = take(7);

var NodejsStreamOutputAdapter = null;
if (support.nodestream) {
    try {
        NodejsStreamOutputAdapter = take(11);
    } catch(e) {
        // ignore
    }
}

/**
 * Apply the final transformation of the data. If the user wants a Blob for
 * example, it's easier to work with an U8intArray and finally do the
 * ArrayBuffer/Blob conversion.
 * @param {String} type the name of the final type
 * @param {String|Uint8Array|Buffer} content the content to transform
 * @param {String} mimeType the mime type of the content, if applicable.
 * @return {String|Uint8Array|ArrayBuffer|Buffer|Blob} the content in the right format.
 */
function transformZipOutput(type, content, mimeType) {
    switch(type) {
    case "blob" :
        return utils.newBlob(utils.transformTo("arraybuffer", content), mimeType);
    case "base64" :
        return base64.encode(content);
    default :
        return utils.transformTo(type, content);
    }
}

/**
 * Concatenate an array of data of the given type.
 * @param {String} type the type of the data in the given array.
 * @param {Array} dataArray the array containing the data chunks to concatenate
 * @return {String|Uint8Array|Buffer} the concatenated data
 * @throws Error if the asked type is unsupported
 */
function concat (type, dataArray) {
    var i, index = 0, res = null, totalLength = 0;
    for(i = 0; i < dataArray.length; i++) {
        totalLength += dataArray[i].length;
    }
    switch(type) {
    case "string":
        return dataArray.join("");
    case "array":
        return Array.prototype.concat.apply([], dataArray);
    case "uint8array":
        res = new Uint8Array(totalLength);
        for(i = 0; i < dataArray.length; i++) {
            res.set(dataArray[i], index);
            index += dataArray[i].length;
        }
        return res;
    case "nodebuffer":
        return Buffer.concat(dataArray);
    default:
        throw new Error("concat : unsupported type '"  + type + "'");
    }
}

/**
 * Listen a StreamHelper, accumulate its content and concatenate it into a
 * complete block.
 * @param {StreamHelper} helper the helper to use.
 * @param {Function} updateCallback a callback called on each update. Called
 * with one arg :
 * - the metadata linked to the update received.
 * @return Promise the promise for the accumulation.
 */
function accumulate(helper, updateCallback) {
    return new external.Promise(function (resolve, reject){
        var dataArray = [];
        var chunkType = helper._internalType,
            resultType = helper._outputType,
            mimeType = helper._mimeType;
        helper
            .on("data", function (data, meta) {
                dataArray.push(data);
                if(updateCallback) {
                    updateCallback(meta);
                }
            })
            .on("error", function(err) {
                dataArray = [];
                reject(err);
            })
            .on("end", function (){
                try {
                    var result = transformZipOutput(resultType, concat(chunkType, dataArray), mimeType);
                    resolve(result);
                } catch (e) {
                    reject(e);
                }
                dataArray = [];
            })
            .resume();
    });
}

/**
 * An helper to easily use workers outside of JSZip.
 * @constructor
 * @param {Worker} worker the worker to wrap
 * @param {String} outputType the type of data expected by the use
 * @param {String} mimeType the mime type of the content, if applicable.
 */
function StreamHelper(worker, outputType, mimeType) {
    var internalType = outputType;
    switch(outputType) {
    case "blob":
    case "arraybuffer":
        internalType = "uint8array";
        break;
    case "base64":
        internalType = "string";
        break;
    }

    try {
        // the type used internally
        this._internalType = internalType;
        // the type used to output results
        this._outputType = outputType;
        // the mime type
        this._mimeType = mimeType;
        utils.checkSupport(internalType);
        this._worker = worker.pipe(new ConvertWorker(internalType));
        // the last workers can be rewired without issues but we need to
        // prevent any updates on previous workers.
        worker.lock();
    } catch(e) {
        this._worker = new GenericWorker("error");
        this._worker.error(e);
    }
}

StreamHelper.prototype = {
    /**
     * Listen a StreamHelper, accumulate its content and concatenate it into a
     * complete block.
     * @param {Function} updateCb the update callback.
     * @return Promise the promise for the accumulation.
     */
    accumulate : function (updateCb) {
        return accumulate(this, updateCb);
    },
    /**
     * Add a listener on an event triggered on a stream.
     * @param {String} evt the name of the event
     * @param {Function} fn the listener
     * @return {StreamHelper} the current helper.
     */
    on : function (evt, fn) {
        var self = this;

        if(evt === "data") {
            this._worker.on(evt, function (chunk) {
                fn.call(self, chunk.data, chunk.meta);
            });
        } else {
            this._worker.on(evt, function () {
                utils.delay(fn, arguments, self);
            });
        }
        return this;
    },
    /**
     * Resume the flow of chunks.
     * @return {StreamHelper} the current helper.
     */
    resume : function () {
        utils.delay(this._worker.resume, [], this._worker);
        return this;
    },
    /**
     * Pause the flow of chunks.
     * @return {StreamHelper} the current helper.
     */
    pause : function () {
        this._worker.pause();
        return this;
    },
    /**
     * Return a nodejs stream for this helper.
     * @param {Function} updateCb the update callback.
     * @return {NodejsStreamOutputAdapter} the nodejs stream.
     */
    toNodejsStream : function (updateCb) {
        utils.checkSupport("nodestream");
        if (this._outputType !== "nodebuffer") {
            // an object stream containing blob/arraybuffer/uint8array/string
            // is strange and I don't know if it would be useful.
            // I you find this comment and have a good usecase, please open a
            // bug report !
            throw new Error(this._outputType + " is not supported by this method");
        }

        return new NodejsStreamOutputAdapter(this, {
            objectMode : this._outputType !== "nodebuffer"
        }, updateCb);
    }
};


module.exports = StreamHelper;

},
function(module,exports,take){
"use strict";

var GenericWorker = take(8);
var utils = take(3);

/**
 * A worker which convert chunks to a specified type.
 * @constructor
 * @param {String} destType the destination type.
 */
function ConvertWorker(destType) {
    GenericWorker.call(this, "ConvertWorker to " + destType);
    this.destType = destType;
}
utils.inherits(ConvertWorker, GenericWorker);

/**
 * @see GenericWorker.processChunk
 */
ConvertWorker.prototype.processChunk = function (chunk) {
    this.push({
        data : utils.transformTo(this.destType, chunk.data),
        meta : chunk.meta
    });
};
module.exports = ConvertWorker;

},
function(module,exports,take){
"use strict";

var Readable = ({}).Readable;

var utils = take(3);
utils.inherits(NodejsStreamOutputAdapter, Readable);

/**
* A nodejs stream using a worker as source.
* @see the SourceWrapper in http://nodejs.org/api/stream.html
* @constructor
* @param {StreamHelper} helper the helper wrapping the worker
* @param {Object} options the nodejs stream options
* @param {Function} updateCb the update callback.
*/
function NodejsStreamOutputAdapter(helper, options, updateCb) {
    Readable.call(this, options);
    this._helper = helper;

    var self = this;
    helper.on("data", function (data, meta) {
        if (!self.push(data)) {
            self._helper.pause();
        }
        if(updateCb) {
            updateCb(meta);
        }
    })
        .on("error", function(e) {
            self.emit("error", e);
        })
        .on("end", function () {
            self.push(null);
        });
}


NodejsStreamOutputAdapter.prototype._read = function() {
    this._helper.resume();
};

module.exports = NodejsStreamOutputAdapter;

},
function(module,exports,take){
"use strict";
exports.base64 = false;
exports.binary = false;
exports.dir = false;
exports.createFolders = true;
exports.date = null;
exports.compression = null;
exports.compressionOptions = null;
exports.comment = null;
exports.unixPermissions = null;
exports.dosPermissions = null;

},
function(module,exports,take){
"use strict";

var external = take(7);
var DataWorker = take(14);
var Crc32Probe = take(15);
var DataLengthProbe = take(17);

/**
 * Represent a compressed object, with everything needed to decompress it.
 * @constructor
 * @param {number} compressedSize the size of the data compressed.
 * @param {number} uncompressedSize the size of the data after decompression.
 * @param {number} crc32 the crc32 of the decompressed file.
 * @param {object} compression the type of compression, see lib/compressions.js.
 * @param {String|ArrayBuffer|Uint8Array|Buffer} data the compressed data.
 */
function CompressedObject(compressedSize, uncompressedSize, crc32, compression, data) {
    this.compressedSize = compressedSize;
    this.uncompressedSize = uncompressedSize;
    this.crc32 = crc32;
    this.compression = compression;
    this.compressedContent = data;
}

CompressedObject.prototype = {
    /**
     * Create a worker to get the uncompressed content.
     * @return {GenericWorker} the worker.
     */
    getContentWorker: function () {
        var worker = new DataWorker(external.Promise.resolve(this.compressedContent))
            .pipe(this.compression.uncompressWorker())
            .pipe(new DataLengthProbe("data_length"));

        var that = this;
        worker.on("end", function () {
            if (this.streamInfo["data_length"] !== that.uncompressedSize) {
                throw new Error("Bug : uncompressed data size mismatch");
            }
        });
        return worker;
    },
    /**
     * Create a worker to get the compressed content.
     * @return {GenericWorker} the worker.
     */
    getCompressedWorker: function () {
        return new DataWorker(external.Promise.resolve(this.compressedContent))
            .withStreamInfo("compressedSize", this.compressedSize)
            .withStreamInfo("uncompressedSize", this.uncompressedSize)
            .withStreamInfo("crc32", this.crc32)
            .withStreamInfo("compression", this.compression)
        ;
    }
};

/**
 * Chain the given worker with other workers to compress the content with the
 * given compression.
 * @param {GenericWorker} uncompressedWorker the worker to pipe.
 * @param {Object} compression the compression object.
 * @param {Object} compressionOptions the options to use when compressing.
 * @return {GenericWorker} the new worker compressing the content.
 */
CompressedObject.createWorkerFrom = function (uncompressedWorker, compression, compressionOptions) {
    return uncompressedWorker
        .pipe(new Crc32Probe())
        .pipe(new DataLengthProbe("uncompressedSize"))
        .pipe(compression.compressWorker(compressionOptions))
        .pipe(new DataLengthProbe("compressedSize"))
        .withStreamInfo("compression", compression);
};

module.exports = CompressedObject;

},
function(module,exports,take){
"use strict";

var utils = take(3);
var GenericWorker = take(8);

// the size of the generated chunks
// TODO expose this as a public variable
var DEFAULT_BLOCK_SIZE = 16 * 1024;

/**
 * A worker that reads a content and emits chunks.
 * @constructor
 * @param {Promise} dataP the promise of the data to split
 */
function DataWorker(dataP) {
    GenericWorker.call(this, "DataWorker");
    var self = this;
    this.dataIsReady = false;
    this.index = 0;
    this.max = 0;
    this.data = null;
    this.type = "";

    this._tickScheduled = false;

    dataP.then(function (data) {
        self.dataIsReady = true;
        self.data = data;
        self.max = data && data.length || 0;
        self.type = utils.getTypeOf(data);
        if(!self.isPaused) {
            self._tickAndRepeat();
        }
    }, function (e) {
        self.error(e);
    });
}

utils.inherits(DataWorker, GenericWorker);

/**
 * @see GenericWorker.cleanUp
 */
DataWorker.prototype.cleanUp = function () {
    GenericWorker.prototype.cleanUp.call(this);
    this.data = null;
};

/**
 * @see GenericWorker.resume
 */
DataWorker.prototype.resume = function () {
    if(!GenericWorker.prototype.resume.call(this)) {
        return false;
    }

    if (!this._tickScheduled && this.dataIsReady) {
        this._tickScheduled = true;
        utils.delay(this._tickAndRepeat, [], this);
    }
    return true;
};

/**
 * Trigger a tick a schedule an other call to this function.
 */
DataWorker.prototype._tickAndRepeat = function() {
    this._tickScheduled = false;
    if(this.isPaused || this.isFinished) {
        return;
    }
    this._tick();
    if(!this.isFinished) {
        utils.delay(this._tickAndRepeat, [], this);
        this._tickScheduled = true;
    }
};

/**
 * Read and push a chunk.
 */
DataWorker.prototype._tick = function() {

    if(this.isPaused || this.isFinished) {
        return false;
    }

    var size = DEFAULT_BLOCK_SIZE;
    var data = null, nextIndex = Math.min(this.max, this.index + size);
    if (this.index >= this.max) {
        // EOF
        return this.end();
    } else {
        switch(this.type) {
        case "string":
            data = this.data.substring(this.index, nextIndex);
            break;
        case "uint8array":
            data = this.data.subarray(this.index, nextIndex);
            break;
        case "array":
        case "nodebuffer":
            data = this.data.slice(this.index, nextIndex);
            break;
        }
        this.index = nextIndex;
        return this.push({
            data : data,
            meta : {
                percent : this.max ? this.index / this.max * 100 : 0
            }
        });
    }
};

module.exports = DataWorker;

},
function(module,exports,take){
"use strict";

var GenericWorker = take(8);
var crc32 = take(16);
var utils = take(3);

/**
 * A worker which calculate the crc32 of the data flowing through.
 * @constructor
 */
function Crc32Probe() {
    GenericWorker.call(this, "Crc32Probe");
    this.withStreamInfo("crc32", 0);
}
utils.inherits(Crc32Probe, GenericWorker);

/**
 * @see GenericWorker.processChunk
 */
Crc32Probe.prototype.processChunk = function (chunk) {
    this.streamInfo.crc32 = crc32(chunk.data, this.streamInfo.crc32 || 0);
    this.push(chunk);
};
module.exports = Crc32Probe;

},
function(module,exports,take){
"use strict";

var utils = take(3);

/**
 * The following functions come from pako, from pako/lib/zlib/crc32.js
 * released under the MIT license, see pako https://github.com/nodeca/pako/
 */

// Use ordinary array, since untyped makes no boost here
function makeTable() {
    var c, table = [];

    for(var n =0; n < 256; n++){
        c = n;
        for(var k =0; k < 8; k++){
            c = ((c&1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1));
        }
        table[n] = c;
    }

    return table;
}

// Create table on load. Just 255 signed longs. Not a problem.
var crcTable = makeTable();


function crc32(crc, buf, len, pos) {
    var t = crcTable, end = pos + len;

    crc = crc ^ (-1);

    for (var i = pos; i < end; i++ ) {
        crc = (crc >>> 8) ^ t[(crc ^ buf[i]) & 0xFF];
    }

    return (crc ^ (-1)); // >>> 0;
}

// That's all for the pako functions.

/**
 * Compute the crc32 of a string.
 * This is almost the same as the function crc32, but for strings. Using the
 * same function for the two use cases leads to horrible performances.
 * @param {Number} crc the starting value of the crc.
 * @param {String} str the string to use.
 * @param {Number} len the length of the string.
 * @param {Number} pos the starting position for the crc32 computation.
 * @return {Number} the computed crc32.
 */
function crc32str(crc, str, len, pos) {
    var t = crcTable, end = pos + len;

    crc = crc ^ (-1);

    for (var i = pos; i < end; i++ ) {
        crc = (crc >>> 8) ^ t[(crc ^ str.charCodeAt(i)) & 0xFF];
    }

    return (crc ^ (-1)); // >>> 0;
}

module.exports = function crc32wrapper(input, crc) {
    if (typeof input === "undefined" || !input.length) {
        return 0;
    }

    var isArray = utils.getTypeOf(input) !== "string";

    if(isArray) {
        return crc32(crc|0, input, input.length, 0);
    } else {
        return crc32str(crc|0, input, input.length, 0);
    }
};

},
function(module,exports,take){
"use strict";

var utils = take(3);
var GenericWorker = take(8);

/**
 * A worker which calculate the total length of the data flowing through.
 * @constructor
 * @param {String} propName the name used to expose the length
 */
function DataLengthProbe(propName) {
    GenericWorker.call(this, "DataLengthProbe for " + propName);
    this.propName = propName;
    this.withStreamInfo(propName, 0);
}
utils.inherits(DataLengthProbe, GenericWorker);

/**
 * @see GenericWorker.processChunk
 */
DataLengthProbe.prototype.processChunk = function (chunk) {
    if(chunk) {
        var length = this.streamInfo[this.propName] || 0;
        this.streamInfo[this.propName] = length + chunk.data.length;
    }
    GenericWorker.prototype.processChunk.call(this, chunk);
};
module.exports = DataLengthProbe;


},
function(module,exports,take){
"use strict";

var StreamHelper = take(9);
var DataWorker = take(14);
var utf8 = take(2);
var CompressedObject = take(13);
var GenericWorker = take(8);

/**
 * A simple object representing a file in the zip file.
 * @constructor
 * @param {string} name the name of the file
 * @param {String|ArrayBuffer|Uint8Array|Buffer} data the data
 * @param {Object} options the options of the file
 */
var ZipObject = function(name, data, options) {
    this.name = name;
    this.dir = options.dir;
    this.date = options.date;
    this.comment = options.comment;
    this.unixPermissions = options.unixPermissions;
    this.dosPermissions = options.dosPermissions;

    this._data = data;
    this._dataBinary = options.binary;
    // keep only the compression
    this.options = {
        compression : options.compression,
        compressionOptions : options.compressionOptions
    };
};

ZipObject.prototype = {
    /**
     * Create an internal stream for the content of this object.
     * @param {String} type the type of each chunk.
     * @return StreamHelper the stream.
     */
    internalStream: function (type) {
        var result = null, outputType = "string";
        try {
            if (!type) {
                throw new Error("No output type specified.");
            }
            outputType = type.toLowerCase();
            var askUnicodeString = outputType === "string" || outputType === "text";
            if (outputType === "binarystring" || outputType === "text") {
                outputType = "string";
            }
            result = this._decompressWorker();

            var isUnicodeString = !this._dataBinary;

            if (isUnicodeString && !askUnicodeString) {
                result = result.pipe(new utf8.Utf8EncodeWorker());
            }
            if (!isUnicodeString && askUnicodeString) {
                result = result.pipe(new utf8.Utf8DecodeWorker());
            }
        } catch (e) {
            result = new GenericWorker("error");
            result.error(e);
        }

        return new StreamHelper(result, outputType, "");
    },

    /**
     * Prepare the content in the asked type.
     * @param {String} type the type of the result.
     * @param {Function} onUpdate a function to call on each internal update.
     * @return Promise the promise of the result.
     */
    async: function (type, onUpdate) {
        return this.internalStream(type).accumulate(onUpdate);
    },

    /**
     * Prepare the content as a nodejs stream.
     * @param {String} type the type of each chunk.
     * @param {Function} onUpdate a function to call on each internal update.
     * @return Stream the stream.
     */
    nodeStream: function (type, onUpdate) {
        return this.internalStream(type || "nodebuffer").toNodejsStream(onUpdate);
    },

    /**
     * Return a worker for the compressed content.
     * @private
     * @param {Object} compression the compression object to use.
     * @param {Object} compressionOptions the options to use when compressing.
     * @return Worker the worker.
     */
    _compressWorker: function (compression, compressionOptions) {
        if (
            this._data instanceof CompressedObject &&
            this._data.compression.magic === compression.magic
        ) {
            return this._data.getCompressedWorker();
        } else {
            var result = this._decompressWorker();
            if(!this._dataBinary) {
                result = result.pipe(new utf8.Utf8EncodeWorker());
            }
            return CompressedObject.createWorkerFrom(result, compression, compressionOptions);
        }
    },
    /**
     * Return a worker for the decompressed content.
     * @private
     * @return Worker the worker.
     */
    _decompressWorker : function () {
        if (this._data instanceof CompressedObject) {
            return this._data.getContentWorker();
        } else if (this._data instanceof GenericWorker) {
            return this._data;
        } else {
            return new DataWorker(this._data);
        }
    }
};

var removedMethods = ["asText", "asBinary", "asNodeBuffer", "asUint8Array", "asArrayBuffer"];
var removedFn = function () {
    throw new Error("This method has been removed in JSZip 3.0, please check the upgrade guide.");
};

for(var i = 0; i < removedMethods.length; i++) {
    ZipObject.prototype[removedMethods[i]] = removedFn;
}
module.exports = ZipObject;

},
function(module,exports,take){
"use strict";

var compressions = take(20);
var ZipFileWorker = take(38);

/**
 * Find the compression to use.
 * @param {String} fileCompression the compression defined at the file level, if any.
 * @param {String} zipCompression the compression defined at the load() level.
 * @return {Object} the compression object to use.
 */
var getCompression = function (fileCompression, zipCompression) {

    var compressionName = fileCompression || zipCompression;
    var compression = compressions[compressionName];
    if (!compression) {
        throw new Error(compressionName + " is not a valid compression method !");
    }
    return compression;
};

/**
 * Create a worker to generate a zip file.
 * @param {JSZip} zip the JSZip instance at the right root level.
 * @param {Object} options to generate the zip file.
 * @param {String} comment the comment to use.
 */
exports.generateWorker = function (zip, options, comment) {

    var zipFileWorker = new ZipFileWorker(options.streamFiles, comment, options.platform, options.encodeFileName);
    var entriesCount = 0;
    try {

        zip.forEach(function (relativePath, file) {
            entriesCount++;
            var compression = getCompression(file.options.compression, options.compression);
            var compressionOptions = file.options.compressionOptions || options.compressionOptions || {};
            var dir = file.dir, date = file.date;

            file._compressWorker(compression, compressionOptions)
                .withStreamInfo("file", {
                    name : relativePath,
                    dir : dir,
                    date : date,
                    comment : file.comment || "",
                    unixPermissions : file.unixPermissions,
                    dosPermissions : file.dosPermissions
                })
                .pipe(zipFileWorker);
        });
        zipFileWorker.entriesCount = entriesCount;
    } catch (e) {
        zipFileWorker.error(e);
    }

    return zipFileWorker;
};

},
function(module,exports,take){
"use strict";

var GenericWorker = take(8);

exports.STORE = {
    magic: "\x00\x00",
    compressWorker : function () {
        return new GenericWorker("STORE compression");
    },
    uncompressWorker : function () {
        return new GenericWorker("STORE decompression");
    }
};
exports.DEFLATE = take(21);

},
function(module,exports,take){
"use strict";
var USE_TYPEDARRAY = (typeof Uint8Array !== "undefined") && (typeof Uint16Array !== "undefined") && (typeof Uint32Array !== "undefined");

var pako = take(22);
var utils = take(3);
var GenericWorker = take(8);

var ARRAY_TYPE = USE_TYPEDARRAY ? "uint8array" : "array";

exports.magic = "\x08\x00";

/**
 * Create a worker that uses pako to inflate/deflate.
 * @constructor
 * @param {String} action the name of the pako function to call : either "Deflate" or "Inflate".
 * @param {Object} options the options to use when (de)compressing.
 */
function FlateWorker(action, options) {
    GenericWorker.call(this, "FlateWorker/" + action);

    this._pako = null;
    this._pakoAction = action;
    this._pakoOptions = options;
    // the `meta` object from the last chunk received
    // this allow this worker to pass around metadata
    this.meta = {};
}

utils.inherits(FlateWorker, GenericWorker);

/**
 * @see GenericWorker.processChunk
 */
FlateWorker.prototype.processChunk = function (chunk) {
    this.meta = chunk.meta;
    if (this._pako === null) {
        this._createPako();
    }
    this._pako.push(utils.transformTo(ARRAY_TYPE, chunk.data), false);
};

/**
 * @see GenericWorker.flush
 */
FlateWorker.prototype.flush = function () {
    GenericWorker.prototype.flush.call(this);
    if (this._pako === null) {
        this._createPako();
    }
    this._pako.push([], true);
};
/**
 * @see GenericWorker.cleanUp
 */
FlateWorker.prototype.cleanUp = function () {
    GenericWorker.prototype.cleanUp.call(this);
    this._pako = null;
};

/**
 * Create the _pako object.
 * TODO: lazy-loading this object isn't the best solution but it's the
 * quickest. The best solution is to lazy-load the worker list. See also the
 * issue #446.
 */
FlateWorker.prototype._createPako = function () {
    this._pako = new pako[this._pakoAction]({
        raw: true,
        level: this._pakoOptions.level || -1 // default compression
    });
    var self = this;
    this._pako.onData = function(data) {
        self.push({
            data : data,
            meta : self.meta
        });
    };
};

exports.compressWorker = function (compressionOptions) {
    return new FlateWorker("Deflate", compressionOptions);
};
exports.uncompressWorker = function () {
    return new FlateWorker("Inflate", {});
};

},
function(module,exports,take){
// Top level file is just a mixin of submodules & constants
'use strict';

var assign    = take(23).assign;

var deflate   = take(24);
var inflate   = take(32);
var constants = take(36);

var pako = {};

assign(pako, deflate, inflate, constants);

module.exports = pako;

},
function(module,exports,take){
'use strict';


var TYPED_OK =  (typeof Uint8Array !== 'undefined') &&
                (typeof Uint16Array !== 'undefined') &&
                (typeof Int32Array !== 'undefined');

function _has(obj, key) {
  return Object.prototype.hasOwnProperty.call(obj, key);
}

exports.assign = function (obj /*from1, from2, from3, ...*/) {
  var sources = Array.prototype.slice.call(arguments, 1);
  while (sources.length) {
    var source = sources.shift();
    if (!source) { continue; }

    if (typeof source !== 'object') {
      throw new TypeError(source + 'must be non-object');
    }

    for (var p in source) {
      if (_has(source, p)) {
        obj[p] = source[p];
      }
    }
  }

  return obj;
};


// reduce buffer size, avoiding mem copy
exports.shrinkBuf = function (buf, size) {
  if (buf.length === size) { return buf; }
  if (buf.subarray) { return buf.subarray(0, size); }
  buf.length = size;
  return buf;
};


var fnTyped = {
  arraySet: function (dest, src, src_offs, len, dest_offs) {
    if (src.subarray && dest.subarray) {
      dest.set(src.subarray(src_offs, src_offs + len), dest_offs);
      return;
    }
    // Fallback to ordinary array
    for (var i = 0; i < len; i++) {
      dest[dest_offs + i] = src[src_offs + i];
    }
  },
  // Join array of chunks to single array.
  flattenChunks: function (chunks) {
    var i, l, len, pos, chunk, result;

    // calculate data length
    len = 0;
    for (i = 0, l = chunks.length; i < l; i++) {
      len += chunks[i].length;
    }

    // join chunks
    result = new Uint8Array(len);
    pos = 0;
    for (i = 0, l = chunks.length; i < l; i++) {
      chunk = chunks[i];
      result.set(chunk, pos);
      pos += chunk.length;
    }

    return result;
  }
};

var fnUntyped = {
  arraySet: function (dest, src, src_offs, len, dest_offs) {
    for (var i = 0; i < len; i++) {
      dest[dest_offs + i] = src[src_offs + i];
    }
  },
  // Join array of chunks to single array.
  flattenChunks: function (chunks) {
    return [].concat.apply([], chunks);
  }
};


// Enable/Disable typed arrays use, for testing
//
exports.setTyped = function (on) {
  if (on) {
    exports.Buf8  = Uint8Array;
    exports.Buf16 = Uint16Array;
    exports.Buf32 = Int32Array;
    exports.assign(exports, fnTyped);
  } else {
    exports.Buf8  = Array;
    exports.Buf16 = Array;
    exports.Buf32 = Array;
    exports.assign(exports, fnUntyped);
  }
};

exports.setTyped(TYPED_OK);

},
function(module,exports,take){
'use strict';


var zlib_deflate = take(25);
var utils        = take(23);
var strings      = take(30);
var msg          = take(29);
var ZStream      = take(31);

var toString = Object.prototype.toString;

/* Public constants ==========================================================*/
/* ===========================================================================*/

var Z_NO_FLUSH      = 0;
var Z_FINISH        = 4;

var Z_OK            = 0;
var Z_STREAM_END    = 1;
var Z_SYNC_FLUSH    = 2;

var Z_DEFAULT_COMPRESSION = -1;

var Z_DEFAULT_STRATEGY    = 0;

var Z_DEFLATED  = 8;

/* ===========================================================================*/


/**
 * class Deflate
 *
 * Generic JS-style wrapper for zlib calls. If you don't need
 * streaming behaviour - use more simple functions: [[deflate]],
 * [[deflateRaw]] and [[gzip]].
 **/

/* internal
 * Deflate.chunks -> Array
 *
 * Chunks of output data, if [[Deflate#onData]] not overridden.
 **/

/**
 * Deflate.result -> Uint8Array|Array
 *
 * Compressed result, generated by default [[Deflate#onData]]
 * and [[Deflate#onEnd]] handlers. Filled after you push last chunk
 * (call [[Deflate#push]] with `Z_FINISH` / `true` param)  or if you
 * push a chunk with explicit flush (call [[Deflate#push]] with
 * `Z_SYNC_FLUSH` param).
 **/

/**
 * Deflate.err -> Number
 *
 * Error code after deflate finished. 0 (Z_OK) on success.
 * You will not need it in real life, because deflate errors
 * are possible only on wrong options or bad `onData` / `onEnd`
 * custom handlers.
 **/

/**
 * Deflate.msg -> String
 *
 * Error message, if [[Deflate.err]] != 0
 **/


/**
 * new Deflate(options)
 * - options (Object): zlib deflate options.
 *
 * Creates new deflator instance with specified params. Throws exception
 * on bad params. Supported options:
 *
 * - `level`
 * - `windowBits`
 * - `memLevel`
 * - `strategy`
 * - `dictionary`
 *
 * [http://zlib.net/manual.html#Advanced](http://zlib.net/manual.html#Advanced)
 * for more information on these.
 *
 * Additional options, for internal needs:
 *
 * - `chunkSize` - size of generated data chunks (16K by default)
 * - `raw` (Boolean) - do raw deflate
 * - `gzip` (Boolean) - create gzip wrapper
 * - `to` (String) - if equal to 'string', then result will be "binary string"
 *    (each char code [0..255])
 * - `header` (Object) - custom header for gzip
 *   - `text` (Boolean) - true if compressed data believed to be text
 *   - `time` (Number) - modification time, unix timestamp
 *   - `os` (Number) - operation system code
 *   - `extra` (Array) - array of bytes with extra data (max 65536)
 *   - `name` (String) - file name (binary string)
 *   - `comment` (String) - comment (binary string)
 *   - `hcrc` (Boolean) - true if header crc should be added
 *
 * ##### Example:
 *
 * ```javascript
 * var pako = take(22)
 *   , chunk1 = Uint8Array([1,2,3,4,5,6,7,8,9])
 *   , chunk2 = Uint8Array([10,11,12,13,14,15,16,17,18,19]);
 *
 * var deflate = new pako.Deflate({ level: 3});
 *
 * deflate.push(chunk1, false);
 * deflate.push(chunk2, true);  // true -> last chunk
 *
 * if (deflate.err) { throw new Error(deflate.err); }
 *
 * console.log(deflate.result);
 * ```
 **/
function Deflate(options) {
  if (!(this instanceof Deflate)) return new Deflate(options);

  this.options = utils.assign({
    level: Z_DEFAULT_COMPRESSION,
    method: Z_DEFLATED,
    chunkSize: 16384,
    windowBits: 15,
    memLevel: 8,
    strategy: Z_DEFAULT_STRATEGY,
    to: ''
  }, options || {});

  var opt = this.options;

  if (opt.raw && (opt.windowBits > 0)) {
    opt.windowBits = -opt.windowBits;
  }

  else if (opt.gzip && (opt.windowBits > 0) && (opt.windowBits < 16)) {
    opt.windowBits += 16;
  }

  this.err    = 0;      // error code, if happens (0 = Z_OK)
  this.msg    = '';     // error message
  this.ended  = false;  // used to avoid multiple onEnd() calls
  this.chunks = [];     // chunks of compressed data

  this.strm = new ZStream();
  this.strm.avail_out = 0;

  var status = zlib_deflate.deflateInit2(
    this.strm,
    opt.level,
    opt.method,
    opt.windowBits,
    opt.memLevel,
    opt.strategy
  );

  if (status !== Z_OK) {
    throw new Error(msg[status]);
  }

  if (opt.header) {
    zlib_deflate.deflateSetHeader(this.strm, opt.header);
  }

  if (opt.dictionary) {
    var dict;
    // Convert data if needed
    if (typeof opt.dictionary === 'string') {
      // If we need to compress text, change encoding to utf8.
      dict = strings.string2buf(opt.dictionary);
    } else if (toString.call(opt.dictionary) === '[object ArrayBuffer]') {
      dict = new Uint8Array(opt.dictionary);
    } else {
      dict = opt.dictionary;
    }

    status = zlib_deflate.deflateSetDictionary(this.strm, dict);

    if (status !== Z_OK) {
      throw new Error(msg[status]);
    }

    this._dict_set = true;
  }
}

/**
 * Deflate#push(data[, mode]) -> Boolean
 * - data (Uint8Array|Array|ArrayBuffer|String): input data. Strings will be
 *   converted to utf8 byte sequence.
 * - mode (Number|Boolean): 0..6 for corresponding Z_NO_FLUSH..Z_TREE modes.
 *   See constants. Skipped or `false` means Z_NO_FLUSH, `true` means Z_FINISH.
 *
 * Sends input data to deflate pipe, generating [[Deflate#onData]] calls with
 * new compressed chunks. Returns `true` on success. The last data block must have
 * mode Z_FINISH (or `true`). That will flush internal pending buffers and call
 * [[Deflate#onEnd]]. For interim explicit flushes (without ending the stream) you
 * can use mode Z_SYNC_FLUSH, keeping the compression context.
 *
 * On fail call [[Deflate#onEnd]] with error code and return false.
 *
 * We strongly recommend to use `Uint8Array` on input for best speed (output
 * array format is detected automatically). Also, don't skip last param and always
 * use the same type in your code (boolean or number). That will improve JS speed.
 *
 * For regular `Array`-s make sure all elements are [0..255].
 *
 * ##### Example
 *
 * ```javascript
 * push(chunk, false); // push one of data chunks
 * ...
 * push(chunk, true);  // push last chunk
 * ```
 **/
Deflate.prototype.push = function (data, mode) {
  var strm = this.strm;
  var chunkSize = this.options.chunkSize;
  var status, _mode;

  if (this.ended) { return false; }

  _mode = (mode === ~~mode) ? mode : ((mode === true) ? Z_FINISH : Z_NO_FLUSH);

  // Convert data if needed
  if (typeof data === 'string') {
    // If we need to compress text, change encoding to utf8.
    strm.input = strings.string2buf(data);
  } else if (toString.call(data) === '[object ArrayBuffer]') {
    strm.input = new Uint8Array(data);
  } else {
    strm.input = data;
  }

  strm.next_in = 0;
  strm.avail_in = strm.input.length;

  do {
    if (strm.avail_out === 0) {
      strm.output = new utils.Buf8(chunkSize);
      strm.next_out = 0;
      strm.avail_out = chunkSize;
    }
    status = zlib_deflate.deflate(strm, _mode);    /* no bad return value */

    if (status !== Z_STREAM_END && status !== Z_OK) {
      this.onEnd(status);
      this.ended = true;
      return false;
    }
    if (strm.avail_out === 0 || (strm.avail_in === 0 && (_mode === Z_FINISH || _mode === Z_SYNC_FLUSH))) {
      if (this.options.to === 'string') {
        this.onData(strings.buf2binstring(utils.shrinkBuf(strm.output, strm.next_out)));
      } else {
        this.onData(utils.shrinkBuf(strm.output, strm.next_out));
      }
    }
  } while ((strm.avail_in > 0 || strm.avail_out === 0) && status !== Z_STREAM_END);

  // Finalize on the last chunk.
  if (_mode === Z_FINISH) {
    status = zlib_deflate.deflateEnd(this.strm);
    this.onEnd(status);
    this.ended = true;
    return status === Z_OK;
  }

  // callback interim results if Z_SYNC_FLUSH.
  if (_mode === Z_SYNC_FLUSH) {
    this.onEnd(Z_OK);
    strm.avail_out = 0;
    return true;
  }

  return true;
};


/**
 * Deflate#onData(chunk) -> Void
 * - chunk (Uint8Array|Array|String): output data. Type of array depends
 *   on js engine support. When string output requested, each chunk
 *   will be string.
 *
 * By default, stores data blocks in `chunks[]` property and glue
 * those in `onEnd`. Override this handler, if you need another behaviour.
 **/
Deflate.prototype.onData = function (chunk) {
  this.chunks.push(chunk);
};


/**
 * Deflate#onEnd(status) -> Void
 * - status (Number): deflate status. 0 (Z_OK) on success,
 *   other if not.
 *
 * Called once after you tell deflate that the input stream is
 * complete (Z_FINISH) or should be flushed (Z_SYNC_FLUSH)
 * or if an error happened. By default - join collected chunks,
 * free memory and fill `results` / `err` properties.
 **/
Deflate.prototype.onEnd = function (status) {
  // On success - join
  if (status === Z_OK) {
    if (this.options.to === 'string') {
      this.result = this.chunks.join('');
    } else {
      this.result = utils.flattenChunks(this.chunks);
    }
  }
  this.chunks = [];
  this.err = status;
  this.msg = this.strm.msg;
};


/**
 * deflate(data[, options]) -> Uint8Array|Array|String
 * - data (Uint8Array|Array|String): input data to compress.
 * - options (Object): zlib deflate options.
 *
 * Compress `data` with deflate algorithm and `options`.
 *
 * Supported options are:
 *
 * - level
 * - windowBits
 * - memLevel
 * - strategy
 * - dictionary
 *
 * [http://zlib.net/manual.html#Advanced](http://zlib.net/manual.html#Advanced)
 * for more information on these.
 *
 * Sugar (options):
 *
 * - `raw` (Boolean) - say that we work with raw stream, if you don't wish to specify
 *   negative windowBits implicitly.
 * - `to` (String) - if equal to 'string', then result will be "binary string"
 *    (each char code [0..255])
 *
 * ##### Example:
 *
 * ```javascript
 * var pako = take(22)
 *   , data = Uint8Array([1,2,3,4,5,6,7,8,9]);
 *
 * console.log(pako.deflate(data));
 * ```
 **/
function deflate(input, options) {
  var deflator = new Deflate(options);

  deflator.push(input, true);

  // That will never happens, if you don't cheat with options :)
  if (deflator.err) { throw deflator.msg || msg[deflator.err]; }

  return deflator.result;
}


/**
 * deflateRaw(data[, options]) -> Uint8Array|Array|String
 * - data (Uint8Array|Array|String): input data to compress.
 * - options (Object): zlib deflate options.
 *
 * The same as [[deflate]], but creates raw data, without wrapper
 * (header and adler32 crc).
 **/
function deflateRaw(input, options) {
  options = options || {};
  options.raw = true;
  return deflate(input, options);
}


/**
 * gzip(data[, options]) -> Uint8Array|Array|String
 * - data (Uint8Array|Array|String): input data to compress.
 * - options (Object): zlib deflate options.
 *
 * The same as [[deflate]], but create gzip wrapper instead of
 * deflate one.
 **/
function gzip(input, options) {
  options = options || {};
  options.gzip = true;
  return deflate(input, options);
}


exports.Deflate = Deflate;
exports.deflate = deflate;
exports.deflateRaw = deflateRaw;
exports.gzip = gzip;

},
function(module,exports,take){
'use strict';

// (C) 1995-2013 Jean-loup Gailly and Mark Adler
// (C) 2014-2017 Vitaly Puzrin and Andrey Tupitsin
//
// This software is provided 'as-is', without any express or implied
// warranty. In no event will the authors be held liable for any damages
// arising from the use of this software.
//
// Permission is granted to anyone to use this software for any purpose,
// including commercial applications, and to alter it and redistribute it
// freely, subject to the following restrictions:
//
// 1. The origin of this software must not be misrepresented; you must not
//   claim that you wrote the original software. If you use this software
//   in a product, an acknowledgment in the product documentation would be
//   appreciated but is not required.
// 2. Altered source versions must be plainly marked as such, and must not be
//   misrepresented as being the original software.
// 3. This notice may not be removed or altered from any source distribution.

var utils   = take(23);
var trees   = take(26);
var adler32 = take(27);
var crc32   = take(28);
var msg     = take(29);

/* Public constants ==========================================================*/
/* ===========================================================================*/


/* Allowed flush values; see deflate() and inflate() below for details */
var Z_NO_FLUSH      = 0;
var Z_PARTIAL_FLUSH = 1;
//var Z_SYNC_FLUSH    = 2;
var Z_FULL_FLUSH    = 3;
var Z_FINISH        = 4;
var Z_BLOCK         = 5;
//var Z_TREES         = 6;


/* Return codes for the compression/decompression functions. Negative values
 * are errors, positive values are used for special but normal events.
 */
var Z_OK            = 0;
var Z_STREAM_END    = 1;
//var Z_NEED_DICT     = 2;
//var Z_ERRNO         = -1;
var Z_STREAM_ERROR  = -2;
var Z_DATA_ERROR    = -3;
//var Z_MEM_ERROR     = -4;
var Z_BUF_ERROR     = -5;
//var Z_VERSION_ERROR = -6;


/* compression levels */
//var Z_NO_COMPRESSION      = 0;
//var Z_BEST_SPEED          = 1;
//var Z_BEST_COMPRESSION    = 9;
var Z_DEFAULT_COMPRESSION = -1;


var Z_FILTERED            = 1;
var Z_HUFFMAN_ONLY        = 2;
var Z_RLE                 = 3;
var Z_FIXED               = 4;
var Z_DEFAULT_STRATEGY    = 0;

/* Possible values of the data_type field (though see inflate()) */
//var Z_BINARY              = 0;
//var Z_TEXT                = 1;
//var Z_ASCII               = 1; // = Z_TEXT
var Z_UNKNOWN             = 2;


/* The deflate compression method */
var Z_DEFLATED  = 8;

/*============================================================================*/


var MAX_MEM_LEVEL = 9;
/* Maximum value for memLevel in deflateInit2 */
var MAX_WBITS = 15;
/* 32K LZ77 window */
var DEF_MEM_LEVEL = 8;


var LENGTH_CODES  = 29;
/* number of length codes, not counting the special END_BLOCK code */
var LITERALS      = 256;
/* number of literal bytes 0..255 */
var L_CODES       = LITERALS + 1 + LENGTH_CODES;
/* number of Literal or Length codes, including the END_BLOCK code */
var D_CODES       = 30;
/* number of distance codes */
var BL_CODES      = 19;
/* number of codes used to transfer the bit lengths */
var HEAP_SIZE     = 2 * L_CODES + 1;
/* maximum heap size */
var MAX_BITS  = 15;
/* All codes must not exceed MAX_BITS bits */

var MIN_MATCH = 3;
var MAX_MATCH = 258;
var MIN_LOOKAHEAD = (MAX_MATCH + MIN_MATCH + 1);

var PRESET_DICT = 0x20;

var INIT_STATE = 42;
var EXTRA_STATE = 69;
var NAME_STATE = 73;
var COMMENT_STATE = 91;
var HCRC_STATE = 103;
var BUSY_STATE = 113;
var FINISH_STATE = 666;

var BS_NEED_MORE      = 1; /* block not completed, need more input or more output */
var BS_BLOCK_DONE     = 2; /* block flush performed */
var BS_FINISH_STARTED = 3; /* finish started, need only more output at next deflate */
var BS_FINISH_DONE    = 4; /* finish done, accept no more input or output */

var OS_CODE = 0x03; // Unix :) . Don't detect, use this default.

function err(strm, errorCode) {
  strm.msg = msg[errorCode];
  return errorCode;
}

function rank(f) {
  return ((f) << 1) - ((f) > 4 ? 9 : 0);
}

function zero(buf) { var len = buf.length; while (--len >= 0) { buf[len] = 0; } }


/* =========================================================================
 * Flush as much pending output as possible. All deflate() output goes
 * through this function so some applications may wish to modify it
 * to avoid allocating a large strm->output buffer and copying into it.
 * (See also read_buf()).
 */
function flush_pending(strm) {
  var s = strm.state;

  //_tr_flush_bits(s);
  var len = s.pending;
  if (len > strm.avail_out) {
    len = strm.avail_out;
  }
  if (len === 0) { return; }

  utils.arraySet(strm.output, s.pending_buf, s.pending_out, len, strm.next_out);
  strm.next_out += len;
  s.pending_out += len;
  strm.total_out += len;
  strm.avail_out -= len;
  s.pending -= len;
  if (s.pending === 0) {
    s.pending_out = 0;
  }
}


function flush_block_only(s, last) {
  trees._tr_flush_block(s, (s.block_start >= 0 ? s.block_start : -1), s.strstart - s.block_start, last);
  s.block_start = s.strstart;
  flush_pending(s.strm);
}


function put_byte(s, b) {
  s.pending_buf[s.pending++] = b;
}


/* =========================================================================
 * Put a short in the pending buffer. The 16-bit value is put in MSB order.
 * IN assertion: the stream state is correct and there is enough room in
 * pending_buf.
 */
function putShortMSB(s, b) {
//  put_byte(s, (Byte)(b >> 8));
//  put_byte(s, (Byte)(b & 0xff));
  s.pending_buf[s.pending++] = (b >>> 8) & 0xff;
  s.pending_buf[s.pending++] = b & 0xff;
}


/* ===========================================================================
 * Read a new buffer from the current input stream, update the adler32
 * and total number of bytes read.  All deflate() input goes through
 * this function so some applications may wish to modify it to avoid
 * allocating a large strm->input buffer and copying from it.
 * (See also flush_pending()).
 */
function read_buf(strm, buf, start, size) {
  var len = strm.avail_in;

  if (len > size) { len = size; }
  if (len === 0) { return 0; }

  strm.avail_in -= len;

  // zmemcpy(buf, strm->next_in, len);
  utils.arraySet(buf, strm.input, strm.next_in, len, start);
  if (strm.state.wrap === 1) {
    strm.adler = adler32(strm.adler, buf, len, start);
  }

  else if (strm.state.wrap === 2) {
    strm.adler = crc32(strm.adler, buf, len, start);
  }

  strm.next_in += len;
  strm.total_in += len;

  return len;
}


/* ===========================================================================
 * Set match_start to the longest match starting at the given string and
 * return its length. Matches shorter or equal to prev_length are discarded,
 * in which case the result is equal to prev_length and match_start is
 * garbage.
 * IN assertions: cur_match is the head of the hash chain for the current
 *   string (strstart) and its distance is <= MAX_DIST, and prev_length >= 1
 * OUT assertion: the match length is not greater than s->lookahead.
 */
function longest_match(s, cur_match) {
  var chain_length = s.max_chain_length;      /* max hash chain length */
  var scan = s.strstart; /* current string */
  var match;                       /* matched string */
  var len;                           /* length of current match */
  var best_len = s.prev_length;              /* best match length so far */
  var nice_match = s.nice_match;             /* stop if match long enough */
  var limit = (s.strstart > (s.w_size - MIN_LOOKAHEAD)) ?
      s.strstart - (s.w_size - MIN_LOOKAHEAD) : 0/*NIL*/;

  var _win = s.window; // shortcut

  var wmask = s.w_mask;
  var prev  = s.prev;

  /* Stop when cur_match becomes <= limit. To simplify the code,
   * we prevent matches with the string of window index 0.
   */

  var strend = s.strstart + MAX_MATCH;
  var scan_end1  = _win[scan + best_len - 1];
  var scan_end   = _win[scan + best_len];

  /* The code is optimized for HASH_BITS >= 8 and MAX_MATCH-2 multiple of 16.
   * It is easy to get rid of this optimization if necessary.
   */
  // Assert(s->hash_bits >= 8 && MAX_MATCH == 258, "Code too clever");

  /* Do not waste too much time if we already have a good match: */
  if (s.prev_length >= s.good_match) {
    chain_length >>= 2;
  }
  /* Do not look for matches beyond the end of the input. This is necessary
   * to make deflate deterministic.
   */
  if (nice_match > s.lookahead) { nice_match = s.lookahead; }

  // Assert((ulg)s->strstart <= s->window_size-MIN_LOOKAHEAD, "need lookahead");

  do {
    // Assert(cur_match < s->strstart, "no future");
    match = cur_match;

    /* Skip to next match if the match length cannot increase
     * or if the match length is less than 2.  Note that the checks below
     * for insufficient lookahead only occur occasionally for performance
     * reasons.  Therefore uninitialized memory will be accessed, and
     * conditional jumps will be made that depend on those values.
     * However the length of the match is limited to the lookahead, so
     * the output of deflate is not affected by the uninitialized values.
     */

    if (_win[match + best_len]     !== scan_end  ||
        _win[match + best_len - 1] !== scan_end1 ||
        _win[match]                !== _win[scan] ||
        _win[++match]              !== _win[scan + 1]) {
      continue;
    }

    /* The check at best_len-1 can be removed because it will be made
     * again later. (This heuristic is not always a win.)
     * It is not necessary to compare scan[2] and match[2] since they
     * are always equal when the other bytes match, given that
     * the hash keys are equal and that HASH_BITS >= 8.
     */
    scan += 2;
    match++;
    // Assert(*scan == *match, "match[2]?");

    /* We check for insufficient lookahead only every 8th comparison;
     * the 256th check will be made at strstart+258.
     */
    do {
      /*jshint noempty:false*/
    } while (_win[++scan] === _win[++match] && _win[++scan] === _win[++match] &&
             _win[++scan] === _win[++match] && _win[++scan] === _win[++match] &&
             _win[++scan] === _win[++match] && _win[++scan] === _win[++match] &&
             _win[++scan] === _win[++match] && _win[++scan] === _win[++match] &&
             scan < strend);

    // Assert(scan <= s->window+(unsigned)(s->window_size-1), "wild scan");

    len = MAX_MATCH - (strend - scan);
    scan = strend - MAX_MATCH;

    if (len > best_len) {
      s.match_start = cur_match;
      best_len = len;
      if (len >= nice_match) {
        break;
      }
      scan_end1  = _win[scan + best_len - 1];
      scan_end   = _win[scan + best_len];
    }
  } while ((cur_match = prev[cur_match & wmask]) > limit && --chain_length !== 0);

  if (best_len <= s.lookahead) {
    return best_len;
  }
  return s.lookahead;
}


/* ===========================================================================
 * Fill the window when the lookahead becomes insufficient.
 * Updates strstart and lookahead.
 *
 * IN assertion: lookahead < MIN_LOOKAHEAD
 * OUT assertions: strstart <= window_size-MIN_LOOKAHEAD
 *    At least one byte has been read, or avail_in == 0; reads are
 *    performed for at least two bytes (required for the zip translate_eol
 *    option -- not supported here).
 */
function fill_window(s) {
  var _w_size = s.w_size;
  var p, n, m, more, str;

  //Assert(s->lookahead < MIN_LOOKAHEAD, "already enough lookahead");

  do {
    more = s.window_size - s.lookahead - s.strstart;

    // JS ints have 32 bit, block below not needed
    /* Deal with !@#$% 64K limit: */
    //if (sizeof(int) <= 2) {
    //    if (more == 0 && s->strstart == 0 && s->lookahead == 0) {
    //        more = wsize;
    //
    //  } else if (more == (unsigned)(-1)) {
    //        /* Very unlikely, but possible on 16 bit machine if
    //         * strstart == 0 && lookahead == 1 (input done a byte at time)
    //         */
    //        more--;
    //    }
    //}


    /* If the window is almost full and there is insufficient lookahead,
     * move the upper half to the lower one to make room in the upper half.
     */
    if (s.strstart >= _w_size + (_w_size - MIN_LOOKAHEAD)) {

      utils.arraySet(s.window, s.window, _w_size, _w_size, 0);
      s.match_start -= _w_size;
      s.strstart -= _w_size;
      /* we now have strstart >= MAX_DIST */
      s.block_start -= _w_size;

      /* Slide the hash table (could be avoided with 32 bit values
       at the expense of memory usage). We slide even when level == 0
       to keep the hash table consistent if we switch back to level > 0
       later. (Using level 0 permanently is not an optimal usage of
       zlib, so we don't care about this pathological case.)
       */

      n = s.hash_size;
      p = n;
      do {
        m = s.head[--p];
        s.head[p] = (m >= _w_size ? m - _w_size : 0);
      } while (--n);

      n = _w_size;
      p = n;
      do {
        m = s.prev[--p];
        s.prev[p] = (m >= _w_size ? m - _w_size : 0);
        /* If n is not on any hash chain, prev[n] is garbage but
         * its value will never be used.
         */
      } while (--n);

      more += _w_size;
    }
    if (s.strm.avail_in === 0) {
      break;
    }

    /* If there was no sliding:
     *    strstart <= WSIZE+MAX_DIST-1 && lookahead <= MIN_LOOKAHEAD - 1 &&
     *    more == window_size - lookahead - strstart
     * => more >= window_size - (MIN_LOOKAHEAD-1 + WSIZE + MAX_DIST-1)
     * => more >= window_size - 2*WSIZE + 2
     * In the BIG_MEM or MMAP case (not yet supported),
     *   window_size == input_size + MIN_LOOKAHEAD  &&
     *   strstart + s->lookahead <= input_size => more >= MIN_LOOKAHEAD.
     * Otherwise, window_size == 2*WSIZE so more >= 2.
     * If there was sliding, more >= WSIZE. So in all cases, more >= 2.
     */
    //Assert(more >= 2, "more < 2");
    n = read_buf(s.strm, s.window, s.strstart + s.lookahead, more);
    s.lookahead += n;

    /* Initialize the hash value now that we have some input: */
    if (s.lookahead + s.insert >= MIN_MATCH) {
      str = s.strstart - s.insert;
      s.ins_h = s.window[str];

      /* UPDATE_HASH(s, s->ins_h, s->window[str + 1]); */
      s.ins_h = ((s.ins_h << s.hash_shift) ^ s.window[str + 1]) & s.hash_mask;
//#if MIN_MATCH != 3
//        Call update_hash() MIN_MATCH-3 more times
//#endif
      while (s.insert) {
        /* UPDATE_HASH(s, s->ins_h, s->window[str + MIN_MATCH-1]); */
        s.ins_h = ((s.ins_h << s.hash_shift) ^ s.window[str + MIN_MATCH - 1]) & s.hash_mask;

        s.prev[str & s.w_mask] = s.head[s.ins_h];
        s.head[s.ins_h] = str;
        str++;
        s.insert--;
        if (s.lookahead + s.insert < MIN_MATCH) {
          break;
        }
      }
    }
    /* If the whole input has less than MIN_MATCH bytes, ins_h is garbage,
     * but this is not important since only literal bytes will be emitted.
     */

  } while (s.lookahead < MIN_LOOKAHEAD && s.strm.avail_in !== 0);

  /* If the WIN_INIT bytes after the end of the current data have never been
   * written, then zero those bytes in order to avoid memory check reports of
   * the use of uninitialized (or uninitialised as Julian writes) bytes by
   * the longest match routines.  Update the high water mark for the next
   * time through here.  WIN_INIT is set to MAX_MATCH since the longest match
   * routines allow scanning to strstart + MAX_MATCH, ignoring lookahead.
   */
//  if (s.high_water < s.window_size) {
//    var curr = s.strstart + s.lookahead;
//    var init = 0;
//
//    if (s.high_water < curr) {
//      /* Previous high water mark below current data -- zero WIN_INIT
//       * bytes or up to end of window, whichever is less.
//       */
//      init = s.window_size - curr;
//      if (init > WIN_INIT)
//        init = WIN_INIT;
//      zmemzero(s->window + curr, (unsigned)init);
//      s->high_water = curr + init;
//    }
//    else if (s->high_water < (ulg)curr + WIN_INIT) {
//      /* High water mark at or above current data, but below current data
//       * plus WIN_INIT -- zero out to current data plus WIN_INIT, or up
//       * to end of window, whichever is less.
//       */
//      init = (ulg)curr + WIN_INIT - s->high_water;
//      if (init > s->window_size - s->high_water)
//        init = s->window_size - s->high_water;
//      zmemzero(s->window + s->high_water, (unsigned)init);
//      s->high_water += init;
//    }
//  }
//
//  Assert((ulg)s->strstart <= s->window_size - MIN_LOOKAHEAD,
//    "not enough room for search");
}

/* ===========================================================================
 * Copy without compression as much as possible from the input stream, return
 * the current block state.
 * This function does not insert new strings in the dictionary since
 * uncompressible data is probably not useful. This function is used
 * only for the level=0 compression option.
 * NOTE: this function should be optimized to avoid extra copying from
 * window to pending_buf.
 */
function deflate_stored(s, flush) {
  /* Stored blocks are limited to 0xffff bytes, pending_buf is limited
   * to pending_buf_size, and each stored block has a 5 byte header:
   */
  var max_block_size = 0xffff;

  if (max_block_size > s.pending_buf_size - 5) {
    max_block_size = s.pending_buf_size - 5;
  }

  /* Copy as much as possible from input to output: */
  for (;;) {
    /* Fill the window as much as possible: */
    if (s.lookahead <= 1) {

      //Assert(s->strstart < s->w_size+MAX_DIST(s) ||
      //  s->block_start >= (long)s->w_size, "slide too late");
//      if (!(s.strstart < s.w_size + (s.w_size - MIN_LOOKAHEAD) ||
//        s.block_start >= s.w_size)) {
//        throw  new Error("slide too late");
//      }

      fill_window(s);
      if (s.lookahead === 0 && flush === Z_NO_FLUSH) {
        return BS_NEED_MORE;
      }

      if (s.lookahead === 0) {
        break;
      }
      /* flush the current block */
    }
    //Assert(s->block_start >= 0L, "block gone");
//    if (s.block_start < 0) throw new Error("block gone");

    s.strstart += s.lookahead;
    s.lookahead = 0;

    /* Emit a stored block if pending_buf will be full: */
    var max_start = s.block_start + max_block_size;

    if (s.strstart === 0 || s.strstart >= max_start) {
      /* strstart == 0 is possible when wraparound on 16-bit machine */
      s.lookahead = s.strstart - max_start;
      s.strstart = max_start;
      /*** FLUSH_BLOCK(s, 0); ***/
      flush_block_only(s, false);
      if (s.strm.avail_out === 0) {
        return BS_NEED_MORE;
      }
      /***/


    }
    /* Flush if we may have to slide, otherwise block_start may become
     * negative and the data will be gone:
     */
    if (s.strstart - s.block_start >= (s.w_size - MIN_LOOKAHEAD)) {
      /*** FLUSH_BLOCK(s, 0); ***/
      flush_block_only(s, false);
      if (s.strm.avail_out === 0) {
        return BS_NEED_MORE;
      }
      /***/
    }
  }

  s.insert = 0;

  if (flush === Z_FINISH) {
    /*** FLUSH_BLOCK(s, 1); ***/
    flush_block_only(s, true);
    if (s.strm.avail_out === 0) {
      return BS_FINISH_STARTED;
    }
    /***/
    return BS_FINISH_DONE;
  }

  if (s.strstart > s.block_start) {
    /*** FLUSH_BLOCK(s, 0); ***/
    flush_block_only(s, false);
    if (s.strm.avail_out === 0) {
      return BS_NEED_MORE;
    }
    /***/
  }

  return BS_NEED_MORE;
}

/* ===========================================================================
 * Compress as much as possible from the input stream, return the current
 * block state.
 * This function does not perform lazy evaluation of matches and inserts
 * new strings in the dictionary only for unmatched strings or for short
 * matches. It is used only for the fast compression options.
 */
function deflate_fast(s, flush) {
  var hash_head;        /* head of the hash chain */
  var bflush;           /* set if current block must be flushed */

  for (;;) {
    /* Make sure that we always have enough lookahead, except
     * at the end of the input file. We need MAX_MATCH bytes
     * for the next match, plus MIN_MATCH bytes to insert the
     * string following the next match.
     */
    if (s.lookahead < MIN_LOOKAHEAD) {
      fill_window(s);
      if (s.lookahead < MIN_LOOKAHEAD && flush === Z_NO_FLUSH) {
        return BS_NEED_MORE;
      }
      if (s.lookahead === 0) {
        break; /* flush the current block */
      }
    }

    /* Insert the string window[strstart .. strstart+2] in the
     * dictionary, and set hash_head to the head of the hash chain:
     */
    hash_head = 0/*NIL*/;
    if (s.lookahead >= MIN_MATCH) {
      /*** INSERT_STRING(s, s.strstart, hash_head); ***/
      s.ins_h = ((s.ins_h << s.hash_shift) ^ s.window[s.strstart + MIN_MATCH - 1]) & s.hash_mask;
      hash_head = s.prev[s.strstart & s.w_mask] = s.head[s.ins_h];
      s.head[s.ins_h] = s.strstart;
      /***/
    }

    /* Find the longest match, discarding those <= prev_length.
     * At this point we have always match_length < MIN_MATCH
     */
    if (hash_head !== 0/*NIL*/ && ((s.strstart - hash_head) <= (s.w_size - MIN_LOOKAHEAD))) {
      /* To simplify the code, we prevent matches with the string
       * of window index 0 (in particular we have to avoid a match
       * of the string with itself at the start of the input file).
       */
      s.match_length = longest_match(s, hash_head);
      /* longest_match() sets match_start */
    }
    if (s.match_length >= MIN_MATCH) {
      // check_match(s, s.strstart, s.match_start, s.match_length); // for debug only

      /*** _tr_tally_dist(s, s.strstart - s.match_start,
                     s.match_length - MIN_MATCH, bflush); ***/
      bflush = trees._tr_tally(s, s.strstart - s.match_start, s.match_length - MIN_MATCH);

      s.lookahead -= s.match_length;

      /* Insert new strings in the hash table only if the match length
       * is not too large. This saves time but degrades compression.
       */
      if (s.match_length <= s.max_lazy_match/*max_insert_length*/ && s.lookahead >= MIN_MATCH) {
        s.match_length--; /* string at strstart already in table */
        do {
          s.strstart++;
          /*** INSERT_STRING(s, s.strstart, hash_head); ***/
          s.ins_h = ((s.ins_h << s.hash_shift) ^ s.window[s.strstart + MIN_MATCH - 1]) & s.hash_mask;
          hash_head = s.prev[s.strstart & s.w_mask] = s.head[s.ins_h];
          s.head[s.ins_h] = s.strstart;
          /***/
          /* strstart never exceeds WSIZE-MAX_MATCH, so there are
           * always MIN_MATCH bytes ahead.
           */
        } while (--s.match_length !== 0);
        s.strstart++;
      } else
      {
        s.strstart += s.match_length;
        s.match_length = 0;
        s.ins_h = s.window[s.strstart];
        /* UPDATE_HASH(s, s.ins_h, s.window[s.strstart+1]); */
        s.ins_h = ((s.ins_h << s.hash_shift) ^ s.window[s.strstart + 1]) & s.hash_mask;

//#if MIN_MATCH != 3
//                Call UPDATE_HASH() MIN_MATCH-3 more times
//#endif
        /* If lookahead < MIN_MATCH, ins_h is garbage, but it does not
         * matter since it will be recomputed at next deflate call.
         */
      }
    } else {
      /* No match, output a literal byte */
      //Tracevv((stderr,"%c", s.window[s.strstart]));
      /*** _tr_tally_lit(s, s.window[s.strstart], bflush); ***/
      bflush = trees._tr_tally(s, 0, s.window[s.strstart]);

      s.lookahead--;
      s.strstart++;
    }
    if (bflush) {
      /*** FLUSH_BLOCK(s, 0); ***/
      flush_block_only(s, false);
      if (s.strm.avail_out === 0) {
        return BS_NEED_MORE;
      }
      /***/
    }
  }
  s.insert = ((s.strstart < (MIN_MATCH - 1)) ? s.strstart : MIN_MATCH - 1);
  if (flush === Z_FINISH) {
    /*** FLUSH_BLOCK(s, 1); ***/
    flush_block_only(s, true);
    if (s.strm.avail_out === 0) {
      return BS_FINISH_STARTED;
    }
    /***/
    return BS_FINISH_DONE;
  }
  if (s.last_lit) {
    /*** FLUSH_BLOCK(s, 0); ***/
    flush_block_only(s, false);
    if (s.strm.avail_out === 0) {
      return BS_NEED_MORE;
    }
    /***/
  }
  return BS_BLOCK_DONE;
}

/* ===========================================================================
 * Same as above, but achieves better compression. We use a lazy
 * evaluation for matches: a match is finally adopted only if there is
 * no better match at the next window position.
 */
function deflate_slow(s, flush) {
  var hash_head;          /* head of hash chain */
  var bflush;              /* set if current block must be flushed */

  var max_insert;

  /* Process the input block. */
  for (;;) {
    /* Make sure that we always have enough lookahead, except
     * at the end of the input file. We need MAX_MATCH bytes
     * for the next match, plus MIN_MATCH bytes to insert the
     * string following the next match.
     */
    if (s.lookahead < MIN_LOOKAHEAD) {
      fill_window(s);
      if (s.lookahead < MIN_LOOKAHEAD && flush === Z_NO_FLUSH) {
        return BS_NEED_MORE;
      }
      if (s.lookahead === 0) { break; } /* flush the current block */
    }

    /* Insert the string window[strstart .. strstart+2] in the
     * dictionary, and set hash_head to the head of the hash chain:
     */
    hash_head = 0/*NIL*/;
    if (s.lookahead >= MIN_MATCH) {
      /*** INSERT_STRING(s, s.strstart, hash_head); ***/
      s.ins_h = ((s.ins_h << s.hash_shift) ^ s.window[s.strstart + MIN_MATCH - 1]) & s.hash_mask;
      hash_head = s.prev[s.strstart & s.w_mask] = s.head[s.ins_h];
      s.head[s.ins_h] = s.strstart;
      /***/
    }

    /* Find the longest match, discarding those <= prev_length.
     */
    s.prev_length = s.match_length;
    s.prev_match = s.match_start;
    s.match_length = MIN_MATCH - 1;

    if (hash_head !== 0/*NIL*/ && s.prev_length < s.max_lazy_match &&
        s.strstart - hash_head <= (s.w_size - MIN_LOOKAHEAD)/*MAX_DIST(s)*/) {
      /* To simplify the code, we prevent matches with the string
       * of window index 0 (in particular we have to avoid a match
       * of the string with itself at the start of the input file).
       */
      s.match_length = longest_match(s, hash_head);
      /* longest_match() sets match_start */

      if (s.match_length <= 5 &&
         (s.strategy === Z_FILTERED || (s.match_length === MIN_MATCH && s.strstart - s.match_start > 4096/*TOO_FAR*/))) {

        /* If prev_match is also MIN_MATCH, match_start is garbage
         * but we will ignore the current match anyway.
         */
        s.match_length = MIN_MATCH - 1;
      }
    }
    /* If there was a match at the previous step and the current
     * match is not better, output the previous match:
     */
    if (s.prev_length >= MIN_MATCH && s.match_length <= s.prev_length) {
      max_insert = s.strstart + s.lookahead - MIN_MATCH;
      /* Do not insert strings in hash table beyond this. */

      //check_match(s, s.strstart-1, s.prev_match, s.prev_length);

      /***_tr_tally_dist(s, s.strstart - 1 - s.prev_match,
                     s.prev_length - MIN_MATCH, bflush);***/
      bflush = trees._tr_tally(s, s.strstart - 1 - s.prev_match, s.prev_length - MIN_MATCH);
      /* Insert in hash table all strings up to the end of the match.
       * strstart-1 and strstart are already inserted. If there is not
       * enough lookahead, the last two strings are not inserted in
       * the hash table.
       */
      s.lookahead -= s.prev_length - 1;
      s.prev_length -= 2;
      do {
        if (++s.strstart <= max_insert) {
          /*** INSERT_STRING(s, s.strstart, hash_head); ***/
          s.ins_h = ((s.ins_h << s.hash_shift) ^ s.window[s.strstart + MIN_MATCH - 1]) & s.hash_mask;
          hash_head = s.prev[s.strstart & s.w_mask] = s.head[s.ins_h];
          s.head[s.ins_h] = s.strstart;
          /***/
        }
      } while (--s.prev_length !== 0);
      s.match_available = 0;
      s.match_length = MIN_MATCH - 1;
      s.strstart++;

      if (bflush) {
        /*** FLUSH_BLOCK(s, 0); ***/
        flush_block_only(s, false);
        if (s.strm.avail_out === 0) {
          return BS_NEED_MORE;
        }
        /***/
      }

    } else if (s.match_available) {
      /* If there was no match at the previous position, output a
       * single literal. If there was a match but the current match
       * is longer, truncate the previous match to a single literal.
       */
      //Tracevv((stderr,"%c", s->window[s->strstart-1]));
      /*** _tr_tally_lit(s, s.window[s.strstart-1], bflush); ***/
      bflush = trees._tr_tally(s, 0, s.window[s.strstart - 1]);

      if (bflush) {
        /*** FLUSH_BLOCK_ONLY(s, 0) ***/
        flush_block_only(s, false);
        /***/
      }
      s.strstart++;
      s.lookahead--;
      if (s.strm.avail_out === 0) {
        return BS_NEED_MORE;
      }
    } else {
      /* There is no previous match to compare with, wait for
       * the next step to decide.
       */
      s.match_available = 1;
      s.strstart++;
      s.lookahead--;
    }
  }
  //Assert (flush != Z_NO_FLUSH, "no flush?");
  if (s.match_available) {
    //Tracevv((stderr,"%c", s->window[s->strstart-1]));
    /*** _tr_tally_lit(s, s.window[s.strstart-1], bflush); ***/
    bflush = trees._tr_tally(s, 0, s.window[s.strstart - 1]);

    s.match_available = 0;
  }
  s.insert = s.strstart < MIN_MATCH - 1 ? s.strstart : MIN_MATCH - 1;
  if (flush === Z_FINISH) {
    /*** FLUSH_BLOCK(s, 1); ***/
    flush_block_only(s, true);
    if (s.strm.avail_out === 0) {
      return BS_FINISH_STARTED;
    }
    /***/
    return BS_FINISH_DONE;
  }
  if (s.last_lit) {
    /*** FLUSH_BLOCK(s, 0); ***/
    flush_block_only(s, false);
    if (s.strm.avail_out === 0) {
      return BS_NEED_MORE;
    }
    /***/
  }

  return BS_BLOCK_DONE;
}


/* ===========================================================================
 * For Z_RLE, simply look for runs of bytes, generate matches only of distance
 * one.  Do not maintain a hash table.  (It will be regenerated if this run of
 * deflate switches away from Z_RLE.)
 */
function deflate_rle(s, flush) {
  var bflush;            /* set if current block must be flushed */
  var prev;              /* byte at distance one to match */
  var scan, strend;      /* scan goes up to strend for length of run */

  var _win = s.window;

  for (;;) {
    /* Make sure that we always have enough lookahead, except
     * at the end of the input file. We need MAX_MATCH bytes
     * for the longest run, plus one for the unrolled loop.
     */
    if (s.lookahead <= MAX_MATCH) {
      fill_window(s);
      if (s.lookahead <= MAX_MATCH && flush === Z_NO_FLUSH) {
        return BS_NEED_MORE;
      }
      if (s.lookahead === 0) { break; } /* flush the current block */
    }

    /* See how many times the previous byte repeats */
    s.match_length = 0;
    if (s.lookahead >= MIN_MATCH && s.strstart > 0) {
      scan = s.strstart - 1;
      prev = _win[scan];
      if (prev === _win[++scan] && prev === _win[++scan] && prev === _win[++scan]) {
        strend = s.strstart + MAX_MATCH;
        do {
          /*jshint noempty:false*/
        } while (prev === _win[++scan] && prev === _win[++scan] &&
                 prev === _win[++scan] && prev === _win[++scan] &&
                 prev === _win[++scan] && prev === _win[++scan] &&
                 prev === _win[++scan] && prev === _win[++scan] &&
                 scan < strend);
        s.match_length = MAX_MATCH - (strend - scan);
        if (s.match_length > s.lookahead) {
          s.match_length = s.lookahead;
        }
      }
      //Assert(scan <= s->window+(uInt)(s->window_size-1), "wild scan");
    }

    /* Emit match if have run of MIN_MATCH or longer, else emit literal */
    if (s.match_length >= MIN_MATCH) {
      //check_match(s, s.strstart, s.strstart - 1, s.match_length);

      /*** _tr_tally_dist(s, 1, s.match_length - MIN_MATCH, bflush); ***/
      bflush = trees._tr_tally(s, 1, s.match_length - MIN_MATCH);

      s.lookahead -= s.match_length;
      s.strstart += s.match_length;
      s.match_length = 0;
    } else {
      /* No match, output a literal byte */
      //Tracevv((stderr,"%c", s->window[s->strstart]));
      /*** _tr_tally_lit(s, s.window[s.strstart], bflush); ***/
      bflush = trees._tr_tally(s, 0, s.window[s.strstart]);

      s.lookahead--;
      s.strstart++;
    }
    if (bflush) {
      /*** FLUSH_BLOCK(s, 0); ***/
      flush_block_only(s, false);
      if (s.strm.avail_out === 0) {
        return BS_NEED_MORE;
      }
      /***/
    }
  }
  s.insert = 0;
  if (flush === Z_FINISH) {
    /*** FLUSH_BLOCK(s, 1); ***/
    flush_block_only(s, true);
    if (s.strm.avail_out === 0) {
      return BS_FINISH_STARTED;
    }
    /***/
    return BS_FINISH_DONE;
  }
  if (s.last_lit) {
    /*** FLUSH_BLOCK(s, 0); ***/
    flush_block_only(s, false);
    if (s.strm.avail_out === 0) {
      return BS_NEED_MORE;
    }
    /***/
  }
  return BS_BLOCK_DONE;
}

/* ===========================================================================
 * For Z_HUFFMAN_ONLY, do not look for matches.  Do not maintain a hash table.
 * (It will be regenerated if this run of deflate switches away from Huffman.)
 */
function deflate_huff(s, flush) {
  var bflush;             /* set if current block must be flushed */

  for (;;) {
    /* Make sure that we have a literal to write. */
    if (s.lookahead === 0) {
      fill_window(s);
      if (s.lookahead === 0) {
        if (flush === Z_NO_FLUSH) {
          return BS_NEED_MORE;
        }
        break;      /* flush the current block */
      }
    }

    /* Output a literal byte */
    s.match_length = 0;
    //Tracevv((stderr,"%c", s->window[s->strstart]));
    /*** _tr_tally_lit(s, s.window[s.strstart], bflush); ***/
    bflush = trees._tr_tally(s, 0, s.window[s.strstart]);
    s.lookahead--;
    s.strstart++;
    if (bflush) {
      /*** FLUSH_BLOCK(s, 0); ***/
      flush_block_only(s, false);
      if (s.strm.avail_out === 0) {
        return BS_NEED_MORE;
      }
      /***/
    }
  }
  s.insert = 0;
  if (flush === Z_FINISH) {
    /*** FLUSH_BLOCK(s, 1); ***/
    flush_block_only(s, true);
    if (s.strm.avail_out === 0) {
      return BS_FINISH_STARTED;
    }
    /***/
    return BS_FINISH_DONE;
  }
  if (s.last_lit) {
    /*** FLUSH_BLOCK(s, 0); ***/
    flush_block_only(s, false);
    if (s.strm.avail_out === 0) {
      return BS_NEED_MORE;
    }
    /***/
  }
  return BS_BLOCK_DONE;
}

/* Values for max_lazy_match, good_match and max_chain_length, depending on
 * the desired pack level (0..9). The values given below have been tuned to
 * exclude worst case performance for pathological files. Better values may be
 * found for specific files.
 */
function Config(good_length, max_lazy, nice_length, max_chain, func) {
  this.good_length = good_length;
  this.max_lazy = max_lazy;
  this.nice_length = nice_length;
  this.max_chain = max_chain;
  this.func = func;
}

var configuration_table;

configuration_table = [
  /*      good lazy nice chain */
  new Config(0, 0, 0, 0, deflate_stored),          /* 0 store only */
  new Config(4, 4, 8, 4, deflate_fast),            /* 1 max speed, no lazy matches */
  new Config(4, 5, 16, 8, deflate_fast),           /* 2 */
  new Config(4, 6, 32, 32, deflate_fast),          /* 3 */

  new Config(4, 4, 16, 16, deflate_slow),          /* 4 lazy matches */
  new Config(8, 16, 32, 32, deflate_slow),         /* 5 */
  new Config(8, 16, 128, 128, deflate_slow),       /* 6 */
  new Config(8, 32, 128, 256, deflate_slow),       /* 7 */
  new Config(32, 128, 258, 1024, deflate_slow),    /* 8 */
  new Config(32, 258, 258, 4096, deflate_slow)     /* 9 max compression */
];


/* ===========================================================================
 * Initialize the "longest match" routines for a new zlib stream
 */
function lm_init(s) {
  s.window_size = 2 * s.w_size;

  /*** CLEAR_HASH(s); ***/
  zero(s.head); // Fill with NIL (= 0);

  /* Set the default configuration parameters:
   */
  s.max_lazy_match = configuration_table[s.level].max_lazy;
  s.good_match = configuration_table[s.level].good_length;
  s.nice_match = configuration_table[s.level].nice_length;
  s.max_chain_length = configuration_table[s.level].max_chain;

  s.strstart = 0;
  s.block_start = 0;
  s.lookahead = 0;
  s.insert = 0;
  s.match_length = s.prev_length = MIN_MATCH - 1;
  s.match_available = 0;
  s.ins_h = 0;
}


function DeflateState() {
  this.strm = null;            /* pointer back to this zlib stream */
  this.status = 0;            /* as the name implies */
  this.pending_buf = null;      /* output still pending */
  this.pending_buf_size = 0;  /* size of pending_buf */
  this.pending_out = 0;       /* next pending byte to output to the stream */
  this.pending = 0;           /* nb of bytes in the pending buffer */
  this.wrap = 0;              /* bit 0 true for zlib, bit 1 true for gzip */
  this.gzhead = null;         /* gzip header information to write */
  this.gzindex = 0;           /* where in extra, name, or comment */
  this.method = Z_DEFLATED; /* can only be DEFLATED */
  this.last_flush = -1;   /* value of flush param for previous deflate call */

  this.w_size = 0;  /* LZ77 window size (32K by default) */
  this.w_bits = 0;  /* log2(w_size)  (8..16) */
  this.w_mask = 0;  /* w_size - 1 */

  this.window = null;
  /* Sliding window. Input bytes are read into the second half of the window,
   * and move to the first half later to keep a dictionary of at least wSize
   * bytes. With this organization, matches are limited to a distance of
   * wSize-MAX_MATCH bytes, but this ensures that IO is always
   * performed with a length multiple of the block size.
   */

  this.window_size = 0;
  /* Actual size of window: 2*wSize, except when the user input buffer
   * is directly used as sliding window.
   */

  this.prev = null;
  /* Link to older string with same hash index. To limit the size of this
   * array to 64K, this link is maintained only for the last 32K strings.
   * An index in this array is thus a window index modulo 32K.
   */

  this.head = null;   /* Heads of the hash chains or NIL. */

  this.ins_h = 0;       /* hash index of string to be inserted */
  this.hash_size = 0;   /* number of elements in hash table */
  this.hash_bits = 0;   /* log2(hash_size) */
  this.hash_mask = 0;   /* hash_size-1 */

  this.hash_shift = 0;
  /* Number of bits by which ins_h must be shifted at each input
   * step. It must be such that after MIN_MATCH steps, the oldest
   * byte no longer takes part in the hash key, that is:
   *   hash_shift * MIN_MATCH >= hash_bits
   */

  this.block_start = 0;
  /* Window position at the beginning of the current output block. Gets
   * negative when the window is moved backwards.
   */

  this.match_length = 0;      /* length of best match */
  this.prev_match = 0;        /* previous match */
  this.match_available = 0;   /* set if previous match exists */
  this.strstart = 0;          /* start of string to insert */
  this.match_start = 0;       /* start of matching string */
  this.lookahead = 0;         /* number of valid bytes ahead in window */

  this.prev_length = 0;
  /* Length of the best match at previous step. Matches not greater than this
   * are discarded. This is used in the lazy match evaluation.
   */

  this.max_chain_length = 0;
  /* To speed up deflation, hash chains are never searched beyond this
   * length.  A higher limit improves compression ratio but degrades the
   * speed.
   */

  this.max_lazy_match = 0;
  /* Attempt to find a better match only when the current match is strictly
   * smaller than this value. This mechanism is used only for compression
   * levels >= 4.
   */
  // That's alias to max_lazy_match, don't use directly
  //this.max_insert_length = 0;
  /* Insert new strings in the hash table only if the match length is not
   * greater than this length. This saves time but degrades compression.
   * max_insert_length is used only for compression levels <= 3.
   */

  this.level = 0;     /* compression level (1..9) */
  this.strategy = 0;  /* favor or force Huffman coding*/

  this.good_match = 0;
  /* Use a faster search when the previous match is longer than this */

  this.nice_match = 0; /* Stop searching when current match exceeds this */

              /* used by trees.c: */

  /* Didn't use ct_data typedef below to suppress compiler warning */

  // struct ct_data_s dyn_ltree[HEAP_SIZE];   /* literal and length tree */
  // struct ct_data_s dyn_dtree[2*D_CODES+1]; /* distance tree */
  // struct ct_data_s bl_tree[2*BL_CODES+1];  /* Huffman tree for bit lengths */

  // Use flat array of DOUBLE size, with interleaved fata,
  // because JS does not support effective
  this.dyn_ltree  = new utils.Buf16(HEAP_SIZE * 2);
  this.dyn_dtree  = new utils.Buf16((2 * D_CODES + 1) * 2);
  this.bl_tree    = new utils.Buf16((2 * BL_CODES + 1) * 2);
  zero(this.dyn_ltree);
  zero(this.dyn_dtree);
  zero(this.bl_tree);

  this.l_desc   = null;         /* desc. for literal tree */
  this.d_desc   = null;         /* desc. for distance tree */
  this.bl_desc  = null;         /* desc. for bit length tree */

  //ush bl_count[MAX_BITS+1];
  this.bl_count = new utils.Buf16(MAX_BITS + 1);
  /* number of codes at each bit length for an optimal tree */

  //int heap[2*L_CODES+1];      /* heap used to build the Huffman trees */
  this.heap = new utils.Buf16(2 * L_CODES + 1);  /* heap used to build the Huffman trees */
  zero(this.heap);

  this.heap_len = 0;               /* number of elements in the heap */
  this.heap_max = 0;               /* element of largest frequency */
  /* The sons of heap[n] are heap[2*n] and heap[2*n+1]. heap[0] is not used.
   * The same heap array is used to build all trees.
   */

  this.depth = new utils.Buf16(2 * L_CODES + 1); //uch depth[2*L_CODES+1];
  zero(this.depth);
  /* Depth of each subtree used as tie breaker for trees of equal frequency
   */

  this.l_buf = 0;          /* buffer index for literals or lengths */

  this.lit_bufsize = 0;
  /* Size of match buffer for literals/lengths.  There are 4 reasons for
   * limiting lit_bufsize to 64K:
   *   - frequencies can be kept in 16 bit counters
   *   - if compression is not successful for the first block, all input
   *     data is still in the window so we can still emit a stored block even
   *     when input comes from standard input.  (This can also be done for
   *     all blocks if lit_bufsize is not greater than 32K.)
   *   - if compression is not successful for a file smaller than 64K, we can
   *     even emit a stored file instead of a stored block (saving 5 bytes).
   *     This is applicable only for zip (not gzip or zlib).
   *   - creating new Huffman trees less frequently may not provide fast
   *     adaptation to changes in the input data statistics. (Take for
   *     example a binary file with poorly compressible code followed by
   *     a highly compressible string table.) Smaller buffer sizes give
   *     fast adaptation but have of course the overhead of transmitting
   *     trees more frequently.
   *   - I can't count above 4
   */

  this.last_lit = 0;      /* running index in l_buf */

  this.d_buf = 0;
  /* Buffer index for distances. To simplify the code, d_buf and l_buf have
   * the same number of elements. To use different lengths, an extra flag
   * array would be necessary.
   */

  this.opt_len = 0;       /* bit length of current block with optimal trees */
  this.static_len = 0;    /* bit length of current block with static trees */
  this.matches = 0;       /* number of string matches in current block */
  this.insert = 0;        /* bytes at end of window left to insert */


  this.bi_buf = 0;
  /* Output buffer. bits are inserted starting at the bottom (least
   * significant bits).
   */
  this.bi_valid = 0;
  /* Number of valid bits in bi_buf.  All bits above the last valid bit
   * are always zero.
   */

  // Used for window memory init. We safely ignore it for JS. That makes
  // sense only for pointers and memory check tools.
  //this.high_water = 0;
  /* High water mark offset in window for initialized bytes -- bytes above
   * this are set to zero in order to avoid memory check warnings when
   * longest match routines access bytes past the input.  This is then
   * updated to the new high water mark.
   */
}


function deflateResetKeep(strm) {
  var s;

  if (!strm || !strm.state) {
    return err(strm, Z_STREAM_ERROR);
  }

  strm.total_in = strm.total_out = 0;
  strm.data_type = Z_UNKNOWN;

  s = strm.state;
  s.pending = 0;
  s.pending_out = 0;

  if (s.wrap < 0) {
    s.wrap = -s.wrap;
    /* was made negative by deflate(..., Z_FINISH); */
  }
  s.status = (s.wrap ? INIT_STATE : BUSY_STATE);
  strm.adler = (s.wrap === 2) ?
    0  // crc32(0, Z_NULL, 0)
  :
    1; // adler32(0, Z_NULL, 0)
  s.last_flush = Z_NO_FLUSH;
  trees._tr_init(s);
  return Z_OK;
}


function deflateReset(strm) {
  var ret = deflateResetKeep(strm);
  if (ret === Z_OK) {
    lm_init(strm.state);
  }
  return ret;
}


function deflateSetHeader(strm, head) {
  if (!strm || !strm.state) { return Z_STREAM_ERROR; }
  if (strm.state.wrap !== 2) { return Z_STREAM_ERROR; }
  strm.state.gzhead = head;
  return Z_OK;
}


function deflateInit2(strm, level, method, windowBits, memLevel, strategy) {
  if (!strm) { // === Z_NULL
    return Z_STREAM_ERROR;
  }
  var wrap = 1;

  if (level === Z_DEFAULT_COMPRESSION) {
    level = 6;
  }

  if (windowBits < 0) { /* suppress zlib wrapper */
    wrap = 0;
    windowBits = -windowBits;
  }

  else if (windowBits > 15) {
    wrap = 2;           /* write gzip wrapper instead */
    windowBits -= 16;
  }


  if (memLevel < 1 || memLevel > MAX_MEM_LEVEL || method !== Z_DEFLATED ||
    windowBits < 8 || windowBits > 15 || level < 0 || level > 9 ||
    strategy < 0 || strategy > Z_FIXED) {
    return err(strm, Z_STREAM_ERROR);
  }


  if (windowBits === 8) {
    windowBits = 9;
  }
  /* until 256-byte window bug fixed */

  var s = new DeflateState();

  strm.state = s;
  s.strm = strm;

  s.wrap = wrap;
  s.gzhead = null;
  s.w_bits = windowBits;
  s.w_size = 1 << s.w_bits;
  s.w_mask = s.w_size - 1;

  s.hash_bits = memLevel + 7;
  s.hash_size = 1 << s.hash_bits;
  s.hash_mask = s.hash_size - 1;
  s.hash_shift = ~~((s.hash_bits + MIN_MATCH - 1) / MIN_MATCH);

  s.window = new utils.Buf8(s.w_size * 2);
  s.head = new utils.Buf16(s.hash_size);
  s.prev = new utils.Buf16(s.w_size);

  // Don't need mem init magic for JS.
  //s.high_water = 0;  /* nothing written to s->window yet */

  s.lit_bufsize = 1 << (memLevel + 6); /* 16K elements by default */

  s.pending_buf_size = s.lit_bufsize * 4;

  //overlay = (ushf *) ZALLOC(strm, s->lit_bufsize, sizeof(ush)+2);
  //s->pending_buf = (uchf *) overlay;
  s.pending_buf = new utils.Buf8(s.pending_buf_size);

  // It is offset from `s.pending_buf` (size is `s.lit_bufsize * 2`)
  //s->d_buf = overlay + s->lit_bufsize/sizeof(ush);
  s.d_buf = 1 * s.lit_bufsize;

  //s->l_buf = s->pending_buf + (1+sizeof(ush))*s->lit_bufsize;
  s.l_buf = (1 + 2) * s.lit_bufsize;

  s.level = level;
  s.strategy = strategy;
  s.method = method;

  return deflateReset(strm);
}

function deflateInit(strm, level) {
  return deflateInit2(strm, level, Z_DEFLATED, MAX_WBITS, DEF_MEM_LEVEL, Z_DEFAULT_STRATEGY);
}


function deflate(strm, flush) {
  var old_flush, s;
  var beg, val; // for gzip header write only

  if (!strm || !strm.state ||
    flush > Z_BLOCK || flush < 0) {
    return strm ? err(strm, Z_STREAM_ERROR) : Z_STREAM_ERROR;
  }

  s = strm.state;

  if (!strm.output ||
      (!strm.input && strm.avail_in !== 0) ||
      (s.status === FINISH_STATE && flush !== Z_FINISH)) {
    return err(strm, (strm.avail_out === 0) ? Z_BUF_ERROR : Z_STREAM_ERROR);
  }

  s.strm = strm; /* just in case */
  old_flush = s.last_flush;
  s.last_flush = flush;

  /* Write the header */
  if (s.status === INIT_STATE) {

    if (s.wrap === 2) { // GZIP header
      strm.adler = 0;  //crc32(0L, Z_NULL, 0);
      put_byte(s, 31);
      put_byte(s, 139);
      put_byte(s, 8);
      if (!s.gzhead) { // s->gzhead == Z_NULL
        put_byte(s, 0);
        put_byte(s, 0);
        put_byte(s, 0);
        put_byte(s, 0);
        put_byte(s, 0);
        put_byte(s, s.level === 9 ? 2 :
                    (s.strategy >= Z_HUFFMAN_ONLY || s.level < 2 ?
                     4 : 0));
        put_byte(s, OS_CODE);
        s.status = BUSY_STATE;
      }
      else {
        put_byte(s, (s.gzhead.text ? 1 : 0) +
                    (s.gzhead.hcrc ? 2 : 0) +
                    (!s.gzhead.extra ? 0 : 4) +
                    (!s.gzhead.name ? 0 : 8) +
                    (!s.gzhead.comment ? 0 : 16)
        );
        put_byte(s, s.gzhead.time & 0xff);
        put_byte(s, (s.gzhead.time >> 8) & 0xff);
        put_byte(s, (s.gzhead.time >> 16) & 0xff);
        put_byte(s, (s.gzhead.time >> 24) & 0xff);
        put_byte(s, s.level === 9 ? 2 :
                    (s.strategy >= Z_HUFFMAN_ONLY || s.level < 2 ?
                     4 : 0));
        put_byte(s, s.gzhead.os & 0xff);
        if (s.gzhead.extra && s.gzhead.extra.length) {
          put_byte(s, s.gzhead.extra.length & 0xff);
          put_byte(s, (s.gzhead.extra.length >> 8) & 0xff);
        }
        if (s.gzhead.hcrc) {
          strm.adler = crc32(strm.adler, s.pending_buf, s.pending, 0);
        }
        s.gzindex = 0;
        s.status = EXTRA_STATE;
      }
    }
    else // DEFLATE header
    {
      var header = (Z_DEFLATED + ((s.w_bits - 8) << 4)) << 8;
      var level_flags = -1;

      if (s.strategy >= Z_HUFFMAN_ONLY || s.level < 2) {
        level_flags = 0;
      } else if (s.level < 6) {
        level_flags = 1;
      } else if (s.level === 6) {
        level_flags = 2;
      } else {
        level_flags = 3;
      }
      header |= (level_flags << 6);
      if (s.strstart !== 0) { header |= PRESET_DICT; }
      header += 31 - (header % 31);

      s.status = BUSY_STATE;
      putShortMSB(s, header);

      /* Save the adler32 of the preset dictionary: */
      if (s.strstart !== 0) {
        putShortMSB(s, strm.adler >>> 16);
        putShortMSB(s, strm.adler & 0xffff);
      }
      strm.adler = 1; // adler32(0L, Z_NULL, 0);
    }
  }

//#ifdef GZIP
  if (s.status === EXTRA_STATE) {
    if (s.gzhead.extra/* != Z_NULL*/) {
      beg = s.pending;  /* start of bytes to update crc */

      while (s.gzindex < (s.gzhead.extra.length & 0xffff)) {
        if (s.pending === s.pending_buf_size) {
          if (s.gzhead.hcrc && s.pending > beg) {
            strm.adler = crc32(strm.adler, s.pending_buf, s.pending - beg, beg);
          }
          flush_pending(strm);
          beg = s.pending;
          if (s.pending === s.pending_buf_size) {
            break;
          }
        }
        put_byte(s, s.gzhead.extra[s.gzindex] & 0xff);
        s.gzindex++;
      }
      if (s.gzhead.hcrc && s.pending > beg) {
        strm.adler = crc32(strm.adler, s.pending_buf, s.pending - beg, beg);
      }
      if (s.gzindex === s.gzhead.extra.length) {
        s.gzindex = 0;
        s.status = NAME_STATE;
      }
    }
    else {
      s.status = NAME_STATE;
    }
  }
  if (s.status === NAME_STATE) {
    if (s.gzhead.name/* != Z_NULL*/) {
      beg = s.pending;  /* start of bytes to update crc */
      //int val;

      do {
        if (s.pending === s.pending_buf_size) {
          if (s.gzhead.hcrc && s.pending > beg) {
            strm.adler = crc32(strm.adler, s.pending_buf, s.pending - beg, beg);
          }
          flush_pending(strm);
          beg = s.pending;
          if (s.pending === s.pending_buf_size) {
            val = 1;
            break;
          }
        }
        // JS specific: little magic to add zero terminator to end of string
        if (s.gzindex < s.gzhead.name.length) {
          val = s.gzhead.name.charCodeAt(s.gzindex++) & 0xff;
        } else {
          val = 0;
        }
        put_byte(s, val);
      } while (val !== 0);

      if (s.gzhead.hcrc && s.pending > beg) {
        strm.adler = crc32(strm.adler, s.pending_buf, s.pending - beg, beg);
      }
      if (val === 0) {
        s.gzindex = 0;
        s.status = COMMENT_STATE;
      }
    }
    else {
      s.status = COMMENT_STATE;
    }
  }
  if (s.status === COMMENT_STATE) {
    if (s.gzhead.comment/* != Z_NULL*/) {
      beg = s.pending;  /* start of bytes to update crc */
      //int val;

      do {
        if (s.pending === s.pending_buf_size) {
          if (s.gzhead.hcrc && s.pending > beg) {
            strm.adler = crc32(strm.adler, s.pending_buf, s.pending - beg, beg);
          }
          flush_pending(strm);
          beg = s.pending;
          if (s.pending === s.pending_buf_size) {
            val = 1;
            break;
          }
        }
        // JS specific: little magic to add zero terminator to end of string
        if (s.gzindex < s.gzhead.comment.length) {
          val = s.gzhead.comment.charCodeAt(s.gzindex++) & 0xff;
        } else {
          val = 0;
        }
        put_byte(s, val);
      } while (val !== 0);

      if (s.gzhead.hcrc && s.pending > beg) {
        strm.adler = crc32(strm.adler, s.pending_buf, s.pending - beg, beg);
      }
      if (val === 0) {
        s.status = HCRC_STATE;
      }
    }
    else {
      s.status = HCRC_STATE;
    }
  }
  if (s.status === HCRC_STATE) {
    if (s.gzhead.hcrc) {
      if (s.pending + 2 > s.pending_buf_size) {
        flush_pending(strm);
      }
      if (s.pending + 2 <= s.pending_buf_size) {
        put_byte(s, strm.adler & 0xff);
        put_byte(s, (strm.adler >> 8) & 0xff);
        strm.adler = 0; //crc32(0L, Z_NULL, 0);
        s.status = BUSY_STATE;
      }
    }
    else {
      s.status = BUSY_STATE;
    }
  }
//#endif

  /* Flush as much pending output as possible */
  if (s.pending !== 0) {
    flush_pending(strm);
    if (strm.avail_out === 0) {
      /* Since avail_out is 0, deflate will be called again with
       * more output space, but possibly with both pending and
       * avail_in equal to zero. There won't be anything to do,
       * but this is not an error situation so make sure we
       * return OK instead of BUF_ERROR at next call of deflate:
       */
      s.last_flush = -1;
      return Z_OK;
    }

    /* Make sure there is something to do and avoid duplicate consecutive
     * flushes. For repeated and useless calls with Z_FINISH, we keep
     * returning Z_STREAM_END instead of Z_BUF_ERROR.
     */
  } else if (strm.avail_in === 0 && rank(flush) <= rank(old_flush) &&
    flush !== Z_FINISH) {
    return err(strm, Z_BUF_ERROR);
  }

  /* User must not provide more input after the first FINISH: */
  if (s.status === FINISH_STATE && strm.avail_in !== 0) {
    return err(strm, Z_BUF_ERROR);
  }

  /* Start a new block or continue the current one.
   */
  if (strm.avail_in !== 0 || s.lookahead !== 0 ||
    (flush !== Z_NO_FLUSH && s.status !== FINISH_STATE)) {
    var bstate = (s.strategy === Z_HUFFMAN_ONLY) ? deflate_huff(s, flush) :
      (s.strategy === Z_RLE ? deflate_rle(s, flush) :
        configuration_table[s.level].func(s, flush));

    if (bstate === BS_FINISH_STARTED || bstate === BS_FINISH_DONE) {
      s.status = FINISH_STATE;
    }
    if (bstate === BS_NEED_MORE || bstate === BS_FINISH_STARTED) {
      if (strm.avail_out === 0) {
        s.last_flush = -1;
        /* avoid BUF_ERROR next call, see above */
      }
      return Z_OK;
      /* If flush != Z_NO_FLUSH && avail_out == 0, the next call
       * of deflate should use the same flush parameter to make sure
       * that the flush is complete. So we don't have to output an
       * empty block here, this will be done at next call. This also
       * ensures that for a very small output buffer, we emit at most
       * one empty block.
       */
    }
    if (bstate === BS_BLOCK_DONE) {
      if (flush === Z_PARTIAL_FLUSH) {
        trees._tr_align(s);
      }
      else if (flush !== Z_BLOCK) { /* FULL_FLUSH or SYNC_FLUSH */

        trees._tr_stored_block(s, 0, 0, false);
        /* For a full flush, this empty block will be recognized
         * as a special marker by inflate_sync().
         */
        if (flush === Z_FULL_FLUSH) {
          /*** CLEAR_HASH(s); ***/             /* forget history */
          zero(s.head); // Fill with NIL (= 0);

          if (s.lookahead === 0) {
            s.strstart = 0;
            s.block_start = 0;
            s.insert = 0;
          }
        }
      }
      flush_pending(strm);
      if (strm.avail_out === 0) {
        s.last_flush = -1; /* avoid BUF_ERROR at next call, see above */
        return Z_OK;
      }
    }
  }
  //Assert(strm->avail_out > 0, "bug2");
  //if (strm.avail_out <= 0) { throw new Error("bug2");}

  if (flush !== Z_FINISH) { return Z_OK; }
  if (s.wrap <= 0) { return Z_STREAM_END; }

  /* Write the trailer */
  if (s.wrap === 2) {
    put_byte(s, strm.adler & 0xff);
    put_byte(s, (strm.adler >> 8) & 0xff);
    put_byte(s, (strm.adler >> 16) & 0xff);
    put_byte(s, (strm.adler >> 24) & 0xff);
    put_byte(s, strm.total_in & 0xff);
    put_byte(s, (strm.total_in >> 8) & 0xff);
    put_byte(s, (strm.total_in >> 16) & 0xff);
    put_byte(s, (strm.total_in >> 24) & 0xff);
  }
  else
  {
    putShortMSB(s, strm.adler >>> 16);
    putShortMSB(s, strm.adler & 0xffff);
  }

  flush_pending(strm);
  /* If avail_out is zero, the application will call deflate again
   * to flush the rest.
   */
  if (s.wrap > 0) { s.wrap = -s.wrap; }
  /* write the trailer only once! */
  return s.pending !== 0 ? Z_OK : Z_STREAM_END;
}

function deflateEnd(strm) {
  var status;

  if (!strm/*== Z_NULL*/ || !strm.state/*== Z_NULL*/) {
    return Z_STREAM_ERROR;
  }

  status = strm.state.status;
  if (status !== INIT_STATE &&
    status !== EXTRA_STATE &&
    status !== NAME_STATE &&
    status !== COMMENT_STATE &&
    status !== HCRC_STATE &&
    status !== BUSY_STATE &&
    status !== FINISH_STATE
  ) {
    return err(strm, Z_STREAM_ERROR);
  }

  strm.state = null;

  return status === BUSY_STATE ? err(strm, Z_DATA_ERROR) : Z_OK;
}


/* =========================================================================
 * Initializes the compression dictionary from the given byte
 * sequence without producing any compressed output.
 */
function deflateSetDictionary(strm, dictionary) {
  var dictLength = dictionary.length;

  var s;
  var str, n;
  var wrap;
  var avail;
  var next;
  var input;
  var tmpDict;

  if (!strm/*== Z_NULL*/ || !strm.state/*== Z_NULL*/) {
    return Z_STREAM_ERROR;
  }

  s = strm.state;
  wrap = s.wrap;

  if (wrap === 2 || (wrap === 1 && s.status !== INIT_STATE) || s.lookahead) {
    return Z_STREAM_ERROR;
  }

  /* when using zlib wrappers, compute Adler-32 for provided dictionary */
  if (wrap === 1) {
    /* adler32(strm->adler, dictionary, dictLength); */
    strm.adler = adler32(strm.adler, dictionary, dictLength, 0);
  }

  s.wrap = 0;   /* avoid computing Adler-32 in read_buf */

  /* if dictionary would fill window, just replace the history */
  if (dictLength >= s.w_size) {
    if (wrap === 0) {            /* already empty otherwise */
      /*** CLEAR_HASH(s); ***/
      zero(s.head); // Fill with NIL (= 0);
      s.strstart = 0;
      s.block_start = 0;
      s.insert = 0;
    }
    /* use the tail */
    // dictionary = dictionary.slice(dictLength - s.w_size);
    tmpDict = new utils.Buf8(s.w_size);
    utils.arraySet(tmpDict, dictionary, dictLength - s.w_size, s.w_size, 0);
    dictionary = tmpDict;
    dictLength = s.w_size;
  }
  /* insert dictionary into window and hash */
  avail = strm.avail_in;
  next = strm.next_in;
  input = strm.input;
  strm.avail_in = dictLength;
  strm.next_in = 0;
  strm.input = dictionary;
  fill_window(s);
  while (s.lookahead >= MIN_MATCH) {
    str = s.strstart;
    n = s.lookahead - (MIN_MATCH - 1);
    do {
      /* UPDATE_HASH(s, s->ins_h, s->window[str + MIN_MATCH-1]); */
      s.ins_h = ((s.ins_h << s.hash_shift) ^ s.window[str + MIN_MATCH - 1]) & s.hash_mask;

      s.prev[str & s.w_mask] = s.head[s.ins_h];

      s.head[s.ins_h] = str;
      str++;
    } while (--n);
    s.strstart = str;
    s.lookahead = MIN_MATCH - 1;
    fill_window(s);
  }
  s.strstart += s.lookahead;
  s.block_start = s.strstart;
  s.insert = s.lookahead;
  s.lookahead = 0;
  s.match_length = s.prev_length = MIN_MATCH - 1;
  s.match_available = 0;
  strm.next_in = next;
  strm.input = input;
  strm.avail_in = avail;
  s.wrap = wrap;
  return Z_OK;
}


exports.deflateInit = deflateInit;
exports.deflateInit2 = deflateInit2;
exports.deflateReset = deflateReset;
exports.deflateResetKeep = deflateResetKeep;
exports.deflateSetHeader = deflateSetHeader;
exports.deflate = deflate;
exports.deflateEnd = deflateEnd;
exports.deflateSetDictionary = deflateSetDictionary;
exports.deflateInfo = 'pako deflate (from Nodeca project)';

/* Not implemented
exports.deflateBound = deflateBound;
exports.deflateCopy = deflateCopy;
exports.deflateParams = deflateParams;
exports.deflatePending = deflatePending;
exports.deflatePrime = deflatePrime;
exports.deflateTune = deflateTune;
*/

},
function(module,exports,take){
'use strict';

// (C) 1995-2013 Jean-loup Gailly and Mark Adler
// (C) 2014-2017 Vitaly Puzrin and Andrey Tupitsin
//
// This software is provided 'as-is', without any express or implied
// warranty. In no event will the authors be held liable for any damages
// arising from the use of this software.
//
// Permission is granted to anyone to use this software for any purpose,
// including commercial applications, and to alter it and redistribute it
// freely, subject to the following restrictions:
//
// 1. The origin of this software must not be misrepresented; you must not
//   claim that you wrote the original software. If you use this software
//   in a product, an acknowledgment in the product documentation would be
//   appreciated but is not required.
// 2. Altered source versions must be plainly marked as such, and must not be
//   misrepresented as being the original software.
// 3. This notice may not be removed or altered from any source distribution.

/* eslint-disable space-unary-ops */

var utils = take(23);

/* Public constants ==========================================================*/
/* ===========================================================================*/


//var Z_FILTERED          = 1;
//var Z_HUFFMAN_ONLY      = 2;
//var Z_RLE               = 3;
var Z_FIXED               = 4;
//var Z_DEFAULT_STRATEGY  = 0;

/* Possible values of the data_type field (though see inflate()) */
var Z_BINARY              = 0;
var Z_TEXT                = 1;
//var Z_ASCII             = 1; // = Z_TEXT
var Z_UNKNOWN             = 2;

/*============================================================================*/


function zero(buf) { var len = buf.length; while (--len >= 0) { buf[len] = 0; } }

// From zutil.h

var STORED_BLOCK = 0;
var STATIC_TREES = 1;
var DYN_TREES    = 2;
/* The three kinds of block type */

var MIN_MATCH    = 3;
var MAX_MATCH    = 258;
/* The minimum and maximum match lengths */

// From deflate.h
/* ===========================================================================
 * Internal compression state.
 */

var LENGTH_CODES  = 29;
/* number of length codes, not counting the special END_BLOCK code */

var LITERALS      = 256;
/* number of literal bytes 0..255 */

var L_CODES       = LITERALS + 1 + LENGTH_CODES;
/* number of Literal or Length codes, including the END_BLOCK code */

var D_CODES       = 30;
/* number of distance codes */

var BL_CODES      = 19;
/* number of codes used to transfer the bit lengths */

var HEAP_SIZE     = 2 * L_CODES + 1;
/* maximum heap size */

var MAX_BITS      = 15;
/* All codes must not exceed MAX_BITS bits */

var Buf_size      = 16;
/* size of bit buffer in bi_buf */


/* ===========================================================================
 * Constants
 */

var MAX_BL_BITS = 7;
/* Bit length codes must not exceed MAX_BL_BITS bits */

var END_BLOCK   = 256;
/* end of block literal code */

var REP_3_6     = 16;
/* repeat previous bit length 3-6 times (2 bits of repeat count) */

var REPZ_3_10   = 17;
/* repeat a zero length 3-10 times  (3 bits of repeat count) */

var REPZ_11_138 = 18;
/* repeat a zero length 11-138 times  (7 bits of repeat count) */

/* eslint-disable comma-spacing,array-bracket-spacing */
var extra_lbits =   /* extra bits for each length code */
  [0,0,0,0,0,0,0,0,1,1,1,1,2,2,2,2,3,3,3,3,4,4,4,4,5,5,5,5,0];

var extra_dbits =   /* extra bits for each distance code */
  [0,0,0,0,1,1,2,2,3,3,4,4,5,5,6,6,7,7,8,8,9,9,10,10,11,11,12,12,13,13];

var extra_blbits =  /* extra bits for each bit length code */
  [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,2,3,7];

var bl_order =
  [16,17,18,0,8,7,9,6,10,5,11,4,12,3,13,2,14,1,15];
/* eslint-enable comma-spacing,array-bracket-spacing */

/* The lengths of the bit length codes are sent in order of decreasing
 * probability, to avoid transmitting the lengths for unused bit length codes.
 */

/* ===========================================================================
 * Local data. These are initialized only once.
 */

// We pre-fill arrays with 0 to avoid uninitialized gaps

var DIST_CODE_LEN = 512; /* see definition of array dist_code below */

// !!!! Use flat array instead of structure, Freq = i*2, Len = i*2+1
var static_ltree  = new Array((L_CODES + 2) * 2);
zero(static_ltree);
/* The static literal tree. Since the bit lengths are imposed, there is no
 * need for the L_CODES extra codes used during heap construction. However
 * The codes 286 and 287 are needed to build a canonical tree (see _tr_init
 * below).
 */

var static_dtree  = new Array(D_CODES * 2);
zero(static_dtree);
/* The static distance tree. (Actually a trivial tree since all codes use
 * 5 bits.)
 */

var _dist_code    = new Array(DIST_CODE_LEN);
zero(_dist_code);
/* Distance codes. The first 256 values correspond to the distances
 * 3 .. 258, the last 256 values correspond to the top 8 bits of
 * the 15 bit distances.
 */

var _length_code  = new Array(MAX_MATCH - MIN_MATCH + 1);
zero(_length_code);
/* length code for each normalized match length (0 == MIN_MATCH) */

var base_length   = new Array(LENGTH_CODES);
zero(base_length);
/* First normalized length for each code (0 = MIN_MATCH) */

var base_dist     = new Array(D_CODES);
zero(base_dist);
/* First normalized distance for each code (0 = distance of 1) */


function StaticTreeDesc(static_tree, extra_bits, extra_base, elems, max_length) {

  this.static_tree  = static_tree;  /* static tree or NULL */
  this.extra_bits   = extra_bits;   /* extra bits for each code or NULL */
  this.extra_base   = extra_base;   /* base index for extra_bits */
  this.elems        = elems;        /* max number of elements in the tree */
  this.max_length   = max_length;   /* max bit length for the codes */

  // show if `static_tree` has data or dummy - needed for monomorphic objects
  this.has_stree    = static_tree && static_tree.length;
}


var static_l_desc;
var static_d_desc;
var static_bl_desc;


function TreeDesc(dyn_tree, stat_desc) {
  this.dyn_tree = dyn_tree;     /* the dynamic tree */
  this.max_code = 0;            /* largest code with non zero frequency */
  this.stat_desc = stat_desc;   /* the corresponding static tree */
}



function d_code(dist) {
  return dist < 256 ? _dist_code[dist] : _dist_code[256 + (dist >>> 7)];
}


/* ===========================================================================
 * Output a short LSB first on the stream.
 * IN assertion: there is enough room in pendingBuf.
 */
function put_short(s, w) {
//    put_byte(s, (uch)((w) & 0xff));
//    put_byte(s, (uch)((ush)(w) >> 8));
  s.pending_buf[s.pending++] = (w) & 0xff;
  s.pending_buf[s.pending++] = (w >>> 8) & 0xff;
}


/* ===========================================================================
 * Send a value on a given number of bits.
 * IN assertion: length <= 16 and value fits in length bits.
 */
function send_bits(s, value, length) {
  if (s.bi_valid > (Buf_size - length)) {
    s.bi_buf |= (value << s.bi_valid) & 0xffff;
    put_short(s, s.bi_buf);
    s.bi_buf = value >> (Buf_size - s.bi_valid);
    s.bi_valid += length - Buf_size;
  } else {
    s.bi_buf |= (value << s.bi_valid) & 0xffff;
    s.bi_valid += length;
  }
}


function send_code(s, c, tree) {
  send_bits(s, tree[c * 2]/*.Code*/, tree[c * 2 + 1]/*.Len*/);
}


/* ===========================================================================
 * Reverse the first len bits of a code, using straightforward code (a faster
 * method would use a table)
 * IN assertion: 1 <= len <= 15
 */
function bi_reverse(code, len) {
  var res = 0;
  do {
    res |= code & 1;
    code >>>= 1;
    res <<= 1;
  } while (--len > 0);
  return res >>> 1;
}


/* ===========================================================================
 * Flush the bit buffer, keeping at most 7 bits in it.
 */
function bi_flush(s) {
  if (s.bi_valid === 16) {
    put_short(s, s.bi_buf);
    s.bi_buf = 0;
    s.bi_valid = 0;

  } else if (s.bi_valid >= 8) {
    s.pending_buf[s.pending++] = s.bi_buf & 0xff;
    s.bi_buf >>= 8;
    s.bi_valid -= 8;
  }
}


/* ===========================================================================
 * Compute the optimal bit lengths for a tree and update the total bit length
 * for the current block.
 * IN assertion: the fields freq and dad are set, heap[heap_max] and
 *    above are the tree nodes sorted by increasing frequency.
 * OUT assertions: the field len is set to the optimal bit length, the
 *     array bl_count contains the frequencies for each bit length.
 *     The length opt_len is updated; static_len is also updated if stree is
 *     not null.
 */
function gen_bitlen(s, desc)
//    deflate_state *s;
//    tree_desc *desc;    /* the tree descriptor */
{
  var tree            = desc.dyn_tree;
  var max_code        = desc.max_code;
  var stree           = desc.stat_desc.static_tree;
  var has_stree       = desc.stat_desc.has_stree;
  var extra           = desc.stat_desc.extra_bits;
  var base            = desc.stat_desc.extra_base;
  var max_length      = desc.stat_desc.max_length;
  var h;              /* heap index */
  var n, m;           /* iterate over the tree elements */
  var bits;           /* bit length */
  var xbits;          /* extra bits */
  var f;              /* frequency */
  var overflow = 0;   /* number of elements with bit length too large */

  for (bits = 0; bits <= MAX_BITS; bits++) {
    s.bl_count[bits] = 0;
  }

  /* In a first pass, compute the optimal bit lengths (which may
   * overflow in the case of the bit length tree).
   */
  tree[s.heap[s.heap_max] * 2 + 1]/*.Len*/ = 0; /* root of the heap */

  for (h = s.heap_max + 1; h < HEAP_SIZE; h++) {
    n = s.heap[h];
    bits = tree[tree[n * 2 + 1]/*.Dad*/ * 2 + 1]/*.Len*/ + 1;
    if (bits > max_length) {
      bits = max_length;
      overflow++;
    }
    tree[n * 2 + 1]/*.Len*/ = bits;
    /* We overwrite tree[n].Dad which is no longer needed */

    if (n > max_code) { continue; } /* not a leaf node */

    s.bl_count[bits]++;
    xbits = 0;
    if (n >= base) {
      xbits = extra[n - base];
    }
    f = tree[n * 2]/*.Freq*/;
    s.opt_len += f * (bits + xbits);
    if (has_stree) {
      s.static_len += f * (stree[n * 2 + 1]/*.Len*/ + xbits);
    }
  }
  if (overflow === 0) { return; }

  // Trace((stderr,"\nbit length overflow\n"));
  /* This happens for example on obj2 and pic of the Calgary corpus */

  /* Find the first bit length which could increase: */
  do {
    bits = max_length - 1;
    while (s.bl_count[bits] === 0) { bits--; }
    s.bl_count[bits]--;      /* move one leaf down the tree */
    s.bl_count[bits + 1] += 2; /* move one overflow item as its brother */
    s.bl_count[max_length]--;
    /* The brother of the overflow item also moves one step up,
     * but this does not affect bl_count[max_length]
     */
    overflow -= 2;
  } while (overflow > 0);

  /* Now recompute all bit lengths, scanning in increasing frequency.
   * h is still equal to HEAP_SIZE. (It is simpler to reconstruct all
   * lengths instead of fixing only the wrong ones. This idea is taken
   * from 'ar' written by Haruhiko Okumura.)
   */
  for (bits = max_length; bits !== 0; bits--) {
    n = s.bl_count[bits];
    while (n !== 0) {
      m = s.heap[--h];
      if (m > max_code) { continue; }
      if (tree[m * 2 + 1]/*.Len*/ !== bits) {
        // Trace((stderr,"code %d bits %d->%d\n", m, tree[m].Len, bits));
        s.opt_len += (bits - tree[m * 2 + 1]/*.Len*/) * tree[m * 2]/*.Freq*/;
        tree[m * 2 + 1]/*.Len*/ = bits;
      }
      n--;
    }
  }
}


/* ===========================================================================
 * Generate the codes for a given tree and bit counts (which need not be
 * optimal).
 * IN assertion: the array bl_count contains the bit length statistics for
 * the given tree and the field len is set for all tree elements.
 * OUT assertion: the field code is set for all tree elements of non
 *     zero code length.
 */
function gen_codes(tree, max_code, bl_count)
//    ct_data *tree;             /* the tree to decorate */
//    int max_code;              /* largest code with non zero frequency */
//    ushf *bl_count;            /* number of codes at each bit length */
{
  var next_code = new Array(MAX_BITS + 1); /* next code value for each bit length */
  var code = 0;              /* running code value */
  var bits;                  /* bit index */
  var n;                     /* code index */

  /* The distribution counts are first used to generate the code values
   * without bit reversal.
   */
  for (bits = 1; bits <= MAX_BITS; bits++) {
    next_code[bits] = code = (code + bl_count[bits - 1]) << 1;
  }
  /* Check that the bit counts in bl_count are consistent. The last code
   * must be all ones.
   */
  //Assert (code + bl_count[MAX_BITS]-1 == (1<<MAX_BITS)-1,
  //        "inconsistent bit counts");
  //Tracev((stderr,"\ngen_codes: max_code %d ", max_code));

  for (n = 0;  n <= max_code; n++) {
    var len = tree[n * 2 + 1]/*.Len*/;
    if (len === 0) { continue; }
    /* Now reverse the bits */
    tree[n * 2]/*.Code*/ = bi_reverse(next_code[len]++, len);

    //Tracecv(tree != static_ltree, (stderr,"\nn %3d %c l %2d c %4x (%x) ",
    //     n, (isgraph(n) ? n : ' '), len, tree[n].Code, next_code[len]-1));
  }
}


/* ===========================================================================
 * Initialize the various 'constant' tables.
 */
function tr_static_init() {
  var n;        /* iterates over tree elements */
  var bits;     /* bit counter */
  var length;   /* length value */
  var code;     /* code value */
  var dist;     /* distance index */
  var bl_count = new Array(MAX_BITS + 1);
  /* number of codes at each bit length for an optimal tree */

  // do check in _tr_init()
  //if (static_init_done) return;

  /* For some embedded targets, global variables are not initialized: */
/*#ifdef NO_INIT_GLOBAL_POINTERS
  static_l_desc.static_tree = static_ltree;
  static_l_desc.extra_bits = extra_lbits;
  static_d_desc.static_tree = static_dtree;
  static_d_desc.extra_bits = extra_dbits;
  static_bl_desc.extra_bits = extra_blbits;
#endif*/

  /* Initialize the mapping length (0..255) -> length code (0..28) */
  length = 0;
  for (code = 0; code < LENGTH_CODES - 1; code++) {
    base_length[code] = length;
    for (n = 0; n < (1 << extra_lbits[code]); n++) {
      _length_code[length++] = code;
    }
  }
  //Assert (length == 256, "tr_static_init: length != 256");
  /* Note that the length 255 (match length 258) can be represented
   * in two different ways: code 284 + 5 bits or code 285, so we
   * overwrite length_code[255] to use the best encoding:
   */
  _length_code[length - 1] = code;

  /* Initialize the mapping dist (0..32K) -> dist code (0..29) */
  dist = 0;
  for (code = 0; code < 16; code++) {
    base_dist[code] = dist;
    for (n = 0; n < (1 << extra_dbits[code]); n++) {
      _dist_code[dist++] = code;
    }
  }
  //Assert (dist == 256, "tr_static_init: dist != 256");
  dist >>= 7; /* from now on, all distances are divided by 128 */
  for (; code < D_CODES; code++) {
    base_dist[code] = dist << 7;
    for (n = 0; n < (1 << (extra_dbits[code] - 7)); n++) {
      _dist_code[256 + dist++] = code;
    }
  }
  //Assert (dist == 256, "tr_static_init: 256+dist != 512");

  /* Construct the codes of the static literal tree */
  for (bits = 0; bits <= MAX_BITS; bits++) {
    bl_count[bits] = 0;
  }

  n = 0;
  while (n <= 143) {
    static_ltree[n * 2 + 1]/*.Len*/ = 8;
    n++;
    bl_count[8]++;
  }
  while (n <= 255) {
    static_ltree[n * 2 + 1]/*.Len*/ = 9;
    n++;
    bl_count[9]++;
  }
  while (n <= 279) {
    static_ltree[n * 2 + 1]/*.Len*/ = 7;
    n++;
    bl_count[7]++;
  }
  while (n <= 287) {
    static_ltree[n * 2 + 1]/*.Len*/ = 8;
    n++;
    bl_count[8]++;
  }
  /* Codes 286 and 287 do not exist, but we must include them in the
   * tree construction to get a canonical Huffman tree (longest code
   * all ones)
   */
  gen_codes(static_ltree, L_CODES + 1, bl_count);

  /* The static distance tree is trivial: */
  for (n = 0; n < D_CODES; n++) {
    static_dtree[n * 2 + 1]/*.Len*/ = 5;
    static_dtree[n * 2]/*.Code*/ = bi_reverse(n, 5);
  }

  // Now data ready and we can init static trees
  static_l_desc = new StaticTreeDesc(static_ltree, extra_lbits, LITERALS + 1, L_CODES, MAX_BITS);
  static_d_desc = new StaticTreeDesc(static_dtree, extra_dbits, 0,          D_CODES, MAX_BITS);
  static_bl_desc = new StaticTreeDesc(new Array(0), extra_blbits, 0,         BL_CODES, MAX_BL_BITS);

  //static_init_done = true;
}


/* ===========================================================================
 * Initialize a new block.
 */
function init_block(s) {
  var n; /* iterates over tree elements */

  /* Initialize the trees. */
  for (n = 0; n < L_CODES;  n++) { s.dyn_ltree[n * 2]/*.Freq*/ = 0; }
  for (n = 0; n < D_CODES;  n++) { s.dyn_dtree[n * 2]/*.Freq*/ = 0; }
  for (n = 0; n < BL_CODES; n++) { s.bl_tree[n * 2]/*.Freq*/ = 0; }

  s.dyn_ltree[END_BLOCK * 2]/*.Freq*/ = 1;
  s.opt_len = s.static_len = 0;
  s.last_lit = s.matches = 0;
}


/* ===========================================================================
 * Flush the bit buffer and align the output on a byte boundary
 */
function bi_windup(s)
{
  if (s.bi_valid > 8) {
    put_short(s, s.bi_buf);
  } else if (s.bi_valid > 0) {
    //put_byte(s, (Byte)s->bi_buf);
    s.pending_buf[s.pending++] = s.bi_buf;
  }
  s.bi_buf = 0;
  s.bi_valid = 0;
}

/* ===========================================================================
 * Copy a stored block, storing first the length and its
 * one's complement if requested.
 */
function copy_block(s, buf, len, header)
//DeflateState *s;
//charf    *buf;    /* the input data */
//unsigned len;     /* its length */
//int      header;  /* true if block header must be written */
{
  bi_windup(s);        /* align on byte boundary */

  if (header) {
    put_short(s, len);
    put_short(s, ~len);
  }
//  while (len--) {
//    put_byte(s, *buf++);
//  }
  utils.arraySet(s.pending_buf, s.window, buf, len, s.pending);
  s.pending += len;
}

/* ===========================================================================
 * Compares to subtrees, using the tree depth as tie breaker when
 * the subtrees have equal frequency. This minimizes the worst case length.
 */
function smaller(tree, n, m, depth) {
  var _n2 = n * 2;
  var _m2 = m * 2;
  return (tree[_n2]/*.Freq*/ < tree[_m2]/*.Freq*/ ||
         (tree[_n2]/*.Freq*/ === tree[_m2]/*.Freq*/ && depth[n] <= depth[m]));
}

/* ===========================================================================
 * Restore the heap property by moving down the tree starting at node k,
 * exchanging a node with the smallest of its two sons if necessary, stopping
 * when the heap property is re-established (each father smaller than its
 * two sons).
 */
function pqdownheap(s, tree, k)
//    deflate_state *s;
//    ct_data *tree;  /* the tree to restore */
//    int k;               /* node to move down */
{
  var v = s.heap[k];
  var j = k << 1;  /* left son of k */
  while (j <= s.heap_len) {
    /* Set j to the smallest of the two sons: */
    if (j < s.heap_len &&
      smaller(tree, s.heap[j + 1], s.heap[j], s.depth)) {
      j++;
    }
    /* Exit if v is smaller than both sons */
    if (smaller(tree, v, s.heap[j], s.depth)) { break; }

    /* Exchange v with the smallest son */
    s.heap[k] = s.heap[j];
    k = j;

    /* And continue down the tree, setting j to the left son of k */
    j <<= 1;
  }
  s.heap[k] = v;
}


// inlined manually
// var SMALLEST = 1;

/* ===========================================================================
 * Send the block data compressed using the given Huffman trees
 */
function compress_block(s, ltree, dtree)
//    deflate_state *s;
//    const ct_data *ltree; /* literal tree */
//    const ct_data *dtree; /* distance tree */
{
  var dist;           /* distance of matched string */
  var lc;             /* match length or unmatched char (if dist == 0) */
  var lx = 0;         /* running index in l_buf */
  var code;           /* the code to send */
  var extra;          /* number of extra bits to send */

  if (s.last_lit !== 0) {
    do {
      dist = (s.pending_buf[s.d_buf + lx * 2] << 8) | (s.pending_buf[s.d_buf + lx * 2 + 1]);
      lc = s.pending_buf[s.l_buf + lx];
      lx++;

      if (dist === 0) {
        send_code(s, lc, ltree); /* send a literal byte */
        //Tracecv(isgraph(lc), (stderr," '%c' ", lc));
      } else {
        /* Here, lc is the match length - MIN_MATCH */
        code = _length_code[lc];
        send_code(s, code + LITERALS + 1, ltree); /* send the length code */
        extra = extra_lbits[code];
        if (extra !== 0) {
          lc -= base_length[code];
          send_bits(s, lc, extra);       /* send the extra length bits */
        }
        dist--; /* dist is now the match distance - 1 */
        code = d_code(dist);
        //Assert (code < D_CODES, "bad d_code");

        send_code(s, code, dtree);       /* send the distance code */
        extra = extra_dbits[code];
        if (extra !== 0) {
          dist -= base_dist[code];
          send_bits(s, dist, extra);   /* send the extra distance bits */
        }
      } /* literal or match pair ? */

      /* Check that the overlay between pending_buf and d_buf+l_buf is ok: */
      //Assert((uInt)(s->pending) < s->lit_bufsize + 2*lx,
      //       "pendingBuf overflow");

    } while (lx < s.last_lit);
  }

  send_code(s, END_BLOCK, ltree);
}


/* ===========================================================================
 * Construct one Huffman tree and assigns the code bit strings and lengths.
 * Update the total bit length for the current block.
 * IN assertion: the field freq is set for all tree elements.
 * OUT assertions: the fields len and code are set to the optimal bit length
 *     and corresponding code. The length opt_len is updated; static_len is
 *     also updated if stree is not null. The field max_code is set.
 */
function build_tree(s, desc)
//    deflate_state *s;
//    tree_desc *desc; /* the tree descriptor */
{
  var tree     = desc.dyn_tree;
  var stree    = desc.stat_desc.static_tree;
  var has_stree = desc.stat_desc.has_stree;
  var elems    = desc.stat_desc.elems;
  var n, m;          /* iterate over heap elements */
  var max_code = -1; /* largest code with non zero frequency */
  var node;          /* new node being created */

  /* Construct the initial heap, with least frequent element in
   * heap[SMALLEST]. The sons of heap[n] are heap[2*n] and heap[2*n+1].
   * heap[0] is not used.
   */
  s.heap_len = 0;
  s.heap_max = HEAP_SIZE;

  for (n = 0; n < elems; n++) {
    if (tree[n * 2]/*.Freq*/ !== 0) {
      s.heap[++s.heap_len] = max_code = n;
      s.depth[n] = 0;

    } else {
      tree[n * 2 + 1]/*.Len*/ = 0;
    }
  }

  /* The pkzip format requires that at least one distance code exists,
   * and that at least one bit should be sent even if there is only one
   * possible code. So to avoid special checks later on we force at least
   * two codes of non zero frequency.
   */
  while (s.heap_len < 2) {
    node = s.heap[++s.heap_len] = (max_code < 2 ? ++max_code : 0);
    tree[node * 2]/*.Freq*/ = 1;
    s.depth[node] = 0;
    s.opt_len--;

    if (has_stree) {
      s.static_len -= stree[node * 2 + 1]/*.Len*/;
    }
    /* node is 0 or 1 so it does not have extra bits */
  }
  desc.max_code = max_code;

  /* The elements heap[heap_len/2+1 .. heap_len] are leaves of the tree,
   * establish sub-heaps of increasing lengths:
   */
  for (n = (s.heap_len >> 1/*int /2*/); n >= 1; n--) { pqdownheap(s, tree, n); }

  /* Construct the Huffman tree by repeatedly combining the least two
   * frequent nodes.
   */
  node = elems;              /* next internal node of the tree */
  do {
    //pqremove(s, tree, n);  /* n = node of least frequency */
    /*** pqremove ***/
    n = s.heap[1/*SMALLEST*/];
    s.heap[1/*SMALLEST*/] = s.heap[s.heap_len--];
    pqdownheap(s, tree, 1/*SMALLEST*/);
    /***/

    m = s.heap[1/*SMALLEST*/]; /* m = node of next least frequency */

    s.heap[--s.heap_max] = n; /* keep the nodes sorted by frequency */
    s.heap[--s.heap_max] = m;

    /* Create a new node father of n and m */
    tree[node * 2]/*.Freq*/ = tree[n * 2]/*.Freq*/ + tree[m * 2]/*.Freq*/;
    s.depth[node] = (s.depth[n] >= s.depth[m] ? s.depth[n] : s.depth[m]) + 1;
    tree[n * 2 + 1]/*.Dad*/ = tree[m * 2 + 1]/*.Dad*/ = node;

    /* and insert the new node in the heap */
    s.heap[1/*SMALLEST*/] = node++;
    pqdownheap(s, tree, 1/*SMALLEST*/);

  } while (s.heap_len >= 2);

  s.heap[--s.heap_max] = s.heap[1/*SMALLEST*/];

  /* At this point, the fields freq and dad are set. We can now
   * generate the bit lengths.
   */
  gen_bitlen(s, desc);

  /* The field len is now set, we can generate the bit codes */
  gen_codes(tree, max_code, s.bl_count);
}


/* ===========================================================================
 * Scan a literal or distance tree to determine the frequencies of the codes
 * in the bit length tree.
 */
function scan_tree(s, tree, max_code)
//    deflate_state *s;
//    ct_data *tree;   /* the tree to be scanned */
//    int max_code;    /* and its largest code of non zero frequency */
{
  var n;                     /* iterates over all tree elements */
  var prevlen = -1;          /* last emitted length */
  var curlen;                /* length of current code */

  var nextlen = tree[0 * 2 + 1]/*.Len*/; /* length of next code */

  var count = 0;             /* repeat count of the current code */
  var max_count = 7;         /* max repeat count */
  var min_count = 4;         /* min repeat count */

  if (nextlen === 0) {
    max_count = 138;
    min_count = 3;
  }
  tree[(max_code + 1) * 2 + 1]/*.Len*/ = 0xffff; /* guard */

  for (n = 0; n <= max_code; n++) {
    curlen = nextlen;
    nextlen = tree[(n + 1) * 2 + 1]/*.Len*/;

    if (++count < max_count && curlen === nextlen) {
      continue;

    } else if (count < min_count) {
      s.bl_tree[curlen * 2]/*.Freq*/ += count;

    } else if (curlen !== 0) {

      if (curlen !== prevlen) { s.bl_tree[curlen * 2]/*.Freq*/++; }
      s.bl_tree[REP_3_6 * 2]/*.Freq*/++;

    } else if (count <= 10) {
      s.bl_tree[REPZ_3_10 * 2]/*.Freq*/++;

    } else {
      s.bl_tree[REPZ_11_138 * 2]/*.Freq*/++;
    }

    count = 0;
    prevlen = curlen;

    if (nextlen === 0) {
      max_count = 138;
      min_count = 3;

    } else if (curlen === nextlen) {
      max_count = 6;
      min_count = 3;

    } else {
      max_count = 7;
      min_count = 4;
    }
  }
}


/* ===========================================================================
 * Send a literal or distance tree in compressed form, using the codes in
 * bl_tree.
 */
function send_tree(s, tree, max_code)
//    deflate_state *s;
//    ct_data *tree; /* the tree to be scanned */
//    int max_code;       /* and its largest code of non zero frequency */
{
  var n;                     /* iterates over all tree elements */
  var prevlen = -1;          /* last emitted length */
  var curlen;                /* length of current code */

  var nextlen = tree[0 * 2 + 1]/*.Len*/; /* length of next code */

  var count = 0;             /* repeat count of the current code */
  var max_count = 7;         /* max repeat count */
  var min_count = 4;         /* min repeat count */

  /* tree[max_code+1].Len = -1; */  /* guard already set */
  if (nextlen === 0) {
    max_count = 138;
    min_count = 3;
  }

  for (n = 0; n <= max_code; n++) {
    curlen = nextlen;
    nextlen = tree[(n + 1) * 2 + 1]/*.Len*/;

    if (++count < max_count && curlen === nextlen) {
      continue;

    } else if (count < min_count) {
      do { send_code(s, curlen, s.bl_tree); } while (--count !== 0);

    } else if (curlen !== 0) {
      if (curlen !== prevlen) {
        send_code(s, curlen, s.bl_tree);
        count--;
      }
      //Assert(count >= 3 && count <= 6, " 3_6?");
      send_code(s, REP_3_6, s.bl_tree);
      send_bits(s, count - 3, 2);

    } else if (count <= 10) {
      send_code(s, REPZ_3_10, s.bl_tree);
      send_bits(s, count - 3, 3);

    } else {
      send_code(s, REPZ_11_138, s.bl_tree);
      send_bits(s, count - 11, 7);
    }

    count = 0;
    prevlen = curlen;
    if (nextlen === 0) {
      max_count = 138;
      min_count = 3;

    } else if (curlen === nextlen) {
      max_count = 6;
      min_count = 3;

    } else {
      max_count = 7;
      min_count = 4;
    }
  }
}


/* ===========================================================================
 * Construct the Huffman tree for the bit lengths and return the index in
 * bl_order of the last bit length code to send.
 */
function build_bl_tree(s) {
  var max_blindex;  /* index of last bit length code of non zero freq */

  /* Determine the bit length frequencies for literal and distance trees */
  scan_tree(s, s.dyn_ltree, s.l_desc.max_code);
  scan_tree(s, s.dyn_dtree, s.d_desc.max_code);

  /* Build the bit length tree: */
  build_tree(s, s.bl_desc);
  /* opt_len now includes the length of the tree representations, except
   * the lengths of the bit lengths codes and the 5+5+4 bits for the counts.
   */

  /* Determine the number of bit length codes to send. The pkzip format
   * requires that at least 4 bit length codes be sent. (appnote.txt says
   * 3 but the actual value used is 4.)
   */
  for (max_blindex = BL_CODES - 1; max_blindex >= 3; max_blindex--) {
    if (s.bl_tree[bl_order[max_blindex] * 2 + 1]/*.Len*/ !== 0) {
      break;
    }
  }
  /* Update opt_len to include the bit length tree and counts */
  s.opt_len += 3 * (max_blindex + 1) + 5 + 5 + 4;
  //Tracev((stderr, "\ndyn trees: dyn %ld, stat %ld",
  //        s->opt_len, s->static_len));

  return max_blindex;
}


/* ===========================================================================
 * Send the header for a block using dynamic Huffman trees: the counts, the
 * lengths of the bit length codes, the literal tree and the distance tree.
 * IN assertion: lcodes >= 257, dcodes >= 1, blcodes >= 4.
 */
function send_all_trees(s, lcodes, dcodes, blcodes)
//    deflate_state *s;
//    int lcodes, dcodes, blcodes; /* number of codes for each tree */
{
  var rank;                    /* index in bl_order */

  //Assert (lcodes >= 257 && dcodes >= 1 && blcodes >= 4, "not enough codes");
  //Assert (lcodes <= L_CODES && dcodes <= D_CODES && blcodes <= BL_CODES,
  //        "too many codes");
  //Tracev((stderr, "\nbl counts: "));
  send_bits(s, lcodes - 257, 5); /* not +255 as stated in appnote.txt */
  send_bits(s, dcodes - 1,   5);
  send_bits(s, blcodes - 4,  4); /* not -3 as stated in appnote.txt */
  for (rank = 0; rank < blcodes; rank++) {
    //Tracev((stderr, "\nbl code %2d ", bl_order[rank]));
    send_bits(s, s.bl_tree[bl_order[rank] * 2 + 1]/*.Len*/, 3);
  }
  //Tracev((stderr, "\nbl tree: sent %ld", s->bits_sent));

  send_tree(s, s.dyn_ltree, lcodes - 1); /* literal tree */
  //Tracev((stderr, "\nlit tree: sent %ld", s->bits_sent));

  send_tree(s, s.dyn_dtree, dcodes - 1); /* distance tree */
  //Tracev((stderr, "\ndist tree: sent %ld", s->bits_sent));
}


/* ===========================================================================
 * Check if the data type is TEXT or BINARY, using the following algorithm:
 * - TEXT if the two conditions below are satisfied:
 *    a) There are no non-portable control characters belonging to the
 *       "black list" (0..6, 14..25, 28..31).
 *    b) There is at least one printable character belonging to the
 *       "white list" (9 {TAB}, 10 {LF}, 13 {CR}, 32..255).
 * - BINARY otherwise.
 * - The following partially-portable control characters form a
 *   "gray list" that is ignored in this detection algorithm:
 *   (7 {BEL}, 8 {BS}, 11 {VT}, 12 {FF}, 26 {SUB}, 27 {ESC}).
 * IN assertion: the fields Freq of dyn_ltree are set.
 */
function detect_data_type(s) {
  /* black_mask is the bit mask of black-listed bytes
   * set bits 0..6, 14..25, and 28..31
   * 0xf3ffc07f = binary 11110011111111111100000001111111
   */
  var black_mask = 0xf3ffc07f;
  var n;

  /* Check for non-textual ("black-listed") bytes. */
  for (n = 0; n <= 31; n++, black_mask >>>= 1) {
    if ((black_mask & 1) && (s.dyn_ltree[n * 2]/*.Freq*/ !== 0)) {
      return Z_BINARY;
    }
  }

  /* Check for textual ("white-listed") bytes. */
  if (s.dyn_ltree[9 * 2]/*.Freq*/ !== 0 || s.dyn_ltree[10 * 2]/*.Freq*/ !== 0 ||
      s.dyn_ltree[13 * 2]/*.Freq*/ !== 0) {
    return Z_TEXT;
  }
  for (n = 32; n < LITERALS; n++) {
    if (s.dyn_ltree[n * 2]/*.Freq*/ !== 0) {
      return Z_TEXT;
    }
  }

  /* There are no "black-listed" or "white-listed" bytes:
   * this stream either is empty or has tolerated ("gray-listed") bytes only.
   */
  return Z_BINARY;
}


var static_init_done = false;

/* ===========================================================================
 * Initialize the tree data structures for a new zlib stream.
 */
function _tr_init(s)
{

  if (!static_init_done) {
    tr_static_init();
    static_init_done = true;
  }

  s.l_desc  = new TreeDesc(s.dyn_ltree, static_l_desc);
  s.d_desc  = new TreeDesc(s.dyn_dtree, static_d_desc);
  s.bl_desc = new TreeDesc(s.bl_tree, static_bl_desc);

  s.bi_buf = 0;
  s.bi_valid = 0;

  /* Initialize the first block of the first file: */
  init_block(s);
}


/* ===========================================================================
 * Send a stored block
 */
function _tr_stored_block(s, buf, stored_len, last)
//DeflateState *s;
//charf *buf;       /* input block */
//ulg stored_len;   /* length of input block */
//int last;         /* one if this is the last block for a file */
{
  send_bits(s, (STORED_BLOCK << 1) + (last ? 1 : 0), 3);    /* send block type */
  copy_block(s, buf, stored_len, true); /* with header */
}


/* ===========================================================================
 * Send one empty static block to give enough lookahead for inflate.
 * This takes 10 bits, of which 7 may remain in the bit buffer.
 */
function _tr_align(s) {
  send_bits(s, STATIC_TREES << 1, 3);
  send_code(s, END_BLOCK, static_ltree);
  bi_flush(s);
}


/* ===========================================================================
 * Determine the best encoding for the current block: dynamic trees, static
 * trees or store, and output the encoded block to the zip file.
 */
function _tr_flush_block(s, buf, stored_len, last)
//DeflateState *s;
//charf *buf;       /* input block, or NULL if too old */
//ulg stored_len;   /* length of input block */
//int last;         /* one if this is the last block for a file */
{
  var opt_lenb, static_lenb;  /* opt_len and static_len in bytes */
  var max_blindex = 0;        /* index of last bit length code of non zero freq */

  /* Build the Huffman trees unless a stored block is forced */
  if (s.level > 0) {

    /* Check if the file is binary or text */
    if (s.strm.data_type === Z_UNKNOWN) {
      s.strm.data_type = detect_data_type(s);
    }

    /* Construct the literal and distance trees */
    build_tree(s, s.l_desc);
    // Tracev((stderr, "\nlit data: dyn %ld, stat %ld", s->opt_len,
    //        s->static_len));

    build_tree(s, s.d_desc);
    // Tracev((stderr, "\ndist data: dyn %ld, stat %ld", s->opt_len,
    //        s->static_len));
    /* At this point, opt_len and static_len are the total bit lengths of
     * the compressed block data, excluding the tree representations.
     */

    /* Build the bit length tree for the above two trees, and get the index
     * in bl_order of the last bit length code to send.
     */
    max_blindex = build_bl_tree(s);

    /* Determine the best encoding. Compute the block lengths in bytes. */
    opt_lenb = (s.opt_len + 3 + 7) >>> 3;
    static_lenb = (s.static_len + 3 + 7) >>> 3;

    // Tracev((stderr, "\nopt %lu(%lu) stat %lu(%lu) stored %lu lit %u ",
    //        opt_lenb, s->opt_len, static_lenb, s->static_len, stored_len,
    //        s->last_lit));

    if (static_lenb <= opt_lenb) { opt_lenb = static_lenb; }

  } else {
    // Assert(buf != (char*)0, "lost buf");
    opt_lenb = static_lenb = stored_len + 5; /* force a stored block */
  }

  if ((stored_len + 4 <= opt_lenb) && (buf !== -1)) {
    /* 4: two words for the lengths */

    /* The test buf != NULL is only necessary if LIT_BUFSIZE > WSIZE.
     * Otherwise we can't have processed more than WSIZE input bytes since
     * the last block flush, because compression would have been
     * successful. If LIT_BUFSIZE <= WSIZE, it is never too late to
     * transform a block into a stored block.
     */
    _tr_stored_block(s, buf, stored_len, last);

  } else if (s.strategy === Z_FIXED || static_lenb === opt_lenb) {

    send_bits(s, (STATIC_TREES << 1) + (last ? 1 : 0), 3);
    compress_block(s, static_ltree, static_dtree);

  } else {
    send_bits(s, (DYN_TREES << 1) + (last ? 1 : 0), 3);
    send_all_trees(s, s.l_desc.max_code + 1, s.d_desc.max_code + 1, max_blindex + 1);
    compress_block(s, s.dyn_ltree, s.dyn_dtree);
  }
  // Assert (s->compressed_len == s->bits_sent, "bad compressed size");
  /* The above check is made mod 2^32, for files larger than 512 MB
   * and uLong implemented on 32 bits.
   */
  init_block(s);

  if (last) {
    bi_windup(s);
  }
  // Tracev((stderr,"\ncomprlen %lu(%lu) ", s->compressed_len>>3,
  //       s->compressed_len-7*last));
}

/* ===========================================================================
 * Save the match info and tally the frequency counts. Return true if
 * the current block must be flushed.
 */
function _tr_tally(s, dist, lc)
//    deflate_state *s;
//    unsigned dist;  /* distance of matched string */
//    unsigned lc;    /* match length-MIN_MATCH or unmatched char (if dist==0) */
{
  //var out_length, in_length, dcode;

  s.pending_buf[s.d_buf + s.last_lit * 2]     = (dist >>> 8) & 0xff;
  s.pending_buf[s.d_buf + s.last_lit * 2 + 1] = dist & 0xff;

  s.pending_buf[s.l_buf + s.last_lit] = lc & 0xff;
  s.last_lit++;

  if (dist === 0) {
    /* lc is the unmatched char */
    s.dyn_ltree[lc * 2]/*.Freq*/++;
  } else {
    s.matches++;
    /* Here, lc is the match length - MIN_MATCH */
    dist--;             /* dist = match distance - 1 */
    //Assert((ush)dist < (ush)MAX_DIST(s) &&
    //       (ush)lc <= (ush)(MAX_MATCH-MIN_MATCH) &&
    //       (ush)d_code(dist) < (ush)D_CODES,  "_tr_tally: bad match");

    s.dyn_ltree[(_length_code[lc] + LITERALS + 1) * 2]/*.Freq*/++;
    s.dyn_dtree[d_code(dist) * 2]/*.Freq*/++;
  }

// (!) This block is disabled in zlib defaults,
// don't enable it for binary compatibility

//#ifdef TRUNCATE_BLOCK
//  /* Try to guess if it is profitable to stop the current block here */
//  if ((s.last_lit & 0x1fff) === 0 && s.level > 2) {
//    /* Compute an upper bound for the compressed length */
//    out_length = s.last_lit*8;
//    in_length = s.strstart - s.block_start;
//
//    for (dcode = 0; dcode < D_CODES; dcode++) {
//      out_length += s.dyn_dtree[dcode*2]/*.Freq*/ * (5 + extra_dbits[dcode]);
//    }
//    out_length >>>= 3;
//    //Tracev((stderr,"\nlast_lit %u, in %ld, out ~%ld(%ld%%) ",
//    //       s->last_lit, in_length, out_length,
//    //       100L - out_length*100L/in_length));
//    if (s.matches < (s.last_lit>>1)/*int /2*/ && out_length < (in_length>>1)/*int /2*/) {
//      return true;
//    }
//  }
//#endif

  return (s.last_lit === s.lit_bufsize - 1);
  /* We avoid equality with lit_bufsize because of wraparound at 64K
   * on 16 bit machines and because stored blocks are restricted to
   * 64K-1 bytes.
   */
}

exports._tr_init  = _tr_init;
exports._tr_stored_block = _tr_stored_block;
exports._tr_flush_block  = _tr_flush_block;
exports._tr_tally = _tr_tally;
exports._tr_align = _tr_align;

},
function(module,exports,take){
'use strict';

// Note: adler32 takes 12% for level 0 and 2% for level 6.
// It isn't worth it to make additional optimizations as in original.
// Small size is preferable.

// (C) 1995-2013 Jean-loup Gailly and Mark Adler
// (C) 2014-2017 Vitaly Puzrin and Andrey Tupitsin
//
// This software is provided 'as-is', without any express or implied
// warranty. In no event will the authors be held liable for any damages
// arising from the use of this software.
//
// Permission is granted to anyone to use this software for any purpose,
// including commercial applications, and to alter it and redistribute it
// freely, subject to the following restrictions:
//
// 1. The origin of this software must not be misrepresented; you must not
//   claim that you wrote the original software. If you use this software
//   in a product, an acknowledgment in the product documentation would be
//   appreciated but is not required.
// 2. Altered source versions must be plainly marked as such, and must not be
//   misrepresented as being the original software.
// 3. This notice may not be removed or altered from any source distribution.

function adler32(adler, buf, len, pos) {
  var s1 = (adler & 0xffff) |0,
      s2 = ((adler >>> 16) & 0xffff) |0,
      n = 0;

  while (len !== 0) {
    // Set limit ~ twice less than 5552, to keep
    // s2 in 31-bits, because we force signed ints.
    // in other case %= will fail.
    n = len > 2000 ? 2000 : len;
    len -= n;

    do {
      s1 = (s1 + buf[pos++]) |0;
      s2 = (s2 + s1) |0;
    } while (--n);

    s1 %= 65521;
    s2 %= 65521;
  }

  return (s1 | (s2 << 16)) |0;
}


module.exports = adler32;

},
function(module,exports,take){
'use strict';

// Note: we can't get significant speed boost here.
// So write code to minimize size - no pregenerated tables
// and array tools dependencies.

// (C) 1995-2013 Jean-loup Gailly and Mark Adler
// (C) 2014-2017 Vitaly Puzrin and Andrey Tupitsin
//
// This software is provided 'as-is', without any express or implied
// warranty. In no event will the authors be held liable for any damages
// arising from the use of this software.
//
// Permission is granted to anyone to use this software for any purpose,
// including commercial applications, and to alter it and redistribute it
// freely, subject to the following restrictions:
//
// 1. The origin of this software must not be misrepresented; you must not
//   claim that you wrote the original software. If you use this software
//   in a product, an acknowledgment in the product documentation would be
//   appreciated but is not required.
// 2. Altered source versions must be plainly marked as such, and must not be
//   misrepresented as being the original software.
// 3. This notice may not be removed or altered from any source distribution.

// Use ordinary array, since untyped makes no boost here
function makeTable() {
  var c, table = [];

  for (var n = 0; n < 256; n++) {
    c = n;
    for (var k = 0; k < 8; k++) {
      c = ((c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1));
    }
    table[n] = c;
  }

  return table;
}

// Create table on load. Just 255 signed longs. Not a problem.
var crcTable = makeTable();


function crc32(crc, buf, len, pos) {
  var t = crcTable,
      end = pos + len;

  crc ^= -1;

  for (var i = pos; i < end; i++) {
    crc = (crc >>> 8) ^ t[(crc ^ buf[i]) & 0xFF];
  }

  return (crc ^ (-1)); // >>> 0;
}


module.exports = crc32;

},
function(module,exports,take){
'use strict';

// (C) 1995-2013 Jean-loup Gailly and Mark Adler
// (C) 2014-2017 Vitaly Puzrin and Andrey Tupitsin
//
// This software is provided 'as-is', without any express or implied
// warranty. In no event will the authors be held liable for any damages
// arising from the use of this software.
//
// Permission is granted to anyone to use this software for any purpose,
// including commercial applications, and to alter it and redistribute it
// freely, subject to the following restrictions:
//
// 1. The origin of this software must not be misrepresented; you must not
//   claim that you wrote the original software. If you use this software
//   in a product, an acknowledgment in the product documentation would be
//   appreciated but is not required.
// 2. Altered source versions must be plainly marked as such, and must not be
//   misrepresented as being the original software.
// 3. This notice may not be removed or altered from any source distribution.

module.exports = {
  2:      'need dictionary',     /* Z_NEED_DICT       2  */
  1:      'stream end',          /* Z_STREAM_END      1  */
  0:      '',                    /* Z_OK              0  */
  '-1':   'file error',          /* Z_ERRNO         (-1) */
  '-2':   'stream error',        /* Z_STREAM_ERROR  (-2) */
  '-3':   'data error',          /* Z_DATA_ERROR    (-3) */
  '-4':   'insufficient memory', /* Z_MEM_ERROR     (-4) */
  '-5':   'buffer error',        /* Z_BUF_ERROR     (-5) */
  '-6':   'incompatible version' /* Z_VERSION_ERROR (-6) */
};

},
function(module,exports,take){
// String encode/decode helpers
'use strict';


var utils = take(23);


// Quick check if we can use fast array to bin string conversion
//
// - apply(Array) can fail on Android 2.2
// - apply(Uint8Array) can fail on iOS 5.1 Safari
//
var STR_APPLY_OK = true;
var STR_APPLY_UIA_OK = true;

try { String.fromCharCode.apply(null, [ 0 ]); } catch (__) { STR_APPLY_OK = false; }
try { String.fromCharCode.apply(null, new Uint8Array(1)); } catch (__) { STR_APPLY_UIA_OK = false; }


// Table with utf8 lengths (calculated by first byte of sequence)
// Note, that 5 & 6-byte values and some 4-byte values can not be represented in JS,
// because max possible codepoint is 0x10ffff
var _utf8len = new utils.Buf8(256);
for (var q = 0; q < 256; q++) {
  _utf8len[q] = (q >= 252 ? 6 : q >= 248 ? 5 : q >= 240 ? 4 : q >= 224 ? 3 : q >= 192 ? 2 : 1);
}
_utf8len[254] = _utf8len[254] = 1; // Invalid sequence start


// convert string to array (typed, when possible)
exports.string2buf = function (str) {
  var buf, c, c2, m_pos, i, str_len = str.length, buf_len = 0;

  // count binary size
  for (m_pos = 0; m_pos < str_len; m_pos++) {
    c = str.charCodeAt(m_pos);
    if ((c & 0xfc00) === 0xd800 && (m_pos + 1 < str_len)) {
      c2 = str.charCodeAt(m_pos + 1);
      if ((c2 & 0xfc00) === 0xdc00) {
        c = 0x10000 + ((c - 0xd800) << 10) + (c2 - 0xdc00);
        m_pos++;
      }
    }
    buf_len += c < 0x80 ? 1 : c < 0x800 ? 2 : c < 0x10000 ? 3 : 4;
  }

  // allocate buffer
  buf = new utils.Buf8(buf_len);

  // convert
  for (i = 0, m_pos = 0; i < buf_len; m_pos++) {
    c = str.charCodeAt(m_pos);
    if ((c & 0xfc00) === 0xd800 && (m_pos + 1 < str_len)) {
      c2 = str.charCodeAt(m_pos + 1);
      if ((c2 & 0xfc00) === 0xdc00) {
        c = 0x10000 + ((c - 0xd800) << 10) + (c2 - 0xdc00);
        m_pos++;
      }
    }
    if (c < 0x80) {
      /* one byte */
      buf[i++] = c;
    } else if (c < 0x800) {
      /* two bytes */
      buf[i++] = 0xC0 | (c >>> 6);
      buf[i++] = 0x80 | (c & 0x3f);
    } else if (c < 0x10000) {
      /* three bytes */
      buf[i++] = 0xE0 | (c >>> 12);
      buf[i++] = 0x80 | (c >>> 6 & 0x3f);
      buf[i++] = 0x80 | (c & 0x3f);
    } else {
      /* four bytes */
      buf[i++] = 0xf0 | (c >>> 18);
      buf[i++] = 0x80 | (c >>> 12 & 0x3f);
      buf[i++] = 0x80 | (c >>> 6 & 0x3f);
      buf[i++] = 0x80 | (c & 0x3f);
    }
  }

  return buf;
};

// Helper (used in 2 places)
function buf2binstring(buf, len) {
  // On Chrome, the arguments in a function call that are allowed is `65534`.
  // If the length of the buffer is smaller than that, we can use this optimization,
  // otherwise we will take a slower path.
  if (len < 65534) {
    if ((buf.subarray && STR_APPLY_UIA_OK) || (!buf.subarray && STR_APPLY_OK)) {
      return String.fromCharCode.apply(null, utils.shrinkBuf(buf, len));
    }
  }

  var result = '';
  for (var i = 0; i < len; i++) {
    result += String.fromCharCode(buf[i]);
  }
  return result;
}


// Convert byte array to binary string
exports.buf2binstring = function (buf) {
  return buf2binstring(buf, buf.length);
};


// Convert binary string (typed, when possible)
exports.binstring2buf = function (str) {
  var buf = new utils.Buf8(str.length);
  for (var i = 0, len = buf.length; i < len; i++) {
    buf[i] = str.charCodeAt(i);
  }
  return buf;
};


// convert array to string
exports.buf2string = function (buf, max) {
  var i, out, c, c_len;
  var len = max || buf.length;

  // Reserve max possible length (2 words per char)
  // NB: by unknown reasons, Array is significantly faster for
  //     String.fromCharCode.apply than Uint16Array.
  var utf16buf = new Array(len * 2);

  for (out = 0, i = 0; i < len;) {
    c = buf[i++];
    // quick process ascii
    if (c < 0x80) { utf16buf[out++] = c; continue; }

    c_len = _utf8len[c];
    // skip 5 & 6 byte codes
    if (c_len > 4) { utf16buf[out++] = 0xfffd; i += c_len - 1; continue; }

    // apply mask on first byte
    c &= c_len === 2 ? 0x1f : c_len === 3 ? 0x0f : 0x07;
    // join the rest
    while (c_len > 1 && i < len) {
      c = (c << 6) | (buf[i++] & 0x3f);
      c_len--;
    }

    // terminated by end of string?
    if (c_len > 1) { utf16buf[out++] = 0xfffd; continue; }

    if (c < 0x10000) {
      utf16buf[out++] = c;
    } else {
      c -= 0x10000;
      utf16buf[out++] = 0xd800 | ((c >> 10) & 0x3ff);
      utf16buf[out++] = 0xdc00 | (c & 0x3ff);
    }
  }

  return buf2binstring(utf16buf, out);
};


// Calculate max possible position in utf8 buffer,
// that will not break sequence. If that's not possible
// - (very small limits) return max size as is.
//
// buf[] - utf8 bytes array
// max   - length limit (mandatory);
exports.utf8border = function (buf, max) {
  var pos;

  max = max || buf.length;
  if (max > buf.length) { max = buf.length; }

  // go back from last position, until start of sequence found
  pos = max - 1;
  while (pos >= 0 && (buf[pos] & 0xC0) === 0x80) { pos--; }

  // Very small and broken sequence,
  // return max, because we should return something anyway.
  if (pos < 0) { return max; }

  // If we came to start of buffer - that means buffer is too small,
  // return max too.
  if (pos === 0) { return max; }

  return (pos + _utf8len[buf[pos]] > max) ? pos : max;
};

},
function(module,exports,take){
'use strict';

// (C) 1995-2013 Jean-loup Gailly and Mark Adler
// (C) 2014-2017 Vitaly Puzrin and Andrey Tupitsin
//
// This software is provided 'as-is', without any express or implied
// warranty. In no event will the authors be held liable for any damages
// arising from the use of this software.
//
// Permission is granted to anyone to use this software for any purpose,
// including commercial applications, and to alter it and redistribute it
// freely, subject to the following restrictions:
//
// 1. The origin of this software must not be misrepresented; you must not
//   claim that you wrote the original software. If you use this software
//   in a product, an acknowledgment in the product documentation would be
//   appreciated but is not required.
// 2. Altered source versions must be plainly marked as such, and must not be
//   misrepresented as being the original software.
// 3. This notice may not be removed or altered from any source distribution.

function ZStream() {
  /* next input byte */
  this.input = null; // JS specific, because we have no pointers
  this.next_in = 0;
  /* number of bytes available at input */
  this.avail_in = 0;
  /* total number of input bytes read so far */
  this.total_in = 0;
  /* next output byte should be put there */
  this.output = null; // JS specific, because we have no pointers
  this.next_out = 0;
  /* remaining free space at output */
  this.avail_out = 0;
  /* total number of bytes output so far */
  this.total_out = 0;
  /* last error message, NULL if no error */
  this.msg = ''/*Z_NULL*/;
  /* not visible by applications */
  this.state = null;
  /* best guess about the data type: binary or text */
  this.data_type = 2/*Z_UNKNOWN*/;
  /* adler32 value of the uncompressed data */
  this.adler = 0;
}

module.exports = ZStream;

},
function(module,exports,take){
'use strict';


var zlib_inflate = take(33);
var utils        = take(23);
var strings      = take(30);
var c            = take(36);
var msg          = take(29);
var ZStream      = take(31);
var GZheader     = take(37);

var toString = Object.prototype.toString;

/**
 * class Inflate
 *
 * Generic JS-style wrapper for zlib calls. If you don't need
 * streaming behaviour - use more simple functions: [[inflate]]
 * and [[inflateRaw]].
 **/

/* internal
 * inflate.chunks -> Array
 *
 * Chunks of output data, if [[Inflate#onData]] not overridden.
 **/

/**
 * Inflate.result -> Uint8Array|Array|String
 *
 * Uncompressed result, generated by default [[Inflate#onData]]
 * and [[Inflate#onEnd]] handlers. Filled after you push last chunk
 * (call [[Inflate#push]] with `Z_FINISH` / `true` param) or if you
 * push a chunk with explicit flush (call [[Inflate#push]] with
 * `Z_SYNC_FLUSH` param).
 **/

/**
 * Inflate.err -> Number
 *
 * Error code after inflate finished. 0 (Z_OK) on success.
 * Should be checked if broken data possible.
 **/

/**
 * Inflate.msg -> String
 *
 * Error message, if [[Inflate.err]] != 0
 **/


/**
 * new Inflate(options)
 * - options (Object): zlib inflate options.
 *
 * Creates new inflator instance with specified params. Throws exception
 * on bad params. Supported options:
 *
 * - `windowBits`
 * - `dictionary`
 *
 * [http://zlib.net/manual.html#Advanced](http://zlib.net/manual.html#Advanced)
 * for more information on these.
 *
 * Additional options, for internal needs:
 *
 * - `chunkSize` - size of generated data chunks (16K by default)
 * - `raw` (Boolean) - do raw inflate
 * - `to` (String) - if equal to 'string', then result will be converted
 *   from utf8 to utf16 (javascript) string. When string output requested,
 *   chunk length can differ from `chunkSize`, depending on content.
 *
 * By default, when no options set, autodetect deflate/gzip data format via
 * wrapper header.
 *
 * ##### Example:
 *
 * ```javascript
 * var pako = take(22)
 *   , chunk1 = Uint8Array([1,2,3,4,5,6,7,8,9])
 *   , chunk2 = Uint8Array([10,11,12,13,14,15,16,17,18,19]);
 *
 * var inflate = new pako.Inflate({ level: 3});
 *
 * inflate.push(chunk1, false);
 * inflate.push(chunk2, true);  // true -> last chunk
 *
 * if (inflate.err) { throw new Error(inflate.err); }
 *
 * console.log(inflate.result);
 * ```
 **/
function Inflate(options) {
  if (!(this instanceof Inflate)) return new Inflate(options);

  this.options = utils.assign({
    chunkSize: 16384,
    windowBits: 0,
    to: ''
  }, options || {});

  var opt = this.options;

  // Force window size for `raw` data, if not set directly,
  // because we have no header for autodetect.
  if (opt.raw && (opt.windowBits >= 0) && (opt.windowBits < 16)) {
    opt.windowBits = -opt.windowBits;
    if (opt.windowBits === 0) { opt.windowBits = -15; }
  }

  // If `windowBits` not defined (and mode not raw) - set autodetect flag for gzip/deflate
  if ((opt.windowBits >= 0) && (opt.windowBits < 16) &&
      !(options && options.windowBits)) {
    opt.windowBits += 32;
  }

  // Gzip header has no info about windows size, we can do autodetect only
  // for deflate. So, if window size not set, force it to max when gzip possible
  if ((opt.windowBits > 15) && (opt.windowBits < 48)) {
    // bit 3 (16) -> gzipped data
    // bit 4 (32) -> autodetect gzip/deflate
    if ((opt.windowBits & 15) === 0) {
      opt.windowBits |= 15;
    }
  }

  this.err    = 0;      // error code, if happens (0 = Z_OK)
  this.msg    = '';     // error message
  this.ended  = false;  // used to avoid multiple onEnd() calls
  this.chunks = [];     // chunks of compressed data

  this.strm   = new ZStream();
  this.strm.avail_out = 0;

  var status  = zlib_inflate.inflateInit2(
    this.strm,
    opt.windowBits
  );

  if (status !== c.Z_OK) {
    throw new Error(msg[status]);
  }

  this.header = new GZheader();

  zlib_inflate.inflateGetHeader(this.strm, this.header);

  // Setup dictionary
  if (opt.dictionary) {
    // Convert data if needed
    if (typeof opt.dictionary === 'string') {
      opt.dictionary = strings.string2buf(opt.dictionary);
    } else if (toString.call(opt.dictionary) === '[object ArrayBuffer]') {
      opt.dictionary = new Uint8Array(opt.dictionary);
    }
    if (opt.raw) { //In raw mode we need to set the dictionary early
      status = zlib_inflate.inflateSetDictionary(this.strm, opt.dictionary);
      if (status !== c.Z_OK) {
        throw new Error(msg[status]);
      }
    }
  }
}

/**
 * Inflate#push(data[, mode]) -> Boolean
 * - data (Uint8Array|Array|ArrayBuffer|String): input data
 * - mode (Number|Boolean): 0..6 for corresponding Z_NO_FLUSH..Z_TREE modes.
 *   See constants. Skipped or `false` means Z_NO_FLUSH, `true` means Z_FINISH.
 *
 * Sends input data to inflate pipe, generating [[Inflate#onData]] calls with
 * new output chunks. Returns `true` on success. The last data block must have
 * mode Z_FINISH (or `true`). That will flush internal pending buffers and call
 * [[Inflate#onEnd]]. For interim explicit flushes (without ending the stream) you
 * can use mode Z_SYNC_FLUSH, keeping the decompression context.
 *
 * On fail call [[Inflate#onEnd]] with error code and return false.
 *
 * We strongly recommend to use `Uint8Array` on input for best speed (output
 * format is detected automatically). Also, don't skip last param and always
 * use the same type in your code (boolean or number). That will improve JS speed.
 *
 * For regular `Array`-s make sure all elements are [0..255].
 *
 * ##### Example
 *
 * ```javascript
 * push(chunk, false); // push one of data chunks
 * ...
 * push(chunk, true);  // push last chunk
 * ```
 **/
Inflate.prototype.push = function (data, mode) {
  var strm = this.strm;
  var chunkSize = this.options.chunkSize;
  var dictionary = this.options.dictionary;
  var status, _mode;
  var next_out_utf8, tail, utf8str;

  // Flag to properly process Z_BUF_ERROR on testing inflate call
  // when we check that all output data was flushed.
  var allowBufError = false;

  if (this.ended) { return false; }
  _mode = (mode === ~~mode) ? mode : ((mode === true) ? c.Z_FINISH : c.Z_NO_FLUSH);

  // Convert data if needed
  if (typeof data === 'string') {
    // Only binary strings can be decompressed on practice
    strm.input = strings.binstring2buf(data);
  } else if (toString.call(data) === '[object ArrayBuffer]') {
    strm.input = new Uint8Array(data);
  } else {
    strm.input = data;
  }

  strm.next_in = 0;
  strm.avail_in = strm.input.length;

  do {
    if (strm.avail_out === 0) {
      strm.output = new utils.Buf8(chunkSize);
      strm.next_out = 0;
      strm.avail_out = chunkSize;
    }

    status = zlib_inflate.inflate(strm, c.Z_NO_FLUSH);    /* no bad return value */

    if (status === c.Z_NEED_DICT && dictionary) {
      status = zlib_inflate.inflateSetDictionary(this.strm, dictionary);
    }

    if (status === c.Z_BUF_ERROR && allowBufError === true) {
      status = c.Z_OK;
      allowBufError = false;
    }

    if (status !== c.Z_STREAM_END && status !== c.Z_OK) {
      this.onEnd(status);
      this.ended = true;
      return false;
    }

    if (strm.next_out) {
      if (strm.avail_out === 0 || status === c.Z_STREAM_END || (strm.avail_in === 0 && (_mode === c.Z_FINISH || _mode === c.Z_SYNC_FLUSH))) {

        if (this.options.to === 'string') {

          next_out_utf8 = strings.utf8border(strm.output, strm.next_out);

          tail = strm.next_out - next_out_utf8;
          utf8str = strings.buf2string(strm.output, next_out_utf8);

          // move tail
          strm.next_out = tail;
          strm.avail_out = chunkSize - tail;
          if (tail) { utils.arraySet(strm.output, strm.output, next_out_utf8, tail, 0); }

          this.onData(utf8str);

        } else {
          this.onData(utils.shrinkBuf(strm.output, strm.next_out));
        }
      }
    }

    // When no more input data, we should check that internal inflate buffers
    // are flushed. The only way to do it when avail_out = 0 - run one more
    // inflate pass. But if output data not exists, inflate return Z_BUF_ERROR.
    // Here we set flag to process this error properly.
    //
    // NOTE. Deflate does not return error in this case and does not needs such
    // logic.
    if (strm.avail_in === 0 && strm.avail_out === 0) {
      allowBufError = true;
    }

  } while ((strm.avail_in > 0 || strm.avail_out === 0) && status !== c.Z_STREAM_END);

  if (status === c.Z_STREAM_END) {
    _mode = c.Z_FINISH;
  }

  // Finalize on the last chunk.
  if (_mode === c.Z_FINISH) {
    status = zlib_inflate.inflateEnd(this.strm);
    this.onEnd(status);
    this.ended = true;
    return status === c.Z_OK;
  }

  // callback interim results if Z_SYNC_FLUSH.
  if (_mode === c.Z_SYNC_FLUSH) {
    this.onEnd(c.Z_OK);
    strm.avail_out = 0;
    return true;
  }

  return true;
};


/**
 * Inflate#onData(chunk) -> Void
 * - chunk (Uint8Array|Array|String): output data. Type of array depends
 *   on js engine support. When string output requested, each chunk
 *   will be string.
 *
 * By default, stores data blocks in `chunks[]` property and glue
 * those in `onEnd`. Override this handler, if you need another behaviour.
 **/
Inflate.prototype.onData = function (chunk) {
  this.chunks.push(chunk);
};


/**
 * Inflate#onEnd(status) -> Void
 * - status (Number): inflate status. 0 (Z_OK) on success,
 *   other if not.
 *
 * Called either after you tell inflate that the input stream is
 * complete (Z_FINISH) or should be flushed (Z_SYNC_FLUSH)
 * or if an error happened. By default - join collected chunks,
 * free memory and fill `results` / `err` properties.
 **/
Inflate.prototype.onEnd = function (status) {
  // On success - join
  if (status === c.Z_OK) {
    if (this.options.to === 'string') {
      // Glue & convert here, until we teach pako to send
      // utf8 aligned strings to onData
      this.result = this.chunks.join('');
    } else {
      this.result = utils.flattenChunks(this.chunks);
    }
  }
  this.chunks = [];
  this.err = status;
  this.msg = this.strm.msg;
};


/**
 * inflate(data[, options]) -> Uint8Array|Array|String
 * - data (Uint8Array|Array|String): input data to decompress.
 * - options (Object): zlib inflate options.
 *
 * Decompress `data` with inflate/ungzip and `options`. Autodetect
 * format via wrapper header by default. That's why we don't provide
 * separate `ungzip` method.
 *
 * Supported options are:
 *
 * - windowBits
 *
 * [http://zlib.net/manual.html#Advanced](http://zlib.net/manual.html#Advanced)
 * for more information.
 *
 * Sugar (options):
 *
 * - `raw` (Boolean) - say that we work with raw stream, if you don't wish to specify
 *   negative windowBits implicitly.
 * - `to` (String) - if equal to 'string', then result will be converted
 *   from utf8 to utf16 (javascript) string. When string output requested,
 *   chunk length can differ from `chunkSize`, depending on content.
 *
 *
 * ##### Example:
 *
 * ```javascript
 * var pako = take(22)
 *   , input = pako.deflate([1,2,3,4,5,6,7,8,9])
 *   , output;
 *
 * try {
 *   output = pako.inflate(input);
 * } catch (err)
 *   console.log(err);
 * }
 * ```
 **/
function inflate(input, options) {
  var inflator = new Inflate(options);

  inflator.push(input, true);

  // That will never happens, if you don't cheat with options :)
  if (inflator.err) { throw inflator.msg || msg[inflator.err]; }

  return inflator.result;
}


/**
 * inflateRaw(data[, options]) -> Uint8Array|Array|String
 * - data (Uint8Array|Array|String): input data to decompress.
 * - options (Object): zlib inflate options.
 *
 * The same as [[inflate]], but creates raw data, without wrapper
 * (header and adler32 crc).
 **/
function inflateRaw(input, options) {
  options = options || {};
  options.raw = true;
  return inflate(input, options);
}


/**
 * ungzip(data[, options]) -> Uint8Array|Array|String
 * - data (Uint8Array|Array|String): input data to decompress.
 * - options (Object): zlib inflate options.
 *
 * Just shortcut to [[inflate]], because it autodetects format
 * by header.content. Done for convenience.
 **/


exports.Inflate = Inflate;
exports.inflate = inflate;
exports.inflateRaw = inflateRaw;
exports.ungzip  = inflate;

},
function(module,exports,take){
'use strict';

// (C) 1995-2013 Jean-loup Gailly and Mark Adler
// (C) 2014-2017 Vitaly Puzrin and Andrey Tupitsin
//
// This software is provided 'as-is', without any express or implied
// warranty. In no event will the authors be held liable for any damages
// arising from the use of this software.
//
// Permission is granted to anyone to use this software for any purpose,
// including commercial applications, and to alter it and redistribute it
// freely, subject to the following restrictions:
//
// 1. The origin of this software must not be misrepresented; you must not
//   claim that you wrote the original software. If you use this software
//   in a product, an acknowledgment in the product documentation would be
//   appreciated but is not required.
// 2. Altered source versions must be plainly marked as such, and must not be
//   misrepresented as being the original software.
// 3. This notice may not be removed or altered from any source distribution.

var utils         = take(23);
var adler32       = take(27);
var crc32         = take(28);
var inflate_fast  = take(34);
var inflate_table = take(35);

var CODES = 0;
var LENS = 1;
var DISTS = 2;

/* Public constants ==========================================================*/
/* ===========================================================================*/


/* Allowed flush values; see deflate() and inflate() below for details */
//var Z_NO_FLUSH      = 0;
//var Z_PARTIAL_FLUSH = 1;
//var Z_SYNC_FLUSH    = 2;
//var Z_FULL_FLUSH    = 3;
var Z_FINISH        = 4;
var Z_BLOCK         = 5;
var Z_TREES         = 6;


/* Return codes for the compression/decompression functions. Negative values
 * are errors, positive values are used for special but normal events.
 */
var Z_OK            = 0;
var Z_STREAM_END    = 1;
var Z_NEED_DICT     = 2;
//var Z_ERRNO         = -1;
var Z_STREAM_ERROR  = -2;
var Z_DATA_ERROR    = -3;
var Z_MEM_ERROR     = -4;
var Z_BUF_ERROR     = -5;
//var Z_VERSION_ERROR = -6;

/* The deflate compression method */
var Z_DEFLATED  = 8;


/* STATES ====================================================================*/
/* ===========================================================================*/


var    HEAD = 1;       /* i: waiting for magic header */
var    FLAGS = 2;      /* i: waiting for method and flags (gzip) */
var    TIME = 3;       /* i: waiting for modification time (gzip) */
var    OS = 4;         /* i: waiting for extra flags and operating system (gzip) */
var    EXLEN = 5;      /* i: waiting for extra length (gzip) */
var    EXTRA = 6;      /* i: waiting for extra bytes (gzip) */
var    NAME = 7;       /* i: waiting for end of file name (gzip) */
var    COMMENT = 8;    /* i: waiting for end of comment (gzip) */
var    HCRC = 9;       /* i: waiting for header crc (gzip) */
var    DICTID = 10;    /* i: waiting for dictionary check value */
var    DICT = 11;      /* waiting for inflateSetDictionary() call */
var        TYPE = 12;      /* i: waiting for type bits, including last-flag bit */
var        TYPEDO = 13;    /* i: same, but skip check to exit inflate on new block */
var        STORED = 14;    /* i: waiting for stored size (length and complement) */
var        COPY_ = 15;     /* i/o: same as COPY below, but only first time in */
var        COPY = 16;      /* i/o: waiting for input or output to copy stored block */
var        TABLE = 17;     /* i: waiting for dynamic block table lengths */
var        LENLENS = 18;   /* i: waiting for code length code lengths */
var        CODELENS = 19;  /* i: waiting for length/lit and distance code lengths */
var            LEN_ = 20;      /* i: same as LEN below, but only first time in */
var            LEN = 21;       /* i: waiting for length/lit/eob code */
var            LENEXT = 22;    /* i: waiting for length extra bits */
var            DIST = 23;      /* i: waiting for distance code */
var            DISTEXT = 24;   /* i: waiting for distance extra bits */
var            MATCH = 25;     /* o: waiting for output space to copy string */
var            LIT = 26;       /* o: waiting for output space to write literal */
var    CHECK = 27;     /* i: waiting for 32-bit check value */
var    LENGTH = 28;    /* i: waiting for 32-bit length (gzip) */
var    DONE = 29;      /* finished check, done -- remain here until reset */
var    BAD = 30;       /* got a data error -- remain here until reset */
var    MEM = 31;       /* got an inflate() memory error -- remain here until reset */
var    SYNC = 32;      /* looking for synchronization bytes to restart inflate() */

/* ===========================================================================*/



var ENOUGH_LENS = 852;
var ENOUGH_DISTS = 592;
//var ENOUGH =  (ENOUGH_LENS+ENOUGH_DISTS);

var MAX_WBITS = 15;
/* 32K LZ77 window */
var DEF_WBITS = MAX_WBITS;


function zswap32(q) {
  return  (((q >>> 24) & 0xff) +
          ((q >>> 8) & 0xff00) +
          ((q & 0xff00) << 8) +
          ((q & 0xff) << 24));
}


function InflateState() {
  this.mode = 0;             /* current inflate mode */
  this.last = false;          /* true if processing last block */
  this.wrap = 0;              /* bit 0 true for zlib, bit 1 true for gzip */
  this.havedict = false;      /* true if dictionary provided */
  this.flags = 0;             /* gzip header method and flags (0 if zlib) */
  this.dmax = 0;              /* zlib header max distance (INFLATE_STRICT) */
  this.check = 0;             /* protected copy of check value */
  this.total = 0;             /* protected copy of output count */
  // TODO: may be {}
  this.head = null;           /* where to save gzip header information */

  /* sliding window */
  this.wbits = 0;             /* log base 2 of requested window size */
  this.wsize = 0;             /* window size or zero if not using window */
  this.whave = 0;             /* valid bytes in the window */
  this.wnext = 0;             /* window write index */
  this.window = null;         /* allocated sliding window, if needed */

  /* bit accumulator */
  this.hold = 0;              /* input bit accumulator */
  this.bits = 0;              /* number of bits in "in" */

  /* for string and stored block copying */
  this.length = 0;            /* literal or length of data to copy */
  this.offset = 0;            /* distance back to copy string from */

  /* for table and code decoding */
  this.extra = 0;             /* extra bits needed */

  /* fixed and dynamic code tables */
  this.lencode = null;          /* starting table for length/literal codes */
  this.distcode = null;         /* starting table for distance codes */
  this.lenbits = 0;           /* index bits for lencode */
  this.distbits = 0;          /* index bits for distcode */

  /* dynamic table building */
  this.ncode = 0;             /* number of code length code lengths */
  this.nlen = 0;              /* number of length code lengths */
  this.ndist = 0;             /* number of distance code lengths */
  this.have = 0;              /* number of code lengths in lens[] */
  this.next = null;              /* next available space in codes[] */

  this.lens = new utils.Buf16(320); /* temporary storage for code lengths */
  this.work = new utils.Buf16(288); /* work area for code table building */

  /*
   because we don't have pointers in js, we use lencode and distcode directly
   as buffers so we don't need codes
  */
  //this.codes = new utils.Buf32(ENOUGH);       /* space for code tables */
  this.lendyn = null;              /* dynamic table for length/literal codes (JS specific) */
  this.distdyn = null;             /* dynamic table for distance codes (JS specific) */
  this.sane = 0;                   /* if false, allow invalid distance too far */
  this.back = 0;                   /* bits back of last unprocessed length/lit */
  this.was = 0;                    /* initial length of match */
}

function inflateResetKeep(strm) {
  var state;

  if (!strm || !strm.state) { return Z_STREAM_ERROR; }
  state = strm.state;
  strm.total_in = strm.total_out = state.total = 0;
  strm.msg = ''; /*Z_NULL*/
  if (state.wrap) {       /* to support ill-conceived Java test suite */
    strm.adler = state.wrap & 1;
  }
  state.mode = HEAD;
  state.last = 0;
  state.havedict = 0;
  state.dmax = 32768;
  state.head = null/*Z_NULL*/;
  state.hold = 0;
  state.bits = 0;
  //state.lencode = state.distcode = state.next = state.codes;
  state.lencode = state.lendyn = new utils.Buf32(ENOUGH_LENS);
  state.distcode = state.distdyn = new utils.Buf32(ENOUGH_DISTS);

  state.sane = 1;
  state.back = -1;
  //Tracev((stderr, "inflate: reset\n"));
  return Z_OK;
}

function inflateReset(strm) {
  var state;

  if (!strm || !strm.state) { return Z_STREAM_ERROR; }
  state = strm.state;
  state.wsize = 0;
  state.whave = 0;
  state.wnext = 0;
  return inflateResetKeep(strm);

}

function inflateReset2(strm, windowBits) {
  var wrap;
  var state;

  /* get the state */
  if (!strm || !strm.state) { return Z_STREAM_ERROR; }
  state = strm.state;

  /* extract wrap request from windowBits parameter */
  if (windowBits < 0) {
    wrap = 0;
    windowBits = -windowBits;
  }
  else {
    wrap = (windowBits >> 4) + 1;
    if (windowBits < 48) {
      windowBits &= 15;
    }
  }

  /* set number of window bits, free window if different */
  if (windowBits && (windowBits < 8 || windowBits > 15)) {
    return Z_STREAM_ERROR;
  }
  if (state.window !== null && state.wbits !== windowBits) {
    state.window = null;
  }

  /* update state and reset the rest of it */
  state.wrap = wrap;
  state.wbits = windowBits;
  return inflateReset(strm);
}

function inflateInit2(strm, windowBits) {
  var ret;
  var state;

  if (!strm) { return Z_STREAM_ERROR; }
  //strm.msg = Z_NULL;                 /* in case we return an error */

  state = new InflateState();

  //if (state === Z_NULL) return Z_MEM_ERROR;
  //Tracev((stderr, "inflate: allocated\n"));
  strm.state = state;
  state.window = null/*Z_NULL*/;
  ret = inflateReset2(strm, windowBits);
  if (ret !== Z_OK) {
    strm.state = null/*Z_NULL*/;
  }
  return ret;
}

function inflateInit(strm) {
  return inflateInit2(strm, DEF_WBITS);
}


/*
 Return state with length and distance decoding tables and index sizes set to
 fixed code decoding.  Normally this returns fixed tables from inffixed.h.
 If BUILDFIXED is defined, then instead this routine builds the tables the
 first time it's called, and returns those tables the first time and
 thereafter.  This reduces the size of the code by about 2K bytes, in
 exchange for a little execution time.  However, BUILDFIXED should not be
 used for threaded applications, since the rewriting of the tables and virgin
 may not be thread-safe.
 */
var virgin = true;

var lenfix, distfix; // We have no pointers in JS, so keep tables separate

function fixedtables(state) {
  /* build fixed huffman tables if first call (may not be thread safe) */
  if (virgin) {
    var sym;

    lenfix = new utils.Buf32(512);
    distfix = new utils.Buf32(32);

    /* literal/length table */
    sym = 0;
    while (sym < 144) { state.lens[sym++] = 8; }
    while (sym < 256) { state.lens[sym++] = 9; }
    while (sym < 280) { state.lens[sym++] = 7; }
    while (sym < 288) { state.lens[sym++] = 8; }

    inflate_table(LENS,  state.lens, 0, 288, lenfix,   0, state.work, { bits: 9 });

    /* distance table */
    sym = 0;
    while (sym < 32) { state.lens[sym++] = 5; }

    inflate_table(DISTS, state.lens, 0, 32,   distfix, 0, state.work, { bits: 5 });

    /* do this just once */
    virgin = false;
  }

  state.lencode = lenfix;
  state.lenbits = 9;
  state.distcode = distfix;
  state.distbits = 5;
}


/*
 Update the window with the last wsize (normally 32K) bytes written before
 returning.  If window does not exist yet, create it.  This is only called
 when a window is already in use, or when output has been written during this
 inflate call, but the end of the deflate stream has not been reached yet.
 It is also called to create a window for dictionary data when a dictionary
 is loaded.

 Providing output buffers larger than 32K to inflate() should provide a speed
 advantage, since only the last 32K of output is copied to the sliding window
 upon return from inflate(), and since all distances after the first 32K of
 output will fall in the output data, making match copies simpler and faster.
 The advantage may be dependent on the size of the processor's data caches.
 */
function updatewindow(strm, src, end, copy) {
  var dist;
  var state = strm.state;

  /* if it hasn't been done already, allocate space for the window */
  if (state.window === null) {
    state.wsize = 1 << state.wbits;
    state.wnext = 0;
    state.whave = 0;

    state.window = new utils.Buf8(state.wsize);
  }

  /* copy state->wsize or less output bytes into the circular window */
  if (copy >= state.wsize) {
    utils.arraySet(state.window, src, end - state.wsize, state.wsize, 0);
    state.wnext = 0;
    state.whave = state.wsize;
  }
  else {
    dist = state.wsize - state.wnext;
    if (dist > copy) {
      dist = copy;
    }
    //zmemcpy(state->window + state->wnext, end - copy, dist);
    utils.arraySet(state.window, src, end - copy, dist, state.wnext);
    copy -= dist;
    if (copy) {
      //zmemcpy(state->window, end - copy, copy);
      utils.arraySet(state.window, src, end - copy, copy, 0);
      state.wnext = copy;
      state.whave = state.wsize;
    }
    else {
      state.wnext += dist;
      if (state.wnext === state.wsize) { state.wnext = 0; }
      if (state.whave < state.wsize) { state.whave += dist; }
    }
  }
  return 0;
}

function inflate(strm, flush) {
  var state;
  var input, output;          // input/output buffers
  var next;                   /* next input INDEX */
  var put;                    /* next output INDEX */
  var have, left;             /* available input and output */
  var hold;                   /* bit buffer */
  var bits;                   /* bits in bit buffer */
  var _in, _out;              /* save starting available input and output */
  var copy;                   /* number of stored or match bytes to copy */
  var from;                   /* where to copy match bytes from */
  var from_source;
  var here = 0;               /* current decoding table entry */
  var here_bits, here_op, here_val; // paked "here" denormalized (JS specific)
  //var last;                   /* parent table entry */
  var last_bits, last_op, last_val; // paked "last" denormalized (JS specific)
  var len;                    /* length to copy for repeats, bits to drop */
  var ret;                    /* return code */
  var hbuf = new utils.Buf8(4);    /* buffer for gzip header crc calculation */
  var opts;

  var n; // temporary var for NEED_BITS

  var order = /* permutation of code lengths */
    [ 16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15 ];


  if (!strm || !strm.state || !strm.output ||
      (!strm.input && strm.avail_in !== 0)) {
    return Z_STREAM_ERROR;
  }

  state = strm.state;
  if (state.mode === TYPE) { state.mode = TYPEDO; }    /* skip check */


  //--- LOAD() ---
  put = strm.next_out;
  output = strm.output;
  left = strm.avail_out;
  next = strm.next_in;
  input = strm.input;
  have = strm.avail_in;
  hold = state.hold;
  bits = state.bits;
  //---

  _in = have;
  _out = left;
  ret = Z_OK;

  inf_leave: // goto emulation
  for (;;) {
    switch (state.mode) {
      case HEAD:
        if (state.wrap === 0) {
          state.mode = TYPEDO;
          break;
        }
        //=== NEEDBITS(16);
        while (bits < 16) {
          if (have === 0) { break inf_leave; }
          have--;
          hold += input[next++] << bits;
          bits += 8;
        }
        //===//
        if ((state.wrap & 2) && hold === 0x8b1f) {  /* gzip header */
          state.check = 0/*crc32(0L, Z_NULL, 0)*/;
          //=== CRC2(state.check, hold);
          hbuf[0] = hold & 0xff;
          hbuf[1] = (hold >>> 8) & 0xff;
          state.check = crc32(state.check, hbuf, 2, 0);
          //===//

          //=== INITBITS();
          hold = 0;
          bits = 0;
          //===//
          state.mode = FLAGS;
          break;
        }
        state.flags = 0;           /* expect zlib header */
        if (state.head) {
          state.head.done = false;
        }
        if (!(state.wrap & 1) ||   /* check if zlib header allowed */
          (((hold & 0xff)/*BITS(8)*/ << 8) + (hold >> 8)) % 31) {
          strm.msg = 'incorrect header check';
          state.mode = BAD;
          break;
        }
        if ((hold & 0x0f)/*BITS(4)*/ !== Z_DEFLATED) {
          strm.msg = 'unknown compression method';
          state.mode = BAD;
          break;
        }
        //--- DROPBITS(4) ---//
        hold >>>= 4;
        bits -= 4;
        //---//
        len = (hold & 0x0f)/*BITS(4)*/ + 8;
        if (state.wbits === 0) {
          state.wbits = len;
        }
        else if (len > state.wbits) {
          strm.msg = 'invalid window size';
          state.mode = BAD;
          break;
        }
        state.dmax = 1 << len;
        //Tracev((stderr, "inflate:   zlib header ok\n"));
        strm.adler = state.check = 1/*adler32(0L, Z_NULL, 0)*/;
        state.mode = hold & 0x200 ? DICTID : TYPE;
        //=== INITBITS();
        hold = 0;
        bits = 0;
        //===//
        break;
      case FLAGS:
        //=== NEEDBITS(16); */
        while (bits < 16) {
          if (have === 0) { break inf_leave; }
          have--;
          hold += input[next++] << bits;
          bits += 8;
        }
        //===//
        state.flags = hold;
        if ((state.flags & 0xff) !== Z_DEFLATED) {
          strm.msg = 'unknown compression method';
          state.mode = BAD;
          break;
        }
        if (state.flags & 0xe000) {
          strm.msg = 'unknown header flags set';
          state.mode = BAD;
          break;
        }
        if (state.head) {
          state.head.text = ((hold >> 8) & 1);
        }
        if (state.flags & 0x0200) {
          //=== CRC2(state.check, hold);
          hbuf[0] = hold & 0xff;
          hbuf[1] = (hold >>> 8) & 0xff;
          state.check = crc32(state.check, hbuf, 2, 0);
          //===//
        }
        //=== INITBITS();
        hold = 0;
        bits = 0;
        //===//
        state.mode = TIME;
        /* falls through */
      case TIME:
        //=== NEEDBITS(32); */
        while (bits < 32) {
          if (have === 0) { break inf_leave; }
          have--;
          hold += input[next++] << bits;
          bits += 8;
        }
        //===//
        if (state.head) {
          state.head.time = hold;
        }
        if (state.flags & 0x0200) {
          //=== CRC4(state.check, hold)
          hbuf[0] = hold & 0xff;
          hbuf[1] = (hold >>> 8) & 0xff;
          hbuf[2] = (hold >>> 16) & 0xff;
          hbuf[3] = (hold >>> 24) & 0xff;
          state.check = crc32(state.check, hbuf, 4, 0);
          //===
        }
        //=== INITBITS();
        hold = 0;
        bits = 0;
        //===//
        state.mode = OS;
        /* falls through */
      case OS:
        //=== NEEDBITS(16); */
        while (bits < 16) {
          if (have === 0) { break inf_leave; }
          have--;
          hold += input[next++] << bits;
          bits += 8;
        }
        //===//
        if (state.head) {
          state.head.xflags = (hold & 0xff);
          state.head.os = (hold >> 8);
        }
        if (state.flags & 0x0200) {
          //=== CRC2(state.check, hold);
          hbuf[0] = hold & 0xff;
          hbuf[1] = (hold >>> 8) & 0xff;
          state.check = crc32(state.check, hbuf, 2, 0);
          //===//
        }
        //=== INITBITS();
        hold = 0;
        bits = 0;
        //===//
        state.mode = EXLEN;
        /* falls through */
      case EXLEN:
        if (state.flags & 0x0400) {
          //=== NEEDBITS(16); */
          while (bits < 16) {
            if (have === 0) { break inf_leave; }
            have--;
            hold += input[next++] << bits;
            bits += 8;
          }
          //===//
          state.length = hold;
          if (state.head) {
            state.head.extra_len = hold;
          }
          if (state.flags & 0x0200) {
            //=== CRC2(state.check, hold);
            hbuf[0] = hold & 0xff;
            hbuf[1] = (hold >>> 8) & 0xff;
            state.check = crc32(state.check, hbuf, 2, 0);
            //===//
          }
          //=== INITBITS();
          hold = 0;
          bits = 0;
          //===//
        }
        else if (state.head) {
          state.head.extra = null/*Z_NULL*/;
        }
        state.mode = EXTRA;
        /* falls through */
      case EXTRA:
        if (state.flags & 0x0400) {
          copy = state.length;
          if (copy > have) { copy = have; }
          if (copy) {
            if (state.head) {
              len = state.head.extra_len - state.length;
              if (!state.head.extra) {
                // Use untyped array for more convenient processing later
                state.head.extra = new Array(state.head.extra_len);
              }
              utils.arraySet(
                state.head.extra,
                input,
                next,
                // extra field is limited to 65536 bytes
                // - no need for additional size check
                copy,
                /*len + copy > state.head.extra_max - len ? state.head.extra_max : copy,*/
                len
              );
              //zmemcpy(state.head.extra + len, next,
              //        len + copy > state.head.extra_max ?
              //        state.head.extra_max - len : copy);
            }
            if (state.flags & 0x0200) {
              state.check = crc32(state.check, input, copy, next);
            }
            have -= copy;
            next += copy;
            state.length -= copy;
          }
          if (state.length) { break inf_leave; }
        }
        state.length = 0;
        state.mode = NAME;
        /* falls through */
      case NAME:
        if (state.flags & 0x0800) {
          if (have === 0) { break inf_leave; }
          copy = 0;
          do {
            // TODO: 2 or 1 bytes?
            len = input[next + copy++];
            /* use constant limit because in js we should not preallocate memory */
            if (state.head && len &&
                (state.length < 65536 /*state.head.name_max*/)) {
              state.head.name += String.fromCharCode(len);
            }
          } while (len && copy < have);

          if (state.flags & 0x0200) {
            state.check = crc32(state.check, input, copy, next);
          }
          have -= copy;
          next += copy;
          if (len) { break inf_leave; }
        }
        else if (state.head) {
          state.head.name = null;
        }
        state.length = 0;
        state.mode = COMMENT;
        /* falls through */
      case COMMENT:
        if (state.flags & 0x1000) {
          if (have === 0) { break inf_leave; }
          copy = 0;
          do {
            len = input[next + copy++];
            /* use constant limit because in js we should not preallocate memory */
            if (state.head && len &&
                (state.length < 65536 /*state.head.comm_max*/)) {
              state.head.comment += String.fromCharCode(len);
            }
          } while (len && copy < have);
          if (state.flags & 0x0200) {
            state.check = crc32(state.check, input, copy, next);
          }
          have -= copy;
          next += copy;
          if (len) { break inf_leave; }
        }
        else if (state.head) {
          state.head.comment = null;
        }
        state.mode = HCRC;
        /* falls through */
      case HCRC:
        if (state.flags & 0x0200) {
          //=== NEEDBITS(16); */
          while (bits < 16) {
            if (have === 0) { break inf_leave; }
            have--;
            hold += input[next++] << bits;
            bits += 8;
          }
          //===//
          if (hold !== (state.check & 0xffff)) {
            strm.msg = 'header crc mismatch';
            state.mode = BAD;
            break;
          }
          //=== INITBITS();
          hold = 0;
          bits = 0;
          //===//
        }
        if (state.head) {
          state.head.hcrc = ((state.flags >> 9) & 1);
          state.head.done = true;
        }
        strm.adler = state.check = 0;
        state.mode = TYPE;
        break;
      case DICTID:
        //=== NEEDBITS(32); */
        while (bits < 32) {
          if (have === 0) { break inf_leave; }
          have--;
          hold += input[next++] << bits;
          bits += 8;
        }
        //===//
        strm.adler = state.check = zswap32(hold);
        //=== INITBITS();
        hold = 0;
        bits = 0;
        //===//
        state.mode = DICT;
        /* falls through */
      case DICT:
        if (state.havedict === 0) {
          //--- RESTORE() ---
          strm.next_out = put;
          strm.avail_out = left;
          strm.next_in = next;
          strm.avail_in = have;
          state.hold = hold;
          state.bits = bits;
          //---
          return Z_NEED_DICT;
        }
        strm.adler = state.check = 1/*adler32(0L, Z_NULL, 0)*/;
        state.mode = TYPE;
        /* falls through */
      case TYPE:
        if (flush === Z_BLOCK || flush === Z_TREES) { break inf_leave; }
        /* falls through */
      case TYPEDO:
        if (state.last) {
          //--- BYTEBITS() ---//
          hold >>>= bits & 7;
          bits -= bits & 7;
          //---//
          state.mode = CHECK;
          break;
        }
        //=== NEEDBITS(3); */
        while (bits < 3) {
          if (have === 0) { break inf_leave; }
          have--;
          hold += input[next++] << bits;
          bits += 8;
        }
        //===//
        state.last = (hold & 0x01)/*BITS(1)*/;
        //--- DROPBITS(1) ---//
        hold >>>= 1;
        bits -= 1;
        //---//

        switch ((hold & 0x03)/*BITS(2)*/) {
          case 0:                             /* stored block */
            //Tracev((stderr, "inflate:     stored block%s\n",
            //        state.last ? " (last)" : ""));
            state.mode = STORED;
            break;
          case 1:                             /* fixed block */
            fixedtables(state);
            //Tracev((stderr, "inflate:     fixed codes block%s\n",
            //        state.last ? " (last)" : ""));
            state.mode = LEN_;             /* decode codes */
            if (flush === Z_TREES) {
              //--- DROPBITS(2) ---//
              hold >>>= 2;
              bits -= 2;
              //---//
              break inf_leave;
            }
            break;
          case 2:                             /* dynamic block */
            //Tracev((stderr, "inflate:     dynamic codes block%s\n",
            //        state.last ? " (last)" : ""));
            state.mode = TABLE;
            break;
          case 3:
            strm.msg = 'invalid block type';
            state.mode = BAD;
        }
        //--- DROPBITS(2) ---//
        hold >>>= 2;
        bits -= 2;
        //---//
        break;
      case STORED:
        //--- BYTEBITS() ---// /* go to byte boundary */
        hold >>>= bits & 7;
        bits -= bits & 7;
        //---//
        //=== NEEDBITS(32); */
        while (bits < 32) {
          if (have === 0) { break inf_leave; }
          have--;
          hold += input[next++] << bits;
          bits += 8;
        }
        //===//
        if ((hold & 0xffff) !== ((hold >>> 16) ^ 0xffff)) {
          strm.msg = 'invalid stored block lengths';
          state.mode = BAD;
          break;
        }
        state.length = hold & 0xffff;
        //Tracev((stderr, "inflate:       stored length %u\n",
        //        state.length));
        //=== INITBITS();
        hold = 0;
        bits = 0;
        //===//
        state.mode = COPY_;
        if (flush === Z_TREES) { break inf_leave; }
        /* falls through */
      case COPY_:
        state.mode = COPY;
        /* falls through */
      case COPY:
        copy = state.length;
        if (copy) {
          if (copy > have) { copy = have; }
          if (copy > left) { copy = left; }
          if (copy === 0) { break inf_leave; }
          //--- zmemcpy(put, next, copy); ---
          utils.arraySet(output, input, next, copy, put);
          //---//
          have -= copy;
          next += copy;
          left -= copy;
          put += copy;
          state.length -= copy;
          break;
        }
        //Tracev((stderr, "inflate:       stored end\n"));
        state.mode = TYPE;
        break;
      case TABLE:
        //=== NEEDBITS(14); */
        while (bits < 14) {
          if (have === 0) { break inf_leave; }
          have--;
          hold += input[next++] << bits;
          bits += 8;
        }
        //===//
        state.nlen = (hold & 0x1f)/*BITS(5)*/ + 257;
        //--- DROPBITS(5) ---//
        hold >>>= 5;
        bits -= 5;
        //---//
        state.ndist = (hold & 0x1f)/*BITS(5)*/ + 1;
        //--- DROPBITS(5) ---//
        hold >>>= 5;
        bits -= 5;
        //---//
        state.ncode = (hold & 0x0f)/*BITS(4)*/ + 4;
        //--- DROPBITS(4) ---//
        hold >>>= 4;
        bits -= 4;
        //---//
//#ifndef PKZIP_BUG_WORKAROUND
        if (state.nlen > 286 || state.ndist > 30) {
          strm.msg = 'too many length or distance symbols';
          state.mode = BAD;
          break;
        }
//#endif
        //Tracev((stderr, "inflate:       table sizes ok\n"));
        state.have = 0;
        state.mode = LENLENS;
        /* falls through */
      case LENLENS:
        while (state.have < state.ncode) {
          //=== NEEDBITS(3);
          while (bits < 3) {
            if (have === 0) { break inf_leave; }
            have--;
            hold += input[next++] << bits;
            bits += 8;
          }
          //===//
          state.lens[order[state.have++]] = (hold & 0x07);//BITS(3);
          //--- DROPBITS(3) ---//
          hold >>>= 3;
          bits -= 3;
          //---//
        }
        while (state.have < 19) {
          state.lens[order[state.have++]] = 0;
        }
        // We have separate tables & no pointers. 2 commented lines below not needed.
        //state.next = state.codes;
        //state.lencode = state.next;
        // Switch to use dynamic table
        state.lencode = state.lendyn;
        state.lenbits = 7;

        opts = { bits: state.lenbits };
        ret = inflate_table(CODES, state.lens, 0, 19, state.lencode, 0, state.work, opts);
        state.lenbits = opts.bits;

        if (ret) {
          strm.msg = 'invalid code lengths set';
          state.mode = BAD;
          break;
        }
        //Tracev((stderr, "inflate:       code lengths ok\n"));
        state.have = 0;
        state.mode = CODELENS;
        /* falls through */
      case CODELENS:
        while (state.have < state.nlen + state.ndist) {
          for (;;) {
            here = state.lencode[hold & ((1 << state.lenbits) - 1)];/*BITS(state.lenbits)*/
            here_bits = here >>> 24;
            here_op = (here >>> 16) & 0xff;
            here_val = here & 0xffff;

            if ((here_bits) <= bits) { break; }
            //--- PULLBYTE() ---//
            if (have === 0) { break inf_leave; }
            have--;
            hold += input[next++] << bits;
            bits += 8;
            //---//
          }
          if (here_val < 16) {
            //--- DROPBITS(here.bits) ---//
            hold >>>= here_bits;
            bits -= here_bits;
            //---//
            state.lens[state.have++] = here_val;
          }
          else {
            if (here_val === 16) {
              //=== NEEDBITS(here.bits + 2);
              n = here_bits + 2;
              while (bits < n) {
                if (have === 0) { break inf_leave; }
                have--;
                hold += input[next++] << bits;
                bits += 8;
              }
              //===//
              //--- DROPBITS(here.bits) ---//
              hold >>>= here_bits;
              bits -= here_bits;
              //---//
              if (state.have === 0) {
                strm.msg = 'invalid bit length repeat';
                state.mode = BAD;
                break;
              }
              len = state.lens[state.have - 1];
              copy = 3 + (hold & 0x03);//BITS(2);
              //--- DROPBITS(2) ---//
              hold >>>= 2;
              bits -= 2;
              //---//
            }
            else if (here_val === 17) {
              //=== NEEDBITS(here.bits + 3);
              n = here_bits + 3;
              while (bits < n) {
                if (have === 0) { break inf_leave; }
                have--;
                hold += input[next++] << bits;
                bits += 8;
              }
              //===//
              //--- DROPBITS(here.bits) ---//
              hold >>>= here_bits;
              bits -= here_bits;
              //---//
              len = 0;
              copy = 3 + (hold & 0x07);//BITS(3);
              //--- DROPBITS(3) ---//
              hold >>>= 3;
              bits -= 3;
              //---//
            }
            else {
              //=== NEEDBITS(here.bits + 7);
              n = here_bits + 7;
              while (bits < n) {
                if (have === 0) { break inf_leave; }
                have--;
                hold += input[next++] << bits;
                bits += 8;
              }
              //===//
              //--- DROPBITS(here.bits) ---//
              hold >>>= here_bits;
              bits -= here_bits;
              //---//
              len = 0;
              copy = 11 + (hold & 0x7f);//BITS(7);
              //--- DROPBITS(7) ---//
              hold >>>= 7;
              bits -= 7;
              //---//
            }
            if (state.have + copy > state.nlen + state.ndist) {
              strm.msg = 'invalid bit length repeat';
              state.mode = BAD;
              break;
            }
            while (copy--) {
              state.lens[state.have++] = len;
            }
          }
        }

        /* handle error breaks in while */
        if (state.mode === BAD) { break; }

        /* check for end-of-block code (better have one) */
        if (state.lens[256] === 0) {
          strm.msg = 'invalid code -- missing end-of-block';
          state.mode = BAD;
          break;
        }

        /* build code tables -- note: do not change the lenbits or distbits
           values here (9 and 6) without reading the comments in inftrees.h
           concerning the ENOUGH constants, which depend on those values */
        state.lenbits = 9;

        opts = { bits: state.lenbits };
        ret = inflate_table(LENS, state.lens, 0, state.nlen, state.lencode, 0, state.work, opts);
        // We have separate tables & no pointers. 2 commented lines below not needed.
        // state.next_index = opts.table_index;
        state.lenbits = opts.bits;
        // state.lencode = state.next;

        if (ret) {
          strm.msg = 'invalid literal/lengths set';
          state.mode = BAD;
          break;
        }

        state.distbits = 6;
        //state.distcode.copy(state.codes);
        // Switch to use dynamic table
        state.distcode = state.distdyn;
        opts = { bits: state.distbits };
        ret = inflate_table(DISTS, state.lens, state.nlen, state.ndist, state.distcode, 0, state.work, opts);
        // We have separate tables & no pointers. 2 commented lines below not needed.
        // state.next_index = opts.table_index;
        state.distbits = opts.bits;
        // state.distcode = state.next;

        if (ret) {
          strm.msg = 'invalid distances set';
          state.mode = BAD;
          break;
        }
        //Tracev((stderr, 'inflate:       codes ok\n'));
        state.mode = LEN_;
        if (flush === Z_TREES) { break inf_leave; }
        /* falls through */
      case LEN_:
        state.mode = LEN;
        /* falls through */
      case LEN:
        if (have >= 6 && left >= 258) {
          //--- RESTORE() ---
          strm.next_out = put;
          strm.avail_out = left;
          strm.next_in = next;
          strm.avail_in = have;
          state.hold = hold;
          state.bits = bits;
          //---
          inflate_fast(strm, _out);
          //--- LOAD() ---
          put = strm.next_out;
          output = strm.output;
          left = strm.avail_out;
          next = strm.next_in;
          input = strm.input;
          have = strm.avail_in;
          hold = state.hold;
          bits = state.bits;
          //---

          if (state.mode === TYPE) {
            state.back = -1;
          }
          break;
        }
        state.back = 0;
        for (;;) {
          here = state.lencode[hold & ((1 << state.lenbits) - 1)];  /*BITS(state.lenbits)*/
          here_bits = here >>> 24;
          here_op = (here >>> 16) & 0xff;
          here_val = here & 0xffff;

          if (here_bits <= bits) { break; }
          //--- PULLBYTE() ---//
          if (have === 0) { break inf_leave; }
          have--;
          hold += input[next++] << bits;
          bits += 8;
          //---//
        }
        if (here_op && (here_op & 0xf0) === 0) {
          last_bits = here_bits;
          last_op = here_op;
          last_val = here_val;
          for (;;) {
            here = state.lencode[last_val +
                    ((hold & ((1 << (last_bits + last_op)) - 1))/*BITS(last.bits + last.op)*/ >> last_bits)];
            here_bits = here >>> 24;
            here_op = (here >>> 16) & 0xff;
            here_val = here & 0xffff;

            if ((last_bits + here_bits) <= bits) { break; }
            //--- PULLBYTE() ---//
            if (have === 0) { break inf_leave; }
            have--;
            hold += input[next++] << bits;
            bits += 8;
            //---//
          }
          //--- DROPBITS(last.bits) ---//
          hold >>>= last_bits;
          bits -= last_bits;
          //---//
          state.back += last_bits;
        }
        //--- DROPBITS(here.bits) ---//
        hold >>>= here_bits;
        bits -= here_bits;
        //---//
        state.back += here_bits;
        state.length = here_val;
        if (here_op === 0) {
          //Tracevv((stderr, here.val >= 0x20 && here.val < 0x7f ?
          //        "inflate:         literal '%c'\n" :
          //        "inflate:         literal 0x%02x\n", here.val));
          state.mode = LIT;
          break;
        }
        if (here_op & 32) {
          //Tracevv((stderr, "inflate:         end of block\n"));
          state.back = -1;
          state.mode = TYPE;
          break;
        }
        if (here_op & 64) {
          strm.msg = 'invalid literal/length code';
          state.mode = BAD;
          break;
        }
        state.extra = here_op & 15;
        state.mode = LENEXT;
        /* falls through */
      case LENEXT:
        if (state.extra) {
          //=== NEEDBITS(state.extra);
          n = state.extra;
          while (bits < n) {
            if (have === 0) { break inf_leave; }
            have--;
            hold += input[next++] << bits;
            bits += 8;
          }
          //===//
          state.length += hold & ((1 << state.extra) - 1)/*BITS(state.extra)*/;
          //--- DROPBITS(state.extra) ---//
          hold >>>= state.extra;
          bits -= state.extra;
          //---//
          state.back += state.extra;
        }
        //Tracevv((stderr, "inflate:         length %u\n", state.length));
        state.was = state.length;
        state.mode = DIST;
        /* falls through */
      case DIST:
        for (;;) {
          here = state.distcode[hold & ((1 << state.distbits) - 1)];/*BITS(state.distbits)*/
          here_bits = here >>> 24;
          here_op = (here >>> 16) & 0xff;
          here_val = here & 0xffff;

          if ((here_bits) <= bits) { break; }
          //--- PULLBYTE() ---//
          if (have === 0) { break inf_leave; }
          have--;
          hold += input[next++] << bits;
          bits += 8;
          //---//
        }
        if ((here_op & 0xf0) === 0) {
          last_bits = here_bits;
          last_op = here_op;
          last_val = here_val;
          for (;;) {
            here = state.distcode[last_val +
                    ((hold & ((1 << (last_bits + last_op)) - 1))/*BITS(last.bits + last.op)*/ >> last_bits)];
            here_bits = here >>> 24;
            here_op = (here >>> 16) & 0xff;
            here_val = here & 0xffff;

            if ((last_bits + here_bits) <= bits) { break; }
            //--- PULLBYTE() ---//
            if (have === 0) { break inf_leave; }
            have--;
            hold += input[next++] << bits;
            bits += 8;
            //---//
          }
          //--- DROPBITS(last.bits) ---//
          hold >>>= last_bits;
          bits -= last_bits;
          //---//
          state.back += last_bits;
        }
        //--- DROPBITS(here.bits) ---//
        hold >>>= here_bits;
        bits -= here_bits;
        //---//
        state.back += here_bits;
        if (here_op & 64) {
          strm.msg = 'invalid distance code';
          state.mode = BAD;
          break;
        }
        state.offset = here_val;
        state.extra = (here_op) & 15;
        state.mode = DISTEXT;
        /* falls through */
      case DISTEXT:
        if (state.extra) {
          //=== NEEDBITS(state.extra);
          n = state.extra;
          while (bits < n) {
            if (have === 0) { break inf_leave; }
            have--;
            hold += input[next++] << bits;
            bits += 8;
          }
          //===//
          state.offset += hold & ((1 << state.extra) - 1)/*BITS(state.extra)*/;
          //--- DROPBITS(state.extra) ---//
          hold >>>= state.extra;
          bits -= state.extra;
          //---//
          state.back += state.extra;
        }
//#ifdef INFLATE_STRICT
        if (state.offset > state.dmax) {
          strm.msg = 'invalid distance too far back';
          state.mode = BAD;
          break;
        }
//#endif
        //Tracevv((stderr, "inflate:         distance %u\n", state.offset));
        state.mode = MATCH;
        /* falls through */
      case MATCH:
        if (left === 0) { break inf_leave; }
        copy = _out - left;
        if (state.offset > copy) {         /* copy from window */
          copy = state.offset - copy;
          if (copy > state.whave) {
            if (state.sane) {
              strm.msg = 'invalid distance too far back';
              state.mode = BAD;
              break;
            }
// (!) This block is disabled in zlib defaults,
// don't enable it for binary compatibility
//#ifdef INFLATE_ALLOW_INVALID_DISTANCE_TOOFAR_ARRR
//          Trace((stderr, "inflate.c too far\n"));
//          copy -= state.whave;
//          if (copy > state.length) { copy = state.length; }
//          if (copy > left) { copy = left; }
//          left -= copy;
//          state.length -= copy;
//          do {
//            output[put++] = 0;
//          } while (--copy);
//          if (state.length === 0) { state.mode = LEN; }
//          break;
//#endif
          }
          if (copy > state.wnext) {
            copy -= state.wnext;
            from = state.wsize - copy;
          }
          else {
            from = state.wnext - copy;
          }
          if (copy > state.length) { copy = state.length; }
          from_source = state.window;
        }
        else {                              /* copy from output */
          from_source = output;
          from = put - state.offset;
          copy = state.length;
        }
        if (copy > left) { copy = left; }
        left -= copy;
        state.length -= copy;
        do {
          output[put++] = from_source[from++];
        } while (--copy);
        if (state.length === 0) { state.mode = LEN; }
        break;
      case LIT:
        if (left === 0) { break inf_leave; }
        output[put++] = state.length;
        left--;
        state.mode = LEN;
        break;
      case CHECK:
        if (state.wrap) {
          //=== NEEDBITS(32);
          while (bits < 32) {
            if (have === 0) { break inf_leave; }
            have--;
            // Use '|' instead of '+' to make sure that result is signed
            hold |= input[next++] << bits;
            bits += 8;
          }
          //===//
          _out -= left;
          strm.total_out += _out;
          state.total += _out;
          if (_out) {
            strm.adler = state.check =
                /*UPDATE(state.check, put - _out, _out);*/
                (state.flags ? crc32(state.check, output, _out, put - _out) : adler32(state.check, output, _out, put - _out));

          }
          _out = left;
          // NB: crc32 stored as signed 32-bit int, zswap32 returns signed too
          if ((state.flags ? hold : zswap32(hold)) !== state.check) {
            strm.msg = 'incorrect data check';
            state.mode = BAD;
            break;
          }
          //=== INITBITS();
          hold = 0;
          bits = 0;
          //===//
          //Tracev((stderr, "inflate:   check matches trailer\n"));
        }
        state.mode = LENGTH;
        /* falls through */
      case LENGTH:
        if (state.wrap && state.flags) {
          //=== NEEDBITS(32);
          while (bits < 32) {
            if (have === 0) { break inf_leave; }
            have--;
            hold += input[next++] << bits;
            bits += 8;
          }
          //===//
          if (hold !== (state.total & 0xffffffff)) {
            strm.msg = 'incorrect length check';
            state.mode = BAD;
            break;
          }
          //=== INITBITS();
          hold = 0;
          bits = 0;
          //===//
          //Tracev((stderr, "inflate:   length matches trailer\n"));
        }
        state.mode = DONE;
        /* falls through */
      case DONE:
        ret = Z_STREAM_END;
        break inf_leave;
      case BAD:
        ret = Z_DATA_ERROR;
        break inf_leave;
      case MEM:
        return Z_MEM_ERROR;
      case SYNC:
        /* falls through */
      default:
        return Z_STREAM_ERROR;
    }
  }

  // inf_leave <- here is real place for "goto inf_leave", emulated via "break inf_leave"

  /*
     Return from inflate(), updating the total counts and the check value.
     If there was no progress during the inflate() call, return a buffer
     error.  Call updatewindow() to create and/or update the window state.
     Note: a memory error from inflate() is non-recoverable.
   */

  //--- RESTORE() ---
  strm.next_out = put;
  strm.avail_out = left;
  strm.next_in = next;
  strm.avail_in = have;
  state.hold = hold;
  state.bits = bits;
  //---

  if (state.wsize || (_out !== strm.avail_out && state.mode < BAD &&
                      (state.mode < CHECK || flush !== Z_FINISH))) {
    if (updatewindow(strm, strm.output, strm.next_out, _out - strm.avail_out)) {
      state.mode = MEM;
      return Z_MEM_ERROR;
    }
  }
  _in -= strm.avail_in;
  _out -= strm.avail_out;
  strm.total_in += _in;
  strm.total_out += _out;
  state.total += _out;
  if (state.wrap && _out) {
    strm.adler = state.check = /*UPDATE(state.check, strm.next_out - _out, _out);*/
      (state.flags ? crc32(state.check, output, _out, strm.next_out - _out) : adler32(state.check, output, _out, strm.next_out - _out));
  }
  strm.data_type = state.bits + (state.last ? 64 : 0) +
                    (state.mode === TYPE ? 128 : 0) +
                    (state.mode === LEN_ || state.mode === COPY_ ? 256 : 0);
  if (((_in === 0 && _out === 0) || flush === Z_FINISH) && ret === Z_OK) {
    ret = Z_BUF_ERROR;
  }
  return ret;
}

function inflateEnd(strm) {

  if (!strm || !strm.state /*|| strm->zfree == (free_func)0*/) {
    return Z_STREAM_ERROR;
  }

  var state = strm.state;
  if (state.window) {
    state.window = null;
  }
  strm.state = null;
  return Z_OK;
}

function inflateGetHeader(strm, head) {
  var state;

  /* check state */
  if (!strm || !strm.state) { return Z_STREAM_ERROR; }
  state = strm.state;
  if ((state.wrap & 2) === 0) { return Z_STREAM_ERROR; }

  /* save header structure */
  state.head = head;
  head.done = false;
  return Z_OK;
}

function inflateSetDictionary(strm, dictionary) {
  var dictLength = dictionary.length;

  var state;
  var dictid;
  var ret;

  /* check state */
  if (!strm /* == Z_NULL */ || !strm.state /* == Z_NULL */) { return Z_STREAM_ERROR; }
  state = strm.state;

  if (state.wrap !== 0 && state.mode !== DICT) {
    return Z_STREAM_ERROR;
  }

  /* check for correct dictionary identifier */
  if (state.mode === DICT) {
    dictid = 1; /* adler32(0, null, 0)*/
    /* dictid = adler32(dictid, dictionary, dictLength); */
    dictid = adler32(dictid, dictionary, dictLength, 0);
    if (dictid !== state.check) {
      return Z_DATA_ERROR;
    }
  }
  /* copy dictionary to window using updatewindow(), which will amend the
   existing dictionary if appropriate */
  ret = updatewindow(strm, dictionary, dictLength, dictLength);
  if (ret) {
    state.mode = MEM;
    return Z_MEM_ERROR;
  }
  state.havedict = 1;
  // Tracev((stderr, "inflate:   dictionary set\n"));
  return Z_OK;
}

exports.inflateReset = inflateReset;
exports.inflateReset2 = inflateReset2;
exports.inflateResetKeep = inflateResetKeep;
exports.inflateInit = inflateInit;
exports.inflateInit2 = inflateInit2;
exports.inflate = inflate;
exports.inflateEnd = inflateEnd;
exports.inflateGetHeader = inflateGetHeader;
exports.inflateSetDictionary = inflateSetDictionary;
exports.inflateInfo = 'pako inflate (from Nodeca project)';

/* Not implemented
exports.inflateCopy = inflateCopy;
exports.inflateGetDictionary = inflateGetDictionary;
exports.inflateMark = inflateMark;
exports.inflatePrime = inflatePrime;
exports.inflateSync = inflateSync;
exports.inflateSyncPoint = inflateSyncPoint;
exports.inflateUndermine = inflateUndermine;
*/

},
function(module,exports,take){
'use strict';

// (C) 1995-2013 Jean-loup Gailly and Mark Adler
// (C) 2014-2017 Vitaly Puzrin and Andrey Tupitsin
//
// This software is provided 'as-is', without any express or implied
// warranty. In no event will the authors be held liable for any damages
// arising from the use of this software.
//
// Permission is granted to anyone to use this software for any purpose,
// including commercial applications, and to alter it and redistribute it
// freely, subject to the following restrictions:
//
// 1. The origin of this software must not be misrepresented; you must not
//   claim that you wrote the original software. If you use this software
//   in a product, an acknowledgment in the product documentation would be
//   appreciated but is not required.
// 2. Altered source versions must be plainly marked as such, and must not be
//   misrepresented as being the original software.
// 3. This notice may not be removed or altered from any source distribution.

// See state defs from inflate.js
var BAD = 30;       /* got a data error -- remain here until reset */
var TYPE = 12;      /* i: waiting for type bits, including last-flag bit */

/*
   Decode literal, length, and distance codes and write out the resulting
   literal and match bytes until either not enough input or output is
   available, an end-of-block is encountered, or a data error is encountered.
   When large enough input and output buffers are supplied to inflate(), for
   example, a 16K input buffer and a 64K output buffer, more than 95% of the
   inflate execution time is spent in this routine.

   Entry assumptions:

        state.mode === LEN
        strm.avail_in >= 6
        strm.avail_out >= 258
        start >= strm.avail_out
        state.bits < 8

   On return, state.mode is one of:

        LEN -- ran out of enough output space or enough available input
        TYPE -- reached end of block code, inflate() to interpret next block
        BAD -- error in block data

   Notes:

    - The maximum input bits used by a length/distance pair is 15 bits for the
      length code, 5 bits for the length extra, 15 bits for the distance code,
      and 13 bits for the distance extra.  This totals 48 bits, or six bytes.
      Therefore if strm.avail_in >= 6, then there is enough input to avoid
      checking for available input while decoding.

    - The maximum bytes that a single length/distance pair can output is 258
      bytes, which is the maximum length that can be coded.  inflate_fast()
      requires strm.avail_out >= 258 for each loop to avoid checking for
      output space.
 */
module.exports = function inflate_fast(strm, start) {
  var state;
  var _in;                    /* local strm.input */
  var last;                   /* have enough input while in < last */
  var _out;                   /* local strm.output */
  var beg;                    /* inflate()'s initial strm.output */
  var end;                    /* while out < end, enough space available */
//#ifdef INFLATE_STRICT
  var dmax;                   /* maximum distance from zlib header */
//#endif
  var wsize;                  /* window size or zero if not using window */
  var whave;                  /* valid bytes in the window */
  var wnext;                  /* window write index */
  // Use `s_window` instead `window`, avoid conflict with instrumentation tools
  var s_window;               /* allocated sliding window, if wsize != 0 */
  var hold;                   /* local strm.hold */
  var bits;                   /* local strm.bits */
  var lcode;                  /* local strm.lencode */
  var dcode;                  /* local strm.distcode */
  var lmask;                  /* mask for first level of length codes */
  var dmask;                  /* mask for first level of distance codes */
  var here;                   /* retrieved table entry */
  var op;                     /* code bits, operation, extra bits, or */
                              /*  window position, window bytes to copy */
  var len;                    /* match length, unused bytes */
  var dist;                   /* match distance */
  var from;                   /* where to copy match from */
  var from_source;


  var input, output; // JS specific, because we have no pointers

  /* copy state to local variables */
  state = strm.state;
  //here = state.here;
  _in = strm.next_in;
  input = strm.input;
  last = _in + (strm.avail_in - 5);
  _out = strm.next_out;
  output = strm.output;
  beg = _out - (start - strm.avail_out);
  end = _out + (strm.avail_out - 257);
//#ifdef INFLATE_STRICT
  dmax = state.dmax;
//#endif
  wsize = state.wsize;
  whave = state.whave;
  wnext = state.wnext;
  s_window = state.window;
  hold = state.hold;
  bits = state.bits;
  lcode = state.lencode;
  dcode = state.distcode;
  lmask = (1 << state.lenbits) - 1;
  dmask = (1 << state.distbits) - 1;


  /* decode literals and length/distances until end-of-block or not enough
     input data or output space */

  top:
  do {
    if (bits < 15) {
      hold += input[_in++] << bits;
      bits += 8;
      hold += input[_in++] << bits;
      bits += 8;
    }

    here = lcode[hold & lmask];

    dolen:
    for (;;) { // Goto emulation
      op = here >>> 24/*here.bits*/;
      hold >>>= op;
      bits -= op;
      op = (here >>> 16) & 0xff/*here.op*/;
      if (op === 0) {                          /* literal */
        //Tracevv((stderr, here.val >= 0x20 && here.val < 0x7f ?
        //        "inflate:         literal '%c'\n" :
        //        "inflate:         literal 0x%02x\n", here.val));
        output[_out++] = here & 0xffff/*here.val*/;
      }
      else if (op & 16) {                     /* length base */
        len = here & 0xffff/*here.val*/;
        op &= 15;                           /* number of extra bits */
        if (op) {
          if (bits < op) {
            hold += input[_in++] << bits;
            bits += 8;
          }
          len += hold & ((1 << op) - 1);
          hold >>>= op;
          bits -= op;
        }
        //Tracevv((stderr, "inflate:         length %u\n", len));
        if (bits < 15) {
          hold += input[_in++] << bits;
          bits += 8;
          hold += input[_in++] << bits;
          bits += 8;
        }
        here = dcode[hold & dmask];

        dodist:
        for (;;) { // goto emulation
          op = here >>> 24/*here.bits*/;
          hold >>>= op;
          bits -= op;
          op = (here >>> 16) & 0xff/*here.op*/;

          if (op & 16) {                      /* distance base */
            dist = here & 0xffff/*here.val*/;
            op &= 15;                       /* number of extra bits */
            if (bits < op) {
              hold += input[_in++] << bits;
              bits += 8;
              if (bits < op) {
                hold += input[_in++] << bits;
                bits += 8;
              }
            }
            dist += hold & ((1 << op) - 1);
//#ifdef INFLATE_STRICT
            if (dist > dmax) {
              strm.msg = 'invalid distance too far back';
              state.mode = BAD;
              break top;
            }
//#endif
            hold >>>= op;
            bits -= op;
            //Tracevv((stderr, "inflate:         distance %u\n", dist));
            op = _out - beg;                /* max distance in output */
            if (dist > op) {                /* see if copy from window */
              op = dist - op;               /* distance back in window */
              if (op > whave) {
                if (state.sane) {
                  strm.msg = 'invalid distance too far back';
                  state.mode = BAD;
                  break top;
                }

// (!) This block is disabled in zlib defaults,
// don't enable it for binary compatibility
//#ifdef INFLATE_ALLOW_INVALID_DISTANCE_TOOFAR_ARRR
//                if (len <= op - whave) {
//                  do {
//                    output[_out++] = 0;
//                  } while (--len);
//                  continue top;
//                }
//                len -= op - whave;
//                do {
//                  output[_out++] = 0;
//                } while (--op > whave);
//                if (op === 0) {
//                  from = _out - dist;
//                  do {
//                    output[_out++] = output[from++];
//                  } while (--len);
//                  continue top;
//                }
//#endif
              }
              from = 0; // window index
              from_source = s_window;
              if (wnext === 0) {           /* very common case */
                from += wsize - op;
                if (op < len) {         /* some from window */
                  len -= op;
                  do {
                    output[_out++] = s_window[from++];
                  } while (--op);
                  from = _out - dist;  /* rest from output */
                  from_source = output;
                }
              }
              else if (wnext < op) {      /* wrap around window */
                from += wsize + wnext - op;
                op -= wnext;
                if (op < len) {         /* some from end of window */
                  len -= op;
                  do {
                    output[_out++] = s_window[from++];
                  } while (--op);
                  from = 0;
                  if (wnext < len) {  /* some from start of window */
                    op = wnext;
                    len -= op;
                    do {
                      output[_out++] = s_window[from++];
                    } while (--op);
                    from = _out - dist;      /* rest from output */
                    from_source = output;
                  }
                }
              }
              else {                      /* contiguous in window */
                from += wnext - op;
                if (op < len) {         /* some from window */
                  len -= op;
                  do {
                    output[_out++] = s_window[from++];
                  } while (--op);
                  from = _out - dist;  /* rest from output */
                  from_source = output;
                }
              }
              while (len > 2) {
                output[_out++] = from_source[from++];
                output[_out++] = from_source[from++];
                output[_out++] = from_source[from++];
                len -= 3;
              }
              if (len) {
                output[_out++] = from_source[from++];
                if (len > 1) {
                  output[_out++] = from_source[from++];
                }
              }
            }
            else {
              from = _out - dist;          /* copy direct from output */
              do {                        /* minimum length is three */
                output[_out++] = output[from++];
                output[_out++] = output[from++];
                output[_out++] = output[from++];
                len -= 3;
              } while (len > 2);
              if (len) {
                output[_out++] = output[from++];
                if (len > 1) {
                  output[_out++] = output[from++];
                }
              }
            }
          }
          else if ((op & 64) === 0) {          /* 2nd level distance code */
            here = dcode[(here & 0xffff)/*here.val*/ + (hold & ((1 << op) - 1))];
            continue dodist;
          }
          else {
            strm.msg = 'invalid distance code';
            state.mode = BAD;
            break top;
          }

          break; // need to emulate goto via "continue"
        }
      }
      else if ((op & 64) === 0) {              /* 2nd level length code */
        here = lcode[(here & 0xffff)/*here.val*/ + (hold & ((1 << op) - 1))];
        continue dolen;
      }
      else if (op & 32) {                     /* end-of-block */
        //Tracevv((stderr, "inflate:         end of block\n"));
        state.mode = TYPE;
        break top;
      }
      else {
        strm.msg = 'invalid literal/length code';
        state.mode = BAD;
        break top;
      }

      break; // need to emulate goto via "continue"
    }
  } while (_in < last && _out < end);

  /* return unused bytes (on entry, bits < 8, so in won't go too far back) */
  len = bits >> 3;
  _in -= len;
  bits -= len << 3;
  hold &= (1 << bits) - 1;

  /* update state and return */
  strm.next_in = _in;
  strm.next_out = _out;
  strm.avail_in = (_in < last ? 5 + (last - _in) : 5 - (_in - last));
  strm.avail_out = (_out < end ? 257 + (end - _out) : 257 - (_out - end));
  state.hold = hold;
  state.bits = bits;
  return;
};

},
function(module,exports,take){
'use strict';

// (C) 1995-2013 Jean-loup Gailly and Mark Adler
// (C) 2014-2017 Vitaly Puzrin and Andrey Tupitsin
//
// This software is provided 'as-is', without any express or implied
// warranty. In no event will the authors be held liable for any damages
// arising from the use of this software.
//
// Permission is granted to anyone to use this software for any purpose,
// including commercial applications, and to alter it and redistribute it
// freely, subject to the following restrictions:
//
// 1. The origin of this software must not be misrepresented; you must not
//   claim that you wrote the original software. If you use this software
//   in a product, an acknowledgment in the product documentation would be
//   appreciated but is not required.
// 2. Altered source versions must be plainly marked as such, and must not be
//   misrepresented as being the original software.
// 3. This notice may not be removed or altered from any source distribution.

var utils = take(23);

var MAXBITS = 15;
var ENOUGH_LENS = 852;
var ENOUGH_DISTS = 592;
//var ENOUGH = (ENOUGH_LENS+ENOUGH_DISTS);

var CODES = 0;
var LENS = 1;
var DISTS = 2;

var lbase = [ /* Length codes 257..285 base */
  3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31,
  35, 43, 51, 59, 67, 83, 99, 115, 131, 163, 195, 227, 258, 0, 0
];

var lext = [ /* Length codes 257..285 extra */
  16, 16, 16, 16, 16, 16, 16, 16, 17, 17, 17, 17, 18, 18, 18, 18,
  19, 19, 19, 19, 20, 20, 20, 20, 21, 21, 21, 21, 16, 72, 78
];

var dbase = [ /* Distance codes 0..29 base */
  1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193,
  257, 385, 513, 769, 1025, 1537, 2049, 3073, 4097, 6145,
  8193, 12289, 16385, 24577, 0, 0
];

var dext = [ /* Distance codes 0..29 extra */
  16, 16, 16, 16, 17, 17, 18, 18, 19, 19, 20, 20, 21, 21, 22, 22,
  23, 23, 24, 24, 25, 25, 26, 26, 27, 27,
  28, 28, 29, 29, 64, 64
];

module.exports = function inflate_table(type, lens, lens_index, codes, table, table_index, work, opts)
{
  var bits = opts.bits;
      //here = opts.here; /* table entry for duplication */

  var len = 0;               /* a code's length in bits */
  var sym = 0;               /* index of code symbols */
  var min = 0, max = 0;          /* minimum and maximum code lengths */
  var root = 0;              /* number of index bits for root table */
  var curr = 0;              /* number of index bits for current table */
  var drop = 0;              /* code bits to drop for sub-table */
  var left = 0;                   /* number of prefix codes available */
  var used = 0;              /* code entries in table used */
  var huff = 0;              /* Huffman code */
  var incr;              /* for incrementing code, index */
  var fill;              /* index for replicating entries */
  var low;               /* low bits for current root entry */
  var mask;              /* mask for low root bits */
  var next;             /* next available space in table */
  var base = null;     /* base value table to use */
  var base_index = 0;
//  var shoextra;    /* extra bits table to use */
  var end;                    /* use base and extra for symbol > end */
  var count = new utils.Buf16(MAXBITS + 1); //[MAXBITS+1];    /* number of codes of each length */
  var offs = new utils.Buf16(MAXBITS + 1); //[MAXBITS+1];     /* offsets in table for each length */
  var extra = null;
  var extra_index = 0;

  var here_bits, here_op, here_val;

  /*
   Process a set of code lengths to create a canonical Huffman code.  The
   code lengths are lens[0..codes-1].  Each length corresponds to the
   symbols 0..codes-1.  The Huffman code is generated by first sorting the
   symbols by length from short to long, and retaining the symbol order
   for codes with equal lengths.  Then the code starts with all zero bits
   for the first code of the shortest length, and the codes are integer
   increments for the same length, and zeros are appended as the length
   increases.  For the deflate format, these bits are stored backwards
   from their more natural integer increment ordering, and so when the
   decoding tables are built in the large loop below, the integer codes
   are incremented backwards.

   This routine assumes, but does not check, that all of the entries in
   lens[] are in the range 0..MAXBITS.  The caller must assure this.
   1..MAXBITS is interpreted as that code length.  zero means that that
   symbol does not occur in this code.

   The codes are sorted by computing a count of codes for each length,
   creating from that a table of starting indices for each length in the
   sorted table, and then entering the symbols in order in the sorted
   table.  The sorted table is work[], with that space being provided by
   the caller.

   The length counts are used for other purposes as well, i.e. finding
   the minimum and maximum length codes, determining if there are any
   codes at all, checking for a valid set of lengths, and looking ahead
   at length counts to determine sub-table sizes when building the
   decoding tables.
   */

  /* accumulate lengths for codes (assumes lens[] all in 0..MAXBITS) */
  for (len = 0; len <= MAXBITS; len++) {
    count[len] = 0;
  }
  for (sym = 0; sym < codes; sym++) {
    count[lens[lens_index + sym]]++;
  }

  /* bound code lengths, force root to be within code lengths */
  root = bits;
  for (max = MAXBITS; max >= 1; max--) {
    if (count[max] !== 0) { break; }
  }
  if (root > max) {
    root = max;
  }
  if (max === 0) {                     /* no symbols to code at all */
    //table.op[opts.table_index] = 64;  //here.op = (var char)64;    /* invalid code marker */
    //table.bits[opts.table_index] = 1;   //here.bits = (var char)1;
    //table.val[opts.table_index++] = 0;   //here.val = (var short)0;
    table[table_index++] = (1 << 24) | (64 << 16) | 0;


    //table.op[opts.table_index] = 64;
    //table.bits[opts.table_index] = 1;
    //table.val[opts.table_index++] = 0;
    table[table_index++] = (1 << 24) | (64 << 16) | 0;

    opts.bits = 1;
    return 0;     /* no symbols, but wait for decoding to report error */
  }
  for (min = 1; min < max; min++) {
    if (count[min] !== 0) { break; }
  }
  if (root < min) {
    root = min;
  }

  /* check for an over-subscribed or incomplete set of lengths */
  left = 1;
  for (len = 1; len <= MAXBITS; len++) {
    left <<= 1;
    left -= count[len];
    if (left < 0) {
      return -1;
    }        /* over-subscribed */
  }
  if (left > 0 && (type === CODES || max !== 1)) {
    return -1;                      /* incomplete set */
  }

  /* generate offsets into symbol table for each length for sorting */
  offs[1] = 0;
  for (len = 1; len < MAXBITS; len++) {
    offs[len + 1] = offs[len] + count[len];
  }

  /* sort symbols by length, by symbol order within each length */
  for (sym = 0; sym < codes; sym++) {
    if (lens[lens_index + sym] !== 0) {
      work[offs[lens[lens_index + sym]]++] = sym;
    }
  }

  /*
   Create and fill in decoding tables.  In this loop, the table being
   filled is at next and has curr index bits.  The code being used is huff
   with length len.  That code is converted to an index by dropping drop
   bits off of the bottom.  For codes where len is less than drop + curr,
   those top drop + curr - len bits are incremented through all values to
   fill the table with replicated entries.

   root is the number of index bits for the root table.  When len exceeds
   root, sub-tables are created pointed to by the root entry with an index
   of the low root bits of huff.  This is saved in low to check for when a
   new sub-table should be started.  drop is zero when the root table is
   being filled, and drop is root when sub-tables are being filled.

   When a new sub-table is needed, it is necessary to look ahead in the
   code lengths to determine what size sub-table is needed.  The length
   counts are used for this, and so count[] is decremented as codes are
   entered in the tables.

   used keeps track of how many table entries have been allocated from the
   provided *table space.  It is checked for LENS and DIST tables against
   the constants ENOUGH_LENS and ENOUGH_DISTS to guard against changes in
   the initial root table size constants.  See the comments in inftrees.h
   for more information.

   sym increments through all symbols, and the loop terminates when
   all codes of length max, i.e. all codes, have been processed.  This
   routine permits incomplete codes, so another loop after this one fills
   in the rest of the decoding tables with invalid code markers.
   */

  /* set up for code type */
  // poor man optimization - use if-else instead of switch,
  // to avoid deopts in old v8
  if (type === CODES) {
    base = extra = work;    /* dummy value--not used */
    end = 19;

  } else if (type === LENS) {
    base = lbase;
    base_index -= 257;
    extra = lext;
    extra_index -= 257;
    end = 256;

  } else {                    /* DISTS */
    base = dbase;
    extra = dext;
    end = -1;
  }

  /* initialize opts for loop */
  huff = 0;                   /* starting code */
  sym = 0;                    /* starting code symbol */
  len = min;                  /* starting code length */
  next = table_index;              /* current table to fill in */
  curr = root;                /* current table index bits */
  drop = 0;                   /* current bits to drop from code for index */
  low = -1;                   /* trigger new sub-table when len > root */
  used = 1 << root;          /* use root table entries */
  mask = used - 1;            /* mask for comparing low */

  /* check available table space */
  if ((type === LENS && used > ENOUGH_LENS) ||
    (type === DISTS && used > ENOUGH_DISTS)) {
    return 1;
  }

  /* process all codes and make table entries */
  for (;;) {
    /* create table entry */
    here_bits = len - drop;
    if (work[sym] < end) {
      here_op = 0;
      here_val = work[sym];
    }
    else if (work[sym] > end) {
      here_op = extra[extra_index + work[sym]];
      here_val = base[base_index + work[sym]];
    }
    else {
      here_op = 32 + 64;         /* end of block */
      here_val = 0;
    }

    /* replicate for those indices with low len bits equal to huff */
    incr = 1 << (len - drop);
    fill = 1 << curr;
    min = fill;                 /* save offset to next table */
    do {
      fill -= incr;
      table[next + (huff >> drop) + fill] = (here_bits << 24) | (here_op << 16) | here_val |0;
    } while (fill !== 0);

    /* backwards increment the len-bit code huff */
    incr = 1 << (len - 1);
    while (huff & incr) {
      incr >>= 1;
    }
    if (incr !== 0) {
      huff &= incr - 1;
      huff += incr;
    } else {
      huff = 0;
    }

    /* go to next symbol, update count, len */
    sym++;
    if (--count[len] === 0) {
      if (len === max) { break; }
      len = lens[lens_index + work[sym]];
    }

    /* create new sub-table if needed */
    if (len > root && (huff & mask) !== low) {
      /* if first time, transition to sub-tables */
      if (drop === 0) {
        drop = root;
      }

      /* increment past last table */
      next += min;            /* here min is 1 << curr */

      /* determine length of next table */
      curr = len - drop;
      left = 1 << curr;
      while (curr + drop < max) {
        left -= count[curr + drop];
        if (left <= 0) { break; }
        curr++;
        left <<= 1;
      }

      /* check for enough space */
      used += 1 << curr;
      if ((type === LENS && used > ENOUGH_LENS) ||
        (type === DISTS && used > ENOUGH_DISTS)) {
        return 1;
      }

      /* point entry in root table to sub-table */
      low = huff & mask;
      /*table.op[low] = curr;
      table.bits[low] = root;
      table.val[low] = next - opts.table_index;*/
      table[low] = (root << 24) | (curr << 16) | (next - table_index) |0;
    }
  }

  /* fill in remaining table entry if code is incomplete (guaranteed to have
   at most one remaining entry, since if the code is incomplete, the
   maximum code length that was allowed to get this far is one bit) */
  if (huff !== 0) {
    //table.op[next + huff] = 64;            /* invalid code marker */
    //table.bits[next + huff] = len - drop;
    //table.val[next + huff] = 0;
    table[next + huff] = ((len - drop) << 24) | (64 << 16) |0;
  }

  /* set return parameters */
  //opts.table_index += used;
  opts.bits = root;
  return 0;
};

},
function(module,exports,take){
'use strict';

// (C) 1995-2013 Jean-loup Gailly and Mark Adler
// (C) 2014-2017 Vitaly Puzrin and Andrey Tupitsin
//
// This software is provided 'as-is', without any express or implied
// warranty. In no event will the authors be held liable for any damages
// arising from the use of this software.
//
// Permission is granted to anyone to use this software for any purpose,
// including commercial applications, and to alter it and redistribute it
// freely, subject to the following restrictions:
//
// 1. The origin of this software must not be misrepresented; you must not
//   claim that you wrote the original software. If you use this software
//   in a product, an acknowledgment in the product documentation would be
//   appreciated but is not required.
// 2. Altered source versions must be plainly marked as such, and must not be
//   misrepresented as being the original software.
// 3. This notice may not be removed or altered from any source distribution.

module.exports = {

  /* Allowed flush values; see deflate() and inflate() below for details */
  Z_NO_FLUSH:         0,
  Z_PARTIAL_FLUSH:    1,
  Z_SYNC_FLUSH:       2,
  Z_FULL_FLUSH:       3,
  Z_FINISH:           4,
  Z_BLOCK:            5,
  Z_TREES:            6,

  /* Return codes for the compression/decompression functions. Negative values
  * are errors, positive values are used for special but normal events.
  */
  Z_OK:               0,
  Z_STREAM_END:       1,
  Z_NEED_DICT:        2,
  Z_ERRNO:           -1,
  Z_STREAM_ERROR:    -2,
  Z_DATA_ERROR:      -3,
  //Z_MEM_ERROR:     -4,
  Z_BUF_ERROR:       -5,
  //Z_VERSION_ERROR: -6,

  /* compression levels */
  Z_NO_COMPRESSION:         0,
  Z_BEST_SPEED:             1,
  Z_BEST_COMPRESSION:       9,
  Z_DEFAULT_COMPRESSION:   -1,


  Z_FILTERED:               1,
  Z_HUFFMAN_ONLY:           2,
  Z_RLE:                    3,
  Z_FIXED:                  4,
  Z_DEFAULT_STRATEGY:       0,

  /* Possible values of the data_type field (though see inflate()) */
  Z_BINARY:                 0,
  Z_TEXT:                   1,
  //Z_ASCII:                1, // = Z_TEXT (deprecated)
  Z_UNKNOWN:                2,

  /* The deflate compression method */
  Z_DEFLATED:               8
  //Z_NULL:                 null // Use -1 or null inline, depending on var type
};

},
function(module,exports,take){
'use strict';

// (C) 1995-2013 Jean-loup Gailly and Mark Adler
// (C) 2014-2017 Vitaly Puzrin and Andrey Tupitsin
//
// This software is provided 'as-is', without any express or implied
// warranty. In no event will the authors be held liable for any damages
// arising from the use of this software.
//
// Permission is granted to anyone to use this software for any purpose,
// including commercial applications, and to alter it and redistribute it
// freely, subject to the following restrictions:
//
// 1. The origin of this software must not be misrepresented; you must not
//   claim that you wrote the original software. If you use this software
//   in a product, an acknowledgment in the product documentation would be
//   appreciated but is not required.
// 2. Altered source versions must be plainly marked as such, and must not be
//   misrepresented as being the original software.
// 3. This notice may not be removed or altered from any source distribution.

function GZheader() {
  /* true if compressed data believed to be text */
  this.text       = 0;
  /* modification time */
  this.time       = 0;
  /* extra flags (not used when writing a gzip file) */
  this.xflags     = 0;
  /* operating system */
  this.os         = 0;
  /* pointer to extra field or Z_NULL if none */
  this.extra      = null;
  /* extra field length (valid if extra != Z_NULL) */
  this.extra_len  = 0; // Actually, we don't need it in JS,
                       // but leave for few code modifications

  //
  // Setup limits is not necessary because in js we should not preallocate memory
  // for inflate use constant limit in 65536 bytes
  //

  /* space at extra (only when reading header) */
  // this.extra_max  = 0;
  /* pointer to zero-terminated file name or Z_NULL */
  this.name       = '';
  /* space at name (only when reading header) */
  // this.name_max   = 0;
  /* pointer to zero-terminated comment or Z_NULL */
  this.comment    = '';
  /* space at comment (only when reading header) */
  // this.comm_max   = 0;
  /* true if there was or will be a header crc */
  this.hcrc       = 0;
  /* true when done reading gzip header (not used when writing a gzip file) */
  this.done       = false;
}

module.exports = GZheader;

},
function(module,exports,take){
"use strict";

var utils = take(3);
var GenericWorker = take(8);
var utf8 = take(2);
var crc32 = take(16);
var signature = take(39);

/**
 * Transform an integer into a string in hexadecimal.
 * @private
 * @param {number} dec the number to convert.
 * @param {number} bytes the number of bytes to generate.
 * @returns {string} the result.
 */
var decToHex = function(dec, bytes) {
    var hex = "", i;
    for (i = 0; i < bytes; i++) {
        hex += String.fromCharCode(dec & 0xff);
        dec = dec >>> 8;
    }
    return hex;
};

/**
 * Generate the UNIX part of the external file attributes.
 * @param {Object} unixPermissions the unix permissions or null.
 * @param {Boolean} isDir true if the entry is a directory, false otherwise.
 * @return {Number} a 32 bit integer.
 *
 * adapted from http://unix.stackexchange.com/questions/14705/the-zip-formats-external-file-attribute :
 *
 * TTTTsstrwxrwxrwx0000000000ADVSHR
 * ^^^^____________________________ file type, see zipinfo.c (UNX_*)
 *     ^^^_________________________ setuid, setgid, sticky
 *        ^^^^^^^^^________________ permissions
 *                 ^^^^^^^^^^______ not used ?
 *                           ^^^^^^ DOS attribute bits : Archive, Directory, Volume label, System file, Hidden, Read only
 */
var generateUnixExternalFileAttr = function (unixPermissions, isDir) {

    var result = unixPermissions;
    if (!unixPermissions) {
        // I can't use octal values in strict mode, hence the hexa.
        //  040775 => 0x41fd
        // 0100664 => 0x81b4
        result = isDir ? 0x41fd : 0x81b4;
    }
    return (result & 0xFFFF) << 16;
};

/**
 * Generate the DOS part of the external file attributes.
 * @param {Object} dosPermissions the dos permissions or null.
 * @param {Boolean} isDir true if the entry is a directory, false otherwise.
 * @return {Number} a 32 bit integer.
 *
 * Bit 0     Read-Only
 * Bit 1     Hidden
 * Bit 2     System
 * Bit 3     Volume Label
 * Bit 4     Directory
 * Bit 5     Archive
 */
var generateDosExternalFileAttr = function (dosPermissions) {
    // the dir flag is already set for compatibility
    return (dosPermissions || 0)  & 0x3F;
};

/**
 * Generate the various parts used in the construction of the final zip file.
 * @param {Object} streamInfo the hash with information about the compressed file.
 * @param {Boolean} streamedContent is the content streamed ?
 * @param {Boolean} streamingEnded is the stream finished ?
 * @param {number} offset the current offset from the start of the zip file.
 * @param {String} platform let's pretend we are this platform (change platform dependents fields)
 * @param {Function} encodeFileName the function to encode the file name / comment.
 * @return {Object} the zip parts.
 */
var generateZipParts = function(streamInfo, streamedContent, streamingEnded, offset, platform, encodeFileName) {
    var file = streamInfo["file"],
        compression = streamInfo["compression"],
        useCustomEncoding = encodeFileName !== utf8.utf8encode,
        encodedFileName = utils.transformTo("string", encodeFileName(file.name)),
        utfEncodedFileName = utils.transformTo("string", utf8.utf8encode(file.name)),
        comment = file.comment,
        encodedComment = utils.transformTo("string", encodeFileName(comment)),
        utfEncodedComment = utils.transformTo("string", utf8.utf8encode(comment)),
        useUTF8ForFileName = utfEncodedFileName.length !== file.name.length,
        useUTF8ForComment = utfEncodedComment.length !== comment.length,
        dosTime,
        dosDate,
        extraFields = "",
        unicodePathExtraField = "",
        unicodeCommentExtraField = "",
        dir = file.dir,
        date = file.date;


    var dataInfo = {
        crc32 : 0,
        compressedSize : 0,
        uncompressedSize : 0
    };

    // if the content is streamed, the sizes/crc32 are only available AFTER
    // the end of the stream.
    if (!streamedContent || streamingEnded) {
        dataInfo.crc32 = streamInfo["crc32"];
        dataInfo.compressedSize = streamInfo["compressedSize"];
        dataInfo.uncompressedSize = streamInfo["uncompressedSize"];
    }

    var bitflag = 0;
    if (streamedContent) {
        // Bit 3: the sizes/crc32 are set to zero in the local header.
        // The correct values are put in the data descriptor immediately
        // following the compressed data.
        bitflag |= 0x0008;
    }
    if (!useCustomEncoding && (useUTF8ForFileName || useUTF8ForComment)) {
        // Bit 11: Language encoding flag (EFS).
        bitflag |= 0x0800;
    }


    var extFileAttr = 0;
    var versionMadeBy = 0;
    if (dir) {
        // dos or unix, we set the dos dir flag
        extFileAttr |= 0x00010;
    }
    if(platform === "UNIX") {
        versionMadeBy = 0x031E; // UNIX, version 3.0
        extFileAttr |= generateUnixExternalFileAttr(file.unixPermissions, dir);
    } else { // DOS or other, fallback to DOS
        versionMadeBy = 0x0014; // DOS, version 2.0
        extFileAttr |= generateDosExternalFileAttr(file.dosPermissions, dir);
    }

    // date
    // @see http://www.delorie.com/djgpp/doc/rbinter/it/52/13.html
    // @see http://www.delorie.com/djgpp/doc/rbinter/it/65/16.html
    // @see http://www.delorie.com/djgpp/doc/rbinter/it/66/16.html

    dosTime = date.getUTCHours();
    dosTime = dosTime << 6;
    dosTime = dosTime | date.getUTCMinutes();
    dosTime = dosTime << 5;
    dosTime = dosTime | date.getUTCSeconds() / 2;

    dosDate = date.getUTCFullYear() - 1980;
    dosDate = dosDate << 4;
    dosDate = dosDate | (date.getUTCMonth() + 1);
    dosDate = dosDate << 5;
    dosDate = dosDate | date.getUTCDate();

    if (useUTF8ForFileName) {
        // set the unicode path extra field. unzip needs at least one extra
        // field to correctly handle unicode path, so using the path is as good
        // as any other information. This could improve the situation with
        // other archive managers too.
        // This field is usually used without the utf8 flag, with a non
        // unicode path in the header (winrar, winzip). This helps (a bit)
        // with the messy Windows' default compressed folders feature but
        // breaks on p7zip which doesn't seek the unicode path extra field.
        // So for now, UTF-8 everywhere !
        unicodePathExtraField =
            // Version
            decToHex(1, 1) +
            // NameCRC32
            decToHex(crc32(encodedFileName), 4) +
            // UnicodeName
            utfEncodedFileName;

        extraFields +=
            // Info-ZIP Unicode Path Extra Field
            "\x75\x70" +
            // size
            decToHex(unicodePathExtraField.length, 2) +
            // content
            unicodePathExtraField;
    }

    if(useUTF8ForComment) {

        unicodeCommentExtraField =
            // Version
            decToHex(1, 1) +
            // CommentCRC32
            decToHex(crc32(encodedComment), 4) +
            // UnicodeName
            utfEncodedComment;

        extraFields +=
            // Info-ZIP Unicode Path Extra Field
            "\x75\x63" +
            // size
            decToHex(unicodeCommentExtraField.length, 2) +
            // content
            unicodeCommentExtraField;
    }

    var header = "";

    // version needed to extract
    header += "\x0A\x00";
    // general purpose bit flag
    header += decToHex(bitflag, 2);
    // compression method
    header += compression.magic;
    // last mod file time
    header += decToHex(dosTime, 2);
    // last mod file date
    header += decToHex(dosDate, 2);
    // crc-32
    header += decToHex(dataInfo.crc32, 4);
    // compressed size
    header += decToHex(dataInfo.compressedSize, 4);
    // uncompressed size
    header += decToHex(dataInfo.uncompressedSize, 4);
    // file name length
    header += decToHex(encodedFileName.length, 2);
    // extra field length
    header += decToHex(extraFields.length, 2);


    var fileRecord = signature.LOCAL_FILE_HEADER + header + encodedFileName + extraFields;

    var dirRecord = signature.CENTRAL_FILE_HEADER +
        // version made by (00: DOS)
        decToHex(versionMadeBy, 2) +
        // file header (common to file and central directory)
        header +
        // file comment length
        decToHex(encodedComment.length, 2) +
        // disk number start
        "\x00\x00" +
        // internal file attributes TODO
        "\x00\x00" +
        // external file attributes
        decToHex(extFileAttr, 4) +
        // relative offset of local header
        decToHex(offset, 4) +
        // file name
        encodedFileName +
        // extra field
        extraFields +
        // file comment
        encodedComment;

    return {
        fileRecord: fileRecord,
        dirRecord: dirRecord
    };
};

/**
 * Generate the EOCD record.
 * @param {Number} entriesCount the number of entries in the zip file.
 * @param {Number} centralDirLength the length (in bytes) of the central dir.
 * @param {Number} localDirLength the length (in bytes) of the local dir.
 * @param {String} comment the zip file comment as a binary string.
 * @param {Function} encodeFileName the function to encode the comment.
 * @return {String} the EOCD record.
 */
var generateCentralDirectoryEnd = function (entriesCount, centralDirLength, localDirLength, comment, encodeFileName) {
    var dirEnd = "";
    var encodedComment = utils.transformTo("string", encodeFileName(comment));

    // end of central dir signature
    dirEnd = signature.CENTRAL_DIRECTORY_END +
        // number of this disk
        "\x00\x00" +
        // number of the disk with the start of the central directory
        "\x00\x00" +
        // total number of entries in the central directory on this disk
        decToHex(entriesCount, 2) +
        // total number of entries in the central directory
        decToHex(entriesCount, 2) +
        // size of the central directory   4 bytes
        decToHex(centralDirLength, 4) +
        // offset of start of central directory with respect to the starting disk number
        decToHex(localDirLength, 4) +
        // .ZIP file comment length
        decToHex(encodedComment.length, 2) +
        // .ZIP file comment
        encodedComment;

    return dirEnd;
};

/**
 * Generate data descriptors for a file entry.
 * @param {Object} streamInfo the hash generated by a worker, containing information
 * on the file entry.
 * @return {String} the data descriptors.
 */
var generateDataDescriptors = function (streamInfo) {
    var descriptor = "";
    descriptor = signature.DATA_DESCRIPTOR +
        // crc-32                          4 bytes
        decToHex(streamInfo["crc32"], 4) +
        // compressed size                 4 bytes
        decToHex(streamInfo["compressedSize"], 4) +
        // uncompressed size               4 bytes
        decToHex(streamInfo["uncompressedSize"], 4);

    return descriptor;
};


/**
 * A worker to concatenate other workers to create a zip file.
 * @param {Boolean} streamFiles `true` to stream the content of the files,
 * `false` to accumulate it.
 * @param {String} comment the comment to use.
 * @param {String} platform the platform to use, "UNIX" or "DOS".
 * @param {Function} encodeFileName the function to encode file names and comments.
 */
function ZipFileWorker(streamFiles, comment, platform, encodeFileName) {
    GenericWorker.call(this, "ZipFileWorker");
    // The number of bytes written so far. This doesn't count accumulated chunks.
    this.bytesWritten = 0;
    // The comment of the zip file
    this.zipComment = comment;
    // The platform "generating" the zip file.
    this.zipPlatform = platform;
    // the function to encode file names and comments.
    this.encodeFileName = encodeFileName;
    // Should we stream the content of the files ?
    this.streamFiles = streamFiles;
    // If `streamFiles` is false, we will need to accumulate the content of the
    // files to calculate sizes / crc32 (and write them *before* the content).
    // This boolean indicates if we are accumulating chunks (it will change a lot
    // during the lifetime of this worker).
    this.accumulate = false;
    // The buffer receiving chunks when accumulating content.
    this.contentBuffer = [];
    // The list of generated directory records.
    this.dirRecords = [];
    // The offset (in bytes) from the beginning of the zip file for the current source.
    this.currentSourceOffset = 0;
    // The total number of entries in this zip file.
    this.entriesCount = 0;
    // the name of the file currently being added, null when handling the end of the zip file.
    // Used for the emitted metadata.
    this.currentFile = null;



    this._sources = [];
}
utils.inherits(ZipFileWorker, GenericWorker);

/**
 * @see GenericWorker.push
 */
ZipFileWorker.prototype.push = function (chunk) {

    var currentFilePercent = chunk.meta.percent || 0;
    var entriesCount = this.entriesCount;
    var remainingFiles = this._sources.length;

    if(this.accumulate) {
        this.contentBuffer.push(chunk);
    } else {
        this.bytesWritten += chunk.data.length;

        GenericWorker.prototype.push.call(this, {
            data : chunk.data,
            meta : {
                currentFile : this.currentFile,
                percent : entriesCount ? (currentFilePercent + 100 * (entriesCount - remainingFiles - 1)) / entriesCount : 100
            }
        });
    }
};

/**
 * The worker started a new source (an other worker).
 * @param {Object} streamInfo the streamInfo object from the new source.
 */
ZipFileWorker.prototype.openedSource = function (streamInfo) {
    this.currentSourceOffset = this.bytesWritten;
    this.currentFile = streamInfo["file"].name;

    var streamedContent = this.streamFiles && !streamInfo["file"].dir;

    // don't stream folders (because they don't have any content)
    if(streamedContent) {
        var record = generateZipParts(streamInfo, streamedContent, false, this.currentSourceOffset, this.zipPlatform, this.encodeFileName);
        this.push({
            data : record.fileRecord,
            meta : {percent:0}
        });
    } else {
        // we need to wait for the whole file before pushing anything
        this.accumulate = true;
    }
};

/**
 * The worker finished a source (an other worker).
 * @param {Object} streamInfo the streamInfo object from the finished source.
 */
ZipFileWorker.prototype.closedSource = function (streamInfo) {
    this.accumulate = false;
    var streamedContent = this.streamFiles && !streamInfo["file"].dir;
    var record = generateZipParts(streamInfo, streamedContent, true, this.currentSourceOffset, this.zipPlatform, this.encodeFileName);

    this.dirRecords.push(record.dirRecord);
    if(streamedContent) {
        // after the streamed file, we put data descriptors
        this.push({
            data : generateDataDescriptors(streamInfo),
            meta : {percent:100}
        });
    } else {
        // the content wasn't streamed, we need to push everything now
        // first the file record, then the content
        this.push({
            data : record.fileRecord,
            meta : {percent:0}
        });
        while(this.contentBuffer.length) {
            this.push(this.contentBuffer.shift());
        }
    }
    this.currentFile = null;
};

/**
 * @see GenericWorker.flush
 */
ZipFileWorker.prototype.flush = function () {

    var localDirLength = this.bytesWritten;
    for(var i = 0; i < this.dirRecords.length; i++) {
        this.push({
            data : this.dirRecords[i],
            meta : {percent:100}
        });
    }
    var centralDirLength = this.bytesWritten - localDirLength;

    var dirEnd = generateCentralDirectoryEnd(this.dirRecords.length, centralDirLength, localDirLength, this.zipComment, this.encodeFileName);

    this.push({
        data : dirEnd,
        meta : {percent:100}
    });
};

/**
 * Prepare the next source to be read.
 */
ZipFileWorker.prototype.prepareNextSource = function () {
    this.previous = this._sources.shift();
    this.openedSource(this.previous.streamInfo);
    if (this.isPaused) {
        this.previous.pause();
    } else {
        this.previous.resume();
    }
};

/**
 * @see GenericWorker.registerPrevious
 */
ZipFileWorker.prototype.registerPrevious = function (previous) {
    this._sources.push(previous);
    var self = this;

    previous.on("data", function (chunk) {
        self.processChunk(chunk);
    });
    previous.on("end", function () {
        self.closedSource(self.previous.streamInfo);
        if(self._sources.length) {
            self.prepareNextSource();
        } else {
            self.end();
        }
    });
    previous.on("error", function (e) {
        self.error(e);
    });
    return this;
};

/**
 * @see GenericWorker.resume
 */
ZipFileWorker.prototype.resume = function () {
    if(!GenericWorker.prototype.resume.call(this)) {
        return false;
    }

    if (!this.previous && this._sources.length) {
        this.prepareNextSource();
        return true;
    }
    if (!this.previous && !this._sources.length && !this.generatedError) {
        this.end();
        return true;
    }
};

/**
 * @see GenericWorker.error
 */
ZipFileWorker.prototype.error = function (e) {
    var sources = this._sources;
    if(!GenericWorker.prototype.error.call(this, e)) {
        return false;
    }
    for(var i = 0; i < sources.length; i++) {
        try {
            sources[i].error(e);
        } catch(e) {
            // the `error` exploded, nothing to do
        }
    }
    return true;
};

/**
 * @see GenericWorker.lock
 */
ZipFileWorker.prototype.lock = function () {
    GenericWorker.prototype.lock.call(this);
    var sources = this._sources;
    for(var i = 0; i < sources.length; i++) {
        sources[i].lock();
    }
};

module.exports = ZipFileWorker;

},
function(module,exports,take){
"use strict";
exports.LOCAL_FILE_HEADER = "PK\x03\x04";
exports.CENTRAL_FILE_HEADER = "PK\x01\x02";
exports.CENTRAL_DIRECTORY_END = "PK\x05\x06";
exports.ZIP64_CENTRAL_DIRECTORY_LOCATOR = "PK\x06\x07";
exports.ZIP64_CENTRAL_DIRECTORY_END = "PK\x06\x06";
exports.DATA_DESCRIPTOR = "PK\x07\x08";

},
function(module,exports,take){
"use strict";

var utils = take(3);
var GenericWorker = take(8);

/**
 * A worker that use a nodejs stream as source.
 * @constructor
 * @param {String} filename the name of the file entry for this stream.
 * @param {Readable} stream the nodejs stream.
 */
function NodejsStreamInputAdapter(filename, stream) {
    GenericWorker.call(this, "Nodejs stream input adapter for " + filename);
    this._upstreamEnded = false;
    this._bindStream(stream);
}

utils.inherits(NodejsStreamInputAdapter, GenericWorker);

/**
 * Prepare the stream and bind the callbacks on it.
 * Do this ASAP on node 0.10 ! A lazy binding doesn't always work.
 * @param {Stream} stream the nodejs stream to use.
 */
NodejsStreamInputAdapter.prototype._bindStream = function (stream) {
    var self = this;
    this._stream = stream;
    stream.pause();
    stream
        .on("data", function (chunk) {
            self.push({
                data: chunk,
                meta : {
                    percent : 0
                }
            });
        })
        .on("error", function (e) {
            if(self.isPaused) {
                this.generatedError = e;
            } else {
                self.error(e);
            }
        })
        .on("end", function () {
            if(self.isPaused) {
                self._upstreamEnded = true;
            } else {
                self.end();
            }
        });
};
NodejsStreamInputAdapter.prototype.pause = function () {
    if(!GenericWorker.prototype.pause.call(this)) {
        return false;
    }
    this._stream.pause();
    return true;
};
NodejsStreamInputAdapter.prototype.resume = function () {
    if(!GenericWorker.prototype.resume.call(this)) {
        return false;
    }

    if(this._upstreamEnded) {
        this.end();
    } else {
        this._stream.resume();
    }

    return true;
};

module.exports = NodejsStreamInputAdapter;

},
function(module,exports,take){
"use strict";
var utils = take(3);
var external = take(7);
var utf8 = take(2);
var ZipEntries = take(42);
var Crc32Probe = take(15);
var nodejsUtils = take(6);

/**
 * Check the CRC32 of an entry.
 * @param {ZipEntry} zipEntry the zip entry to check.
 * @return {Promise} the result.
 */
function checkEntryCRC32(zipEntry) {
    return new external.Promise(function (resolve, reject) {
        var worker = zipEntry.decompressed.getContentWorker().pipe(new Crc32Probe());
        worker.on("error", function (e) {
            reject(e);
        })
            .on("end", function () {
                if (worker.streamInfo.crc32 !== zipEntry.decompressed.crc32) {
                    reject(new Error("Corrupted zip : CRC32 mismatch"));
                } else {
                    resolve();
                }
            })
            .resume();
    });
}

module.exports = function (data, options) {
    var zip = this;
    options = utils.extend(options || {}, {
        base64: false,
        checkCRC32: false,
        optimizedBinaryString: false,
        createFolders: false,
        decodeFileName: utf8.utf8decode
    });

    if (nodejsUtils.isNode && nodejsUtils.isStream(data)) {
        return external.Promise.reject(new Error("JSZip can't accept a stream when loading a zip file."));
    }

    return utils.prepareContent("the loaded zip file", data, true, options.optimizedBinaryString, options.base64)
        .then(function (data) {
            var zipEntries = new ZipEntries(options);
            zipEntries.load(data);
            return zipEntries;
        }).then(function checkCRC32(zipEntries) {
            var promises = [external.Promise.resolve(zipEntries)];
            var files = zipEntries.files;
            if (options.checkCRC32) {
                for (var i = 0; i < files.length; i++) {
                    promises.push(checkEntryCRC32(files[i]));
                }
            }
            return external.Promise.all(promises);
        }).then(function addFiles(results) {
            var zipEntries = results.shift();
            var files = zipEntries.files;
            for (var i = 0; i < files.length; i++) {
                var input = files[i];

                var unsafeName = input.fileNameStr;
                var safeName = utils.resolve(input.fileNameStr);

                zip.file(safeName, input.decompressed, {
                    binary: true,
                    optimizedBinaryString: true,
                    date: input.date,
                    dir: input.dir,
                    comment: input.fileCommentStr.length ? input.fileCommentStr : null,
                    unixPermissions: input.unixPermissions,
                    dosPermissions: input.dosPermissions,
                    createFolders: options.createFolders
                });
                if (!input.dir) {
                    zip.file(safeName).unsafeOriginalName = unsafeName;
                }
            }
            if (zipEntries.zipComment.length) {
                zip.comment = zipEntries.zipComment;
            }

            return zip;
        });
};

},
function(module,exports,take){
"use strict";
var readerFor = take(43);
var utils = take(3);
var sig = take(39);
var ZipEntry = take(49);
var support = take(4);
//  class ZipEntries {{{
/**
 * All the entries in the zip file.
 * @constructor
 * @param {Object} loadOptions Options for loading the stream.
 */
function ZipEntries(loadOptions) {
    this.files = [];
    this.loadOptions = loadOptions;
}
ZipEntries.prototype = {
    /**
     * Check that the reader is on the specified signature.
     * @param {string} expectedSignature the expected signature.
     * @throws {Error} if it is an other signature.
     */
    checkSignature: function(expectedSignature) {
        if (!this.reader.readAndCheckSignature(expectedSignature)) {
            this.reader.index -= 4;
            var signature = this.reader.readString(4);
            throw new Error("Corrupted zip or bug: unexpected signature " + "(" + utils.pretty(signature) + ", expected " + utils.pretty(expectedSignature) + ")");
        }
    },
    /**
     * Check if the given signature is at the given index.
     * @param {number} askedIndex the index to check.
     * @param {string} expectedSignature the signature to expect.
     * @return {boolean} true if the signature is here, false otherwise.
     */
    isSignature: function(askedIndex, expectedSignature) {
        var currentIndex = this.reader.index;
        this.reader.setIndex(askedIndex);
        var signature = this.reader.readString(4);
        var result = signature === expectedSignature;
        this.reader.setIndex(currentIndex);
        return result;
    },
    /**
     * Read the end of the central directory.
     */
    readBlockEndOfCentral: function() {
        this.diskNumber = this.reader.readInt(2);
        this.diskWithCentralDirStart = this.reader.readInt(2);
        this.centralDirRecordsOnThisDisk = this.reader.readInt(2);
        this.centralDirRecords = this.reader.readInt(2);
        this.centralDirSize = this.reader.readInt(4);
        this.centralDirOffset = this.reader.readInt(4);

        this.zipCommentLength = this.reader.readInt(2);
        // warning : the encoding depends of the system locale
        // On a linux machine with LANG=en_US.utf8, this field is utf8 encoded.
        // On a windows machine, this field is encoded with the localized windows code page.
        var zipComment = this.reader.readData(this.zipCommentLength);
        var decodeParamType = support.uint8array ? "uint8array" : "array";
        // To get consistent behavior with the generation part, we will assume that
        // this is utf8 encoded unless specified otherwise.
        var decodeContent = utils.transformTo(decodeParamType, zipComment);
        this.zipComment = this.loadOptions.decodeFileName(decodeContent);
    },
    /**
     * Read the end of the Zip 64 central directory.
     * Not merged with the method readEndOfCentral :
     * The end of central can coexist with its Zip64 brother,
     * I don't want to read the wrong number of bytes !
     */
    readBlockZip64EndOfCentral: function() {
        this.zip64EndOfCentralSize = this.reader.readInt(8);
        this.reader.skip(4);
        // this.versionMadeBy = this.reader.readString(2);
        // this.versionNeeded = this.reader.readInt(2);
        this.diskNumber = this.reader.readInt(4);
        this.diskWithCentralDirStart = this.reader.readInt(4);
        this.centralDirRecordsOnThisDisk = this.reader.readInt(8);
        this.centralDirRecords = this.reader.readInt(8);
        this.centralDirSize = this.reader.readInt(8);
        this.centralDirOffset = this.reader.readInt(8);

        this.zip64ExtensibleData = {};
        var extraDataSize = this.zip64EndOfCentralSize - 44,
            index = 0,
            extraFieldId,
            extraFieldLength,
            extraFieldValue;
        while (index < extraDataSize) {
            extraFieldId = this.reader.readInt(2);
            extraFieldLength = this.reader.readInt(4);
            extraFieldValue = this.reader.readData(extraFieldLength);
            this.zip64ExtensibleData[extraFieldId] = {
                id: extraFieldId,
                length: extraFieldLength,
                value: extraFieldValue
            };
        }
    },
    /**
     * Read the end of the Zip 64 central directory locator.
     */
    readBlockZip64EndOfCentralLocator: function() {
        this.diskWithZip64CentralDirStart = this.reader.readInt(4);
        this.relativeOffsetEndOfZip64CentralDir = this.reader.readInt(8);
        this.disksCount = this.reader.readInt(4);
        if (this.disksCount > 1) {
            throw new Error("Multi-volumes zip are not supported");
        }
    },
    /**
     * Read the local files, based on the offset read in the central part.
     */
    readLocalFiles: function() {
        var i, file;
        for (i = 0; i < this.files.length; i++) {
            file = this.files[i];
            this.reader.setIndex(file.localHeaderOffset);
            this.checkSignature(sig.LOCAL_FILE_HEADER);
            file.readLocalPart(this.reader);
            file.handleUTF8();
            file.processAttributes();
        }
    },
    /**
     * Read the central directory.
     */
    readCentralDir: function() {
        var file;

        this.reader.setIndex(this.centralDirOffset);
        while (this.reader.readAndCheckSignature(sig.CENTRAL_FILE_HEADER)) {
            file = new ZipEntry({
                zip64: this.zip64
            }, this.loadOptions);
            file.readCentralPart(this.reader);
            this.files.push(file);
        }

        if (this.centralDirRecords !== this.files.length) {
            if (this.centralDirRecords !== 0 && this.files.length === 0) {
                // We expected some records but couldn't find ANY.
                // This is really suspicious, as if something went wrong.
                throw new Error("Corrupted zip or bug: expected " + this.centralDirRecords + " records in central dir, got " + this.files.length);
            } else {
                // We found some records but not all.
                // Something is wrong but we got something for the user: no error here.
                // console.warn("expected", this.centralDirRecords, "records in central dir, got", this.files.length);
            }
        }
    },
    /**
     * Read the end of central directory.
     */
    readEndOfCentral: function() {
        var offset = this.reader.lastIndexOfSignature(sig.CENTRAL_DIRECTORY_END);
        if (offset < 0) {
            // Check if the content is a truncated zip or complete garbage.
            // A "LOCAL_FILE_HEADER" is not required at the beginning (auto
            // extractible zip for example) but it can give a good hint.
            // If an ajax request was used without responseType, we will also
            // get unreadable data.
            var isGarbage = !this.isSignature(0, sig.LOCAL_FILE_HEADER);

            if (isGarbage) {
                throw new Error("Can't find end of central directory : is this a zip file ? " +
                                "If it is, see https://stuk.github.io/jszip/documentation/howto/read_zip.html");
            } else {
                throw new Error("Corrupted zip: can't find end of central directory");
            }

        }
        this.reader.setIndex(offset);
        var endOfCentralDirOffset = offset;
        this.checkSignature(sig.CENTRAL_DIRECTORY_END);
        this.readBlockEndOfCentral();


        /* extract from the zip spec :
            4)  If one of the fields in the end of central directory
                record is too small to hold required data, the field
                should be set to -1 (0xFFFF or 0xFFFFFFFF) and the
                ZIP64 format record should be created.
            5)  The end of central directory record and the
                Zip64 end of central directory locator record must
                reside on the same disk when splitting or spanning
                an archive.
         */
        if (this.diskNumber === utils.MAX_VALUE_16BITS || this.diskWithCentralDirStart === utils.MAX_VALUE_16BITS || this.centralDirRecordsOnThisDisk === utils.MAX_VALUE_16BITS || this.centralDirRecords === utils.MAX_VALUE_16BITS || this.centralDirSize === utils.MAX_VALUE_32BITS || this.centralDirOffset === utils.MAX_VALUE_32BITS) {
            this.zip64 = true;

            /*
            Warning : the zip64 extension is supported, but ONLY if the 64bits integer read from
            the zip file can fit into a 32bits integer. This cannot be solved : JavaScript represents
            all numbers as 64-bit double precision IEEE 754 floating point numbers.
            So, we have 53bits for integers and bitwise operations treat everything as 32bits.
            see https://developer.mozilla.org/en-US/docs/JavaScript/Reference/Operators/Bitwise_Operators
            and http://www.ecma-international.org/publications/files/ECMA-ST/ECMA-262.pdf section 8.5
            */

            // should look for a zip64 EOCD locator
            offset = this.reader.lastIndexOfSignature(sig.ZIP64_CENTRAL_DIRECTORY_LOCATOR);
            if (offset < 0) {
                throw new Error("Corrupted zip: can't find the ZIP64 end of central directory locator");
            }
            this.reader.setIndex(offset);
            this.checkSignature(sig.ZIP64_CENTRAL_DIRECTORY_LOCATOR);
            this.readBlockZip64EndOfCentralLocator();

            // now the zip64 EOCD record
            if (!this.isSignature(this.relativeOffsetEndOfZip64CentralDir, sig.ZIP64_CENTRAL_DIRECTORY_END)) {
                // console.warn("ZIP64 end of central directory not where expected.");
                this.relativeOffsetEndOfZip64CentralDir = this.reader.lastIndexOfSignature(sig.ZIP64_CENTRAL_DIRECTORY_END);
                if (this.relativeOffsetEndOfZip64CentralDir < 0) {
                    throw new Error("Corrupted zip: can't find the ZIP64 end of central directory");
                }
            }
            this.reader.setIndex(this.relativeOffsetEndOfZip64CentralDir);
            this.checkSignature(sig.ZIP64_CENTRAL_DIRECTORY_END);
            this.readBlockZip64EndOfCentral();
        }

        var expectedEndOfCentralDirOffset = this.centralDirOffset + this.centralDirSize;
        if (this.zip64) {
            expectedEndOfCentralDirOffset += 20; // end of central dir 64 locator
            expectedEndOfCentralDirOffset += 12 /* should not include the leading 12 bytes */ + this.zip64EndOfCentralSize;
        }

        var extraBytes = endOfCentralDirOffset - expectedEndOfCentralDirOffset;

        if (extraBytes > 0) {
            // console.warn(extraBytes, "extra bytes at beginning or within zipfile");
            if (this.isSignature(endOfCentralDirOffset, sig.CENTRAL_FILE_HEADER)) {
                // The offsets seem wrong, but we have something at the specified offset.
                // So… we keep it.
            } else {
                // the offset is wrong, update the "zero" of the reader
                // this happens if data has been prepended (crx files for example)
                this.reader.zero = extraBytes;
            }
        } else if (extraBytes < 0) {
            throw new Error("Corrupted zip: missing " + Math.abs(extraBytes) + " bytes.");
        }
    },
    prepareReader: function(data) {
        this.reader = readerFor(data);
    },
    /**
     * Read a zip file and create ZipEntries.
     * @param {String|ArrayBuffer|Uint8Array|Buffer} data the binary string representing a zip file.
     */
    load: function(data) {
        this.prepareReader(data);
        this.readEndOfCentral();
        this.readCentralDir();
        this.readLocalFiles();
    }
};
// }}} end of ZipEntries
module.exports = ZipEntries;

},
function(module,exports,take){
"use strict";

var utils = take(3);
var support = take(4);
var ArrayReader = take(44);
var StringReader = take(46);
var NodeBufferReader = take(47);
var Uint8ArrayReader = take(48);

/**
 * Create a reader adapted to the data.
 * @param {String|ArrayBuffer|Uint8Array|Buffer} data the data to read.
 * @return {DataReader} the data reader.
 */
module.exports = function (data) {
    var type = utils.getTypeOf(data);
    utils.checkSupport(type);
    if (type === "string" && !support.uint8array) {
        return new StringReader(data);
    }
    if (type === "nodebuffer") {
        return new NodeBufferReader(data);
    }
    if (support.uint8array) {
        return new Uint8ArrayReader(utils.transformTo("uint8array", data));
    }
    return new ArrayReader(utils.transformTo("array", data));
};

},
function(module,exports,take){
"use strict";
var DataReader = take(45);
var utils = take(3);

function ArrayReader(data) {
    DataReader.call(this, data);
    for(var i = 0; i < this.data.length; i++) {
        data[i] = data[i] & 0xFF;
    }
}
utils.inherits(ArrayReader, DataReader);
/**
 * @see DataReader.byteAt
 */
ArrayReader.prototype.byteAt = function(i) {
    return this.data[this.zero + i];
};
/**
 * @see DataReader.lastIndexOfSignature
 */
ArrayReader.prototype.lastIndexOfSignature = function(sig) {
    var sig0 = sig.charCodeAt(0),
        sig1 = sig.charCodeAt(1),
        sig2 = sig.charCodeAt(2),
        sig3 = sig.charCodeAt(3);
    for (var i = this.length - 4; i >= 0; --i) {
        if (this.data[i] === sig0 && this.data[i + 1] === sig1 && this.data[i + 2] === sig2 && this.data[i + 3] === sig3) {
            return i - this.zero;
        }
    }

    return -1;
};
/**
 * @see DataReader.readAndCheckSignature
 */
ArrayReader.prototype.readAndCheckSignature = function (sig) {
    var sig0 = sig.charCodeAt(0),
        sig1 = sig.charCodeAt(1),
        sig2 = sig.charCodeAt(2),
        sig3 = sig.charCodeAt(3),
        data = this.readData(4);
    return sig0 === data[0] && sig1 === data[1] && sig2 === data[2] && sig3 === data[3];
};
/**
 * @see DataReader.readData
 */
ArrayReader.prototype.readData = function(size) {
    this.checkOffset(size);
    if(size === 0) {
        return [];
    }
    var result = this.data.slice(this.zero + this.index, this.zero + this.index + size);
    this.index += size;
    return result;
};
module.exports = ArrayReader;

},
function(module,exports,take){
"use strict";
var utils = take(3);

function DataReader(data) {
    this.data = data; // type : see implementation
    this.length = data.length;
    this.index = 0;
    this.zero = 0;
}
DataReader.prototype = {
    /**
     * Check that the offset will not go too far.
     * @param {string} offset the additional offset to check.
     * @throws {Error} an Error if the offset is out of bounds.
     */
    checkOffset: function(offset) {
        this.checkIndex(this.index + offset);
    },
    /**
     * Check that the specified index will not be too far.
     * @param {string} newIndex the index to check.
     * @throws {Error} an Error if the index is out of bounds.
     */
    checkIndex: function(newIndex) {
        if (this.length < this.zero + newIndex || newIndex < 0) {
            throw new Error("End of data reached (data length = " + this.length + ", asked index = " + (newIndex) + "). Corrupted zip ?");
        }
    },
    /**
     * Change the index.
     * @param {number} newIndex The new index.
     * @throws {Error} if the new index is out of the data.
     */
    setIndex: function(newIndex) {
        this.checkIndex(newIndex);
        this.index = newIndex;
    },
    /**
     * Skip the next n bytes.
     * @param {number} n the number of bytes to skip.
     * @throws {Error} if the new index is out of the data.
     */
    skip: function(n) {
        this.setIndex(this.index + n);
    },
    /**
     * Get the byte at the specified index.
     * @param {number} i the index to use.
     * @return {number} a byte.
     */
    byteAt: function() {
        // see implementations
    },
    /**
     * Get the next number with a given byte size.
     * @param {number} size the number of bytes to read.
     * @return {number} the corresponding number.
     */
    readInt: function(size) {
        var result = 0,
            i;
        this.checkOffset(size);
        for (i = this.index + size - 1; i >= this.index; i--) {
            result = (result << 8) + this.byteAt(i);
        }
        this.index += size;
        return result;
    },
    /**
     * Get the next string with a given byte size.
     * @param {number} size the number of bytes to read.
     * @return {string} the corresponding string.
     */
    readString: function(size) {
        return utils.transformTo("string", this.readData(size));
    },
    /**
     * Get raw data without conversion, <size> bytes.
     * @param {number} size the number of bytes to read.
     * @return {Object} the raw data, implementation specific.
     */
    readData: function() {
        // see implementations
    },
    /**
     * Find the last occurrence of a zip signature (4 bytes).
     * @param {string} sig the signature to find.
     * @return {number} the index of the last occurrence, -1 if not found.
     */
    lastIndexOfSignature: function() {
        // see implementations
    },
    /**
     * Read the signature (4 bytes) at the current position and compare it with sig.
     * @param {string} sig the expected signature
     * @return {boolean} true if the signature matches, false otherwise.
     */
    readAndCheckSignature: function() {
        // see implementations
    },
    /**
     * Get the next date.
     * @return {Date} the date.
     */
    readDate: function() {
        var dostime = this.readInt(4);
        return new Date(Date.UTC(
            ((dostime >> 25) & 0x7f) + 1980, // year
            ((dostime >> 21) & 0x0f) - 1, // month
            (dostime >> 16) & 0x1f, // day
            (dostime >> 11) & 0x1f, // hour
            (dostime >> 5) & 0x3f, // minute
            (dostime & 0x1f) << 1)); // second
    }
};
module.exports = DataReader;

},
function(module,exports,take){
"use strict";
var DataReader = take(45);
var utils = take(3);

function StringReader(data) {
    DataReader.call(this, data);
}
utils.inherits(StringReader, DataReader);
/**
 * @see DataReader.byteAt
 */
StringReader.prototype.byteAt = function(i) {
    return this.data.charCodeAt(this.zero + i);
};
/**
 * @see DataReader.lastIndexOfSignature
 */
StringReader.prototype.lastIndexOfSignature = function(sig) {
    return this.data.lastIndexOf(sig) - this.zero;
};
/**
 * @see DataReader.readAndCheckSignature
 */
StringReader.prototype.readAndCheckSignature = function (sig) {
    var data = this.readData(4);
    return sig === data;
};
/**
 * @see DataReader.readData
 */
StringReader.prototype.readData = function(size) {
    this.checkOffset(size);
    // this will work because the constructor applied the "& 0xff" mask.
    var result = this.data.slice(this.zero + this.index, this.zero + this.index + size);
    this.index += size;
    return result;
};
module.exports = StringReader;

},
function(module,exports,take){
"use strict";
var Uint8ArrayReader = take(48);
var utils = take(3);

function NodeBufferReader(data) {
    Uint8ArrayReader.call(this, data);
}
utils.inherits(NodeBufferReader, Uint8ArrayReader);

/**
 * @see DataReader.readData
 */
NodeBufferReader.prototype.readData = function(size) {
    this.checkOffset(size);
    var result = this.data.slice(this.zero + this.index, this.zero + this.index + size);
    this.index += size;
    return result;
};
module.exports = NodeBufferReader;

},
function(module,exports,take){
"use strict";
var ArrayReader = take(44);
var utils = take(3);

function Uint8ArrayReader(data) {
    ArrayReader.call(this, data);
}
utils.inherits(Uint8ArrayReader, ArrayReader);
/**
 * @see DataReader.readData
 */
Uint8ArrayReader.prototype.readData = function(size) {
    this.checkOffset(size);
    if(size === 0) {
        // in IE10, when using subarray(idx, idx), we get the array [0x00] instead of [].
        return new Uint8Array(0);
    }
    var result = this.data.subarray(this.zero + this.index, this.zero + this.index + size);
    this.index += size;
    return result;
};
module.exports = Uint8ArrayReader;

},
function(module,exports,take){
"use strict";
var readerFor = take(43);
var utils = take(3);
var CompressedObject = take(13);
var crc32fn = take(16);
var utf8 = take(2);
var compressions = take(20);
var support = take(4);

var MADE_BY_DOS = 0x00;
var MADE_BY_UNIX = 0x03;

/**
 * Find a compression registered in JSZip.
 * @param {string} compressionMethod the method magic to find.
 * @return {Object|null} the JSZip compression object, null if none found.
 */
var findCompression = function(compressionMethod) {
    for (var method in compressions) {
        if (!Object.prototype.hasOwnProperty.call(compressions, method)) {
            continue;
        }
        if (compressions[method].magic === compressionMethod) {
            return compressions[method];
        }
    }
    return null;
};

// class ZipEntry {{{
/**
 * An entry in the zip file.
 * @constructor
 * @param {Object} options Options of the current file.
 * @param {Object} loadOptions Options for loading the stream.
 */
function ZipEntry(options, loadOptions) {
    this.options = options;
    this.loadOptions = loadOptions;
}
ZipEntry.prototype = {
    /**
     * say if the file is encrypted.
     * @return {boolean} true if the file is encrypted, false otherwise.
     */
    isEncrypted: function() {
        // bit 1 is set
        return (this.bitFlag & 0x0001) === 0x0001;
    },
    /**
     * say if the file has utf-8 filename/comment.
     * @return {boolean} true if the filename/comment is in utf-8, false otherwise.
     */
    useUTF8: function() {
        // bit 11 is set
        return (this.bitFlag & 0x0800) === 0x0800;
    },
    /**
     * Read the local part of a zip file and add the info in this object.
     * @param {DataReader} reader the reader to use.
     */
    readLocalPart: function(reader) {
        var compression, localExtraFieldsLength;

        // we already know everything from the central dir !
        // If the central dir data are false, we are doomed.
        // On the bright side, the local part is scary  : zip64, data descriptors, both, etc.
        // The less data we get here, the more reliable this should be.
        // Let's skip the whole header and dash to the data !
        reader.skip(22);
        // in some zip created on windows, the filename stored in the central dir contains \ instead of /.
        // Strangely, the filename here is OK.
        // I would love to treat these zip files as corrupted (see http://www.info-zip.org/FAQ.html#backslashes
        // or APPNOTE#4.4.17.1, "All slashes MUST be forward slashes '/'") but there are a lot of bad zip generators...
        // Search "unzip mismatching "local" filename continuing with "central" filename version" on
        // the internet.
        //
        // I think I see the logic here : the central directory is used to display
        // content and the local directory is used to extract the files. Mixing / and \
        // may be used to display \ to windows users and use / when extracting the files.
        // Unfortunately, this lead also to some issues : http://seclists.org/fulldisclosure/2009/Sep/394
        this.fileNameLength = reader.readInt(2);
        localExtraFieldsLength = reader.readInt(2); // can't be sure this will be the same as the central dir
        // the fileName is stored as binary data, the handleUTF8 method will take care of the encoding.
        this.fileName = reader.readData(this.fileNameLength);
        reader.skip(localExtraFieldsLength);

        if (this.compressedSize === -1 || this.uncompressedSize === -1) {
            throw new Error("Bug or corrupted zip : didn't get enough information from the central directory " + "(compressedSize === -1 || uncompressedSize === -1)");
        }

        compression = findCompression(this.compressionMethod);
        if (compression === null) { // no compression found
            throw new Error("Corrupted zip : compression " + utils.pretty(this.compressionMethod) + " unknown (inner file : " + utils.transformTo("string", this.fileName) + ")");
        }
        this.decompressed = new CompressedObject(this.compressedSize, this.uncompressedSize, this.crc32, compression, reader.readData(this.compressedSize));
    },

    /**
     * Read the central part of a zip file and add the info in this object.
     * @param {DataReader} reader the reader to use.
     */
    readCentralPart: function(reader) {
        this.versionMadeBy = reader.readInt(2);
        reader.skip(2);
        // this.versionNeeded = reader.readInt(2);
        this.bitFlag = reader.readInt(2);
        this.compressionMethod = reader.readString(2);
        this.date = reader.readDate();
        this.crc32 = reader.readInt(4);
        this.compressedSize = reader.readInt(4);
        this.uncompressedSize = reader.readInt(4);
        var fileNameLength = reader.readInt(2);
        this.extraFieldsLength = reader.readInt(2);
        this.fileCommentLength = reader.readInt(2);
        this.diskNumberStart = reader.readInt(2);
        this.internalFileAttributes = reader.readInt(2);
        this.externalFileAttributes = reader.readInt(4);
        this.localHeaderOffset = reader.readInt(4);

        if (this.isEncrypted()) {
            throw new Error("Encrypted zip are not supported");
        }

        // will be read in the local part, see the comments there
        reader.skip(fileNameLength);
        this.readExtraFields(reader);
        this.parseZIP64ExtraField(reader);
        this.fileComment = reader.readData(this.fileCommentLength);
    },

    /**
     * Parse the external file attributes and get the unix/dos permissions.
     */
    processAttributes: function () {
        this.unixPermissions = null;
        this.dosPermissions = null;
        var madeBy = this.versionMadeBy >> 8;

        // Check if we have the DOS directory flag set.
        // We look for it in the DOS and UNIX permissions
        // but some unknown platform could set it as a compatibility flag.
        this.dir = this.externalFileAttributes & 0x0010 ? true : false;

        if(madeBy === MADE_BY_DOS) {
            // first 6 bits (0 to 5)
            this.dosPermissions = this.externalFileAttributes & 0x3F;
        }

        if(madeBy === MADE_BY_UNIX) {
            this.unixPermissions = (this.externalFileAttributes >> 16) & 0xFFFF;
            // the octal permissions are in (this.unixPermissions & 0x01FF).toString(8);
        }

        // fail safe : if the name ends with a / it probably means a folder
        if (!this.dir && this.fileNameStr.slice(-1) === "/") {
            this.dir = true;
        }
    },

    /**
     * Parse the ZIP64 extra field and merge the info in the current ZipEntry.
     * @param {DataReader} reader the reader to use.
     */
    parseZIP64ExtraField: function() {
        if (!this.extraFields[0x0001]) {
            return;
        }

        // should be something, preparing the extra reader
        var extraReader = readerFor(this.extraFields[0x0001].value);

        // I really hope that these 64bits integer can fit in 32 bits integer, because js
        // won't let us have more.
        if (this.uncompressedSize === utils.MAX_VALUE_32BITS) {
            this.uncompressedSize = extraReader.readInt(8);
        }
        if (this.compressedSize === utils.MAX_VALUE_32BITS) {
            this.compressedSize = extraReader.readInt(8);
        }
        if (this.localHeaderOffset === utils.MAX_VALUE_32BITS) {
            this.localHeaderOffset = extraReader.readInt(8);
        }
        if (this.diskNumberStart === utils.MAX_VALUE_32BITS) {
            this.diskNumberStart = extraReader.readInt(4);
        }
    },
    /**
     * Read the central part of a zip file and add the info in this object.
     * @param {DataReader} reader the reader to use.
     */
    readExtraFields: function(reader) {
        var end = reader.index + this.extraFieldsLength,
            extraFieldId,
            extraFieldLength,
            extraFieldValue;

        if (!this.extraFields) {
            this.extraFields = {};
        }

        while (reader.index + 4 < end) {
            extraFieldId = reader.readInt(2);
            extraFieldLength = reader.readInt(2);
            extraFieldValue = reader.readData(extraFieldLength);

            this.extraFields[extraFieldId] = {
                id: extraFieldId,
                length: extraFieldLength,
                value: extraFieldValue
            };
        }

        reader.setIndex(end);
    },
    /**
     * Apply an UTF8 transformation if needed.
     */
    handleUTF8: function() {
        var decodeParamType = support.uint8array ? "uint8array" : "array";
        if (this.useUTF8()) {
            this.fileNameStr = utf8.utf8decode(this.fileName);
            this.fileCommentStr = utf8.utf8decode(this.fileComment);
        } else {
            var upath = this.findExtraFieldUnicodePath();
            if (upath !== null) {
                this.fileNameStr = upath;
            } else {
                // ASCII text or unsupported code page
                var fileNameByteArray =  utils.transformTo(decodeParamType, this.fileName);
                this.fileNameStr = this.loadOptions.decodeFileName(fileNameByteArray);
            }

            var ucomment = this.findExtraFieldUnicodeComment();
            if (ucomment !== null) {
                this.fileCommentStr = ucomment;
            } else {
                // ASCII text or unsupported code page
                var commentByteArray =  utils.transformTo(decodeParamType, this.fileComment);
                this.fileCommentStr = this.loadOptions.decodeFileName(commentByteArray);
            }
        }
    },

    /**
     * Find the unicode path declared in the extra field, if any.
     * @return {String} the unicode path, null otherwise.
     */
    findExtraFieldUnicodePath: function() {
        var upathField = this.extraFields[0x7075];
        if (upathField) {
            var extraReader = readerFor(upathField.value);

            // wrong version
            if (extraReader.readInt(1) !== 1) {
                return null;
            }

            // the crc of the filename changed, this field is out of date.
            if (crc32fn(this.fileName) !== extraReader.readInt(4)) {
                return null;
            }

            return utf8.utf8decode(extraReader.readData(upathField.length - 5));
        }
        return null;
    },

    /**
     * Find the unicode comment declared in the extra field, if any.
     * @return {String} the unicode comment, null otherwise.
     */
    findExtraFieldUnicodeComment: function() {
        var ucommentField = this.extraFields[0x6375];
        if (ucommentField) {
            var extraReader = readerFor(ucommentField.value);

            // wrong version
            if (extraReader.readInt(1) !== 1) {
                return null;
            }

            // the crc of the comment changed, this field is out of date.
            if (crc32fn(this.fileComment) !== extraReader.readInt(4)) {
                return null;
            }

            return utf8.utf8decode(extraReader.readData(ucommentField.length - 5));
        }
        return null;
    }
};
module.exports = ZipEntry;

}];function take(n){if(pool[n])return pool[n].exports;const m=pool[n]={exports:{}};modules[n](m,m.exports,take);return m.exports}return take(0)})();
const icons={"Search":"<path d=\"m21 21-4.34-4.34\"/><circle cx=\"11\" cy=\"11\" r=\"8\"/>","CloudCheck":"<path d=\"m17 15-5.5 5.5L9 18\"/><path d=\"M5.516 16.07A7 7 0 1 1 15.71 8h1.79a4.5 4.5 0 0 1 3.501 7.327\"/>","Plus":"<path d=\"M5 12h14\"/><path d=\"M12 5v14\"/>","Undo2":"<path d=\"M9 14 4 9l5-5\"/><path d=\"M4 9h10.5a5.5 5.5 0 0 1 5.5 5.5a5.5 5.5 0 0 1-5.5 5.5H11\"/>","Redo2":"<path d=\"m15 14 5-5-5-5\"/><path d=\"M20 9H9.5A5.5 5.5 0 0 0 4 14.5A5.5 5.5 0 0 0 9.5 20H13\"/>","Moon":"<path d=\"M20.985 12.486a9 9 0 1 1-9.473-9.472c.405-.022.617.46.402.803a6 6 0 0 0 8.268 8.268c.344-.215.825-.004.803.401\"/>","Sun":"<circle cx=\"12\" cy=\"12\" r=\"4\"/><path d=\"M12 2v2\"/><path d=\"M12 20v2\"/><path d=\"m4.93 4.93 1.41 1.41\"/><path d=\"m17.66 17.66 1.41 1.41\"/><path d=\"M2 12h2\"/><path d=\"M20 12h2\"/><path d=\"m6.34 17.66-1.41 1.41\"/><path d=\"m19.07 4.93-1.41 1.41\"/>","ChevronDown":"<path d=\"m6 9 6 6 6-6\"/>","ChevronRight":"<path d=\"m9 18 6-6-6-6\"/>","ChevronLeft":"<path d=\"m15 18-6-6 6-6\"/>","ChevronsUpDown":"<path d=\"m7 15 5 5 5-5\"/><path d=\"m7 9 5-5 5 5\"/>","Ellipsis":"<circle cx=\"12\" cy=\"12\" r=\"1\"/><circle cx=\"19\" cy=\"12\" r=\"1\"/><circle cx=\"5\" cy=\"12\" r=\"1\"/>","Menu":"<path d=\"M4 5h16\"/><path d=\"M4 12h16\"/><path d=\"M4 19h16\"/>","X":"<path d=\"M18 6 6 18\"/><path d=\"m6 6 12 12\"/>","Trash2":"<path d=\"M10 11v6\"/><path d=\"M14 11v6\"/><path d=\"M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6\"/><path d=\"M3 6h18\"/><path d=\"M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2\"/>","Check":"<path d=\"M20 6 9 17l-5-5\"/>","Save":"<path d=\"M15.2 3a2 2 0 0 1 1.4.6l3.8 3.8a2 2 0 0 1 .6 1.4V19a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z\"/><path d=\"M17 21v-7a1 1 0 0 0-1-1H8a1 1 0 0 0-1 1v7\"/><path d=\"M7 3v4a1 1 0 0 0 1 1h7\"/>","Settings":"<path d=\"M9.671 4.136a2.34 2.34 0 0 1 4.659 0 2.34 2.34 0 0 0 3.319 1.915 2.34 2.34 0 0 1 2.33 4.033 2.34 2.34 0 0 0 0 3.831 2.34 2.34 0 0 1-2.33 4.033 2.34 2.34 0 0 0-3.319 1.915 2.34 2.34 0 0 1-4.659 0 2.34 2.34 0 0 0-3.32-1.915 2.34 2.34 0 0 1-2.33-4.033 2.34 2.34 0 0 0 0-3.831A2.34 2.34 0 0 1 6.35 6.051a2.34 2.34 0 0 0 3.319-1.915\"/><circle cx=\"12\" cy=\"12\" r=\"3\"/>","Settings2":"<path d=\"M14 17H5\"/><path d=\"M19 7h-9\"/><circle cx=\"17\" cy=\"17\" r=\"3\"/><circle cx=\"7\" cy=\"7\" r=\"3\"/>","SlidersHorizontal":"<path d=\"M10 5H3\"/><path d=\"M12 19H3\"/><path d=\"M14 3v4\"/><path d=\"M16 17v4\"/><path d=\"M21 12h-9\"/><path d=\"M21 19h-5\"/><path d=\"M21 5h-7\"/><path d=\"M8 10v4\"/><path d=\"M8 12H3\"/>","ListFilter":"<path d=\"M2 5h20\"/><path d=\"M6 12h12\"/><path d=\"M9 19h6\"/>","LayoutGrid":"<rect width=\"7\" height=\"7\" x=\"3\" y=\"3\" rx=\"1\"/><rect width=\"7\" height=\"7\" x=\"14\" y=\"3\" rx=\"1\"/><rect width=\"7\" height=\"7\" x=\"14\" y=\"14\" rx=\"1\"/><rect width=\"7\" height=\"7\" x=\"3\" y=\"14\" rx=\"1\"/>","Inbox":"<polyline points=\"22 12 16 12 14 15 10 15 8 12 2 12\"/><path d=\"M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z\"/>","Users":"<path d=\"M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2\"/><path d=\"M16 3.128a4 4 0 0 1 0 7.744\"/><path d=\"M22 21v-2a4 4 0 0 0-3-3.87\"/><circle cx=\"9\" cy=\"7\" r=\"4\"/>","CircleDollarSign":"<circle cx=\"12\" cy=\"12\" r=\"10\"/><path d=\"M16 8h-6a2 2 0 1 0 0 4h4a2 2 0 1 1 0 4H8\"/><path d=\"M12 18V6\"/>","CalendarClock":"<path d=\"M16 14v2.2l1.6 1\"/><path d=\"M16 2v4\"/><path d=\"M21 7.5V6a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h3.5\"/><path d=\"M3 10h5\"/><path d=\"M8 2v4\"/><circle cx=\"16\" cy=\"16\" r=\"6\"/>","CalendarDays":"<path d=\"M8 2v4\"/><path d=\"M16 2v4\"/><rect width=\"18\" height=\"18\" x=\"3\" y=\"4\" rx=\"2\"/><path d=\"M3 10h18\"/><path d=\"M8 14h.01\"/><path d=\"M12 14h.01\"/><path d=\"M16 14h.01\"/><path d=\"M8 18h.01\"/><path d=\"M12 18h.01\"/><path d=\"M16 18h.01\"/>","Wallet":"<path d=\"M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1\"/><path d=\"M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4\"/>","WalletCards":"<rect width=\"18\" height=\"18\" x=\"3\" y=\"3\" rx=\"2\"/><path d=\"M3 9a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2\"/><path d=\"M3 11h3c.8 0 1.6.3 2.1.9l1.1.9c1.6 1.6 4.1 1.6 5.7 0l1.1-.9c.5-.5 1.3-.9 2.1-.9H21\"/>","ListChecks":"<path d=\"M13 5h8\"/><path d=\"M13 12h8\"/><path d=\"M13 19h8\"/><path d=\"m3 17 2 2 4-4\"/><path d=\"m3 7 2 2 4-4\"/>","SquareCheckBig":"<path d=\"M21 10.656V19a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h12.344\"/><path d=\"m9 11 3 3L22 4\"/>","StickyNote":"<path d=\"M21 9a2.4 2.4 0 0 0-.706-1.706l-3.588-3.588A2.4 2.4 0 0 0 15 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2z\"/><path d=\"M15 3v5a1 1 0 0 0 1 1h5\"/>","FolderOpen":"<path d=\"m6 14 1.5-2.9A2 2 0 0 1 9.24 10H20a2 2 0 0 1 1.94 2.5l-1.54 6a2 2 0 0 1-1.95 1.5H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h3.9a2 2 0 0 1 1.69.9l.81 1.2a2 2 0 0 0 1.67.9H18a2 2 0 0 1 2 2v2\"/>","Presentation":"<path d=\"M2 3h20\"/><path d=\"M21 3v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V3\"/><path d=\"m7 21 5-5 5 5\"/>","MapPin":"<path d=\"M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0\"/><circle cx=\"12\" cy=\"10\" r=\"3\"/>","Building2":"<path d=\"M10 12h4\"/><path d=\"M10 8h4\"/><path d=\"M14 21v-3a2 2 0 0 0-4 0v3\"/><path d=\"M6 10H4a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-2\"/><path d=\"M6 21V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v16\"/>","MapPinHouse":"<path d=\"M15 22a1 1 0 0 1-1-1v-4a1 1 0 0 1 .445-.832l3-2a1 1 0 0 1 1.11 0l3 2A1 1 0 0 1 22 17v4a1 1 0 0 1-1 1z\"/><path d=\"M18 10a8 8 0 0 0-16 0c0 4.993 5.539 10.193 7.399 11.799a1 1 0 0 0 .601.2\"/><path d=\"M18 22v-3\"/><circle cx=\"10\" cy=\"10\" r=\"3\"/>","Layers":"<path d=\"M12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83z\"/><path d=\"M2 12a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 12\"/><path d=\"M2 17a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 17\"/>","Layers3":"<path d=\"M12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83z\"/><path d=\"M2 12a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 12\"/><path d=\"M2 17a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 17\"/>","PanelsTopLeft":"<rect width=\"18\" height=\"18\" x=\"3\" y=\"3\" rx=\"2\"/><path d=\"M3 9h18\"/><path d=\"M9 21V9\"/>","Clock3":"<circle cx=\"12\" cy=\"12\" r=\"10\"/><path d=\"M12 6v6h4\"/>","Globe":"<circle cx=\"12\" cy=\"12\" r=\"10\"/><path d=\"M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20\"/><path d=\"M2 12h20\"/>","Clock":"<circle cx=\"12\" cy=\"12\" r=\"10\"/><path d=\"M12 6v6l4 2\"/>","Pin":"<path d=\"M12 17v5\"/><path d=\"M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z\"/>","PinOff":"<path d=\"M12 17v5\"/><path d=\"M15 9.34V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H7.89\"/><path d=\"m2 2 20 20\"/><path d=\"M9 9v1.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h11\"/>","Star":"<path d=\"M11.525 2.295a.53.53 0 0 1 .95 0l2.31 4.679a2.123 2.123 0 0 0 1.595 1.16l5.166.756a.53.53 0 0 1 .294.904l-3.736 3.638a2.123 2.123 0 0 0-.611 1.878l.882 5.14a.53.53 0 0 1-.771.56l-4.618-2.428a2.122 2.122 0 0 0-1.973 0L6.396 21.01a.53.53 0 0 1-.77-.56l.881-5.139a2.122 2.122 0 0 0-.611-1.879L2.16 9.795a.53.53 0 0 1 .294-.906l5.165-.755a2.122 2.122 0 0 0 1.597-1.16z\"/>","StarOff":"<path d=\"m10.344 4.688 1.181-2.393a.53.53 0 0 1 .95 0l2.31 4.679a2.12 2.12 0 0 0 1.595 1.16l5.166.756a.53.53 0 0 1 .294.904l-3.237 3.152\"/><path d=\"m17.945 17.945.43 2.505a.53.53 0 0 1-.771.56l-4.618-2.428a2.12 2.12 0 0 0-1.973 0L6.396 21.01a.53.53 0 0 1-.77-.56l.881-5.139a2.12 2.12 0 0 0-.611-1.879L2.16 9.795a.53.53 0 0 1 .294-.906l5.165-.755a8 8 0 0 0 .4-.099\"/><path d=\"m2 2 20 20\"/>","History":"<path d=\"M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8\"/><path d=\"M3 3v5h5\"/><path d=\"M12 7v5l4 2\"/>","Bookmark":"<path d=\"M17 3a2 2 0 0 1 2 2v15a1 1 0 0 1-1.496.868l-4.512-2.578a2 2 0 0 0-1.984 0l-4.512 2.578A1 1 0 0 1 5 20V5a2 2 0 0 1 2-2z\"/>","BookMarked":"<path d=\"M10 2v8l3-3 3 3V2\"/><path d=\"M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H19a1 1 0 0 1 1 1v18a1 1 0 0 1-1 1H6.5a1 1 0 0 1 0-5H20\"/>","Palette":"<path d=\"M12 22a1 1 0 0 1 0-20 10 9 0 0 1 10 9 5 5 0 0 1-5 5h-2.25a1.75 1.75 0 0 0-1.4 2.8l.3.4a1.75 1.75 0 0 1-1.4 2.8z\"/><circle cx=\"13.5\" cy=\"6.5\" r=\".5\" fill=\"currentColor\"/><circle cx=\"17.5\" cy=\"10.5\" r=\".5\" fill=\"currentColor\"/><circle cx=\"6.5\" cy=\"12.5\" r=\".5\" fill=\"currentColor\"/><circle cx=\"8.5\" cy=\"7.5\" r=\".5\" fill=\"currentColor\"/>","CircleHelp":"<circle cx=\"12\" cy=\"12\" r=\"10\"/><path d=\"M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3\"/><path d=\"M12 17h.01\"/>","ArrowUpRight":"<path d=\"M7 7h10v10\"/><path d=\"M7 17 17 7\"/>","CircleCheck":"<circle cx=\"12\" cy=\"12\" r=\"10\"/><path d=\"m9 12 2 2 4-4\"/>","CircleAlert":"<circle cx=\"12\" cy=\"12\" r=\"10\"/><line x1=\"12\" x2=\"12\" y1=\"8\" y2=\"12\"/><line x1=\"12\" x2=\"12.01\" y1=\"16\" y2=\"16\"/>","CircleDashed":"<path d=\"M10.1 2.182a10 10 0 0 1 3.8 0\"/><path d=\"M13.9 21.818a10 10 0 0 1-3.8 0\"/><path d=\"M17.609 3.721a10 10 0 0 1 2.69 2.7\"/><path d=\"M2.182 13.9a10 10 0 0 1 0-3.8\"/><path d=\"M20.279 17.609a10 10 0 0 1-2.7 2.69\"/><path d=\"M21.818 10.1a10 10 0 0 1 0 3.8\"/><path d=\"M3.721 6.391a10 10 0 0 1 2.7-2.69\"/><path d=\"M6.391 20.279a10 10 0 0 1-2.69-2.7\"/>","TriangleAlert":"<path d=\"m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3\"/><path d=\"M12 9v4\"/><path d=\"M12 17h.01\"/>","Radar":"<path d=\"M19.07 4.93A10 10 0 0 0 6.99 3.34\"/><path d=\"M4 6h.01\"/><path d=\"M2.29 9.62A10 10 0 1 0 21.31 8.35\"/><path d=\"M16.24 7.76A6 6 0 1 0 8.23 16.67\"/><path d=\"M12 18h.01\"/><path d=\"M17.99 11.66A6 6 0 0 1 15.77 16.67\"/><circle cx=\"12\" cy=\"12\" r=\"2\"/><path d=\"m13.41 10.59 5.66-5.66\"/>","Flag":"<path d=\"M4 22V4a1 1 0 0 1 .4-.8A6 6 0 0 1 8 2c3 0 5 2 7.333 2q2 0 3.067-.8A1 1 0 0 1 20 4v10a1 1 0 0 1-.4.8A6 6 0 0 1 16 16c-3 0-5-2-8-2a6 6 0 0 0-4 1.528\"/>","Bell":"<path d=\"M10.268 21a2 2 0 0 0 3.464 0\"/><path d=\"M3.262 15.326A1 1 0 0 0 4 17h16a1 1 0 0 0 .74-1.673C19.41 13.956 18 12.499 18 8A6 6 0 0 0 6 8c0 4.499-1.411 5.956-2.738 7.326\"/>","BellRing":"<path d=\"M10.268 21a2 2 0 0 0 3.464 0\"/><path d=\"M22 8c0-2.3-.8-4.3-2-6\"/><path d=\"M3.262 15.326A1 1 0 0 0 4 17h16a1 1 0 0 0 .74-1.673C19.41 13.956 18 12.499 18 8A6 6 0 0 0 6 8c0 4.499-1.411 5.956-2.738 7.326\"/><path d=\"M4 2C2.8 3.7 2 5.7 2 8\"/>","Heart":"<path d=\"M2 9.5a5.5 5.5 0 0 1 9.591-3.676.56.56 0 0 0 .818 0A5.49 5.49 0 0 1 22 9.5c0 2.29-1.5 4-3 5.5l-5.492 5.313a2 2 0 0 1-3 .019L5 15c-1.5-1.5-3-3.2-3-5.5\"/>","Image":"<rect width=\"18\" height=\"18\" x=\"3\" y=\"3\" rx=\"2\" ry=\"2\"/><circle cx=\"9\" cy=\"9\" r=\"2\"/><path d=\"m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21\"/>","Camera":"<path d=\"M13.997 4a2 2 0 0 1 1.76 1.05l.486.9A2 2 0 0 0 18.003 7H20a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2h1.997a2 2 0 0 0 1.759-1.048l.489-.904A2 2 0 0 1 10.004 4z\"/><circle cx=\"12\" cy=\"13\" r=\"3\"/>","ImagePlus":"<path d=\"M16 5h6\"/><path d=\"M19 2v6\"/><path d=\"M21 11.5V19a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h7.5\"/><path d=\"m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21\"/><circle cx=\"9\" cy=\"9\" r=\"2\"/>","FileText":"<path d=\"M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z\"/><path d=\"M14 2v5a1 1 0 0 0 1 1h5\"/><path d=\"M10 9H8\"/><path d=\"M16 13H8\"/><path d=\"M16 17H8\"/>","FileJson":"<path d=\"M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z\"/><path d=\"M14 2v5a1 1 0 0 0 1 1h5\"/><path d=\"M10 12a1 1 0 0 0-1 1v1a1 1 0 0 1-1 1 1 1 0 0 1 1 1v1a1 1 0 0 0 1 1\"/><path d=\"M14 18a1 1 0 0 0 1-1v-1a1 1 0 0 1 1-1 1 1 0 0 1-1-1v-1a1 1 0 0 0-1-1\"/>","FileSpreadsheet":"<path d=\"M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z\"/><path d=\"M14 2v5a1 1 0 0 0 1 1h5\"/><path d=\"M8 13h2\"/><path d=\"M14 13h2\"/><path d=\"M8 17h2\"/><path d=\"M14 17h2\"/>","Download":"<path d=\"M12 15V3\"/><path d=\"M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4\"/><path d=\"m7 10 5 5 5-5\"/>","Upload":"<path d=\"M12 3v12\"/><path d=\"m17 8-5-5-5 5\"/><path d=\"M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4\"/>","FileUp":"<path d=\"M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z\"/><path d=\"M14 2v5a1 1 0 0 0 1 1h5\"/><path d=\"M12 12v6\"/><path d=\"m15 15-3-3-3 3\"/>","Files":"<path d=\"M15 2h-4a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2V8\"/><path d=\"M16.706 2.706A2.4 2.4 0 0 0 15 2v5a1 1 0 0 0 1 1h5a2.4 2.4 0 0 0-.706-1.706z\"/><path d=\"M5 7a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2h8a2 2 0 0 0 1.732-1\"/>","RefreshCw":"<path d=\"M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8\"/><path d=\"M21 3v5h-5\"/><path d=\"M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16\"/><path d=\"M8 16H3v5\"/>","Receipt":"<path d=\"M12 17V7\"/><path d=\"M16 8h-6a2 2 0 0 0 0 4h4a2 2 0 0 1 0 4H8\"/><path d=\"M4 3a1 1 0 0 1 1-1 1.3 1.3 0 0 1 .7.2l.933.6a1.3 1.3 0 0 0 1.4 0l.934-.6a1.3 1.3 0 0 1 1.4 0l.933.6a1.3 1.3 0 0 0 1.4 0l.933-.6a1.3 1.3 0 0 1 1.4 0l.934.6a1.3 1.3 0 0 0 1.4 0l.933-.6A1.3 1.3 0 0 1 19 2a1 1 0 0 1 1 1v18a1 1 0 0 1-1 1 1.3 1.3 0 0 1-.7-.2l-.933-.6a1.3 1.3 0 0 0-1.4 0l-.934.6a1.3 1.3 0 0 1-1.4 0l-.933-.6a1.3 1.3 0 0 0-1.4 0l-.933.6a1.3 1.3 0 0 1-1.4 0l-.934-.6a1.3 1.3 0 0 0-1.4 0l-.933.6a1.3 1.3 0 0 1-.7.2 1 1 0 0 1-1-1z\"/>","Pencil":"<path d=\"M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z\"/><path d=\"m15 5 4 4\"/>","ChartPie":"<path d=\"M21 12c.552 0 1.005-.449.95-.998a10 10 0 0 0-8.953-8.951c-.55-.055-.998.398-.998.95v8a1 1 0 0 0 1 1z\"/><path d=\"M21.21 15.89A10 10 0 1 1 8 2.83\"/>","Donut":"<path d=\"M20.5 10a2.5 2.5 0 0 1-2.4-3H18a2.95 2.95 0 0 1-2.6-4.4 10 10 0 1 0 6.3 7.1c-.3.2-.8.3-1.2.3\"/><circle cx=\"12\" cy=\"12\" r=\"3\"/>","Tags":"<path d=\"M13.172 2a2 2 0 0 1 1.414.586l6.71 6.71a2.4 2.4 0 0 1 0 3.408l-4.592 4.592a2.4 2.4 0 0 1-3.408 0l-6.71-6.71A2 2 0 0 1 6 9.172V3a1 1 0 0 1 1-1z\"/><path d=\"M2 7v6.172a2 2 0 0 0 .586 1.414l6.71 6.71a2.4 2.4 0 0 0 3.191.193\"/><circle cx=\"10.5\" cy=\"6.5\" r=\".5\" fill=\"currentColor\"/>","Tag":"<path d=\"M12.586 2.586A2 2 0 0 0 11.172 2H4a2 2 0 0 0-2 2v7.172a2 2 0 0 0 .586 1.414l8.704 8.704a2.426 2.426 0 0 0 3.42 0l6.58-6.58a2.426 2.426 0 0 0 0-3.42z\"/><circle cx=\"7.5\" cy=\"7.5\" r=\".5\" fill=\"currentColor\"/>","Coins":"<path d=\"M13.744 17.736a6 6 0 1 1-7.48-7.48\"/><path d=\"M15 6h1v4\"/><path d=\"m6.134 14.768.866-.5 2 3.464\"/><circle cx=\"16\" cy=\"8\" r=\"6\"/>","Link":"<path d=\"M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71\"/><path d=\"M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71\"/>","ExternalLink":"<path d=\"M15 3h6v6\"/><path d=\"M10 14 21 3\"/><path d=\"M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6\"/>","Copy":"<rect width=\"14\" height=\"14\" x=\"8\" y=\"8\" rx=\"2\" ry=\"2\"/><path d=\"M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2\"/>","Printer":"<path d=\"M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2\"/><path d=\"M6 9V3a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v6\"/><rect x=\"6\" y=\"14\" width=\"12\" height=\"8\" rx=\"1\"/>","Play":"<path d=\"M5 5a2 2 0 0 1 3.008-1.728l11.997 6.998a2 2 0 0 1 .003 3.458l-12 7A2 2 0 0 1 5 19z\"/>","Maximize":"<path d=\"M8 3H5a2 2 0 0 0-2 2v3\"/><path d=\"M21 8V5a2 2 0 0 0-2-2h-3\"/><path d=\"M3 16v3a2 2 0 0 0 2 2h3\"/><path d=\"M16 21h3a2 2 0 0 0 2-2v-3\"/>","Minimize":"<path d=\"M8 3v3a2 2 0 0 1-2 2H3\"/><path d=\"M21 8h-3a2 2 0 0 1-2-2V3\"/><path d=\"M3 16h3a2 2 0 0 1 2 2v3\"/><path d=\"M16 21v-3a2 2 0 0 1 2-2h3\"/>","Columns2":"<rect width=\"18\" height=\"18\" x=\"3\" y=\"3\" rx=\"2\"/><path d=\"M12 3v18\"/>","Minus":"<path d=\"M5 12h14\"/>","Filter":"<path d=\"M10 20a1 1 0 0 0 .553.895l2 1A1 1 0 0 0 14 21v-7a2 2 0 0 1 .517-1.341L21.74 4.67A1 1 0 0 0 21 3H3a1 1 0 0 0-.742 1.67l7.225 7.989A2 2 0 0 1 10 14z\"/>","Undo":"<path d=\"M3 7v6h6\"/><path d=\"M21 17a9 9 0 0 0-9-9 9 9 0 0 0-6 2.3L3 13\"/>","CheckCheck":"<path d=\"M18 6 7 17l-5-5\"/><path d=\"m22 10-7.5 7.5L13 16\"/>","SunMedium":"<circle cx=\"12\" cy=\"12\" r=\"4\"/><path d=\"M12 3v1\"/><path d=\"M12 20v1\"/><path d=\"M3 12h1\"/><path d=\"M20 12h1\"/><path d=\"m18.364 5.636-.707.707\"/><path d=\"m6.343 17.657-.707.707\"/><path d=\"m5.636 5.636.707.707\"/><path d=\"m17.657 17.657.707.707\"/>","AlarmClock":"<circle cx=\"12\" cy=\"13\" r=\"8\"/><path d=\"M12 9v4l2 2\"/><path d=\"M5 3 2 6\"/><path d=\"m22 6-3-3\"/><path d=\"M6.38 18.7 4 21\"/><path d=\"M17.64 18.67 20 21\"/>","UserRound":"<circle cx=\"12\" cy=\"8\" r=\"5\"/><path d=\"M20 21a8 8 0 0 0-16 0\"/>","UsersRound":"<path d=\"M18 21a8 8 0 0 0-16 0\"/><circle cx=\"10\" cy=\"8\" r=\"5\"/><path d=\"M22 20c0-3.37-2-6.5-4-8a5 5 0 0 0-.45-8.3\"/>","Contact":"<path d=\"M16 2v2\"/><path d=\"M7 22v-2a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v2\"/><path d=\"M8 2v2\"/><circle cx=\"12\" cy=\"11\" r=\"3\"/><rect x=\"3\" y=\"4\" width=\"18\" height=\"18\" rx=\"2\"/>","Briefcase":"<path d=\"M16 20V4a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16\"/><rect width=\"20\" height=\"14\" x=\"2\" y=\"6\" rx=\"2\"/>","Mountain":"<path d=\"m8 3 4 8 5-5 5 15H2L8 3z\"/>","Snowflake":"<path d=\"m10 20-1.25-2.5L6 18\"/><path d=\"M10 4 8.75 6.5 6 6\"/><path d=\"m14 20 1.25-2.5L18 18\"/><path d=\"m14 4 1.25 2.5L18 6\"/><path d=\"m17 21-3-6h-4\"/><path d=\"m17 3-3 6 1.5 3\"/><path d=\"M2 12h6.5L10 9\"/><path d=\"m20 10-1.5 2 1.5 2\"/><path d=\"M22 12h-6.5L14 15\"/><path d=\"m4 10 1.5 2L4 14\"/><path d=\"m7 21 3-6-1.5-3\"/><path d=\"m7 3 3 6h4\"/>","Aperture":"<circle cx=\"12\" cy=\"12\" r=\"10\"/><path d=\"m14.31 8 5.74 9.94\"/><path d=\"M9.69 8h11.48\"/><path d=\"m7.38 12 5.74-9.94\"/><path d=\"M9.69 16 3.95 6.06\"/><path d=\"M14.31 16H2.83\"/><path d=\"m16.62 12-5.74 9.94\"/>","Sprout":"<path d=\"M14 9.536V7a4 4 0 0 1 4-4h1.5a.5.5 0 0 1 .5.5V5a4 4 0 0 1-4 4 4 4 0 0 0-4 4c0 2 1 3 1 5a5 5 0 0 1-1 3\"/><path d=\"M4 9a5 5 0 0 1 8 4 5 5 0 0 1-8-4\"/><path d=\"M5 21h14\"/>","Leaf":"<path d=\"M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10Z\"/><path d=\"M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12\"/>","TreePine":"<path d=\"m17 14 3 3.3a1 1 0 0 1-.7 1.7H4.7a1 1 0 0 1-.7-1.7L7 14h-.3a1 1 0 0 1-.7-1.7L9 9h-.2A1 1 0 0 1 8 7.3L12 3l4 4.3a1 1 0 0 1-.8 1.7H15l3 3.3a1 1 0 0 1-.7 1.7H17Z\"/><path d=\"M12 22v-3\"/>","Sparkle":"<path d=\"M11.017 2.814a1 1 0 0 1 1.966 0l1.051 5.558a2 2 0 0 0 1.594 1.594l5.558 1.051a1 1 0 0 1 0 1.966l-5.558 1.051a2 2 0 0 0-1.594 1.594l-1.051 5.558a1 1 0 0 1-1.966 0l-1.051-5.558a2 2 0 0 0-1.594-1.594l-5.558-1.051a1 1 0 0 1 0-1.966l5.558-1.051a2 2 0 0 0 1.594-1.594z\"/>","Folder":"<path d=\"M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z\"/>","FolderPlus":"<path d=\"M12 10v6\"/><path d=\"M9 13h6\"/><path d=\"M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z\"/>","FilePlus":"<path d=\"M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z\"/><path d=\"M14 2v5a1 1 0 0 0 1 1h5\"/><path d=\"M9 15h6\"/><path d=\"M12 18v-6\"/>","Eye":"<path d=\"M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0\"/><circle cx=\"12\" cy=\"12\" r=\"3\"/>","EyeOff":"<path d=\"M10.733 5.076a10.744 10.744 0 0 1 11.205 6.575 1 1 0 0 1 0 .696 10.747 10.747 0 0 1-1.444 2.49\"/><path d=\"M14.084 14.158a3 3 0 0 1-4.242-4.242\"/><path d=\"M17.479 17.499a10.75 10.75 0 0 1-15.417-5.151 1 1 0 0 1 0-.696 10.75 10.75 0 0 1 4.446-5.143\"/><path d=\"m2 2 20 20\"/>","Archive":"<rect width=\"20\" height=\"5\" x=\"2\" y=\"3\" rx=\"1\"/><path d=\"M4 8v11a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8\"/><path d=\"M10 12h4\"/>","LockKeyhole":"<circle cx=\"12\" cy=\"16\" r=\"1\"/><rect x=\"3\" y=\"10\" width=\"18\" height=\"12\" rx=\"2\"/><path d=\"M7 10V7a5 5 0 0 1 10 0v3\"/>","BookOpen":"<path d=\"M12 7v14\"/><path d=\"M3 18a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h5a4 4 0 0 1 4 4 4 4 0 0 1 4-4h5a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-6a3 3 0 0 0-3 3 3 3 0 0 0-3-3z\"/>","Landmark":"<path d=\"M10 18v-7\"/><path d=\"M11.12 2.198a2 2 0 0 1 1.76.006l7.866 3.847c.476.233.31.949-.22.949H3.474c-.53 0-.695-.716-.22-.949z\"/><path d=\"M14 18v-7\"/><path d=\"M18 18v-7\"/><path d=\"M3 22h18\"/><path d=\"M6 18v-7\"/>","Video":"<path d=\"m16 13 5.223 3.482a.5.5 0 0 0 .777-.416V7.87a.5.5 0 0 0-.752-.432L16 10.5\"/><rect x=\"2\" y=\"6\" width=\"14\" height=\"12\" rx=\"2\"/>","Headphones":"<path d=\"M3 14h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-7a9 9 0 0 1 18 0v7a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3\"/>","MonitorPlay":"<path d=\"M15.033 9.44a.647.647 0 0 1 0 1.12l-4.065 2.352a.645.645 0 0 1-.968-.56V7.648a.645.645 0 0 1 .967-.56z\"/><path d=\"M12 17v4\"/><path d=\"M8 21h8\"/><rect x=\"2\" y=\"3\" width=\"20\" height=\"14\" rx=\"2\"/>","Target":"<circle cx=\"12\" cy=\"12\" r=\"10\"/><circle cx=\"12\" cy=\"12\" r=\"6\"/><circle cx=\"12\" cy=\"12\" r=\"2\"/>","Compass":"<circle cx=\"12\" cy=\"12\" r=\"10\"/><path d=\"m16.24 7.76-1.804 5.411a2 2 0 0 1-1.265 1.265L7.76 16.24l1.804-5.411a2 2 0 0 1 1.265-1.265z\"/>","Zap":"<path d=\"M4 14a1 1 0 0 1-.78-1.63l9.9-10.2a.5.5 0 0 1 .86.46l-1.92 6.02A1 1 0 0 0 13 10h7a1 1 0 0 1 .78 1.63l-9.9 10.2a.5.5 0 0 1-.86-.46l1.92-6.02A1 1 0 0 0 11 14z\"/>","CirclePlus":"<circle cx=\"12\" cy=\"12\" r=\"10\"/><path d=\"M8 12h8\"/><path d=\"M12 8v8\"/>","Timer":"<line x1=\"10\" x2=\"14\" y1=\"2\" y2=\"2\"/><line x1=\"12\" x2=\"15\" y1=\"14\" y2=\"11\"/><circle cx=\"12\" cy=\"14\" r=\"8\"/>","List":"<path d=\"M3 5h.01\"/><path d=\"M3 12h.01\"/><path d=\"M3 19h.01\"/><path d=\"M8 5h13\"/><path d=\"M8 12h13\"/><path d=\"M8 19h13\"/>","ListTodo":"<path d=\"M13 5h8\"/><path d=\"M13 12h8\"/><path d=\"M13 19h8\"/><path d=\"m3 17 2 2 4-4\"/><rect x=\"3\" y=\"4\" width=\"6\" height=\"6\" rx=\"1\"/>","LayoutDashboard":"<rect width=\"7\" height=\"9\" x=\"3\" y=\"3\" rx=\"1\"/><rect width=\"7\" height=\"5\" x=\"14\" y=\"3\" rx=\"1\"/><rect width=\"7\" height=\"9\" x=\"14\" y=\"12\" rx=\"1\"/><rect width=\"7\" height=\"5\" x=\"3\" y=\"16\" rx=\"1\"/>","Calendar":"<path d=\"M8 2v4\"/><path d=\"M16 2v4\"/><rect width=\"18\" height=\"18\" x=\"3\" y=\"4\" rx=\"2\"/><path d=\"M3 10h18\"/>","CalendarCheck":"<path d=\"M8 2v4\"/><path d=\"M16 2v4\"/><rect width=\"18\" height=\"18\" x=\"3\" y=\"4\" rx=\"2\"/><path d=\"M3 10h18\"/><path d=\"m9 16 2 2 4-4\"/>","LogOut":"<path d=\"m16 17 5-5-5-5\"/><path d=\"M21 12H9\"/><path d=\"M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4\"/>","Circle":"<circle cx=\"12\" cy=\"12\" r=\"10\"/>","Gauge":"<path d=\"m12 14 4-4\"/><path d=\"M3.34 19a10 10 0 1 1 17.32 0\"/>","HandCoins":"<path d=\"M11 15h2a2 2 0 1 0 0-4h-3c-.6 0-1.1.2-1.4.6L3 17\"/><path d=\"m7 21 1.6-1.4c.3-.4.8-.6 1.4-.6h4c1.1 0 2.1-.4 2.8-1.2l4.6-4.4a2 2 0 0 0-2.75-2.91l-4.2 3.9\"/><path d=\"m2 16 6 6\"/><circle cx=\"16\" cy=\"9\" r=\"2.9\"/><circle cx=\"6\" cy=\"5\" r=\"3\"/>","Banknote":"<rect width=\"20\" height=\"12\" x=\"2\" y=\"6\" rx=\"2\"/><circle cx=\"12\" cy=\"12\" r=\"2\"/><path d=\"M6 12h.01M18 12h.01\"/>","ScanLine":"<path d=\"M3 7V5a2 2 0 0 1 2-2h2\"/><path d=\"M17 3h2a2 2 0 0 1 2 2v2\"/><path d=\"M21 17v2a2 2 0 0 1-2 2h-2\"/><path d=\"M7 21H5a2 2 0 0 1-2-2v-2\"/><path d=\"M7 12h10\"/>","Wand2":"<path d=\"m21.64 3.64-1.28-1.28a1.21 1.21 0 0 0-1.72 0L2.36 18.64a1.21 1.21 0 0 0 0 1.72l1.28 1.28a1.2 1.2 0 0 0 1.72 0L21.64 5.36a1.2 1.2 0 0 0 0-1.72\"/><path d=\"m14 7 3 3\"/><path d=\"M5 6v4\"/><path d=\"M19 14v4\"/><path d=\"M10 2v2\"/><path d=\"M7 8H3\"/><path d=\"M21 16h-4\"/><path d=\"M11 3H9\"/>","PanelLeft":"<rect width=\"18\" height=\"18\" x=\"3\" y=\"3\" rx=\"2\"/><path d=\"M9 3v18\"/>","PanelLeftClose":"<rect width=\"18\" height=\"18\" x=\"3\" y=\"3\" rx=\"2\"/><path d=\"M9 3v18\"/><path d=\"m16 15-3-3 3-3\"/>","Calculator":"<rect width=\"16\" height=\"20\" x=\"4\" y=\"2\" rx=\"2\"/><line x1=\"8\" x2=\"16\" y1=\"6\" y2=\"6\"/><line x1=\"16\" x2=\"16\" y1=\"14\" y2=\"18\"/><path d=\"M16 10h.01\"/><path d=\"M12 10h.01\"/><path d=\"M8 10h.01\"/><path d=\"M12 14h.01\"/><path d=\"M8 14h.01\"/><path d=\"M12 18h.01\"/><path d=\"M8 18h.01\"/>","Paperclip":"<path d=\"m16 6-8.414 8.586a2 2 0 0 0 2.829 2.829l8.414-8.586a4 4 0 1 0-5.657-5.657l-8.379 8.551a6 6 0 1 0 8.485 8.485l8.379-8.551\"/>","Lightbulb":"<path d=\"M15 14c.2-1 .7-1.7 1.5-2.5 1-.9 1.5-2.2 1.5-3.5A6 6 0 0 0 6 8c0 1 .2 2.2 1.5 3.5.7.7 1.3 1.5 1.5 2.5\"/><path d=\"M9 18h6\"/><path d=\"M10 22h4\"/>","CloudSun":"<path d=\"M12 2v2\"/><path d=\"m4.93 4.93 1.41 1.41\"/><path d=\"M20 12h2\"/><path d=\"m19.07 4.93-1.41 1.41\"/><path d=\"M15.947 12.65a4 4 0 0 0-5.925-4.128\"/><path d=\"M13 22H7a5 5 0 1 1 4.9-6H13a3 3 0 0 1 0 6Z\"/>","AlignLeft":"<path d=\"M21 5H3\"/><path d=\"M15 12H3\"/><path d=\"M17 19H3\"/>","ClipboardList":"<rect width=\"8\" height=\"4\" x=\"8\" y=\"2\" rx=\"1\" ry=\"1\"/><path d=\"M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2\"/><path d=\"M12 11h4\"/><path d=\"M12 16h4\"/><path d=\"M8 11h.01\"/><path d=\"M8 16h.01\"/>","MessagesSquare":"<path d=\"M16 10a2 2 0 0 1-2 2H6.828a2 2 0 0 0-1.414.586l-2.202 2.202A.71.71 0 0 1 2 14.286V4a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z\"/><path d=\"M20 9a2 2 0 0 1 2 2v10.286a.71.71 0 0 1-1.212.502l-2.202-2.202A2 2 0 0 0 17.172 19H10a2 2 0 0 1-2-2v-1\"/>","MessageSquare":"<path d=\"M22 17a2 2 0 0 1-2 2H6.828a2 2 0 0 0-1.414.586l-2.202 2.202A.71.71 0 0 1 2 21.286V5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2z\"/>","TextQuote":"<path d=\"M17 5H3\"/><path d=\"M21 12H8\"/><path d=\"M21 19H8\"/><path d=\"M3 12v7\"/>","Info":"<circle cx=\"12\" cy=\"12\" r=\"10\"/><path d=\"M12 16v-4\"/><path d=\"M12 8h.01\"/>","Expand":"<path d=\"m15 15 6 6\"/><path d=\"m15 9 6-6\"/><path d=\"M21 16v5h-5\"/><path d=\"M21 8V3h-5\"/><path d=\"M3 16v5h5\"/><path d=\"m3 21 6-6\"/><path d=\"M3 8V3h5\"/><path d=\"M9 9 3 3\"/>","Building":"<path d=\"M12 10h.01\"/><path d=\"M12 14h.01\"/><path d=\"M12 6h.01\"/><path d=\"M16 10h.01\"/><path d=\"M16 14h.01\"/><path d=\"M16 6h.01\"/><path d=\"M8 10h.01\"/><path d=\"M8 14h.01\"/><path d=\"M8 6h.01\"/><path d=\"M9 22v-3a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v3\"/><rect x=\"4\" y=\"2\" width=\"16\" height=\"20\" rx=\"2\"/>","Truck":"<path d=\"M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2\"/><path d=\"M15 18H9\"/><path d=\"M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.624l-3.48-4.35A1 1 0 0 0 17.52 8H14\"/><circle cx=\"17\" cy=\"18\" r=\"2\"/><circle cx=\"7\" cy=\"18\" r=\"2\"/>","Focus":"<circle cx=\"12\" cy=\"12\" r=\"3\"/><path d=\"M3 7V5a2 2 0 0 1 2-2h2\"/><path d=\"M17 3h2a2 2 0 0 1 2 2v2\"/><path d=\"M21 17v2a2 2 0 0 1-2 2h-2\"/><path d=\"M7 21H5a2 2 0 0 1-2-2v-2\"/>","Box":"<path d=\"M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z\"/><path d=\"m3.3 7 8.7 5 8.7-5\"/><path d=\"M12 22V12\"/>","Route":"<circle cx=\"6\" cy=\"19\" r=\"3\"/><path d=\"M9 19h8.5a3.5 3.5 0 0 0 0-7h-11a3.5 3.5 0 0 1 0-7H15\"/><circle cx=\"18\" cy=\"5\" r=\"3\"/>","CircleUserRound":"<path d=\"M17.925 20.056a6 6 0 0 0-11.851.001\"/><circle cx=\"12\" cy=\"11\" r=\"4\"/><circle cx=\"12\" cy=\"12\" r=\"10\"/>","ChartNoAxesColumn":"<path d=\"M5 21v-6\"/><path d=\"M12 21V3\"/><path d=\"M19 21V9\"/>","ReceiptText":"<path d=\"M13 16H8\"/><path d=\"M14 8H8\"/><path d=\"M16 12H8\"/><path d=\"M4 3a1 1 0 0 1 1-1 1.3 1.3 0 0 1 .7.2l.933.6a1.3 1.3 0 0 0 1.4 0l.934-.6a1.3 1.3 0 0 1 1.4 0l.933.6a1.3 1.3 0 0 0 1.4 0l.933-.6a1.3 1.3 0 0 1 1.4 0l.934.6a1.3 1.3 0 0 0 1.4 0l.933-.6A1.3 1.3 0 0 1 19 2a1 1 0 0 1 1 1v18a1 1 0 0 1-1 1 1.3 1.3 0 0 1-.7-.2l-.933-.6a1.3 1.3 0 0 0-1.4 0l-.934.6a1.3 1.3 0 0 1-1.4 0l-.933-.6a1.3 1.3 0 0 0-1.4 0l-.933.6a1.3 1.3 0 0 1-1.4 0l-.934-.6a1.3 1.3 0 0 0-1.4 0l-.933.6a1.3 1.3 0 0 1-.7.2 1 1 0 0 1-1-1z\"/>","ClipboardCheck":"<rect width=\"8\" height=\"4\" x=\"8\" y=\"2\" rx=\"1\" ry=\"1\"/><path d=\"M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2\"/><path d=\"m9 14 2 2 4-4\"/>","SquareCheck":"<rect width=\"18\" height=\"18\" x=\"3\" y=\"3\" rx=\"2\"/><path d=\"m9 12 2 2 4-4\"/>","Send":"<path d=\"M14.536 21.686a.5.5 0 0 0 .937-.024l6.5-19a.496.496 0 0 0-.635-.635l-19 6.5a.5.5 0 0 0-.024.937l7.93 3.18a2 2 0 0 1 1.112 1.11z\"/><path d=\"m21.854 2.147-10.94 10.939\"/>","TrendingUp":"<path d=\"M16 7h6v6\"/><path d=\"m22 7-8.5 8.5-5-5L2 17\"/>","ScanSearch":"<path d=\"M3 7V5a2 2 0 0 1 2-2h2\"/><path d=\"M17 3h2a2 2 0 0 1 2 2v2\"/><path d=\"M21 17v2a2 2 0 0 1-2 2h-2\"/><path d=\"M7 21H5a2 2 0 0 1-2-2v-2\"/><circle cx=\"12\" cy=\"12\" r=\"3\"/><path d=\"m16 16-1.9-1.9\"/>","FileDown":"<path d=\"M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z\"/><path d=\"M14 2v5a1 1 0 0 0 1 1h5\"/><path d=\"M12 18v-6\"/><path d=\"m9 15 3 3 3-3\"/>","FileInput":"<path d=\"M4 11V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.706.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-1\"/><path d=\"M14 2v5a1 1 0 0 0 1 1h5\"/><path d=\"M2 15h10\"/><path d=\"m9 18 3-3-3-3\"/>","PictureInPicture":"<path d=\"M2 10h6V4\"/><path d=\"m2 4 6 6\"/><path d=\"M21 10V7a2 2 0 0 0-2-2h-7\"/><path d=\"M3 14v2a2 2 0 0 0 2 2h3\"/><rect x=\"12\" y=\"14\" width=\"10\" height=\"7\" rx=\"1\"/>","BadgeCheck":"<path d=\"M3.85 8.62a4 4 0 0 1 4.78-4.77 4 4 0 0 1 6.74 0 4 4 0 0 1 4.78 4.78 4 4 0 0 1 0 6.74 4 4 0 0 1-4.77 4.78 4 4 0 0 1-6.75 0 4 4 0 0 1-4.78-4.77 4 4 0 0 1 0-6.76Z\"/><path d=\"m9 12 2 2 4-4\"/>","NotebookPen":"<path d=\"M13.4 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-7.4\"/><path d=\"M2 6h4\"/><path d=\"M2 10h4\"/><path d=\"M2 14h4\"/><path d=\"M2 18h4\"/><path d=\"M21.378 5.626a1 1 0 1 0-3.004-3.004l-5.01 5.012a2 2 0 0 0-.506.854l-.837 2.87a.5.5 0 0 0 .62.62l2.87-.837a2 2 0 0 0 .854-.506z\"/>","NotebookTabs":"<path d=\"M2 6h4\"/><path d=\"M2 10h4\"/><path d=\"M2 14h4\"/><path d=\"M2 18h4\"/><rect width=\"16\" height=\"20\" x=\"4\" y=\"2\" rx=\"2\"/><path d=\"M15 2v20\"/><path d=\"M15 7h5\"/><path d=\"M15 12h5\"/><path d=\"M15 17h5\"/>","ListFilterPlus":"<path d=\"M12 5H2\"/><path d=\"M6 12h12\"/><path d=\"M9 19h6\"/><path d=\"M16 5h6\"/><path d=\"M19 8V2\"/>","Music2":"<circle cx=\"8\" cy=\"18\" r=\"4\"/><path d=\"M12 18V2l7 4\"/>","Ticket":"<path d=\"M2 9a3 3 0 0 1 0 6v2a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-2a3 3 0 0 1 0-6V7a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2Z\"/><path d=\"M13 5v2\"/><path d=\"M13 17v2\"/><path d=\"M13 11v2\"/>","TentTree":"<circle cx=\"4\" cy=\"4\" r=\"2\"/><path d=\"m14 5 3-3 3 3\"/><path d=\"m14 10 3-3 3 3\"/><path d=\"M17 14V2\"/><path d=\"M17 14H7l-5 8h20Z\"/><path d=\"M8 14v8\"/><path d=\"m9 14 5 8\"/>","Shapes":"<path d=\"M8.3 10a.7.7 0 0 1-.626-1.079L11.4 3a.7.7 0 0 1 1.198-.043L16.3 8.9a.7.7 0 0 1-.572 1.1Z\"/><rect x=\"3\" y=\"14\" width=\"7\" height=\"7\" rx=\"1\"/><circle cx=\"17.5\" cy=\"17.5\" r=\"3.5\"/>","ScrollText":"<path d=\"M15 12h-5\"/><path d=\"M15 8h-5\"/><path d=\"M19 17V5a2 2 0 0 0-2-2H4\"/><path d=\"M8 21h12a2 2 0 0 0 2-2v-1a1 1 0 0 0-1-1H11a1 1 0 0 0-1 1v1a2 2 0 1 1-4 0V5a2 2 0 1 0-4 0v2a1 1 0 0 0 1 1h3\"/>","FlagTriangleRight":"<path d=\"M6 22V2.8a.8.8 0 0 1 1.17-.71l11.38 5.69a.8.8 0 0 1 0 1.44L6 15.5\"/>","ChevronUp":"<path d=\"m18 15-6-6-6 6\"/>","Wind":"<path d=\"M12.8 19.6A2 2 0 1 0 14 16H2\"/><path d=\"M17.5 8a2.5 2.5 0 1 1 2 4H2\"/><path d=\"M9.8 4.4A2 2 0 1 1 11 8H2\"/>","MoveRight":"<path d=\"M18 8L22 12L18 16\"/><path d=\"M2 12H22\"/>","RotateCcw":"<path d=\"M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8\"/><path d=\"M3 3v5h5\"/>"};
const $=(s,r=document)=>r.querySelector(s), $$=(s,r=document)=>[...r.querySelectorAll(s)],uid=()=>crypto.randomUUID?.()||Date.now().toString(36)+Math.random().toString(36).slice(2);
const e=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])), num=v=>Number(v)||0, list=s=>String(s||'').split(',').map(x=>x.trim()).filter(Boolean), unique=a=>[...new Set(a.filter(Boolean))],safeUrl=s=>/^https?:\/\/[^\s]+$/i.test(s||'')?e(s):'',color=s=>/^#[0-9a-f]{6}$/i.test(s)?s:'#6555ea';
function ic(n,size=18,cls=''){return '<svg aria-hidden="true" class="i '+cls+'" width="'+size+'" height="'+size+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round">'+(icons[n]||icons.Circle)+'</svg>'}
const act=(a,d='')=>'data-a="'+a+'" data-d="'+e(d)+'"', btn=(a,t,i='',cls='btn',d='',extra='')=>'<button type="button" class="'+cls+'" '+act(a,d)+' '+extra+'>'+(i?ic(i):'')+e(t)+'</button>',ib=(a,i,title,d='',cls='icon',extra='')=>btn(a,'',i,cls,d,'title="'+e(title)+'" aria-label="'+e(title)+'" '+extra), opt=(v,sel,t=v)=>'<option value="'+e(v)+'" '+(String(v)===String(sel)?'selected':'')+'>'+e(t)+'</option>',opts=(arr,sel)=>arr.map(v=>opt(v,sel)).join(''), badge=(x,cls='')=>'<span class="badge '+cls+'">'+e(x)+'</span>',empty=(s,icon='Inbox')=>'<div class="empty">'+ic(icon,28)+e(s)+'</div>', divider='<span class="divider"></span>';
const local=Intl.DateTimeFormat().resolvedOptions().timeZone||'UTC',zones=unique([local,'UTC','Europe/Berlin','America/New_York','Asia/Tokyo','Asia/Dubai','America/Los_Angeles','Asia/Kolkata','Europe/Kyiv',...Intl.supportedValuesOf('timeZone')]);
const currencies=unique([...Intl.supportedValuesOf('currency'),...('XAU XAG XDR XPT XPD XCG ZWG SLE VED USN UYI UYW CLF BOV CHE CHW COU MXV XAD XBA XBB XBC XBD XSU XTS XUA XXX XAF XOF XPF CNH KZT'.split(' '))]).sort(), labels=new Intl.DisplayNames(['en'],{type:'currency'});
const pad=n=>String(n).padStart(2,'0'),iso=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate()),day=(n=0)=>{let d=new Date();d.setDate(d.getDate()+n);return iso(d)},diff=d=>Math.round((Date.parse(d?.slice(0,10))-Date.parse(day()))/86400000);
// Reuse Intl instances across rows and clock ticks. Conversion keys include the full
// local timestamp and zone so transitions between daylight and standard time stay distinct.
const formatters=new Map(),instantCache=new Map();
function formatter(key,make){
 if(!formatters.has(key)){
  if(formatters.size>=256)formatters.delete(formatters.keys().next().value);
  formatters.set(key,make())
 }
 return formatters.get(key)
}
function date(s,year=false){if(!s)return 'No date';let d=new Date(s.length===10?s+'T12:00':s);return isNaN(d)?'No date':formatter('date:'+!!year,()=>new Intl.DateTimeFormat('en-US',{month:'short',day:'numeric',...(year?{year:'numeric'}:{})})).format(d)}
function range(o){if(!o.start)return 'Dates open';if(!o.end||o.end===o.start)return date(o.start,true);return date(o.start,o.start.slice(0,4)!==o.end.slice(0,4))+' – '+(o.start.slice(0,7)===o.end.slice(0,7)?Number(o.end.slice(8))+', '+o.end.slice(0,4):date(o.end,true))}
function wall(ms,tz){const parts=Object.fromEntries(formatter('wall:'+tz,()=>new Intl.DateTimeFormat('en-CA',{timeZone:tz,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'})).formatToParts(new Date(ms)).map(x=>[x.type,x.value]));return parts.year+'-'+parts.month+'-'+parts.day+'T'+parts.hour+':'+parts.minute}
function instant(s,tz){if(!s)return NaN;const key=tz+'|'+s;if(instantCache.has(key))return instantCache.get(key);let t=Date.parse(s+'Z'),v=t;if(!isFinite(t))return NaN;for(let i=0;i<3;i++){let d=t-Date.parse(wall(v,tz)+'Z');if(!d)break;v+=d}if(instantCache.size>=16384)instantCache.delete(instantCache.keys().next().value);instantCache.set(key,v);return v}
function clock(ms,tz,seconds=false){return formatter('clock:'+!!seconds+':'+tz,()=>new Intl.DateTimeFormat('en-US',{timeZone:tz,hour:'2-digit',minute:'2-digit',...(seconds?{second:'2-digit'}:{}),hourCycle:'h23'})).format(new Date(ms))}
function due(s){let n=diff(s);return !s?'No date':n===0?'Today':n===1?'Tomorrow':date(s)}
const types=['people','venues','gear','schedule','expenses','income','tasks','notes','files'],singles={gear:'Equipment',people:'Person',venues:'Venue',schedule:'Schedule cue',expenses:'Expense',income:'Income',tasks:'Task',notes:'Note',files:'Image'},names={gear:'Equipment & Gear',people:'People & Roles',venues:'Venues & Rentals',schedule:'Schedule & Clocks',expenses:'Expenses',income:'Income',tasks:'Checklist',notes:'Notes & Awareness',files:'Files & Converter'},symbols={gear:'Box',overview:'LayoutDashboard',inbox:'Inbox',people:'Users',venues:'MapPin',schedule:'CalendarClock',budget:'Wallet',tasks:'SquareCheckBig',notes:'StickyNote',files:'FolderOpen',deck:'Presentation',expenses:'Receipt',income:'HandCoins'},baseNav={overview:'Overview',inbox:'Inbox & Sorter',people:names.people,venues:names.venues,gear:names.gear,schedule:names.schedule,budget:'Budget & Cash Flow',tasks:names.tasks,notes:names.notes,files:names.files,deck:'Client Deck'};
const modes=[
['Event & Production','Mountain','Venue, Catering, Production, Marketing, Travel, Staffing, Other','Confirm the venue,Approve catering quote,Finalize run of show,Check ticket sales,Send sponsor report',{}],
['Creator & Media','Aperture','Gear, Editing, Travel, Sponsorships, Talent, Production, Other','Draft creative brief,Build shot list,Book gear,Approve final edit,Publish release',{people:'Collabs & Talent',venues:'Studios & Rentals',schedule:'Release Schedule',tasks:'Shot List & Tasks'}],
['Organization & Service Business','Briefcase','Inventory, Staff, Rent, Operating costs, Marketing, Other','Confirm client scope,Assign staff,Review inventory,Update SOPs,Send invoices',{people:'Clients & Staff',venues:'Locations & Rentals',budget:'Budget & Invoices',tasks:'Checklist & SOPs'}],
['General / Personal Project','Leaf','Travel, Supplies, Services, Food, Other','Set project goals,Estimate costs,Collect resources,Review progress',{people:'People',venues:'Places & Rentals',tasks:'Tasks & Goals'}]];
const pStatuses=['Planning','Active','Completed','Archived'],pay=['Unpaid','Deposit Paid','Paid'],fund=['Expected','Confirmed','Received'],vStatuses=['Researching','Tour Booked','Shortlisted','Booked','Rejected'],cueStatuses=['Upcoming','In Progress','Done','Delayed'],kinds=['Note','Awareness Alert','Remark','Notation'],priority=['Low','Medium','High','Urgent'],swatches=['#6957e8','#39b99d','#fbac58','#5997f4','#c58af0','#f17e94','#7f92b0'];
function project(name,mode=0,base='USD'){return {id:uid(),name,mode,base,status:'Planning',tz:local,start:'',end:'',place:'',pin:false,categories:modes[mode][2],criteria:'',sites:[],clocks:[],tags:{},deck:{accent:'#6555ea',presenter:'',feedback:'',show:['Overview','Venues','Schedule','Milestones','Visuals','Public remarks','Total quote']},...Object.fromEntries(types.map(k=>[k,[]]))}}
function seed(){
const a=Object.assign(project('Aurora Summit'),{pin:true,status:'Active',start:day(18),end:day(20),place:'Lucerne, Switzerland',tz:'Europe/Zurich',clocks:['America/New_York'],criteria:'Lucerne, 240 guests, stage and lake access',tags:{Logistics:'#6857e6',Design:'#ce7395',Finance:'#228769'}});
let add=(k,x)=>a[k].push({id:uid(),tags:'',...x});
['Mia Chen','Ethan Brooks','Sofia Rossi','Noah Park','Amelia Reed','Lucas Martin','Alpine Hall','Linden Kitchen','Signal AV','Lake Shuttle','Birch Print','Aura Studio'].forEach((name,i)=>add('people',{name,role:['Producer','Logistics','Design lead','Stage manager','Partnerships','Photographer','Venue team','Catering','Production','Transport','Printing','Branding'][i],email:name.toLowerCase().replace(' ','.')+'@example.com',currency:'USD',status:i<6?'':i===6?'Paid':'Unpaid',amount:i<6?'':[8000,5000,3500,1000,400,850][i-6]}));
['Confirm final guest count','Review catering proposal','Send speaker welcome kits','Approve stage layout','Book airport transfers','Print event badges','Confirm volunteer shifts','Finalize run of show','Check venue accessibility','Set registration deadline','Launch website','Approve visual identity','Confirm venue','Reserve hotel rooms','Send invitations','Select production partner','Sign sponsor agreements','Approve ticket pricing','Review venue map','Plan seating zones','Set catering budget','Publish speaker lineup','Set ticket capacity','Book photographer','Review transport routes','Confirm session topics','Check AV equipment','Choose event theme','Create attendee survey','Prepare sponsor brief','Set project timeline','Define success measures'].forEach((name,i)=>add('tasks',{name,done:i>=8,milestone:[2,3,7,10,12,16].includes(i),due:day(i<8?[0,0,1,2,4,7,10,14][i]:-1),owner:a.people[[0,1,2,3,4][i%5]].name,phase:i<8?'Production':'Planning',priority:['High','Medium','High','Low','Medium'][i%5],tags:i===3?'Design':'Logistics'}));
add('venues',{name:'Alpine Hall',address:'Lakefront, Lucerne',capacity:300,status:'Booked',amount:8000,currency:'USD',active:true,platform:'Custom Site',contact:'Ethan Brooks',pros:'Stage, terrace and lake views',time:day(18)+'T08:00'});
add('venues',{name:'Lakeside Pavilion',address:'Lucerne',capacity:250,status:'Shortlisted',amount:6800,currency:'CHF',backup:true,platform:'Google Maps',cons:'External sound equipment required'});
[['Alpine Hall','Venue',8600,8000,'Paid'],['Lunch & refreshments','Catering',6400,4200,'Deposit Paid'],['Stage & sound','Production',4700,3200,'Deposit Paid'],['Campaign & signage','Marketing',3100,1850,'Paid'],['Local transfers','Travel',1200,1200,'Paid'],['Crew lodging','Travel',1000,0,'Unpaid']].forEach(([name,category,planned,actual,status],i)=>add('expenses',{name,category,planned,actual,status,currency:'USD',manual:null,paid:status==='Paid'?day(-3):'',due:[1,2].includes(i)?day(i-1):day(12),venueId:i===0?a.venues[0].id:'',tags:'Finance'}));
add('income',{name:'Summit passes',amount:22000,currency:'USD',status:'Received',paid:day(-4)});add('income',{name:'Partner sponsorship',amount:7500,currency:'CHF',manual:1.12,rateSource:'Sample quote',status:'Confirmed',due:day(7)});
[['Registration & coffee','08:30','09:30','Foyer'],['Welcome keynote','09:30','10:15','Main stage'],['Design panel','10:30','11:30','Main stage'],['Networking lunch','12:00','13:30','Terrace']].forEach(([name,s,f,location],i)=>add('schedule',{name,start:a.start+'T'+s,end:a.start+'T'+f,location,owner:a.people[i].name,status:'Upcoming'}));
[['Venue access','The loading dock on the east side opens at 07:00. Check in at reception.','Notation'],['Dietary requirements','Confirm separate serving utensils and allergy labels with Linden Kitchen.','Awareness Alert'],['Welcome reception','The client prefers an outdoor reception with a view of the lake.','Remark'],['Guest Wi-Fi','Network: Aurora Guest · Access cards at the welcome desk.','Note']].forEach(([name,body,kind],i)=>add('notes',{name,body,kind,pin:i!==2,ack:false,severity:i===1?'High':'Low',tags:'Logistics',public:i===2,updated:Date.now()}));
a.deck.quote=29500;seedOperations(a);Object.assign(a.expenses[3],{currency:'EUR',planned:2800,actual:1680,manual:1.10});
const b=Object.assign(project('Studio Launch',1),{pin:true,start:day(31),status:'Active',place:'Berlin, Germany'}),c=Object.assign(project('Team Retreat',3),{start:day(47),place:'Interlaken, Switzerland'});
for(let q of [b,c])q.tasks=list(modes[q.mode][3]).map(name=>({name,id:uid(),priority:'Medium',phase:'Planning'}));
return {projects:[a,b,c],blueprints:[],active:a.id,accent:'#6555e8',user:'My workspace',dark:false}
}
const key='sortflow.work.v1', readLocal=k=>{try{return JSON.parse(localStorage.getItem(k))}catch{return null}};
const priorWorkspace=readLocal(key);
let state=session.demo?{...seed(),dark:document.documentElement.classList.contains('dark')}:priorWorkspace||{projects:[],blueprints:[],active:'',accent:'#6555e8',user:session.user.email.split('@')[0],dark:document.documentElement.classList.contains('dark')},fx=readLocal('sortflow.fx')||{rates:{USD:1}},past=[],future=[],page='overview',filter={},scopeAll=false,toastTimer,light=false,live=false,drafts={},reviews=[],slide=0,converted='',fileMode='vault',sortMeta='',dirty=false;
const blankContext=project('',3),p=()=>state.projects.find(x=>x.id===state.active)||state.projects[0]||blankContext,navs=q=>({...baseNav,...modes[q.mode][4],...q.nav}), get=(k,id,q=p())=>types.includes(k)?q[k]?.find(z=>z.id===id):null, ref=(k,x)=>k+':'+x.id;
function toast(message){clearTimeout(toastTimer);$('#toast').hidden=false;$('#toast').textContent=message;toastTimer=setTimeout(()=>$('#toast').hidden=true,3800)}
const settled=x=>x.status==='Paid'||x.status==='Received',rate=(from,to,q=p())=>{
 if(from===to)return 1;
 const quote=c=>c===q.base?1:num(q.overrides?.[c])||fx.rates[q.base]/fx.rates[c];
 const r=quote(from)/quote(to);
 return Number.isFinite(r)&&r>0?r:fx.rates[to]/fx.rates[from]||null
};
function lockValue(q,x){
 if(!x.lock)return null;
 const {base,rate:r,cross}=x.lock;
 if(q.base===base)return r;
 if(q.base===x.currency)return 1;
 if(x.lock.byBase?.[q.base]>0)return x.lock.byBase[q.base];
 const mult=cross?.[q.base]/cross?.[base]||rate(base,q.base,q);
 if(!mult)return null;
 (x.lock.byBase??={})[q.base]=r*mult;
 return r*mult
}
function revalue(q){for(let k of ['expenses','income','people','venues','gear'])for(let x of q[k]){
x.currency=x.currency||q.base;
let r=x.currency===q.base?1:(x.manual>0?Number(x.manual):rate(x.currency,q.base,q));
if(x.currency!==q.base&&!x.manual&&!q.overrides?.[x.currency]&&!settled(x)){
 if(r&&fx.date)x.lastMarket={currency:x.currency,base:q.base,rate:r,date:fx.date};
 else if(!r&&x.lastMarket?.base===q.base&&x.lastMarket?.currency===x.currency&&Number.isFinite(x.lastMarket.rate)&&x.lastMarket.rate>0)r=x.lastMarket.rate
}
if(x.currencyMissing)r=null;
if(!settled(x)||x.currencyMissing)delete x.lock;
if(settled(x)&&!x.lock&&r)x.lock={rate:r,currency:x.currency,base:q.base,time:Date.now(),cross:Object.fromEntries(currencies.filter(c=>fx.rates[c]).map(c=>[c,fx.rates[c]]))};
if(x.lock)r=lockValue(q,x);
x.rate=r;x.base=q.base;x.baseAmount=r?Math.round(num(k==='expenses'?x.actual:k==='gear'?gearCost(x):x.amount)*r*1e8)/1e8:null;
if(k==='expenses')x.basePlanned=r?num(x.planned)*r:null;
if(k==='income'){x.basePlanned=x.baseAmount;x.baseActual=r?(settled(x)?x.baseAmount:0):null}
if(k==='people')x.baseQuote=r?personPrice(x)*r:null;
}}
let reviewStore={},metaStore={},cachedRadar=null,radarMinute=0;
function historyState(){return JSON.stringify({state,drafts,reviewStore,metaStore})}
function keepDrafts(){
 try{localStorage.setItem('sortflow.drafts',JSON.stringify(drafts));localStorage.setItem('sortflow.review',JSON.stringify({reviewStore,metaStore}))}
 catch{dirty=true;toast('Draft storage unavailable. Export a backup before closing.');let label=$('#saved');if(label)label.textContent='Unsaved'}
}
function save(){
 cachedRadar=null;state.projects.forEach(revalue);
 try{localStorage.setItem(key,JSON.stringify(state));dirty=unsavedConversions.size>0;keepDrafts()}
 catch{dirty=true;toast('Storage is full or unavailable. Export a backup before closing.')}
}
function change(fn,message=''){
 const before=historyState();fn();save();
 if(historyState()!==before){past.push(before);if(past.length>25)past.shift();future=[]}
 render();if(message&&!dirty)toast(message)
}
function travel(back){
 let a=back?past:future,b=back?future:past;if(!a.length)return;
 b.push(historyState());({state,drafts,reviewStore,metaStore}=JSON.parse(a.pop()));
 reviews=reviewStore[p().id]||[];sortMeta=metaStore[p().id]||'';filter={};closeModal();save();render();
 if(!dirty)toast(back?'Undone':'Redone')
}
function money(n,c=p().base,exact=false){if(n==null)return 'Rate needed';const whole=!exact&&Number.isInteger(+n);return formatter('money:'+c+':'+whole,()=>new Intl.NumberFormat('en-US',{style:'currency',currency:c,currencyDisplay:'narrowSymbol',...(whole?{maximumFractionDigits:0}:{})})).format(num(n))}
function totals(q=p()){let planned=0,spent=0,income=0,received=0,cats=new Map(),missing=false;
for(let x of q.expenses){let c=x.category||'Other',a=cats.get(c)||{name:c,spent:0,planned:0};a.spent+=num(x.baseAmount);a.planned+=num(x.basePlanned);cats.set(c,a);spent+=num(x.baseAmount);planned+=num(x.basePlanned);missing||=!x.rate}
for(let x of q.income){income+=num(x.baseAmount);if(settled(x))received+=num(x.baseAmount);missing||=!x.rate}
return {planned,spent,income,received,cats:[...cats.values()].sort((a,b)=>b.spent-a.spent),missing}}
async function refreshFx(manual=false){
if(manual)toast('Refreshing exchange rates…');
for(const host of ['https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/usd.json','https://latest.currency-api.pages.dev/v1/currencies/usd.json'])try{
let r=await (await fetch(host,{signal:AbortSignal.timeout(6000)})).json();if(!r.usd?.eur||r.usd.usd!==1||!/^\d{4}-\d\d-\d\d$/.test(r.date)||fx.date&&fx.date>r.date)continue;
fx={rates:Object.fromEntries(Object.entries(r.usd).filter(([k,v])=>currencies.includes(k.toUpperCase())&&Number.isFinite(v)&&v>0).map(([k,v])=>[k.toUpperCase(),v])),date:r.date,fetched:Date.now()};try{localStorage.setItem('sortflow.fx',JSON.stringify(fx))}catch{}
save();if(!$('#modal').open&&!['inbox','files','deck','venues'].includes(page)&&!document.activeElement?.matches('input,textarea,select'))render();if(manual)toast('Exchange rates updated.');return
}catch{}
if(manual)toast(fx.date?'Rate service unreachable. Kept cached rates.':'Rate service unreachable. Set a manual rate for foreign items.')}
function radar(){
 const now=Date.now(),minute=Math.floor(now/60000);
 const fingerprint=JSON.stringify(state.projects.map(q=>[q.id,q.start,q.startTime,q.end,q.endTime,q.status,q.tz,q.name,q.base,
  q.schedule.map(x=>[x.id,x.start,x.end,x.owner,x.location]),
  q.people.map(x=>[x.id,x.name,x.time,x.until,x.unbooked,x.email,x.phone]),
  q.venues.map(x=>[x.id,x.name,x.time,x.until,x.active,x.status,x.url]),
  q.tasks.map(x=>[x.id,x.name,x.due,x.done]),...[q.expenses,q.income].map(rows=>rows.map(x=>[x.name,x.id,x.due,x.dueTime,x.status,x.baseAmount,x.basePlanned,x.category,x.deadlineType,x.rate]))]));if(cachedRadar&&radarMinute===minute&&cachedRadar.key===fingerprint)return cachedRadar;
 const all=[],seen=new Set(),add=(q,text,sub,t='overview',x=null,urgent=false)=>{
  const to=x?ref(t,x):t,token=[q.id,text,sub,to].join('|');
  if(!seen.has(token)){seen.add(token);all.push({qid:q.id,text,sub,to,urgent})}
 };
 const keyOf=s=>String(s||'').trim().toLowerCase().replace(/\s+/g,' '),overlap=(a,b)=>a[0]<b[1]&&a[1]>b[0];
 const projects=state.projects.map(q=>{
  let spans=[],bookings=[],byKey=new Map(),start=instant(q.start?q.start+'T'+(q.startTime||'00:00'):'',q.tz),end=instant(q.start?(q.end||q.start)+'T'+(q.endTime||'23:59'):'',q.tz)+(q.endTime?0:60000);
  if(start<end)spans.push([start,end]);
  const reserve=(name,period,kind,x,identifiers=[])=>{
   if(!name||!period||!(period[0]<period[1]))return;
   const keys=unique([name,...identifiers].map(keyOf));
   const entry={name,period,kind,x,keys,order:bookings.length};
   bookings.push(entry);
   for(const key of keys){
    if(!byKey.has(key))byKey.set(key,[]);
    byKey.get(key).push(entry)
   }
  };
  for(let x of q.schedule){
   let span=[instant(x.start,q.tz),instant(x.end,q.tz)];if(!(span[0]<span[1]))continue;
   if(!q.start||span[0]<start||span[1]>end)spans.push(span);
   for(let owner of list(x.owner))reserve(owner,span,'schedule',x);
   reserve(x.location,span,'schedule',x)
  }
  let fallback=spans.slice();
  for(let k of ['people','venues'])for(let x of q[k]){
   if(k==='venues'&&!x.active&&x.status!=='Booked')continue;
   if(k==='people'&&x.unbooked)continue;
   let a=instant(x.time,q.tz),b=instant(x.until,q.tz);
   let times=Number.isFinite(a)?[[a,b>a?b:end>a?end:a+3600000]]:fallback;
   const ids=k==='people'?[x.email,String(x.phone||'').replace(/\D/g,'')]:[x.url];
   if(x.name&&times!==fallback)spans.push(times[0]);
   for(let span of times)reserve(x.name,span,k,x,ids)
  }
  let today=wall(now,q.tz).slice(0,10);
  for(let x of q.tasks)if(x.due&&!x.done&&x.due<today)add(q,x.name,'Task overdue · '+date(x.due,true),'tasks',x,true);
  for(let k of ['expenses','income'])for(let x of q[k])if(!settled(x)&&x.due){
   let delta=instant(x.due+'T'+(x.dueTime||'23:59'),q.tz)-now;
   if(delta<=172800000)add(q,x.name,(delta<0?'Overdue':x.deadlineType==='Deposit'?'Deposit due':x.status==='Deposit Paid'?'Balance due':'Payment due')+' · '+date(x.due)+' '+(x.dueTime||'23:59')+' '+q.tz,k,x,delta<0)
  }
  const t=totals(q);for(let c of t.cats)if(c.spent-c.planned>.005)add(q,c.name+' over budget',money(c.spent-c.planned,q.base)+' above plan','budget',null,true);
  if(t.missing)add(q,'Exchange rate needed','Some entries are excluded from totals.','budget',null,true);
  // Merge only for project-level overlap tests. Booking windows remain exact.
  const windows=[];
  for(const span of spans.sort((a,b)=>a[0]-b[0])){
   const last=windows.at(-1);
   if(last&&span[0]<=last[1])last[1]=Math.max(last[1],span[1]);
   else windows.push([...span])
  }
  return {q,windows,bookings,byKey}
 });
 for(let i=0;i<projects.length;i++)for(let j=i+1;j<projects.length;j++){
  const a=projects[i],b=projects[j];
  let l=0,r=0;
  while(l<a.windows.length&&r<b.windows.length&&!overlap(a.windows[l],b.windows[r])){
   if(a.windows[l][1]<=b.windows[r][0])l++;else r++
  }
  if(l===a.windows.length||r===b.windows.length)continue;
  for(let [left,right] of [[a,b],[b,a]]){
   add(left.q,'Overlaps with '+right.q.name,'Shared project or booking time','schedule');
   const flagged=new Set();
   for(let u of left.bookings){
    const name=keyOf(u.name);
    if(flagged.has(name))continue;
    // Keep the first matching booking in original order across name, email, phone and URL.
    let v;
    for(const key of u.keys){
     const rows=right.byKey.get(key);
     if(!rows)continue;
     for(const candidate of rows){
      if(v&&candidate.order>=v.order)break;
      if(overlap(u.period,candidate.period)){v=candidate;break}
     }
    }
    if(!v)continue;
    flagged.add(name);let s=wall(Math.max(u.period[0],v.period[0]),left.q.tz);
    add(left.q,u.name+' is double-booked','Also in '+right.q.name+' · '+date(s)+' '+s.slice(11)+' '+left.q.tz,u.kind,u.x,true)
   }
  }
 }
 radarMinute=minute;Object.defineProperty(all,'key',{value:fingerprint});cachedRadar=all;return all
}

function landscape(){return './mountains.jpg'}
function initials(s){return String(s||'?').trim().split(/\s+/).slice(0,2).map(x=>x[0]).join('').toUpperCase()}
function avatar(n,i){return '<span title="'+e(n)+'" class="avatar av'+(i??[...n].reduce((r,x)=>r+x.charCodeAt(0),0))%6+'">'+e(initials(n))+'</span>'}
function tile(n,tone='purple',size=18){return '<span class="tile '+tone+'">'+ic(n,size)+'</span>'}
const logo='<div class="brand"><svg viewBox="0 0 36 36" width="36" height="36" aria-hidden="true"><path fill="currentColor" d="M2 12.5 15.8 4a5 5 0 0 1 4.4-.2L34 11.6l-7.9 4.7L18 12 9.4 17z"/><path fill="currentColor" d="M2 20.7 18 11.4l7.5 4.4-16 9.3z" opacity=".72"/><path fill="currentColor" d="m2 20.6 7.5-4.3 8.5 4.9 8.7-5 7.5 4.3-14 8.4a4.8 4.8 0 0 1-4.5 0Z" transform="translate(0 3)"/></svg>SortFlow</div>';
function projectIcon(q){return tile(modes[q.mode][1],['purple','orange','blue','teal'][q.mode],17)}
function rail(alerts=radar()){
 let q=p(),n=alerts.length;
 let rows=Object.entries(navs(q)).map(([k,t])=>'<button class="nav '+(page===k?'active':'')+'" '+act('go',k)+' '+(page===k?'aria-current="page"':'')+'>'+ic(symbols[k],19)+'<span>'+e(t)+'</span>'+(k==='inbox'&&drafts[q.id]?'<b class="tail count">'+(reviewStore[q.id]?.length||1)+'</b>':'')+'</button>').join('');
 return logo+'<div class="sidebody"><div class="projgroup"><div class="sidecap">Current project'+ib('newProject','Plus','New project')+'</div><button class="nav shortcut current" data-a="projectMenu">'+projectIcon(q)+'<span class="clip">'+e(q.name)+'</span>'+ic('Ellipsis',17,'tail')+'</button></div><nav class="workspace" aria-label="Workspace"><div class="sidecap">Workspace</div>'+rows+'</nav><div class="sidefoot">'+btn('gaps','Missing info','ScanSearch','nav')+'<button class="nav" data-a="radar">'+ic('Radar')+'Risk radar<b class="tail count" data-alerts>'+n+'</b></button>'+btn('projects','All projects','LayoutGrid','nav')+btn('settings','Settings','Settings','nav')+'</div></div>'
}
function projectBar(alerts=radar()){
 let sorted=state.projects.slice().sort((a,b)=>num(b.last)-num(a.last)),pinned=sorted.filter(x=>x.pin),recent=unique([p(),...sorted]).filter(x=>!x.pin),counts=new Map();
 for(const row of alerts)counts.set(row.qid,(counts.get(row.qid)||0)+1);
 const group=(title,items,icon)=>items.length?'<span class="groupLabel">'+title+'</span>'+items.map(x=>{
  let count=counts.get(x.id)||0;
  return '<button class="pill '+(x===p()?'on':'')+'" '+act('switch',x.id)+'>'+ic(icon,14)+'<span class="clip">'+e(x.name)+'</span>'+(count?'<b title="Project alerts" class="warnCount">'+count+'</b>':'')+'</button>'
 }).join(''):'';
 return '<nav class="mobileSwitch" aria-label="Project switcher">'+btn('projects','All projects','LayoutGrid','pill')+group('Pinned',pinned,'Pin')+group('Recent',recent,'History')+btn('newProject','New project','Plus','pill')+'</nav>'
}
function headerBar(alerts=radar()){return ib('nav','Menu','Menu','','icon mobile','aria-controls="rail" aria-expanded="'+document.body.classList.contains('navOpen')+'"')+'<div class="search">'+ic('Search',19)+'<input id="query" aria-controls="popup" aria-label="Search '+(scopeAll?'all projects':'this project')+'" placeholder="Search '+(scopeAll?'all projects':'this project')+'…" autocomplete="off"><button data-a="scope" class="scope" title="Change search scope">'+(scopeAll?'All projects':'This project')+ic('ChevronDown',14)+'</button></div><div class="toptools">'+btn('guide','Quick Guide','BookOpen','btn guidebtn')+'<span id="saved" title="Stored in this browser on this device" role="status">'+ic(dirty?'CircleAlert':'Save',17)+(dirty?'Unsaved':session.demo?'Demo':'Saved locally')+'</span><div class="history">'+ib('undo','Undo2','Undo','','icon',past.length?'':'disabled')+ib('redo','Redo2','Redo','','icon',future.length?'':'disabled')+'</div>'+ib('theme',state.dark?'Sun':'Moon','Toggle theme','','icon theme')+'<button class="primary btn add" data-a="add" aria-controls="popup" aria-expanded="false">'+ic('Plus',19)+'Add'+ic('ChevronDown',15)+'</button><button class="profile" data-a="settings" aria-label="Workspace settings" title="Workspace settings">'+e(initials(state.user))+'</button></div>'+projectBar(alerts)+accountTools()}
function bar(n,col){return '<div class="meter"><div style="width:'+Math.min(100,Math.max(0,n))+'%;background:'+col+'"></div></div>'}
function panelHead(t,a='',link='View all',i=''){return '<div class="panelhead"><h2>'+(i?ic(i,20):'')+e(t)+'</h2>'+(a?btn('go',link,'','link',a,link==='View all'?'aria-label="View all '+e(navs(p())[a])+'"':''):'')+'</div>'}
function taskRow(x,mini=true){let cls=x.done?'done':'';return '<div class="taskrow '+cls+'"><input class="check" type="checkbox" aria-label="Complete '+e(x.name)+'" '+act('done',x.id)+(x.done?' checked':'')+'><button class="textAction" '+act('edit',ref('tasks',x))+'><strong>'+e(x.name)+'</strong>'+(!mini?'<small>'+e([x.phase,x.owner,x.tags].filter(Boolean).join(' · '))+'</small>':'')+'</button><span class="flag '+e(x.priority)+'" title="'+e(x.priority||'Medium')+' priority">'+ic('Flag',15)+'</span>'+(x.owner?avatar(x.owner,Math.max(0,p().people.findIndex(y=>y.name===x.owner))):'<span class="avatar">'+ic('UserRound',14)+'</span>')+'<span class="due '+(!x.done&&diff(x.due)<=0?'hot':'')+'">'+e(due(x.due))+'</span></div>'}
function donut(t){let data=t.cats.filter(x=>x.spent>0);if(!data.length)return empty('Add actual expenses to see a breakdown.','ChartPie');
if(data.length>5)data=[...data.slice(0,4),{name:'Remaining',spent:data.slice(4).reduce((a,b)=>a+b.spent,0)}];
let start=0,svg=data.map((x,i)=>{let pct=x.spent/t.spent*100,gap=data.length===1?0:Math.min(.65,pct*.25),s='<circle cx="60" cy="60" r="51" pathLength="100" fill="none" stroke="'+swatches[i]+'" stroke-width="14" stroke-dasharray="'+(pct-gap)+' '+(100-pct+gap)+'" stroke-dashoffset="'+(-start)+'"><title>'+e(x.name+' '+money(x.spent))+'</title></circle>';start+=pct;return s}).join('');
return '<div class="breakdown"><div class="donut"><svg viewBox="0 0 120 120">'+svg+'</svg><div><span>Total spent</span><strong>'+e(money(t.spent))+'</strong></div></div><div class="legend">'+data.map((x,i)=>'<div><i style="background:'+swatches[i]+'"></i><span>'+e(x.name)+'</span><b>'+money(x.spent)+'</b></div>').join('')+'</div></div>'}
function overview(allAlerts=radar()){
let q=p(),t=totals(),spent=Math.round(t.spent/(t.planned||1)*100),done=q.tasks.filter(x=>x.done).length,total=q.tasks.length,pc=Math.round(done/(total||1)*100),people=q.people,alerts=allAlerts.filter(x=>x.qid===q.id),n=diff(q.start),pending=q.tasks.filter(x=>!x.done).sort((a,b)=>(a.due||'z').localeCompare(b.due||'z')),notes=q.notes.filter(x=>x.pin);
function metric(a,i,tone,title,v,detail,extra=''){return '<button class="card metric" '+act(a==='radar'?'radar':'go',a)+'><div class="metlabel">'+tile(i,tone)+title+'</div><div class="metval">'+v+'</div><div class="metfoot">'+detail+'</div>'+extra+'</button>'}
return '<section class="hero" style="--art:url('+landscape()+')"><div class="heroinfo"><div class="kicker">'+ic('Layers',16)+e(modes[q.mode][0])+'<span class="status '+q.status+'">'+e(q.status)+'</span></div><h1>'+e(q.name)+ib('pinProject','Star',q.pin?'Unpin project':'Pin project',q.id,'icon favorite '+(q.pin?'gold':''))+'</h1><div class="meta"><span>'+ic('CalendarDays',17)+e(range(q))+'</span>'+(q.place?divider+'<span>'+ic('MapPin',17)+e(q.place)+'</span>':'')+'</div>'+(q.demo?btn('demoSort',drafts[q.id]?.trim()?'Resume inbox':'Sort '+sample().split('\n').length+' sample lines','Wand2','btn demoSort'):'')+'</div>'+ib('projectMenu','Ellipsis','Project options','','heroMore icon')+(q.start?'<button class="days" data-a="go" data-d="schedule">'+ic('Clock3',15)+(n>0?n+' day'+(n===1?'':'s')+' to go':diff(q.end||q.start)>=0?'Happening now':'Ended')+'</button>':'')+'</section>'+
'<div class="metrics">'+metric('budget','Wallet','purple','Budget spent',money(t.spent),'<span>'+(t.missing?'Rate needed':'of '+money(t.planned))+'</span><b>'+spent+'%</b>',bar(spent,'var(--accent)'))+
metric('tasks','CircleCheck','teal','Tasks completed',done+' <span>/ '+total+'</span>','<span>'+(total-done)+' remaining</span><b>'+pc+'%</b>',bar(pc,'#30b691'))+
metric('people','Users','blue','People & roles',people.length,'<div class="stack">'+people.slice(0,5).map((x,i)=>avatar(x.name,i)).join('')+(people.length>5?'<span class="avatar">+'+(people.length-5)+'</span>':people.length?'':'Add a contact')+'</div>')+
metric('radar','Radar','orange','Risk radar',alerts.length+' <span class="unit">'+(alerts.length===1?'alert':'alerts')+'</span>','<span class="review">'+(alerts.length?'Review alerts':'All clear')+ic('ChevronRight',15)+'</span>','<div class="radarart">'+ic('Radar',94)+'</div>')+'</div>'+
'<div class="dashboard"><section class="card cardpad todos">'+panelHead('Upcoming tasks','tasks')+(pending.length?pending.slice(0,5).map(x=>taskRow(x)).join(''):empty('You’re caught up.','CheckCheck'))+'</section><section class="card cardpad budgetcard">'+panelHead('Budget breakdown','budget','View budget')+donut(t)+'</section><section class="card cardpad">'+panelHead('Schedule & clocks','schedule','View schedule')+clocks(true)+q.schedule.filter(x=>x.start&&x.status!=='Done').sort((a,b)=>a.start.localeCompare(b.start)).slice(0,2).map(x=>'<button class="line" '+act('edit',ref('schedule',x))+'>'+ic('CalendarClock')+e(x.name)+'<span class="muted tail">'+date(x.start)+' · '+x.start.slice(11)+'</span></button>').join('')+'</section><section class="card cardpad">'+panelHead('Pinned notes','notes')+(notes.length?notes.slice(0,3).map(x=>'<button class="line" '+act('edit',ref('notes',x))+'>'+noteIcon(x)+e(x.name)+ic('ChevronRight',16,'tail')+'</button>').join(''):empty('Pin a note for quick access.','Pin'))+'</section></div>'}


let onSave=null;
function modal(title,body,saveFn=null,label='Save',size='',extra=''){
let m=$('#modal');onSave=saveFn;m.className=size;m.innerHTML='<form id="form"><div class="modalhead"><h2 id="modal-heading">'+e(title)+'</h2>'+ib('close','X','Close')+'</div><div class="modalbody">'+body+'</div>'+(saveFn?'<div class="modalfoot">'+extra+'<span class="tail"></span>'+btn('close','Cancel')+'<button class="btn primary" type="submit">'+e(label)+'</button></div>':'')+'</form>';if(!m.open)m.showModal();m.scrollTop=0;$('.modalbody',m).scrollTop=0;($('[autofocus]',m)||$('input:not([type=checkbox])',m))?.focus()}
function closeModal(){onSave=null;$('#modal').close();$('#modal').innerHTML=''}
function field(label,key,v='',type='text',extra='',wide=false){
let attr='name="'+e(key)+'" '+extra,body='',sel=Array.isArray(type);
if(type==='checkbox')return '<label class="checklabel"><input type="checkbox" '+attr+(v?' checked':'')+'>'+e(label)+'</label>';
if(sel)body='<select '+attr+'>'+type.map(y=>Array.isArray(y)?opt(y[0],v,y[1]):opt(y,v)).join('')+'</select>';
else if(type==='area')body='<textarea '+attr+'>'+e(v)+'</textarea>';
else if(type==='currency'||type==='zone')body='<input list="'+type+'list" '+attr+' value="'+e(v)+'" required autocomplete="off" '+(type==='currency'?'pattern="[A-Za-z]{3}" title="Search by code or currency name, then select the three-letter code"':'')+'>';
else body='<input type="'+type+'" '+attr+' value="'+e(v)+'" '+(type==='number'?'min="0" step="any"':'')+'>';
return '<label class="field '+(wide?'wide':'')+'">'+e(label)+body+'</label>'}
const formgrid=s=>'<div class="formgrid">'+s+'</div>',inputs=(o,defs)=>defs.map(([k,t,type='text',v='',attr='',w=false])=>field(t,k,o[k]??v,type,attr,w)).join(''),datalists=()=>'<datalist id="currencylist">'+currencies.map(x=>'<option value="'+x+'">'+e(labels.of(x))+'</option>').join('')+'</datalist><datalist id="zonelist">'+opts(zones)+'</datalist><datalist id="owners">'+opts(p().people.map(x=>x.name))+'</datalist><datalist id="categories">'+opts(list(p().categories))+'</datalist>';
function validWall(s,tz){return !!s&&Number.isFinite(instant(s,tz))&&wall(instant(s,tz),tz)===s}
function validZone(t){try{new Intl.DateTimeFormat('en',{timeZone:t});return true}catch{return false}}
function validateMoney(d){if(d.currency){d.currency=d.currency.toUpperCase();if(!currencies.includes(d.currency))return 'Choose an ISO currency code.';if(d.manual&&(!isFinite(+d.manual)||!(+d.manual>0)))return 'Enter a positive exchange rate.';if(settled(d)&&!d.manual&&!rate(d.currency,p().base)&&!d.lock)return 'Enter a manual rate before recording a payment.'}return ''}
function chooseLink(){return [['','No link'],...['people','venues','gear','expenses','income','tasks','schedule','notes'].flatMap(k=>p()[k].map(x=>[ref(k,x),singles[k]+' · '+x.name]))]}
function edit(k,id,init={},reviewIndex=null){
let actualChosen=false;
let q=p(),old=get(k,id),o=old||init,isReview=reviewIndex!==null,fields=[],extra='',currency=['currency','Original currency','currency',q.base],payment=['status','Payment status',pay],dueField=['due','Due date','date'],deadline=['dueTime','Due time · '+q.tz,'time'],amt=(key='amount',name='Amount')=>[key,name,'number'],unlinked=o.owner&&!person(o),owner=['ownerId','Assigned person',[...ownerOptions(),...(unlinked?[['__retain__',o.owner+' · imported']]:[])],person(o)?.id||(unlinked?'__retain__':'')],link=['link','Linked record',chooseLink()],manual=['manual','Manual rate · 1 original in '+q.base,'number','','placeholder="Automatic"'];
switch(k){
case 'gear':fields=[['needed','Quantity needed','number',1,'required'],['ready','Ready','number',0,'required'],['sourceType','Source',gearSources],['status','Status',gearStates],owner,['storage','Storage location'],amt('amount','Cost per unit'),currency,manual,['deviceType','Device type',deviceTypes],['deviceId','Device ID'],['channel','Channel'],['callSign','Call sign'],['devicePhone','Phone number','tel'],['tested','Pre-event tested','checkbox'],['returned','Post-event returned','checkbox'],['outTime','Time out','time'],['outInitials','Initials out'],['inTime','Time in','time'],['inInitials','Initials in'],['condition','Condition notes'],['body','Notes','area','','',true]];break;
case 'people':fields=[['preset','Role preset',roles,roles.includes(o.role)?o.role:o.role?'Custom':'Staff/Crew'],['role','Custom role or title'],['leadId','Reports to / team lead',ownerOptions(o.id,'No lead')],['rateType','Rate type',ratesBy],['units','Hours or days','number',1],['shift','Shift'],['liveStatus','Live status',arrival],['visibility','Visibility',visibilityLevels],['time','Booking starts','datetime-local'],['until','Booking ends','datetime-local'],['unbooked','Contact only · no booking','checkbox'],['email','Email','email'],['phone','Phone','tel'],['backup','Backup contact'],amt('amount','Fixed quote or unit rate'),currency,['status','Payment status',['',...pay]],manual,['body','Internal notes','area','','',true]];break;
case 'venues':fields=[['address','Address or area'],['time','Rental starts','datetime-local'],['until','Rental ends','datetime-local'],['url','Venue link','url','','placeholder="https://"'],['platform','Platform',['Google Maps','2GIS','Custom Site'],'Custom Site'],amt('amount','Rental price'),currency,['capacity','Capacity','number'],['contact','Contact person'],['status','Status',vStatuses],manual,['specs','Specifications'],['pros','Pros'],['cons','Cons'],['planB','Alternative option'],['backup','Plan B / Backup','checkbox']];break;
case 'schedule':fields=[['start','Start · '+q.tz,'datetime-local',(q.start||day())+'T09:00','required'],['end','End · '+q.tz,'datetime-local',(q.start||day())+'T10:00','required'],owner,['staffRole','Role override'],['location','Location'],['comms','Comms override'],['status','Status',cueStatuses],['body','Internal remarks','area','','',true]];break;
case 'expenses':fields=[['entryType','Entry type',entryTypes],owner,['approval','Approval',approvalStates],['invoice','Invoice / receipt #'],['method','Payment method'],['category','Category','text',list(q.categories)[0],'list="categories" required'],currency,amt('planned','Planned amount'),amt('actual','Actual amount'),payment,dueField,deadline,['deadlineType','Payment type',['Payment','Deposit','Balance']],['paid','Paid date','date'],manual,['receipt','Receipt from vault',[['','No receipt'],...q.files.map(f=>[f.id,f.name])]],['receiptFile','Attach a receipt image','file','','accept="image/*"']];break;
case 'income':fields=[['category','Category','text','Funding','list="categories"'],owner,['approval','Approval',approvalStates],['invoice','Invoice / receipt #'],['method','Payment method'],amt(),currency,['status','Status',fund],dueField,deadline,['paid','Received date','date'],manual];break;
case 'tasks':fields=[owner,['phase','Phase','text','Planning'],dueField,['priority','Priority',priority,'Medium'],['done','Completed','checkbox'],['milestone','Show as client milestone','checkbox']];break;
case 'notes':fields=[['kind','Type',kinds],['severity','Severity',priority,'Low'],['body','Details','area','','',true],['checks','Checklist · one item per line','area','','placeholder="Check venue access&#10;Review seating" ',true],link,['pin','Pin to quick reference','checkbox'],['ack','Acknowledged','checkbox'],['public','Approved for client remarks','checkbox']];extra=(o.history||[]).length?'<details><summary>Edit history</summary>'+o.history.slice().reverse().map((v,i)=>'<p class="historyitem"><small>'+e(new Date(v.time).toLocaleString())+'</small><br>'+e(v.text)+(v.version?'<br>'+btn('restoreNote','Restore this version','History','link',o.id+':'+(o.history.length-1-i)):'')+'</p>').join('')+'</details>':'';break;
case 'files':fields=[['tag','Image type',['Venue','Receipt','Floor Plan','Reference','Slide']],link,['body','Caption','area','','',true],['include','Include in client deck','checkbox']];break;
}
let body=field(k==='tasks'?'Task':k==='income'?'Source':k==='expenses'?'Item':k==='notes'?'Title':'Name','name',o.name,'text','required autofocus maxlength="180"',true)+inputs(o,fields)+field('Tags · comma separated','tags',o.tags,'text','','true')+'<div class="wide actions">'+Object.entries(q.tags).map(([t,c])=>btn('useTag',t,'Plus','pill',t,'style="color:'+color(c)+'"')).join('')+'</div>';
if(o.currencyMissing)body+='<p class="wide hot">The import did not include a currency. Confirm the original currency to include this cost in totals.</p>';
if(k==='gear'&&Array.isArray(o.signouts)&&o.signouts.length)body+='<details class="wide"><summary>Past sign-outs</summary>'+o.signouts.map(v=>'<p>'+e([v.owner,v.deviceId,v.outTime,v.outInitials,v.inTime,v.inInitials,v.condition].filter(Boolean).join(' · '))+'</p>').join('')+'</details>';
if(['expenses','income'].includes(k)&&!fx.date)body+='<small class="wide">No market data cached. Enter a manual rate for foreign payments or refresh rates before settling.</small>';if(o.lock)body+='<small class="wide">'+ic('LockKeyhole',15)+' Locked at '+num(o.lock.rate).toFixed(5)+' '+e(o.lock.base)+' · '+date(new Date(o.lock.time).toISOString(),true)+'. Changing the currency or manual rate resets this lock.</small>';
modal((isReview?'Review ':old?'Edit ':'Add ')+singles[k].toLowerCase(),formgrid(body)+extra,async(d,f)=>{
let x={...o,...d,id:o.id||uid()};delete x.receiptFile;
if(!x.name.trim())return 'Enter a name.';x.name=x.name.trim();
if(k==='notes'&&x.public&&x.kind!=='Remark')return 'Only remarks can be approved here. Use deck visibility for awareness alerts.';if(x.currency!==o.currency||num(x.manual)!==num(o.manual))delete x.lock;
if(x.until&&(!x.time||x.time>=x.until)||[x.time,x.until,x.due&&x.dueTime?x.due+'T'+x.dueTime:''].some(v=>v&&!validWall(v,q.tz)))return 'Check the booking and deadline times.';
if(k==='venues'&&x.url&&!validSite(x.url))return 'Use an http or https address.';if(k==='schedule'&&(x.end<=x.start||[x.start,x.end].some(t=>wall(instant(t,q.tz),q.tz)!==t)))return 'Choose valid local times with the end after the start.';
if(k==='expenses'&&x.status==='Paid'&&o.status!=='Paid'&&x.actual!==''&&x.actual!=null&&Number(x.actual)===0&&num(x.planned)>0&&!actualChosen){
 f.elements.actual.focus();
 return 'Enter the amount paid, use the planned amount or choose Keep zero.';
}
if(k==='expenses'&&x.status==='Paid'&&(x.actual==null||x.actual===''))x.actual=x.planned;
if(k==='expenses'&&x.status==='Paid'&&x.actual==='')return 'Enter a paid amount.';
if(k==='income'&&x.amount==='')return 'Enter the expected or received amount.';
if(settled(x)&&!x.paid)x.paid=day();if(!settled(x)&&x.status!=='Deposit Paid')x.paid='';
if(k==='notes'){noteHistory(x,o);if(x.checks!==o.checks)x.checked=[];x.updated=Date.now()}
if(k==='venues'&&x.active){
 let existing=q.expenses.find(y=>y.venueId===x.id);
 if(existing&&(settled(existing)||num(existing.actual))&&existing.currency!==x.currency)return 'This venue has recorded payments. Keep the currency or update its linked budget entry first.'
}
if(k==='expenses'&&old?.receipt&&old.receipt!==x.receipt){let f=get('files',old.receipt);if(f&&f.link===ref(k,old))x.unlink=f.id}
if(x.currency)x.currencyMissing=false;
let error=checksFor(k,x,o)||validateMoney(x);if(error)return error;
let receipt=f.elements.receiptFile?.files?.[0];if(receipt){if(isReview)return 'Attach receipts after importing.';let file=await storeImage(receipt,'Receipt');file.link=ref(k,x);x.receipt=file.id;x.pendingReceipt=file}
if(isReview){if(reviews[reviewIndex].mapped)reviews[reviewIndex].mapped=unique([...reviews[reviewIndex].mapped,...Object.keys(d)]);reviews[reviewIndex].item=x;saveReview();closeModal();render();return}
closeModal();change(()=>{if(x.unlink){let f=get('files',x.unlink);if(f)f.link='';delete x.unlink}if(x.pendingReceipt){q.files.push(x.pendingReceipt);delete x.pendingReceipt}if(old){if(!x.lock)delete old.lock;Object.assign(old,x)}else q[k].push(x);registerTags(q,x);opsAfter(k,x);if(k==='venues'&&x.active){if(x.status!=='Booked'){(old||x).active=false;q.expenses=q.expenses.filter(y=>y.venueId!==x.id||y.status!=='Unpaid'||num(y.actual))}else syncVenue(x)}
if(k==='expenses'&&x.venueId){let v=get('venues',x.venueId);if(v&&v.active)Object.assign(v,{amount:x.planned,currency:x.currency,manual:x.manual})}
if(k==='files'){for(let y of q.expenses)if(y.receipt===x.id&&x.link!==ref('expenses',y))y.receipt='';if(x.tag==='Receipt'&&x.link?.startsWith('expenses:')){let expense=get('expenses',x.link.split(':')[1]);if(expense&&!expense.receipt)expense.receipt=x.id}}
if(k==='expenses'&&x.gearId&&x.status==='Unpaid'){let g=get('gear',x.gearId);if(g&&+g.needed>0&&x.planned!=='')Object.assign(g,{amount:num(x.planned)/num(g.needed),currency:x.currency,currencyMissing:false,manual:x.manual,owner:x.owner,ownerId:x.ownerId})}
if(k==='expenses'&&x.receipt){let f=get('files',x.receipt);if(f&&!f.link)f.link=ref(k,x)}},'Saved '+singles[k].toLowerCase());
},isReview?'Apply':old?'Save changes':'Add '+singles[k].toLowerCase(),'medium',old?ib('delete','Trash2','Delete '+singles[k],ref(k,o),'icon danger'):'')
if(k==='expenses'){
 const {planned,actual,status}=$('#form').elements;
 const panel=document.createElement('div');
 panel.className='wide';
 panel.innerHTML='<div class="actions"><button type="button" class="btn">Use planned amount</button><button type="button" class="btn">Keep zero</button></div><small aria-live="polite"></small>';
 status.closest('label').after(panel);
 const [copy,keep]=panel.querySelectorAll('button'),hint=panel.querySelector('small');
 function updateAmount(){
  const zero=actual.valueAsNumber===0;
  copy.disabled=planned.value===''||!planned.validity.valid;
  keep.hidden=!(status.value==='Paid'&&o.status!=='Paid'&&planned.valueAsNumber>0&&zero&&!actualChosen);
  keep.style.display=keep.hidden?'none':'';
  hint.textContent=!keep.hidden?'Actual is zero. Choose an amount before saving.':status.value!=='Paid'?'':actual.value===''?'A blank actual amount uses the plan when you save.':zero?'This payment will be recorded as zero.':'';
 }
 copy.onclick=()=>{actual.value=planned.value;actual.dispatchEvent(new Event('input',{bubbles:true}));actual.focus()};
 keep.onclick=()=>{actualChosen=true;updateAmount();actual.focus()};
 actual.addEventListener('input',()=>{actualChosen=true;updateAmount()});
 planned.addEventListener('input',updateAmount);
 status.addEventListener('change',updateAmount);
 updateAmount();
}
}
function registerTags(q,x){for(let tag of list(x.tags))if(!Object.hasOwn(q.tags,tag)&&!['constructor','prototype','__proto__'].includes(tag))q.tags[tag]=swatches[Object.keys(q.tags).length%swatches.length]}
function noteHistory(x,old){if(old.id)x.history=[...(old.history||[]),{version:structuredClone(Object.fromEntries(Object.entries(old).filter(([k])=>k!=='history'))),time:old.updated||Date.now(),text:[old.name,old.kind,old.body,...checklines(old).map((v,i)=>(old.checked?.includes(i)?'☑ ':'☐ ')+v),old.tags,old.pin?'Pinned':'',old.ack?'Acknowledged':''].filter(Boolean).join(' · ')}];x.updated=Date.now()}
function cleanBlueprint(q){let a=structuredClone(q);Object.assign(a,{id:uid(),start:'',end:'',startTime:'',endTime:'',overrides:{},finder:null,pin:false,status:'Planning',last:0,files:[]});a.deck={...project('').deck,accent:q.deck.accent,log:[],approved:false};a.handover='';a.demo=false;for(let k of types)for(let x of a[k]){for(let f of ['start','end','paid','due','time','until','dueTime','source','lock','manual','lastMarket','baseAmount','basePlanned','baseActual','baseQuote','rate','receipt','history','updated','checked','public'])delete x[f];x.done=x.ack=x.active=false;if(k==='expenses')x.actual='';if(k==='tasks')x.milestone=false;if(k==='gear'){x.ready=0;x.tested=x.returned=false;for(let key of ['outTime','inTime','inInitials','outInitials','condition','signouts'])delete x[key]}
if(k==='people')x.liveStatus='Confirmed';if(['expenses','income'].includes(k)){x.approval='Pending Approval';x.invoice='';delete x.split}
if(x.status)x.status=({gear:'Need to Buy',income:'Expected',schedule:'Upcoming',venues:'Researching'})[k]||'Unpaid'}return a}
function projectForm(q=null,bp=null,initialMode=0,blank=false){
let o=q||bp||project('',initialMode),defs=[['name','Project name','text','','autofocus required maxlength="110"',true],['mode','Mode',modes.map((m,i)=>[i,m[0]])],['status','Status',pStatuses],['start','Start date','date'],['end','End date','date'],['startTime','Start time · optional','time'],['endTime','End time · optional','time'],['place','City or location'],['tz','Project time zone','zone'],['base','Base currency','currency'],['pin','Pin project','checkbox']];
defs.push(['categories','Budget categories · comma separated','text','','required',true],['criteria','Venue criteria','text','','',true]);if(!q&&!bp)defs.push(['preset','Include preset tasks','checkbox',!blank]);
let body=(!q&&state.blueprints.length&&!bp?'<div class="actions block"><small>From a blueprint</small>'+state.blueprints.map(b=>btn('fromBlueprint',b.name,'BookMarked','pill',b.id)).join('')+'</div>':'')+formgrid(inputs({...o,name:q?q.name:''},defs))+(!q&&!bp?'<small id="presetHint">'+e(modes[o.mode][3])+'</small>':'')+'<details><summary>Customize section names</summary>'+formgrid(Object.keys(baseNav).map(k=>field(baseNav[k],'nav_'+k,o.nav?.[k]||'','text','placeholder="'+e(navs(o)[k])+'" maxlength="36"')).join(''))+'</details>';
modal(q?'Project settings':bp?'New from '+bp.name:'New project',body,d=>{
d.base=d.base.toUpperCase();d.mode=+d.mode;d.name=d.name.trim();if(!d.name)return 'Enter a project name.';if(!validZone(d.tz)||!currencies.includes(d.base))return 'Choose a valid time zone and currency.';if(d.end&&(!d.start||d.end<d.start)||!d.start&&(d.startTime||d.endTime))return 'Check the start and end dates.';
if(d.start){let a=d.start+'T'+(d.startTime||'00:00'),b=(d.end||d.start)+'T'+(d.endTime||'23:59');if(a>=b||!validWall(a,d.tz)||!validWall(b,d.tz))return 'Choose a valid local interval with the end after the start.'}let nav={};for(let k of Object.keys(baseNav)){if(d['nav_'+k]?.trim())nav[k]=d['nav_'+k].trim();delete d['nav_'+k]}
let x=q||(bp?cleanBlueprint(bp):project(d.name,d.mode,d.base));if(!q&&d.preset)x.tasks=list(modes[d.mode][3]).map(name=>({id:uid(),name,phase:'Planning',priority:'Medium',done:false}));
if(x.mode!==d.mode&&(!d.categories||d.categories===modes[o.mode][2]))d.categories=modes[d.mode][2];
if(!d.categories)d.categories=x.categories;
if(!list(d.categories).length)return 'Enter at least one budget category.';
if(x.base!==d.base&&[...x.expenses,...x.income,...x.people,...x.venues,...x.gear].some(y=>y.manual>0)&&!rate(x.base,d.base,x))return 'Set a rate between the current and new base currencies first to keep manual rates.';
if(x.base!==d.base&&x.deck.quote&&!rate(x.base,d.base,x))return 'Refresh rates before converting the package quote.';if(x.base!==d.base&&[...x.expenses,...x.income,...x.people].some(y=>y.lock&&y.currency!==d.base&&!y.lock.byBase?.[d.base]&&!y.lock.cross?.[d.base]&&!rate(y.lock.base,d.base,x)))return 'A conversion rate for locked entries is unavailable. Refresh rates before switching.';
closeModal();change(()=>{if(x.base!==d.base){let scale=rate(x.base,d.base,x);for(let k of ['expenses','income','venues','people','gear'])for(let y of x[k]){
 if(y.lock)lockValue({...x,base:d.base},y);
 if(y.manual&&scale)y.manual=num(y.manual)*scale;else delete y.manual
}
if(x.deck.quote)x.deck.quote=num(x.deck.quote)*scale||'';if(x.calculator)x.calculator.price=scale?num(x.calculator.price)*scale:'';
let old=x.base;x.overrides=scale?Object.fromEntries(Object.entries(x.overrides||{}).filter(([c])=>c!==d.base).map(([c,r])=>[c,r*scale])):{};
if(scale&&x.overrides[old]==null&&!fx.rates[old])x.overrides[old]=scale}
Object.assign(x,d,{nav});if(!q){x.last=Date.now();state.projects.unshift(x);state.active=x.id;resetView()}});},q?'Save changes':'Create project','medium',q?ib('deleteProject','Trash2','Delete project',q.id,'icon danger'):'')
}
function projectSwitcher(){modal('All projects','<div class="row">'+field('','projectSearch','','search','aria-label="Search projects by name" placeholder="Search projects by name…" autofocus')+btn('newProject','New project','Plus','btn primary')+'</div>'+['status','mode'].map((k,n)=>'<div class="actions chips" id="f'+k+'">'+['All '+(n?'modes':'statuses'),...(n?modes.map(x=>x[0]):pStatuses)].map((t,i)=>btn('switchFilter',t,'','pill '+(!i?'on':''),k+':'+(i?i-1:''))).join('')+'</div>').join('')+'<div class="projectgrid" id="projectgrid"></div>'+(state.blueprints.length?'<hr><h3>Blueprints</h3>'+state.blueprints.map(x=>'<div class="row">'+btn('fromBlueprint',x.name,'BookMarked','line',x.id)+ib('manageBlueprint','Pencil','Rename blueprint',x.id)+ib('delBlueprint','Trash2','Delete blueprint',x.id)+'</div>').join(''):''),'','','large');projectResults()}
function projectResults(){let flagged=new Set(radar().map(a=>a.qid)),s=$('[name=projectSearch]').value.toLowerCase(),f=k=>$('#f'+k+' .on').dataset.d.split(':')[1];$('#projectgrid').innerHTML=state.projects.filter(x=>x.name.toLowerCase().includes(s)&&(!f('mode')||x.mode==f('mode'))&&(!f('status')||pStatuses[f('status')]===x.status)).map(x=>'<div class="card projectCard"><div class="row">'+projectIcon(x)+badge(x.status)+(flagged.has(x.id)?ib('jump','TriangleAlert','Review alerts',x.id+'|radar','icon orange'):'')+ib('pinProject','Star',x.pin?'Unpin':'Pin',x.id,'tail icon '+(x.pin?'gold':''))+'</div><button '+act('switch',x.id)+'><h3>'+e(x.name)+'</h3><small>'+e(modes[x.mode][0])+'<br>'+e(range(x))+'</small></button></div>').join('')||empty('No projects match. Try another name or clear the filters.')}
function settings(){modal('Workspace settings',formgrid(field('Display name','user',state.user,'text','required')+field('Accent color','accent',state.accent,'color')+field('Dark mode','dark',state.dark,'checkbox'))+'<hr><h3>Project tags</h3><div class="actions">'+Object.entries(p().tags).map(([t,c])=>btn('tagEdit',t,'','pill',t,'style="color:'+color(c)+'"')).join('')+btn('tagEdit','New tag','Plus','pill')+'</div><hr><h3>Data & backup</h3><p class="muted">Projects and images are saved in this browser on this device. Export a JSON backup before switching devices or clearing site data.</p><div class="actions">'+btn('backup','Back up project','Download')+btn('restore','Restore JSON','Upload')+'</div>',d=>{closeModal();change(()=>Object.assign(state,d))},'Save settings')}
function tagEdit(t){modal(t?'Edit tag':'New tag',formgrid(field('Tag name','name',t,'text','required pattern="[^,]+"')+field('Color','color',p().tags[t]||state.accent,'color')),d=>{let n=d.name.trim();if((n!==t&&Object.hasOwn(p().tags,n))||!n||['__proto__','constructor','prototype'].includes(n))return 'Choose another name.';closeModal();change(()=>{if(t){delete p().tags[t];for(let k of types)for(let x of p()[k])x.tags=list(x.tags).map(v=>v===t?n:v).join(', ')}p().tags[n]=d.color})},'Save tag','',t?ib('removeTag','Trash2','Remove tag',t,'icon danger'):'')}
function tags(x){return list(x.tags).map(t=>'<span class="badge" style="color:'+color(p().tags[t])+'">'+e(t)+'</span>').join(' ')}
function filters(k,extra=[]){return '<div class="actions filters">'+field('','filterText',filter.text,'search','placeholder="Filter records…" aria-label="Filter records"')+[['tag',[['','All tags'],...Object.keys(p().tags)]],...extra].map(([n,a])=>'<select aria-label="Filter by '+({ownerId:'owner',leadId:'lead',liveStatus:'live status',entryType:'entry type',mediaType:'media type'}[n]||n)+'" data-filter="'+n+'">'+a.map(y=>Array.isArray(y)?opt(y[0],filter[n],y[1]):opt(y,filter[n])).join('')+'</select>').join('')+'</div>'}
function filtered(k){return p()[k].filter(x=>['ownerId','leadId','liveStatus','method'].every(t=>!filter[t]||x[t]===filter[t])&&(!filter.approval||(x.approval||'Pending Approval')===filter.approval)&&(!filter.category||(x.category||'Other')===filter.category)&&(!filter.entryType||(k==='income'?'Income':x.entryType||'Expense')===filter.entryType)&&(!filter.role||staffRole(x)===filter.role)&&(!filter.text||Object.values(x).join(' ').toLowerCase().includes(filter.text.toLowerCase()))&&(!filter.tag||list(x.tags).includes(filter.tag))&&(!filter.mediaType||filter.mediaType===x.tag)&&(!filter.kind||x.kind===filter.kind)&&(!filter.link||x.link===filter.link)&&(!filter.status||({Pinned:x.pin,'Needs review':!x.ack,Acknowledged:x.ack,Completed:x.done,Open:!x.done}[filter.status]??x.status===filter.status)))}
function table(headers,rows){return rows.length?'<div class="tablewrap"><table><thead><tr>'+headers.map((t,i)=>'<th>'+(t?btn('sortColumn',t,'ChevronsUpDown','sorthead',i,'title="Sort by '+e(t)+'"'):'')+'</th>').join('')+'</tr></thead><tbody>'+rows.map(row=>'<tr>'+row.map(x=>'<td>'+x+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>':empty('No matching records yet.')}
function record(k,x,sub=''){return '<button class="textAction record" '+act('edit',ref(k,x))+'><strong>'+e(x.name)+'</strong><small>'+e(sub)+'</small>'+tags(x)+'</button>'}
function noteIcon(x){let i=kinds.indexOf(x.kind);return tile(['StickyNote','TriangleAlert','MessageSquare','NotebookPen'][i]||'StickyNote',['purple','orange','blue','teal'][i])}
const checklines=x=>(x.checks||'').split('\n').filter(a=>a.trim());
function noteCard(x){let link=x.link?get(...x.link.split(':')):null;return '<article class="card cardpad note"><div class="row">'+noteIcon(x)+'<small>'+e(x.kind)+'</small>'+ib('pinNote','Pin',x.pin?'Unpin':'Pin',x.id,'icon tail '+(x.pin?'purple':''))+ib('edit','Pencil','Edit note',ref('notes',x))+'</div><h3>'+e(x.name)+'</h3><p>'+e(x.body)+'</p>'+checklines(x).map((t,i)=>'<label class="checklabel"><input type="checkbox" '+act('noteCheck',x.id+':'+i)+(x.checked?.includes(i)?' checked':'')+'>'+e(t)+'</label>').join('')+(link?btn('edit',link.name,'Link','link',x.link):'')+'<div class="actions">'+tags(x)+badge(x.severity||'Low')+btn('ack',x.ack?'Acknowledged':'Acknowledge','CircleCheck','link tail',x.id)+'</div></article>'}
function recordList(k){if(k==='budget')return accountPanel();let rows=filtered(k);switch(k){
case 'people':return peopleRows(rows);
case 'gear':return gearRows(rows);
case 'venues':return venueTable(rows);
case 'tasks':return rows.map(x=>taskRow(x,false)).join('')||empty(p().tasks.length?'No tasks match. Try clearing the filters.':'Use Add task to create your first task.','CheckCheck');
case 'notes':return '<div class="notegrid">'+(rows.sort((a,b)=>+!!b.pin-+!!a.pin).map(noteCard).join('')||empty(p().notes.length?'No notes match. Try clearing the filters.':'Use Add note to create your first note.'))+'</div>';
case 'files':return gallery(rows)
}}
function recordPage(k){let opts=k==='tasks'?[['status',[['','All tasks'],'Open','Completed']]]:k==='notes'?[['kind',[['','All types'],...kinds]],['status',[['','All statuses'],'Pinned','Needs review','Acknowledged']],['link',[['','All linked records'],...chooseLink().slice(1)]]]:k==='venues'?[['status',[['','All statuses'],...vStatuses]]]:[];
return (k==='venues'?finder():'')+'<section class="'+(k==='notes'?'':'card cardpad')+'">'+filters(k,opts)+'<div id="records">'+recordList(k)+'</div></section>'}


function finder(){let q=p(),o=q.finder||{city:q.place,venueType:'Event hall',capacity:''};return '<section class="card cardpad block">'+panelHead('Find a venue or rental')+'<div class="formgrid three" id="finder">'+field('City or area','city',o.city)+field('Venue type','venueType',o.venueType)+field('Guest capacity','capacity',o.capacity,'number')+'</div><div class="actions" id="searchlinks">'+venueLinks(searchPhrase(o))+'</div><small>Opening a search link sends these three fields to the selected website.</small><div class="row"><small>'+e(q.criteria||'Set venue criteria in project settings.')+'</small>'+btn('projectEdit','Edit criteria','Pencil','link tail')+btn('customSite','Add rental site','Plus','link')+'</div></section>'+panelHead('Venue comparison')}
function venueLinks(s){let q=encodeURIComponent(s),urls=[['Google Maps','https://www.google.com/maps/search/?api=1&query='+q],['2GIS','https://2gis.com/search/'+q],...p().sites.map(x=>{if(!validSite(x.url))return [x.name,''];let u=new URL(x.url);u.searchParams.set('q',s);return [x.name,x.url.includes('{query}')?x.url.replaceAll('{query}',q):u.href]})];return urls.map(([n,u],i)=>(validSite(u)?'<a class="btn" target="_blank" rel="noopener noreferrer" href="'+safeUrl(u)+'">'+ic('ExternalLink',16)+e(n)+'</a>':badge('Invalid link · '+n,'orange'))+(i>=2?ib('customSite','Pencil','Edit '+n,i-2):'')).join('')}
function venueTable(rows){return table(['Venue','Source','Rental','Capacity','Pros & cons','Status',''],rows.map(x=>[record('venues',x,x.address)+(x.backup?badge('Plan B','orange'):'')+'<small>'+e(x.contact)+'</small>',validSite(x.url)?'<a target="_blank" rel="noopener noreferrer" href="'+safeUrl(x.url)+'">'+e(x.platform)+ic('ExternalLink',14)+'</a>':badge(x.platform),x.currencyMissing?'Confirm currency':x.amount===''||x.amount==null?'Price needed':money(x.amount,x.currency)+' '+e(x.currency),e(x.capacity)+'<small>'+e(x.specs)+'</small>',[x.pros,x.cons,x.planB].map((s,i)=>s?'<div>'+(i===2?'Backup · ':i?'− ':'+ ')+e(s)+'</div>':'').join(''),badge(x.active?'Active venue':x.status,x.active?'teal':''),x.active?ib('edit','Pencil','Edit venue',ref('venues',x)):btn('promote','Promote','','btn',x.id)]))}
function syncVenue(x){let q=p(),line=q.expenses.find(y=>y.venueId===x.id);q.place=x.address||q.place;
if(!line){line={id:uid(),venueId:x.id,category:'Venue',status:'Unpaid',actual:'',tags:x.tags};q.expenses.push(line)}
if(line.currency===x.currency||!num(line.actual)&&!settled(line))Object.assign(line,{name:x.name,planned:x.amount,currency:x.currency,...(!settled(line)?{manual:x.manual,currencyMissing:!!x.currencyMissing}:{})})}
function promote(id){let q=p(),x=get('venues',id),prev=q.venues.find(y=>y.active);
modal('Make this the active venue?', '<p>'+e(x.name)+' will become the active venue. '+(x.currencyMissing||x.amount===''||x.amount==null?'The linked budget line will need a confirmed price and currency.':money(x.amount,x.currency)+' '+e(x.currency)+' will go into planned costs.')+(prev?' The previous booking will return to the shortlist. Costs already incurred will be retained.':'')+'</p>',()=>{closeModal();change(()=>{if(prev){prev.active=false;prev.status='Shortlisted';q.expenses=q.expenses.filter(y=>y.venueId!==prev.id||y.status!=='Unpaid'||num(y.actual))}x.active=true;x.status='Booked';syncVenue(x)},'Venue and budget updated')},'Promote venue')}
function clocks(mini=false){return '<div class="clockset">'+[local,p().tz,...(mini?[]:p().clocks)].map((t,i)=>'<div><div class="row"><small>'+e(i===0?'Your time':i===1?'Project time':'Collaborator')+'</small>'+(i>=2?ib('delClock','X','Remove clock',t,'icon tail'):'')+'</div><h2 data-clock="'+e(t)+'">'+clock(Date.now(),t,true)+'</h2><small>'+e(t.replaceAll('_',' '))+'</small></div>').join('')+'</div>'}
function cues(){return p().schedule.slice().sort((a,b)=>(a.start||'z').localeCompare(b.start||'z'))}
function tick(){let now=Date.now();const cueIndex=page==='schedule'?new Map(p().schedule.map(x=>[x.id,x])):new Map();
$$('select[data-cue]').forEach(sel=>{const x=cueIndex.get(sel.dataset.cue);if(!x||x.status!=='Upcoming'||sel===document.activeElement)return;
 let active=instant(x.start,p().tz)<=now&&instant(x.end,p().tz)>now;
 if(sel.options[0])sel.options[0].textContent=active?'In Progress · auto':'Upcoming'
});$$('[data-clock]').forEach(x=>x.textContent=clock(now,x.dataset.clock,true));$$('[data-livecue]').forEach(row=>{let x=cueIndex.get(row.dataset.livecue);if(!x)return;
 let active=x.start&&x.status!=='Done'&&instant(x.start,p().tz)<=now&&instant(x.end,p().tz)>now;
 row.classList.toggle('now',!!active);let tag=$('.nowTag',row);if(tag)tag.hidden=!active});
 let banner=$('#count');if(!banner)return;let next,soonest=Infinity;for(const x of p().schedule){if(!x.start||x.status==='Done'||x.status==='In Progress')continue;const at=instant(x.start,p().tz);if(at>=now&&at<soonest){soonest=at;next=x}}
if(!next){banner.innerHTML='<h3>No upcoming cues</h3>';return}
let s=Math.ceil((instant(next.start,p().tz)-now)/1000);banner.innerHTML='<div><small>Up next</small><h2>'+e(next.name)+'</h2></div><b>'+(s>=86400?Math.floor(s/86400)+'d ':'')+pad(Math.floor(s/3600)%24)+':'+pad(Math.floor(s/60)%60)+':'+pad(s%60)+'</b>'}
function cueTime(x,tz){if(!x.start||!x.end)return 'Unscheduled';let f=s=>wall(instant(s,p().tz),tz),a=f(x.start),b=f(x.end);return '<b>'+a.slice(11)+' – '+b.slice(11)+'</b><small>'+date(a)+(a.slice(0,10)!==b.slice(0,10)?' – '+date(b):'')+'</small>'}
function schedule(){let q=p();return '<div class="card cardpad block">'+panelHead('World clocks')+clocks()+btn('addClock','Pin time zone','Plus','link')+'</div><div id="count" class="countdown block"></div><section class="card cardpad block"><div class="panelhead"><h2>'+(live?'Live timeline':'Run of show')+'</h2><div class="actions"><small>Shift upcoming</small>'+[-15,15,30].map(m=>btn('shift',(m>0?'+':'')+m+' min','','pill',m)).join('')+'</div></div>'+(live?'<div class="timeline">'+(cues().length?'':empty('Add a cue to start the live timeline.','Clock3'))+cues().map((x,i)=>'<div class="line" data-livecue="'+e(x.id)+'"><div><small>Cue '+(i+1)+' · Project time</small>'+cueTime(x,q.tz)+'<small class="nowTag" hidden>Now</small>'+'</div><div>'+record('schedule',x,[staffLabel(x,true),teamComms(x,true),x.location].filter(Boolean).join(' · '))+'<small>Your time · '+cueTime(x,local)+'</small></div>'+cueSelect(x)+'</div>').join('')+'</div>':table(['#','Cue','Project time','Your time','Staff & comms','Location','Status'],cues().map((x,i)=>[i+1,record('schedule',x,x.body),cueTime(x,q.tz),cueTime(x,local),e(staffLabel(x,true))+'<small>'+e(teamComms(x,true))+'</small>',e(x.location),cueSelect(x)])))+'</section>'+'<div class="panelhead"><h2>Quick reference</h2><div class="actions">'+btn('reference','Day-of details','ClipboardList')+btn('go','Manage pins','','link','notes')+'</div></div>'+'<div class="notegrid">'+(q.notes.filter(x=>x.pin).map(noteCard).join('')||empty('Pin notes for access, parking, dietary needs or AV details.','Pin'))+'</div>'}
function cueSelect(x){return '<select class="cue tail" aria-label="Cue status" data-cue="'+e(x.id)+'">'+opts(cueStatuses,x.status)+'</select>'}
function shift(n){let q=p(),arr=q.schedule.filter(x=>!['Done','In Progress'].includes(x.status)&&instant(x.start,q.tz)>Date.now());if(!arr.length)return toast('No future cues to shift.');
const moved=arr.map(x=>['start','end'].map(k=>instant(x[k],q.tz)+n*60000));if(moved.some(pair=>pair.some(ms=>!isFinite(ms)||instant(wall(ms,q.tz),q.tz)!==ms)))return toast('A shifted time is ambiguous at a clock change. Adjust this cue manually.');
change(()=>arr.forEach((x,i)=>{[x.start,x.end]=moved[i].map(ms=>wall(ms,q.tz))}),'Shifted '+arr.length+' cues by '+n+' minutes.')}
function radarView(){let all=radar().sort((a,b)=>Number(b.qid===p().id)-Number(a.qid===p().id));modal('Risk radar',btn('gaps','Check missing information','ScanSearch')+'<p class="muted">Upcoming payments, overdue tasks, budget overruns and possible double bookings across all saved projects. Times use each project’s time zone.</p>'+(all.map(x=>'<button class="line" '+act('jump',x.qid+'|'+x.to)+'>'+tile('TriangleAlert',x.urgent?'rose':'orange')+'<span><small>'+e(state.projects.find(t=>t.id===x.qid).name)+' · '+e(state.projects.find(t=>t.id===x.qid).status)+'</small><br><strong>'+e(x.text)+'</strong><br>'+e(x.sub)+'</span>'+ic('ChevronRight',16,'tail')+'</button>').join('')||empty('All clear.','CircleCheck')))}
function budget(){let t=totals(),q=p();return '<div class="metrics block">'+[['Planned budget',t.planned],['Actual expenses',t.spent],['Income received',t.received],['Net cash flow',t.received-t.spent]].map(([k,v])=>'<div class="card cardpad"><small>'+k+'</small><h2 class="metval">'+money(v)+'</h2></div>').join('')+'</div><div class="card cardpad block"><div class="row wraprow"><div><h3>'+e(q.base)+' · '+(fx.date?'Rates updated '+e(new Date(fx.fetched).toLocaleString()):'No market rates cached')+'</h3><small>'+(fx.date?'Market rates for '+e(fx.date)+' · Currency API':'Refresh online or set a project or item rate. No estimated amounts are used.')+'</small></div><div class="actions tail">'+btn('projectEdit','Base currency','Coins')+btn('override','Manual rates','SlidersHorizontal')+btn('fx','Refresh rates','RefreshCw')+'</div></div>'+(t.missing?'<p class="hot">Missing rates are excluded from totals. Enter a manual rate on each flagged entry.</p>':'')+'</div><div class="actions block">'+btn('calc','Break-even calculator','Calculator')+btn('split','Split an expense','Users')+btn('categories','Category totals','ChartPie')+'</div><div class="card cardpad">'+filters('budget',[['entryType',[['','All entries'],...entryTypes,'Income']],['approval',[['','All approvals'],...approvalStates]],['status',[['','All payment statuses'],...pay,...fund]],['category',[['','All categories'],...unique([...q.expenses,...q.income].map(x=>x.category||'Other'))]],['ownerId',ownerOptions('','All owners')]])+'<div id="records">'+accountPanel()+'</div></div>'}
function ledger(){return ['expenses','income'].map((k,i)=>'<div class="panelhead"><h2>'+names[k]+'</h2>'+btn('edit','Add '+singles[k].toLowerCase(),'Plus','link',k)+'</div>'+table([i?'Source':'Item','Original '+(i?'amount':'plan'),...(i?[]:['Actual']),p().base+' total','Variance','Status','Approval','Invoice / method','Owner','Due',''],filtered(k).map(x=>[record(k,x,[i?'Income':x.entryType||'Expense',x.category].filter(Boolean).join(' · ')),money(i?x.amount:x.planned,x.currency,true)+' '+e(x.currency),...(i?[]:[money(x.actual,x.currency,true)]),'<span class="'+(!x.rate?'hot':'')+'">'+money(x.baseAmount,p().base,true)+'</span>'+(x.lock?' '+ic('LockKeyhole',14):'')+'<small>'+(x.rate?('× '+Number(x.rate.toPrecision(6))+(!x.lock&&(x.manual||p().overrides?.[x.currency])?' manual':!x.lock&&x.lastMarket&&x.currency!==p().base?' · '+e(x.lastMarket.date):'')):'')+'</small>',x.rate?money(num(i?x.baseActual:x.baseAmount)-num(x.basePlanned),p().base,true):'—',badge(x.status,settled(x)?'teal':x.status==='Deposit Paid'?'orange':''),e(x.approval||'Pending Approval'),e(x.invoice)+'<small>'+e(x.method)+'</small>',e(x.owner),x.due?'<span data-sort="'+e(x.due+' '+(x.dueTime||''))+'">'+e(due(x.due))+'</span><small>'+e(x.dueTime)+'</small>':'—','<div class="row">'+(!i?ib('split','Users',x.split?'Edit saved split':'Split expense',x.id):'')+(x.receipt?ib('lightbox','Paperclip','Open receipt',x.receipt):'')+ib('edit','Pencil','Edit item',ref(k,x))+'</div>']))).join('<hr>')}
function validTickets(d){
 return Number.isSafeInteger(+d.guests)&&+d.guests>0&&String(d.price??'').trim()!==''&&Number.isFinite(+d.price*d.guests)&&+d.price>=0
}
function calculators(split,expenseId=''){
 if(split&&!p().expenses.length)return toast('Add an expense first.');
 let first=get('expenses',expenseId)||p().expenses[0],stored=split?first.split||{}:p().calculator||{};
 let body=split?field('Expense','expense',first.id,p().expenses.map(x=>[x.id,x.name]))+field('Split amount','basis',stored.basis||'auto',[['auto','Actual if entered, otherwise planned'],['planned','Planned'],['actual','Actual']])+field('Partners · one per line','partners',stored.partners||'Partner 1\nPartner 2','area')+field('Optional percentages · comma separated','percentages',stored.percentages||'','text','placeholder="50, 50"'):formgrid(field('Guests or seats','guests',stored.guests??100,'number','required')+field('Ticket price · '+p().base,'price',stored.price??200,'number','required')+field('Cost basis','basis',stored.basis||'planned',[['planned','Planned budget'],['spent','Actual expenses']]));
 modal(split?'Split an expense':'Break-even calculator','<div id="calc">'+body+'<div id="answer" aria-live="polite"></div></div>',d=>{
  if(split){let names=d.partners.split('\n').filter(a=>a.trim()),ps=list(d.percentages).map(Number);
   if(!names.length||d.percentages.trim()&&(ps.length!==names.length||ps.some(v=>!isFinite(v)||v<0)||Math.abs(ps.reduce((a,b)=>a+b,0)-100)>.00001))return 'Enter one share per partner totaling 100%.'
  }else if(!validTickets(d))return 'Check the number of guests and ticket price.';
  closeModal();change(()=>{if(split){let x=get('expenses',d.expense);delete d.expense;x.split=d}else p().calculator=d},split?'Expense split saved.':'Calculator settings saved.')
 },split?'Save split':'Save settings');calc()
}
function calc(){let d=Object.fromEntries(new FormData($('#form'))),out=$('#answer');let line=(k,v)=>'<div class="line">'+e(k)+'<b class="tail">'+e(v)+'</b></div>';
if(d.expense){let x=get('expenses',d.expense),names=d.partners.split('\n').filter(a=>a.trim()),ps=d.percentages.trim()?list(d.percentages).map(Number):names.map(()=>100/names.length),amount=d.basis==='planned'?num(x.planned):d.basis==='actual'?num(x.actual):num(x.actual==null||x.actual===''?x.planned:x.actual),digits=new Intl.NumberFormat('en',{style:'currency',currency:x.currency}).resolvedOptions().maximumFractionDigits,f=10**digits,total=Math.round(f*amount),allocated=0,acc=0;
out.innerHTML=!names.length||ps.length!==names.length||ps.some(n=>!isFinite(n)||n<0)||Math.abs(ps.reduce((t,v)=>t+v,0)-100)>.00001?'<small>Enter one share per partner totaling 100%.</small>':line('Split total',money(amount,x.currency))+names.map((n,i)=>{acc+=ps[i];let next=i===names.length-1?total:Math.round(total*acc/100),v=next-allocated;allocated=next;return line(n,money(v/f,x.currency,true))}).join('')}
else{let t=totals(),cost=t[d.basis],n=+d.guests,price=+d.price;out.innerHTML=p().expenses.some(y=>!y.rate)?'<p class="hot">Set missing expense rates to calculate a complete break-even point.</p>':validTickets(d)?line('Cost per person',money(cost/n,p().base,true))+line('Profit per ticket',money(price-cost/n,p().base,true))+line('Break-even',price?Math.ceil(cost/price)+' tickets':cost?'No paid tickets':'0 tickets')+line('Projected profit',money(price*n-cost)):'Enter a positive whole guest count and a valid price.'}}


const sample=()=>[
'Venue: Harbor Loft | 14 North Quay | 180 guests | CHF 4,800 | '+day(21)+' 14:30 | https://www.google.com/maps/search/?api=1&query=event+loft+Lucerne',
'Vendor: Nora Diaz | Photographer | nora@example.com | +1 415 555 0131 | €1,200 deposit paid',
'Income: Horizon sponsorship | USD 7,500 confirmed | due '+day(6),
'Expense: Stage lighting | Production | £2,300 unpaid | due tomorrow',
'Expense: Printed menus | Catering | '+p().base+' 290 paid',
'Task: Confirm the floor plan | assigned to Mia Chen | urgent | due tomorrow',
'Schedule: Sound check | '+day(18)+' 10:00 - 10:45 | Main stage',
'Awareness: Wet weather expected. Keep the covered entrance clear. #Logistics',
'Remark: The client prefers warm lighting for the reception.',
'Notation: Screen aspect ratio is 16:9.',
'Note: Leave guest welcome packs at reception.',
'Gear: 6 Radios | ready 4 | Renting | USD 22 | assigned to Mia Chen'
].join('\n');
// Detect the separator in the first logical row, ignoring tabs and commas inside quoted cells.
function csvSeparator(text){
 let quoted=false,commas=0,semis=0;
 for(let i=0;i<text.length;i++){
  const c=text[i];
  if(c==='"'){if(quoted&&text[i+1]==='"')i++;else quoted=!quoted;continue}
  if(quoted)continue;
  if(c==='\t')return '\t';
  if(c==='\r'||c==='\n')break;
  if(c===',')commas++;
  if(c===';')semis++
 }
 return semis>commas?';':','
}
function parseCSV(s,sep=',',strict=false){
 let rows=[],row=[],v='',quoted=false,closed=false,cells=0;
 const finish=(end)=>{
  if(strict&&(row.length>=512||++cells>250000||rows.length>=50000))throw Error('CSV too large. Split it into smaller sheets of up to 512 columns, 50,000 rows and 250,000 cells.');
  row.push(closed?v:v.trim());v='';closed=false;
  if(end){if(row.some(Boolean)||row.length>1)rows.push(row);row=[]}
 };
 for(let i=0;i<s.length;i++){
  const c=s[i];
  if(quoted){
   if(c!=='"')v+=c;
   else if(s[i+1]==='"'){v+='"';i++}
   else{quoted=false;closed=true}
  }else if(c===sep||c==='\n'||c==='\r'){
   finish(c!==sep);
   if(c==='\r'&&s[i+1]==='\n')i++
  }else if(closed&&/[ \t]/.test(c))continue;
  else if(closed&&strict)throw Error('Unexpected text after a closing quote in CSV row '+(rows.length+1)+'.');
  else if(c==='"'&&!v&&!closed)quoted=true;
  else v+=c
 }
 if(quoted&&strict)throw Error('Unclosed quote in CSV row '+(rows.length+1)+'. Check the file and try again.');
 if(row.length||v||closed)finish(true);
 return rows
}
function csvFileRows(s){
 const text=s.replace(/^\uFEFF/,'').replace(/^(?:\r?\n)+/,'');
 const directive=text.match(/^sep=([,;\t])(?:\r\n?|\n)/i);
 return parseCSV(directive?text.slice(directive[0].length):text,directive?.[1]||csvSeparator(text),true)
}
function gridText(s){let text=s.trim(),lines=text.split(/\r?\n/);if(!text)return [];
if(/^\|/.test(text)||/^\s*\|?[\s:|-]*---/.test(lines[1]||''))return lines.filter(x=>!/^[\s|:-]+$/.test(x)).map(x=>x.replace(/^\||\|$/g,'').split(/(?<!\\)\|/).map(x=>x.replace(/\\\|/g,'|').trim()));
const raw=s.replace(/^\uFEFF/,'').replace(/^(?:\r?\n)+/,'');return parseCSV(raw,csvSeparator(raw))}
const marks={'€':'EUR','$':'USD','£':'GBP','¥':'JPY','₹':'INR','₸':'KZT','₩':'KRW','₽':'RUB','₺':'TRY','₴':'UAH','₫':'VND','฿':'THB','₱':'PHP','₪':'ILS'};
function detectMoney(s){
const cur='(?:['+Object.keys(marks).join('')+']|\\b(?:'+currencies.join('|')+')\\b)',n='(\\d[\\d.,\\u00a0]*(?:[ ]\\d{3})*)',re=new RegExp('('+cur+')\\s*'+n,'i'),m=s.match(re)||s.match(new RegExp('()()'+n+'\\s*('+cur+')','i'));if(!m)return {currency:p().base,amount:'',match:''};let c=(m[1]||m[4]).toUpperCase(),v=(m[2]||m[3]).replace(/\s/g,'').replace(/[.,]$/,'');if(/,\d{1,2}$/.test(v))v=v.replace(/\./g,'').replace(',','.');else v=v.replace(/,/g,'');return {currency:marks[c]||c,amount:num(v),match:m[0]}}
function dateIn(s){
 const rel=s.match(/\b(?:(next|this)\s+)?(monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/i);
 if(rel&&!/\b(?:20\d\d|today|tomorrow)\b/i.test(s)){
  let n=['sun','mon','tue','wed','thu','fri','sat'].indexOf(rel[2].toLowerCase().slice(0,3)),delta=(n-new Date().getDay()+7)%7;
  return day(delta||(/next/i.test(rel[1])?7:0))
 }
 let eu=s.match(/\b(\d{1,2})\s+(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\s+(20\d\d)\b/i);if(eu)s=eu[2]+' '+eu[1]+', '+eu[3];
 let m=s.match(/\b20\d\d-\d\d-\d\d\b|\b\d{1,2}[./-]\d{1,2}[./-]20\d\d\b|\b(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\s+\d{1,2}(?:,?\s+20\d\d)?\b|\btoday\b|\btomorrow\b/i);if(!m)return '';let v=m[0].toLowerCase();if(v==='today'||v==='tomorrow')return day(v==='today'?0:1);if(/^\d{1,2}[./-]/.test(v)){let [a,b,y]=v.split(/[./-]/);return y+'-'+pad(+b>12?a:b)+'-'+pad(+b>12?b:a)}if(!/20\d\d/.test(v))v+=' '+new Date().getFullYear();let t=Date.parse(v+' UTC');return isNaN(t)?'':new Date(t).toISOString().slice(0,10)}
function parseLine(text,force=''){
const chat=/^\[?[^\]\n]*?\d{1,2}:\d\d[^\]\n]{0,20}\]\s*(?:[^:|]{1,35}:\s*)?(?=(?:venue|vendor|note|task|expense|income|schedule|alert|remark|notation|contact|decision|question|ignore|gear|equipment)\s*:)/i;
let s=text.trim().replace(chat,'').replace(/^(?:[-*•]\s*|\d+[.)]\s+|\[[^\]]+\]\s*)/,'').trim();
s=s.replace(/^\d{1,2}[./-]\d{1,2}[./-]\d{2,4},?\s+\d\d?:\d\d(?:\s*[ap]m)?\s+-\s+[^:]+:\s*/i,'');
let original=s;s=s.replace(/^(?:decision|question|ignore)\s*:\s*/i,'');
const find=re=>s.match(re)?.[0]||'',value=re=>s.match(re)?.[1]?.trim()||'';
let m=detectMoney(s),email=find(/[\w.+-]+@[\w.-]+\.[a-z]{2,}/i),url=find(/https?:\/\/[^\s|]+/i).replace(/[.,;]$/,''),d=dateIn(s),phone=s.replace(/\b(?:20\d\d-\d\d-\d\d|\d\d?[./-]\d\d?[./-]20\d\d)\b/g,'').replace(m.match,'').match(/(?:\+?\d[\s().-]*){8,15}/)?.[0].trim()||'';
const when=[...s.matchAll(/\b([01]?\d|2[0-3])(?::([0-5]\d)\s*(am|pm)?|\s*(am|pm))\b/ig)],times=when.map(t=>{let period=t[3]||t[4];return pad(period?+t[1]%12+(/pm/i.test(period)?12:0):+t[1])+':'+(t[2]||'00')});
let kind=/^(?:awareness|alert|risk|warning)\b/i.test(s)?kinds[1]:/^remark/i.test(s)?kinds[2]:/^notation/i.test(s)?kinds[3]:kinds[0];
let status=/deposit\s*(?:paid|sent)|partially paid|paid (?:a )?deposit/i.test(s)?pay[1]:/\b(?:unpaid|not paid|not yet paid)\b/i.test(s)?pay[0]:/\b(paid|settled)\b/i.test(s)?pay[2]:pay[0];
const roleWord=/\b(photographer|videographer|florist|coordinator|planner|designer|assistant|supplier|manager|chef|caterer|producer|dj|editor|host|speaker)\b/i;
let key=s.match(/^(task|to.?do|contact|vendor|person|people|note|remark|notation|awareness(?: alert)?|risk|alert|warning|venue|place|rental|location|schedule|cue|expense|budget|income|cost|funding|invoice)\s*[:–-]\s*/i),label=key?.[1].toLowerCase()||'';
let explicit=label?(/task|to.?do/.test(label)?'tasks':/vendor|contact|person|people/.test(label)?'people':/venue|place|rental|location/.test(label)?'venues':/schedule|cue/.test(label)?'schedule':/expense|budget|cost|invoice/.test(label)?'expenses':/income|funding/.test(label)?'income':'notes'):'';
let k=force||(/^(?:decision|question|ignore)\b/i.test(original)||/\?\s*$/.test(s)&&!explicit?'notes':'')||explicit||(/^(?:gear|equipment|supplies|radio|headset|device|walkie[- ]?talkie)\b|\b(?:radios?|headsets?|walkie[- ]?talkies?)\b.*\b(?:ready|assigned|channel|renting)\b/i.test(s)?'gear':'')||(/^(?:note|remark|notation|awareness|risk|alert|warning)\b/i.test(s)?'notes':
/^(?:task|to.?do|call|send|confirm|contact|review|prepare|arrange|order|pay|buy|finali[sz]e|book|check|ask|email|follow up|approve|design|create|meet with|reserve|collect|print|deliver|hire|submit)\b/i.test(s)?'tasks':
/^(?:income|funding|sponsor|revenue|ticket sales|grant|donation|received)|\b(?:sponsorship|funding)\b/i.test(s)?'income':
/^(?:expense|cost|budget|invoice)\b/i.test(s)?'expenses':
/^(?:vendor|person|people)\b/i.test(s)?'people':
/^(?:venue|place|rental|location)\b|\b(?:guests|capacity|seats|event hall|photo studio|ballroom|conference room)\b|maps\.|2gis/i.test(s)?'venues':
/^(?:schedule|cue)\b/i.test(s)||times.length&&(d||times.length===2)?'schedule':
email||phone||roleWord.test(s)&&/\s/.test(s)?'people':m.match?'expenses':/\bdue\b/i.test(s)?'tasks':'notes');
let raw=s.slice(key?.[0].length||0),parts=raw.split(/\s*\|\s*|\s+[-–—]\s+|,\s+(?!\d{3})/),name=parts[0];
for(let r of [m.match,d,phone,email,url,...when.map(x=>x[0])])if(r)name=name.replace(r,'');
if(k==='people')name=name.replace(roleWord,'').replace(/\(\s*\)/g,'');
name=name.replace(/\b(?:assigned to|owner|due|deadline|tomorrow|today|deposit paid|paid|unpaid|received|confirmed|expected|urgent|high priority|priority|capacity|quoted?)\b.*$/i,'').replace(/\s+\b(?:at|by|on)\s+.*$/i,'').replace(/\s*\d+\s*(?:guests|seats|pax)\b.*/i,'').replace(/^\s*[:,-]+\s*|\s*[:,-]+\s*$/g,'').trim()||email||url||parts.find(t=>/[a-z]{3}/i.test(t))||raw;
let item={id:uid(),name:name.slice(0,180),tags:(s.match(/#[\p{L}\d_-]+/gu)||[]).map(t=>t.slice(1)).join(', '),source:text},cash={currency:m.currency,amount:m.amount};
if(d&&(!Number.isFinite(Date.parse(d))||new Date(d+'T00:00Z').toISOString().slice(0,10)!==d))d='';
let dayOf=d||(k==='schedule'?p().start||'':''),start=dayOf?dayOf+'T'+(times[0]||'09:00'):'',end=times[1]&&dayOf?dayOf+'T'+times[1]:start?wall(instant(start,p().tz)+3600000,p().tz):'';
if(start&&end&&end<=start)end=new Date(Date.parse(dayOf+'T00:00Z')+86400000).toISOString().slice(0,10)+'T'+times[1];
let owner=value(/(?:assigned to|owner[: ]+|(?:^|\s)@)\s*([\p{L}][\p{L}\d .'-]+?)(?=\s+(?:due|by|on|at|priority|urgent)\b|[|,;]|$)/iu),loc=value(/(?:\blocation[: ]+|\baddress[: ]+|\bat\s+(?!\d))([^|;]+)/i),contact=value(/(?:contact|backup)[: ]+([^|;]+)/i);
const extras=parts.slice(1).filter(t=>t&&!/^(?:contact|backup|phone|mobile|email|owner|assigned to)\b/i.test(t)&&!/(?:\+?\d[\s().-]*){8,15}/.test(t)&&!detectMoney(t).match&&!dateIn(t)&&!/@|https?:|guests|capacity|assigned|owner|\d:\d\d/i.test(t));
const received=/\breceived\b/i.test(s)&&!/\bnot received/i.test(s),paidWhen=d||day(),dueTime=times[0]||'';
const priceFor=key=>{let part=parts.find(t=>new RegExp('^'+key,'i').test(t));if(part){let n=detectMoney(part).amount;if(n!=='')return n}};
let data={
 gear:{...parseGear(s),owner},
 people:{...cash,email,phone,status,role:find(roleWord)||extras[0]||'',backup:contact,body:raw,time:start,until:times[1]?end:''},
 venues:{...cash,address:loc||extras[0]||'',url,contact,capacity:value(/(\d+)\s*(?:guests|people|pax|seats)/i)||value(/capacity[: ]+(\d+)/i),platform:/2gis/i.test(url)?'2GIS':/google|maps/i.test(url)?'Google Maps':'Custom Site',time:start,until:times[1]?end:'',backup:/plan b|backup/i.test(s),status:vStatuses.slice().reverse().find(x=>new RegExp('\\b'+x+'\\b','i').test(s))||'Researching'},
 expenses:{planned:priceFor('planned')??m.amount,actual:priceFor('actual')??priceFor('deposit paid')??(status==='Paid'?m.amount:''),currency:m.currency,category:list(p().categories).find(x=>s.toLowerCase().includes(x.toLowerCase()))||'Other',status,due:status==='Paid'?'':d,dueTime,deadlineType:/deposit due/i.test(s)?'Deposit':'Payment',paid:status==='Paid'?paidWhen:''},
 income:{...cash,status:received?'Received':/\bconfirmed\b/i.test(s)?'Confirmed':'Expected',due:received?'':d,dueTime,paid:received?paidWhen:''},
 tasks:{owner,due:d,phase:value(/\bphase[: ]+([^|;]+)/i)||'Planning',priority:priority.slice().reverse().find(x=>new RegExp('\\b'+x+'\\b','i').test(s))||'Medium',done:false},
 notes:{name:raw.slice(0,75),body:raw,kind,severity:kind===kinds[1]?'High':'Low',updated:Date.now()},
 schedule:{start,end,location:loc||extras[0]||'',status:'Upcoming',owner}
};
let r={k,item:Object.assign(item,data[k]),checked:true};if(['expenses','income'].includes(k)){item.owner=owner;if(!m.match)item.currencyMissing=true}
return force?r:labelItem(r,lineTag({k,item:{...item,source:original}}))}
function parseObject(o,k=''){
if(o==null||typeof o!=='object')return parseLine(String(o??''),k);
let v=Object.fromEntries(Object.entries(o).map(([k,v])=>[headerCode(k),v]));
for(let key of Object.keys(v)){
 let dest=mapKey(key).toLowerCase();
 if(dest&&v[dest]==null)v[dest]=v[key]
}
let alias={contactperson:'contact',backupcontact:'backup',internalnotes:'body',area:'address',prioritylevel:'priority'};for(let [n,key] of Object.entries(alias))if(v[n]!=null&&v[key]==null)v[key]=v[n];
let force=k||(v.venue?'venues':v.task?'tasks':v.person?'people':'')||guessKind({...v,entryType:v.entrytype,deviceId:v.deviceid})||(['remark','notation','alert'].includes(headerCode(v.type))?'notes':v.kind||v.body?'notes':'');
// Use the original row for the review preview only. Private columns must never
// be interpreted as a public title, address, location or other missing field.
let name=String(v.name||v.item||v.task||v.venue||v.person||v.description||(force==='income'&&v.source)||'');
let r=parseLine('',force||parseLine(name).k),x=r.item;
x.source=Object.values(o).filter(a=>a!==null&&typeof a!=='object').join(' | ');
for(let key of ['name','role','phone','email','backup','tags','amount','currency','address','url','contact','capacity','planned','actual','category','phase','owner','body','location','start','end','due','paid','time','until','manual','dueTime','deadlineType','phase','platform','pros','cons','planB','specs','checks','priority','status','kind','severity','needed','ready','sourceType','storage','deviceId','deviceType','channel','callSign','devicePhone','outTime','inTime','outInitials','inInitials','condition','preset','lead','shift','liveStatus','visibility','rateType','units','entryType','approval','invoice','method','staffRole','comms'])if(v[key.toLowerCase()]!=null&&['string','number'].includes(typeof v[key.toLowerCase()]))x[key]=String(v[key.toLowerCase()]);
x.name=name||(r.k==='notes'?String(x.body||'').slice(0,75):'');if(r.k==='notes'&&!x.body)x.body=x.name;if(v.duedate)x.due=dateIn(String(v.duedate));if(v.assignedto)x.owner=String(v.assignedto);if(r.k==='expenses'&&x.amount!=null&&(v.planned==null||v.planned===''))x.planned=x.amount;
if(r.k==='notes'){
 let kind=headerCode(v.kind||v.type);
 x.kind=kinds.find(n=>headerCode(n)===kind)||(['alert','awareness','risk','warning'].includes(kind)?kinds[1]:x.kind);
 if(!v.severity&&x.kind===kinds[1])x.severity='High'
}
for(let key of ['due','paid'])if(x[key])x[key]=dateIn(String(x[key]));
for(let key of ['start','end','time','until'])if(x[key]){
 let t=String(x[key]).trim().replace(' ','T');
 if(/^\d\d?:\d\d$/.test(t))t=(dateIn(String(v.date||''))||p().start||'')+'T'+t.padStart(5,'0');
 if(/Z$|[+-]\d\d:\d\d$/.test(t)&&!isNaN(Date.parse(t)))t=wall(Date.parse(t),p().tz);
 x[key]=t.slice(0,16)
}
if(r.k==='schedule'){
 let date=dateIn(String(v.date||''));
 if(date&&!v.start)x.start=date+'T09:00';
 if(!v.end&&x.start&&validWall(x.start,p().tz))x.end=wall(instant(x.start,p().tz)+3600000,p().tz)
}
if(r.k==='venues'&&!v.platform&&x.url)x.platform=/2gis/i.test(x.url)?'2GIS':/google|maps/i.test(x.url)?'Google Maps':'Custom Site';
if(Array.isArray(v.tags))x.tags=v.tags.join(', ');
for(let key of ['done','pin','ack','milestone','backup','tested','returned'])if(v[key]!=null&&(key!=='backup'||r.k==='venues'))x[key]=/^(?:yes|true|1|done|completed)$/i.test(String(v[key]));
const enums={gear:gearStates,people:pay,expenses:pay,income:fund,venues:vStatuses,schedule:cueStatuses};
if(enums[r.k])x.status=enums[r.k].find(t=>t.toLowerCase()===String(x.status||'').toLowerCase())||enums[r.k][0];
if(['expenses','income'].includes(r.k)&&settled(x)&&!x.paid)x.paid=day();
if(r.k==='expenses'&&x.status==='Paid'&&(v.actual==null||v.actual===''))x.actual=x.planned;
if(r.k==='tasks')x.priority=priority.find(t=>t.toLowerCase()===String(x.priority||'').toLowerCase())||'Medium';
for(let key of ['amount','actual','planned'])if(x[key]&&isNaN(+x[key])){let parsed=detectMoney(String(x[key]));x[key]=parsed.match?parsed.amount:String(x[key]).replace(/[,\s]/g,'');if(parsed.match&&!v.currency)x.currency=parsed.currency}
if(r.k==='gear'){if(v.source&&!v.sourcetype)x.sourceType=String(v.source);if(!v.devicetype)x.deviceType=parseGear(name).deviceType}
if(['expenses','income'].includes(r.k)||['gear','venues','people'].includes(r.k)&&x.amount!=null&&x.amount!=='')x.currencyMissing=!String(v.currency||'').trim()&&!['amount','actual','planned'].some(key=>detectMoney(String(v[key]??'')).match);
if(r.k==='people'){for(let [field,values] of [['visibility',visibilityLevels],['preset',roles],['rateType',ratesBy],['liveStatus',arrival]])if(x[field])x[field]=values.find(t=>headerCode(t)===headerCode(x[field]))||x[field]}
if(!force)labelItem(r,lineTag({k:r.k,item:{...x,source:x.name}}));
return {...r,mapped:Object.keys(o).map(z=>mapKey(z)||z)}}
function parseText(raw){let s=raw.trim();if(!s)return [];
if(/^[{[]/.test(s))try{let j=JSON.parse(s);if(j.format==='SortFlow-1'&&j.project)throw new Error('Use Restore JSON in Files & Converter to preserve this project.');if(Array.isArray(j))return j.map(x=>typeof x==='object'&&x?parseObject(x):parseLine(String(x)));let rows=types.slice(0,-1).flatMap(k=>Array.isArray(j[k])?j[k].map(o=>parseObject(o,k)):[]);return rows.length?rows:[parseObject(j)]}catch(err){if(!(err instanceof SyntaxError))throw err}
let grid=gridText(s);if(grid[0]?.length>1&&grid[0].some(h=>/^(?:type|email|task|person|item|name|venue|amount|title|source|currency|role|planned|start|kind|priority)$/i.test(h)))return grid.slice(1).map(row=>parseObject(Object.fromEntries(grid[0].map((h,i)=>[h,row[i]||'']))));
return s.split(/\r?\n/).map(x=>x.trim()).filter(Boolean).map(x=>parseLine(x))}
const sorterEngine={extract:parseText};
function inbox(){return '<section id="inbox" class="card cardpad drop block"><div class="panelhead"><h2>Quick input</h2>'+btn('sample','Try sample data','FileText','link')+'</div><textarea class="biginput" id="dump" aria-label="Inbox text" placeholder="Paste messages, quotes, schedules or lists here. Use a new line for each item.">'+e(drafts[p().id])+'</textarea><div class="actions">'+btn('inputFile','Upload spreadsheet or text','Upload')+btn('mapSheet','Map columns','ListFilter')+'<small id="inputStats">'+e(stats())+'</small><span class="tail"></span>'+btn('direct','Add directly')+btn('sort','Sort & organize','ListChecks','btn primary')+'</div></section>'+reviewUI()}
async function textFile(f,convert=false){if(!f)return;if(!/\.(txt|csv|md|json)$/i.test(f.name)||f.size>3000000)return toast('Choose a text, CSV, Markdown or JSON file under 3 MB.');let dest=p().id,s=await f.text();if(p().id!==dest)return toast('Project changed. Choose the file again.');if(convert){gridRows=null;converted=s;saveConverter();render();return}if(drafts[p().id]?.trim()&&!confirm('Replace the current inbox draft with this file?'))return;drafts[p().id]=s;sortMeta=f.name+' · '+Math.ceil(f.size/1024)+' KB';reviews=[];saveReview();render()}
function extract(direct=false){let s=$('#dump').value;if(!s.trim())return toast('Paste text or try the sample first.');if(!direct||!reviews.length)reviews=sorterEngine.extract(s);saveReview();if(!reviews.length)return toast('No rows found.');if(direct)return merge();render();$('#review')?.scrollIntoView({block:'nearest',behavior:'smooth'})}
function merge(){let selected=reviews.filter(x=>x.checked&&x.chat!=='Ignore'),matches=duplicatePlan(true);
let at=reviews.findIndex(r=>matches.has(r)&&!['merge','separate'].includes(r.duplicate));
if(at>=0){reviewPage=Math.floor(at/50);render();$('#review')?.scrollIntoView();return toast('Choose Merge or Keep Separate for each duplicate.')}
if(!selected.length)return toast('Select at least one item.');
for(let row of selected){
 let {k,item:x}=row;
 let err=!x.name.trim()?'Enter a record name before merging.':checksFor(k,x,{},true)||validateMoney(x);
 if(k==='schedule'&&(!x.start||!x.end||x.end<=x.start||!validWall(x.start,p().tz)||!validWall(x.end,p().tz)))err='Review start and end times.';
 if(k==='venues'&&x.url&&!validSite(x.url))err='Use a valid venue link.';
 if(err){const i=reviews.indexOf(row);reviewPage=Math.floor(i/50);render();$('#review')?.scrollIntoView();return toast((x.name||'Row '+(i+1))+' · '+err)}
}
change(()=>{let q=p();
for(let row of selected){let {k,item}=row,target=matches.get(row);if(target&&row.duplicate==='merge')combineRow(target,row);else q[k].push(item);registerTags(q,item)}
for(let x of q.people)if(x.lead&&!x.leadId){let lead=personByName(q,x.lead);if(lead&&hierarchyValid(x.id,lead.id))x.leadId=lead.id}
for(let k of ['gear','expenses','income','schedule','tasks'])for(let x of q[k])linkOwner(q,x);
reviews=reviews.filter(x=>!x.checked);drafts[p().id]=reviews.map(x=>x.item.source).join('\n');sortMeta='';reviewStore[p().id]=reviews;metaStore[p().id]=''},selected.length+' items processed in '+p().name)}


let dbPromise,mediaURLs=new Map(),outputSections=[...types];
function database(){return dbPromise??=new Promise((resolve,reject)=>{let r=indexedDB.open('SortFlowMedia-'+(session.mediaID||session.user.id),1);r.onupgradeneeded=()=>r.result.createObjectStore('images');r.onerror=()=>reject(r.error);r.onsuccess=()=>resolve(r.result)})}
async function media(key,file){if(session.demo){if(file)memoryImages.set(key,file);return memoryImages.get(key)}let db=await database();return new Promise((ok,no)=>{let t=db.transaction('images',file?'readwrite':'readonly'),s=t.objectStore('images'),r=file?s.put(file,key):s.get(key);t.oncomplete=()=>ok(r.result);t.onabort=()=>no(t.error);t.onerror=()=>no(t.error)})}
function imageData(blob){return new Promise((ok,no)=>{let r=new FileReader();r.onload=()=>ok(r.result);r.onerror=no;r.readAsDataURL(blob)})}
async function storeImage(file,tag='Reference'){if(!/^image\/(jpeg|png|gif|webp|avif|bmp)$/i.test(file.type))throw Error('Choose a PNG, JPEG, WebP, GIF, AVIF or BMP image.');let id=uid(),url=URL.createObjectURL(file),img=new Image();img.src=url;try{await img.decode()}catch{URL.revokeObjectURL(url);throw Error('This image could not be decoded.')}try{await media(id,file);await saveThumb(id,img).catch(()=>{})}finally{URL.revokeObjectURL(url)}return {id,name:file.name||'Pasted image',filename:file.name||'Image.png',media:id,tag,include:false}}
function thumb(x,small=false){
 let key=x.media+(small?'-thumb':'');
 return '<img loading="lazy" alt="'+e(x.name)+'" data-media="'+e(x.media)+'" '+(small?'data-small="yes" ':'')+(mediaURLs.has(key)?'src="'+mediaURLs.get(key)+'"':'')+'>'
}
async function hydrateImage(img){
 let id=img.dataset.media,small=!!img.dataset.small,key=id+(small?'-thumb':'');
 try{
  if(!mediaURLs.has(key)){
   let blob=await media(key);if(!blob&&small)blob=await media(id);
   if(!blob)throw Error('Missing media');
   if(!mediaURLs.has(key))mediaURLs.set(key,URL.createObjectURL(blob))
  }
  img.src=mediaURLs.get(key)
 }catch{img.alt='Image unavailable · '+img.alt}
}
function hydrate(){$$('img[data-media]:not([src])').forEach(hydrateImage)}
async function importImages(files){let q=p(),arr=[];for(let f of files){try{arr.push(await storeImage(f))}catch(err){toast(err.message)}}if(!arr.length)return;change(()=>q.files.unshift(...arr),'Saved '+arr.length+' image'+(arr.length>1?'s':''));if(arr.length===1)edit('files',arr[0].id)}
function pickFile(accept,cb,multi=false){let f=document.createElement('input');f.type='file';f.accept=accept;f.multiple=multi;f.onchange=async()=>{if(f.files.length)try{await cb(multi?[...f.files]:f.files[0])}catch(err){toast(err.message)}};f.click()}
function gallery(files=filtered('files')){return '<div class="notegrid">'+(files.map(x=>'<div class="card imagecard"><button class="photo" '+act('lightbox',x.id)+'>'+thumb(x,true)+'</button><div class="cardpad"><div class="row">'+badge(x.tag)+ib('downloadImage','Download','Download image',x.id,'icon tail')+ib('edit','Pencil','Edit image',ref('files',x))+'</div><h3>'+e(x.name)+'</h3><p class="muted">'+e(x.body)+'</p>'+imageLink(x)+tags(x)+'<label class="checklabel"><input type="checkbox" '+act('include',x.id)+(x.include?' checked':'')+'>Include in client deck</label></div></div>').join('')||empty('No images to show.','Image'))+'</div>'}
function filePage(){
let tabs='<div class="actions block">'+[['vault','Image vault'],['exports','Project exports'],['convert','Quick converter']].map(([k,t])=>btn('fileMode',t,'','pill '+(fileMode===k?'on':''),k)).join('')+'</div>';
if(fileMode==='vault')return tabs+'<button class="drop card imageDrop" id="images" data-a="upload">'+ic('ImagePlus',32)+'<h3>Choose images, drop here or paste from your clipboard</h3><span class="muted">Venue photos, receipts, floor plans and slides</span></button>'+filters('files',[['mediaType',[['','All image types'],'Venue','Receipt','Floor Plan','Reference','Slide']],['link',[['','All linked records'],...chooseLink().slice(1)]]])+'<div id="records">'+gallery()+'</div>';
if(fileMode==='convert')return tabs+'<div class="card cardpad block drop" id="raw"><div class="panelhead"><h2 id="converter-heading">Text, Excel, CSV or Markdown</h2>'+btn('inputFile','Upload file','FileUp')+'</div><textarea class="biginput" id="converter" aria-labelledby="converter-heading" placeholder="Paste text, a CSV spreadsheet or a Markdown table…">'+e(converted)+'</textarea>'+formatButtons(true)+'</div><div class="card cardpad"><h2>Editable table</h2><div id="converted">'+previewTable()+'</div></div>';
return tabs+'<div class="card cardpad block"><h2>Export project data</h2><p class="muted">Choose one or more sections. Exports include internal information. Use Client Deck for approved material.</p><div class="formgrid">'+types.map(k=>'<div class="row"><label class="checklabel"><input type="checkbox" data-export="'+k+'" '+(outputSections.includes(k)?'checked':'')+'>'+e(names[k])+'</label>'+btn('quickExport','CSV','Download','link tail',k,'title="Download '+e(names[k])+' as CSV"')+'</div>').join('')+'</div>'+formatButtons()+'</div><div class="card cardpad"><h2>Full project backup</h2><p class="muted">Backups are unencrypted. They include private notes and history, drafts, contact details, locked rates, settings and original images. Keep them private. Restore only trusted backups as separate projects.</p><div class="actions">'+btn('backup','Save JSON','Download')+btn('restore','Restore JSON','Upload')+'</div></div>'}
function formatButtons(raw=false){return '<div class="actions">'+[['xlsx','Excel .xlsx','FileSpreadsheet'],['pdf','Print / PDF','Printer'],['doc','Word .doc','FileText'],['csv','CSV','FileSpreadsheet'],['md','Markdown','FileDown']].map(([k,t,i])=>btn('export',t,i,'btn',(raw?'raw:':'')+k)).join('')+(raw?btn('copyTable','Copy table','Copy'):'')+'</div>'}
function download(name,data,type='text/plain'){const b=data instanceof Blob?data:new Blob([data],{type}),a=document.createElement('a'),url=URL.createObjectURL(b);a.href=url;a.download=name.replace(/[\\/:*?"<>|]+/g,'-');document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000)}
const columns={gear:'name needed ready missing sourceType status owner body storage amount currency deviceId deviceType channel callSign devicePhone tested returned outTime inTime outInitials inInitials condition tags baseAmount base rate',people:'name role preset lead rateType shift units liveStatus visibility email phone backup amount currency status time until body tags baseQuote base rate',venues:'name address url platform capacity contact status time until amount currency pros cons backup planB specs active tags',schedule:'cueNumber name start end localStart localEnd staffRole owner location comms status body',expenses:'name category planned actual currency rate basePlanned baseAmount base status due dueTime deadlineType paid receipt tags entryType approval invoice method owner variance',income:'name amount currency rate baseAmount base status due dueTime paid tags category approval invoice method owner baseActual variance',tasks:'name phase owner due priority done milestone tags',notes:'name kind body severity tags checks link pin ack public updated',files:'name tag body link include tags'};
// Keep numeric values numeric. Treat all other values as untrusted, including arrays from imported JSON.
function csvCell(value){
 const text=String(value??'');
 const guard=typeof value!=='number'&&/^[\s\x00-\x1f\x7f\u200b-\u200f]*[=@+\-＝＠＋－]/u.test(text);
 return '"'+(guard?"'":'')+text.replace(/"/g,'""')+'"'
}
const csv=rows=>rows.map(r=>r.map(csvCell).join(',')).join('\r\n');
function markdownText(v){
 return String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replace(/[\\`\[\]*_~|]/g,'\\$&').replace(/\r\n?|\n/g,'<br>')
}
function markdown(rows){if(!rows.length)return '';let n=Math.max(...rows.map(r=>r.length)),line=r=>'| '+Array.from({length:n},(_,i)=>markdownText(r[i])).join(' | ')+' |';return [line(rows[0]),line(Array(n).fill('---')),...rows.slice(1).map(line)].join('\n')}
async function printHtml(body,deck=false){let root=$('#printRoot');root.innerHTML=(deck?'<style>@page{size:landscape;margin:'+(body.includes('class="paper"')?'11mm':'0')+'}</style>':'')+body;let imgs=$$('img',root);await Promise.all(imgs.map(async x=>{let alt=x.alt;
 try{x.loading='eager';if(!x.src&&x.dataset.media)await hydrateImage(x);await x.decode()}
 catch{
  let fallback=document.createElement('span');
  fallback.textContent='Image unavailable'+(alt?' · '+alt:'');
  fallback.style.cssText='display:block;background:white;color:black;padding:8px;overflow-wrap:anywhere';
  x.replaceWith(fallback)
 }}));window.print()}
function exportTables(fmt,raw=false,selected=outputSections){
let data=raw?[{name:'Converted data',data:currentRows()}]:projectTables(selected),title=raw?'SortFlow conversion':p().name;if(!data.length||!data[0].data.length)return toast('Select a section or enter some text first.');
if(fmt==='xlsx')return exportExcel(title,data,raw?[]:selected);
if(fmt==='csv')return download(title+(!raw&&data.length===1?' - '+data[0].name:'')+'.csv','\ufeff'+data.map(t=>(data.length>1?csv([[t.name]])+'\r\n':'')+csv(t.data)).join('\r\n\r\n'),'text/csv;charset=utf-8');
if(fmt==='md')return download(title+'.md',data.map(t=>'## '+t.name+'\n\n'+markdown(t.data)).join('\n\n'),'text/markdown');
let html='<h1>'+e(title)+'</h1>'+(!raw?'<p>'+e([range(p()),p().place,p().base].filter(Boolean).join(' · '))+'</p>':'')+data.flatMap(t=>splitTables(t,fmt==='pdf'?8:10)).map(({name,data})=>'<section><h2>'+e(name)+'</h2><table>'+data.map((r,i)=>'<tr>'+r.map(x=>i?'<td>'+e(x)+'</td>':'<th>'+e(x)+'</th>').join('')+'</tr>').join('')+'</table></section>').join('');
if(fmt==='pdf')return printHtml(html);
download(title+'.doc','\ufeff<!doctype html><html><head><meta charset="utf-8"><style>body{font-family:Arial;color:#262944}h1{color:#5d51c9}table{border-collapse:collapse;font-size:9pt;width:100%}td,th{border:1px solid #d6dae2;padding:5px;text-align:left}th{background:#eeeffb}</style></head><body>'+html+'</body></html>','application/msword')}
async function backup(forCloud=false){let q=structuredClone(p()),inbox={converter:converted,text:drafts[q.id]||'',review:structuredClone(reviewStore[q.id]||[]),meta:metaStore[q.id]||''};toast('Preparing project backup…');for(let x of q.files){let f=await media(x.media);if(!f)throw Error('Missing image: '+x.name);x.data=await imageData(f)}
if(forCloud===true)return JSON.stringify({format:'SortFlow-1',project:q,inbox});download(q.name+'.json',JSON.stringify({format:'SortFlow-1',project:q,inbox},null,2),'application/json');toast('Backup ready.')}
async function restore(f){const bad=()=>{throw Error('Choose a valid SortFlow JSON backup.')};
let data;try{data=JSON.parse(await f.text(),(key,val)=>{if(key==='__proto__')bad();return val})}catch{bad()}
const {format,project:q,inbox}=data||{};
const zone=v=>typeof v==='string'&&validZone(v),id=v=>typeof v==='string'&&/^[-\w]+$/.test(v);
if(!Array.isArray(q?.clocks)||!zone(q.tz)||!q.clocks.every(zone)||Array.isArray(q.tags)||typeof q.tags!=='object')bad();
if(format!=='SortFlow-1'||!q||!modes[q.mode]||!currencies.includes(q.base)||!q.deck?.show||!q.tags||!q.name||!pStatuses.includes(q.status))bad();
if((q.start&&typeof q.start!=='string')||(q.end&&typeof q.end!=='string')||!Array.isArray(q.deck.show)||!Number.isInteger(q.mode)||typeof q.name!=='string'||typeof q.categories!=='string'||!Array.isArray(q.clocks))bad();if(!Array.isArray(q.sites)||q.sites.some(x=>typeof x?.name!=='string'||!validSite(x.url)))bad();
if(inbox&&(!Array.isArray(inbox.review)||inbox.review.some(r=>!types.slice(0,-1).includes(r.k)||r.mapped&&!Array.isArray(r.mapped)||typeof r.item?.name!=='string'||!id(r.item?.id)||typeof r.item?.source!=='string')||typeof inbox.text!=='string'))bad();
if(q.deck.approved!=null&&typeof q.deck.approved!=='boolean')bad();
if(q.deck.log!=null&&(!Array.isArray(q.deck.log)||q.deck.log.some(x=>!x||!Number.isFinite(x.time)||typeof x.detail!=='string')))bad();
if(q.nav&&Object.keys(q.nav).some(n=>!Object.hasOwn(baseNav,n)))bad();
if(q.overrides&&Object.entries(q.overrides).some(([c,r])=>!currencies.includes(c)||!(+r>0)||!Number.isFinite(+r)))bad();
if(!q.gear)q.gear=[];const ids=new Set();
for(let k of types){if(!Array.isArray(q[k]))bad();for(let x of q[k]){if(!x||typeof x.name!=='string'||!x.name||!id(x.id)||ids.has(x.id)||x.currency&&!currencies.includes(x.currency)||x.lock&&!currencies.includes(x.lock.base)||x.priority&&!priority.includes(x.priority))bad();ids.add(x.id);
if(x.signouts!=null&&(!Array.isArray(x.signouts)||x.signouts.some(o=>!o||typeof o!=='object')))bad();
if(x.ownerId!=null&&typeof x.ownerId!=='string'||x.leadId!=null&&typeof x.leadId!=='string'||x.deviceId!=null&&typeof x.deviceId!=='string')bad();
if(['public','include','milestone','active'].some(key=>x[key]!=null&&typeof x[key]!=='boolean'))bad();
if(x.lock&&(!Number.isFinite(x.lock.rate)||!(x.lock.rate>0)||x.lock.byBase&&Object.values(x.lock.byBase).some(r=>!Number.isFinite(r)||r<=0)))bad();
if(x.history&&(!Array.isArray(x.history)||x.history.some(v=>!v||v.version&&v.version.id!==x.id)))bad();
if(['expenses','income','people','venues'].includes(k)&&!currencies.includes(x.currency))bad();
if(k==='schedule'&&(![x.start,x.end].every(v=>!v||typeof v==='string'&&/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(v)&&isFinite(instant(v,q.tz)))))bad();
if(['start','end','paid','due','time'].some(k=>x[k]&&typeof x[k]!=='string'))bad();if(x.link&&(typeof x.link!=='string'||x.link.split(':').length!==2||!types.includes(x.link.split(':')[0]))||x.history&&!Array.isArray(x.history)||x.checked&&!Array.isArray(x.checked)||x.checks&&typeof x.checks!=='string'||x.tags&&typeof x.tags!=='string'||x.rate&&typeof x.rate!=='number')bad()}}
for(let x of q.files){if(!/^data:image\/(jpeg|png|gif|webp|avif|bmp);base64,/i.test(x.data))bad();let bytes=Uint8Array.from(atob(x.data.split(',')[1]),c=>c.charCodeAt(0)),blob=new Blob([bytes],{type:x.data.slice(5,x.data.indexOf(';'))});let stored=await storeImage(blob,x.tag);x.media=stored.media;delete x.data}
q.id=uid();if(state.projects.some(x=>x.name===q.name))q.name+=' (restored)';change(()=>{if(inbox){if(typeof inbox.converter==='string'){try{localStorage.setItem('sortflow.converter.'+q.id,JSON.stringify(inbox.converter))}catch{unsavedConversions.set(q.id,inbox.converter);toast('Restored conversion draft is too large to autosave. Download it before closing.')}}drafts[q.id]=inbox.text;reviewStore[q.id]=inbox.review;metaStore[q.id]=inbox.meta||''}state.projects.unshift(q);state.active=q.id;upgradeWorkspace();resetView()},'Restored as a separate project.')}
async function copyText(s){try{await navigator.clipboard.writeText(s);toast('Copied to clipboard.')}catch{modal('Copy text',field('Select and copy the text below','copy',s,'area'));$('[name=copy]').select()}}
const visibility=['Overview','Venues','Schedule','Milestones','Visuals','Public remarks','Total quote','Vendor costs','Profit margins','Internal remarks','Awareness alerts','Client feedback','Client change log','Approval status'];
function slides(){let q=p(),d=q.deck,t=totals(),out=[],show=(k,title,lines=[],images=[])=>{if(!d.show.includes(k))return;let rows=lines.filter(Boolean).flatMap(s=>String(s).match(/[\s\S]{1,290}/gu)||[]);if(!rows.length&&!images.length)return;
 while(rows.length||images.length){
  let group=[],size=0;
  while(rows.length&&group.length<6&&(!group.length||size+rows[0].length<=440)){let value=rows.shift();group.push(value);size+=value.length+38}
  out.push({title,rows:group,images:images.splice(0,2)})
 }};
show('Overview',q.name,[modes[q.mode][0],range(q),q.place,d.intro]);
show('Venues','Venues',q.venues.filter(x=>x.active||['Shortlisted','Booked'].includes(x.status)).map(x=>[x.name,x.address,x.capacity?x.capacity+' guests':'',x.status].filter(Boolean).join(' · ')));
show('Schedule','Schedule · '+q.tz,cues().filter(x=>x.start).map(x=>date(x.start)+' · '+x.start.slice(11)+'–'+x.end?.slice(11)+' · '+x.name+(x.location?' · '+x.location:'')));
show('Milestones','Deliverables & milestones',q.tasks.filter(x=>x.milestone===true).map(x=>x.name+' · '+(x.done?'Complete':date(x.due))));
show('Visuals','Project visuals',[],q.files.filter(x=>x.include===true&&x.id!==d.logo));
let notes=x=>x.name+(x.body?' — '+x.body:'');show('Public remarks','Remarks',q.notes.filter(x=>x.kind==='Remark'&&x.public===true).map(notes));
show('Total quote','Total package',[d.quote!==''&&d.quote!=null?money(d.quote):'']);
show('Client change log','Client change log',(d.log||[]).map(x=>[new Date(x.time).toLocaleDateString(),x.reviewer,x.detail].filter(Boolean).join(' · ')));
show('Approval status','Approval status',[d.approved?'Approved':'Open for review']);
show('Vendor costs','Vendor costs',q.people.filter(x=>teamSafe(x)&&!x.currencyMissing&&personPrice(x)>0).map(x=>x.name+' · '+money(personPrice(x),x.currency)+' '+x.currency));
let quote=d.quote!==''&&d.quote!=null?num(d.quote):t.income;show('Profit margins','Financial summary',t.missing?['Complete currency conversions to calculate margins.']:['Actual costs · '+money(t.spent),'Margin · '+(quote?((quote-t.spent)/quote*100).toFixed(1)+'%':'No quote')]);
show('Internal remarks','Internal remarks',q.notes.filter(x=>x.kind==='Remark'&&!x.public).map(notes));show('Awareness alerts','Awareness alerts',q.notes.filter(x=>x.kind==='Awareness Alert').map(notes));
show('Client feedback','Client feedback & approval',[d.feedback]);return out}
function slideCard(s,i,total){let d=p().deck,logo=p().files.find(x=>x.id===d.logo&&x.include===true);return '<article class="slide" style="--brand:'+color(d.accent)+'"><div class="row">'+(logo?thumb(logo):'<b class="brandDot"></b>')+e(d.presenter||p().name)+'<span class="tail">'+(i+1)+' / '+total+'</span></div><div class="slidebody"><div><h1>'+e(s.title)+'</h1>'+s.rows.map(x=>'<p>'+e(x)+'</p>').join('')+'</div>'+s.images.filter(x=>x!==logo||x.include).map(x=>'<figure>'+thumb(x)+'<figcaption>'+e(x.body||x.name)+'</figcaption></figure>').join('')+'</div></article>'}
function deckPage(){let d=p().deck,a=slides();slide=Math.max(0,Math.min(slide,a.length-1));return '<div class="actions block">'+btn('branding','Branding & quote','Palette')+btn('clientReview',d.approved?'Approved · Review':'Review & approval','ClipboardCheck')+btn('summaryFile','Export summary','Download')+btn('present',light?'Exit presentation':'Present',light?'Minimize':'Play')+btn('printSlides','Print / PDF','Printer')+btn('summary','Copy summary','Copy')+btn('plainSummary','Copy plain text','AlignLeft')+'</div>'+(a.length?slideCard(a[slide],slide,a.length)+'<div class="actions controls">'+(!light?'<select id="slidePicker" aria-label="Jump to slide">'+a.map((s,i)=>opt(i,slide,(i+1)+' · '+s.title)).join('')+'</select>':'')+ib('prev','ChevronLeft','Previous slide','','icon',slide?'':'disabled')+e(slide+1)+' of '+a.length+ib('next','ChevronRight','Next slide','','icon',slide<a.length-1?'':'disabled')+'</div>':empty('Choose a section with project content.'))+'<div class="card cardpad visibility"><h2>Client visibility</h2><p class="muted">Only enabled sections with content appear. Mark client milestones in Checklist and approve images in the vault. Only images approved for the deck can appear as logos. Enable client feedback to include approval notes.</p><div class="formgrid three">'+visibility.map((x,i)=>'<label class="checklabel '+(i>=7&&i<=10?'hot':'')+'"><input type="checkbox" data-visibility="'+e(x)+'" '+(d.show.includes(x)?'checked':'')+'>'+e(x)+'</label>').join('')+'</div></div>'}
function branding(){modal('Client presentation',formgrid(inputs(p().deck,[['presenter','Presenter name'],['accent','Brand color','color'],['logo','Project logo · approved images',[['','No logo'],...p().files.filter(x=>x.include).map(x=>[x.id,x.name])]],['quote','Total quote · '+p().base,'number'],['intro','Project introduction','area','','',true],['feedback','Client feedback / approval notes','area','','',true],['includeFeedback','Include feedback in deck','checkbox',p().deck.show.includes('Client feedback')]])),d=>{closeModal();change(()=>{let deck=p().deck;deck.show=d.includeFeedback?unique([...deck.show,'Client feedback']):deck.show.filter(s=>s!=='Client feedback');delete d.includeFeedback;Object.assign(deck,d)})})}


// Workspace actions use the same project transactions as the individual record editors.
function rateManager(code=''){
 const q=p(),rates=q.overrides||{};
 const rows=Object.entries(rates).map(([c,v])=>'<div class="line"><b>'+e(c)+'</b> '+e(v)+' '+e(q.base)+ib('override','Pencil','Edit '+c,c,'icon tail')+ib('clearRate','Trash2','Remove '+c,c)+'</div>').join('');
 modal('Project exchange rates','<p class="muted">Set the value of one foreign currency unit in '+e(q.base)+'. Item rates take precedence. Locked payments keep their recorded rate.</p>'+formgrid(field('Currency','currency',code,'currency')+field('Value in '+q.base,'ratio',rates[code]||'','number','required'))+'<div id="rateExample" class="muted"></div>'+rows,
 d=>{let c=d.currency.toUpperCase();if(!currencies.includes(c)||c===q.base||!(+d.ratio>0)||!Number.isFinite(+d.ratio))return 'Choose a different currency and a positive rate.';closeModal();change(()=>{(q.overrides??={})[c]=+d.ratio},'Project rate updated.')},'Apply rate')
}
function refreshCounts(){if(!state.projects.length)return;
 let a=radar();$$('[data-alerts]').forEach(x=>x.textContent=a.length);
 let nav=$('.mobileSwitch');if(nav&&nav.isConnected){let pos=nav.scrollLeft;nav.outerHTML=projectBar();$('.mobileSwitch').scrollLeft=pos}
 if(page==='overview'&&!$('#modal').open&&!document.activeElement?.matches('input,textarea,select')){let wrap=$('.wrap');if(wrap?.isConnected){let footer=$('footer',wrap).outerHTML;wrap.innerHTML=overview()+footer;tick()}}
}
function updateFinder(){
 let q=p(),spot=Object.fromEntries($$('#finder input').map(x=>[x.name,x.value]));
 q.finder=spot;
 $('#searchlinks').innerHTML=venueLinks(searchPhrase(spot));save()
}
function searchPhrase(o){return [o.city,o.venueType,o.capacity?o.capacity+' guests':''].filter(Boolean).join(' ')}
function editSite(index=''){
 const q=p(),s=q.sites[index];
 modal(s?'Edit rental site':'Add rental site',field('Website name','name',s?.name,'text','required')+field('Search URL','url',s?.url,'url','required placeholder="https://example.com/search?q={query}"')+'<small>Place {query} in the search URL. Without it, SortFlow adds a q parameter.</small>',v=>{
  if(!validSite(v.url))return 'Use an HTTP or HTTPS address without login details. Put {query} after the domain.';
  closeModal();change(()=>{if(s)q.sites[index]=v;else q.sites.push(v)})
 },'Save site','',s?ib('removeSite','Trash2','Remove rental site',index,'icon danger'):'')
}
const referenceFields=[['Wi-Fi','Network and sign-in instructions'],['Entry & access','Door and open hours'],['Parking & loading','Parking location and loading dock'],['Dietary needs','Allergies and catering arrangements'],['Power & AV','Power outlets, connectors and AV setup'],['Dress code','Dress code and uniform'],['Emergency contacts','Local contacts and phone numbers']];
function referenceForm(){
 const q=p(),find=i=>q.notes.find(n=>n.reference===i);
 modal('Day-of quick reference','<p class="muted">Nonempty entries become pinned private notations. Manage or delete them in Notes. Anyone with access to this browser, a Notes export or a backup can read them. Avoid storing passwords and access codes.</p>'+formgrid(referenceFields.map(([name,ph],i)=>field(name,'card'+i,find(i)?.body||'','area','placeholder="'+e(ph)+'"')).join('')),d=>{
  let cleared=referenceFields.some((_,i)=>find(i)&&!d['card'+i].trim());
  if(cleared&&!confirm('Delete the reference entries you cleared?'))return 'Review the cleared fields.';
  closeModal();change(()=>referenceFields.forEach(([name],i)=>{
    let o=find(i),body=d['card'+i].trim();if(!body&&!o)return;
    if(!body){q.notes.splice(q.notes.indexOf(o),1);return}
    if(o&&o.body===body&&o.pin)return;
    let x={...o,id:o?.id||uid(),name,reference:i,body,kind:'Notation',pin:true,public:false,severity:'Low',updated:Date.now()};
    if(o){noteHistory(x,o);Object.assign(o,x)}else q.notes.push(x)
  }),'Quick reference saved.')
 },'Save details','medium')
}
function saveReview(){
 reviewStore[p().id]=reviews;metaStore[p().id]=sortMeta;keepDrafts();
 const counter=$('#inputStats');if(counter)counter.textContent=stats()
}
function stats(){const s=drafts[p().id]||'';return [sortMeta||'Excel, CSV, text, Markdown or JSON',s.length+' characters',s.trim()?s.trim().split(/\r?\n/).length+' lines':'Drop a file or paste text'].join(' · ')}
function loadDraft(){
 let saved=readLocal('sortflow.review')||{};
 drafts=readLocal('sortflow.drafts')||{};reviewStore=saved.reviewStore||{};metaStore=saved.metaStore||{};
 reviews=reviewStore[p().id]||[];sortMeta=metaStore[p().id]||''
}
function viewHistory(id,index){
 const o=get('notes',id),v=o.history[index];
 if(!v?.version||!confirm('Restore this note version? Your current version will remain in history.'))return;
 closeModal();change(()=>{const n=structuredClone(v.version);noteHistory(n,o);Object.assign(o,n);registerTags(p(),o)},'Note restored.')
}
function bindNewActions(a,d){
 const q=p();
 switch(a){
 case 'override':rateManager(d);break;
 case 'clearRate':if(confirm('Remove the '+d+' project rate?')){closeModal();change(()=>delete q.overrides[d])}break;
 case 'removeSite':if(confirm('Remove this saved website?')){closeModal();change(()=>q.sites.splice(+d,1))}break;
 case 'reference':referenceForm();break;
 case 'restoreNote':viewHistory(...d.split(':'));break;
 case 'removeTag':if(confirm('Remove “'+d+'” from all items in this project?')){closeModal();change(()=>{delete q.tags[d];for(let k of types)for(let x of q[k])x.tags=list(x.tags).filter(t=>t!==d).join(', ')})}break;
 case 'openImage':showImage(d);break;
 case 'fullImage':{const m=$('#modal');if(document.fullscreenElement)document.exitFullscreen();else if(m.requestFullscreen)m.requestFullscreen().catch(()=>m.classList.toggle('expanded'));else m.classList.toggle('expanded');break}
 case 'quickExport':exportTables('csv',false,[d]);break;
 case 'convertTo':convertTo(d);break;
 case 'addRow':case 'addColumn':case 'cutColumn':case 'cutRow':changeGrid(a,d);break;
 case 'manageBlueprint':{let b=state.blueprints.find(z=>z.id===d);modal('Rename blueprint',field('Name','name',b.name,'text','required'),v=>{closeModal();change(()=>b.name=v.name)});break}
 }
}

// The vault retains originals in IndexedDB and uses smaller previews in the gallery.
async function saveThumb(id,image){
 let w=image.naturalWidth,h=image.naturalHeight,ratio=Math.min(1,520/Math.max(w,h)),canvas=document.createElement('canvas');
 canvas.width=Math.max(1,Math.round(w*ratio));canvas.height=Math.max(1,Math.round(h*ratio));
 canvas.getContext('2d').drawImage(image,0,0,canvas.width,canvas.height);
 let small=await new Promise(ok=>canvas.toBlob(ok,'image/webp',.84));if(small)await media(id+'-thumb',small)
}
function showImage(id){
 let files=p().files,x=get('files',id);if(!x)return toast('Image unavailable.');
 let index=files.indexOf(x),m=$('#modal'),expanded=m.classList.contains('expanded');
 modal(x.name,thumb(x)+'<div class="actions">'+(files.length>1?ib('openImage','ChevronLeft','Previous image',files[(index+files.length-1)%files.length].id)+e((index+1)+' / '+files.length)+ib('openImage','ChevronRight','Next image',files[(index+1)%files.length].id):'')+ib('fullImage','Maximize','Toggle fullscreen')+ib('edit','Pencil','Edit image',ref('files',x))+btn('downloadImage','Save image','Download','btn tail',id)+'</div><p>'+e(x.body)+'</p>',null,'','lightbox'+(expanded?' expanded':''));
 hydrate()
}
function imageLink(x){
 if(!x.link)return '';let [k,id]=x.link.split(':'),y=types.includes(k)&&get(k,id);return y?btn('edit',y.name,'Link','link',x.link):''
}
let gridRows=null,converterOwner='';
const unsavedConversions=new Map();
function saveConverter(){
 try{localStorage.setItem('sortflow.converter.'+p().id,JSON.stringify(converted));unsavedConversions.delete(p().id)}
 catch{unsavedConversions.set(p().id,converted);dirty=true;toast('This conversion draft is too large to autosave. Download it before closing.');let label=$('#saved');if(label)label.textContent='Unsaved'}
}
function currentRows(){return gridRows??gridText(converted)}
function previewTable(){
 let data=currentRows(),n=Math.max(1,...data.map(r=>r.length));
 let controls='<div id="gridTools">'+btn('addRow','Row','Plus','pill')+btn('addColumn','Column','Plus','pill')+btn('convertTo','Show as CSV','','pill','csv')+btn('convertTo','Show as Markdown','','pill','md')+btn('convertTo','Show as text','','pill','txt')+'</div>';
 if(!data.length)return controls+empty('Paste text or add a row to begin.');
 let limit=Math.max(1,Math.floor(6000/n));
 return controls+(data.length>limit?'<p class="muted">Editing the first '+limit+' rows. Downloads include all '+data.length+' rows.</p>':'')+'<div class="tablewrap"><table class="sheetEditor">'+data.slice(0,limit).map((row,i)=>{
  let tag=i?'td':'th';
  return '<tr><'+tag+'>'+(i?ib('cutRow','Trash2','Remove row '+(i+1),i):'#')+'</'+tag+'>'+Array.from({length:n},(_,j)=>'<'+tag+'><div class="row"><textarea rows="1" aria-label="Row '+(i+1)+' column '+(j+1)+'" data-gridcell="'+i+':'+j+'">'+e(row[j])+'</textarea>'+(!i?ib('cutColumn','X','Remove column '+(j+1),j):'')+'</div></'+tag+'>').join('')+'</tr>'
 }).join('')+'</table></div>'
}
function setGrid(rows,fmt='csv',repaint=true){
 gridRows=rows;converted=fmt==='csv'?csv(rows):fmt==='md'?markdown(rows):rows.map(r=>r.join('\t')).join('\n');
 saveConverter();$('#converter').value=converted;if(repaint)$('#converted').innerHTML=previewTable()
}
function editCell(t){let [i,j]=t.dataset.gridcell.split(':').map(Number),rows=currentRows();while(rows[i].length<=j)rows[i].push('');rows[i][j]=t.value;setGrid(rows,'csv',false)}
function convertTo(fmt){if(!currentRows().length)return toast('Enter some text or add a row.');setGrid(currentRows(),fmt);$('#converter').focus()}
function changeGrid(a,d){
 let rows=currentRows(),n=Math.max(1,...rows.map(r=>r.length));
 if(a.startsWith('cut')&&!confirm('Remove this '+(a==='cutRow'?'row':'column')+'?'))return;
 if(a==='addRow')rows.push(Array(n).fill(''));
 if(a==='addColumn'){if(!rows.length)rows.push(['']);else rows.forEach(r=>{while(r.length<n)r.push('');r.push('')})}
 if(a==='cutRow')rows.splice(+d,1);
 if(a==='cutColumn'){rows.forEach(r=>r.splice(+d,1));if(n===1)rows=[]}
 setGrid(rows)
}
function splitTables(t,maxCols){
 let n=Math.max(...t.data.map(r=>r.length)),out=[];if(n<=maxCols)return [t];
 for(let i=1;i<n;i+=maxCols-1)out.push({name:t.name+(i===1?'':' · continued'),data:t.data.map(r=>[r[0],...r.slice(i,i+maxCols-1)])});
 return out
}
function projectTables(selected=outputSections,q=p()){
 let t=totals(q),cueNumbers=new Map(cues().map((x,i)=>[x.id,i+1])),value=(x,col)=>{
  if(col==='currency'&&x.currencyMissing)return '';
  if(col==='missing')return missingGear(x);
  if(col==='cueNumber')return cueNumbers.get(x.id)||'';
  if(col==='lead')return get('people',x.leadId)?.name||'';
  if(col==='staffRole')return x.staffRole||staffRole(person(x));
  if(col==='comms')return teamComms(x,true);
  if(col==='variance')return x.rate?num(x.baseActual??x.baseAmount)-num(x.basePlanned):'';
  if(col==='localStart'||col==='localEnd'){let s=x[col==='localStart'?'start':'end'];return s?wall(instant(s,q.tz),local):''}
  if(col==='link'&&x.link){let [kind,id]=x.link.split(':');return types.includes(kind)?get(kind,id)?.name||'':''}
  if(col==='receipt')return get('files',x.receipt)?.name||'';
  if(col==='checks')return checklines(x).map((s,i)=>(x.checked?.includes(i)?'[x] ':'[ ] ')+s).join('\n');
  if(col==='updated'&&x.updated)return new Date(x.updated).toLocaleString();
  return x[col]??''
 };
 return selected.map(k=>{
  let keys=columns[k].split(' '),rows=(k==='schedule'?cues():q[k]).map(x=>keys.map(col=>value(x,col)));
  if(k==='expenses'||k==='income'){
   const income=k==='income';
   const tail={name:'Total',base:q.base,basePlanned:income?t.income:t.planned,baseAmount:income?t.income:t.spent,baseActual:income?t.received:t.spent,variance:income?t.received-t.income:t.spent-t.planned,status:q[k].some(x=>!x.rate)?'Missing rates':''};
   rows.push(keys.map(key=>tail[key]??''));
  }
  return {name:names[k]+(k==='schedule'?' · '+q.tz+' / '+local:''),data:[keys.map(h=>h[0].toUpperCase()+h.slice(1).replace(/([A-Z])/g,' $1')),...rows.map(row=>keys.map((_,i)=>row[i]??''))]}
 })
}

function deckSummary(markdown=true){
 const d=p().deck,format=markdown?markdownText:v=>v;
 return [format(p().name),format(d.presenter),...slides().map(s=>(markdown?'## ':'')+format(s.title)+'\n'+[...s.rows,...s.images.map(x=>x.body||x.name)].map(format).join('\n'))].filter(Boolean).join('\n\n')
}
function updateModeLabels(input){
 let mode=modes[+input.value];
 for(const k of Object.keys(baseNav)){let el=$('[name=nav_'+k+']');if(el)el.placeholder=mode[4][k]||baseNav[k]}
 let f=$('[name=categories]');if(f&&modes.some(m=>m[2]===f.value))f.value=mode[2];
 let hint=$('#presetHint');if(hint)hint.textContent=mode[3]
}

function validSite(s){
 if(typeof s!=='string'||!safeUrl(s)||/[\\\x00-\x1f\x7f]/.test(s))return false;
 try{
  const u=new URL(s);
  return !u.username&&!u.password&&!u.host.includes('{query}')&&['http:','https:'].includes(u.protocol)
 }catch{return false}
}

// Field operations, linked team records and project onboarding.
const roles=['Supervisor','Team Lead','Coordinator','Staff/Crew','Vendor','Client','Sponsor','Volunteer','Viewer','Custom'];
const ratesBy=['Fixed','Hourly','Daily','Volunteer'],arrival=['Confirmed','En Route','On Site','Delayed','Done'],visibilityLevels=['Team Shared','Lead/Admin Only'];
const gearSources=['To Buy','Already Bringing','Renting','Vendor Providing','Borrowed'],gearStates=['Need to Buy','Ordered','Packed','On Site','Returned','Missing'],deviceTypes=['General gear','Radio','Phone','Headset','Other device'];
const entryTypes=['Expense','Deposit','Reimbursable/Advance'],approvalStates=['Pending Approval','Approved','Flagged'],groupings={entryType:'Entry type',category:'Category',status:'Payment status',approval:'Approval status',invoice:'Invoice / receipt #',method:'Payment method',due:'Due date',owner:'Assigned person'};
let fieldMode=false,teamView=false,gearFilter='All',groupOn='category',groupOrder='name',gapPage=0;
function seedOperations(a){
 a.demo=true;
 a.people.forEach((x,i)=>Object.assign(x,{preset:i===0?'Supervisor':i<3?'Team Lead':i<6?'Staff/Crew':'Vendor',leadId:i===0?'':a.people[i<3?0:i%2+1].id,rateType:i===5?'Hourly':'Fixed',units:i===5?6:1,liveStatus:i===3?'En Route':'Confirmed',visibility:'Team Shared',shift:i<6?'07:00 – 17:00':''}));
 a.gear=[
 ['Crew radios',8,6,'Renting','Packed',1,22],['Registration badges',250,250,'Already Bringing','Packed',0,0],['HDMI adapters',4,2,'To Buy','Need to Buy',3,18],['Welcome signage',6,6,'Vendor Providing','On Site',2,45],['Stage manager headset',1,1,'Borrowed','On Site',3,0]
 ].map(([name,needed,ready,sourceType,status,i,amount],j)=>({name,id:uid(),needed,ready,sourceType,status,ownerId:a.people[i].id,owner:a.people[i].name,amount,currency:'USD',storage:j===0?'Production desk':'Equipment case '+(j+1),deviceType:j===0?'Radio':j===4?'Headset':'General gear',deviceId:j===0?'R-01':j===4?'H-03':'',channel:j===0?'2':j===4?'1':'',callSign:j===0?'Logistics':j===4?'Stage':'',tested:j===0||j===4,returned:false}));
 a.expenses.forEach((x,i)=>Object.assign(x,{ownerId:a.people[i%4].id,owner:a.people[i%4].name,entryType:i===1?'Deposit':'Expense',invoice:'AS-'+(120+i),method:'Bank transfer',approval:i===4?'Pending Approval':'Approved'}));
 a.income.forEach(x=>Object.assign(x,{category:'Funding',approval:'Approved',owner:a.people[4].name,ownerId:a.people[4].id}));
 a.handover='Check the two remaining radios with the rental team. Collect spare adapters at the production desk.';
}
function upgradeWorkspace(){
 for(let q of [...state.projects,...state.blueprints]){
  q.gear??=[];q.handover??='';q.deck.log??=[];q.deck.approved??=false;
  q.people.forEach(x=>{x.preset??=roles.includes(x.role)?x.role:x.role?'Custom':'Staff/Crew';x.liveStatus??='Confirmed';x.visibility??='Team Shared';x.rateType??='Fixed'});
  for(let k of ['tasks','schedule','gear','expenses','income'])for(let x of q[k])linkOwner(q,x);
 }
}
function guide(){
 let steps=[
  ['Import and sort','Paste chat or drop XLSX, XLS, CSV, TXT, MD or JSON. Map spreadsheet columns or choose Sort & organize. Check matches before merging.'],
  ['Review and assign','Use By role & lead to check tasks and costs. Assign gear, confirm time zones and currencies, then choose Review gaps.'],
  ['Export and present','Save XLSX, CSV, DOC, MD or JSON under Project exports. Print a call sheet or sign-out sheet as PDF, or share a summary from Client Deck.']
 ];
 let intro='<div class="guideHero" style="background-image:url('+landscape()+')"><h1>Welcome to SortFlow</h1><p>Turn scattered plans into a working project.</p><div class="actions">'+(session.demo?btn('tryProject','Open sample','Play','btn primary'):btn('go','Open inbox','Inbox','btn primary','inbox'))+btn('blankProject','Create blank project','Plus')+'</div></div>';
 let cards=modes.map((m,i)=>'<button class="card modePick" '+act('modeProject',i)+'>'+projectIcon({mode:i})+'<b>'+e(m[0])+'</b><small>'+e(['Vendors, catering and cues','Collaborations, editing and releases','Staff, invoices and inventory','People, tasks and goals'][i])+'</small></button>').join('');
 modal('Quick Guide',intro+'<h2>Start with a project mode</h2><div class="modeCards">'+cards+'</div><h2>Three steps to get started</h2><div class="guideSteps">'+steps.map(([title,desc],i)=>'<button '+act('go',['inbox','people','files'][i])+'><span class="stepNo">'+(i+1)+'</span><span><b>'+title+'</b><small>'+desc+'</small></span></button>').join('')+'</div><div class="row wraprow"><label class="checklabel"><input type="checkbox" id="startGuide" '+(state.startGuide?'checked':'')+'>Show on every startup</label>'+btn('restore','Restore a backup','Upload','link tail')+'</div><p class="muted">Projects are saved in this browser. Use Save JSON for each project before moving the file or clearing browser data. Backups and project exports can contain private details. Visibility settings do not restrict access to this workspace.</p><details><summary>What’s new</summary><p>Import spreadsheets directly from Budget, Gear or Schedule and review mapped rows in Inbox. Choose Use planned amount or Keep zero when settling a zero-cost entry. Filter the ledger to export matching rows. Assign team leads, sign out gear and use Field view on the day. Print call sheets from the schedule. Client Deck now records feedback and approval history.</p></details>',null,'','guideDialog')
}
function tryProject(){if(!session.demo)return;
 let demo=state.projects.find(x=>x.demo);
 if(demo)return switchTo(demo.id);
 demo=seed().projects[0];if(state.projects.some(q=>q.name===demo.name))demo.name+=' · Sample';
 closeModal();change(()=>{state.projects.unshift(demo);state.active=demo.id;resetView()})
}
function personByName(q,name){return name?q.people.find(x=>String(x.name).toLowerCase()===String(name).trim().toLowerCase()):null}
function person(x,q=p()){return get('people',x.ownerId,q)||personByName(q,x.owner)}
function linkOwner(q,x){
 let owner=get('people',x.ownerId,q)||personByName(q,x.owner);
 if(owner){x.owner=owner.name;x.ownerId=owner.id}else if(!x.owner)x.ownerId=''
}
const staffRole=x=>x?.role||x?.preset||'',teamSafe=x=>x?.visibility!=='Lead/Admin Only',personPrice=x=>x.rateType==='Volunteer'?0:num(x.amount)*(['Hourly','Daily'].includes(x.rateType)?num(x.units):1);
const ownerOptions=(exclude='',empty='Unassigned')=>[['',empty],...p().people.filter(y=>y.id!==exclude).map(y=>[y.id,y.name+(staffRole(y)?' · '+staffRole(y):'')])];
function hierarchyValid(id,leadId){
 let seen=new Set([id]);while(leadId){if(seen.has(leadId))return false;seen.add(leadId);leadId=get('people',leadId)?.leadId}return true
}
function checksFor(k,x,o,importing=false){
 if(k==='people'){
  if(x.visibility&&headerCode(x.visibility)==='leadadminonly')x.visibility='Lead/Admin Only';
  if(!hierarchyValid(x.id,x.leadId))return 'A person cannot report to themselves or to one of their direct reports.';
  if(x.preset!=='Custom'&&x.preset&&!x.role)x.role=x.preset;
  if(x.preset==='Custom'&&!x.role?.trim())return 'Enter a custom role or choose a preset.';
  if(['Hourly','Daily'].includes(x.rateType)&&!(num(x.units)>0))return 'Enter a positive number of hours or days.';
 }
 if(['expenses','income','gear','schedule','tasks'].includes(k)){
  if(x.ownerId==='__retain__'){x.owner=o.owner||'';delete x.ownerId}else if(x.ownerId!==undefined){x.owner=get('people',x.ownerId)?.name||''}else linkOwner(p(),x)
 }
 if(k==='gear'){
  for(let v of [x.needed,x.ready])if(v==null||v===''||!Number.isSafeInteger(+v)||+v<0)return 'Enter whole, nonnegative quantities.';
  if(!(+x.needed>0))return 'Quantity needed must be at least one.';
  if(!importing&&x.deviceId&&p().gear.some(g=>g.id!==x.id&&g.deviceId?.toLowerCase()===x.deviceId.trim().toLowerCase()))return 'This device ID already exists. Edit its assignment or choose another ID.';
  if(x.status==='Returned'&&o.status!=='Returned')x.returned=true;
  if(x.returned)x.status='Returned';else if(x.status==='Returned')x.status='On Site';
  if(x.returned&&!x.inTime)x.inTime=clock(Date.now(),p().tz)
 }
 for(let key of ['amount','actual','planned','units'])if(x[key]!=null&&x[key]!==''&&(!Number.isFinite(+x[key])||+x[key]<0))return 'Amounts must be nonnegative numbers.';
 return ''
}
function opsAfter(k,x){
 let q=p();if(k==='people')for(let t of ['gear','expenses','income','tasks','schedule'])q[t].forEach(y=>linkOwner(q,y));
 if(k==='gear'){let line=q.expenses.find(y=>y.gearId===x.id);if(line&&line.status==='Unpaid'&&!num(line.actual)){if(x.amount===''||x.amount==null)Object.assign(line,{name:x.name,owner:x.owner,ownerId:x.ownerId});else syncGear(x)}}
}
function peoplePage(){
 let q=p();return '<div class="actions block">'+btn('teamView','Directory','Users','pill '+(!teamView?'on':''),'directory')+btn('teamView','By role & lead','Layers','pill '+(teamView?'on':''),'lead')+btn('gaps','Review gaps','ScanSearch','btn tail')+'</div>'+
 (q.handover?'<div class="card cardpad block">'+panelHead('Shift handover')+'<p class="preline">'+e(q.handover)+'</p></div>':'')+'<section class="card cardpad">'+filters('people',[['role',[['','All roles'],...unique(q.people.map(staffRole))]],['leadId',ownerOptions('','All leads')],['liveStatus',[['','All statuses'],...arrival]]])+'<div id="records">'+peopleRows(filtered('people'))+'</div></section>'
}
function peopleRows(rows){
 if(!teamView)return table(['Name & role','Reports to','Contact','Shift & quote','Payment','Live status','Visibility',''],rows.map(x=>[
  record('people',x,[staffRole(x),x.preset!==x.role&&x.preset!=='Custom'?x.preset:''].filter(Boolean).join(' · ')),
  e(get('people',x.leadId)?.name||'—'),e(x.email)+'<small>'+e(x.phone)+'</small>',e(x.shift||'—')+'<small>'+e(x.rateType||'Fixed')+' · '+(x.currencyMissing?'Confirm currency':x.amount!==''&&x.amount!=null||x.rateType==='Volunteer'?money(personPrice(x),x.currency)+' '+e(x.currency):'No rate')+'</small>',e(x.status||'—'),
  '<select class="cue" aria-label="Status of '+e(x.name)+'" data-arrival="'+e(x.id)+'">'+opts(arrival,x.liveStatus)+'</select>',badge(x.visibility||'Team Shared',teamSafe(x)?'teal':'orange'),ib('edit','Pencil','Edit person',ref('people',x))]));
 let q=p(),groups=new Map(),assignments=new Map();
 for(let k of ['tasks','expenses','income'])for(let item of q[k]){let id=item.ownerId||person(item)?.id||'';if(!assignments.has(id))assignments.set(id,{tasks:[],expenses:[],income:[]});assignments.get(id)[k].push(item)}
 for(let x of rows){let id=x.leadId||x.id;if(!groups.has(id))groups.set(id,[]);groups.get(id).push(x)}
 if(assignments.has('')&&!Object.values(filter).some(Boolean))groups.set('',[{id:'',name:'Unassigned',role:'Open items'}]);
 function statsFor(x){let z=assignments.get(x.id)||{tasks:[],expenses:[],income:[]};return {...totals(z),...z}}
 const links=(k,a)=>a.map(y=>btn('edit',y.name,'','link',ref(k,y))).join('<br>')||'—';
 return [...groups].map(([id,members])=>{
  let lead=get('people',id),z=members.map(statsFor),sum=k=>z.reduce((s,x)=>s+x[k],0);
  return '<section class="groupBox"><h3>'+e(lead?.name||'Unassigned')+'</h3><p class="muted">'+members.length+' people · '+money(sum('planned'))+' planned · '+money(sum('spent'))+' spent · '+money(sum('received'))+' received'+(z.some(x=>x.missing)?' · Incomplete FX':'')+'</p>'+
 table(['Person & role','Tasks','Expenses','Income','Planned','Actual','Received'],members.map((x,i)=>[x.id?record('people',x,staffRole(x)):'Unassigned',links('tasks',z[i].tasks),links('expenses',z[i].expenses),links('income',z[i].income),money(z[i].planned),money(z[i].spent),money(z[i].received)]))+'</section>'
 }).join('')||empty('Add a person or assign a team lead.','Users')
}
function handover(){
 let q=p(),open=q.tasks.filter(x=>!x.done),flags=q.notes.filter(x=>x.kind==='Awareness Alert'&&!x.ack);
 modal('Shift handover',field('Notes for the next shift','text',q.handover,'area')+'<p class="muted">'+open.length+' open tasks · '+flags.length+' unresolved alerts</p>'+(open.length+flags.length?btn('appendOpen','Insert open tasks and alerts','ClipboardList'):''),
 d=>{closeModal();change(()=>q.handover=d.text,'Handover saved.')},'Save handover')
}
function missingGear(x){return Math.max(0,num(x.needed)-num(x.ready))}
function gearCost(x){return num(x.needed)*num(x.amount)}
function syncGear(x){
 let line=p().expenses.find(y=>y.gearId===x.id);
 if(!line){line={id:uid(),gearId:x.id,status:'Unpaid',approval:approvalStates[0],entryType:'Expense',category:'Equipment',actual:'',tags:x.tags};p().expenses.push(line)}
 if(line.status==='Unpaid'&&!num(line.actual))Object.assign(line,{name:x.name,planned:x.amount===''||x.amount==null?'':+gearCost(x).toFixed(8),currency:x.currency||p().base,currencyMissing:!!x.currencyMissing,owner:x.owner,ownerId:x.ownerId,manual:x.manual});
 return line
}
function gearPage(){
 const rows=p().gear,missing=rows.reduce((s,x)=>s+missingGear(x),0);
 return '<div class="actions block">'+['All','To Buy','Still Missing','Packed','On Site'].map(t=>btn('gearFilter',t,'','pill '+(gearFilter===t?'on':''),t)).join('')+badge(missing+' units missing',missing?'orange':'teal')+'</div><section class="card cardpad">'+filters('gear',[['ownerId',ownerOptions('','All people')]])+'<div id="records">'+gearRows(filtered('gear'))+'</div></section>'
}
function gearRows(rows){
 let all=p().gear,number=new Map(all.map((x,i)=>[x.id,i+1])),lines=new Map(p().expenses.filter(x=>x.gearId).map(x=>[x.gearId,x]));
 rows=rows.filter(x=>gearFilter==='All'||(gearFilter==='To Buy'?x.sourceType==='To Buy':gearFilter==='Still Missing'?missingGear(x)>0:x.status===gearFilter));
 if(!rows.length)return empty('No equipment in this view. Add an item or change the filters.','Box')+btn('device','Assign device','Headphones','btn');
 let qty=(x,k)=>'<input class="qty" type="number" step="1" min="'+(k==='ready'?0:1)+'" data-qty="'+e(x.id)+'" data-key="'+k+'" aria-label="'+e(x.name)+' '+k+'" value="'+num(x[k])+'">';
 let check=(x,k)=>'<input type="checkbox" data-gearcheck="'+e(x.id)+'" data-key="'+k+'" aria-label="'+e(x.name)+' '+k+'" '+(x[k]?'checked':'')+'>';
 return table(['#','Equipment','Needed','Ready','Missing','Source','Status','Assigned to','Budget'],rows.map(x=>[
  number.get(x.id),record('gear',x,[x.storage,x.body].filter(Boolean).join(' · ')),qty(x,'needed'),qty(x,'ready'),badge(missingGear(x),missingGear(x)?'orange':'teal'),e(x.sourceType),
  '<select class="cue" data-gearstatus="'+e(x.id)+'" aria-label="Status of '+e(x.name)+'">'+opts(gearStates,x.status)+'</select>',e(person(x)?.name||x.owner||'Unassigned'),
  lines.has(x.id)?btn('edit','View cost','Wallet','link',ref('expenses',lines.get(x.id))):btn('gearBudget','Add to budget','Plus','btn',x.id)]))+
 '<hr><div class="panelhead"><h2>Radios, phones & sign-out</h2>'+btn('device','Assign device','Headphones','btn')+'</div><p class="muted">Use one row per device ID. Edit an item for initials, times and condition notes.</p>'+
 table(['#','Device / ID','Person & role','Channel / call sign / phone','Tested','Out','Returned','In','Condition'],rows.map(x=>[number.get(x.id),record('gear',x,[x.deviceType,x.deviceId].filter(Boolean).join(' · ')),e(x.owner||'Unassigned')+'<small>'+e(staffRole(person(x)))+'</small>',e(comms(x)),check(x,'tested'),x.outTime&&!x.returned?e(x.outTime+' '+(x.outInitials||'')):btn('issue',x.outTime?'Reissue':'Sign out','','link',x.id),check(x,'returned'),e([x.inTime,x.inInitials].filter(Boolean).join(' ')),e(x.condition)]))
}
function comms(x){return [x.channel?'Ch '+x.channel:'',x.callSign,x.devicePhone].filter(Boolean).join(' · ')}
function setReturn(x,on){x.returned=on;x.status=on?'Returned':'On Site';x.inTime=on?clock(Date.now(),p().tz):'';if(!on)x.inInitials=''}


// Resolve omissions without leaving the user's place.
function gaps(q=p()){
 const result=[],blank=v=>v==null||v==='',add=(k,x,issues)=>{if(issues.length)result.push({k,x,issues})};
 for(let k of ['income','expenses','tasks','schedule','gear','venues','people'])for(let x of q[k]){
  let issues=[];
  if(k==='income'||k==='expenses'){
   if(blank(k==='income'?x.amount:x.planned))issues.push('Amount');
   if(k==='expenses'&&settled(x)&&blank(x.actual))issues.push('Actual amount');
   if(x.currencyMissing||!x.currency)issues.push('Currency');else if(!x.rate)issues.push('Exchange rate');
   if(!x.due&&!settled(x))issues.push('Due date')
  }
  if(k==='venues'&&x.status!=='Rejected'){
   if(blank(x.amount))issues.push('Rental price');
   if(x.currencyMissing||!x.currency)issues.push('Currency');
   if(!x.backup&&!x.planB&&!q.venues.some(y=>y!==x&&y.backup&&y.status!=='Rejected'))issues.push('Backup plan')
  }
  if(['tasks','schedule','gear','income','expenses'].includes(k)&&!x.done&&!x.owner)issues.push('Owner');
  if(k==='tasks'&&!x.due&&!x.done)issues.push('Due date');
  if(k==='schedule'&&(!x.start||!x.end))issues.push('Cue times');
  if(['gear','people'].includes(k)&&x.currencyMissing)issues.push('Currency');
  if(k==='gear'&&x.deviceType&&x.deviceType!=='General gear'&&!x.deviceId)issues.push('Device ID');
  add(k,x,issues)
 }
 return result
}
function gapView(){
 let rows=gaps();gapPage=Math.min(gapPage,Math.max(0,Math.ceil(rows.length/30)-1));
 modal('Missing information · '+rows.length,'<p class="muted">Check '+e(p().name)+'. Select a row to fix the missing fields. A zero price counts as free.</p>'+pager('gapPage',gapPage,rows.length,30)+
 (rows.slice(gapPage*30,gapPage*30+30).map(({k,x,issues})=>'<button class="line" '+act('gapFix',ref(k,x))+'>'+tile(symbols[k])+'<span><b>'+e(x.name)+'</b><br><small>'+e(issues.join(' · '))+'</small></span>'+ic('Pencil',16,'tail')+'</button>').join('')||empty('All checked fields are complete.','CircleCheck')),null,'','medium')
}
function pager(action,index,total,size){return total<=size?'':'<div class="actions">'+ib(action,'ChevronLeft','Previous page',index-1,'icon',index?'':'disabled')+'<small>Page '+(index+1)+' of '+Math.ceil(total/size)+'</small>'+ib(action,'ChevronRight','Next page',index+1,'icon',(index+1)*size>=total?'disabled':'')+'</div>'}
function sums(k,rows){
 let result=new Map();
 for(let [kind,x] of rows){
  let key=(k==='entryType'?(kind==='income'?'Income':x.entryType||'Expense'):x[k])||(k==='approval'?'Pending Approval':'Unspecified');
  if(!result.has(key))result.set(key,{name:key,count:0,planned:0,actual:0,income:0,received:0,missing:0});
  let v=result.get(key);v.count++;
  if(!x.rate||x.currencyMissing){v.missing++;continue}
  if(kind==='income'){v.income+=num(x.baseAmount);v.received+=num(x.baseActual)}
  else{v.planned+=num(x.basePlanned);v.actual+=num(x.baseAmount)}
 }
 return [...result.values()].sort((a,b)=>groupOrder==='name'?a.name.localeCompare(b.name,'en',{numeric:true}):(b.actual-b.planned)-(a.actual-a.planned))
}
function summaryGrid(k,rows){
 let a=sums(k,rows),summary={name:'Total'};
 for(let col of ['planned','actual','received','income','count','missing'])summary[col]=a.reduce((s,x)=>s+x[col],0);
 return [[groupings[k],'Lines','Planned costs','Actual costs','Cost variance','Planned income','Received','Income variance','Net cash','Missing rates'],...[...a,summary].map(x=>[x.name,x.count,x.planned,x.actual,x.actual-x.planned,x.income,x.received,x.received-x.income,x.received-x.actual,x.missing])]
}
function journal(filteredOnly=true){return ['expenses','income'].flatMap(k=>(filteredOnly?filtered(k):p()[k]).map(x=>[k,x]))}
function accountPanel(){
 const rows=journal(),data=summaryGrid(groupOn,rows);
 return '<div class="panelhead"><h2>Accounting summary · '+e(p().base)+'</h2>'+'<div class="actions">'+(Object.values(filter).some(Boolean)&&rows.length?btn('filteredExcel','Export filtered rows','FileSpreadsheet'):'')+btn('accountExcel','Export full ledger','FileSpreadsheet')+'</div>'+'</div><div class="formgrid three block">'+field('Group by','groupBy',groupOn,Object.entries(groupings))+field('Order groups','groupOrder',groupOrder,[['name','Name or date'],['variance','Largest cost variance']])+'</div><p class="muted">Variance equals actual minus planned. A positive cost variance is above plan. Entries with missing rates are excluded.</p>'+
 table(data[0],data.slice(1).map((r,j)=>r.map((v,i)=>i>1&&i<9?'<span data-sort="'+e(v)+'">'+money(v,p().base,true)+'</span>':j===data.length-2&&i===0?'<b data-total>Total</b>':e(v))))+'<hr>'+ledger()
}
function numericGrid(t){
 let numeric=new Set(['amount','units','needed','ready','missing','actual','planned','baseamount','baseplanned','baseactual','rate','variance','capacity','cuenumber']);
 let cols=t.data[0]?.map(n=>numeric.has(String(n).toLowerCase().replaceAll(' ','')));
 return {name:t.name,data:t.data.map((r,i)=>r.map((v,j)=>i&&cols[j]&&v!==''&&v!=null&&isFinite(+v)?+v:v))}
}
async function exportExcel(title,data,selected,visible=false){
 let sheets=data.map(t=>selected.length?numericGrid(t):t);
 if(selected.some(k=>k==='income'||k==='expenses')){
  let rows=journal(visible).filter(([k])=>selected.includes(k));for(let k of unique(['category','status','approval','entryType',groupOn]))sheets.push({name:'By '+groupings[k],data:summaryGrid(k,rows)})
 }
 const book=await excelWrite(sheets);download(title+'.xlsx',book);toast('Excel workbook ready.')
}
function teamComms(x,internal=false){
 let y=person(x);if(!internal&&y&&!teamSafe(y))return '';
 let attached=p().gear.filter(g=>g.ownerId&&g.ownerId===y?.id&&!g.returned).map(g=>[g.deviceId,comms(g)].filter(Boolean).join(' · ')).filter(Boolean);
 return x.comms||attached.join(', ')||''
}
function staffLabel(x,internal=false){
 let y=person(x);return y&&!teamSafe(y)&&!internal?'Lead only':[x.staffRole||staffRole(y),x.owner].filter(Boolean).join(' · ')||'Unassigned'
}
function runPage(){
 if(fieldMode)return fieldPage();
 return schedule()
}
function fieldPage(){
 let q=p();return '<div class="fieldInner">'+clocks(true)+'<div class="countdown block" id="count"></div><div class="actions block">'+[-15,15,30].map(m=>btn('shift',(m>0?'+':'')+m+' min','','btn',m)).join('')+btn('go','Gear','Box','btn','gear')+btn('handover','Handover','NotebookPen')+'</div>'+
 cues().map((x,i)=>'<div class="card cardpad block" data-livecue="'+e(x.id)+'"><div class="row"><small>Cue '+(i+1)+'</small><small class="nowTag" hidden>Now</small>'+cueSelect(x)+'</div><h2>'+e(x.name)+'</h2><p>'+e(x.location)+' · '+e(staffLabel(x))+'</p><div class="clockset"><div><small>Venue</small>'+cueTime(x,q.tz)+'</div><div><small>Local</small>'+cueTime(x,local)+'</div></div><small>'+e(teamComms(x))+'</small></div>').join('')+'<h2>Quick reference</h2><div class="notegrid">'+q.notes.filter(x=>x.pin).map(noteCard).join('')+'</div></div>'
}
function paperTable(head,rows){
 return '<table class="paperTable"><thead><tr>'+head.map(a=>'<th>'+e(a)+'</th>').join('')+'</tr></thead><tbody>'+rows.map(r=>'<tr>'+r.map(a=>'<td>'+e(a)+'</td>').join('')+'</tr>').join('')+'</tbody></table>'
}
function fieldDocument(which,internal=false){
 let q=p(),gear=which==='gear',people=q.people.filter(x=>internal||teamSafe(x)),tick=b=>b?'☑':'☐',lead=x=>{let y=get('people',x.leadId);return y&&(internal||teamSafe(y))?y.name:'—'};
 const header='<article class="paper"><h1>'+e(q.name)+'</h1><h2>'+(gear?'Equipment checklist & sign-out':'Call sheet & run of show')+'</h2><p>'+e([range(q),q.place,q.tz,'Local reference · '+local].filter(Boolean).join('  ·  '))+'</p>'+(internal?'<b>Internal copy</b>':'');
 if(gear){
  const disclose=x=>internal||!person(x)||teamSafe(person(x));let rows=q.gear,blanks=Array.from({length:3},()=>Array(8).fill(''));
  return header+'<h3>Part A · Equipment checklist</h3>'+paperTable(['#','Item / storage','Needed','Ready','Missing','Source','Pre-event','Returned'],rows.map((x,i)=>[i+1,[x.name,x.storage].filter(Boolean).join('\n'),x.needed,x.ready,missingGear(x),x.sourceType,tick(x.tested),tick(x.returned)]).concat(blanks))+
  '<h3>Part B · Device and gear assignments</h3>'+paperTable(['#','Item / ID','Person & role','Channel / contact','Out / initials','In / initials','Condition','Returned'],rows.map((x,i)=>[i+1,[x.name,x.deviceId].filter(Boolean).join('\n'),staffLabel(x,internal),disclose(x)?comms(x):'',[x.outTime,disclose(x)&&x.outInitials].filter(Boolean).join(' / '),[x.inTime,disclose(x)&&x.inInitials].filter(Boolean).join(' / '),disclose(x)?x.condition:'',tick(x.returned)]).concat(blanks))+
  '<h3>Part C · Event-day reminders & handover</h3><p class="preline">'+(internal?e(q.handover):'')+'</p><div class="ruled"></div></article>'
 }
 let command=people.slice().sort((a,b)=>Number(!!a.leadId)-Number(!!b.leadId)).map(x=>[x.name,staffRole(x),lead(x),x.shift,x.phone,x.liveStatus]);
 return header+'<h3>Chain of command</h3>'+paperTable(['Name','Role','Reports to','Shift','Phone','Status'],command)+'<h3>Schedule</h3>'+paperTable(['Cue #','Venue time','Reference time','Activity','Location','Assigned role / person','Comms','Status'+(internal?' / notes':'')],cues().map((x,i)=>[i+1,plainCue(x,q.tz),plainCue(x,local),x.name,x.location,staffLabel(x,internal),teamComms(x,internal),[x.status,internal?x.body:''].filter(Boolean).join('\n')]))+(internal?'<h3>Internal remarks & handover</h3><p class="preline">'+e([q.handover,...q.notes.filter(n=>n.kind==='Remark'&&!n.public).map(n=>n.body||n.name)].filter(Boolean).join('\n'))+'</p>':'')+'</article>'
}
function plainCue(x,tz){
 if(!x.start||!x.end)return 'Unscheduled';
 let [a,b]=[x.start,x.end].map(t=>wall(instant(t,p().tz),tz));return date(a)+'\n'+a.slice(11)+' – '+(a.slice(0,10)!==b.slice(0,10)?date(b)+' ':'')+b.slice(11)
}
function printPreview(which){
 modal(which==='gear'?'Equipment sign-out sheet':'Call sheet',field('Include internal remarks, lead-only staff and handover','internal',false,'checkbox')+'<div id="paperPreview" data-kind="'+which+'">'+fieldDocument(which)+'</div>',async d=>{
  let body=fieldDocument(which,d.internal);closeModal();await printHtml(body,true)
 },'Print / Save PDF','paperDialog')
}
function clientReview(){
 const d=p().deck;
 modal('Client review',field('Client approval recorded','approved',d.approved,'checkbox')+field('Change or feedback','detail','','area','placeholder="Record a request, revision or decision…"')+field('Client or reviewer','reviewer',d.reviewer||'')+'<p class="muted">This is a local record of a client decision. Approval is not an electronic signature. Enable Client change log below the slides to include it in the deck. Project backups always include the log.</p><hr><h3>Change log</h3>'+
 ((d.log||[]).slice().reverse().map(x=>'<div class="historyitem"><small>'+e(new Date(x.time).toLocaleString())+' · '+e(x.reviewer)+' · '+e(x.approved?'Approved':'Open')+'</small><p>'+e(x.detail)+'</p></div>').join('')||empty('No changes recorded yet.','History')),v=>{
  if(!v.detail.trim()&&v.approved===!!d.approved)return 'Enter a change or update approval.';
  closeModal();change(()=>{d.approved=v.approved;d.reviewer=v.reviewer;(d.log??=[]).push({time:Date.now(),approved:v.approved,reviewer:v.reviewer,detail:v.detail.trim()||(v.approved?'Approval recorded':'Reopened for revision')})})
 },'Save decision','medium')
}
function opsAction(a,d,el){
 let q=p(),[k,id]=d.split(':'),x;
 switch(a){
 case 'guide':guide();break;
 case 'tryProject':tryProject();break;
 case 'blankProject':projectForm(null,null,3,true);break;
 case 'modeProject':projectForm(null,null,+d);break;
 case 'teamView':teamView=d==='lead';render();break;
 case 'handover':handover();break;
 case 'appendOpen':{let f=$('[name=text]');f.value=[f.value,...q.tasks.filter(x=>!x.done).map(x=>'• '+x.name+' · '+(x.owner||'Unassigned')),...q.notes.filter(x=>x.kind==='Awareness Alert'&&!x.ack).map(x=>'! '+x.name)].filter(Boolean).join('\n');break}
 case 'gaps':gapPage=0;gapView();break;
 case 'gapPage':gapPage=+d;gapView();break;
 case 'gapFix':edit(k,id);{let cb=onSave;onSave=async(...v)=>{let msg=await cb(...v);if(!msg)gapView();return msg}}break;
 case 'gearFilter':gearFilter=d;render();break;
 case 'gearBudget':x=get('gear',d);change(()=>syncGear(x),'Added to the budget.');if(x.amount==null||x.amount==='')edit('expenses',q.expenses.find(y=>y.gearId===x.id).id);break;
 case 'device':edit('gear',null,{deviceType:'Radio',needed:1,ready:1,sourceType:'Already Bringing',status:'Packed'});break;
 case 'issue':x=get('gear',d);modal('Sign out · '+x.name,formgrid(field('Assigned person','ownerId',x.ownerId,ownerOptions(),'required')+field('Device ID','deviceId',x.deviceId)+field('Time out · '+q.tz,'outTime',clock(Date.now(),q.tz),'time','required')+field('Initials','outInitials','','text','required')+field('Pre-event tested','tested',x.tested,'checkbox')+field('Condition','condition',x.condition)),v=>{
 if(v.deviceId&&q.gear.some(y=>y.id!==d&&y.deviceId?.toLowerCase()===v.deviceId.trim().toLowerCase()))return 'Device ID already in use.';
 closeModal();change(()=>{if(x.outTime&&x.returned)(x.signouts??=[]).push(Object.fromEntries(['owner','deviceId','outTime','inTime','outInitials','inInitials','condition'].map(k=>[k,x[k]])));Object.assign(x,v);linkOwner(q,x);setReturn(x,false);opsAfter('gear',x)})
 },'Sign out');break;
 case 'filteredExcel':{const keys=['expenses','income'],subset={...q,expenses:filtered('expenses'),income:filtered('income')};exportExcel(q.name+' - Filtered',projectTables(keys,subset),keys,true).catch(err=>toast(err.message));break}
 case 'accountExcel':exportTables('xlsx',false,['expenses','income']).catch(err=>toast(err.message));break;
 case 'fieldMode':fieldMode=!fieldMode;render();window.scrollTo(0,0);break;
 case 'callSheet':printPreview('call');break;
 case 'signout':printPreview('gear');break;
 case 'clientReview':clientReview();break;
 case 'summaryFile':if(slides().length)download(q.name+' - Client summary.md',deckSummary(true),'text/markdown');else toast('No approved content to export.');break;
 case 'reviewPage':reviewPage=+d;render();$('#review')?.scrollIntoView();break;
 case 'mapSheet':mapFromDraft();break;
 default:return false
 }
 return true
}
function opsChange(t){
 let d=t.dataset,q=p();
 if(t.id==='startGuide'){state.startGuide=t.checked;save()}
 else if(t.name==='internal'&&$('#paperPreview')){$('#paperPreview').innerHTML=fieldDocument($('#paperPreview').dataset.kind,t.checked)}
 else if(t.name==='groupBy'||t.name==='groupOrder'){if(t.name==='groupBy')groupOn=t.value;else groupOrder=t.value;updateList()}
 else if(t.name==='sheetIndex'||t.name==='headerRow'||t.name==='destination')rebuildMapping();
 else if(d.arrival)change(()=>get('people',d.arrival).liveStatus=t.value)
 else if(d.qty){let x=get('gear',d.qty);if(!t.value||!Number.isSafeInteger(+t.value)||+t.value<(d.key==='needed'?1:0)){t.value=x[d.key];toast('Enter a valid whole quantity.');return true}change(()=>{x[d.key]=+t.value;opsAfter('gear',x)})}
 else if(d.gearstatus){let x=get('gear',d.gearstatus);change(()=>{if(t.value==='Returned'||x.returned)setReturn(x,t.value==='Returned');x.status=t.value})}
 else if(d.gearcheck){let x=get('gear',d.gearcheck);change(()=>{if(d.key==='returned')setReturn(x,t.checked);else x.tested=t.checked})}
 else if(d.chat!=null){relabel(+d.chat,t.value)}
 else if(d.dupe!=null){reviews[d.dupe].duplicate=t.value;saveReview()}
 else if(t.name==='preset'&&$('[name=role]')){let f=$('[name=role]');if(roles.includes(f.value))f.value='';if(t.value==='Custom')f.focus()}
 else return false;
 return true
}


let mapping=null,reviewPage=0;
const chatKinds=['Decision','Task','Money','Question','Remark','Ignore'],importTypes=types.filter(k=>k!=='files');
const headerCode=a=>String(a??'').trim().toLowerCase().replace(/[^a-z0-9]/g,'');
const aliases={title:'name',item:'name',description:'name',person:'name',fullname:'name',venue:'name',task:'name',supply:'name',contactname:'name',product:'name',equipment:'name',qty:'needed',quantity:'needed',quantityneeded:'needed',qtyready:'ready',assignedperson:'owner',assignedto:'owner',assignee:'owner',responsible:'owner',reportsTo:'lead',reportsto:'lead',teamlead:'lead',rolepreset:'preset',paymentstatus:'status',approvalstatus:'approval',paymentmethod:'method',invoicereceipt:'invoice',invoicenumber:'invoice',invoiceid:'invoice',receiptnumber:'invoice',duedate:'due',paiddate:'paid',originalcurrency:'currency',currencycode:'currency',ccy:'currency',originalamount:'amount',price:'amount',unitcost:'amount',rentalcost:'amount',rentalprice:'amount',quotedcost:'amount',plannedamount:'planned',actualamount:'actual',plannedcost:'planned',actualcost:'actual',budget:'planned',spent:'actual',amountpaid:'actual',device:'deviceType',radioid:'deviceId',cost:'amount',notes:'body',emailaddress:'email',phonenumber:'phone',company:'role',date:'date',starttime:'start',endtime:'end',recordtype:'type'};
const mapKeys=unique(['type','name','date','owner','entryType','source','preset','lead',...Object.values(columns).join(' ').split(' ')]).filter(k=>!['base','baseQuote','baseAmount','baseActual','basePlanned','rate','missing','variance','active','updated','localStart','localEnd','cueNumber','link','receipt','include','public'].includes(k));
function mapKey(h){
 let k=headerCode(h);
 return mapKeys.find(s=>headerCode(s)===k)||(Object.hasOwn(aliases,k)?aliases[k]:'')
}
async function importFile(file,convert=false){
 if(!file)return;
 if(!/\.(xlsx|xls|csv)$/i.test(file.name))return textFile(file,convert);
 if(file.size>24*1024*1024)throw Error('Choose a workbook under 24 MB.');
 let target=p().id;
 const sheets=/\.csv$/i.test(file.name)?[{name:'CSV',data:csvFileRows(await file.text())}]:await excelRead(file);
 if(target!==p().id)return toast('Project changed. Choose the file again.');
 openMapping(sheets,file.name,convert)
}
function mapFromDraft(){
 let text=$('#dump').value;if(!text.trim())return toast('Paste a CSV, Markdown or tab-separated table first.');
 openMapping([{name:'Pasted table',data:gridText(text)}],'Pasted table',false)
}
function openMapping(sheets,name,convert=false){
 sheets=sheets.filter(x=>x.data?.length);if(!sheets.length)return toast('This file contains no usable rows.');
 mapping={sheets,name,convert};let opts=sheets.map((s,i)=>[i,s.name+' · '+s.data.length+' rows']);
 let head=formgrid(field('Sheet','sheetIndex',0,opts)+field('First row of headers','headerRow',1,'number','required'));
 if(!convert)head+=field('Import into','destination',importTypes.includes(page)?page:'',[['','Detect from each row'],...importTypes.map(k=>[k,names[k]])]);
 modal(convert?'Open spreadsheet':'Map spreadsheet columns',head+'<div id="mapFields"></div>',d=>{
  let rows=sheets[d.sheetIndex]?.data,n=+d.headerRow-1;
  if(!rows||!Number.isInteger(n)||!rows[n])return 'Enter a valid header row number.';
  if(convert){if(converted.trim()&&!confirm('Replace the current conversion draft?'))return 'Your original draft is unchanged.';closeModal();fileMode='convert';render();setGrid(rows.slice(n));return}
  let pairs=Object.entries(d).filter(([k,v])=>/^map\d+$/.test(k)&&v).map(([k,v])=>[+k.slice(3),v]);
  if(!pairs.length)return 'Assign at least one column.';
  if(new Set(pairs.map(p=>p[1])).size!==pairs.length)return 'Map each destination field just once.';
  let incoming=mapSheetRows(rows.slice(n+1),pairs,d.destination);
  if(!incoming.length)return 'No data rows. Check the header row.';
  if(drafts[p().id]&&!confirm('Replace the current inbox draft with these rows?'))return 'Your original draft is unchanged.';
  closeModal();if(page!=='inbox')go('inbox');drafts[p().id]=csv(rows.slice(n).map(row=>pairs.map(([j])=>row[j]??'')));sortMeta=name+' · '+sheets[d.sheetIndex].name;reviews=incoming;reviewPage=0;saveReview();render();$('#review')?.scrollIntoView()
 },convert?'Open table':'Review rows','large');rebuildMapping()
}
function rebuildMapping(){
 const rows=mapping.sheets[+$('#form [name=sheetIndex]').value]?.data,n=+$('#form [name=headerRow]').value-1,head=rows?.[n];
 if(!head)return $('#mapFields').innerHTML='<p class="hot">Choose a valid header row.</p>';
 if(mapping.convert)return $('#mapFields').innerHTML='<p class="muted">'+rows.length+' rows · '+head.length+' columns</p>';
 const sheet=mapping.sheets[+$('#form [name=sheetIndex]').value],select=$('#form [name=destination]');
 if(mapping.selectedSheet!==sheet){
  const title=headerCode(sheet.name),signature=head.map(headerCode).join('|');
  const detected=importTypes.find(k=>columns[k].split(' ').map(headerCode).join('|')===signature)
   ||importTypes.find(k=>title===headerCode(names[k])||k==='schedule'&&title.startsWith(headerCode(names[k])));
  select.value=detected||(importTypes.includes(page)?page:'');
  mapping.selectedSheet=sheet
 }
 let destination=select.value,seen=new Set();
 const fields=[['','Skip column'],...mapKeys.map(x=>[x,x.replace(/([A-Z])/g,' $1').replace(/^./,s=>s.toUpperCase())])];
 $('#mapFields').innerHTML='<p class="muted">Check each column against the first data row. Unmapped columns are skipped.</p>'+head.map((h,i)=>{
  let k=mapKey(h);if(k==='source'&&destination==='gear')k='sourceType';if(k==='source'&&destination==='income')k='name';if(seen.has(k))k='';seen.add(k);
  return '<div class="line mapping"><span>'+e(h||'Column '+(i+1))+'<small>'+e(String(rows[n+1]?.[i]??'').slice(0,100))+'</small></span>'+field('Maps to','map'+i,k,fields)+'</div>'
 }).join('')
}
function mapSheetRows(rows,pairs,destination){
 const out=[];
 for(let row of rows){
  let obj=Object.fromEntries(pairs.filter(([j])=>row[j]!=null&&String(row[j]).trim()!=='').map(([j,k])=>[k,row[j]]));
  if(!Object.keys(obj).length)continue;
  if(['expenses','income'].includes(destination)&&['total','received'].includes(String(obj.name).toLowerCase())&&(!obj.status||obj.status==='Missing rates')&&!obj.currency&&obj.amount==null&&obj.planned==null&&obj.actual==null)continue;
  let kind=destination||guessKind(obj);let r=parseObject(obj,kind);r.item.source=Object.values(obj).join(' | ');r.mapped=Object.keys(obj);
  if(['expenses','income'].includes(r.k)&&!obj.currency&&!['planned','actual','amount'].some(k=>detectMoney(String(obj[k]??'')).match))r.item.currencyMissing=true;
  out.push(r)
 }
 return out
}
function guessKind(obj){
 let label=headerCode(obj.type||obj.entryType);
 let k=importTypes.find(k=>[headerCode(names[k]),headerCode(singles[k]),k].includes(label));
 if(k)return k;
 if(['gear','device','supplies','radio','equipment'].includes(label)||obj.deviceId||obj.needed!=null||obj.ready!=null)return 'gear';
 if(['vendor','contact','staff','client'].includes(label))return 'people';
 if(['invoice','deposit','reimbursableadvance'].includes(label))return 'expenses';
 if(obj.start||obj.end||obj.cueNumber||obj.staffRole&&obj.comms)return 'schedule';
 if(obj.entryType==='Income'||(obj.source||fund.some(status=>headerCode(status)===headerCode(obj.status)))&&obj.amount!=null)return 'income';
 if(obj.capacity||obj.platform||obj.address)return 'venues';
 if(obj.email||obj.phone||obj.preset||obj.role)return 'people';
 if(obj.planned!=null||obj.actual!=null||obj.amount!=null)return 'expenses';
 if(obj.priority||obj.phase||obj.due)return 'tasks';
 return ''
}
function parseGear(s){
 const raw=String(s).replace(/^(?:gear|equipment|supplies|device)\s*[:–-]?\s*/i,'').trim(),paid=detectMoney(raw),pick=r=>raw.match(r)?.[1]?.trim()||'';
 let name=raw.split(/\s*\|\s*|,\s*|\s+assigned to\s+/i)[0].replace(paid.match,'').replace(/^\d+\s*(?:x\s*)?/i,'').trim()||raw;
 let id=pick(/\b(?:id|device|radio|phone|headset)\s*[:#-]?\s*([a-z]*[-_]?\d[\w-]*)/i);
 let deviceType=/radio|walkie/i.test(raw)?'Radio':/headset/i.test(raw)?'Headset':/phone/i.test(raw)?'Phone':'General gear';
 return {name,needed:pick(/^(\d+)\s*(?:x\s*)?[a-z]/i)||pick(/(?:needed|qty|quantity)\D{0,6}(\d+)/i)||1,ready:pick(/ready\s*[:=]?\s*(\d+)/i)||pick(/(\d+)\s+ready/i)||0,amount:paid.amount,currency:paid.currency,deviceType,deviceId:id,channel:pick(/\b(?:channel|ch)\s*[:#]?\s*(\w+)/i),callSign:pick(/call sign[: ]+([^|,]+)/i),sourceType:gearSources.find(t=>raw.toLowerCase().includes(t.toLowerCase()))||(/rent/i.test(raw)?'Renting':'To Buy'),status:gearStates.find(t=>raw.toLowerCase().includes(t.toLowerCase()))||'Need to Buy',tested:/\btested\b/i.test(raw)&&!/untested|not tested/i.test(raw),returned:/\breturned\b/i.test(raw)}
}
function lineTag(r){
 let s=r.item.source||'';
 return /^decision\b/i.test(s)?'Decision':/^ignore\b/i.test(s)?'Ignore':/^question\b|\?\s*$/i.test(s)?'Question':r.k==='tasks'?'Task':['income','expenses'].includes(r.k)?'Money':r.item.kind==='Remark'?'Remark':''
}
function labelItem(r,title){
 r.chat=title;if(title==='Ignore'){r.checked=false;return r}if(title)r.checked=true;
 if(title&&['Decision','Question','Remark'].includes(title)){r.item.kind=title==='Remark'?'Remark':'Note';r.item.tags=unique([...list(r.item.tags),title]).join(', ')}
 return r
}
function retypeRow(old,kind){
 if(!old.mapped)return parseLine(old.item.source,kind);
 // Only reparse named fields. The full source line may contain private columns.
 const obj=Object.fromEntries(old.mapped.filter(k=>mapKeys.includes(k)&&k!=='source'&&Object.hasOwn(old.item,k)).map(k=>[k,old.item[k]]));
 obj.name=old.item.name;
 if(old.item.currencyMissing)delete obj.currency;
 let r=parseObject(obj,kind||old.k);r.item.source=old.item.source;
 return r
}
function relabel(i,title){
 const old=reviews[i],kind=title==='Task'?'tasks':title==='Money'?(old.k==='income'?'income':'expenses'):['Decision','Question','Remark'].includes(title)?'notes':'';
 reviews[i]=title==='Ignore'?labelItem(old,title):labelItem(retypeRow(old,kind),title);if(!title)reviews[i].checked=true;saveReview();render()
}
function dupeKeys(k,x){
 let vals=k==='people'?[x.email,x.phone?.replace?.(/\D/g,''),x.name]:k==='gear'&&x.deviceId?[x.deviceId]:['expenses','income'].includes(k)&&x.invoice?[x.invoice]:k==='venues'?[x.url,x.name]:[x.name];
 return vals.filter(Boolean).map(s=>k+'|'+String(s).toLowerCase().trim().replace(/\s+/g,' '))
}
function duplicatePlan(selectedOnly=false){
 let idx=new Map(),res=new Map(),put=(k,x)=>dupeKeys(k,x).forEach(key=>idx.set(key,x));
 for(let k of importTypes)for(let x of p()[k])put(k,x);
 for(let r of reviews){
  if(r.chat==='Ignore'||(selectedOnly&&!r.checked))continue;
  let match=dupeKeys(r.k,r.item).map(key=>idx.get(key)).find(Boolean);
  if(match)res.set(r,match);
  if(!match||r.duplicate==='separate')put(r.k,r.item)
 }
 return res
}
function combineRow(target,r){
 const protect=new Set(['id','lock','base','baseQuote','baseAmount','basePlanned','rate','source','history','public','include','done','checked','active','milestone','ownerId','leadId']);
 if(settled(target))['currencyMissing','amount','actual','currency','status','paid','manual','planned'].forEach(k=>protect.add(k));
 let source=r.item;
 if(target.currencyMissing&&!source.currencyMissing&&source.currency){target.currency=source.currency;target.currencyMissing=false}
 if(target.currency&&source.currency&&target.currency!==source.currency&&!target.currencyMissing)['manual','currency','planned','actual','amount'].forEach(k=>protect.add(k));
 if(source.currencyMissing&&!target.currencyMissing)['manual','currency','planned','actual','amount','currencyMissing'].forEach(k=>protect.add(k));
 for(let [k,v] of Object.entries(source)){
  if(protect.has(k)||v===''||v==null)continue;
  if(k==='owner'&&r.mapped?.includes('owner'))delete target.ownerId;
  if(k==='lead'&&r.mapped?.includes('lead'))delete target.leadId;
  if(k==='tags'){target.tags=unique([...list(target.tags),...list(v)]).join(', ');continue}
  if((target[k]==null||target[k]===''||r.mapped?.includes(k)&&!['name','currency','status'].includes(k)))target[k]=v
 }
 return target
}
function reviewUI(){
 if(!reviews.length)return '';
 let dup=duplicatePlan(),tags=['',...chatKinds],limit=50;
 reviewPage=Math.min(Math.max(0,reviewPage),Math.ceil(reviews.length/limit)-1);
 return '<section class="card cardpad block" id="review"><div class="panelhead"><h2>Review '+reviews.length+' items</h2><div class="actions">'+btn('toggleAll','Select / clear all','','link')+btn('merge','Merge selected','Check','btn primary')+'</div></div><p class="muted">Label chat lines or choose a destination. Ignore skips a line. Merge fills gaps and updates mapped fields while preserving settled payments.</p>'+pager('reviewPage',reviewPage,reviews.length,limit)+reviews.slice(reviewPage*limit,reviewPage*limit+limit).map((r,n)=>{
  let {k,item:x,checked}=r,i=reviewPage*limit+n;
  return '<div class="line reviewline"><input type="checkbox" aria-label="Select '+e(x.name)+'" data-review="'+i+'" '+(checked?'checked':'')+(r.chat==='Ignore'?' disabled':'')+'><div class="reviewTypes"><select aria-label="Line label" data-chat="'+i+'">'+tags.map(t=>opt(t,r.chat,t||'Auto label')).join('')+'</select><select aria-label="Record type" data-retype="'+i+'">'+importTypes.map(t=>opt(t,k,singles[t])).join('')+'</select></div><button class="textAction" '+act('review',i)+'><strong>'+e(x.name)+'</strong><small>'+e([x.email,x.phone,x.address,x.needed?'Qty '+x.needed:'',x.amount?x.currency+' '+x.amount:'',x.planned?x.currency+' '+x.planned:'',x.status,x.due||x.start||x.time,x.owner,x.kind,x.currencyMissing?'Confirm currency':''].filter(Boolean).join(' · '))+'</small><small>'+e(x.source)+'</small></button>'+ib('review','Pencil','Edit extracted item',i)+(dup.has(r)?'<label class="dupePick">Matches '+e(dup.get(r).name)+'<select data-dupe="'+i+'">'+opt('',r.duplicate,'Choose action')+opt('merge',r.duplicate,'Merge')+opt('separate',r.duplicate,'Keep separate')+'</select></label>':'')+'</div>'
 }).join('')+'</section>'
}
function startSort(direct){
 if(reviews.length){if(direct)merge();else $('#review')?.scrollIntoView();return}
 let text=$('#dump').value;
 if(!direct&&/^\s*[^,\n]+(?:,|\t)[^\n]*\n/.test(text)&&gridText(text)[0]?.some(h=>mapKey(h)))return mapFromDraft();
 extract(direct)
}


// Values-only Excel codec. Formula cells contribute their cached result only.
// No external relationships, macros, HTML, or formula expressions are executed.
const {excelRead,excelWrite}=(()=>{
 const MiB=1048576, maxCells=250000, maxColumns=512, maxSheets=128, maxRows=50000;
 const xns='http://schemas.openxmlformats.org/spreadsheetml/2006/main';
 const rel='http://schemas.openxmlformats.org/officeDocument/2006/relationships';
 const spreadsheet='application/vnd.openxmlformats-officedocument.spreadsheetml';
 class ExcelError extends Error {}
 function check(ok,msg='This workbook is incomplete or damaged. Save a fresh copy as .xlsx.'){
  if(!ok)throw new ExcelError(msg);
 }
 const limit='This workbook is too large to process here. Split it into smaller workbooks.';
 const encrypted='Password-protected workbooks cannot be read. Import an unencrypted copy.';
 function budget(){
  let cells=0,chars=0,rows=0;
  return (width,len,rowCount=1)=>{
   cells+=width*rowCount;chars+=len;rows+=rowCount;
   check(width<=maxColumns&&rows<=maxRows&&cells<=maxCells&&chars<=16*MiB,limit);
  };
 }
 function grid(name,count){
  const rows=new Map();
  let entries=0,chars=0;
  function put(r,c,v){
   if(v==null||v==='')return;
   check(Number.isInteger(r)&&r>=0&&Number.isInteger(c)&&c>=0);
   check(++entries<=maxCells&&c<maxColumns&&(chars+=String(v).length)<=16*MiB,limit);
   if(!rows.has(r))rows.set(r,[]);
   rows.get(r)[c]=v;
  }
  function finish(){
   let width=0;
   for(const row of rows.values())width=Math.max(width,row.length);
   count(width,chars,rows.size);
   const data=[...rows.keys()].sort((a,b)=>a-b).map(r=>{
    const row=rows.get(r);
    return Array.from({length:width},(_,i)=>row[i]??'');
   });
   return {name,data};
  }
  return {put,finish};
 }
 function column(n){
  let s='';
  for(n++;n;n=Math.floor((n-1)/26))s=String.fromCharCode(65+(n-1)%26)+s;
  return s;
 }
 function colIndex(ref){
  const letters=/^([A-Z]{1,3})[0-9]+$/i.exec(ref)?.[1];
  check(letters);
  let i=0;
  for(const l of letters.toUpperCase())i=i*26+l.charCodeAt(0)-64;
  return i-1;
 }
 // Resolve each numeric style once. Ignore quoted literals and color/currency tags.
 function format(id,code=''){
  if(id===22)return 'dt';
  if(id===46)return 'duration';
  if((id>=18&&id<=21)||[32,33,45,47].includes(id))return 't';
  if((id>=14&&id<=17)||(id>=27&&id<=36)||(id>=50&&id<=58))return 'd';
  const s=code.toLowerCase().replace(/"[^"]*"|[\\_*].|\[(?![hms]+\])[^\]]*\]/g,'').split(';')[0];
  if(/\[[hms]+\]/.test(s))return 'duration';
  const clock=/[hs]|am\/pm/.test(s);
  if(/[yd]/.test(s))return clock?'dt':'d';
  if(clock)return 't';
  if(/m/.test(s))return 'd';
  if(/^0{2,32}$/.test(s))return s.length;
  return '';
 }
 function number(value,fmt,mac){
  const n=Number(value);
  check(Number.isFinite(n));
  if(!fmt||n<0)return n;
  if(typeof fmt==='number')return Number.isInteger(n)?String(n).padStart(fmt,'0'):n;
  if(n>2958465)return n;
  const seconds=Math.round(n*86400), days=Math.floor(seconds/86400);
  const base=mac?Date.UTC(1904,0,1):Date.UTC(1899,11,days<60?31:30);
  const iso=new Date(base+seconds*1000).toISOString();
  const day=!mac&&days===60?'1900-02-29':iso.slice(0,10);
  const time=iso.slice(11,seconds%60?19:16);
  if(fmt==='duration')return String(Math.floor(seconds/3600)).padStart(2,'0')+time.slice(2);
  return fmt==='d'?day:fmt==='t'?time:day+'T'+time;
 }
 const dateText=s=>s.replace(/T00:00:00(?:\.0+)?Z?$/,'').replace(/((?:T|^)\d\d:\d\d):00(?:\.0+)?Z?$/,'$1');
 function decode(bytes){
  const enc=bytes[0]===0xfe||bytes[0]===0?'utf-16be':bytes[0]===0xff||bytes[1]===0?'utf-16le':'utf-8';
  return new TextDecoder(enc).decode(bytes);
 }
 const all=(el,key)=>el.getElementsByTagNameNS('*',key);
 const first=(el,key)=>all(el,key)[0];
 function xml(s){
  check(!/<!DOCTYPE|<!ENTITY/i.test(s),'Import a workbook without custom XML declarations.');
  const doc=new DOMParser().parseFromString(s,'application/xml');
  check(!first(doc,'parsererror'));
  return doc;
 }
 const unpack=s=>s.replace(/_x([\da-f]{4})_/gi,(_,h)=>String.fromCharCode(parseInt(h,16)));
 function rich(el){
  let s='';
  for(const child of el.children){
   if(child.localName==='t')s+=child.textContent;
   else if(child.localName==='r')s+=first(child,'t')?.textContent??'';
  }
  return unpack(s);
 }
 // Read only the ZIP entries used by the workbook, bounding actual expanded bytes.
 async function openXML(bytes,count){
  const zip=await JSZip.loadAsync(bytes);
  check(Object.keys(zip.files).length<=4096,limit);
  let expanded=0;
  async function part(path){
   const f=zip.file(path);
   check(f);
   const data=await new Promise((resolve,reject)=>{
    const pieces=[],stream=f.internalStream('uint8array');
    let len=0,tooBig=false;
    stream.on('data',block=>{
     if(tooBig)return;
     len+=block.length;expanded+=block.length;
     if(len>32*MiB||expanded>64*MiB){
      tooBig=true;stream.pause();reject(new ExcelError(limit));return;
     }
     pieces.push(block);
    }).on('error',reject).on('end',()=>{
     if(tooBig)return;
     const out=new Uint8Array(len);
     let i=0;for(const b of pieces){out.set(b,i);i+=b.length}
     resolve(out);
    }).resume();
   });
   return xml(decode(data));
  }
  check(zip.file('xl/workbook.xml'),'Choose an Excel workbook saved as .xlsx or .xls.');
  const wb=await part('xl/workbook.xml'),links=await part('xl/_rels/workbook.xml.rels');
  const mac=/^(1|true)$/i.test(first(wb,'workbookPr')?.getAttribute('date1904'));
  const targets=new Map();
  let styles='xl/styles.xml',strings='xl/sharedStrings.xml';
  for(const r of all(links,'Relationship')){
   if(r.getAttribute('TargetMode')==='External')continue;
   const to=r.getAttribute('Target')||'',type=r.getAttribute('Type')||'';
   if(!to||/^[a-z]+:|^\/\//i.test(to))continue;
   const parts=to.startsWith('/')?[]:['xl'];
   for(const segment of to.split('/')){
    if(segment==='..')parts.pop();
    else if(segment&&segment!=='.')parts.push(segment);
   }
   const path=parts.join('/');
   if(type.endsWith('/styles'))styles=path;
   else if(type.endsWith('/sharedStrings'))strings=path;
   else if(type.endsWith('/worksheet')||!type)targets.set(r.getAttribute('Id'),path);
  }
  const formats=[],sst=[],tables=[];
  if(zip.file(styles)){
   const st=await part(styles),codes=new Map();
   for(const f of all(st,'numFmt'))codes.set(+f.getAttribute('numFmtId'),f.getAttribute('formatCode')||'');
   const xf=first(st,'cellXfs');
   if(xf)for(const f of all(xf,'xf')){
    const id=+f.getAttribute('numFmtId');
    formats.push(format(id,codes.get(id)));
   }
  }
  if(zip.file(strings)){
   const ss=await part(strings);
   for(const si of all(ss,'si')){check(sst.length<maxCells,limit);sst.push(rich(si))}
  }
  for(const sh of all(wb,'sheet')){
   const id=sh.getAttributeNS(rel,'id')||sh.getAttribute('r:id'),path=targets.get(id);
   if(!path)continue;
   check(tables.length<maxSheets,limit);
   const sheet=await part(path),table=grid(unpack(sh.getAttribute('name')||'Sheet'),count);
   const sheetData=first(sheet,'sheetData');
   check(sheetData);
   let rowNo=0;
   for(const row of all(sheetData,'row')){
    let c=0;
    for(const cell of row.children){
     if(cell.localName!=='c')continue;
     const addr=cell.getAttribute('r'),type=cell.getAttribute('t');
     if(addr)c=colIndex(addr);
     const raw=first(cell,'v')?.textContent;
     let value='';
     if(type==='inlineStr')value=rich(first(cell,'is')||cell);
     else if(raw!=null&&raw!==''){
      if(type==='s'){value=sst[Number(raw)];check(value!=null)}
      else if(type==='b')value=raw==='1'||raw.toLowerCase()==='true';
      else if(type==='str'||type==='e')value=unpack(raw);
      else if(type==='d')value=dateText(raw);
      else value=number(raw,formats[+cell.getAttribute('s')],mac);
     }
     table.put(rowNo,c++,value);
    }
    rowNo++;
   }
   tables.push(table.finish());
  }
  return tables;
 }
 // Excel 2003 XML spreadsheets are also commonly distributed with an .xls suffix.
 function spreadsheetXML(s,count){
  const doc=xml(s),ns='urn:schemas-microsoft-com:office:spreadsheet';
  const attr=(e,k)=>e.getAttributeNS(ns,k)||e.getAttribute('ss:'+k)||e.getAttribute(k);
  check(doc.documentElement.localName==='Workbook','Save this file from Excel as .xlsx, then try again.');
  const out=[];
  for(const sheet of all(doc,'Worksheet')){
   check(out.length<maxSheets,limit);
   const table=grid(attr(sheet,'Name')||'Sheet',count);
   let i=0;
   for(const row of all(sheet,'Row')){
    let c=0;
    for(const cell of all(row,'Cell')){
     if(attr(cell,'Index'))c=Number(attr(cell,'Index'))-1;
     const d=first(cell,'Data');
     if(d){
      const t=attr(d,'Type'),v=d.textContent;
      table.put(i,c,t==='Number'?number(v):t==='Boolean'?/^(1|true)$/i.test(v):
       t==='DateTime'?dateText(v):v);
     }
     c+=1+Number(attr(cell,'MergeAcross')||0);
    }
    i++;
   }
   out.push(table.finish());
  }
  return out;
 }
 const view=b=>new DataView(b.buffer,b.byteOffset,b.byteLength);
 const u16=(b,i)=>b.getUint16(i,true),u32=(b,i)=>b.getUint32(i,true);
 // Extract the Workbook (or older Book) stream from an OLE compound file.
 function workbookStream(bytes){
  const h=view(bytes),sector=2**u16(h,30),mini=2**u16(h,32),end=0xfffffffe;
  check((sector===512||sector===4096)&&mini===64&&u16(h,28)===0xfffe);
  const total=Math.floor(bytes.length/sector)-1;
  function block(id){check(id>=0&&id<total);return view(bytes.subarray((id+1)*sector,(id+2)*sector))}
  const numFat=u32(h,44),numDif=u32(h,72),fatIds=[];
  check(numFat<=total&&numDif<=total);
  let dif=u32(h,68);
  for(let i=0;i<109&&fatIds.length<numFat;i++)fatIds.push(u32(h,76+i*4));
  for(let i=0;i<numDif&&fatIds.length<numFat;i++){
   const d=block(dif);
   for(let j=0;j<sector-4&&fatIds.length<numFat;j+=4)fatIds.push(u32(d,j));
   dif=u32(d,sector-4);
  }
  check(fatIds.length===numFat&&new Set(fatIds).size===numFat);
  const fat=fatIds.map(block);
  const next=id=>u32(fat[Math.floor(id*4/sector)],id*4%sector);
  function chain(start,size,pool=bytes,unit=sector,base=sector,advance=next){
   check(size==null||size<=pool.length);
   const seen=new Set(),parts=[];
   let current=start;
   while(current!==end&&(size==null||parts.length*unit<size)){
    const pos=base+unit*current;
    check(pos>=base&&pos+unit<=pool.length&&!seen.has(current));
    seen.add(current);parts.push(pool.subarray(pos,pos+unit));
    current=advance(current);
   }
   const length=size??parts.length*unit;
   check(parts.length*unit>=length);
   const out=new Uint8Array(length);
   parts.forEach((s,i)=>out.set(s.subarray(0,length-i*unit),i*unit));
   return out;
  }
  const dir=chain(u32(h,48)),d=view(dir),decoder=new TextDecoder('utf-16le');
  let root,book;
  for(let i=0;i+128<=dir.length;i+=128){
   const type=dir[i+66];
   if(type!==2&&type!==5)continue;
   const len=u16(d,i+64);check(len>=2&&len<=64);
   const name=decoder.decode(dir.subarray(i,i+len-2));
   const entry={start:u32(d,i+116),size:u32(d,i+120)};
   if(type===5)root=entry;
   else if(/^(book|workbook)$/i.test(name))book=entry;
   else check(!/^(EncryptedPackage|EncryptionInfo)$/i.test(name),encrypted);
  }
  check(book&&book.size,'No Excel data found. Choose an .xls or .xlsx workbook.');
  if(book.size>=u32(h,56))return chain(book.start,book.size);
  check(root);
  const smallFat=view(chain(u32(h,60),u32(h,64)*sector)),pool=chain(root.start,root.size);
  return chain(book.start,book.size,pool,mini,0,id=>u32(smallFat,id*4));
 }
 function binary(bytes,count){
  const data=view(bytes);
  let scans=0;
  function record(offset){
   check(offset>=0&&offset+4<=bytes.length&&++scans<1000000);
   const id=u16(data,offset),length=u16(data,offset+2),end=offset+length+4;
   check(end<=bytes.length);
   check(id!==0x002f,encrypted);
   const raw=bytes.subarray(offset+4,end);
   return {id,end,raw,b:view(raw)};
  }
  const start=record(0),version=u16(start.b,0);
  check(start.id===0x0809&&[0x0500,0x0600].includes(version),'This Excel version is unsupported. Save the workbook as .xlsx first.');
  const unicode=version===0x0600;
  let decoder=new TextDecoder('windows-1252'),mac=false;
  const sheets=[],sst=[],codes=new Map(),xf=[];
  // BIFF8 can change from single-byte to UTF-16 characters at a CONTINUE
  // record. The extra encoding flag occurs only within a character run.
  function strings(r,pos,n,out){
   check(n<=maxCells,limit);
   function more(){r=record(r.end);check(r.id===0x003c&&r.raw.length);pos=0}
   function byte(){if(pos===r.raw.length)more();check(pos<r.raw.length);return r.raw[pos++]}
   const word=()=>byte()+byte()*256;
   function skip(len){
    while(len){
     if(pos===r.raw.length)more();
     const k=Math.min(len,r.raw.length-pos);len-=k;pos+=k;
    }
   }
   for(let j=0;j<n;j++){
    const len=word(),flags=byte(),runs=flags&8?word():0,extra=flags&4?word()+word()*65536:0;
    let wide=flags&1,s='';
    for(let i=0;i<len;i++){
     if(pos===r.raw.length){more();wide=byte()&1}
     check(pos+1+wide<=r.raw.length);
     s+=String.fromCharCode(wide?word():byte());
    }
    out.push(s);
    skip(runs*4+extra);
   }
   return r.end;
  }
  function textRecord(r,pos){
   if(!unicode){
    const len=r.id===0x0204||r.id===0x00d6?2:1;
    const count=len===2?u16(r.b,pos):r.raw[pos];
    return decoder.decode(r.raw.subarray(pos+len,pos+len+count));
   }
   const out=[];strings(r,pos,1,out);return out[0];
  }
  if(u16(start.b,2)===0x0010)sheets.push({offset:0,name:'Sheet1'});
  else for(let offset=start.end;offset<bytes.length;){
   const r=record(offset),{id,b,raw}=r;
   offset=r.end;
   if(id===0x000a)break;
   if(id===0x0042&&!unicode){
    const cp=u16(b,0);
    try{decoder=new TextDecoder(({932:'shift_jis',936:'gbk',949:'euc-kr',950:'big5',10000:'macintosh',65001:'utf-8'})[cp]||'windows-'+cp)}catch{}
   }
   if(id===0x0022)mac=!!u16(b,0);
   if(id===0x041e)codes.set(u16(b,0),textRecord(r,2));
   if(id===0x00e0)xf.push(u16(b,2));
   if(id===0x00fc)offset=strings(r,8,u32(b,4),sst);
   if(id===0x0085&&raw[5]===0){
    check(sheets.length<maxSheets,limit);
    const wide=unicode&&(raw[7]&1),p=unicode?8:7;
    const body=raw.subarray(p,p+raw[6]*(wide?2:1));
    const name=wide?new TextDecoder('utf-16le').decode(body):unicode?String.fromCharCode(...body):decoder.decode(body);
    sheets.push({offset:u32(b,0),name});
   }
  }
  const formats=xf.map(id=>format(id,codes.get(id)));
  const asDouble=new DataView(new ArrayBuffer(8));
  function rk(bits){
   let n;
   if(bits&2)n=bits>>2;
   else{asDouble.setUint32(4,bits&~3,true);n=asDouble.getFloat64(0,true)}
   return bits&1?n/100:n;
  }
  const error=n=>({0:'#NULL!',7:'#DIV/0!',15:'#VALUE!',23:'#REF!',29:'#NAME?',36:'#NUM!',42:'#N/A'})[n]||'#ERROR!';
  return sheets.map(({offset,name})=>{
   const table=grid(name,count);
   let pending=null,depth=0,ended=false;
   while(offset<bytes.length){
    const r=record(offset),{id,b,raw}=r;
    offset=r.end;
    if(id===0x0809){depth++;continue}
    if(id===0x000a){if(--depth<=0){ended=true;break}continue}
    if(depth!==1)continue;
    if(id===0x0207&&pending){
     table.put(pending[0],pending[1],textRecord(r,0));pending=null;continue;
    }
    if(![0x00fd,0x0204,0x00d6,0x0203,0x027e,0x00bd,0x0205,0x0006].includes(id))continue;
    const row=u16(b,0),col=u16(b,2);
    const put=v=>table.put(row,col,v),numeric=v=>put(number(v,formats[u16(b,4)],mac));
    if(id===0x00fd){const v=sst[u32(b,6)];check(v!=null);put(v)}
    else if(id===0x0204||id===0x00d6)put(textRecord(r,6));
    else if(id===0x0203)numeric(b.getFloat64(6,true));
    else if(id===0x027e)numeric(rk(u32(b,6)));
    else if(id===0x00bd){
     check((raw.length-6)%6===0);
     for(let j=4;j<raw.length-2;j+=6)table.put(row,col+(j-4)/6,number(rk(u32(b,j+2)),formats[u16(b,j)],mac));
    }
    else if(id===0x0205)put(raw[7]?error(raw[6]):!!raw[6]);
    else if(id===0x0006){
     if(u16(b,12)!==0xffff)numeric(b.getFloat64(6,true));
     else if(raw[6]===0)pending=[row,col];
     else if(raw[6]===1)put(!!raw[8]);
     else if(raw[6]===2)put(error(raw[8]));
    }
   }
   check(ended);
   return table.finish();
  });
 }
 async function excelRead(file){
  check(file.size<=24*MiB,'Choose an Excel workbook smaller than 24 MB.');
  check(file.size,'This file is empty. Choose another workbook.');
  const bytes=new Uint8Array(await file.arrayBuffer()),count=budget();
  try{
   let tables;
   if(bytes[0]===0x50&&bytes[1]===0x4b)tables=await openXML(bytes,count);
   else if([0xd0,0xcf,0x11,0xe0,0xa1,0xb1,0x1a,0xe1].every((v,i)=>bytes[i]===v))tables=binary(workbookStream(bytes),count);
   else if(bytes[0]===9&&bytes[1]===8)tables=binary(bytes,count);
   else if(/^\s*<(?:\?xml|(?:\w+:)?Workbook\b)/i.test(decode(bytes.subarray(0,256))))tables=spreadsheetXML(decode(bytes),count);
   else throw new ExcelError('Choose an Excel .xls or .xlsx workbook. Save other formats as .xlsx first.');
   check(tables.some(x=>x.data.length),'No readable cells found. Check that the workbook contains saved values.');
   return tables;
  }catch(err){
   if(err instanceof ExcelError)throw err;
   if(/encrypt|password/i.test(err.message))throw new ExcelError(encrypted);
   throw new ExcelError('Could not read this workbook. Save a fresh copy as .xlsx and try again.');
  }
 }
 function escapeXML(value){
  return String(value).replace(/_x(?=[\da-f]{4}_)/gi,m=>'_x005F_'+m[1])
   .replace(/[\u0000-\u0008\u000b-\u001f\ufffe\uffff]/g,c=>'_x'+c.charCodeAt(0).toString(16).padStart(4,'0')+'_')
   .replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
 }
 function sheetName(value,used){
  const base=String(value||'Sheet').replace(/[\\/:?*\[\]\x00-\x1f]+/g,' ').replace(/\s+/g,' ').trim().replace(/^'+|'+$/g,'')||'Sheet';
  let name,suffix='',i=1;
  do{
   const stem=base.slice(0,31-suffix.length).replace(/[\uD800-\uDBFF]$/,'').replace(/[' ]+$/,'');
   name=(stem||'Sheet')+suffix;suffix=' ('+(++i)+')';
  }while(used.has(name.toLowerCase()));
  used.add(name.toLowerCase());
  return escapeXML(name);
 }
 function sheetXML(data,count){
  const widths=[],rows=[];
  for(const [i,row] of data.entries()){
   const cells=[];
   let chars=0;
   check(row.length<=maxColumns,limit);
   for(let j=0;j<row.length;j++){
    const v=row[j]??'',s=String(v);
    check(s.length<=32767,'An Excel cell can hold up to 32,767 characters. Shorten the longest entry and try again.');
    chars+=s.length;
    widths[j]=Math.max(widths[j]||12,Math.min(48,s.length+4));
    const a=' r="'+column(j)+(i+1)+'" s="'+(i===0?1:i%2?2:3)+'"';
    if(typeof v==='number'&&Number.isFinite(v)&&Math.abs(v)<=Number.MAX_SAFE_INTEGER)
     cells.push('<c'+a+' t="n"><v>'+v+'</v></c>');
    else if(typeof v==='boolean')cells.push('<c'+a+' t="b"><v>'+(v?1:0)+'</v></c>');
    else if(s==='')cells.push('<c'+a+'/>');
    else cells.push('<c'+a+' t="inlineStr"><is><t xml:space="preserve">'+escapeXML(s)+'</t></is></c>');
   }
   count(row.length,chars);
   rows.push('<row r="'+(i+1)+'"'+(i?'':' ht="26" customHeight="1"')+'>'+cells.join('')+'</row>');
  }
  const range='A1:'+column(Math.max(0,widths.length-1))+Math.max(1,data.length);
  const cols=widths.map((w,i)=>'<col min="'+(i+1)+'" max="'+(i+1)+'" width="'+w+'" customWidth="1"/>').join('');
  return '<worksheet xmlns="'+xns+'"><dimension ref="'+range+'"/>'+
   '<sheetViews><sheetView workbookViewId="0" showGridLines="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/><selection pane="bottomLeft" activeCell="A2" sqref="A2"/></sheetView></sheetViews>'+
   '<sheetFormatPr defaultRowHeight="18"/>'+(cols?'<cols>'+cols+'</cols>':'')+
   '<sheetData>'+rows.join('')+'</sheetData>'+(data.length>1&&cols?'<autoFilter ref="'+range+'"/>':'')+
   '<pageMargins left="0.35" right="0.35" top="0.5" bottom="0.5" header="0.2" footer="0.2"/></worksheet>';
 }
 function stylesXML(){
  const cell=(font,fill,alignment)=>'<xf numFmtId="0" fontId="'+font+'" fillId="'+fill+'" borderId="0" xfId="0" applyFont="1" applyFill="1" applyAlignment="1"><alignment vertical="'+alignment+'" wrapText="1"/></xf>';
  return '<styleSheet xmlns="'+xns+'">'+
   '<fonts count="2"><font><sz val="11"/><color rgb="FF272844"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font></fonts>'+
   '<fills count="4"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>'+
   ['FF5748C7','FFF3F4FC'].map(c=>'<fill><patternFill patternType="solid"><fgColor rgb="'+c+'"/><bgColor indexed="64"/></patternFill></fill>').join('')+'</fills>'+
   '<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>'+
   '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>'+
   '<cellXfs count="4"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>'+cell(1,2,'center')+cell(0,0,'top')+cell(0,3,'top')+'</cellXfs>'+
   '<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>';
 }
 async function excelWrite(tables){
  check(tables.length,'Select at least one section to export.');
  check(tables.length<=maxSheets,limit);
  const zip=new JSZip(),sheets=[],links=[],types=[],names=new Set(['history']),count=budget();
  const relationships='http://schemas.openxmlformats.org/package/2006/relationships';
  const link=(id,type,target)=>'<Relationship Id="rId'+id+'" Type="'+rel+'/'+type+'" Target="'+target+'"/>';
  const type=(path,kind)=>'<Override PartName="/xl/'+path+'" ContentType="'+spreadsheet+'.'+kind+'+xml"/>';
  function write(path,s){
   zip.file(path,'<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'+s,{createFolders:false});
  }
  for(const [i,table] of tables.entries()){
   const n=i+1,path='worksheets/sheet'+n+'.xml';
   sheets.push('<sheet name="'+sheetName(table.name,names)+'" sheetId="'+n+'" r:id="rId'+n+'"/>');
   links.push(link(n,'worksheet',path));
   types.push(type(path,'worksheet'));
   write('xl/'+path,sheetXML(table.data,count));
  }
  links.push(link(tables.length+1,'styles','styles.xml'));
  types.push(type('styles.xml','styles'),type('workbook.xml','sheet.main'));
  write('xl/styles.xml',stylesXML());
  write('xl/workbook.xml','<workbook xmlns="'+xns+'" xmlns:r="'+rel+'"><bookViews><workbookView/></bookViews><sheets>'+sheets.join('')+'</sheets></workbook>');
  write('xl/_rels/workbook.xml.rels','<Relationships xmlns="'+relationships+'">'+links.join('')+'</Relationships>');
  write('_rels/.rels','<Relationships xmlns="'+relationships+'">'+link(1,'officeDocument','xl/workbook.xml')+'</Relationships>');
  write('[Content_Types].xml','<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>'+types.join('')+'</Types>');
  return zip.generateAsync({type:'blob',mimeType:spreadsheet+'.sheet',compression:'DEFLATE',compressionOptions:{level:6}});
 }
 return {excelRead,excelWrite};
})();

session.isDirty=()=>dirty;const memoryImages=new Map(),homeFooter=()=>'<footer>Planning and organization only. SortFlow is not certified accounting or legal software.'+session.legal()+'</footer>';
const accountTools=()=>'<div class="userbar"><span data-sync role="status">'+e(dirty?'Unsaved':session.status())+'</span>'+btn('settings','Account','CircleUserRound','link')+(session.demo?btn('leave','Exit Demo / Start My Own','LogOut','btn'):btn('leave','Log out','LogOut','link'))+'</div>';
function welcome(){
 document.body.classList.add('zeroState');document.title='Your workspace · SortFlow';
 $('#rail').innerHTML='';$('#top').innerHTML=logo+accountTools();
 $('#stage').innerHTML='<div class="welcome"><div class="welcomeBox">'+tile('Layers','purple',24)+'<h1>Make your first project</h1><p>Start with a clean workspace or bring in a list you already use.</p><div class="actions">'+btn('first','Create Your First Project','Plus','btn primary')+btn('firstImport','Import Spreadsheet / Notes','Upload')+btn('restore','Restore JSON','FileJson','link')+'</div><h2>Start from a blank mode template</h2><div class="modeCards">'+modes.map((m,i)=>'<button class="card modePick" '+act('first',i)+'>'+projectIcon({mode:i})+'<b>'+e(m[0])+'</b><small>'+e(list(m[2]).slice(0,3).join(' · '))+'</small></button>').join('')+'</div></div>'+homeFooter()+'</div>'+datalists()
}
async function exportEverything(){
 const account=structuredClone(state),snapshot={format:'SortFlow-Account-1',user:session.user,workspace:account,drafts,reviewStore,metaStore,fx,conversions:{},unavailable:[]};
 for(const q of account.projects){
 snapshot.conversions[q.id]=unsavedConversions.get(q.id)??readLocal('sortflow.converter.'+q.id)??'';
 for(const x of q.files){try{x.data=await imageData(await media(x.media))}catch{snapshot.unavailable.push([q.name,x.name])}}
 }
 if(proEnabled()){
  snapshot.backups=[];
  try{
   const {files}=await window.cloud.pro({action:'status'});
   for(const {slot} of files){
    try{
     const {payload,label,saved}=await window.cloud.pro({action:'read',slot});
     if(!payload)throw Error('Missing backup');
     snapshot.backups.push({slot,label,saved,projectBackup:JSON.parse(payload)})
    }catch{snapshot.unavailable.push(['Cloud backup',slot])}
   }
  }catch{snapshot.unavailable.push(['Cloud backups','Could not retrieve the list'])}
 }
 download('SortFlow-account.json',JSON.stringify(snapshot,null,2),'application/json');
 toast(snapshot.unavailable.length?'Partial export. See unavailable for missing images or cloud backups.':'Account data exported.')
}
session.wipe=async()=>{
 if(dbPromise)try{(await dbPromise).close()}catch{}
 if(!window.indexedDB)return;
 await new Promise((ok,no)=>{const r=indexedDB.deleteDatabase('SortFlowMedia-'+(session.mediaID||session.user.id));r.onsuccess=ok;r.onerror=r.onblocked=()=>{alert('Close other tabs and clear this site’s image storage to finish removing local images.');ok()}})
};
const proEnabled=()=>session.remote&&(window.CLOUD_CONFIG?.proTest===true||window.CLOUD_CONFIG?.proLive===true)&&location.origin==='https://sortflow.sortflow.workers.dev';
async function proPanel(action='status',slot,el){
 if(!proEnabled())return;
 if(el)el.disabled=true;
 try{
 const call=async(action,options={})=>window.cloud.pro({action,slot,...options});
 if(action==='request_refund'){
 const test=window.CLOUD_CONFIG.proTest===true;
 if(!confirm((test?'Sandbox only. ':'')+'Request a full refund of your first payment? This records your request for manual review. To stop renewal, cancel separately in Manage billing.'))return;
 const result=await call(action);
 if(!result.requestedAt)throw Error('Request was not confirmed. Please retry.');
 modal('Refund request recorded','<p>'+(test?'Test request only. ':'')+'Received '+e(new Date(result.requestedAt).toUTCString())+'. Keep this time for your records. Your request is awaiting manual review. No funds have moved.</p><p>To stop renewal, cancel separately in Manage billing.</p>'+btn('pro','Back to Pro','','btn','status'));
 return
 }
 if(action==='portal'){
 const url=new URL((await call(action)).url);
 if(url.origin!=='https://billing.stripe.com'||url.username||url.password)throw Error('Unexpected billing address.');
 if(el&&!el.isConnected)return;
 modal('Manage billing','<p>Open the Stripe portal to review payments or cancel your subscription. Your workspace stays open here.</p><a class="btn primary" target="_blank" rel="noopener noreferrer" href="'+e(url.href)+'">Open Stripe in a new tab</a>');
 return
 }
 if(action==='checkout'){
 if(dirty||session.conflict())throw Error('Save your changes before leaving.');
 await session.requireSynced();
 const url=new URL((await call(action)).url);
 if(url.origin!=='https://checkout.stripe.com'||url.username||url.password)throw Error('Unexpected billing address.');
 await session.requireSynced();
 if(el&&!el.isConnected)return;
 location.assign(url.href);return
 }
 if(action==='save'){
 if(!state.projects.length||!confirm('Save this project and its images to Supabase? This replaces any backup in slot '+slot+'.'))return;
 const payload=await backup(true);
 if(new Blob([payload]).size>3000000)throw Error('Backup exceeds 3 MB. Use the local JSON export.');
 await call(action,{payload});toast('Cloud backup saved.')
 }
 if(action==='delete'){
 if(!confirm('Permanently delete backup '+slot+'?'))return;
 await call(action)
 }
 if(action==='read'||action==='copy'){
 const {payload}=await call('read');if(!payload)throw Error('Backup no longer available.');
 if(action==='read')download('SortFlow-'+slot+'.json',payload,'application/json');
 else{closeModal();await restore(new Blob([payload]))}
 return
 }
 const info=await call('status');
 const test=window.CLOUD_CONFIG.proTest===true;
 if(!test&&info.live!==true)throw Error('Live billing is not available yet.');
 const plan=info.billingUnavailable?'Billing is temporarily unavailable. You can still access saved backups.':info.ending?'Cancellation scheduled · Access continues until the end of the paid period.':info.active?'Pro is active':info.subscribed?'Review your subscription in Manage billing.':info.sales===false?'New subscriptions are paused.':'SortFlow Pro';
 let body=(test?'<p><strong>Test mode · No real charges</strong></p>':'')+'<p><strong>'+plan+'</strong></p><p>US$9.99 per month, renewing monthly until canceled. Five manual project backups, 3 MB each, including images. Cancel in Manage billing. After cancellation you can still download and delete backups.</p><p>Request a full refund within seven days of your first payment. Renewals are excluded from this offer. Statutory rights are unaffected. Refund requests and cancellation are separate.</p><button type="button" class="link" data-gate="terms">Terms &amp; refunds</button><div class="actions">'+
 (!info.billingUnavailable&&!info.subscribed&&info.sales!==false?btn('pro',test?'Test subscription':'Subscribe · US$9.99/month','','btn primary','checkout'):'')+
 (info.refundRequestedAt?'<p>Refund requested '+e(new Date(info.refundRequestedAt).toUTCString())+'</p>':(info.customer||info.billingUnavailable)?btn('pro','Request first-payment refund','','btn','request_refund'):'')+
 (info.customer?btn('pro','Manage billing','','btn','portal'):'')+btn('pro','Refresh','','btn','status')+'</div>';
 for(let n=1;n<=5;n++){
 const f=info.files.find(x=>x.slot===n);
 if(!f&&!info.active)continue;
 body+='<hr><strong>'+n+' · '+(f?e(f.label):'Empty slot')+'</strong><p>'+(f?e(new Date(f.saved).toLocaleString()):'')+'</p><div class="actions">'+
 (info.active&&state.projects.length?btn('pro',f?'Replace with current project':'Save current project','','btn','save:'+n):'')+
 (f?btn('pro','Restore as copy','','btn','copy:'+n)+btn('pro','Download JSON','','btn','read:'+n)+btn('pro','Delete','','link danger','delete:'+n):'')+'</div>'
 }
 modal('SortFlow Pro · Cloud backups',body)
 }catch(err){toast(err.message)}finally{if(el)el.disabled=false}
}
function passwordDialog(){
 modal('Change password','<p>Use a unique password. Other sessions will be signed out when their access expires.</p>'+
 field('Current password','oldPassword','','password','required autocomplete="current-password" maxlength="160"')+
 field('New password · 12+ characters','newPassword','','password','required autocomplete="new-password" minlength="12" maxlength="160"')+
 field('Confirm new password','confirmPassword','','password','required autocomplete="new-password" minlength="12" maxlength="160"'),
 async(v,form)=>{
  if(v.newPassword!==v.confirmPassword)return 'The new passwords do not match.';
  await session.requireSynced();
  const ok=await window.cloud.changePassword(v.oldPassword,v.newPassword);
  form.reset();closeModal();
  if(ok)toast('Password updated. Other sessions cannot renew.');
  else alert('Password changed, but other sessions could not be signed out. Please retry with a new password.');
 },'Change password')
}
function account(){
 modal('Account settings','<div class="row">'+tile('CircleUserRound')+'<strong>'+e(session.demo?'Demo workspace':session.user.email)+'</strong></div><p data-sync>'+e(dirty?'Unsaved':session.status())+'</p><p class="muted">'+(session.demo?'Demo data disappears on exit.':session.remote?'Your records sync with Supabase. Images remain on this device.':'Device profile only. This browser holds your data. Use a private, trusted device.')+'</p>'+
 formgrid(field('Display name','user',state.user,'text','required maxlength="80"')+field('Accent','accent',state.accent,'color')+field('Dark mode','dark',state.dark,'checkbox'))+
 '<hr><div class="actions">'+(state.projects.length?btn('preferences','Workspace & tags','Tags')+btn('guide','Quick Guide','BookOpen'):'')+(session.remote?btn('passwordDialog','Change password','','btn'):'')+(proEnabled()?btn('pro','Pro cloud backups','','btn','status'):'')+btn('allData','Export All My Data (.json)','Download')+(session.remote?btn('syncNow','Retry sync','RefreshCw'):'')+'</div>'+
 (session.conflict()?'<p>Changes exist in two places. Export your copy before choosing.</p><div class="actions">'+btn('resolve','Use cloud copy','','btn','cloud')+btn('resolve','Keep this device’s changes','','btn','local')+'</div>':'')+'<hr>'+session.installUI()+session.legal()+'<hr><div class="actions">'+btn('leave',session.demo?'Exit Demo / Start My Own':'Log out','LogOut')+(session.demo?'':btn('wipe','Delete Account & Wipe Local Data','Trash2','link danger'))+'</div>',v=>{
 if(!v.user.trim())return 'Enter a display name.';closeModal();change(()=>Object.assign(state,{user:v.user.trim(),dark:v.dark,accent:color(v.accent)}))
 },'Save profile','medium')
}
function wipeAccount(){
 modal('Delete this account?','<p>All projects, profile details and local images for this account will be erased. This cannot be undone. Copies you exported and caches on other devices are separate.</p>'+field('Confirm your password','password','','password','required autocomplete="current-password"')+field('I understand this permanently deletes my account','sure',false,'checkbox','required'),async v=>{if(!v.sure)return 'Confirm deletion.';await session.exit(true,v.password)},'Permanently delete')
}


function render(){
 document.body.classList.toggle('fieldView',fieldMode);
 if(converterOwner!==p().id){
  converterOwner=p().id;
  converted=unsavedConversions.get(converterOwner)??readLocal('sortflow.converter.'+converterOwner)??'';
  gridRows=null
 }
document.documentElement.classList.toggle('dark',state.dark);
document.documentElement.style.setProperty('--chosen',color(state.accent));
document.documentElement.style.setProperty('--accent',state.dark?'color-mix(in srgb,var(--chosen),white 25%)':'var(--chosen)');
document.body.classList.toggle('presenting',light);
if(!state.projects.length)return welcome();document.body.classList.remove('zeroState');const alerts=radar(),y=$('.sidebody')?.scrollTop||0;$('#rail').innerHTML=rail(alerts);$('.sidebody').scrollTop=y;$('#top').innerHTML=headerBar(alerts);document.title=navs(p())[page]+' · '+p().name+' · SortFlow';
$('#stage').innerHTML='<div class="wrap">'+(page==='overview'?overview(alerts):section())+homeFooter()+'</div>'+datalists();tick();hydrate()}
function section(){
let k=page,extra=({inbox:'',people:btn('handover','Shift handover','NotebookPen'),gear:btn('signout','Sign-out sheet','Printer'),schedule:btn('fieldMode',fieldMode?'Exit field view':'Field view','Focus')+btn('callSheet','Call sheet','Printer')+btn('live',live?'Table view':'Live mode',live?'List':'Play'),budget:btn('edit','Add income','HandCoins','btn','income'),files:btn('upload','Upload images','ImagePlus','btn primary'),deck:''})[k]||'',add=k==='budget'?'expenses':k;
if(['budget','gear','schedule','people','venues','tasks','notes'].includes(k))extra+=btn('sheetImport','Import spreadsheet','FileSpreadsheet');
let s='<div class="pagehead"><div><small>'+e(p().name)+'</small><h1>'+e(navs(p())[k])+'</h1></div><div class="actions">'+extra+(types.includes(add)&&add!=='files'?btn('edit','Add '+singles[add].toLowerCase(),'Plus','btn primary',add):'')+'</div></div>';
return s+((({inbox,budget,gear:gearPage,people:peoplePage,schedule:runPage,files:filePage,deck:deckPage})[k]||(()=>recordPage(k)))())}
function resetView(k='overview'){page=k;fieldMode=false;teamView=false;gearFilter='All';reviewPage=0;filter={};fileMode='vault';slide=0;light=live=false;reviews=reviewStore[p().id]||[];sortMeta=metaStore[p().id]||'';document.body.classList.remove('navOpen');window.scrollTo(0,0)}
function go(k){
 closeModal();resetView(k);render();
 const stage=$('#stage');stage.tabIndex=-1;stage.focus({preventScroll:true})
}
function switchTo(id){let q=state.projects.find(x=>x.id===id);if(!q)return;state.active=id;q.last=Date.now();save();go('overview')}
let popupOpener;
function popup(el,html,wide=false){popupOpener=wide?$('#query'):el;popupOpener.ariaExpanded='true';let pop=$('#popup'),r=el.getBoundingClientRect();pop.hidden=false;pop.className=wide?'results':'';pop.innerHTML=html;let w=wide?Math.min(490,innerWidth-24):Math.min(244,innerWidth-24);pop.style.width=w+'px';pop.style.left=Math.max(12,Math.min(innerWidth-w-12,wide?r.left:r.right-w))+'px';pop.style.top=Math.min(r.bottom+8,innerHeight-pop.offsetHeight-12)+'px'}
function hidePopup(restore=false){
 $('#popup').hidden=true;
 const opener=popupOpener;popupOpener=null;
 if(opener){opener.ariaExpanded='false';if(restore===true)opener.focus()}
}
function setNav(open){
 document.body.classList.toggle('navOpen',open);
 const trigger=$('#top [data-a=nav]');trigger.ariaExpanded=String(open);
 if(open)$('#rail .active')?.focus();else trigger.focus()
}
function* matchesForSearch(v){
 for(const proj of scopeAll?state.projects:[p()]){
  for(const k of types)for(const item of proj[k]){
   for(const field in item){
    if(field==='id'||field==='media')continue;
    const value=item[field];
    if(typeof value==='string'&&value.toLowerCase().includes(v)){
     yield {item,k,proj};
     break
    }
   }
  }
  if(proj.name.toLowerCase().includes(v))yield {item:proj,k:'overview',proj}
 }
}
function search(offset=0){let q=$('#query'),v=q.value.toLowerCase().trim(),options='<div class="actions">'+[false,true].map(a=>btn('setScope',a?'All projects':'This project','','pill '+(a===scopeAll?'on':''),a)).join('')+'</div>';
const rows=[],size=60;
let skipped=0,more=false;
if(v)for(const match of matchesForSearch(v)){
 if(skipped++<offset)continue;
 if(rows.length===size){more=true;break}
 rows.push(match)
}
if(offset||more)options+='<div class="actions">'+(offset?btn('searchPage','Previous','','pill',offset-size):'')+'<small>'+ (offset+1)+'–'+(offset+rows.length)+'</small>'+(more?btn('searchPage','Next','','pill',offset+size):'')+'</div>';
popup($('.search'),options+(v?rows.map(({proj,item,k})=>'<button class="line" '+act('jump',proj.id+'|'+(k==='overview'?k:ref(k,item)))+'>'+tile(symbols[k])+'<span>'+e(item.name)+'<small>'+e((singles[k]||'Project')+' · '+proj.name)+'</small></span></button>').join('')||empty('No matches. Try another term or change the search scope.','Search'):'<small>Find a task, person, venue, cue, transaction, note or file.</small>'),true);$('#popup').scrollTop=0}
function menu(el,items){popup(el,items.map(([a,t,i,d])=>btn(a,t,i,'nav',d)).join(''));$('#popup button')?.focus()}
function del(k,id){let q=p(),x=get(k,id);if(!x||!confirm('Delete “'+x.name+'”?'+(k==='venues'&&x.active?' Unpaid rental plans will be removed. Recorded costs stay in the budget.':'')))return;closeModal();change(()=>{q[k]=q[k].filter(y=>y!==x);if(k==='venues'&&x.active)q.expenses=q.expenses.filter(y=>y.venueId!==id||y.status!=='Unpaid'||num(y.actual));for(let t of types)for(let y of q[t]){if(y.link===ref(k,x))y.link='';if(y.receipt===id)y.receipt='';if(y.venueId===id)y.venueId='';if(y.gearId===id)y.gearId='';if(y.leadId===id)y.leadId='';if(y.ownerId===id){y.ownerId='';y.owner=''}}if(q.deck.logo===id)q.deck.logo=''},'Deleted. Undo is available.')}
function updateList(){if($('#records')){$('#records').innerHTML=recordList(page);hydrate()}}
async function perform(a,d,el){let q=p(),[k,id]=d.split(':'),x;
switch(a){
case 'nav':setNav(!document.body.classList.contains('navOpen'));break;
case 'go':go(d);break;
case 'searchPage':search(Number(d));$('#popup .line')?.focus();break;
case 'scope':case 'setScope':{const v=$('#query').value;scopeAll=a==='scope'?!scopeAll:d==='true';$('#top').innerHTML=headerBar();$('#query').value=v;$('#query').focus();search();break}
case 'undo':case 'redo':travel(a==='undo');break;
case 'theme':state.dark=!state.dark;save();render();break;
case 'close':closeModal();break;
case 'settings':account();break;
case 'preferences':settings();break;
case 'first':projectForm(null,null,d===''?3:+d,true);break;
case 'firstImport':projectForm(null,null,3,true);{const create=onSave;onSave=async(...args)=>{let err=await create(...args);if(!err)go('inbox');return err}}break;
case 'pro':await proPanel(k,Number(id),el);break;
case 'passwordDialog':if(session.remote)passwordDialog();break;
case 'wipe':wipeAccount();break;
case 'leave':await session.exit();break;
case 'syncNow':await session.sync();account();break;
case 'resolve':await session.resolve(d==='local');account();break;
case 'allData':await exportEverything();break;
case 'tagEdit':tagEdit(d);break;
case 'useTag':{let f=$('[name=tags]');f.value=unique([...list(f.value),d]).join(', ');break}
case 'projects':projectSwitcher();break;
case 'switchFilter':$$('#f'+k+' button').forEach(b=>b.classList.toggle('on',b===el));projectResults();break;
case 'switch':switchTo(d);break;
case 'newProject':projectForm();break;
case 'projectEdit':projectForm(q);break;
case 'projectMenu':if(document.body.classList.contains('navOpen')){setNav(false);el=$('#top [data-a=nav]')||el}menu(el,[['projectEdit','Project settings','Pencil'],['pinProject',q.pin?'Unpin project':'Pin project','Star',q.id],['blueprint','Save as blueprint','BookMarked'],['radar','Risk radar','Radar'],['exports','Export project','Download'],['newProject','New project','FolderPlus'],['deleteProject','Delete project','Trash2',q.id]]);break;
case 'pinProject':x=state.projects.find(v=>v.id===d);change(()=>x.pin=!x.pin);if($('#projectgrid'))projectResults();break;
case 'blueprint':modal('Save as blueprint',field('Blueprint name','name',q.name+' template','text','required')+'<p class="muted">Preserves contacts, notes, venue criteria, categories and templates. Resets dates, payments, completion, media and client approvals.</p>',v=>{let b=cleanBlueprint(q);b.name=v.name;closeModal();change(()=>state.blueprints.push(b),'Blueprint saved under All projects.')});break;
case 'fromBlueprint':projectForm(null,state.blueprints.find(v=>v.id===d));break;
case 'delBlueprint':if(confirm('Delete this blueprint?')){change(()=>state.blueprints=state.blueprints.filter(x=>x.id!==d));projectSwitcher()}break;
case 'deleteProject':if(confirm('Delete '+q.name+' and all its records?')){closeModal();change(()=>{delete drafts[d];delete reviewStore[d];delete metaStore[d];state.projects=state.projects.filter(y=>y.id!==d);state.active=state.projects[0]?.id||'';resetView()},'Project deleted. Undo is available.')}break;
case 'add':menu(el,[['edit','Quick note','StickyNote','notes'],['edit','Expense','Receipt','expenses'],['edit','Task','SquareCheckBig','tasks'],['edit','Venue or link','MapPin','venues'],['upload','Image','ImagePlus'],['edit','Person','Users','people'],['edit','Equipment','Box','gear'],['edit','Schedule cue','CalendarClock','schedule'],['edit','Income','HandCoins','income'],['newProject','New project','FolderPlus']]);break;
case 'edit':edit(k,id);break;
case 'delete':del(k,id);break;
case 'jump':{let [pid,target]=d.split('|'),[type,rid]=target.split(':');if(q.id!==pid)switchTo(pid);if(type==='radar'){radarView();break}go(['income','expenses'].includes(type)?'budget':type);if(rid)edit(type,rid);break}
case 'done':x=get('tasks',d);change(()=>x.done=el.checked,el.checked?'Task completed':'Task reopened');break;
case 'ack':case 'pinNote':case 'noteCheck':{let o=get('notes',k);change(()=>{noteHistory(o,o);if(a==='ack')o.ack=!o.ack;else if(a==='pinNote')o.pin=!o.pin;else o.checked=el.checked?[...(o.checked||[]),+id]:(o.checked||[]).filter(n=>n!==+id)});break}
case 'radar':radarView();break;
case 'promote':promote(d);break;
case 'customSite':editSite(d);break;
case 'live':live=!live;render();break;
case 'addClock':modal('Pin time zone',field('Time zone','zone','','zone'),v=>{if(!validZone(v.zone))return 'Choose an IANA time zone.';if([local,q.tz,...q.clocks].includes(v.zone))return 'This clock is already visible.';closeModal();change(()=>q.clocks.push(v.zone))},'Pin clock');break;
case 'delClock':if(confirm('Remove this pinned clock?'))change(()=>q.clocks=q.clocks.filter(t=>t!==d));break;
case 'shift':shift(+d);break;
case 'fx':await refreshFx(true);break;
case 'calc':case 'split':calculators(a==='split',d);break;
case 'categories':modal('Category totals',table(['Category','Planned','Spent','Remaining'],totals().cats.map(v=>[e(v.name),money(v.planned),money(v.spent),money(v.planned-v.spent)])));break;
case 'demoSort':{
 go('inbox');
 if(!drafts[q.id]?.trim()&&!reviews.length){const value=sample();drafts[q.id]=value;sortMeta='Sample event';reviews=sorterEngine.extract(value);saveReview();render()}
 $('#review')?.scrollIntoView({block:'start'});break
}
case 'sample':if(drafts[q.id]?.trim()&&!confirm('Replace the current inbox draft with sample text?'))return;drafts[q.id]=sample();sortMeta='Sample event';reviews=[];saveReview();render();break;
case 'sort':case 'direct':startSort(a==='direct');break;
case 'toggleAll':{let on=!reviews.every(r=>r.checked||r.chat==='Ignore');reviews.forEach(r=>r.checked=on&&r.chat!=='Ignore');saveReview();render();break}
case 'merge':merge();break;
case 'review':edit(reviews[d].k,null,reviews[d].item,+d);break;
case 'sortColumn':{
let table=el.closest('table'),body=table.tBodies[0],col=el.closest('th'),dir=col.getAttribute('aria-sort')==='ascending'?-1:1;
for(let h of table.tHead.rows[0].cells)h.removeAttribute('aria-sort');
col.setAttribute('aria-sort',dir===1?'ascending':'descending');
let cmp=new Intl.Collator('en',{numeric:true,sensitivity:'base'}),val=row=>{
 const cell=row.cells[+d],control=cell.querySelector('input,select');
 if(control)return control.type==='checkbox'?String(+control.checked):control.value;
 return cell.dataset.sort??cell.querySelector('[data-sort]')?.dataset.sort??cell.innerText.trim()
};
let number=s=>/^[^\d]{0,4}-?[\d,.]+(?: [A-Z]{3})?$/.test(s)?Number(s.replace(/[^\d.-]/g,'')):NaN;
let order=[...body.rows].map(row=>({row,value:val(row)}));
let total=order.at(-1)?.row.querySelector('[data-total]')?order.pop():null;
order.sort(({value:x},{value:y})=>{let n=number(x)-number(y);return dir*(isFinite(n)?n:cmp.compare(x,y))});
if(total)order.push(total);
let frag=document.createDocumentFragment();order.forEach(o=>frag.append(o.row));body.append(frag);break}
case 'sheetImport':pickFile('.xlsx,.xls,.csv',f=>importFile(f,false));break;
case 'inputFile':pickFile('.xlsx,.xls,.csv,.md,.txt,.json',f=>importFile(f,page==='files'));break;
case 'fileMode':fileMode=d;filter={};render();break;
case 'upload':pickFile('image/*',importImages,true);break;
case 'include':x=get('files',d);change(()=>x.include=el.checked);break;
case 'lightbox':showImage(d);break;
case 'downloadImage':x=get('files',d);{let file=await media(x.media);if(!file)return toast('Original image unavailable in this browser.');download(x.filename,file)}break;
case 'exports':go('files');fileMode='exports';render();break;
case 'export':await exportTables(id||k,!!id);break;
case 'copyTable':await copyText(markdown(currentRows()));break;
case 'backup':closeModal();await backup();break;
case 'restore':closeModal();pickFile('.json',restore);break;
case 'branding':branding();break;
case 'prev':case 'next':slide+=a==='prev'?-1:1;render();break;
case 'present':if(!light&&!slides().length)return toast('Enable a section with content first.');light=!light;window.scrollTo(0,0);render();break;
case 'printSlides':if(slides().length)await printHtml(slides().map((s,i,a)=>slideCard(s,i,a.length)).join(''),true);else toast('No slides to print.');break;
case 'summary':case 'plainSummary':if(!slides().length)return toast('No approved content to copy.');await copyText(deckSummary(a==='summary'));break
default:if(!opsAction(a,d,el))bindNewActions(a,d)
}}
document.addEventListener('click',ev=>{let el=ev.target.closest('[data-a]');if(!ev.target.closest('.search')&&!ev.target.closest('#popup')||el)hidePopup(!!el?.closest('#popup'));if(el)perform(el.dataset.a,el.dataset.d||'',el).catch(err=>toast(err.message))});
document.addEventListener('submit',async ev=>{ev.preventDefault();if(!onSave)return;let form=ev.target,d=Object.fromEntries(new FormData(form));$$('input[type=checkbox]',form).forEach(x=>{if(x.name)d[x.name]=x.checked});let b=$('button[type=submit]',form);if(b)b.disabled=true;
try{let msg=await onSave(d,form);if(msg&&form.isConnected){let f=$('.formerror',form);if(!f){f=document.createElement('div');f.className='formerror';f.role='alert';$('.modalfoot',form).before(f)}f.textContent=msg}}catch(err){alert(err.message)}finally{if(b)b.disabled=false}});
document.addEventListener('input',ev=>{let t=ev.target;if(t.id==='query')search();if(t.name==='currency'&&$('#rateExample')){let c=t.value.toUpperCase(),r=rate(c,p().base);$('#rateExample').textContent=currencies.includes(c)&&r?'Current rate · 1 '+c+' = '+r.toFixed(6)+' '+p().base:''}if(t.name==='mode')updateModeLabels(t);if(t.name==='url'&&$('[name=platform]')){let link=t.value.toLowerCase();$('[name=platform]').value=link.includes('2gis')?'2GIS':link.includes('google')||link.includes('goo.gl')?'Google Maps':'Custom Site'}if(t.name==='projectSearch')projectResults();if(t.id==='dump'){drafts[p().id]=t.value;reviews=[];sortMeta='';saveReview();$('#review')?.remove()}if(t.name==='filterText'){filter.text=t.value;updateList()}if(t.closest('#calc')){if(t.name==='expense'){let s=get('expenses',t.value)?.split||{};$('[name=partners]').value=s.partners||'Partner 1\nPartner 2';$('[name=percentages]').value=s.percentages||'';$('[name=basis]').value=s.basis||'auto'}calc()}if(t.closest('#finder'))updateFinder();if(t.id==='handoverText'){p().handover=t.value;save()}if(t.dataset.gridcell)editCell(t);if(t.id==='converter'){gridRows=null;converted=t.value;saveConverter();$('#converted').innerHTML=previewTable()}});
document.addEventListener('change',ev=>{let t=ev.target,d=t.dataset;if(opsChange(t))return;if(t.id==='slidePicker'){slide=Number(t.value);render()}if(d.filter){filter[d.filter]=t.value;updateList()}if(d.cue)change(()=>get('schedule',d.cue).status=t.value);if(d.review!=null){reviews[d.review].checked=t.checked;saveReview()}if(d.retype!=null){let r=reviews[d.retype];reviews[d.retype]={...retypeRow(r,t.value),checked:r.chat==='Ignore'||r.checked};saveReview();render()}if(d.export)outputSections=$$('[data-export]:checked').map(x=>x.dataset.export);if(d.visibility){let deck=p().deck;change(()=>deck.show=t.checked?unique([...deck.show,d.visibility]):deck.show.filter(x=>x!==d.visibility))}});
document.addEventListener('focusin',ev=>{let t=ev.target;
 if(popupOpener&&t!==popupOpener&&!t.closest('#popup'))hidePopup();
 if(document.body.classList.contains('navOpen')&&t.closest('#top,#stage')){document.body.classList.remove('navOpen');$('#top [data-a=nav]').ariaExpanded='false'}
 if(t.matches?.('input[list="currencylist"],input[list="zonelist"]'))t.select()});
document.addEventListener('keydown',ev=>{
 if($('#modal').open||ev.isComposing)return;
 const key=ev.key,t=ev.target;
 if(key==='Escape'){
  if(popupOpener){hidePopup(true);return}
  if(document.body.classList.contains('navOpen')){setNav(false);return}
  if(light){light=false;render()}
 }
 if(t.id==='query'&&popupOpener){
  if(key==='Enter')$('#popup .line')?.click();
  if(key==='ArrowDown'||(key==='Tab'&&!ev.shiftKey)){
   ev.preventDefault();(key==='ArrowDown'&&$('#popup .line')||$('#popup button'))?.focus()
  }
 }
 if(t.closest('#popup')){
  const items=$$('#popup button'),i=items.indexOf(t);
  if(key==='ArrowDown'||key==='ArrowUp'){
   ev.preventDefault();items[(i+items.length+(key==='ArrowDown'?1:-1))%items.length]?.focus()
  }
  if(key==='Tab'&&(ev.shiftKey?i===0:i===items.length-1)){ev.preventDefault();hidePopup(true)}
 }
 if(light&&['ArrowRight','ArrowLeft'].includes(key)&&!t.matches('input,textarea,select')){slide+=key==='ArrowRight'?1:-1;render()}
});
document.addEventListener('paste',ev=>{let files=[...ev.clipboardData.files].filter(x=>x.type.startsWith('image/'));if(state.projects.length&&files.length&&!$('#modal').open){ev.preventDefault();importImages(files)}});
for(let evt of ['dragenter','dragover','dragleave','drop'])document.addEventListener(evt,ev=>{if(!ev.dataTransfer.types.includes('Files'))return;ev.preventDefault();if($('#modal').open)return;let drop=ev.target.closest('.drop');drop?.classList.toggle('over',evt==='dragover'||evt==='dragenter');if(evt!=='drop')return;if(!state.projects.length)return toast('Create a project to import files.');let fs=[...ev.dataTransfer.files];if(fs[0]?.type.startsWith('image/'))importImages(fs);else if(drop?.id==='raw'||page==='inbox'||(['budget','gear','schedule','people','venues','tasks','notes'].includes(page)&&/\.(xlsx|xls|csv)$/i.test(fs[0]?.name)))importFile(fs[0],drop?.id==='raw').catch(err=>toast(err.message));else toast('Open Inbox & Sorter to import a spreadsheet or text file.')});
window.addEventListener('resize',hidePopup);
window.addEventListener('afterprint',()=>$('#printRoot').innerHTML='');
window.addEventListener('beforeunload',ev=>{if(dirty&&!session.demo&&!session.closing){ev.preventDefault();ev.returnValue=true}});
upgradeWorkspace();loadDraft();if(!priorWorkspace)save();render();if(state.projects.length&&state.startGuide)guide();setInterval(tick,1000);setInterval(refreshCounts,60000);if(!fx.fetched||Date.now()-fx.fetched>86400000)refreshFx();

};