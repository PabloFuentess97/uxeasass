/** No propagar errores de servicios de comunicación ni registrar sus payloads. */
export async function bestEffort(label: string, operation: () => Promise<unknown>): Promise<void> {
  try {
    await operation();
  } catch {
    console.error(`[${label}] Falló la operación auxiliar; la operación principal se conserva.`);
  }
}
