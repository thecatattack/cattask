import React from 'react';
import { motion } from 'motion/react';
import { LogOut, Moon, Shield, Sun, User as UserIcon } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { APP_LOGO_URL } from '../types/cattask';

export function TopNav() {
  const {
    route,
    navigate,
    theme,
    toggleTheme,
    userAccount,
    firebaseUser,
    logout,
  } = useApp();

  const displayName =
    userAccount?.displayName || firebaseUser?.displayName || 'Member';
  const photoURL = userAccount?.photoURL || firebaseUser?.photoURL || '';

  return (
    <header className="sticky top-0 z-30 w-full bg-white/95 dark:bg-[#09090B]/95 backdrop-blur border-b border-slate-200 dark:border-zinc-800">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-4 sm:gap-8">
        {/* Zone 1: Brand Wordmark */}
        <button
          type="button"
          onClick={() => navigate('#/workspaces')}
          className="flex items-center gap-2.5 whitespace-nowrap shrink-0 cursor-pointer group"
        >
          <div className="w-8 h-8 rounded-lg overflow-hidden bg-zinc-950 border border-zinc-800 shrink-0 transition-transform duration-150 group-hover:scale-105">
            <img
              src={APP_LOGO_URL}
              alt="CatTask Logo"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover scale-[1.22]"
            />
          </div>
          <span className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-white">
            CatTask
          </span>
        </button>

        {/* Zone 2: Primary Navigation Links */}
        <nav className="flex items-center gap-4 sm:gap-6 text-sm font-medium overflow-x-auto no-scrollbar">
          <button
            type="button"
            onClick={() => navigate('#/workspaces')}
            className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors cursor-pointer ${
              route.page === 'workspaces' || route.page === 'workspace'
                ? 'border-rose-600 text-slate-900 dark:text-white'
                : 'border-transparent text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-100'
            }`}
          >
            Workspaces
          </button>
          <button
            type="button"
            onClick={() => navigate('#/account')}
            className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors cursor-pointer ${
              route.page === 'account'
                ? 'border-rose-600 text-slate-900 dark:text-white'
                : 'border-transparent text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-100'
            }`}
          >
            Account
          </button>
          <button
            type="button"
            onClick={() => navigate('#/admin')}
            className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors inline-flex items-center gap-1.5 cursor-pointer ${
              route.page === 'admin'
                ? 'border-rose-600 text-slate-900 dark:text-white'
                : 'border-transparent text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-100'
            }`}
          >
            <Shield className="w-3.5 h-3.5 text-rose-600" />
            <span>Admin</span>
          </button>
        </nav>

        {/* Zone 3: Theme + User Actions */}
        <div className="flex items-center gap-2 shrink-0">
          <motion.button
            whileTap={{ scale: 0.94 }}
            type="button"
            onClick={toggleTheme}
            aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            className="p-2 rounded-lg border border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-[#131318] text-slate-700 dark:text-zinc-300 hover:border-rose-500/60 transition-colors cursor-pointer"
          >
            {theme === 'dark' ? (
              <Sun className="w-4 h-4 text-amber-400" />
            ) : (
              <Moon className="w-4 h-4 text-slate-700" />
            )}
          </motion.button>

          <motion.button
            whileTap={{ scale: 0.96 }}
            type="button"
            onClick={() => navigate('#/account')}
            className="hidden sm:inline-flex items-center gap-2 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-[#131318] hover:border-rose-500/60 transition-colors cursor-pointer"
          >
            {photoURL ? (
              <img
                src={photoURL}
                alt={displayName}
                referrerPolicy="no-referrer"
                className="w-5 h-5 rounded-full object-cover"
              />
            ) : (
              <UserIcon className="w-4 h-4 text-rose-500" />
            )}
            <span className="text-xs font-medium text-slate-800 dark:text-zinc-200 max-w-[120px] truncate">
              {displayName}
            </span>
          </motion.button>

          <motion.button
            whileTap={{ scale: 0.94 }}
            type="button"
            onClick={logout}
            aria-label="Sign out"
            title="Sign out"
            className="p-2 rounded-lg border border-slate-200 dark:border-zinc-800 text-slate-600 dark:text-zinc-400 hover:text-rose-600 dark:hover:text-rose-400 hover:border-rose-500/60 transition-colors cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
          </motion.button>
        </div>
      </div>
    </header>
  );
}
