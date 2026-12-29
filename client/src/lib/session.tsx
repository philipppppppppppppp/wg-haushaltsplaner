/* Anmelde-Zustand. Er entscheidet, was die App zeigt: Anmeldung, Onboarding oder die Bereiche. */
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import * as authApi from '../api/auth';
import { errorMessage, RequestError, setApiListeners } from '../api/client';
import { tokenStore } from '../api/token';
import type { LoginInput, Me, RegisterInput, Session, User } from '../api/types';
import { forget } from './memory';
import { clientKind } from './platform';
import {
  clearExportFiles,
  clearLastPayer,
  clearLocalTraces,
  onSignInElsewhere,
  rememberSignedIn,
} from './traces';

export type SessionState =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'anonymous'; notice: string | null }
  | { status: 'noWg'; user: User }
  | { status: 'ready'; user: User; wg: NonNullable<Me['wg']> };

interface SessionActions {
  /** Erneut beim Server nachfragen: nach Fehlern und wenn sich die WG geändert hat. */
  refresh: () => Promise<void>;
  login: (input: LoginInput) => Promise<void>;
  register: (input: RegisterInput) => Promise<void>;
  logout: () => Promise<void>;
  /** Beendet alle Sitzungen, auch diese. Klappt das nicht, bleibt man angemeldet. */
  logoutAll: () => Promise<void>;
  /** Nach dem Ändern des Namens, ohne die App neu zu starten. */
  setUser: (user: User) => void;
  /** Wenn die geladene WG eine andere Rolle zeigt als die Sitzung. */
  setRole: (role: NonNullable<Me['wg']>['role']) => void;
  /** Nach dem Löschen des Kontos: nichts von der Sitzung bleibt auf dem Gerät. */
  accountDeleted: () => Promise<void>;
}

const Context = createContext<(SessionActions & { state: SessionState }) | null>(null);

const signedOut = (notice: string | null = null): SessionState => ({ status: 'anonymous', notice });

function fromMe(me: Me): SessionState {
  return me.wg
    ? { status: 'ready', user: me.user, wg: me.wg }
    : { status: 'noWg', user: me.user };
}

async function fetchState(getMe = authApi.getMe): Promise<SessionState> {
  try {
    await tokenStore.load();
    return fromMe(await getMe());
  } catch (error) {
    if (error instanceof RequestError && error.status === 401) return signedOut();
    return { status: 'error', message: errorMessage(error) };
  }
}

/** Person und WG, zu denen der gemerkte Stand gehört. */
let owner = '';

/** Vor dem Zeichnen: Die Seiten darunter dürfen nie den Stand einer anderen Anmeldung sehen. */
function claim(state: SessionState): void {
  if (state.status === 'loading') return;
  const next = state.status === 'ready' ? `${state.user.id}:${state.wg.id}` : '';
  if (!next || (owner && owner !== next)) forget();
  owner = next;
}

/** Merker für den nächsten Start. Ist der Server nicht erreichbar, bleibt er, wie er ist. */
function useStartMarker(status: SessionState['status']): void {
  const previous = useRef(status);
  useEffect(() => {
    if (status === 'loading' || status === 'error') return;
    const before = previous.current;
    previous.current = status;
    rememberSignedIn(status === 'ready', before === 'anonymous' || before === 'noWg');
  }, [status]);
}

/** Abgemeldet oder ausgetreten: Das merkt dieser Tab erst bei der nächsten Anfrage, wie gehabt. */
function hasEnded(old: SessionState, next: SessionState): boolean {
  if (next.status === 'anonymous') return true;
  return old.status === 'ready' && next.status === 'noWg' && old.user.id === next.user.id;
}

/*
 * Ein anderer Tab hat die Anmeldung gewechselt: Stand vergessen und neu nachsehen. Umgeschaltet
 * wird nur auf eine neue Anmeldung; bei derselben Person in derselben WG bleiben Eingaben und
 * laufende Spiele stehen. Ohne Server bleibt die Sitzung, wie sie ist.
 */
function useSignInElsewhere(setState: (update: (old: SessionState) => SessionState) => void) {
  useEffect(() => {
    let latest = 0;
    return onSignInElsewhere(() => {
      forget();
      const mine = ++latest;
      void fetchState(authApi.peekMe).then((next) => {
        if (mine !== latest || next.status === 'error') return;
        setState((old) => (hasEnded(old, next) ? old : next));
      });
    });
  }, [setState]);
}

export function SessionProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<SessionState>({ status: 'loading' });

  const refresh = useCallback(async () => setState(await fetchState()), []);
  claim(state);
  useStartMarker(state.status);
  useSignInElsewhere(setState);

  useEffect(() => {
    setApiListeners({
      unauthorized: () => {
        void tokenStore.clear();
        setState((old) =>
          old.status === 'ready' || old.status === 'noWg'
            ? signedOut('Deine Anmeldung ist abgelaufen. Bitte melde dich an.')
            : old,
        );
      },
      noWg: () =>
        setState((old) =>
          old.status === 'ready' ? { status: 'noWg', user: old.user } : old,
        ),
    });
    void fetchState().then(setState);
    return () => setApiListeners({});
  }, [refresh]);

  const actions = useMemo<SessionActions>(() => {
    const start = async (session: Session) => {
      if (session.token) await tokenStore.set(session.token);
      setState(fromMe(await authApi.getMe()));
    };
    const end = async (notice: string | null = null) => {
      clearLastPayer();
      await clearExportFiles();
      await tokenStore.clear();
      setState(signedOut(notice));
    };
    return {
      refresh,
      login: async (input) => start(await authApi.login(input)),
      register: async (input) => start(await authApi.register(input)),
      logout: async () => {
        try {
          await authApi.logout();
        } catch (error) {
          // Die App kann ihr Token selbst löschen; das Cookie im Browser nur der Server.
          if (clientKind() !== 'native') throw error;
        }
        await end();
      },
      logoutAll: async () => {
        await authApi.logoutAll();
        await end();
      },
      setUser: (user) =>
        setState((old) => (old.status === 'ready' || old.status === 'noWg' ? { ...old, user } : old)),
      setRole: (role) =>
        setState((old) =>
          old.status === 'ready' && old.wg.role !== role ? { ...old, wg: { ...old.wg, role } } : old,
        ),
      accountDeleted: async () => {
        clearLocalTraces();
        await end('Dein Konto ist gelöscht.');
      },
    };
  }, [refresh]);

  const value = useMemo(() => ({ ...actions, state }), [actions, state]);
  return <Context.Provider value={value}>{children}</Context.Provider>;
}

export function useSession() {
  const value = useContext(Context);
  if (!value) throw new Error('useSession braucht den SessionProvider.');
  return value;
}

/** Für Bildschirme innerhalb der App: angemeldet und in einer WG. */
export function useMember() {
  const { state } = useSession();
  if (state.status !== 'ready') throw new Error('useMember braucht eine Anmeldung mit WG.');
  return { user: state.user, role: state.wg.role, isAdmin: state.wg.role === 'admin' };
}
