import { toast } from 'sonner';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@renderer/lib/api';
import { Upload, Download, HardDrive, FolderOpen, FolderX, CheckCircle, AlertTriangle } from 'lucide-react';
import { Button } from '@renderer/components/ui/button';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@renderer/components/ui/tabs';
import { ApartmentsTab } from './ApartmentsPage';
import { TariffsTab } from './TariffsPage';

function DataTab() {
  const queryClient = useQueryClient();

  const { data: syncStatus, refetch: refetchStatus } = useQuery({
    queryKey: ['sync', 'status'],
    queryFn: () => api.sync.getStatus() as Promise<{
      connected: boolean;
      lastSynced: string | null;
      folderPath: string | null;
    }>,
    refetchInterval: 10000,
  });

  const handleSetFolder = async () => {
    try {
      const result = await api.sync.setFolder();
      if (result) {
        toast.success('Папка синхронизации настроена');
        refetchStatus();
      }
    } catch {
      toast.error('Ошибка при выборе папки');
    }
  };

  const handleDisableSync = async () => {
    try {
      await api.sync.disable();
      toast.success('Синхронизация отключена');
      refetchStatus();
    } catch {
      toast.error('Ошибка');
    }
  };

  const handleImport = async () => {
    try {
      const result = await api.dialogs.showOpenDialog();
      if (result.canceled || !result.filePaths?.[0]) return;

      const importResult = await api.data.importDatabase(result.filePaths[0]);
      if (importResult?.error) {
        toast.error(importResult.error.message);
        return;
      }
      await queryClient.invalidateQueries();
      toast.success('База данных импортирована');
    } catch {
      toast.error('Ошибка при импорте базы данных');
    }
  };

  const handleExport = async () => {
    try {
      const result = await api.data.exportDb();
      if (result) {
        toast.success('База данных экспортирована');
      }
    } catch {
      toast.error('Ошибка при экспорте');
    }
  };

  const formatDate = (iso: string | null) => {
    if (!iso) return null;
    return new Date(iso).toLocaleString('ru-RU');
  };

  return (
    <div className="space-y-6 max-w-lg">
      {/* Sync folder section */}
      <div className="rounded-lg border border-slate-700 bg-slate-800/50 p-5 space-y-3">
        <div className="flex items-center gap-2 mb-1">
          <FolderOpen className="w-5 h-5 text-slate-400" />
          <h3 className="text-sm font-semibold text-slate-100">Синхронизация</h3>
        </div>

        {syncStatus?.folderPath ? (
          <div className="space-y-3">
            <div className="flex items-start gap-2">
              {syncStatus.connected ? (
                <CheckCircle className="w-4 h-4 text-emerald-400 mt-0.5 shrink-0" />
              ) : (
                <AlertTriangle className="w-4 h-4 text-amber-400 mt-0.5 shrink-0" />
              )}
              <div>
                <p className="text-sm text-slate-200">
                  {syncStatus.connected ? 'Синхронизировано' : 'Папка недоступна'}
                </p>
                <p className="text-xs text-slate-500 break-all mt-0.5">{syncStatus.folderPath}</p>
                {syncStatus.lastSynced && (
                  <p className="text-xs text-slate-500 mt-0.5">
                    Последняя синхронизация: {formatDate(syncStatus.lastSynced)}
                  </p>
                )}
              </div>
            </div>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" onClick={handleSetFolder} className="gap-1.5">
                <FolderOpen className="w-3.5 h-3.5" />
                Изменить
              </Button>
              <Button variant="outline" size="sm" onClick={handleDisableSync} className="gap-1.5 text-red-400 hover:text-red-300">
                <FolderX className="w-3.5 h-3.5" />
                Отключить
              </Button>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            <p className="text-sm text-slate-400">
              Не настроено. Выберите папку iCloud Drive или Google Drive для автоматического резервного копирования.
            </p>
            <Button variant="outline" onClick={handleSetFolder} className="gap-2">
              <FolderOpen className="w-4 h-4" />
              Выбрать папку
            </Button>
          </div>
        )}
      </div>

      {/* Manual import */}
      <div className="rounded-lg border border-slate-700 bg-slate-800/50 p-5 space-y-3">
        <div className="flex items-center gap-2 mb-1">
          <HardDrive className="w-5 h-5 text-slate-400" />
          <h3 className="text-sm font-semibold text-slate-100">Импорт базы данных</h3>
        </div>
        <p className="text-sm text-slate-400">
          Импортируйте базу данных из предыдущей версии приложения.
          Резервная копия создаётся автоматически.
        </p>
        <Button variant="outline" onClick={handleImport} className="gap-2">
          <Upload className="w-4 h-4" />
          Выбрать файл .db
        </Button>
      </div>

      {/* Manual export */}
      <div className="rounded-lg border border-slate-700 bg-slate-800/50 p-5 space-y-3">
        <div className="flex items-center gap-2 mb-1">
          <Download className="w-5 h-5 text-slate-400" />
          <h3 className="text-sm font-semibold text-slate-100">Экспорт базы данных</h3>
        </div>
        <p className="text-sm text-slate-400">
          Сохраните копию базы данных на диск.
        </p>
        <Button variant="outline" onClick={handleExport} className="gap-2">
          <Download className="w-4 h-4" />
          Сохранить копию .db
        </Button>
      </div>
    </div>
  );
}

export function SettingsPage() {
  return (
    <div className="space-y-4">
      <h1 className="text-xl font-semibold text-slate-100">Настройки</h1>
      <Tabs defaultValue="apartments">
        <TabsList>
          <TabsTrigger value="apartments">Квартиры</TabsTrigger>
          <TabsTrigger value="tariffs">Тарифы</TabsTrigger>
          <TabsTrigger value="data">Данные</TabsTrigger>
        </TabsList>
        <TabsContent value="apartments" className="mt-4">
          <ApartmentsTab />
        </TabsContent>
        <TabsContent value="tariffs" className="mt-4">
          <TariffsTab />
        </TabsContent>
        <TabsContent value="data" className="mt-4">
          <DataTab />
        </TabsContent>
      </Tabs>
    </div>
  );
}
