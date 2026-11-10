const { registerHooks } = require('node:module');
const { pathToFileURL } = require('node:url');
const { resolve } = require('node:path');
registerHooks({
  resolve(specifier, context, nextResolve) {
    const fixtures = {
      'server-only': 'server-only.cjs',
      '@/lib/auth': 'surveys-auth.cjs',
      '@/lib/db': 'surveys-db.cjs',
    };
    if (fixtures[specifier])
      return {
        url: pathToFileURL(resolve(__dirname, fixtures[specifier])).href,
        shortCircuit: true,
      };
    return nextResolve(specifier, context);
  },
});
