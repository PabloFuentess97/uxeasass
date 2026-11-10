const { registerHooks } = require('node:module');
const { pathToFileURL } = require('node:url');
const { resolve } = require('node:path');

// Node 24: sustituye únicamente la sesión HTTP y el marcador de Next.js.
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === 'server-only') {
      return { url: pathToFileURL(resolve(__dirname, 'server-only.cjs')).href, shortCircuit: true };
    }
    if (specifier === '@/lib/auth' || /\/src\/lib\/auth(?:\/index\.[jt]s)?$/.test(specifier)) {
      return {
        url: pathToFileURL(resolve(__dirname, 'contracts-auth.cjs')).href,
        shortCircuit: true,
      };
    }
    return nextResolve(specifier, context);
  },
});
