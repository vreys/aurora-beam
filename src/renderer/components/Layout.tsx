import { Outlet } from 'react-router-dom';
import { Sidebar } from './Sidebar';
import { TooltipProvider } from './ui/tooltip';

export function Layout() {
  return (
    <TooltipProvider>
      <div className="flex h-screen">
        <Sidebar />
        <main className="flex-1 overflow-auto bg-slate-800 p-6">
          <Outlet />
        </main>
      </div>
    </TooltipProvider>
  );
}
