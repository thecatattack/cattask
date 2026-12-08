import React, { useMemo } from 'react';
import { motion } from 'motion/react';
import { MessageSquare } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { updateTaskWithLog } from '../lib/workspaceActions';
import {
  formatShortDate,
  PRIORITY_STYLES,
  STATUS_STYLES,
  TASK_PRIORITIES,
  TASK_STATUSES,
  TaskGroup,
  TaskItem,
  TaskPriority,
  TaskStatus,
} from '../types/cattask';

interface TaskCardsViewProps {
  workspaceId: string;
  workspaceName: string;
  groups: TaskGroup[];
  tasks: TaskItem[];
  onOpenTaskDrawer: (task: TaskItem) => void;
}

export function TaskCardsView({
  workspaceId,
  workspaceName,
  groups,
  tasks,
  onOpenTaskDrawer,
}: TaskCardsViewProps) {
  const { userAccount } = useApp();

  const groupMap = useMemo(() => {
    const map: Record<string, TaskGroup> = {};
    groups.forEach((g) => {
      map[g.id] = g;
    });
    return map;
  }, [groups]);

  if (tasks.length === 0) {
    return (
      <div className="bg-white dark:bg-[#131318] border border-slate-200 dark:border-zinc-800 rounded-xl p-10 text-center text-sm text-slate-500 dark:text-zinc-400">
        No tasks match your filters. Create tasks in the Main Table to see them here.
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
      {tasks.map((task) => {
        const grp = groupMap[task.groupId];
        const statusStyle = STATUS_STYLES[task.status];
        const prioStyle = PRIORITY_STYLES[task.priority];

        return (
          <motion.div
            key={task.id}
            whileHover={{ y: -2 }}
            transition={{ duration: 0.14 }}
            className="bg-white dark:bg-[#131318] border border-slate-200 dark:border-zinc-800 rounded-xl p-5 flex flex-col justify-between gap-4"
          >
            <div className="space-y-2">
              <div className="text-xs text-slate-500 dark:text-zinc-400">
                <span className="font-semibold" style={{ color: grp?.color }}>
                  {grp?.title || 'Build Stage'}
                </span>
                <span className="mx-1.5">·</span>
                <span className="font-mono-tabular">
                  {task.dueDate ? `Due ${formatShortDate(task.dueDate)}` : 'No due date'}
                </span>
              </div>

              <button
                type="button"
                onClick={() => onOpenTaskDrawer(task)}
                className="text-left font-display text-base font-bold text-slate-900 dark:text-white hover:text-rose-600 dark:hover:text-rose-400 leading-snug cursor-pointer"
              >
                {task.title}
              </button>

              {task.notes && (
                <p className="text-xs text-slate-600 dark:text-zinc-400 line-clamp-2">
                  {task.notes}
                </p>
              )}

              <div className="text-xs text-slate-500 dark:text-zinc-400 space-y-0.5 pt-1">
                <div className="truncate">
                  Supervisor: {task.supervisorEmail || 'Unassigned'}
                </div>
                <div className="truncate">
                  Assigned:{' '}
                  {task.assignedEmails.length > 0
                    ? task.assignedEmails.join(', ')
                    : 'Unassigned'}
                </div>
              </div>
            </div>

            <div className="pt-3 border-t border-slate-100 dark:border-zinc-800/80 flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 flex-1">
                <select
                  value={task.status}
                  onChange={async (e) => {
                    if (!userAccount) return;
                    const next = e.target.value as TaskStatus;
                    await updateTaskWithLog({
                      workspaceId,
                      workspaceName,
                      task,
                      patch: { status: next },
                      user: userAccount,
                      actionLabel: 'Status Changed',
                      details: `Changed status from ${task.status} to ${next}`,
                    });
                  }}
                  className={`px-2.5 py-1 rounded-md text-xs font-semibold cursor-pointer ${statusStyle.bg} ${statusStyle.text}`}
                >
                  {TASK_STATUSES.map((st) => (
                    <option
                      key={st}
                      value={st}
                      className="bg-white dark:bg-zinc-900 text-slate-900 dark:text-zinc-100"
                    >
                      {st}
                    </option>
                  ))}
                </select>

                <select
                  value={task.priority}
                  onChange={async (e) => {
                    if (!userAccount) return;
                    const next = e.target.value as TaskPriority;
                    await updateTaskWithLog({
                      workspaceId,
                      workspaceName,
                      task,
                      patch: { priority: next },
                      user: userAccount,
                      actionLabel: 'Priority Changed',
                      details: `Changed priority from ${task.priority} to ${next}`,
                    });
                  }}
                  className={`px-2 py-1 rounded-md text-xs font-semibold cursor-pointer ${prioStyle.bg} ${prioStyle.text}`}
                >
                  {TASK_PRIORITIES.map((pr) => (
                    <option
                      key={pr}
                      value={pr}
                      className="bg-white dark:bg-zinc-900 text-slate-900 dark:text-zinc-100"
                    >
                      {pr}
                    </option>
                  ))}
                </select>
              </div>

              <button
                type="button"
                onClick={() => onOpenTaskDrawer(task)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium bg-slate-100 dark:bg-zinc-800 text-slate-700 dark:text-zinc-200 hover:bg-rose-600 hover:text-white transition-colors cursor-pointer shrink-0"
              >
                <MessageSquare className="w-3.5 h-3.5" />
                Chat
              </button>
            </div>
          </motion.div>
        );
      })}
    </div>
  );
}
