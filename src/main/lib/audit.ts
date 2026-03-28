import { auditLogs } from '../schema';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type DbLike = any;

export function logAudit(
  action: string,
  entityType: string,
  entityId: number | null,
  summary: string,
  details: Record<string, unknown>,
  db: DbLike
) {
  db.insert(auditLogs)
    .values({ action, entityType, entityId, summary, details: JSON.stringify(details) })
    .run();
}
