import { AuditTable } from '@renderer/components/AuditTable';

export function AuditPage() {
  return (
    <div>
      <h1 className="text-xl font-semibold text-slate-100 mb-5">Аудит</h1>
      <AuditTable />
    </div>
  );
}
