const { registerHooks } = require('node:module');
const { pathToFileURL } = require('node:url');
const { resolve } = require('node:path');
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === 'resend') return { url: pathToFileURL(resolve(__dirname, 'resend-failure.cjs')).href, shortCircuit: true };
    return nextResolve(specifier, context);
  },
});
