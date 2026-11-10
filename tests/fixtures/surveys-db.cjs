exports.db = new Proxy(
  {},
  {
    get:
      (_, key) =>
      (...args) =>
        globalThis.__surveysDb[key](...args),
  },
);
