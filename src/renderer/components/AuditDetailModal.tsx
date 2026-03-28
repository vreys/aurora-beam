import type { AuditLog } from '@/shared/types';
import { Badge } from './ui/badge';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from './ui/dialog';
import { Button } from './ui/button';

const ACTION_LABELS: Record<string, string> = {
  'payment.create': 'Создание оплаты',
  'payment.update': 'Изменение оплаты',
  'payment.delete': 'Удаление оплаты',
  'tariff.create': 'Создание тарифа',
  'override.update': 'Изменение индивидуального тарифа',
  'apartment.activate': 'Активация квартиры',
  'apartment.deactivate': 'Деактивация квартиры',
  'initial_balance.update': 'Изменение начального баланса',
  'cleaner.job': 'Уборка',
  'cleaner.advance': 'Аванс уборщице',
  'cleaner.correction': 'Корректировка баланса',
  'cleaner.update': 'Изменение записи уборки',
  'cleaner.delete': 'Удаление записи уборки',
};

type Props = {
  log: AuditLog;
  onClose: () => void;
};

export function AuditDetailModal({ log, onClose }: Props) {
  let parsedDetails: Record<string, unknown> = {};
  try {
    parsedDetails = JSON.parse(log.details) as Record<string, unknown>;
  } catch {
    // ignore malformed JSON
  }

  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>
            {ACTION_LABELS[log.action] ?? log.action}
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-3 text-sm">
          <div className="flex gap-2">
            <span className="font-semibold text-slate-400 min-w-28">Дата:</span>
            <span className="tabular-nums text-slate-100">{log.createdAt}</span>
          </div>

          <div className="flex gap-2">
            <span className="font-semibold text-slate-400 min-w-28">Действие:</span>
            <Badge variant="outline">{log.action}</Badge>
          </div>

          <div className="flex gap-2">
            <span className="font-semibold text-slate-400 min-w-28">Сущность:</span>
            <span className="text-slate-200">{log.entityType}</span>
            {log.entityId !== null && (
              <span className="text-slate-400">#{log.entityId}</span>
            )}
          </div>

          <div className="flex gap-2">
            <span className="font-semibold text-slate-400 min-w-28">Описание:</span>
            <span className="text-slate-200">{log.summary}</span>
          </div>

          <div className="border-t border-slate-700 my-2 pt-3">
            <span className="font-semibold text-slate-400">Детали:</span>
            <pre className="mt-2 p-3 bg-slate-900 border border-slate-700 rounded-lg text-xs text-slate-300 overflow-x-auto max-h-80 whitespace-pre-wrap break-words">
              {JSON.stringify(parsedDetails, null, 2)}
            </pre>
          </div>
        </div>

        <div className="flex justify-end pt-2">
          <Button variant="secondary" onClick={onClose}>
            Закрыть
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
