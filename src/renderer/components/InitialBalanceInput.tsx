import { useState, useRef, useCallback } from 'react';
import { cn } from '@renderer/lib/utils';

interface InitialBalanceInputProps {
  apartmentId: number;
  currentBalance: number;
  onSave: (amount: number) => void;
}

export function InitialBalanceInput({
  apartmentId: _apartmentId,
  currentBalance,
  onSave,
}: InitialBalanceInputProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [value, setValue] = useState(String(currentBalance));
  const inputRef = useRef<HTMLInputElement>(null);

  const handleClick = () => {
    setValue(String(currentBalance));
    setIsEditing(true);
    // Focus in next tick after render
    setTimeout(() => inputRef.current?.select(), 0);
  };

  const commit = useCallback(() => {
    const parsed = parseFloat(value);
    if (!isNaN(parsed) && parsed !== currentBalance) {
      onSave(parsed);
    }
    setIsEditing(false);
  }, [value, currentBalance, onSave]);

  const handleBlur = () => {
    commit();
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      commit();
    } else if (e.key === 'Escape') {
      setValue(String(currentBalance));
      setIsEditing(false);
    }
  };

  if (isEditing) {
    return (
      <input
        ref={inputRef}
        type="number"
        min="0"
        step="1"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onBlur={handleBlur}
        onKeyDown={handleKeyDown}
        autoFocus
        className={cn(
          'w-24 rounded border border-blue-500 bg-slate-700 px-2 py-0.5',
          'text-right text-sm text-slate-100 tabular-nums',
          'focus:outline-none focus:ring-1 focus:ring-blue-500',
        )}
        aria-label="Начальный баланс"
      />
    );
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      className={cn(
        'min-w-[4rem] rounded px-2 py-0.5 text-right text-sm tabular-nums',
        'text-slate-300 transition-colors',
        'hover:bg-slate-700 hover:text-slate-100',
        'focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-slate-400',
        currentBalance === 0 && 'text-slate-500',
      )}
      aria-label={`Начальный баланс: ${currentBalance} сом. Нажмите для редактирования`}
      title="Нажмите для редактирования"
    >
      {currentBalance.toLocaleString('ru-RU')}
    </button>
  );
}
