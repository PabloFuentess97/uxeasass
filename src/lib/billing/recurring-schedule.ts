type RecurringService = {
  status: string;
  monthlyFeeCents: number | null;
  startedAt: string | null;
  nextBillingAt: string | null;
};

/** Suma un mes natural en UTC, ajustando al último día disponible. */
export function addBillingMonth(date: string): string {
  const year = Number(date.slice(0, 4));
  const month = Number(date.slice(5, 7));
  const day = Number(date.slice(8, 10));
  const lastDay = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  return new Date(Date.UTC(year, month, Math.min(day, lastDay))).toISOString().slice(0, 10);
}

export function recurringDecision(service: RecurringService, today: string, lastGeneratedDay?: string) {
  if (service.status !== 'active' || service.monthlyFeeCents === null) {
    return { kind: 'skip' } as const;
  }
  if (!service.nextBillingAt) {
    return { kind: 'initialize', nextBillingAt: addBillingMonth(service.startedAt ?? today) } as const;
  }
  if (lastGeneratedDay === today) return { kind: 'skip' } as const;
  if (service.nextBillingAt > today) return { kind: 'skip' } as const;
  return { kind: 'generate', nextBillingAt: addBillingMonth(service.nextBillingAt) } as const;
}
