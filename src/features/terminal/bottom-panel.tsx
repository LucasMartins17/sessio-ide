import { AlertCircle, ChevronDown, List, Terminal } from 'lucide-react';
import type { ReactNode } from 'react';

const panels = [
  { name: 'Terminal', icon: Terminal },
  { name: 'Output', icon: List },
  { name: 'Problems', icon: AlertCircle },
] as const;
export type BottomTab = (typeof panels)[number]['name'];

const messages: Record<Exclude<BottomTab, 'Output'>, { heading: string; body: string }> = {
  Terminal: { heading: 'Terminal unavailable', body: 'File runs and JSON validation results appear in Output. An interactive terminal is planned.' },
  Problems: { heading: 'Diagnostics unavailable', body: 'Workspace-wide checks are planned for a future phase.' },
};

export function BottomPanel({ active, onSelect, onClose, output }: {
  active: BottomTab;
  onSelect: (tab: BottomTab) => void;
  onClose: () => void;
  output: ReactNode;
}) {
  const message = active === 'Output' ? null : messages[active];
  const Icon = panels.find((panel) => panel.name === active)!.icon;

  return (
    <section id="workspace-bottom" className="bottom-panel" aria-label="Workspace tools">
      <div className="bottom-head">
        <div className="flex items-center" role="group" aria-label="Workspace tool panels">
          {panels.map(({ name, icon: TabIcon }) => (
            <button type="button" key={name} aria-pressed={active === name} onClick={() => onSelect(name)}><TabIcon size={14} />{name}</button>
          ))}
        </div>
        <button type="button" className="icon-button collapse-panel" aria-label="Collapse bottom panel" title="Collapse bottom panel" onClick={onClose}><ChevronDown size={17} /></button>
      </div>
      {message ? <div className="panel-message">
        <span className="panel-message-icon"><Icon size={18} /></span>
        <div><h2>{message.heading}</h2><p>{message.body}</p></div>
      </div> : output}
    </section>
  );
}
