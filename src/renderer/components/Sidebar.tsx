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
    <aside className="flex h-screen w-14 flex-col items-center border-r border-gray-800 bg-gray-900 py-3">
      {navItems.map(({ icon: Icon, label, path }) => {
        const isActive = location.pathname === path;
        return (
          <Tooltip key={path} delayDuration={300}>
            <TooltipTrigger asChild>
              <Link
                to={path}
                className={cn(
                  'mb-1 flex h-10 w-10 items-center justify-center rounded-lg transition-colors',
                  isActive
                    ? 'bg-blue-600 text-white'
                    : 'text-gray-500 hover:text-gray-300'
                )}
                aria-label={label}
              >
                <Icon className="h-5 w-5" />
              </Link>
            </TooltipTrigger>
            <TooltipContent side="right">
              <p>{label}</p>
            </TooltipContent>
          </Tooltip>
        );
      })}
    </aside>
  );
}
