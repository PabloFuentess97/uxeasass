type Item = {
  quantity: string | number;
  unitPriceCents: number;
  vatRate: string | number;
  irpfRate: string | number;
};
/** Mismo redondeo por línea y céntimo que el proveedor de facturación. */
export function quoteTotals(items: ReadonlyArray<Item>) {
  let subtotalCents = 0,
    vatCents = 0,
    irpfCents = 0;
  for (const item of items) {
    const subtotal = Math.round(Number(item.quantity) * item.unitPriceCents);
    subtotalCents += subtotal;
    vatCents += Math.round((subtotal * Number(item.vatRate)) / 100);
    irpfCents += Math.round((subtotal * Number(item.irpfRate)) / 100);
  }
  return { subtotalCents, vatCents, irpfCents, totalCents: subtotalCents + vatCents - irpfCents };
}
