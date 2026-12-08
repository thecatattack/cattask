import React, { useState } from 'react';
import { motion } from 'motion/react';
import {
  Check,
  ChevronDown,
  ChevronRight,
  FileText,
  MessageSquare,
  Plus,
  Trash2,
  UserPlus,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  addTaskGroup,
  createTaskWithLog,
  deleteTaskItem,
  renameTaskGroup,
  updateTaskWithLog,
} from '../lib/workspaceActions';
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

interface MainTableViewProps {
  workspaceId: string;
  workspaceName: string;
  groups: TaskGroup[];
  tasks: TaskItem[];
  onOpenTaskDrawer: (task: TaskItem) => void;
}

export function MainTableView({
  workspaceId,
  workspaceName,
  groups,
  tasks,
  onOpenTaskDrawer,
}: MainTableViewProps) {
  const { userAccount, teamRoster, pushToast } = useApp();

  const [collapsedGroups, setCollapsedGroups] = useState<Record<string, boolean>>({});
  const [newTaskTitles, setNewTaskTitles] = useState<Record<string, string>>({});
  const [editingTaskId, setEditingTaskId] = useState<string | null>(null);
  const [editingTaskTitle, setEditingTaskTitle] = useState('');
  const [editingGroupId, setEditingGroupId] = useState<string | null>(null);
  const [editingGroupTitle, setEditingGroupTitle] = useState('');
  const [expandedNotesIds, setExpandedNotesIds] = useState<Record<string, boolean>>({});
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});
  const [openAssigneeMenuId, setOpenAssigneeMenuId] = useState<string | null>(null);
  const [newGroupTitle, setNewGroupTitle] = useState('');
  const [addingGroup, setAddingGroup] = useState(false);

  const toggleGroupCollapse = (groupId: string) => {
    setCollapsedGroups((prev) => ({ ...prev, [groupId]: !prev[groupId] }));
  };

  const handleAddTask = async (e: React.FormEvent, groupId: string) => {
    e.preventDefault();
    if (!userAccount) return;
    const title = (newTaskTitles[groupId] || '').trim();
    if (!title) return;
    const groupTasks = tasks.filter((t) => t.groupId === groupId);
    setNewTaskTitles((prev) => ({ ...prev, [groupId]: '' }));
    await createTaskWithLog({
      workspaceId,
      workspaceName,
      groupId,
      title,
      orderIndex: groupTasks.length,
      user: userAccount,
    });
  };

  const handleSaveTaskTitle = async (task: TaskItem) => {
    setEditingTaskId(null);
    if (!userAccount) return;
    const clean = editingTaskTitle.trim();
    if (!clean || clean === task.title) return;
    await updateTaskWithLog({
      workspaceId,
      workspaceName,
      task,
      patch: { title: clean },
      user: userAccount,
      actionLabel: 'Renamed Task',
      details: `Renamed from "${task.title}" to "${clean}"`,
    });
  };

  const handleStatusChange = async (task: TaskItem, status: TaskStatus) => {
    if (!userAccount || task.status === status) return;
    await updateTaskWithLog({
      workspaceId,
      workspaceName,
      task,
      patch: { status },
      user: userAccount,
      actionLabel: 'Status Changed',
      details: `Changed status from ${task.status} to ${status}`,
    });
  };

  const handlePriorityChange = async (task: TaskItem, priority: TaskPriority) => {
    if (!userAccount || task.priority === priority) return;
    await updateTaskWithLog({
      workspaceId,
      workspaceName,
      task,
      patch: { priority },
      user: userAccount,
      actionLabel: 'Priority Changed',
      details: `Changed priority from ${task.priority} to ${priority}`,
    });
  };

  const handleSupervisorChange = async (task: TaskItem, supervisorEmail: string) => {
    if (!userAccount || task.supervisorEmail === supervisorEmail) return;
    await updateTaskWithLog({
      workspaceId,
      workspaceName,
      task,
      patch: { supervisorEmail },
      user: userAccount,
      actionLabel: 'Supervisor Updated',
      details: supervisorEmail
        ? `Set supervisor to ${supervisorEmail}`
        : 'Cleared supervisor',
    });
  };

  const handleToggleAssignee = async (task: TaskItem, email: string) => {
    if (!userAccount) return;
    const exists = task.assignedEmails.includes(email);
    const next = exists
      ? task.assignedEmails.filter((e) => e !== email)
      : [...task.assignedEmails, email];

    await updateTaskWithLog({
      workspaceId,
      workspaceName,
      task,
      patch: { assignedEmails: next },
      user: userAccount,
      actionLabel: exists ? 'Unassigned Member' : 'Assigned Member',
      details: exists ? `Removed ${email}` : `Assigned ${email}`,
    });
  };

  const handleDueDateChange = async (task: TaskItem, dueDate: string) => {
    if (!userAccount || task.dueDate === dueDate) return;
    await updateTaskWithLog({
      workspaceId,
      workspaceName,
      task,
      patch: { dueDate },
      user: userAccount,
      actionLabel: 'Due Date Updated',
      details: dueDate ? `Set due date to ${dueDate}` : 'Cleared due date',
    });
  };

  const toggleNotesExpand = (task: TaskItem) => {
    setExpandedNotesIds((prev) => {
      const nextOpen = !prev[task.id];
      if (nextOpen) {
        setNoteDrafts((d) => ({ ...d, [task.id]: task.notes }));
      }
      return { ...prev, [task.id]: nextOpen };
    });
  };

  const handleSaveNotes = async (task: TaskItem) => {
    if (!userAccount) return;
    const draft = noteDrafts[task.id] ?? task.notes;
    if (draft === task.notes) return;
    await updateTaskWithLog({
      workspaceId,
      workspaceName,
      task,
      patch: { notes: draft },
      user: userAccount,
      actionLabel: 'Notes Updated',
      details: `Updated notes on "${task.title}"`,
    });
    pushToast('Task notes saved.', 'success');
  };

  const handleAddGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newGroupTitle.trim();
    if (!clean) return;
    await addTaskGroup({
      workspaceId,
      title: clean,
      orderIndex: groups.length,
    });
    setNewGroupTitle('');
    setAddingGroup(false);
    pushToast(`Added group "${clean}".`, 'success');
  };

  const handleSaveGroupTitle = async (group: TaskGroup) => {
    setEditingGroupId(null);
    const clean = editingGroupTitle.trim();
    if (!clean || clean === group.title) return;
    await renameTaskGroup({ workspaceId, groupId: group.id, title: clean });
  };

  return (
    <div className="space-y-6">
      {groups.map((group) => {
        const groupTasks = tasks.filter((t) => t.groupId === group.id);
        const isCollapsed = Boolean(collapsedGroups[group.id]);

        return (
          <section
            key={group.id}
            className="bg-white dark:bg-[#131318] border border-slate-200 dark:border-zinc-800 rounded-xl overflow-hidden"
          >
            {/* Group Header */}
            <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200 dark:border-zinc-800 bg-slate-50/70 dark:bg-zinc-900/50">
              <div className="flex items-center gap-2.5 min-w-0">
                <button
                  type="button"
                  onClick={() => toggleGroupCollapse(group.id)}
                  aria-label={isCollapsed ? `Expand ${group.title}` : `Collapse ${group.title}`}
                  className="p-1 rounded-md hover:bg-slate-200 dark:hover:bg-zinc-800 text-slate-600 dark:text-zinc-300 cursor-pointer"
                >
                  {isCollapsed ? (
                    <ChevronRight className="w-4 h-4" />
                  ) : (
                    <ChevronDown className="w-4 h-4" />
                  )}
                </button>
                <span
                  className="w-2.5 h-2.5 rounded-xs shrink-0"
                  style={{ backgroundColor: group.color }}
                />
                {editingGroupId === group.id ? (
                  <input
                    autoFocus
                    value={editingGroupTitle}
                    onChange={(e) => setEditingGroupTitle(e.target.value)}
                    onBlur={() => handleSaveGroupTitle(group)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') handleSaveGroupTitle(group);
                      if (e.key === 'Escape') setEditingGroupId(null);
                    }}
                    className="px-2 py-0.5 rounded bg-white dark:bg-zinc-950 border border-rose-500 text-sm font-bold text-slate-900 dark:text-white focus:outline-none"
                  />
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingGroupId(group.id);
                      setEditingGroupTitle(group.title);
                    }}
                    title="Click to rename group"
                    className="font-display text-base font-bold tracking-tight truncate cursor-pointer hover:underline"
                    style={{ color: group.color }}
                  >
                    {group.title}
                  </button>
                )}
                <span className="text-xs font-mono-tabular text-slate-500 dark:text-zinc-400">
                  · {groupTasks.length} {groupTasks.length === 1 ? 'task' : 'tasks'}
                </span>
              </div>
            </div>

            {!isCollapsed && (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[1060px] border-collapse text-left">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-zinc-800 text-[11px] font-semibold tracking-wide text-slate-500 dark:text-zinc-400 bg-slate-50/40 dark:bg-zinc-950/40">
                      <th className="py-2.5 px-4 w-[280px] sticky left-0 z-10 bg-slate-50 dark:bg-[#131318] border-r border-slate-200 dark:border-zinc-800">
                        Task
                      </th>
                      <th className="py-2.5 px-3 w-[165px] border-r border-slate-200 dark:border-zinc-800">
                        Supervisor
                      </th>
                      <th className="py-2.5 px-3 w-[190px] border-r border-slate-200 dark:border-zinc-800">
                        Assigned To
                      </th>
                      <th className="py-2.5 px-3 w-[135px] border-r border-slate-200 dark:border-zinc-800">
                        Due Date
                      </th>
                      <th className="py-2.5 px-2 w-[150px] text-center border-r border-slate-200 dark:border-zinc-800">
                        Status
                      </th>
                      <th className="py-2.5 px-2 w-[125px] text-center border-r border-slate-200 dark:border-zinc-800">
                        Priority
                      </th>
                      <th className="py-2.5 px-2 w-[90px] text-center border-r border-slate-200 dark:border-zinc-800">
                        Notes
                      </th>
                      <th className="py-2.5 px-2 w-[95px] text-center">
                        Chat / Log
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {groupTasks.map((task) => {
                      const statusStyle = STATUS_STYLES[task.status];
                      const priorityStyle = PRIORITY_STYLES[task.priority];
                      const notesExpanded = Boolean(expandedNotesIds[task.id]);

                      return (
                        <React.Fragment key={task.id}>
                          <tr className="group/row border-b border-slate-200 dark:border-zinc-800/90 hover:bg-slate-50/80 dark:hover:bg-zinc-900/40 transition-colors">
                            {/* Task Name (Sticky Left Column for mobile side-to-side scroll) */}
                            <td className="py-2 px-4 sticky left-0 z-10 bg-white dark:bg-[#131318] group-hover/row:bg-slate-50 dark:group-hover/row:bg-[#18181f] border-r border-slate-200 dark:border-zinc-800">
                              <div className="flex items-center justify-between gap-2">
                                {editingTaskId === task.id ? (
                                  <input
                                    autoFocus
                                    value={editingTaskTitle}
                                    maxLength={160}
                                    onChange={(e) => setEditingTaskTitle(e.target.value)}
                                    onBlur={() => handleSaveTaskTitle(task)}
                                    onKeyDown={(e) => {
                                      if (e.key === 'Enter') handleSaveTaskTitle(task);
                                      if (e.key === 'Escape') setEditingTaskId(null);
                                    }}
                                    className="w-full px-2 py-1 rounded bg-slate-50 dark:bg-zinc-900 border border-rose-500 text-sm text-slate-900 dark:text-zinc-100 focus:outline-none"
                                  />
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setEditingTaskId(task.id);
                                      setEditingTaskTitle(task.title);
                                    }}
                                    className="text-left text-sm font-medium text-slate-900 dark:text-zinc-100 hover:text-rose-600 dark:hover:text-rose-400 truncate flex-1 cursor-pointer"
                                    title={task.title}
                                  >
                                    {task.title}
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => {
                                    deleteTaskItem(workspaceId, task.id);
                                    pushToast('Task removed.', 'info');
                                  }}
                                  aria-label={`Delete ${task.title}`}
                                  title="Delete task"
                                  className="p-1 rounded text-slate-400 hover:text-rose-600 opacity-70 sm:opacity-0 sm:group-hover/row:opacity-100 transition-opacity cursor-pointer shrink-0"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </td>

                            {/* Supervisor */}
                            <td className="py-1.5 px-2.5 border-r border-slate-200 dark:border-zinc-800">
                              <select
                                value={task.supervisorEmail}
                                onChange={(e) =>
                                  handleSupervisorChange(task, e.target.value)
                                }
                                aria-label={`Supervisor for ${task.title}`}
                                className="w-full bg-transparent text-xs text-slate-700 dark:text-zinc-300 py-1.5 px-1.5 rounded-md border border-transparent hover:border-slate-300 dark:hover:border-zinc-700 focus:outline-none focus:border-rose-500 cursor-pointer truncate"
                              >
                                <option value="" className="bg-white dark:bg-zinc-900">
                                  Unassigned
                                </option>
                                {teamRoster.map((member) => (
                                  <option
                                    key={member.uid}
                                    value={member.email}
                                    className="bg-white dark:bg-zinc-900"
                                  >
                                    {member.displayName} ({member.email})
                                  </option>
                                ))}
                              </select>
                            </td>

                            {/* Assigned To (Multi-user Google email picker) */}
                            <td className="py-1.5 px-2.5 border-r border-slate-200 dark:border-zinc-800 relative">
                              <button
                                type="button"
                                onClick={() =>
                                  setOpenAssigneeMenuId((cur) =>
                                    cur === task.id ? null : task.id
                                  )
                                }
                                className="w-full flex items-center justify-between gap-1.5 px-2 py-1.5 rounded-md text-xs text-slate-700 dark:text-zinc-300 hover:bg-slate-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
                              >
                                <span className="truncate">
                                  {task.assignedEmails.length === 0
                                    ? 'Assign...'
                                    : task.assignedEmails.length === 1
                                      ? task.assignedEmails[0]
                                      : `${task.assignedEmails[0]} +${task.assignedEmails.length - 1}`}
                                </span>
                                <UserPlus className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                              </button>

                              {openAssigneeMenuId === task.id && (
                                <div className="absolute left-2 top-full mt-1 z-30 w-64 bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 rounded-xl shadow-lg p-2 space-y-1">
                                  <div className="flex items-center justify-between px-2 py-1 border-b border-slate-100 dark:border-zinc-800">
                                    <span className="text-[11px] font-semibold text-slate-500 dark:text-zinc-400">
                                      Assign Google Accounts
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() => setOpenAssigneeMenuId(null)}
                                      className="text-[11px] text-rose-600 font-semibold cursor-pointer"
                                    >
                                      Done
                                    </button>
                                  </div>
                                  <div className="max-h-48 overflow-y-auto space-y-0.5">
                                    {teamRoster.length === 0 ? (
                                      <p className="text-xs text-slate-500 p-2">
                                        No team members found.
                                      </p>
                                    ) : (
                                      teamRoster.map((member) => {
                                        const selected = task.assignedEmails.includes(
                                          member.email
                                        );
                                        return (
                                          <button
                                            key={member.uid}
                                            type="button"
                                            onClick={() =>
                                              handleToggleAssignee(task, member.email)
                                            }
                                            className={`w-full flex items-center justify-between gap-2 px-2 py-1.5 rounded-lg text-left text-xs transition-colors cursor-pointer ${
                                              selected
                                                ? 'bg-rose-600/15 text-rose-700 dark:text-rose-300 font-medium'
                                                : 'text-slate-700 dark:text-zinc-300 hover:bg-slate-100 dark:hover:bg-zinc-800'
                                            }`}
                                          >
                                            <div className="min-w-0">
                                              <div className="truncate font-medium">
                                                {member.displayName}
                                              </div>
                                              <div className="truncate text-[11px] text-slate-500 dark:text-zinc-400">
                                                {member.email}
                                              </div>
                                            </div>
                                            {selected && (
                                              <Check className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                                            )}
                                          </button>
                                        );
                                      })
                                    )}
                                  </div>
                                </div>
                              )}
                            </td>

                            {/* Due Date */}
                            <td className="py-1.5 px-2.5 border-r border-slate-200 dark:border-zinc-800">
                              <input
                                type="date"
                                value={task.dueDate}
                                onChange={(e) =>
                                  handleDueDateChange(task, e.target.value)
                                }
                                aria-label={`Due date for ${task.title}`}
                                className="w-full bg-transparent text-xs font-mono-tabular text-slate-700 dark:text-zinc-300 py-1 px-1 rounded hover:bg-slate-100 dark:hover:bg-zinc-800 focus:outline-none focus:ring-1 focus:ring-rose-500 cursor-pointer"
                              />
                              {task.dueDate && (
                                <span className="sr-only">
                                  {formatShortDate(task.dueDate)}
                                </span>
                              )}
                            </td>

                            {/* Status (monday.com full-cell block) */}
                            <td className="p-1 border-r border-slate-200 dark:border-zinc-800">
                              <select
                                value={task.status}
                                onChange={(e) =>
                                  handleStatusChange(task, e.target.value as TaskStatus)
                                }
                                aria-label={`Status for ${task.title}`}
                                className={`w-full h-8 px-2 rounded-md text-xs font-semibold text-center cursor-pointer transition-colors focus:outline-none ${statusStyle.bg} ${statusStyle.hover} ${statusStyle.text}`}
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
                            </td>

                            {/* Priority (monday.com full-cell block) */}
                            <td className="p-1 border-r border-slate-200 dark:border-zinc-800">
                              <select
                                value={task.priority}
                                onChange={(e) =>
                                  handlePriorityChange(
                                    task,
                                    e.target.value as TaskPriority
                                  )
                                }
                                aria-label={`Priority for ${task.title}`}
                                className={`w-full h-8 px-2 rounded-md text-xs font-semibold text-center cursor-pointer transition-colors focus:outline-none ${priorityStyle.bg} ${priorityStyle.hover} ${priorityStyle.text}`}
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
                            </td>

                            {/* Notes Expand Button */}
                            <td className="py-1.5 px-2 text-center border-r border-slate-200 dark:border-zinc-800">
                              <motion.button
                                whileTap={{ scale: 0.94 }}
                                type="button"
                                onClick={() => toggleNotesExpand(task)}
                                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                                  notesExpanded || task.notes
                                    ? 'bg-rose-600/15 text-rose-600 dark:text-rose-400'
                                    : 'text-slate-500 dark:text-zinc-400 hover:bg-slate-100 dark:hover:bg-zinc-800'
                                }`}
                              >
                                <FileText className="w-3.5 h-3.5" />
                                <span>{notesExpanded ? 'Hide' : 'Notes'}</span>
                              </motion.button>
                            </td>

                            {/* Chat & Activity Pop-up Button */}
                            <td className="py-1.5 px-2 text-center">
                              <motion.button
                                whileTap={{ scale: 0.94 }}
                                type="button"
                                onClick={() => onOpenTaskDrawer(task)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium text-slate-700 dark:text-zinc-200 bg-slate-100 dark:bg-zinc-800 hover:bg-rose-600 hover:text-white transition-colors cursor-pointer"
                              >
                                <MessageSquare className="w-3.5 h-3.5" />
                                <span>Open</span>
                              </motion.button>
                            </td>
                          </tr>

                          {/* Expanded Inline Notes Row */}
                          {notesExpanded && (
                            <tr className="bg-slate-50/90 dark:bg-zinc-900/70 border-b border-slate-200 dark:border-zinc-800">
                              <td colSpan={8} className="px-4 py-3">
                                <div className="max-w-3xl space-y-2">
                                  <div className="flex items-center justify-between">
                                    <span className="text-xs font-semibold text-slate-700 dark:text-zinc-300">
                                      Task Notes · {task.title}
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() => handleSaveNotes(task)}
                                      className="px-3 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold transition-colors cursor-pointer"
                                    >
                                      Save Notes
                                    </button>
                                  </div>
                                  <textarea
                                    rows={3}
                                    maxLength={4000}
                                    value={noteDrafts[task.id] ?? task.notes}
                                    onChange={(e) =>
                                      setNoteDrafts((d) => ({
                                        ...d,
                                        [task.id]: e.target.value,
                                      }))
                                    }
                                    onBlur={() => handleSaveNotes(task)}
                                    placeholder="Write machining tolerances, part numbers, purchase URLs, or wiring specs..."
                                    className="w-full px-3 py-2 rounded-lg bg-white dark:bg-zinc-950 border border-slate-300 dark:border-zinc-700 text-sm text-slate-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-rose-600"
                                  />
                                </div>
                              </td>
                            </tr>
                          )}
                        </React.Fragment>
                      );
                    })}

                    {/* Quick Add Task Row */}
                    <tr>
                      <td colSpan={8} className="px-4 py-2 bg-slate-50/30 dark:bg-zinc-950/20">
                        <form
                          onSubmit={(e) => handleAddTask(e, group.id)}
                          className="flex items-center gap-2 max-w-md"
                        >
                          <Plus className="w-4 h-4 text-slate-400 shrink-0" />
                          <input
                            type="text"
                            maxLength={160}
                            value={newTaskTitles[group.id] || ''}
                            onChange={(e) =>
                              setNewTaskTitles((prev) => ({
                                ...prev,
                                [group.id]: e.target.value,
                              }))
                            }
                            placeholder={`+ Add task to ${group.title}...`}
                            className="flex-1 bg-transparent py-1 text-sm text-slate-900 dark:text-zinc-100 placeholder:text-slate-400 dark:placeholder:text-zinc-500 focus:outline-none"
                          />
                          {(newTaskTitles[group.id] || '').trim() && (
                            <motion.button
                              whileTap={{ scale: 0.96 }}
                              type="submit"
                              className="px-3 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold cursor-pointer"
                            >
                              Add
                            </motion.button>
                          )}
                        </form>
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            )}
          </section>
        );
      })}

      {/* Add New Task Group */}
      <div>
        {addingGroup ? (
          <form
            onSubmit={handleAddGroup}
            className="inline-flex items-center gap-2 bg-white dark:bg-[#131318] border border-slate-200 dark:border-zinc-800 rounded-xl p-2"
          >
            <input
              autoFocus
              type="text"
              maxLength={60}
              value={newGroupTitle}
              onChange={(e) => setNewGroupTitle(e.target.value)}
              placeholder="New group name..."
              className="px-3 py-1.5 rounded-lg bg-slate-50 dark:bg-zinc-900 border border-slate-300 dark:border-zinc-700 text-sm text-slate-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-rose-600"
            />
            <button
              type="submit"
              className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold cursor-pointer"
            >
              Add Group
            </button>
            <button
              type="button"
              onClick={() => setAddingGroup(false)}
              className="px-2.5 py-1.5 rounded-lg text-xs text-slate-500 hover:text-slate-800 dark:hover:text-zinc-200 cursor-pointer"
            >
              Cancel
            </button>
          </form>
        ) : (
          <motion.button
            whileTap={{ scale: 0.97 }}
            type="button"
            onClick={() => setAddingGroup(true)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-dashed border-slate-300 dark:border-zinc-700 text-sm font-medium text-slate-600 dark:text-zinc-400 hover:border-rose-500 hover:text-rose-600 dark:hover:text-rose-400 transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Add Build Stage / Group
          </motion.button>
        )}
      </div>
    </div>
  );
}
