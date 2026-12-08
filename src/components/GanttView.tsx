import React, { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import {
  formatShortDate,
  STATUS_STYLES,
  TaskGroup,
  TaskItem,
} from '../types/cattask';

interface GanttViewProps {
  groups: TaskGroup[];
  tasks: TaskItem[];
  onOpenTaskDrawer: (task: TaskItem) => void;
}

function parseIso(iso: string): Date | null {
  if (!iso) return null;
  const parts = iso.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return null;
  return new Date(parts[0], parts[1] - 1, parts[2]);
}

function addDays(date: Date, days: number): Date {
  const copy = new Date(date);
  copy.setDate(copy.getDate() + days);
  return copy;
}

export function GanttView({
  groups,
  tasks,
  onOpenTaskDrawer,
}: GanttViewProps) {
  const [spanDays, setSpanDays] = useState<14 | 28 | 42>(28);
  const [windowStart, setWindowStart] = useState<Date>(() => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    return addDays(d, -4);
  });

  const days = useMemo(() => {
    return Array.from({ length: spanDays }, (_, i) => addDays(windowStart, i));
  }, [windowStart, spanDays]);

  const groupMap = useMemo(() => {
    const map: Record<string, TaskGroup> = {};
    groups.forEach((g) => {
      map[g.id] = g;
    });
    return map;
  }, [groups]);

  const todayIso = new Date().toISOString().slice(0, 10);

  return (
    <div className="bg-white dark:bg-[#131318] border border-slate-200 dark:border-zinc-800 rounded-xl overflow-hidden">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-b border-slate-200 dark:border-zinc-800 bg-slate-50/70 dark:bg-zinc-900/50">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setWindowStart((d) => addDays(d, -7))}
            aria-label="Previous week"
            className="p-1.5 rounded-lg border border-slate-200 dark:border-zinc-700 hover:bg-slate-100 dark:hover:bg-zinc-800 cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => {
              const d = new Date();
              d.setHours(0, 0, 0, 0);
              setWindowStart(addDays(d, -4));
            }}
            className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-zinc-700 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-zinc-800 cursor-pointer"
          >
            Today
          </button>
          <button
            type="button"
            onClick={() => setWindowStart((d) => addDays(d, 7))}
            aria-label="Next week"
            className="p-1.5 rounded-lg border border-slate-200 dark:border-zinc-700 hover:bg-slate-100 dark:hover:bg-zinc-800 cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
          <span className="ml-2 text-xs font-mono-tabular text-slate-600 dark:text-zinc-400">
            {windowStart.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
            {' — '}
            {addDays(windowStart, spanDays - 1).toLocaleDateString('en-US', {
              month: 'short',
              day: 'numeric',
            })}
          </span>
        </div>

        <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800">
          {([14, 28, 42] as const).map((len) => (
            <button
              key={len}
              type="button"
              onClick={() => setSpanDays(len)}
              className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                spanDays === len
                  ? 'bg-rose-600 text-white'
                  : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-100'
              }`}
            >
              {len / 7} Weeks
            </button>
          ))}
        </div>
      </div>

      {tasks.length === 0 ? (
        <div className="p-10 text-center text-sm text-slate-500 dark:text-zinc-400">
          No tasks match your current filters. Add tasks in the Main Table to visualize them on the Gantt timeline.
        </div>
      ) : (
        <div className="overflow-x-auto">
          <div className="min-w-[960px]">
            {/* Timeline Header */}
            <div className="flex border-b border-slate-200 dark:border-zinc-800 bg-slate-50/50 dark:bg-zinc-950/40">
              <div className="w-64 shrink-0 px-4 py-2.5 text-xs font-semibold text-slate-600 dark:text-zinc-400 border-r border-slate-200 dark:border-zinc-800 sticky left-0 z-10 bg-slate-50 dark:bg-[#131318]">
                Task · Build Stage
              </div>
              <div
                className="flex-1 grid"
                style={{ gridTemplateColumns: `repeat(${spanDays}, minmax(26px, 1fr))` }}
              >
                {days.map((day) => {
                  const iso = day.toISOString().slice(0, 10);
                  const isToday = iso === todayIso;
                  const isWeekend = day.getDay() === 0 || day.getDay() === 6;
                  return (
                    <div
                      key={iso}
                      className={`py-2 text-center border-r border-slate-200/70 dark:border-zinc-800/70 text-[10px] font-mono-tabular ${
                        isToday
                          ? 'bg-rose-600/15 text-rose-600 dark:text-rose-400 font-bold'
                          : isWeekend
                            ? 'bg-slate-100/60 dark:bg-zinc-900/40 text-slate-400 dark:text-zinc-500'
                            : 'text-slate-500 dark:text-zinc-400'
                      }`}
                    >
                      <div>{day.toLocaleDateString('en-US', { weekday: 'narrow' })}</div>
                      <div>{day.getDate()}</div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Rows */}
            <div className="divide-y divide-slate-200 dark:divide-zinc-800">
              {tasks.map((task) => {
                const grp = groupMap[task.groupId];
                const start = parseIso(task.startDate) || parseIso(task.dueDate);
                const end = parseIso(task.dueDate) || parseIso(task.startDate);
                const statusStyle = STATUS_STYLES[task.status];

                let startIdx = -1;
                let endIdx = -1;

                if (start && end) {
                  const realStart = start <= end ? start : end;
                  const realEnd = end >= start ? end : start;
                  const diffStart = Math.round(
                    (realStart.getTime() - windowStart.getTime()) / 86400000
                  );
                  const diffEnd = Math.round(
                    (realEnd.getTime() - windowStart.getTime()) / 86400000
                  );

                  if (diffEnd >= 0 && diffStart < spanDays) {
                    startIdx = Math.max(0, diffStart);
                    endIdx = Math.min(spanDays - 1, diffEnd);
                  }
                }

                return (
                  <div
                    key={task.id}
                    className="flex items-center hover:bg-slate-50/70 dark:hover:bg-zinc-900/40 transition-colors"
                  >
                    <button
                      type="button"
                      onClick={() => onOpenTaskDrawer(task)}
                      className="w-64 shrink-0 px-4 py-2.5 text-left border-r border-slate-200 dark:border-zinc-800 sticky left-0 z-10 bg-white dark:bg-[#131318] cursor-pointer group"
                    >
                      <div className="text-xs font-semibold text-slate-900 dark:text-zinc-100 group-hover:text-rose-600 dark:group-hover:text-rose-400 truncate">
                        {task.title}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-zinc-400 truncate mt-0.5">
                        <span style={{ color: grp?.color }}>{grp?.title || 'Stage'}</span>
                        <span className="mx-1">·</span>
                        <span className="font-mono-tabular">
                          {task.dueDate ? formatShortDate(task.dueDate) : 'No due date'}
                        </span>
                      </div>
                    </button>

                    <div
                      className="flex-1 grid relative h-12 items-center"
                      style={{ gridTemplateColumns: `repeat(${spanDays}, minmax(26px, 1fr))` }}
                    >
                      {days.map((day) => {
                        const iso = day.toISOString().slice(0, 10);
                        const isToday = iso === todayIso;
                        return (
                          <div
                            key={iso}
                            className={`h-full border-r border-slate-100 dark:border-zinc-800/60 ${
                              isToday ? 'bg-rose-600/5' : ''
                            }`}
                          />
                        );
                      })}

                      {startIdx >= 0 && endIdx >= startIdx ? (
                        <button
                          type="button"
                          onClick={() => onOpenTaskDrawer(task)}
                          style={{
                            gridColumnStart: startIdx + 1,
                            gridColumnEnd: endIdx + 2,
                            gridRowStart: 1,
                          }}
                          title={`${task.title} (${task.status}) · ${task.startDate || task.dueDate} to ${task.dueDate || task.startDate}`}
                          className={`mx-0.5 h-7 rounded-md px-2 text-[11px] font-semibold flex items-center justify-between gap-1 truncate cursor-pointer shadow-xs transition-transform hover:scale-[1.01] ${statusStyle.bg} ${statusStyle.text}`}
                        >
                          <span className="truncate">{task.title}</span>
                        </button>
                      ) : (
                        <div
                          style={{ gridColumn: '1 / -1', gridRowStart: 1 }}
                          className="px-3 text-[11px] text-slate-400 dark:text-zinc-600 italic pointer-events-none"
                        >
                          {start && end ? 'Outside visible range' : 'Set dates in Main Table or Task Drawer'}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
