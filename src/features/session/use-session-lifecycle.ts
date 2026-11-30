import { useEffect } from 'react';
import { useWorkspace, useWorkspaceStore } from '@/stores/workspace-context';
import { hasUnexported } from '@/stores/workspace-store';

function warnBeforeLeaving(event: BeforeUnloadEvent) {
  event.preventDefault();
  event.returnValue = true;
}

export function useSessionLifecycle() {
  const store = useWorkspaceStore();
  const expired = useWorkspace((state) => state.recoveryUntil !== null);

  useEffect(() => {
    const state = store.getState();
    if (state.expiresAt === null) state.startSession(state.duration);
    let timer: number;
    function schedule() {
      window.clearTimeout(timer);
      const { expiresAt, recoveryUntil, clearSession, expireSession } = store.getState();
      if (expiresAt === null) return;
      const remaining = (recoveryUntil ?? expiresAt) - Date.now();
      if (remaining > 0) timer = window.setTimeout(schedule, remaining);
      else if (recoveryUntil === null) expireSession(expiresAt);
      else {
        clearSession();
        window.location.replace('/');
      }
    }

    const unsubscribe = store.subscribe((next, previous) => {
      if (hasUnexported(next) && !hasUnexported(previous)) window.addEventListener('beforeunload', warnBeforeLeaving);
      if (!hasUnexported(next) && hasUnexported(previous)) window.removeEventListener('beforeunload', warnBeforeLeaving);
      if (next.expiresAt !== previous.expiresAt || next.recoveryUntil !== previous.recoveryUntil) {
        // Let the expiration update reach all subscribers before checking recovery.
        window.clearTimeout(timer);
        timer = window.setTimeout(schedule, 0);
      }
    });
    const onPageHide = () => store.getState().clearSession();
    const onPageShow = (event: PageTransitionEvent) => {
      if (event.persisted) window.location.reload();
    };

    window.addEventListener('pagehide', onPageHide);
    window.addEventListener('pageshow', onPageShow);
    document.addEventListener('visibilitychange', schedule);
    window.addEventListener('focus', schedule);
    schedule();
    return () => {
      unsubscribe();
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', schedule);
      window.removeEventListener('focus', schedule);
      window.removeEventListener('beforeunload', warnBeforeLeaving);
      window.removeEventListener('pagehide', onPageHide);
      window.removeEventListener('pageshow', onPageShow);
    };
  }, [store]);

  return expired;
}
