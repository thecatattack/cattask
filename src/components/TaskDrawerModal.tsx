import React, { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import {
  Activity,
  Calendar as CalendarIcon,
  MessageSquare,
  Send,
  X,
} from 'lucide-react';
import {
  collection,
  limit,
  onSnapshot,
  query,
  where,
} from 'firebase/firestore';
import { useApp } from '../context/AppContext';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { postTaskMessage, updateTaskWithLog } from '../lib/workspaceActions';
import {
  formatTimestamp,
  PRIORITY_STYLES,
  STATUS_STYLES,
  TASK_PRIORITIES,
  TASK_STATUSES,
  TaskActivity,
  TaskItem,
  TaskMessage,
  TaskPriority,
  TaskStatus,
  TEAM_ID,
} from '../types/cattask';

function getTimestampMillis(ts: unknown): number {
  if (
    ts &&
    typeof ts === 'object' &&
    'toMillis' in ts &&
    typeof (ts as { toMillis: () => number }).toMillis === 'function'
  ) {
    return (ts as { toMillis: () => number }).toMillis();
  }
  return Date.now();
}

interface TaskDrawerModalProps {
  workspaceId: string;
  workspaceName: string;
  task: TaskItem;
  onClose: () => void;
}

export function TaskDrawerModal({
  workspaceId,
  workspaceName,
  task,
  onClose,
}: TaskDrawerModalProps) {
  const { userAccount, pushToast } = useApp();
  const [activeTab, setActiveTab] = useState<'chat' | 'activity'>('chat');
  const [messages, setMessages] = useState<TaskMessage[]>([]);
  const [activities, setActivities] = useState<TaskActivity[]>([]);
  const [messageText, setMessageText] = useState('');
  const [sending, setSending] = useState(false);
  const [notesDraft, setNotesDraft] = useState(task.notes);

  useEffect(() => {
    setNotesDraft(task.notes);
  }, [task.id, task.notes]);

  // Real-time task chat messages
  useEffect(() => {
    const path = `workspaces/${workspaceId}/tasks/${task.id}/messages`;
    const q = query(
      collection(db, path),
      where('teamId', '==', TEAM_ID),
      limit(100)
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list = snap.docs
          .map((d) => ({
            id: d.id,
            ...(d.data() as Omit<TaskMessage, 'id'>),
          }))
          .sort(
            (a, b) =>
              getTimestampMillis(a.createdAt) - getTimestampMillis(b.createdAt)
          );
        setMessages(list);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, path);
      }
    );
    return unsub;
  }, [workspaceId, task.id]);

  // Real-time task activity log
  useEffect(() => {
    const path = `workspaces/${workspaceId}/tasks/${task.id}/activity`;
    const q = query(
      collection(db, path),
      where('teamId', '==', TEAM_ID),
      limit(100)
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list = snap.docs
          .map((d) => ({
            id: d.id,
            ...(d.data() as Omit<TaskActivity, 'id'>),
          }))
          .sort(
            (a, b) =>
              getTimestampMillis(b.createdAt) - getTimestampMillis(a.createdAt)
          );
        setActivities(list);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, path);
      }
    );
    return unsub;
  }, [workspaceId, task.id]);

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userAccount || !messageText.trim()) return;
    setSending(true);
    try {
      await postTaskMessage({
        workspaceId,
        workspaceName,
        task,
        text: messageText,
        user: userAccount,
      });
      setMessageText('');
    } finally {
      setSending(false);
    }
  };

  const handleSaveNotes = async () => {
    if (!userAccount || notesDraft === task.notes) return;
    await updateTaskWithLog({
      workspaceId,
      workspaceName,
      task,
      patch: { notes: notesDraft },
      user: userAccount,
      actionLabel: 'Notes Updated',
      details: `Updated notes on "${task.title}"`,
    });
    pushToast('Notes saved.', 'success');
  };

  const statusStyle = STATUS_STYLES[task.status];
  const prioStyle = PRIORITY_STYLES[task.priority];

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex justify-end"
      onClick={onClose}
    >
      <motion.aside
        initial={{ x: '100%' }}
        animate={{ x: 0 }}
        exit={{ x: '100%' }}
        transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-xl h-full bg-white dark:bg-[#131318] border-l border-slate-200 dark:border-zinc-800 flex flex-col"
      >
        {/* Drawer Header */}
        <div className="px-5 py-4 border-b border-slate-200 dark:border-zinc-800 flex items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="text-xs text-slate-500 dark:text-zinc-400">
              {workspaceName}
            </p>
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white leading-snug mt-0.5">
              {task.title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close task panel"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-zinc-200 hover:bg-slate-100 dark:hover:bg-zinc-800 cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Quick Metadata & Dates */}
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-zinc-800 bg-slate-50/70 dark:bg-zinc-900/40 space-y-3">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div>
              <label className="block text-[11px] font-semibold text-slate-500 dark:text-zinc-400 mb-1">
                Status
              </label>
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
                className={`w-full px-2 py-1.5 rounded-md text-xs font-semibold cursor-pointer ${statusStyle.bg} ${statusStyle.text}`}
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
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-500 dark:text-zinc-400 mb-1">
                Priority
              </label>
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
                className={`w-full px-2 py-1.5 rounded-md text-xs font-semibold cursor-pointer ${prioStyle.bg} ${prioStyle.text}`}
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

            <div>
              <label className="block text-[11px] font-semibold text-slate-500 dark:text-zinc-400 mb-1">
                Start Date
              </label>
              <input
                type="date"
                value={task.startDate}
                onChange={async (e) => {
                  if (!userAccount) return;
                  await updateTaskWithLog({
                    workspaceId,
                    workspaceName,
                    task,
                    patch: { startDate: e.target.value },
                    user: userAccount,
                    actionLabel: 'Start Date Updated',
                    details: e.target.value
                      ? `Set start date to ${e.target.value}`
                      : 'Cleared start date',
                  });
                }}
                className="w-full px-2 py-1 rounded-md bg-white dark:bg-zinc-900 border border-slate-300 dark:border-zinc-700 text-xs font-mono-tabular text-slate-800 dark:text-zinc-200"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-500 dark:text-zinc-400 mb-1">
                Due Date
              </label>
              <input
                type="date"
                value={task.dueDate}
                onChange={async (e) => {
                  if (!userAccount) return;
                  await updateTaskWithLog({
                    workspaceId,
                    workspaceName,
                    task,
                    patch: { dueDate: e.target.value },
                    user: userAccount,
                    actionLabel: 'Due Date Updated',
                    details: e.target.value
                      ? `Set due date to ${e.target.value}`
                      : 'Cleared due date',
                  });
                }}
                className="w-full px-2 py-1 rounded-md bg-white dark:bg-zinc-900 border border-slate-300 dark:border-zinc-700 text-xs font-mono-tabular text-slate-800 dark:text-zinc-200"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold text-slate-500 dark:text-zinc-400 flex items-center gap-1">
                <CalendarIcon className="w-3 h-3" />
                Notes
              </span>
              {notesDraft !== task.notes && (
                <button
                  type="button"
                  onClick={handleSaveNotes}
                  className="text-[11px] font-semibold text-rose-600 dark:text-rose-400 cursor-pointer"
                >
                  Save Notes
                </button>
              )}
            </div>
            <textarea
              rows={2}
              maxLength={4000}
              value={notesDraft}
              onChange={(e) => setNotesDraft(e.target.value)}
              onBlur={handleSaveNotes}
              placeholder="Add part details, tolerances, or budget notes..."
              className="w-full px-3 py-1.5 rounded-lg bg-white dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 text-xs text-slate-800 dark:text-zinc-200 focus:outline-none focus:ring-2 focus:ring-rose-600 resize-none"
            />
          </div>
        </div>

        {/* Chat vs Activity Tabs */}
        <div className="px-5 pt-3 border-b border-slate-200 dark:border-zinc-800 flex items-center gap-4">
          <button
            type="button"
            onClick={() => setActiveTab('chat')}
            className={`pb-2.5 text-xs font-semibold inline-flex items-center gap-1.5 border-b-2 transition-colors cursor-pointer ${
              activeTab === 'chat'
                ? 'border-rose-600 text-slate-900 dark:text-white'
                : 'border-transparent text-slate-500 dark:text-zinc-400 hover:text-slate-800 dark:hover:text-zinc-200'
            }`}
          >
            <MessageSquare className="w-3.5 h-3.5" />
            <span>Task Chat ({messages.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('activity')}
            className={`pb-2.5 text-xs font-semibold inline-flex items-center gap-1.5 border-b-2 transition-colors cursor-pointer ${
              activeTab === 'activity'
                ? 'border-rose-600 text-slate-900 dark:text-white'
                : 'border-transparent text-slate-500 dark:text-zinc-400 hover:text-slate-800 dark:hover:text-zinc-200'
            }`}
          >
            <Activity className="w-3.5 h-3.5" />
            <span>Activity Log ({activities.length})</span>
          </button>
        </div>

        {/* Tab Content */}
        <div className="flex-1 overflow-y-auto p-5 space-y-3">
          {activeTab === 'chat' ? (
            messages.length === 0 ? (
              <div className="py-12 text-center text-xs text-slate-500 dark:text-zinc-400">
                No comments yet. Start a discussion with your team about this task below.
              </div>
            ) : (
              messages.map((msg) => {
                const isSelf = msg.authorUid === userAccount?.uid;
                return (
                  <div
                    key={msg.id}
                    className={`rounded-xl p-3 border ${
                      isSelf
                        ? 'bg-rose-50/70 dark:bg-rose-950/20 border-rose-200 dark:border-rose-900/50'
                        : 'bg-slate-50 dark:bg-zinc-900/70 border-slate-200 dark:border-zinc-800'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-slate-900 dark:text-zinc-100">
                        {msg.authorName}
                      </span>
                      <span className="text-[11px] font-mono-tabular text-slate-500 dark:text-zinc-400">
                        {formatTimestamp(msg.createdAt)}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 dark:text-zinc-500 mb-1.5">
                      {msg.authorEmail}
                    </p>
                    <p className="text-sm text-slate-800 dark:text-zinc-200 whitespace-pre-wrap break-words">
                      {msg.text}
                    </p>
                  </div>
                );
              })
            )
          ) : activities.length === 0 ? (
            <div className="py-12 text-center text-xs text-slate-500 dark:text-zinc-400">
              No activity recorded yet.
            </div>
          ) : (
            <div className="divide-y divide-slate-200 dark:divide-zinc-800">
              {activities.map((act) => (
                <div key={act.id} className="py-3 space-y-1">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-slate-900 dark:text-zinc-100">
                      {act.action}
                    </span>
                    <span className="text-[11px] font-mono-tabular text-slate-500 dark:text-zinc-400">
                      {formatTimestamp(act.createdAt)}
                    </span>
                  </div>
                  <p className="text-xs text-slate-700 dark:text-zinc-300">
                    {act.details}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-zinc-500">
                    {act.actorName} · {act.actorEmail}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Chat Input Footer */}
        {activeTab === 'chat' && (
          <form
            onSubmit={handleSendMessage}
            className="p-4 border-t border-slate-200 dark:border-zinc-800 bg-slate-50/70 dark:bg-zinc-900/50 flex items-center gap-2"
          >
            <input
              type="text"
              maxLength={2000}
              value={messageText}
              onChange={(e) => setMessageText(e.target.value)}
              placeholder="Write an update or question..."
              className="flex-1 px-3.5 py-2 rounded-xl bg-white dark:bg-zinc-950 border border-slate-300 dark:border-zinc-700 text-sm text-slate-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-rose-600"
            />
            <motion.button
              whileTap={{ scale: 0.95 }}
              type="submit"
              disabled={sending || !messageText.trim()}
              className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
            >
              <Send className="w-4 h-4" />
              <span>Send</span>
            </motion.button>
          </form>
        )}
      </motion.aside>
    </motion.div>
  );
}
