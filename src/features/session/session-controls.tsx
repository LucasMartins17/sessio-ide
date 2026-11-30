import { ChevronDown, CircleAlert, Clock3, Download } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Dialog } from '@/components/ui/dialog';
import { useWorkspace, useWorkspaceStore } from '@/stores/workspace-context';
import { downloadWorkspace, downloadWorkspaceZip } from '@/lib/workspace-files';
import { hasUnexported, sessionIsActive } from '@/stores/workspace-store';
import { countdownLabel, remainingSeconds, sessionDurations, type SessionMinutes } from './session-clock';

export function SessionTimer({ onSettings }: { onSettings: () => void }) {
  const expiresAt = useWorkspace((state) => state.expiresAt);

  return expiresAt ? <Countdown key={expiresAt} deadline={expiresAt} onSettings={onSettings} /> : (
    <button type="button" className="session-timer" aria-label="Session settings" onClick={onSettings}>
      <Clock3 size={15} /><span>Local session</span>
    </button>
  );
}

function Countdown({ deadline, onSettings }: { deadline: number; onSettings: () => void }) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const update = () => setNow(Date.now());
    const interval = window.setInterval(update, 1000);
    document.addEventListener('visibilitychange', update);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', update);
    };
  }, []);

  const remaining = remainingSeconds(now, deadline);
  const warning = remaining <= 300;
  const announcement = remaining === 0 ? 'The local session expired.'
    : remaining <= 60 ? 'One minute or less remaining in the local session.'
      : warning ? 'Five minutes or less remaining in the local session.' : '';
  return (
    <>
      <button type="button" className={`session-timer${warning ? ' session-warning' : ''}`} aria-label="Session settings" onClick={onSettings}>
        {warning ? <CircleAlert size={15} /> : <span className="status-dot" />}
        <span className="session-label">{remaining === 0 ? 'Expired' : warning ? 'Expires soon' : 'Local session'}</span>
        <span className="timer-value" role="timer" aria-label="Time remaining">{countdownLabel(remaining)}</span>
        <ChevronDown className="session-chevron" size={13} />
      </button>
      <span className="sr-only" role="status">{announcement}</span>
    </>
  );
}

export function SessionSettings({ onClose }: { onClose: () => void }) {
  const store = useWorkspaceStore();
  const duration = useWorkspace((state) => state.duration);
  const [selected, setSelected] = useState<SessionMinutes>(duration);

  return (
    <Dialog title="Session settings" onClose={onClose}>
      <form onSubmit={(event) => {
        event.preventDefault();
        const { expiresAt, startSession } = store.getState();
        if (expiresAt === null || expiresAt > Date.now()) startSession(selected);
        onClose();
      }}>
        <p className="dialog-copy">This demo session runs locally. Applying a duration starts a new countdown and keeps your current files.</p>
        <label className="form-label" htmlFor="session-duration">Session duration</label>
        <div className="select-field">
          <select id="session-duration" value={selected} onChange={(event) => {
            const option = sessionDurations.find(({ minutes }) => minutes === Number(event.target.value));
            if (option) setSelected(option.minutes);
          }}>
            {sessionDurations.map(({ minutes, label }) => <option key={minutes} value={minutes}>{label}</option>)}
          </select>
          <ChevronDown size={17} aria-hidden="true" />
        </div>
        <div className="dialog-actions">
          <button className="button" type="button" onClick={onClose}>Cancel</button>
          <button className="button button-primary" type="submit">Apply duration</button>
        </div>
      </form>
    </Dialog>
  );
}

export function ExportButton({ onExport, format = 'json' }: { onExport?: () => void; format?: 'json' | 'zip' }) {
  const store = useWorkspaceStore();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  return (
    <>
      <button type="button" className="button" disabled={busy} onClick={async () => {
        const { files, folders, expiredExport, expiresAt, markExported } = store.getState();
        const snapshot = expiredExport ?? { files, folders };
        const isCurrent = () => {
          const state = store.getState();
          return expiredExport ? state.expiredExport === snapshot : state.expiresAt === expiresAt && sessionIsActive(expiresAt);
        };
        setBusy(true);
        setError(false);
        try {
          if (!isCurrent()) return;
          if (format === 'zip') {
            if (!await downloadWorkspaceZip(snapshot, isCurrent)) return;
          } else downloadWorkspace(snapshot);
          markExported(snapshot);
          onExport?.();
        } catch {
          setError(true);
        } finally {
          setBusy(false);
        }
      }}><Download size={16} /> {format === 'zip' ? 'Export ZIP' : 'Export workspace'}</button>
      {error && <p className="form-error" role="alert">Unable to export the workspace.</p>}
    </>
  );
}

export function EndSession({ expired, onEnd, onClose }: { expired: boolean; onEnd: () => void; onClose: () => void }) {
  const dirty = useWorkspace(hasUnexported);
  const [exported, setExported] = useState(false);
  return (
    <Dialog title={expired ? 'Session expired' : 'End local session?'} onClose={expired ? undefined : onClose} critical={expired || dirty}>
      <p className="dialog-copy">
        {expired ? 'The countdown has ended and editing is paused. ' : ''}
        {dirty ? 'You have changes that have not been exported. Export a copy before discarding the workspace.' : 'Closing the session clears the workspace from browser memory.'}
      </p>
      {dirty && <div className="flex flex-wrap gap-2">
        <ExportButton onExport={() => setExported(true)} />
        <ExportButton format="zip" onExport={() => setExported(true)} />
      </div>}
      {exported && <p className="dialog-feedback" role="status">Workspace download requested.</p>}
      <div className="dialog-actions">
        {!expired && <button className="button" type="button" onClick={onClose}>Keep editing</button>}
        <button className="button button-danger" type="button" onClick={onEnd}>{dirty ? 'Discard and end' : 'End session'}</button>
      </div>
    </Dialog>
  );
}
