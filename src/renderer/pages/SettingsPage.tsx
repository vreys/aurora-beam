import { toast } from 'sonner';
import { useQueryClient } from '@tanstack/react-query';
import { api } from '@renderer/lib/api';
import { Upload, Download, HardDrive } from 'lucide-react';
import { Button } from '@renderer/components/ui/button';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@renderer/components/ui/tabs';
import { ApartmentsTab } from './ApartmentsPage';
import { TariffsTab } from './TariffsPage';

function DataTab() {
  const queryClient = useQueryClient();

  const handleImport = async () => {
    try {
      const result = await api.dialogs.showOpenDialog();
      if (result.canceled || !result.filePaths?.[0]) return;

      const importResult = await api.data.importDatabase(result.filePaths[0]);
      if (importResult?.error) {
        toast.error(importResult.error.message);
        return;
      }
      // Refresh all data from the new DB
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

  return (
    <div className="space-y-6 max-w-lg">
      <div className="rounded-lg border border-slate-700 bg-slate-800/50 p-5 space-y-3">
        <div className="flex items-center gap-2 mb-1">
          <HardDrive className="w-5 h-5 text-slate-400" />
          <h3 className="text-sm font-semibold text-slate-100">Импорт базы данных</h3>
        </div>
        <p className="text-sm text-slate-400">
          Импортируйте базу данных из предыдущей версии приложения (home-app).
          Текущая база будет заменена, резервная копия создаётся автоматически.
        </p>
        <Button variant="outline" onClick={handleImport} className="gap-2">
          <Upload className="w-4 h-4" />
          Выбрать файл .db
        </Button>
      </div>

      <div className="rounded-lg border border-slate-700 bg-slate-800/50 p-5 space-y-3">
        <div className="flex items-center gap-2 mb-1">
          <Download className="w-5 h-5 text-slate-400" />
          <h3 className="text-sm font-semibold text-slate-100">Экспорт базы данных</h3>
        </div>
        <p className="text-sm text-slate-400">
          Сохраните копию базы данных на диск. Используйте для резервного копирования или переноса на другой компьютер.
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
