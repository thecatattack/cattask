import React, { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import { MessageSquare } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { updateTaskWithLog } from '../lib/workspaceActions';
import {
  formatShortDate,
  PRIORITY_STYLES,
  STATUS_STYLES,
  TASK_STATUSES,
  TaskGroup,
  TaskItem,
  TaskStatus,
} from '../types/cattask';

interface KanbanViewProps {
  workspaceId: string;
  workspaceName: string;
  groups: TaskGroup[];
  tasks: TaskItem[];
  onOpenTaskDrawer: (task: TaskItem) => void;
}

export function KanbanView({
  workspaceId,
  workspaceName,
  groups,
  tasks,
  onOpenTaskDrawer,
}: KanbanViewProps) {
  const { userAccount } = useApp();
  const [draggedTaskId, setDraggedTaskId] = useState<string | null>(null);
  const [dragOverStatus, setDragOverStatus] = useState<TaskStatus | null>(null);

  const groupMap = useMemo(() => {
    const map: Record<string, TaskGroup> = {};
    groups.forEach((g) => {
      map[g.id] = g;
    });
    return map;
  }, [groups]);

  const moveTaskToStatus = async (task: TaskItem, nextStatus: TaskStatus) => {
    if (!userAccount || task.status === nextStatus) return;
    await updateTaskWithLog({
      workspaceId,
      workspaceName,
      task,
      patch: { status: nextStatus },
      user: userAccount,
      actionLabel: 'Status Changed',
      details: `Moved "${task.title}" from ${task.status} to ${nextStatus}`,
    });
  };

  return (
    <div className="overflow-x-auto pb-4">
      <div className="grid grid-cols-5 gap-4 min-w-[1150px]">
        {TASK_STATUSES.map((status) => {
          const colTasks = tasks.filter((t) => t.status === status);
          const statusStyle = STATUS_STYLES[status];
          const isDropTarget = dragOverStatus === status;

          return (
            <div
              key={status}
              onDragOver={(e) => {
                e.preventDefault();
                setDragOverStatus(status);
              }}
              onDragLeave={() => setDragOverStatus(null)}
              onDrop={async (e) => {
                e.preventDefault();
                setDragOverStatus(null);
                if (!draggedTaskId) return;
                const found = tasks.find((t) => t.id === draggedTaskId);
                setDraggedTaskId(null);
                if (found) {
                  await moveTaskToStatus(found, status);
                }
              }}
              className={`rounded-xl border transition-colors flex flex-col min-h-[460px] ${
                isDropTarget
                  ? 'border-rose-500 bg-rose-50/40 dark:bg-rose-950/20'
                  : 'border-slate-200 dark:border-zinc-800 bg-slate-100/60 dark:bg-[#111115]'
              }`}
            >
              {/* Column Header */}
              <div className={`px-3.5 py-2.5 rounded-t-xl flex items-center justify-between ${statusStyle.bg} ${statusStyle.text}`}>
                <span className="text-xs font-bold tracking-wide">{status}</span>
                <span className="text-xs font-mono-tabular opacity-90">
                  {colTasks.length}
                </span>
              </div>

              {/* Cards */}
              <div className="p-2.5 space-y-2.5 flex-1">
                {colTasks.length === 0 ? (
                  <div className="h-24 flex items-center justify-center text-xs text-slate-400 dark:text-zinc-600 text-center px-2">
                    Drop tasks here
                  </div>
                ) : (
                  colTasks.map((task) => {
                    const grp = groupMap[task.groupId];
                    const prioStyle = PRIORITY_STYLES[task.priority];
                    return (
                      <motion.div
                        key={task.id}
                        layout
                        draggable
                        onDragStart={() => setDraggedTaskId(task.id)}
                        onDragEnd={() => {
                          setDraggedTaskId(null);
                          setDragOverStatus(null);
                        }}
                        className="bg-white dark:bg-[#18181F] border border-slate-200 dark:border-zinc-800 rounded-lg p-3 space-y-2.5 cursor-grab active:cursor-grabbing hover:border-rose-500/60 transition-colors"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => onOpenTaskDrawer(task)}
                            className="text-left text-sm font-semibold text-slate-900 dark:text-zinc-100 hover:text-rose-600 dark:hover:text-rose-400 leading-snug cursor-pointer"
                          >
                            {task.title}
                          </button>
                        </div>

                        <div className="text-xs text-slate-500 dark:text-zinc-400">
                          <span style={{ color: grp?.color }}>{grp?.title || 'Stage'}</span>
                          <span className="mx-1.5">·</span>
                          <span className="font-mono-tabular">
                            {task.dueDate ? formatShortDate(task.dueDate) : 'No due date'}
                          </span>
                        </div>

                        {task.assignedEmails.length > 0 && (
                          <div className="text-[11px] text-slate-600 dark:text-zinc-400 truncate">
                            {task.assignedEmails.join(', ')}
                          </div>
                        )}

                        <div className="pt-2 border-t border-slate-100 dark:border-zinc-800/80 flex items-center justify-between gap-2">
                          <span className={`px-2 py-0.5 rounded text-[11px] font-semibold ${prioStyle.bg} ${prioStyle.text}`}>
                            {task.priority}
                          </span>
                          <div className="flex items-center gap-1.5">
                            <select
                              value={task.status}
                              onChange={(e) =>
                                moveTaskToStatus(task, e.target.value as TaskStatus)
                              }
                              aria-label={`Move ${task.title}`}
                              className="text-[11px] bg-slate-100 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 rounded px-1.5 py-0.5 text-slate-700 dark:text-zinc-300 cursor-pointer"
                            >
                              {TASK_STATUSES.map((st) => (
                                <option key={st} value={st}>
                                  {st}
                                </option>
                              ))}
                            </select>
                            <button
                              type="button"
                              onClick={() => onOpenTaskDrawer(task)}
                              aria-label={`Open chat for ${task.title}`}
                              className="p-1 rounded hover:bg-slate-100 dark:hover:bg-zinc-800 text-slate-500 dark:text-zinc-400 hover:text-rose-600 cursor-pointer"
                            >
                              <MessageSquare className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      </motion.div>
                    );
                  })
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
