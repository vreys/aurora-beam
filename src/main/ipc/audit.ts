import { ipcMain } from 'electron';
import { getDb } from '../db';
import { Channels } from '../../shared/channels';
import { auditLogs } from '../schema';
import { desc, sql } from 'drizzle-orm';

const PAGE_LIMIT = 30;

export function registerAuditHandlers() {
  ipcMain.handle(Channels.AUDIT_GET_PAGE, async (_event, raw) => {
    try {
      const page = (raw as { page?: number })?.page ?? 1;
      const limit = (raw as { limit?: number })?.limit ?? PAGE_LIMIT;
      const offset = (page - 1) * limit;
      const db = getDb();

      const rows = db
        .select()
        .from(auditLogs)
        .orderBy(desc(auditLogs.createdAt))
        .limit(limit)
        .offset(offset)
        .all();

      const countRow = db
        .select({ count: sql<number>`count(*)` })
        .from(auditLogs)
        .get();

      return {
        rows,
        total: countRow?.count ?? 0,
        page,
        limit,
      };
    } catch (err) {
      return { error: { code: 'AUDIT_GET_PAGE_ERROR', message: (err as Error).message } };
    }
  });
}
