import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeft,
  Calendar as CalendarIcon,
  Check,
  Filter,
  GanttChartSquare,
  Kanban,
  LayoutGrid,
  Plus,
  Search,
  Table2,
  X,
} from 'lucide-react';
import {
  collection,
  doc,
  limit,
  onSnapshot,
  query,
  where,
} from 'firebase/firestore';
import { useApp } from '../context/AppContext';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { updateWorkspaceTabs } from '../lib/workspaceActions';
import {
  TASK_PRIORITIES,
  TASK_STATUSES,
  TaskGroup,
  TaskItem,
  TEAM_ID,
  VIEW_TABS,
  ViewTabId,
  Workspace,
} from '../types/cattask';
import { MainTableView } from './MainTableView';
import { GanttView } from './GanttView';
import { KanbanView } from './KanbanView';
import { TaskCardsView } from './TaskCardsView';
import { CalendarView } from './CalendarView';
import { TaskDrawerModal } from './TaskDrawerModal';

interface WorkspaceViewProps {
  workspaceId: string;
}

const TAB_ICONS: Record<ViewTabId, React.ReactNode> = {
  table: <Table2 className="w-3.5 h-3.5" />,
  gantt: <GanttChartSquare className="w-3.5 h-3.5" />,
  kanban: <Kanban className="w-3.5 h-3.5" />,
  cards: <LayoutGrid className="w-3.5 h-3.5" />,
  calendar: <CalendarIcon className="w-3.5 h-3.5" />,
};

export function WorkspaceView({ workspaceId }: WorkspaceViewProps) {
  const { isUnlocked, userAccount, teamRoster, navigate } = useApp();

  const [workspace, setWorkspace] = useState<Workspace | null>(null);
  const [workspaceMissing, setWorkspaceMissing] = useState(false);
  const [groups, setGroups] = useState<TaskGroup[]>([]);
  const [tasks, setTasks] = useState<TaskItem[]>([]);
  const [loading, setLoading] = useState(true);

  const [activeTab, setActiveTab] = useState<ViewTabId>(
    userAccount?.defaultView || 'table'
  );
  const [addViewMenuOpen, setAddViewMenuOpen] = useState(false);
  const [drawerTaskId, setDrawerTaskId] = useState<string | null>(null);

  // Search & Filter state shared across all views
  const [searchQuery, setSearchQuery] = useState('');
  const [groupFilter, setGroupFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [priorityFilter, setPriorityFilter] = useState('all');
  const [assigneeFilter, setAssigneeFilter] = useState('all');

  useEffect(() => {
    if (!isUnlocked || !workspaceId) return;
    setLoading(true);
    setWorkspaceMissing(false);

    const wsRef = doc(db, 'workspaces', workspaceId);
    const unsubWs = onSnapshot(
      wsRef,
      (snap) => {
        if (!snap.exists()) {
          setWorkspace(null);
          setWorkspaceMissing(true);
          setLoading(false);
          return;
        }
        const data = { id: snap.id, ...(snap.data() as Omit<Workspace, 'id'>) };
        setWorkspace(data);
        setWorkspaceMissing(false);
        setActiveTab((cur) =>
          data.enabledTabs.includes(cur) ? cur : 'table'
        );
        setLoading(false);
      },
      (error) => {
        setLoading(false);
        handleFirestoreError(error, OperationType.GET, `workspaces/${workspaceId}`);
      }
    );

    const groupsPath = `workspaces/${workspaceId}/groups`;
    const qGroups = query(
      collection(db, groupsPath),
      where('teamId', '==', TEAM_ID),
      limit(50)
    );
    const unsubGroups = onSnapshot(
      qGroups,
      (snap) => {
        const list = snap.docs
          .map((d) => ({
            id: d.id,
            ...(d.data() as Omit<TaskGroup, 'id'>),
          }))
          .sort((a, b) => a.orderIndex - b.orderIndex);
        setGroups(list);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, groupsPath);
      }
    );

    const tasksPath = `workspaces/${workspaceId}/tasks`;
    const qTasks = query(
      collection(db, tasksPath),
      where('teamId', '==', TEAM_ID),
      limit(300)
    );
    const unsubTasks = onSnapshot(
      qTasks,
      (snap) => {
        const list = snap.docs
          .map((d) => ({
            id: d.id,
            ...(d.data() as Omit<TaskItem, 'id'>),
          }))
          .sort((a, b) => a.orderIndex - b.orderIndex);
        setTasks(list);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, tasksPath);
      }
    );

    return () => {
      unsubWs();
      unsubGroups();
      unsubTasks();
    };
  }, [isUnlocked, workspaceId]);

  const filteredTasks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return tasks.filter((t) => {
      if (groupFilter !== 'all' && t.groupId !== groupFilter) return false;
      if (statusFilter !== 'all' && t.status !== statusFilter) return false;
      if (priorityFilter !== 'all' && t.priority !== priorityFilter) return false;
      if (
        assigneeFilter !== 'all' &&
        !t.assignedEmails.includes(assigneeFilter) &&
        t.supervisorEmail !== assigneeFilter
      ) {
        return false;
      }
      if (q) {
        const hay = [
          t.title,
          t.notes,
          t.supervisorEmail,
          ...t.assignedEmails,
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [tasks, searchQuery, groupFilter, statusFilter, priorityFilter, assigneeFilter]);

  const hasActiveFilters = Boolean(
    searchQuery.trim() ||
      groupFilter !== 'all' ||
      statusFilter !== 'all' ||
      priorityFilter !== 'all' ||
      assigneeFilter !== 'all'
  );

  const clearFilters = () => {
    setSearchQuery('');
    setGroupFilter('all');
    setStatusFilter('all');
    setPriorityFilter('all');
    setAssigneeFilter('all');
  };

  const drawerTask = useMemo(
    () => tasks.find((t) => t.id === drawerTaskId) || null,
    [tasks, drawerTaskId]
  );

  const handleToggleViewTab = async (tabId: ViewTabId) => {
    if (!workspace || tabId === 'table') return;
    const exists = workspace.enabledTabs.includes(tabId);
    const nextTabs = exists
      ? workspace.enabledTabs.filter((id) => id !== tabId)
      : [...workspace.enabledTabs, tabId];
    await updateWorkspaceTabs(workspace.id, nextTabs);
    if (!exists) {
      setActiveTab(tabId);
    } else if (activeTab === tabId) {
      setActiveTab('table');
    }
    setAddViewMenuOpen(false);
  };

  if (loading) {
    return (
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-8 space-y-4">
        <div className="h-10 w-64 rounded-lg bg-slate-200 dark:bg-zinc-800 animate-pulse" />
        <div className="h-96 rounded-xl bg-white dark:bg-[#131318] border border-slate-200 dark:border-zinc-800 animate-pulse" />
      </div>
    );
  }

  if (workspaceMissing || !workspace) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center space-y-4">
        <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
          Workspace not found
        </h2>
        <p className="text-sm text-slate-600 dark:text-zinc-400">
          This workspace may have been deleted or the link is invalid.
        </p>
        <button
          type="button"
          onClick={() => navigate('#/workspaces')}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-sm font-semibold cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Workspaces
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-6 space-y-5">
      {/* Workspace Header & Breadcrumb */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-1">
          <button
            type="button"
            onClick={() => navigate('#/workspaces')}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-zinc-400 hover:text-rose-600 dark:hover:text-rose-400 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Workspaces</span>
          </button>
          <div className="flex flex-wrap items-baseline gap-3">
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
              {workspace.name}
            </h1>
            <span className="text-xs font-mono-tabular text-slate-500 dark:text-zinc-400">
              {filteredTasks.length} of {tasks.length} tasks
            </span>
          </div>
          {workspace.description && (
            <p className="text-sm text-slate-600 dark:text-zinc-400">
              {workspace.description}
            </p>
          )}
        </div>
      </div>

      {/* View Tabs Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-zinc-800 pb-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {VIEW_TABS.filter((tab) => workspace.enabledTabs.includes(tab.id)).map(
            (tab) => {
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-rose-600 text-white'
                      : 'bg-white dark:bg-[#131318] border border-slate-200 dark:border-zinc-800 text-slate-700 dark:text-zinc-300 hover:border-rose-500/60'
                  }`}
                >
                  {TAB_ICONS[tab.id]}
                  <span>{tab.label}</span>
                </button>
              );
            }
          )}

          {/* + Add View Dropdown */}
          <div className="relative">
            <motion.button
              whileTap={{ scale: 0.96 }}
              type="button"
              onClick={() => setAddViewMenuOpen((v) => !v)}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-dashed border-slate-300 dark:border-zinc-700 text-xs font-semibold text-slate-600 dark:text-zinc-300 hover:border-rose-500 hover:text-rose-600 dark:hover:text-rose-400 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add View</span>
            </motion.button>

            {addViewMenuOpen && (
              <div className="absolute left-0 top-full mt-1.5 z-30 w-64 bg-white dark:bg-[#18181F] border border-slate-200 dark:border-zinc-700 rounded-xl shadow-lg p-2 space-y-1">
                <div className="flex items-center justify-between px-2 py-1 border-b border-slate-100 dark:border-zinc-800">
                  <span className="text-[11px] font-semibold text-slate-500 dark:text-zinc-400">
                    Workspace View Tabs
                  </span>
                  <button
                    type="button"
                    onClick={() => setAddViewMenuOpen(false)}
                    className="text-[11px] text-slate-400 hover:text-slate-700 dark:hover:text-zinc-200 cursor-pointer"
                  >
                    Close
                  </button>
                </div>
                {VIEW_TABS.filter((t) => t.id !== 'table').map((tab) => {
                  const enabled = workspace.enabledTabs.includes(tab.id);
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => handleToggleViewTab(tab.id)}
                      className="w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-left hover:bg-slate-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="text-rose-600">{TAB_ICONS[tab.id]}</span>
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-slate-900 dark:text-zinc-100">
                            {tab.label}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-zinc-400 truncate">
                            {tab.description}
                          </div>
                        </div>
                      </div>
                      {enabled && <Check className="w-4 h-4 text-rose-600 shrink-0" />}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Search & Dropdown Filter Bar */}
      <div className="bg-white dark:bg-[#131318] border border-slate-200 dark:border-zinc-800 rounded-xl p-3 flex flex-wrap items-center gap-2.5">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search tasks, notes, or assigned emails..."
            className="w-full pl-9 pr-3 py-1.5 rounded-lg bg-slate-50 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 text-xs text-slate-900 dark:text-zinc-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-rose-600"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Filter className="w-3.5 h-3.5 text-slate-400 hidden sm:block" />

          <select
            value={groupFilter}
            onChange={(e) => setGroupFilter(e.target.value)}
            aria-label="Filter by build stage"
            className="px-2.5 py-1.5 rounded-lg bg-slate-50 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 text-xs text-slate-700 dark:text-zinc-300 cursor-pointer"
          >
            <option value="all">All Stages</option>
            {groups.map((g) => (
              <option key={g.id} value={g.id}>
                {g.title}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Filter by status"
            className="px-2.5 py-1.5 rounded-lg bg-slate-50 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 text-xs text-slate-700 dark:text-zinc-300 cursor-pointer"
          >
            <option value="all">All Statuses</option>
            {TASK_STATUSES.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>

          <select
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value)}
            aria-label="Filter by priority"
            className="px-2.5 py-1.5 rounded-lg bg-slate-50 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 text-xs text-slate-700 dark:text-zinc-300 cursor-pointer"
          >
            <option value="all">All Priorities</option>
            {TASK_PRIORITIES.map((pr) => (
              <option key={pr} value={pr}>
                {pr}
              </option>
            ))}
          </select>

          <select
            value={assigneeFilter}
            onChange={(e) => setAssigneeFilter(e.target.value)}
            aria-label="Filter by member"
            className="px-2.5 py-1.5 rounded-lg bg-slate-50 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 text-xs text-slate-700 dark:text-zinc-300 cursor-pointer max-w-[170px]"
          >
            <option value="all">All Members</option>
            {teamRoster.map((m) => (
              <option key={m.uid} value={m.email}>
                {m.displayName} ({m.email})
              </option>
            ))}
          </select>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={clearFilters}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
              Reset
            </button>
          )}
        </div>
      </div>

      {/* Active View Content */}
      <div>
        {activeTab === 'table' && (
          <MainTableView
            workspaceId={workspace.id}
            workspaceName={workspace.name}
            groups={groups}
            tasks={filteredTasks}
            onOpenTaskDrawer={(task) => setDrawerTaskId(task.id)}
          />
        )}
        {activeTab === 'gantt' && (
          <GanttView
            groups={groups}
            tasks={filteredTasks}
            onOpenTaskDrawer={(task) => setDrawerTaskId(task.id)}
          />
        )}
        {activeTab === 'kanban' && (
          <KanbanView
            workspaceId={workspace.id}
            workspaceName={workspace.name}
            groups={groups}
            tasks={filteredTasks}
            onOpenTaskDrawer={(task) => setDrawerTaskId(task.id)}
          />
        )}
        {activeTab === 'cards' && (
          <TaskCardsView
            workspaceId={workspace.id}
            workspaceName={workspace.name}
            groups={groups}
            tasks={filteredTasks}
            onOpenTaskDrawer={(task) => setDrawerTaskId(task.id)}
          />
        )}
        {activeTab === 'calendar' && (
          <CalendarView
            tasks={filteredTasks}
            onOpenTaskDrawer={(task) => setDrawerTaskId(task.id)}
          />
        )}
      </div>

      {/* Task Chat & Activity Drawer */}
      <AnimatePresence>
        {drawerTask && (
          <TaskDrawerModal
            workspaceId={workspace.id}
            workspaceName={workspace.name}
            task={drawerTask}
            onClose={() => setDrawerTaskId(null)}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
