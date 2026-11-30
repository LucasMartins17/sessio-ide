import { useEffect, useState } from 'react';
import { useWorkspace, useWorkspaceStore } from '@/stores/workspace-context';
import { hasUnexported } from '@/stores/workspace-store';
import { defaultSessionMinutes } from './session-clock';

function warnBeforeLeaving(event: BeforeUnloadEvent) {
  event.preventDefault();
  event.returnValue = true;
}

export function useSessionLifecycle() {
  const store = useWorkspaceStore();
  const deadline = useWorkspace((state) => state.expiresAt);
  const [expiredDeadline, setExpiredDeadline] = useState<number | null>(null);

  useEffect(() => {
    const state = store.getState();
    if (state.expiresAt === null) state.startSession(defaultSessionMinutes);

    const unsubscribe = store.subscribe((next, previous) => {
      if (hasUnexported(next) && !hasUnexported(previous)) window.addEventListener('beforeunload', warnBeforeLeaving);
      if (!hasUnexported(next) && hasUnexported(previous)) window.removeEventListener('beforeunload', warnBeforeLeaving);
    });
    const onPageHide = () => store.getState().clearSession();
    const onPageShow = (event: PageTransitionEvent) => {
      if (event.persisted) window.location.reload();
    };

    window.addEventListener('pagehide', onPageHide);
    window.addEventListener('pageshow', onPageShow);
    return () => {
      unsubscribe();
      window.removeEventListener('beforeunload', warnBeforeLeaving);
      window.removeEventListener('pagehide', onPageHide);
      window.removeEventListener('pageshow', onPageShow);
    };
  }, [store]);

  useEffect(() => {
    if (deadline === null) return;
    const expiresAt = deadline;
    let timer: number;
    function schedule() {
      window.clearTimeout(timer);
      const remaining = expiresAt - Date.now();
      if (remaining <= 0) {
        store.getState().expireSession(expiresAt);
        setExpiredDeadline(expiresAt);
      }
      else timer = window.setTimeout(schedule, remaining);
    }
    timer = window.setTimeout(schedule, Math.max(0, expiresAt - Date.now()));
    document.addEventListener('visibilitychange', schedule);
    window.addEventListener('focus', schedule);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', schedule);
      window.removeEventListener('focus', schedule);
    };
  }, [deadline, store]);

  return deadline !== null && expiredDeadline === deadline;
}
