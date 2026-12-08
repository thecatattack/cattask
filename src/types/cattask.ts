export const TEAM_PASSKEY = 'FRC451';
export const ADMIN_PASSCODE = 'TCA451ADMIN';
export const BOOTSTRAPPED_ADMIN_EMAIL = 'evanfromthecatattack@gmail.com';
export const TEAM_ID = 'FRC451' as const;

export const LOGO_URL = `${import.meta.env.BASE_URL}assets/aistudio/Cat_Attack_Cathead_color_raster__1__ac07ef9a.png`;
export const APP_LOGO_URL = `${import.meta.env.BASE_URL}src/assets/images/cattask_app_logo_1796697084842.jpg`;

export type TaskStatus =
  | 'Not Started'
  | 'Working on It'
  | 'Stuck'
  | 'Ready for Review'
  | 'Done';

export type TaskPriority = 'Critical' | 'High' | 'Medium' | 'Low';

export type ViewTabId = 'table' | 'gantt' | 'kanban' | 'cards' | 'calendar';

export const TASK_STATUSES: TaskStatus[] = [
  'Not Started',
  'Working on It',
  'Stuck',
  'Ready for Review',
  'Done',
];

export const TASK_PRIORITIES: TaskPriority[] = [
  'Critical',
  'High',
  'Medium',
  'Low',
];

export const VIEW_TABS: { id: ViewTabId; label: string; description: string }[] = [
  { id: 'table', label: 'Main Table', description: 'Grouped monday.com task board' },
  { id: 'gantt', label: 'Gantt Chart', description: 'Timeline across build dates' },
  { id: 'kanban', label: 'Kanban Board', description: 'Columns organized by status' },
  { id: 'cards', label: 'Task Cards', description: 'Visual card grid for quick scanning' },
  { id: 'calendar', label: 'Calendar', description: 'Monthly due-date schedule' },
];

export const DEFAULT_BUILD_STAGES: { title: string; color: string }[] = [
  { title: 'Design', color: '#E11D48' },
  { title: 'Machining', color: '#F59E0B' },
  { title: 'Assembly', color: '#0EA5E9' },
  { title: 'Testing', color: '#10B981' },
];

export const GROUP_COLORS: string[] = [
  '#E11D48',
  '#F59E0B',
  '#0EA5E9',
  '#10B981',
  '#8B5CF6',
  '#EC4899',
];

export const STATUS_STYLES: Record<
  TaskStatus,
  { bg: string; hover: string; text: string; dot: string }
> = {
  'Not Started': {
    bg: 'bg-zinc-600 dark:bg-zinc-700',
    hover: 'hover:bg-zinc-700 dark:hover:bg-zinc-600',
    text: 'text-white',
    dot: '#71717A',
  },
  'Working on It': {
    bg: 'bg-amber-500',
    hover: 'hover:bg-amber-600',
    text: 'text-zinc-950',
    dot: '#F59E0B',
  },
  Stuck: {
    bg: 'bg-rose-600',
    hover: 'hover:bg-rose-700',
    text: 'text-white',
    dot: '#E11D48',
  },
  'Ready for Review': {
    bg: 'bg-sky-500',
    hover: 'hover:bg-sky-600',
    text: 'text-white',
    dot: '#0EA5E9',
  },
  Done: {
    bg: 'bg-emerald-600',
    hover: 'hover:bg-emerald-700',
    text: 'text-white',
    dot: '#10B981',
  },
};

export const PRIORITY_STYLES: Record<
  TaskPriority,
  { bg: string; hover: string; text: string }
> = {
  Critical: {
    bg: 'bg-red-700',
    hover: 'hover:bg-red-800',
    text: 'text-white',
  },
  High: {
    bg: 'bg-orange-600',
    hover: 'hover:bg-orange-700',
    text: 'text-white',
  },
  Medium: {
    bg: 'bg-indigo-600',
    hover: 'hover:bg-indigo-700',
    text: 'text-white',
  },
  Low: {
    bg: 'bg-slate-500 dark:bg-zinc-600',
    hover: 'hover:bg-slate-600 dark:hover:bg-zinc-500',
    text: 'text-white',
  },
};

export interface UserAccount {
  uid: string;
  displayName: string;
  email: string;
  photoURL: string;
  passkeyVerified: boolean;
  status: 'active' | 'removed';
  defaultTheme: 'dark' | 'light';
  defaultView: ViewTabId;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface TeamRosterMember {
  uid: string;
  displayName: string;
  email: string;
  photoURL: string;
  passkey: string;
  status: 'active' | 'removed';
  joinedAt?: unknown;
  updatedAt?: unknown;
}

export interface Workspace {
  id: string;
  teamId: 'FRC451';
  name: string;
  description: string;
  enabledTabs: ViewTabId[];
  createdByUid: string;
  createdByEmail: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface TaskGroup {
  id: string;
  teamId: 'FRC451';
  workspaceId: string;
  title: string;
  color: string;
  orderIndex: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface TaskItem {
  id: string;
  teamId: 'FRC451';
  workspaceId: string;
  groupId: string;
  title: string;
  supervisorEmail: string;
  assignedEmails: string[];
  startDate: string;
  dueDate: string;
  status: TaskStatus;
  priority: TaskPriority;
  notes: string;
  orderIndex: number;
  createdByUid: string;
  createdByEmail: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface TaskMessage {
  id: string;
  teamId: 'FRC451';
  workspaceId: string;
  taskId: string;
  authorUid: string;
  authorName: string;
  authorEmail: string;
  text: string;
  createdAt?: unknown;
}

export interface TaskActivity {
  id: string;
  teamId: 'FRC451';
  workspaceId: string;
  taskId: string;
  actorUid: string;
  actorName: string;
  actorEmail: string;
  action: string;
  details: string;
  createdAt?: unknown;
}

export interface UserActivity {
  id: string;
  actorUid: string;
  workspaceId: string;
  workspaceName: string;
  taskId: string;
  taskTitle: string;
  action: string;
  details: string;
  createdAt?: unknown;
}

export function clampString(val: string, maxLen: number): string {
  return val.trim().slice(0, maxLen);
}

export function formatShortDate(isoDate: string): string {
  if (!isoDate) return '—';
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  const date = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
  if (Number.isNaN(date.getTime())) return isoDate;
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export function formatTimestamp(ts: unknown): string {
  if (!ts) return 'Just now';
  if (typeof ts === 'object' && ts !== null && 'toDate' in ts && typeof (ts as { toDate: () => Date }).toDate === 'function') {
    const d = (ts as { toDate: () => Date }).toDate();
    return d.toLocaleString('en-US', {
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    });
  }
  return 'Just now';
}
