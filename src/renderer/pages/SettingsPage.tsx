import { Tabs, TabsList, TabsTrigger, TabsContent } from '@renderer/components/ui/tabs';
import { ApartmentsTab } from './ApartmentsPage';
import { TariffsTab } from './TariffsPage';

export function SettingsPage() {
  return (
    <div className="space-y-4">
      <h1 className="text-xl font-semibold text-slate-100">Настройки</h1>
      <Tabs defaultValue="apartments">
        <TabsList>
          <TabsTrigger value="apartments">Квартиры</TabsTrigger>
          <TabsTrigger value="tariffs">Тарифы</TabsTrigger>
        </TabsList>
        <TabsContent value="apartments" className="mt-4">
          <ApartmentsTab />
        </TabsContent>
        <TabsContent value="tariffs" className="mt-4">
          <TariffsTab />
        </TabsContent>
      </Tabs>
    </div>
  );
}
