import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '@renderer/lib/api';
import type { AuditLog } from '@/shared/types';
import { Badge } from './ui/badge';
import { Button } from './ui/button';
import { AuditDetailModal } from './AuditDetailModal';

const PAGE_SIZE = 30;

const ACTION_LABELS: Record<string, string> = {
  'payment.create': 'Создание оплаты',
  'payment.update': 'Изменение оплаты',
  'payment.delete': 'Удаление оплаты',
  'tariff.create': 'Создание тарифа',
  'tariff.update': 'Изменение тарифа',
  'tariff.delete': 'Удаление тарифа',
  'override.update': 'Изм. инд. тарифа',
  'apartment.activate': 'Активация кв.',
  'apartment.deactivate': 'Деактивация кв.',
  'apartment.update_info': 'Изм. данных кв.',
  'initial_balance.update': 'Изм. нач. баланса',
  'cleaner.job': 'Уборка',
  'cleaner.advance': 'Аванс уборщице',
  'cleaner.correction': 'Корректировка',
  'cleaner.update': 'Изм. записи уборки',
  'cleaner.delete': 'Удаление записи',
};

type BadgeVariant = 'success' | 'default' | 'secondary' | 'destructive' | 'warning' | 'outline';

const ACTION_BADGE_VARIANT: Record<string, BadgeVariant> = {
  'payment.create': 'success',
  'payment.update': 'warning',
  'payment.delete': 'destructive',
  'tariff.create': 'default',
  'tariff.update': 'warning',
  'tariff.delete': 'destructive',
  'override.update': 'default',
  'apartment.update_info': 'secondary',
  'apartment.activate': 'success',
  'apartment.deactivate': 'secondary',
  'initial_balance.update': 'warning',
  'cleaner.job': 'warning',
  'cleaner.advance': 'default',
  'cleaner.correction': 'secondary',
  'cleaner.update': 'warning',
  'cleaner.delete': 'destructive',
};

type AuditPageResult = {
  entries: AuditLog[];
  total: number;
};

export function AuditTable() {
  const [page, setPage] = useState(1);
  const [selectedLog, setSelectedLog] = useState<AuditLog | null>(null);

  const { data, isLoading } = useQuery<AuditPageResult>({
    queryKey: ['audit', page],
    queryFn: () => api.audit.getAuditPage(page, PAGE_SIZE) as Promise<AuditPageResult>,
  });

  const entries = data?.entries ?? [];
  const total = data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <>
      <div className="rounded-lg border border-slate-700 overflow-hidden">
        {isLoading ? (
          <div className="py-12 text-center text-sm text-slate-500">
            Загрузка...
          </div>
        ) : (
          <table className="w-full text-sm" aria-label="Журнал изменений">
            <thead>
              <tr className="border-b border-slate-700 bg-slate-800">
                <th className="px-4 py-3 text-left font-medium text-slate-400">Дата</th>
                <th className="px-4 py-3 text-left font-medium text-slate-400">Действие</th>
                <th className="px-4 py-3 text-left font-medium text-slate-400">Сущность</th>
                <th className="px-4 py-3 text-left font-medium text-slate-400">Описание</th>
              </tr>
            </thead>
            <tbody>
              {entries.map((log) => (
                <tr
                  key={log.id}
                  className="border-b border-slate-700/50 last:border-0 hover:bg-slate-700/20 transition-colors cursor-pointer"
                  onClick={() => setSelectedLog(log)}
                >
                  <td className="px-4 py-3 tabular-nums whitespace-nowrap text-slate-300">
                    {log.createdAt}
                  </td>
                  <td className="px-4 py-3">
                    <Badge variant={ACTION_BADGE_VARIANT[log.action] ?? 'secondary'}>
                      {ACTION_LABELS[log.action] ?? log.action}
                    </Badge>
                  </td>
                  <td className="px-4 py-3 text-slate-400">
                    {log.entityType}
                    {log.entityId !== null && (
                      <span className="ml-1 text-slate-500">#{log.entityId}</span>
                    )}
                  </td>
                  <td className="px-4 py-3 max-w-md truncate text-slate-300">
                    {log.summary}
                  </td>
                </tr>
              ))}
              {entries.length === 0 && !isLoading && (
                <tr>
                  <td colSpan={4} className="px-4 py-10 text-center text-slate-500">
                    Записей пока нет.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        )}
      </div>

      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-3 mt-4">
          <Button
            variant="outline"
            size="sm"
            disabled={page <= 1}
            onClick={() => setPage((p) => p - 1)}
          >
            Назад
          </Button>
          <span className="text-sm text-slate-400 tabular-nums">
            {page} / {totalPages}
          </span>
          <Button
            variant="outline"
            size="sm"
            disabled={page >= totalPages}
            onClick={() => setPage((p) => p + 1)}
          >
            Вперёд
          </Button>
        </div>
      )}

      {selectedLog !== null && (
        <AuditDetailModal log={selectedLog} onClose={() => setSelectedLog(null)} />
      )}
    </>
  );
}
