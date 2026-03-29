import { useState } from 'react';
import { api } from '@renderer/lib/api';
import { FolderOpen, Cloud, ArrowRight } from 'lucide-react';
import { Button } from '@renderer/components/ui/button';

export function SetupPage({ onComplete }: { onComplete: () => void }) {
  const [selectedPath, setSelectedPath] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handlePickFolder = async () => {
    setLoading(true);
    try {
      const result = await api.sync.setFolder();
      if (result) {
        setSelectedPath(result);
      }
    } catch {
      // user cancelled
    } finally {
      setLoading(false);
    }
  };

  const handleContinue = async () => {
    await api.sync.setupComplete();
    onComplete();
  };

  const handleSkip = async () => {
    await api.sync.setupComplete();
    onComplete();
  };

  return (
    <div className="flex h-screen items-center justify-center bg-slate-900">
      <div className="max-w-md w-full px-8 space-y-8 text-center">
        <div>
          <Cloud className="w-16 h-16 text-blue-500 mx-auto mb-4" />
          <h1 className="text-2xl font-bold text-slate-100">Aurora Beam</h1>
          <p className="text-slate-400 mt-2">Учёт фонда уборки подъезда</p>
        </div>

        <div className="space-y-3">
          <p className="text-sm text-slate-300">
            Выберите папку для автоматического резервного копирования.
            Используйте папку iCloud Drive или Google Drive для синхронизации между устройствами.
          </p>

          <Button
            onClick={handlePickFolder}
            disabled={loading}
            className="w-full gap-2"
            variant={selectedPath ? 'outline' : 'default'}
          >
            <FolderOpen className="w-4 h-4" />
            {selectedPath ? 'Изменить папку' : 'Выбрать папку'}
          </Button>

          {selectedPath && (
            <div className="rounded-lg border border-slate-700 bg-slate-800 p-3 text-left">
              <p className="text-xs text-slate-500 mb-1">Папка синхронизации:</p>
              <p className="text-sm text-slate-200 break-all">{selectedPath}</p>
            </div>
          )}
        </div>

        <div className="space-y-2">
          {selectedPath && (
            <Button onClick={handleContinue} className="w-full gap-2">
              Продолжить
              <ArrowRight className="w-4 h-4" />
            </Button>
          )}
          <button
            type="button"
            onClick={handleSkip}
            className="text-sm text-slate-500 hover:text-slate-300 transition-colors"
          >
            Пропустить (использовать только локально)
          </button>
        </div>
      </div>
    </div>
  );
}
