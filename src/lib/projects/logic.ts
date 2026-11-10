export const projectStatuses = [
  'planned',
  'in_progress',
  'on_hold',
  'completed',
  'cancelled',
] as const;
export const milestoneStatuses = ['pending', 'in_progress', 'completed'] as const;
export type MilestoneStatus = (typeof milestoneStatuses)[number];
export function calculateProgress(items: ReadonlyArray<{ status: string }>): number {
  return items.length
    ? Math.round((items.filter((m) => m.status === 'completed').length / items.length) * 100)
    : 0;
}
export function milestoneCompletedAt(
  previous: { status: MilestoneStatus; completedAt: Date | null },
  status: MilestoneStatus,
  now = new Date(),
): Date | null {
  return status === 'completed'
    ? previous.status === 'completed'
      ? (previous.completedAt ?? now)
      : now
    : null;
}
export function belongsToCustomer(
  customerId: string,
  memberships: ReadonlyArray<{ customerId: string }>,
): boolean {
  return memberships.some((membership) => membership.customerId === customerId);
}
