module.exports=["[externals]/crypto [external] (crypto, cjs, async loader)",((__turbopack_context__) => {

__turbopack_context__.v((parentImport) => {
    return Promise.resolve().then(() => {
        return parentImport("[externals]/crypto [external] (crypto, cjs)");
    });
});
}),"[project]/node_modules/https-proxy-agent/dist/index.js [app-route] (ecmascript, async loader)",((__turbopack_context__) => {

__turbopack_context__.v((parentImport) => {
    return Promise.all([
  "server/chunks/[root-of-the-server]__06ju9_k5icnzs._.js"
].map((chunk) => __turbopack_context__.l(chunk))).then(() => {
        return parentImport("[project]/node_modules/https-proxy-agent/dist/index.js [app-route] (ecmascript)");
    });
});
}),"[project]/node_modules/node-fetch/src/index.js [app-route] (ecmascript, async loader)",((__turbopack_context__) => {

__turbopack_context__.v((parentImport) => {
    return Promise.all([
  "server/chunks/node_modules_node-fetch_src_utils_multipart-parser_0jiksupuij8p7.js",
  "server/chunks/node_modules_1nei1-82ary5y._.js",
  "server/chunks/[externals]__1u016uc6j_371._.js"
].map((chunk) => __turbopack_context__.l(chunk))).then(() => {
        return parentImport("[project]/node_modules/node-fetch/src/index.js [app-route] (ecmascript)");
    });
});
})];