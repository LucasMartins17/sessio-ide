'use client';

import Link from 'next/link';
import { ArrowRight, Clock3 } from 'lucide-react';
import { useRef, useState, useSyncExternalStore } from 'react';
import { Brand } from '@/components/ui/brand';
import { AccountButton, AccountDialog } from '@/features/auth/account-controls';
import { useAccount } from '@/features/auth/use-account';
import { defaultSessionMinutes, sessionDurations } from '@/features/session/session-clock';
import type { WorkspaceSetup } from '@/stores/workspace-store';
import { Workspace } from './workspace';
import { workspaceTemplates } from './workspace-templates';

const subscribeToHydration = () => () => {};
const browserReady = () => true;
const serverReady = () => false;

export function WorkspaceOnboarding() {
  const [setup, setSetup] = useState<WorkspaceSetup>();
  const [error, setError] = useState('');
  const nameInput = useRef<HTMLInputElement>(null);
  const ready = useSyncExternalStore(subscribeToHydration, browserReady, serverReady);
  if (setup) return <Workspace setup={setup} />;

  return (
    <main className="workspace-onboarding">
      <div className="onboarding-header">
        <Link href="/" aria-label="Sessio IDE home"><Brand /></Link>
        <OnboardingAccount />
      </div>
      <div className="onboarding-card">
        <h1>Create a workspace</h1>
        <p className="onboarding-intro">Your files live in this browser tab until the session ends. Export a ZIP to keep your work.</p>
        <form onSubmit={(event) => {
          event.preventDefault();
          const form = new FormData(event.currentTarget);
          const template = workspaceTemplates.find(({ id }) => id === form.get('template'));
          const duration = sessionDurations.find(({ minutes }) => minutes === Number(form.get('duration')));
          const name = nameInput.current?.value.trim();
          if (!name || name.length > 48) {
            setError('Enter a workspace name between 1 and 48 characters.');
            nameInput.current?.focus();
            return;
          }
          if (template && duration) setSetup({ name, files: template.files, duration: duration.minutes });
        }}>
          <div className="onboarding-fields">
            <div>
              <label className="form-label" htmlFor="workspace-name">Workspace name</label>
              <input ref={nameInput} id="workspace-name" maxLength={48} defaultValue="my-workspace" required autoComplete="off" spellCheck={false}
                aria-invalid={Boolean(error)} aria-describedby={error ? 'workspace-name-error' : undefined} onInput={() => setError('')} />
              {error && <p id="workspace-name-error" className="form-error" role="alert">{error}</p>}
            </div>
            <div>
              <label className="form-label" htmlFor="workspace-duration">Session duration</label>
              <select id="workspace-duration" name="duration" defaultValue={defaultSessionMinutes}>
                {sessionDurations.map(({ minutes, label }) => <option key={minutes} value={minutes}>{label}</option>)}
              </select>
            </div>
          </div>
          <fieldset className="onboarding-templates">
            <legend className="form-label">Template</legend>
            {workspaceTemplates.map(({ id, label, detail }) => (
              <label key={id} className="template-option">
                <input type="radio" name="template" value={id} defaultChecked={id === 'javascript'} />
                <span><strong>{label}</strong><small>{detail}</small></span>
              </label>
            ))}
          </fieldset>
          <div className="onboarding-actions">
            <Link href="/workspace" prefetch={false}>Try the demo</Link>
            <button className="button button-primary" type="submit" disabled={!ready}>Create workspace <ArrowRight size={17} /></button>
          </div>
        </form>
        <noscript><p className="form-error">Enable JavaScript to create and edit a workspace in this browser.</p></noscript>
        <p className="onboarding-note"><Clock3 size={15} /> Local, temporary session. No account required.</p>
      </div>
    </main>
  );
}

function OnboardingAccount() {
  const account = useAccount();
  const [open, setOpen] = useState(false);
  return <>
    <AccountButton account={account} onOpen={() => setOpen(true)} />
    {open && <AccountDialog account={account} onClose={() => setOpen(false)} />}
  </>;
}
