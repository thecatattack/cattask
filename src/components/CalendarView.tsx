import React, { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { STATUS_STYLES, TaskItem } from '../types/cattask';

interface CalendarViewProps {
  tasks: TaskItem[];
  onOpenTaskDrawer: (task: TaskItem) => void;
}

export function CalendarView({ tasks, onOpenTaskDrawer }: CalendarViewProps) {
  const [cursor, setCursor] = useState<Date>(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });

  const year = cursor.getFullYear();
  const month = cursor.getMonth();

  const calendarCells = useMemo(() => {
    const firstDay = new Date(year, month, 1);
    const startWeekday = firstDay.getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();

    const cells: { date: Date; inMonth: boolean; iso: string }[] = [];
    for (let i = startWeekday - 1; i >= 0; i--) {
      const d = new Date(year, month, -i);
      cells.push({
        date: d,
        inMonth: false,
        iso: d.toISOString().slice(0, 10),
      });
    }
    for (let day = 1; day <= daysInMonth; day++) {
      const d = new Date(year, month, day);
      cells.push({
        date: d,
        inMonth: true,
        iso: d.toISOString().slice(0, 10),
      });
    }
    while (cells.length % 7 !== 0) {
      const nextOffset = cells.length - (startWeekday + daysInMonth) + 1;
      const d = new Date(year, month + 1, nextOffset);
      cells.push({
        date: d,
        inMonth: false,
        iso: d.toISOString().slice(0, 10),
      });
    }
    return cells;
  }, [year, month]);

  const tasksByDate = useMemo(() => {
    const map: Record<string, TaskItem[]> = {};
    tasks.forEach((t) => {
      if (t.dueDate) {
        if (!map[t.dueDate]) map[t.dueDate] = [];
        map[t.dueDate].push(t);
      }
    });
    return map;
  }, [tasks]);

  const unscheduledTasks = useMemo(
    () => tasks.filter((t) => !t.dueDate),
    [tasks]
  );

  const todayIso = new Date().toISOString().slice(0, 10);

  return (
    <div className="space-y-4">
      <div className="bg-white dark:bg-[#131318] border border-slate-200 dark:border-zinc-800 rounded-xl overflow-hidden">
        <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200 dark:border-zinc-800 bg-slate-50/70 dark:bg-zinc-900/50">
          <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
            {cursor.toLocaleDateString('en-US', {
              month: 'long',
              year: 'numeric',
            })}
          </h2>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setCursor(new Date(year, month - 1, 1))}
              aria-label="Previous month"
              className="p-1.5 rounded-lg border border-slate-200 dark:border-zinc-700 hover:bg-slate-100 dark:hover:bg-zinc-800 cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => {
                const now = new Date();
                setCursor(new Date(now.getFullYear(), now.getMonth(), 1));
              }}
              className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-zinc-700 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-zinc-800 cursor-pointer"
            >
              Today
            </button>
            <button
              type="button"
              onClick={() => setCursor(new Date(year, month + 1, 1))}
              aria-label="Next month"
              className="p-1.5 rounded-lg border border-slate-200 dark:border-zinc-700 hover:bg-slate-100 dark:hover:bg-zinc-800 cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <div className="min-w-[780px]">
            <div className="grid grid-cols-7 border-b border-slate-200 dark:border-zinc-800 text-xs font-semibold text-slate-500 dark:text-zinc-400">
              {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
                <div
                  key={d}
                  className="py-2 px-3 border-r last:border-r-0 border-slate-200 dark:border-zinc-800"
                >
                  {d}
                </div>
              ))}
            </div>

            <div className="grid grid-cols-7">
              {calendarCells.map((cell) => {
                const dayTasks = tasksByDate[cell.iso] || [];
                const isToday = cell.iso === todayIso;

                return (
                  <div
                    key={cell.iso}
                    className={`min-h-[115px] p-2 border-r border-b border-slate-200 dark:border-zinc-800/90 space-y-1.5 ${
                      !cell.inMonth
                        ? 'bg-slate-50/70 dark:bg-zinc-950/60 opacity-60'
                        : ''
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span
                        className={`text-xs font-mono-tabular ${
                          isToday
                            ? 'px-1.5 py-0.5 rounded bg-rose-600 text-white font-bold'
                            : 'text-slate-600 dark:text-zinc-400'
                        }`}
                      >
                        {cell.date.getDate()}
                      </span>
                    </div>
                    <div className="space-y-1">
                      {dayTasks.map((task) => {
                        const style = STATUS_STYLES[task.status];
                        return (
                          <button
                            key={task.id}
                            type="button"
                            onClick={() => onOpenTaskDrawer(task)}
                            className={`w-full text-left px-2 py-1 rounded text-[11px] font-medium truncate cursor-pointer transition-opacity hover:opacity-90 ${style.bg} ${style.text}`}
                            title={`${task.title} (${task.status})`}
                          >
                            {task.title}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {unscheduledTasks.length > 0 && (
        <div className="bg-white dark:bg-[#131318] border border-slate-200 dark:border-zinc-800 rounded-xl p-4 space-y-2">
          <h3 className="text-xs font-semibold text-slate-600 dark:text-zinc-400">
            Tasks Without a Due Date ({unscheduledTasks.length})
          </h3>
          <div className="flex flex-wrap gap-2">
            {unscheduledTasks.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => onOpenTaskDrawer(t)}
                className="px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 text-xs font-medium text-slate-800 dark:text-zinc-200 hover:border-rose-500 cursor-pointer"
              >
                {t.title}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
