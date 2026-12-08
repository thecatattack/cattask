import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  User,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
} from '../lib/firebase';
import {
  BOOTSTRAPPED_ADMIN_EMAIL,
  clampString,
  TEAM_PASSKEY,
  TeamRosterMember,
  UserAccount,
} from '../types/cattask';

export type RoutePage = 'workspaces' | 'workspace' | 'account' | 'admin';

export interface ParsedRoute {
  page: RoutePage;
  workspaceId?: string;
}

export interface ToastItem {
  id: string;
  message: string;
  tone: 'success' | 'error' | 'info';
}

interface AppContextValue {
  authReady: boolean;
  firebaseUser: User | null;
  userAccount: UserAccount | null;
  rosterMember: TeamRosterMember | null;
  teamRoster: TeamRosterMember[];
  isAdmin: boolean;
  isUnlocked: boolean;
  gateError: string | null;
  gateBusy: boolean;
  theme: 'dark' | 'light';
  toggleTheme: () => void;
  setThemeMode: (mode: 'dark' | 'light') => void;
  route: ParsedRoute;
  navigate: (hashPath: string) => void;
  unlockWithPasskeyAndGoogle: (passkeyInput: string) => Promise<void>;
  verifyPasskeyForSignedInUser: (passkeyInput: string) => Promise<void>;
  logout: () => Promise<void>;
  toasts: ToastItem[];
  pushToast: (message: string, tone?: 'success' | 'error' | 'info') => void;
  dismissToast: (id: string) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

function parseHashRoute(hash: string): ParsedRoute {
  const clean = hash.replace(/^#\/?/, '').trim();
  if (!clean || clean === 'workspaces') {
    return { page: 'workspaces' };
  }
  if (clean.startsWith('workspace/')) {
    const id = clean.slice('workspace/'.length).split('/')[0];
    if (id) {
      return { page: 'workspace', workspaceId: decodeURIComponent(id) };
    }
    return { page: 'workspaces' };
  }
  if (clean === 'account') {
    return { page: 'account' };
  }
  if (clean === 'admin') {
    return { page: 'admin' };
  }
  return { page: 'workspaces' };
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [userAccount, setUserAccount] = useState<UserAccount | null>(null);
  const [rosterMember, setRosterMember] = useState<TeamRosterMember | null>(null);
  const [hasAdminDoc, setHasAdminDoc] = useState(false);
  const [teamRoster, setTeamRoster] = useState<TeamRosterMember[]>([]);
  const [sessionPasskeyUid, setSessionPasskeyUid] = useState<string | null>(() => {
    try {
      return sessionStorage.getItem('cattask_passkey_uid');
    } catch {
      return null;
    }
  });
  const [gateError, setGateError] = useState<string | null>(null);
  const [gateBusy, setGateBusy] = useState(false);

  const [theme, setTheme] = useState<'dark' | 'light'>(() => {
    try {
      const saved = localStorage.getItem('cattask_theme');
      if (saved === 'light' || saved === 'dark') return saved;
    } catch {
      // Ignore storage access errors
    }
    return 'dark';
  });

  const [route, setRoute] = useState<ParsedRoute>(() =>
    parseHashRoute(window.location.hash)
  );
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const pushToast = useCallback(
    (message: string, tone: 'success' | 'error' | 'info' = 'info') => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev.slice(-3), { id, message, tone }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 3600);
    },
    []
  );

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  // Sync HTML .dark class and localStorage
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem('cattask_theme', theme);
    } catch {
      // Ignore storage errors
    }
  }, [theme]);

  const setThemeMode = useCallback((mode: 'dark' | 'light') => {
    setTheme(mode);
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }, []);

  // Hash router listener
  useEffect(() => {
    if (!window.location.hash) {
      window.location.hash = '#/workspaces';
    }
    const onHashChange = () => {
      setRoute(parseHashRoute(window.location.hash));
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const navigate = useCallback((hashPath: string) => {
    const normalized = hashPath.startsWith('#')
      ? hashPath
      : `#/${hashPath.replace(/^\/+/, '')}`;
    if (window.location.hash !== normalized) {
      window.location.hash = normalized;
    } else {
      setRoute(parseHashRoute(normalized));
    }
  }, []);

  // Auth listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);
      setAuthReady(true);
      if (!user) {
        setUserAccount(null);
        setRosterMember(null);
        setHasAdminDoc(false);
        setTeamRoster([]);
      }
    });
    return unsub;
  }, []);

  const uid = firebaseUser?.uid ?? null;
  const sessionMatchesUser = Boolean(uid && sessionPasskeyUid === uid);

  // Sync current user's account, roster status, and admin doc once passkey verified for session
  useEffect(() => {
    if (!authReady || !uid || !sessionMatchesUser) {
      return;
    }

    const userRef = doc(db, 'users', uid);
    const rosterRef = doc(db, 'teamRoster', uid);
    const adminRef = doc(db, 'admins', uid);

    const unsubUser = onSnapshot(
      userRef,
      (snap) => {
        if (snap.exists()) {
          const data = snap.data() as UserAccount;
          setUserAccount(data);
          if (data.status === 'removed') {
            setGateError(
              'Your CatTask account was removed by an FRC #451 administrator.'
            );
            try {
              sessionStorage.removeItem('cattask_passkey_uid');
            } catch {
              // Ignore
            }
            setSessionPasskeyUid(null);
            signOut(auth).catch(() => {});
          }
        } else {
          setUserAccount(null);
        }
      },
      (error) => {
        handleFirestoreError(error, OperationType.GET, `users/${uid}`);
      }
    );

    const unsubRoster = onSnapshot(
      rosterRef,
      (snap) => {
        if (snap.exists()) {
          const data = snap.data() as TeamRosterMember;
          setRosterMember(data);
          if (data.status === 'removed') {
            setGateError(
              'Your access to CatTask was revoked by a team administrator.'
            );
            try {
              sessionStorage.removeItem('cattask_passkey_uid');
            } catch {
              // Ignore
            }
            setSessionPasskeyUid(null);
            signOut(auth).catch(() => {});
          }
        } else {
          setRosterMember(null);
        }
      },
      (error) => {
        handleFirestoreError(error, OperationType.GET, `teamRoster/${uid}`);
      }
    );

    const unsubAdmin = onSnapshot(
      adminRef,
      (snap) => {
        setHasAdminDoc(snap.exists());
      },
      () => {
        setHasAdminDoc(false);
      }
    );

    return () => {
      unsubUser();
      unsubRoster();
      unsubAdmin();
    };
  }, [authReady, uid, sessionMatchesUser]);

  const isAdmin = useMemo(() => {
    if (!firebaseUser) return false;
    return (
      firebaseUser.email === BOOTSTRAPPED_ADMIN_EMAIL || hasAdminDoc
    );
  }, [firebaseUser, hasAdminDoc]);

  const isUnlocked = useMemo(() => {
    return Boolean(
      authReady &&
        firebaseUser &&
        sessionMatchesUser &&
        userAccount &&
        userAccount.status === 'active' &&
        rosterMember &&
        rosterMember.status === 'active'
    );
  }, [authReady, firebaseUser, sessionMatchesUser, userAccount, rosterMember]);

  // Listen to active team roster once unlocked
  useEffect(() => {
    if (!isUnlocked) {
      setTeamRoster([]);
      return;
    }

    const q = query(
      collection(db, 'teamRoster'),
      where('status', '==', 'active'),
      limit(100)
    );

    const unsub = onSnapshot(
      q,
      (snap) => {
        const list = snap.docs
          .map((d) => d.data() as TeamRosterMember)
          .sort((a, b) => a.displayName.localeCompare(b.displayName));
        setTeamRoster(list);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'teamRoster');
      }
    );

    return unsub;
  }, [isUnlocked]);

  const provisionMemberRecords = useCallback(
    async (user: User) => {
      const userRef = doc(db, 'users', user.uid);
      const rosterRef = doc(db, 'teamRoster', user.uid);

      let existingUserSnap;
      try {
        existingUserSnap = await getDoc(userRef);
      } catch {
        existingUserSnap = null;
      }

      if (existingUserSnap?.exists()) {
        const existingData = existingUserSnap.data() as UserAccount;
        if (existingData.status === 'removed') {
          await signOut(auth);
          throw new Error(
            'Your CatTask access was removed by an administrator. Ask an admin to restore your account.'
          );
        }
      }

      let existingRosterSnap;
      try {
        existingRosterSnap = await getDoc(rosterRef);
      } catch {
        existingRosterSnap = null;
      }

      if (existingRosterSnap?.exists() && existingUserSnap?.exists()) {
        const rosterData = existingRosterSnap.data() as TeamRosterMember;
        if (rosterData.status === 'removed') {
          await signOut(auth);
          throw new Error(
            'Your CatTask access was removed by an administrator.'
          );
        }
        return;
      }

      const displayName = clampString(
        user.displayName || user.email?.split('@')[0] || 'Cat Attack Member',
        100
      );
      const email = clampString(user.email || '', 150);
      const photoURL = clampString(user.photoURL || '', 500);

      const batch = writeBatch(db);

      if (!existingRosterSnap?.exists()) {
        batch.set(rosterRef, {
          uid: user.uid,
          displayName,
          email,
          photoURL,
          passkey: TEAM_PASSKEY,
          status: 'active',
          joinedAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      if (!existingUserSnap?.exists()) {
        batch.set(userRef, {
          uid: user.uid,
          displayName,
          email,
          photoURL,
          passkeyVerified: true,
          status: 'active',
          defaultTheme: 'dark',
          defaultView: 'table',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      try {
        await batch.commit();
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, `users/${user.uid}`);
      }
    },
    []
  );

  const unlockWithPasskeyAndGoogle = useCallback(
    async (passkeyInput: string) => {
      setGateError(null);
      if (passkeyInput.trim() !== TEAM_PASSKEY) {
        setGateError('Incorrect team passkey. Enter the FRC #451 passkey.');
        return;
      }

      setGateBusy(true);
      try {
        const result = await signInWithPopup(auth, googleProvider);
        const signedUser = result.user;
        await provisionMemberRecords(signedUser);

        try {
          sessionStorage.setItem('cattask_passkey_uid', signedUser.uid);
        } catch {
          // Ignore storage errors
        }
        setSessionPasskeyUid(signedUser.uid);
        pushToast(`Welcome to CatTask, ${signedUser.displayName || 'Cat Attack'}!`, 'success');
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Unable to sign in.';
        setGateError(msg);
      } finally {
        setGateBusy(false);
      }
    },
    [provisionMemberRecords, pushToast]
  );

  const verifyPasskeyForSignedInUser = useCallback(
    async (passkeyInput: string) => {
      setGateError(null);
      if (!firebaseUser) {
        await unlockWithPasskeyAndGoogle(passkeyInput);
        return;
      }
      if (passkeyInput.trim() !== TEAM_PASSKEY) {
        setGateError('Incorrect team passkey. Enter the FRC #451 passkey.');
        return;
      }

      setGateBusy(true);
      try {
        await provisionMemberRecords(firebaseUser);
        try {
          sessionStorage.setItem('cattask_passkey_uid', firebaseUser.uid);
        } catch {
          // Ignore
        }
        setSessionPasskeyUid(firebaseUser.uid);
        pushToast('Team passkey verified.', 'success');
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Verification failed.';
        setGateError(msg);
      } finally {
        setGateBusy(false);
      }
    },
    [firebaseUser, provisionMemberRecords, pushToast, unlockWithPasskeyAndGoogle]
  );

  const logout = useCallback(async () => {
    try {
      sessionStorage.removeItem('cattask_passkey_uid');
    } catch {
      // Ignore
    }
    setSessionPasskeyUid(null);
    await signOut(auth);
    pushToast('Signed out of CatTask.', 'info');
  }, [pushToast]);

  const value: AppContextValue = {
    authReady,
    firebaseUser,
    userAccount,
    rosterMember,
    teamRoster,
    isAdmin,
    isUnlocked,
    gateError,
    gateBusy,
    theme,
    toggleTheme,
    setThemeMode,
    route,
    navigate,
    unlockWithPasskeyAndGoogle,
    verifyPasskeyForSignedInUser,
    logout,
    toasts,
    pushToast,
    dismissToast,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error('useApp must be used inside AppProvider');
  }
  return ctx;
}
