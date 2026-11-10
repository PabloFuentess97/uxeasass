exports.Resend = class Resend {
  emails = { send: async () => { globalThis.__emailAttempts = (globalThis.__emailAttempts || 0) + 1; throw new Error('Fallo simulado'); } };
};
