/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { AnimatePresence, motion } from 'motion/react';
import { X } from 'lucide-react';
import { AppProvider, useApp } from './context/AppContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { PasskeyGate } from './components/PasskeyGate';
import { TopNav } from './components/TopNav';
import { WorkspacesHub } from './components/WorkspacesHub';
import { WorkspaceView } from './components/WorkspaceView';
import { AccountPage } from './components/AccountPage';
import { AdminConsole } from './components/AdminConsole';
import { LOGO_URL } from './types/cattask';

function ToastShelf() {
  const { toasts, dismissToast } = useApp();

  return (
    <div className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 max-w-sm pointer-events-none">
      <AnimatePresence>
        {toasts.map((toast) => (
          <motion.div
            key={toast.id}
            initial={{ opacity: 0, y: 12, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.96 }}
            transition={{ duration: 0.16 }}
            className={`pointer-events-auto flex items-center justify-between gap-3 px-4 py-2.5 rounded-xl border text-xs font-medium shadow-lg ${
              toast.tone === 'error'
                ? 'bg-rose-600 text-white border-rose-500'
                : toast.tone === 'success'
                  ? 'bg-zinc-900 dark:bg-zinc-900 text-white border-emerald-500/60'
                  : 'bg-white dark:bg-zinc-900 text-slate-900 dark:text-zinc-100 border-slate-200 dark:border-zinc-700'
            }`}
          >
            <span>{toast.message}</span>
            <button
              type="button"
              onClick={() => dismissToast(toast.id)}
              aria-label="Dismiss notification"
              className="opacity-70 hover:opacity-100 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}

function CatTaskShell() {
  const { authReady, isUnlocked, route } = useApp();

  if (!authReady) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-3 bg-slate-50 dark:bg-[#09090B]">
        <img
          src={LOGO_URL}
          alt="Cat Attack"
          referrerPolicy="no-referrer"
          className="w-14 h-14 object-contain animate-pulse"
        />
        <p className="text-xs font-medium text-slate-500 dark:text-zinc-400">
          Loading CatTask...
        </p>
      </div>
    );
  }

  if (!isUnlocked) {
    return (
      <>
        <PasskeyGate />
        <ToastShelf />
      </>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-[#09090B] text-slate-900 dark:text-zinc-100">
      <TopNav />
      <main className="flex-1">
        {route.page === 'workspaces' && <WorkspacesHub />}
        {route.page === 'workspace' && route.workspaceId && (
          <WorkspaceView workspaceId={route.workspaceId} />
        )}
        {route.page === 'account' && <AccountPage />}
        {route.page === 'admin' && <AdminConsole />}
      </main>
      <ToastShelf />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppProvider>
        <CatTaskShell />
      </AppProvider>
    </ErrorBoundary>
  );
}
