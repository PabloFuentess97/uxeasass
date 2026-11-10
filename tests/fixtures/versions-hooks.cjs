require('./contracts-hooks.cjs');
const { registerHooks } = require('node:module');
const { pathToFileURL } = require('node:url');
const { resolve } = require('node:path');
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === '@/lib/db' || /\/src\/lib\/db(?:\/index\.[jt]s)?$/.test(specifier))
      return { url: pathToFileURL(resolve(__dirname, 'versions-db.ts')).href, shortCircuit: true };
    return nextResolve(specifier, context);
  },
});
