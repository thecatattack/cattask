import React, { useState } from 'react';
import { motion } from 'motion/react';
import { Eye, EyeOff, KeyRound, LogOut, Moon, ShieldCheck, Sun } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { APP_LOGO_URL, LOGO_URL } from '../types/cattask';

export function PasskeyGate() {
  const {
    firebaseUser,
    gateError,
    gateBusy,
    theme,
    toggleTheme,
    unlockWithPasskeyAndGoogle,
    verifyPasskeyForSignedInUser,
    logout,
  } = useApp();

  const [passkey, setPasskey] = useState('');
  const [showPasskey, setShowPasskey] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (firebaseUser) {
      await verifyPasskeyForSignedInUser(passkey);
    } else {
      await unlockWithPasskeyAndGoogle(passkey);
    }
  };

  return (
    <div className="min-h-screen flex flex-col justify-between bg-slate-50 dark:bg-[#09090B] text-slate-900 dark:text-zinc-100 p-4 sm:p-8">
      <div className="flex items-center justify-between max-w-5xl w-full mx-auto">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg overflow-hidden bg-zinc-950 border border-zinc-800 shrink-0">
            <img
              src={APP_LOGO_URL}
              alt="CatTask App Logo"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover scale-[1.22]"
            />
          </div>
          <span className="font-display text-lg font-bold tracking-tight whitespace-nowrap">
            CatTask
          </span>
        </div>
        <button
          type="button"
          onClick={toggleTheme}
          aria-label="Toggle light or dark mode"
          className="inline-flex items-center gap-2 px-3 py-2 rounded-lg border border-slate-200 dark:border-zinc-800 bg-white dark:bg-[#131318] text-xs font-medium hover:border-rose-500/60 transition-colors cursor-pointer"
        >
          {theme === 'dark' ? (
            <>
              <Sun className="w-4 h-4 text-amber-400" />
              <span>Light Mode</span>
            </>
          ) : (
            <>
              <Moon className="w-4 h-4 text-slate-700" />
              <span>Dark Mode</span>
            </>
          )}
        </button>
      </div>

      <main className="flex-1 flex items-center justify-center py-10">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
          className="w-full max-w-md bg-white dark:bg-[#131318] border border-slate-200 dark:border-zinc-800 rounded-2xl p-6 sm:p-8 shadow-sm"
        >
          <div className="flex flex-col items-center text-center mb-6">
            <div className="w-20 h-20 rounded-2xl bg-zinc-950 border border-zinc-800 flex items-center justify-center p-2 mb-4">
              <img
                src={LOGO_URL}
                alt="Team 451 Cat Attack"
                referrerPolicy="no-referrer"
                className="w-full h-full object-contain"
              />
            </div>
            <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
              FRC #451 Cat Attack
            </h1>
            <p className="text-sm text-slate-600 dark:text-zinc-400 mt-1">
              Enter the team passkey and sign in with Google to open CatTask.
            </p>
          </div>

          {firebaseUser && (
            <div className="mb-5 flex items-center justify-between gap-3 p-3 rounded-xl bg-slate-100 dark:bg-zinc-900/80 border border-slate-200 dark:border-zinc-800">
              <div className="min-w-0">
                <p className="text-xs font-medium text-slate-500 dark:text-zinc-400">
                  Signed in as
                </p>
                <p className="text-sm font-semibold truncate text-slate-900 dark:text-zinc-100">
                  {firebaseUser.email}
                </p>
              </div>
              <button
                type="button"
                onClick={logout}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-600 dark:text-zinc-300 hover:bg-slate-200 dark:hover:bg-zinc-800 transition-colors shrink-0 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                Switch
              </button>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="team-passkey"
                className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 mb-1.5"
              >
                Team Passkey
              </label>
              <div className="relative">
                <KeyRound className="w-4 h-4 text-slate-400 dark:text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="team-passkey"
                  type={showPasskey ? 'text' : 'password'}
                  value={passkey}
                  onChange={(e) => setPasskey(e.target.value)}
                  placeholder="Enter team passkey"
                  autoComplete="off"
                  required
                  className="w-full pl-10 pr-10 py-2.5 rounded-xl bg-slate-50 dark:bg-zinc-900 border border-slate-300 dark:border-zinc-700 text-sm text-slate-900 dark:text-zinc-100 placeholder:text-slate-400 dark:placeholder:text-zinc-500 focus:outline-none focus:ring-2 focus:ring-rose-600 focus:border-transparent"
                />
                <button
                  type="button"
                  onClick={() => setShowPasskey((v) => !v)}
                  aria-label={showPasskey ? 'Hide passkey' : 'Show passkey'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-zinc-200 cursor-pointer"
                >
                  {showPasskey ? (
                    <EyeOff className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>

            {gateError && (
              <div
                role="alert"
                className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-900 text-xs font-medium text-rose-700 dark:text-rose-300"
              >
                {gateError}
              </div>
            )}

            <motion.button
              whileTap={{ scale: 0.98 }}
              type="submit"
              disabled={gateBusy || !passkey.trim()}
              className="w-full py-2.5 px-4 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-50 disabled:cursor-not-allowed text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <ShieldCheck className="w-4 h-4" />
              {gateBusy
                ? 'Verifying...'
                : firebaseUser
                  ? 'Unlock CatTask'
                  : 'Verify & Sign In with Google'}
            </motion.button>
          </form>
        </motion.div>
      </main>

      <footer className="text-center text-xs text-slate-500 dark:text-zinc-500">
        FRC Team #451 Cat Attack · CatTask Project Hub
      </footer>
    </div>
  );
}
