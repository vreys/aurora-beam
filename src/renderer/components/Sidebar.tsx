import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  LayoutDashboard,
  Wallet,
  CalendarCheck,
  Settings,
  FileText,
} from 'lucide-react';
import { cn } from '@renderer/lib/utils';

interface NavItem {
  icon: React.ElementType;
  label: string;
  path: string;
}

const mainNav: NavItem[] = [
  { icon: LayoutDashboard, label: 'Главная', path: '/' },
  { icon: Wallet, label: 'Платежи', path: '/payments' },
  { icon: CalendarCheck, label: 'Журнал', path: '/cleaning' },
];

const bottomNav: NavItem[] = [
  { icon: Settings, label: 'Настройки', path: '/settings' },
  { icon: FileText, label: 'Журнал событий', path: '/audit' },
];

function NavLink({ icon: Icon, label, path, isActive }: NavItem & { isActive: boolean }) {
  return (
    <Link
      to={path}
      className={cn(
        'mb-1 flex h-10 items-center gap-3 rounded-lg px-3 text-sm font-medium transition-colors',
        isActive
          ? 'bg-blue-600 text-white'
          : 'text-gray-400 hover:bg-gray-800 hover:text-gray-200'
      )}
    >
      <Icon className="h-5 w-5 shrink-0" />
      {label}
    </Link>
  );
}

export function Sidebar() {
  const location = useLocation();

  const isActive = (path: string) => {
    if (path === '/') return location.pathname === '/';
    return location.pathname.startsWith(path);
  };

  return (
    <aside className="sidebar flex h-screen w-48 flex-col border-r border-gray-800 bg-gray-900 px-3 py-3">
      <nav className="flex-1">
        {mainNav.map((item) => (
          <NavLink key={item.path} {...item} isActive={isActive(item.path)} />
        ))}
      </nav>
      <div className="border-t border-gray-800 pt-2">
        {bottomNav.map((item) => (
          <NavLink key={item.path} {...item} isActive={isActive(item.path)} />
        ))}
      </div>
    </aside>
  );
}
