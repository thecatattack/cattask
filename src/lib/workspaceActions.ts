import {
  collection,
  deleteDoc,
  doc,
  serverTimestamp,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import {
  clampString,
  DEFAULT_BUILD_STAGES,
  GROUP_COLORS,
  TaskItem,
  TaskPriority,
  TaskStatus,
  TEAM_ID,
  UserAccount,
  ViewTabId,
} from '../types/cattask';

export async function createWorkspaceWithBuildStages(params: {
  name: string;
  description: string;
  user: UserAccount;
  defaultView?: ViewTabId;
  includeSampleTasks?: boolean;
}): Promise<string> {
  const workspaceRef = doc(collection(db, 'workspaces'));
  const workspaceId = workspaceRef.id;
  const cleanName = clampString(params.name, 80) || 'Untitled Workspace';
  const cleanDesc = clampString(params.description, 300);

  const initialTabs: ViewTabId[] =
    params.defaultView && params.defaultView !== 'table'
      ? ['table', params.defaultView]
      : ['table'];

  const batch = writeBatch(db);
  batch.set(workspaceRef, {
    teamId: TEAM_ID,
    name: cleanName,
    description: cleanDesc,
    enabledTabs: initialTabs,
    createdByUid: params.user.uid,
    createdByEmail: clampString(params.user.email, 150),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  const groupIds: string[] = [];
  DEFAULT_BUILD_STAGES.forEach((stage, index) => {
    const groupRef = doc(collection(db, 'workspaces', workspaceId, 'groups'));
    groupIds.push(groupRef.id);
    batch.set(groupRef, {
      teamId: TEAM_ID,
      workspaceId,
      title: stage.title,
      color: stage.color,
      orderIndex: index,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  });

  if (params.includeSampleTasks) {
    const today = new Date();
    const offsetDate = (days: number) => {
      const d = new Date(today);
      d.setDate(d.getDate() + days);
      return d.toISOString().slice(0, 10);
    };

    const samples: {
      groupIdx: number;
      title: string;
      status: TaskStatus;
      priority: TaskPriority;
      startOffset: number;
      dueOffset: number;
      notes: string;
    }[] = [
      {
        groupIdx: 0,
        title: 'Finalize Swerve Drivetrain CAD & Bumper Mounts',
        status: 'Working on It',
        priority: 'Critical',
        startOffset: -2,
        dueOffset: 3,
        notes: 'Verify clearance around battery box and swerve module bevel gears before releasing CAM.',
      },
      {
        groupIdx: 1,
        title: 'CNC Mill Intake Side Plates (6061 Aluminum)',
        status: 'Ready for Review',
        priority: 'High',
        startOffset: 1,
        dueOffset: 5,
        notes: 'Stock: 0.125" 6061-T6 sheet. Check bearing bore tolerances (+0.001 / -0.000).',
      },
      {
        groupIdx: 2,
        title: 'Wire PDH, RoboRIO 2.0 & CANivore Backbone',
        status: 'Not Started',
        priority: 'High',
        startOffset: 4,
        dueOffset: 9,
        notes: 'Order spare 40A breakers and Anderson Powerpoles if bin stock drops below 20.',
      },
      {
        groupIdx: 3,
        title: 'Tune Auto-Align Vision & Odometry Feedforward',
        status: 'Stuck',
        priority: 'Medium',
        startOffset: 6,
        dueOffset: 12,
        notes: 'Waiting on camera mount bracket from Machining before calibrating Limelight pitch.',
      },
    ];

    samples.forEach((s, idx) => {
      const taskRef = doc(collection(db, 'workspaces', workspaceId, 'tasks'));
      batch.set(taskRef, {
        teamId: TEAM_ID,
        workspaceId,
        groupId: groupIds[s.groupIdx],
        title: s.title,
        supervisorEmail: clampString(params.user.email, 150),
        assignedEmails: [clampString(params.user.email, 150)],
        startDate: offsetDate(s.startOffset),
        dueDate: offsetDate(s.dueOffset),
        status: s.status,
        priority: s.priority,
        notes: s.notes,
        orderIndex: idx,
        createdByUid: params.user.uid,
        createdByEmail: clampString(params.user.email, 150),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });
  }

  try {
    await batch.commit();
    return workspaceId;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `workspaces/${workspaceId}`);
  }
}

export async function addTaskGroup(params: {
  workspaceId: string;
  title: string;
  orderIndex: number;
}) {
  const groupRef = doc(collection(db, 'workspaces', params.workspaceId, 'groups'));
  const color = GROUP_COLORS[params.orderIndex % GROUP_COLORS.length];
  const batch = writeBatch(db);
  batch.set(groupRef, {
    teamId: TEAM_ID,
    workspaceId: params.workspaceId,
    title: clampString(params.title, 60) || 'New Group',
    color,
    orderIndex: params.orderIndex,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.CREATE,
      `workspaces/${params.workspaceId}/groups/${groupRef.id}`
    );
  }
}

export async function renameTaskGroup(params: {
  workspaceId: string;
  groupId: string;
  title: string;
}) {
  const ref = doc(db, 'workspaces', params.workspaceId, 'groups', params.groupId);
  try {
    await updateDoc(ref, {
      title: clampString(params.title, 60) || 'Untitled Group',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.UPDATE,
      `workspaces/${params.workspaceId}/groups/${params.groupId}`
    );
  }
}

export async function createTaskWithLog(params: {
  workspaceId: string;
  workspaceName: string;
  groupId: string;
  title: string;
  orderIndex: number;
  user: UserAccount;
  status?: TaskStatus;
  priority?: TaskPriority;
  startDate?: string;
  dueDate?: string;
}) {
  const taskRef = doc(collection(db, 'workspaces', params.workspaceId, 'tasks'));
  const taskActivityRef = doc(
    collection(db, 'workspaces', params.workspaceId, 'tasks', taskRef.id, 'activity')
  );
  const userActivityRef = doc(collection(db, 'users', params.user.uid, 'activity'));

  const cleanTitle = clampString(params.title, 160);
  if (!cleanTitle) return;

  const todayStr = new Date().toISOString().slice(0, 10);
  const batch = writeBatch(db);

  batch.set(taskRef, {
    teamId: TEAM_ID,
    workspaceId: params.workspaceId,
    groupId: params.groupId,
    title: cleanTitle,
    supervisorEmail: '',
    assignedEmails: [],
    startDate: params.startDate ?? todayStr,
    dueDate: params.dueDate ?? '',
    status: params.status ?? 'Not Started',
    priority: params.priority ?? 'Medium',
    notes: '',
    orderIndex: params.orderIndex,
    createdByUid: params.user.uid,
    createdByEmail: clampString(params.user.email, 150),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(taskActivityRef, {
    teamId: TEAM_ID,
    workspaceId: params.workspaceId,
    taskId: taskRef.id,
    actorUid: params.user.uid,
    actorName: clampString(params.user.displayName, 100),
    actorEmail: clampString(params.user.email, 150),
    action: 'Task Created',
    details: clampString(`Created "${cleanTitle}"`, 400),
    createdAt: serverTimestamp(),
  });

  batch.set(userActivityRef, {
    actorUid: params.user.uid,
    workspaceId: params.workspaceId,
    workspaceName: clampString(params.workspaceName, 80),
    taskId: taskRef.id,
    taskTitle: cleanTitle,
    action: 'Task Created',
    details: clampString(`Added task "${cleanTitle}"`, 400),
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.CREATE,
      `workspaces/${params.workspaceId}/tasks/${taskRef.id}`
    );
  }
}

export async function updateTaskWithLog(params: {
  workspaceId: string;
  workspaceName: string;
  task: TaskItem;
  patch: Partial<
    Pick<
      TaskItem,
      | 'title'
      | 'groupId'
      | 'supervisorEmail'
      | 'assignedEmails'
      | 'startDate'
      | 'dueDate'
      | 'status'
      | 'priority'
      | 'notes'
      | 'orderIndex'
    >
  >;
  user: UserAccount;
  actionLabel: string;
  details: string;
}) {
  const taskRef = doc(db, 'workspaces', params.workspaceId, 'tasks', params.task.id);
  const taskActivityRef = doc(
    collection(db, 'workspaces', params.workspaceId, 'tasks', params.task.id, 'activity')
  );
  const userActivityRef = doc(collection(db, 'users', params.user.uid, 'activity'));

  const sanitizedPatch: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };

  if (params.patch.title !== undefined) {
    sanitizedPatch.title = clampString(params.patch.title, 160) || params.task.title;
  }
  if (params.patch.groupId !== undefined) {
    sanitizedPatch.groupId = params.patch.groupId;
  }
  if (params.patch.supervisorEmail !== undefined) {
    sanitizedPatch.supervisorEmail = clampString(params.patch.supervisorEmail, 150);
  }
  if (params.patch.assignedEmails !== undefined) {
    sanitizedPatch.assignedEmails = params.patch.assignedEmails
      .slice(0, 15)
      .map((e) => clampString(e, 150))
      .filter(Boolean);
  }
  if (params.patch.startDate !== undefined) {
    sanitizedPatch.startDate = clampString(params.patch.startDate, 20);
  }
  if (params.patch.dueDate !== undefined) {
    sanitizedPatch.dueDate = clampString(params.patch.dueDate, 20);
  }
  if (params.patch.status !== undefined) {
    sanitizedPatch.status = params.patch.status;
  }
  if (params.patch.priority !== undefined) {
    sanitizedPatch.priority = params.patch.priority;
  }
  if (params.patch.notes !== undefined) {
    sanitizedPatch.notes = params.patch.notes.slice(0, 4000);
  }
  if (params.patch.orderIndex !== undefined) {
    sanitizedPatch.orderIndex = params.patch.orderIndex;
  }

  const batch = writeBatch(db);
  batch.update(taskRef, sanitizedPatch);

  batch.set(taskActivityRef, {
    teamId: TEAM_ID,
    workspaceId: params.workspaceId,
    taskId: params.task.id,
    actorUid: params.user.uid,
    actorName: clampString(params.user.displayName, 100),
    actorEmail: clampString(params.user.email, 150),
    action: clampString(params.actionLabel, 80),
    details: clampString(params.details, 400),
    createdAt: serverTimestamp(),
  });

  batch.set(userActivityRef, {
    actorUid: params.user.uid,
    workspaceId: params.workspaceId,
    workspaceName: clampString(params.workspaceName, 80),
    taskId: params.task.id,
    taskTitle: clampString((sanitizedPatch.title as string) || params.task.title, 160),
    action: clampString(params.actionLabel, 80),
    details: clampString(params.details, 400),
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.UPDATE,
      `workspaces/${params.workspaceId}/tasks/${params.task.id}`
    );
  }
}

export async function deleteTaskItem(workspaceId: string, taskId: string) {
  try {
    await deleteDoc(doc(db, 'workspaces', workspaceId, 'tasks', taskId));
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.DELETE,
      `workspaces/${workspaceId}/tasks/${taskId}`
    );
  }
}

export async function postTaskMessage(params: {
  workspaceId: string;
  workspaceName: string;
  task: TaskItem;
  text: string;
  user: UserAccount;
}) {
  const cleanText = clampString(params.text, 2000);
  if (!cleanText) return;

  const msgRef = doc(
    collection(db, 'workspaces', params.workspaceId, 'tasks', params.task.id, 'messages')
  );
  const taskActivityRef = doc(
    collection(db, 'workspaces', params.workspaceId, 'tasks', params.task.id, 'activity')
  );
  const userActivityRef = doc(collection(db, 'users', params.user.uid, 'activity'));

  const batch = writeBatch(db);
  batch.set(msgRef, {
    teamId: TEAM_ID,
    workspaceId: params.workspaceId,
    taskId: params.task.id,
    authorUid: params.user.uid,
    authorName: clampString(params.user.displayName, 100),
    authorEmail: clampString(params.user.email, 150),
    text: cleanText,
    createdAt: serverTimestamp(),
  });

  batch.set(taskActivityRef, {
    teamId: TEAM_ID,
    workspaceId: params.workspaceId,
    taskId: params.task.id,
    actorUid: params.user.uid,
    actorName: clampString(params.user.displayName, 100),
    actorEmail: clampString(params.user.email, 150),
    action: 'Posted Comment',
    details: clampString(cleanText, 400),
    createdAt: serverTimestamp(),
  });

  batch.set(userActivityRef, {
    actorUid: params.user.uid,
    workspaceId: params.workspaceId,
    workspaceName: clampString(params.workspaceName, 80),
    taskId: params.task.id,
    taskTitle: clampString(params.task.title, 160),
    action: 'Posted Comment',
    details: clampString(`Commented on "${params.task.title}"`, 400),
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.CREATE,
      `workspaces/${params.workspaceId}/tasks/${params.task.id}/messages/${msgRef.id}`
    );
  }
}

export async function updateWorkspaceTabs(
  workspaceId: string,
  enabledTabs: ViewTabId[]
) {
  const uniqueTabs: ViewTabId[] = Array.from(
    new Set(['table', ...enabledTabs])
  ) as ViewTabId[];
  try {
    await updateDoc(doc(db, 'workspaces', workspaceId), {
      enabledTabs: uniqueTabs,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.UPDATE,
      `workspaces/${workspaceId}`
    );
  }
}

export async function deleteWorkspaceDoc(workspaceId: string) {
  try {
    await deleteDoc(doc(db, 'workspaces', workspaceId));
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.DELETE,
      `workspaces/${workspaceId}`
    );
  }
}
