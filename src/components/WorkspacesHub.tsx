import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowRight,
  FolderKanban,
  Plus,
  Sparkles,
  Trash2,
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
import {
  createWorkspaceWithBuildStages,
  deleteWorkspaceDoc,
} from '../lib/workspaceActions';
import { formatTimestamp, TEAM_ID, Workspace } from '../types/cattask';

export function WorkspacesHub() {
  const { isUnlocked, userAccount, isAdmin, navigate, pushToast } = useApp();
  const [workspaces, setWorkspaces] = useState<Workspace[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [includeSamples, setIncludeSamples] = useState(true);
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    if (!isUnlocked) return;
    setLoading(true);
    const q = query(
      collection(db, 'workspaces'),
      where('teamId', '==', TEAM_ID),
      limit(50)
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<Workspace, 'id'>) }))
          .sort((a, b) => a.name.localeCompare(b.name));
        setWorkspaces(list);
        setLoading(false);
      },
      (error) => {
        setLoading(false);
        handleFirestoreError(error, OperationType.LIST, 'workspaces');
      }
    );
    return unsub;
  }, [isUnlocked]);

  const handleCreateWorkspace = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userAccount || !name.trim()) return;
    setCreating(true);
    try {
      const wsId = await createWorkspaceWithBuildStages({
        name,
        description,
        user: userAccount,
        defaultView: userAccount.defaultView,
        includeSampleTasks: includeSamples,
      });
      setModalOpen(false);
      setName('');
      setDescription('');
      pushToast('Workspace created with Design, Machining, Assembly, and Testing.', 'success');
      navigate(`#/workspace/${wsId}`);
    } finally {
      setCreating(false);
    }
  };

  const handleCreateStarterBoard = async () => {
    if (!userAccount) return;
    setCreating(true);
    try {
      const wsId = await createWorkspaceWithBuildStages({
        name: 'Competition Robot 2026',
        description: 'Main build-season task board for FRC #451 Cat Attack.',
        user: userAccount,
        defaultView: userAccount.defaultView,
        includeSampleTasks: true,
      });
      pushToast('Starter robotics workspace created.', 'success');
      navigate(`#/workspace/${wsId}`);
    } finally {
      setCreating(false);
    }
  };

  const handleDeleteWorkspace = async (
    e: React.MouseEvent,
    ws: Workspace
  ) => {
    e.stopPropagation();
    await deleteWorkspaceDoc(ws.id);
    pushToast(`Deleted workspace "${ws.name}".`, 'info');
  };

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-8 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-200 dark:border-zinc-800 pb-6">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
            Team Workspaces
          </h1>
          <p className="text-sm text-slate-600 dark:text-zinc-400 mt-1">
            Select a board to manage tasks across Design, Machining, Assembly, and Testing, or create a new workspace.
          </p>
        </div>
        <div className="flex items-center gap-3 shrink-0">
          <motion.button
            whileTap={{ scale: 0.97 }}
            type="button"
            onClick={() => setModalOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            New Workspace
          </motion.button>
        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className="h-44 rounded-xl bg-white dark:bg-[#131318] border border-slate-200 dark:border-zinc-800 animate-pulse p-5"
            />
          ))}
        </div>
      ) : workspaces.length === 0 ? (
        <div className="bg-white dark:bg-[#131318] border border-slate-200 dark:border-zinc-800 rounded-2xl p-8 sm:p-12 text-center max-w-2xl mx-auto space-y-5">
          <div className="w-12 h-12 rounded-xl bg-rose-600/10 text-rose-600 flex items-center justify-center mx-auto">
            <FolderKanban className="w-6 h-6" />
          </div>
          <div className="space-y-2">
            <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
              No workspaces created yet
            </h2>
            <p className="text-sm text-slate-600 dark:text-zinc-400 max-w-md mx-auto">
              Start a blank workspace with the four FRC build stages, or generate a ready-to-edit Competition Robot board.
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <motion.button
              whileTap={{ scale: 0.97 }}
              type="button"
              onClick={handleCreateStarterBoard}
              disabled={creating}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-sm font-semibold transition-colors cursor-pointer"
            >
              <Sparkles className="w-4 h-4" />
              {creating ? 'Creating...' : 'Create Competition Robot Board'}
            </motion.button>
            <motion.button
              whileTap={{ scale: 0.97 }}
              type="button"
              onClick={() => setModalOpen(true)}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-300 dark:border-zinc-700 bg-transparent hover:bg-slate-100 dark:hover:bg-zinc-800 text-slate-800 dark:text-zinc-200 text-sm font-medium transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Custom Workspace
            </motion.button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {workspaces.map((ws) => {
            const canDelete =
              isAdmin || ws.createdByUid === userAccount?.uid;
            return (
              <motion.div
                key={ws.id}
                whileHover={{ y: -2 }}
                whileTap={{ scale: 0.99 }}
                transition={{ duration: 0.14 }}
                onClick={() => navigate(`#/workspace/${ws.id}`)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    navigate(`#/workspace/${ws.id}`);
                  }
                }}
                className="group text-left bg-white dark:bg-[#131318] border border-slate-200 dark:border-zinc-800 hover:border-rose-600/70 rounded-xl p-5 flex flex-col justify-between gap-5 cursor-pointer transition-colors"
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-3">
                    <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white group-hover:text-rose-600 dark:group-hover:text-rose-400 transition-colors">
                      {ws.name}
                    </h2>
                    {canDelete && (
                      <button
                        type="button"
                        onClick={(e) => handleDeleteWorkspace(e, ws)}
                        aria-label={`Delete ${ws.name}`}
                        title="Delete workspace"
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors opacity-80 sm:opacity-0 sm:group-hover:opacity-100 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                  <p className="text-sm text-slate-600 dark:text-zinc-400 line-clamp-2 min-h-[40px]">
                    {ws.description || 'Build-stage project board for FRC #451.'}
                  </p>
                </div>

                <div className="pt-3 border-t border-slate-100 dark:border-zinc-800/80 flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-zinc-400">
                  <div className="truncate">
                    <span>{ws.enabledTabs.length} view{ws.enabledTabs.length === 1 ? '' : 's'}</span>
                    <span className="mx-1.5" aria-hidden="true">·</span>
                    <span className="font-mono-tabular">{formatTimestamp(ws.updatedAt)}</span>
                  </div>
                  <span className="inline-flex items-center gap-1 font-semibold text-rose-600 dark:text-rose-400 shrink-0">
                    Open
                    <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
                  </span>
                </div>
              </motion.div>
            );
          })}
        </div>
      )}

      <AnimatePresence>
        {modalOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
            onClick={() => setModalOpen(false)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 8 }}
              transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md bg-white dark:bg-[#131318] border border-slate-200 dark:border-zinc-800 rounded-2xl p-6 space-y-5"
            >
              <div className="flex items-center justify-between">
                <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
                  Create Workspace
                </h2>
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-zinc-200 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleCreateWorkspace} className="space-y-4">
                <div>
                  <label
                    htmlFor="ws-name"
                    className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 mb-1.5"
                  >
                    Workspace Name
                  </label>
                  <input
                    id="ws-name"
                    type="text"
                    required
                    maxLength={80}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Competition Robot 2026 or Purchase Orders"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-zinc-900 border border-slate-300 dark:border-zinc-700 text-sm text-slate-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-rose-600"
                  />
                </div>

                <div>
                  <label
                    htmlFor="ws-desc"
                    className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 mb-1.5"
                  >
                    Description
                  </label>
                  <textarea
                    id="ws-desc"
                    rows={3}
                    maxLength={300}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="What parts, subsystems, or budget items live here?"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-zinc-900 border border-slate-300 dark:border-zinc-700 text-sm text-slate-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-rose-600 resize-none"
                  />
                </div>

                <label className="flex items-start gap-2.5 text-xs text-slate-600 dark:text-zinc-400 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={includeSamples}
                    onChange={(e) => setIncludeSamples(e.target.checked)}
                    className="mt-0.5 rounded border-slate-300 dark:border-zinc-700 accent-rose-600"
                  />
                  <span>
                    Pre-fill one starter example task in each build stage (Design, Machining, Assembly, Testing)
                  </span>
                </label>

                <div className="flex items-center justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setModalOpen(false)}
                    className="px-4 py-2 rounded-xl text-sm font-medium text-slate-600 dark:text-zinc-300 hover:bg-slate-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
                  >
                    Cancel
                  </button>
                  <motion.button
                    whileTap={{ scale: 0.97 }}
                    type="submit"
                    disabled={creating || !name.trim()}
                    className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white text-sm font-semibold transition-colors cursor-pointer"
                  >
                    {creating ? 'Creating...' : 'Create Workspace'}
                  </motion.button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
