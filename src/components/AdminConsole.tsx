import React, { useEffect, useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  KeyRound,
  RotateCcw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  UserX,
} from 'lucide-react';
import {
  collection,
  doc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  writeBatch,
} from 'firebase/firestore';
import { useApp } from '../context/AppContext';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  ADMIN_PASSCODE,
  BOOTSTRAPPED_ADMIN_EMAIL,
  clampString,
  formatTimestamp,
  TEAM_PASSKEY,
  UserAccount,
} from '../types/cattask';

export function AdminConsole() {
  const { userAccount, isAdmin, pushToast } = useApp();

  const [consoleUnlocked, setConsoleUnlocked] = useState<boolean>(() => {
    try {
      return sessionStorage.getItem('cattask_admin_unlocked') === 'true';
    } catch {
      return false;
    }
  });
  const [passcodeInput, setPasscodeInput] = useState('');
  const [passcodeError, setPasscodeError] = useState<string | null>(null);
  const [unlocking, setUnlocking] = useState(false);

  const [accounts, setAccounts] = useState<UserAccount[]>([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState('');

  const handleUnlockAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasscodeError(null);
    if (passcodeInput.trim() !== ADMIN_PASSCODE) {
      setPasscodeError('Incorrect admin passcode.');
      return;
    }
    if (!userAccount) return;

    setUnlocking(true);
    try {
      // Ensure verified admin grant document exists in Firestore for rule checks
      await setDoc(doc(db, 'admins', userAccount.uid), {
        uid: userAccount.uid,
        email: clampString(userAccount.email, 150),
        passcode: ADMIN_PASSCODE,
        grantedAt: serverTimestamp(),
      });
      try {
        sessionStorage.setItem('cattask_admin_unlocked', 'true');
      } catch {
        // Ignore
      }
      setConsoleUnlocked(true);
      setPasscodeInput('');
      pushToast('Admin Console unlocked.', 'success');
    } catch (error) {
      handleFirestoreError(
        error,
        OperationType.CREATE,
        `admins/${userAccount.uid}`
      );
    } finally {
      setUnlocking(false);
    }
  };

  useEffect(() => {
    if (!consoleUnlocked || !isAdmin) return;
    setLoading(true);
    const q = query(collection(db, 'users'), limit(200));
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list = snap.docs
          .map((d) => d.data() as UserAccount)
          .sort((a, b) => a.displayName.localeCompare(b.displayName));
        setAccounts(list);
        setLoading(false);
      },
      (error) => {
        setLoading(false);
        handleFirestoreError(error, OperationType.LIST, 'users');
      }
    );
    return unsub;
  }, [consoleUnlocked, isAdmin]);

  const filteredAccounts = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return accounts;
    return accounts.filter(
      (a) =>
        a.displayName.toLowerCase().includes(q) ||
        a.email.toLowerCase().includes(q)
    );
  }, [accounts, search]);

  const handleRemoveFromApp = async (target: UserAccount) => {
    if (target.email === BOOTSTRAPPED_ADMIN_EMAIL) {
      pushToast('Primary team owner account cannot be removed.', 'error');
      return;
    }
    if (target.uid === userAccount?.uid) {
      pushToast('You cannot remove your own currently signed-in account.', 'error');
      return;
    }

    const batch = writeBatch(db);
    batch.update(doc(db, 'users', target.uid), {
      status: 'removed',
      updatedAt: serverTimestamp(),
    });
    batch.delete(doc(db, 'teamRoster', target.uid));
    batch.delete(doc(db, 'admins', target.uid));

    try {
      await batch.commit();
      pushToast(`Removed ${target.email} from CatTask.`, 'info');
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `users/${target.uid}`);
    }
  };

  const handleRestoreAccount = async (target: UserAccount) => {
    const batch = writeBatch(db);
    batch.update(doc(db, 'users', target.uid), {
      status: 'active',
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'teamRoster', target.uid), {
      uid: target.uid,
      displayName: clampString(target.displayName, 100),
      email: clampString(target.email, 150),
      photoURL: clampString(target.photoURL || '', 500),
      passkey: TEAM_PASSKEY,
      status: 'active',
      joinedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    try {
      await batch.commit();
      pushToast(`Restored access for ${target.email}.`, 'success');
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `users/${target.uid}`);
    }
  };

  const handlePurgeRecord = async (target: UserAccount) => {
    if (target.email === BOOTSTRAPPED_ADMIN_EMAIL || target.uid === userAccount?.uid) {
      pushToast('Cannot permanently delete primary or active self account.', 'error');
      return;
    }
    const batch = writeBatch(db);
    batch.delete(doc(db, 'users', target.uid));
    batch.delete(doc(db, 'teamRoster', target.uid));
    batch.delete(doc(db, 'admins', target.uid));

    try {
      await batch.commit();
      pushToast(`Deleted backend record for ${target.email}.`, 'info');
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `users/${target.uid}`);
    }
  };

  if (!consoleUnlocked || !isAdmin) {
    return (
      <div className="max-w-md mx-auto px-4 py-16">
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-white dark:bg-[#131318] border border-slate-200 dark:border-zinc-800 rounded-2xl p-6 sm:p-8 space-y-5"
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-rose-600/15 text-rose-600 flex items-center justify-center shrink-0">
              <ShieldAlert className="w-5 h-5" />
            </div>
            <div>
              <h1 className="font-display text-xl font-bold text-slate-900 dark:text-white">
                Admin Console
              </h1>
              <p className="text-xs text-slate-500 dark:text-zinc-400">
                Enter the FRC #451 admin passcode to manage user accounts.
              </p>
            </div>
          </div>

          <form onSubmit={handleUnlockAdmin} className="space-y-4">
            <div>
              <label
                htmlFor="admin-passcode"
                className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 mb-1.5"
              >
                Admin Code
              </label>
              <div className="relative">
                <KeyRound className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="admin-passcode"
                  type="password"
                  required
                  value={passcodeInput}
                  onChange={(e) => setPasscodeInput(e.target.value)}
                  placeholder="Enter admin code"
                  className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-zinc-900 border border-slate-300 dark:border-zinc-700 text-sm text-slate-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-rose-600"
                />
              </div>
            </div>

            {passcodeError && (
              <p className="text-xs font-medium text-rose-600 dark:text-rose-400">
                {passcodeError}
              </p>
            )}

            <motion.button
              whileTap={{ scale: 0.97 }}
              type="submit"
              disabled={unlocking || !passcodeInput.trim()}
              className="w-full py-2.5 px-4 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <ShieldCheck className="w-4 h-4" />
              <span>{unlocking ? 'Verifying...' : 'Unlock Admin Console'}</span>
            </motion.button>
          </form>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-200 dark:border-zinc-800 pb-5">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
            Admin Console
          </h1>
          <p className="text-sm text-slate-600 dark:text-zinc-400 mt-1">
            View all registered CatTask accounts and remove or restore team access.
          </p>
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search accounts by name or email..."
            className="w-full pl-9 pr-3 py-2 rounded-xl bg-white dark:bg-[#131318] border border-slate-200 dark:border-zinc-800 text-xs text-slate-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-rose-600"
          />
        </div>
      </div>

      <div className="bg-white dark:bg-[#131318] border border-slate-200 dark:border-zinc-800 rounded-xl overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-sm text-slate-500">
            Loading accounts...
          </div>
        ) : filteredAccounts.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            No matching accounts found.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[700px] text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-zinc-800 text-xs font-semibold text-slate-500 dark:text-zinc-400 bg-slate-50/70 dark:bg-zinc-900/50">
                  <th className="py-3 px-4">Member</th>
                  <th className="py-3 px-4">Google Email</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Updated</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-zinc-800 text-sm">
                {filteredAccounts.map((acc) => {
                  const isProtected =
                    acc.email === BOOTSTRAPPED_ADMIN_EMAIL ||
                    acc.uid === userAccount?.uid;
                  return (
                    <tr
                      key={acc.uid}
                      className="hover:bg-slate-50/60 dark:hover:bg-zinc-900/40"
                    >
                      <td className="py-3 px-4 font-semibold text-slate-900 dark:text-zinc-100">
                        {acc.displayName}
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-600 dark:text-zinc-400">
                        {acc.email}
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`text-xs font-semibold ${
                            acc.status === 'active'
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : 'text-rose-600 dark:text-rose-400'
                          }`}
                        >
                          {acc.status === 'active' ? 'Active' : 'Removed'}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-xs font-mono-tabular text-slate-500 dark:text-zinc-400">
                        {formatTimestamp(acc.updatedAt)}
                      </td>
                      <td className="py-3 px-4 text-right">
                        {isProtected ? (
                          <span className="text-xs text-slate-400 dark:text-zinc-500">
                            Protected Admin
                          </span>
                        ) : (
                          <div className="inline-flex items-center gap-2">
                            {acc.status === 'active' ? (
                              <motion.button
                                whileTap={{ scale: 0.95 }}
                                type="button"
                                onClick={() => handleRemoveFromApp(acc)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-rose-600/15 text-rose-600 dark:text-rose-400 hover:bg-rose-600 hover:text-white text-xs font-semibold transition-colors cursor-pointer"
                              >
                                <UserX className="w-3.5 h-3.5" />
                                Remove
                              </motion.button>
                            ) : (
                              <>
                                <motion.button
                                  whileTap={{ scale: 0.95 }}
                                  type="button"
                                  onClick={() => handleRestoreAccount(acc)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600/15 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-600 hover:text-white text-xs font-semibold transition-colors cursor-pointer"
                                >
                                  <RotateCcw className="w-3.5 h-3.5" />
                                  Restore
                                </motion.button>
                                <motion.button
                                  whileTap={{ scale: 0.95 }}
                                  type="button"
                                  onClick={() => handlePurgeRecord(acc)}
                                  title="Delete account record"
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-zinc-700 text-slate-600 dark:text-zinc-300 hover:border-rose-500 hover:text-rose-600 text-xs font-semibold transition-colors cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                  Delete
                                </motion.button>
                              </>
                            )}
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
