import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  LayoutDashboard,
  Building2,
  Receipt,
  Wallet,
  CalendarCheck,
  FileText,
} from 'lucide-react';
import { Tooltip, TooltipContent, TooltipTrigger } from './ui/tooltip';
import { cn } from '@renderer/lib/utils';

interface NavItem {
  icon: React.ElementType;
  label: string;
  path: string;
}

const navItems: NavItem[] = [
  { icon: LayoutDashboard, label: 'Главная', path: '/' },
  { icon: Building2, label: 'Квартиры', path: '/apartments' },
  { icon: Receipt, label: 'Тарифы', path: '/tariffs' },
  { icon: Wallet, label: 'Платежи', path: '/payments' },
  { icon: CalendarCheck, label: 'Журнал', path: '/cleaning' },
  { icon: FileText, label: 'Аудит', path: '/audit' },
];

export function Sidebar() {
  const location = useLocation();

  return (
    <aside className="sidebar flex h-screen w-48 flex-col border-r border-gray-800 bg-gray-900 px-3 py-3">
      {navItems.map(({ icon: Icon, label, path }) => {
        const isActive = location.pathname === path;
        return (
          <Link
            key={path}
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
      })}
    </aside>
  );
}
