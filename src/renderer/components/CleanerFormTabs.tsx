import { Tabs, TabsList, TabsTrigger, TabsContent } from './ui/tabs';
import { CleaningJobForm } from './CleaningJobForm';
import { AdvancePaymentForm } from './AdvancePaymentForm';

export function CleanerFormTabs() {
  return (
    <div className="rounded-lg border border-slate-700 bg-slate-800/50 p-5">
      <Tabs defaultValue="job">
        <TabsList className="mb-4">
          <TabsTrigger value="job">Уборка</TabsTrigger>
          <TabsTrigger value="advance">Аванс</TabsTrigger>
        </TabsList>
        <TabsContent value="job">
          <CleaningJobForm />
        </TabsContent>
        <TabsContent value="advance">
          <AdvancePaymentForm />
        </TabsContent>
      </Tabs>
    </div>
  );
}
