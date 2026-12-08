import React, { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { Activity, Save, User as UserIcon } from 'lucide-react';
import {
  collection,
  doc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  where,
  writeBatch,
} from 'firebase/firestore';
import { useApp } from '../context/AppContext';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  clampString,
  formatTimestamp,
  UserActivity,
  VIEW_TABS,
  ViewTabId,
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

export function AccountPage() {
  const { userAccount, isAdmin, setThemeMode, navigate, pushToast } = useApp();

  const [displayName, setDisplayName] = useState(userAccount?.displayName || '');
  const [defaultTheme, setDefaultTheme] = useState<'dark' | 'light'>(
    userAccount?.defaultTheme || 'dark'
  );
  const [defaultView, setDefaultView] = useState<ViewTabId>(
    userAccount?.defaultView || 'table'
  );
  const [saving, setSaving] = useState(false);
  const [activities, setActivities] = useState<UserActivity[]>([]);
  const [loadingLog, setLoadingLog] = useState(true);

  useEffect(() => {
    if (!userAccount) return;
    setDisplayName(userAccount.displayName);
    setDefaultTheme(userAccount.defaultTheme);
    setDefaultView(userAccount.defaultView);
  }, [userAccount]);

  useEffect(() => {
    if (!userAccount) return;
    const path = `users/${userAccount.uid}/activity`;
    const q = query(
      collection(db, path),
      where('actorUid', '==', userAccount.uid),
      limit(60)
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list = snap.docs
          .map((d) => ({
            id: d.id,
            ...(d.data() as Omit<UserActivity, 'id'>),
          }))
          .sort(
            (a, b) =>
              getTimestampMillis(b.createdAt) - getTimestampMillis(a.createdAt)
          );
        setActivities(list);
        setLoadingLog(false);
      },
      (error) => {
        setLoadingLog(false);
        handleFirestoreError(error, OperationType.LIST, path);
      }
    );
    return unsub;
  }, [userAccount]);

  if (!userAccount) return null;

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = clampString(displayName, 100);
    if (!cleanName) return;

    setSaving(true);
    try {
      const batch = writeBatch(db);
      batch.update(doc(db, 'users', userAccount.uid), {
        displayName: cleanName,
        defaultTheme,
        defaultView,
        updatedAt: serverTimestamp(),
      });
      batch.update(doc(db, 'teamRoster', userAccount.uid), {
        displayName: cleanName,
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
      setThemeMode(defaultTheme);
      pushToast('Account preferences saved.', 'success');
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `users/${userAccount.uid}`);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
          My Account
        </h1>
        <p className="text-sm text-slate-600 dark:text-zinc-400 mt-1">
          Manage your profile, app defaults, and view your recent CatTask activity.
        </p>
      </div>

      {/* Profile & Defaults Card */}
      <form
        onSubmit={handleSaveProfile}
        className="bg-white dark:bg-[#131318] border border-slate-200 dark:border-zinc-800 rounded-xl p-6 space-y-6"
      >
        <div className="flex flex-wrap items-center gap-4 pb-5 border-b border-slate-200 dark:border-zinc-800">
          {userAccount.photoURL ? (
            <img
              src={userAccount.photoURL}
              alt={userAccount.displayName}
              referrerPolicy="no-referrer"
              className="w-14 h-14 rounded-xl object-cover border border-slate-200 dark:border-zinc-700"
            />
          ) : (
            <div className="w-14 h-14 rounded-xl bg-rose-600/15 text-rose-600 flex items-center justify-center">
              <UserIcon className="w-7 h-7" />
            </div>
          )}
          <div className="min-w-0">
            <div className="font-display text-lg font-bold text-slate-900 dark:text-white truncate">
              {userAccount.displayName}
            </div>
            <div className="text-xs text-slate-500 dark:text-zinc-400">
              <span>{userAccount.email}</span>
              <span className="mx-1.5">·</span>
              <span className="font-semibold text-rose-600 dark:text-rose-400">
                {isAdmin ? 'Team Admin' : 'Team Member'}
              </span>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label
              htmlFor="account-name"
              className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 mb-1.5"
            >
              Display Name
            </label>
            <input
              id="account-name"
              type="text"
              required
              maxLength={100}
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-zinc-900 border border-slate-300 dark:border-zinc-700 text-sm text-slate-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-rose-600"
            />
          </div>

          <div>
            <label
              htmlFor="account-theme"
              className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 mb-1.5"
            >
              Default Theme
            </label>
            <select
              id="account-theme"
              value={defaultTheme}
              onChange={(e) =>
                setDefaultTheme(e.target.value as 'dark' | 'light')
              }
              className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-zinc-900 border border-slate-300 dark:border-zinc-700 text-sm text-slate-900 dark:text-zinc-100 cursor-pointer"
            >
              <option value="dark">Dark Mode (Default)</option>
              <option value="light">Light Mode</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="account-view"
              className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 mb-1.5"
            >
              Default Workspace View
            </label>
            <select
              id="account-view"
              value={defaultView}
              onChange={(e) => setDefaultView(e.target.value as ViewTabId)}
              className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-zinc-900 border border-slate-300 dark:border-zinc-700 text-sm text-slate-900 dark:text-zinc-100 cursor-pointer"
            >
              {VIEW_TABS.map((tab) => (
                <option key={tab.id} value={tab.id}>
                  {tab.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex justify-end">
          <motion.button
            whileTap={{ scale: 0.97 }}
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white text-sm font-semibold cursor-pointer"
          >
            <Save className="w-4 h-4" />
            <span>{saving ? 'Saving...' : 'Save Preferences'}</span>
          </motion.button>
        </div>
      </form>

      {/* Personal Activity Log */}
      <section className="bg-white dark:bg-[#131318] border border-slate-200 dark:border-zinc-800 rounded-xl p-6 space-y-4">
        <div className="flex items-center gap-2">
          <Activity className="w-4 h-4 text-rose-600" />
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
            Your Activity Log
          </h2>
        </div>

        {loadingLog ? (
          <div className="h-28 rounded-lg bg-slate-100 dark:bg-zinc-900 animate-pulse" />
        ) : activities.length === 0 ? (
          <p className="text-sm text-slate-500 dark:text-zinc-400">
            No recent activity recorded yet. Create or update tasks in a workspace to see your log here.
          </p>
        ) : (
          <div className="divide-y divide-slate-200 dark:divide-zinc-800">
            {activities.map((act) => (
              <div
                key={act.id}
                className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-slate-900 dark:text-zinc-100">
                    {act.action}
                    <span className="font-normal text-slate-500 dark:text-zinc-400">
                      {' · '}
                      {act.details}
                    </span>
                  </div>
                  <div className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5">
                    <button
                      type="button"
                      onClick={() => navigate(`#/workspace/${act.workspaceId}`)}
                      className="text-rose-600 dark:text-rose-400 hover:underline cursor-pointer"
                    >
                      {act.workspaceName}
                    </button>
                    {act.taskTitle && (
                      <>
                        <span className="mx-1.5">/</span>
                        <span>{act.taskTitle}</span>
                      </>
                    )}
                  </div>
                </div>
                <span className="text-xs font-mono-tabular text-slate-500 dark:text-zinc-400 shrink-0">
                  {formatTimestamp(act.createdAt)}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
