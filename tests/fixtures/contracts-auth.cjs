// Sesión controlada exclusivamente para las pruebas de integración de dominio.
exports.auth = async () => globalThis.__contractsTestSession ?? null;
