import { PanelRightClose, Sparkles } from 'lucide-react';

const providers = [
  { name: 'GPT', company: 'OpenAI', mark: 'O' },
  { name: 'Claude', company: 'Anthropic', mark: 'A' },
  { name: 'Gemini', company: 'Google', mark: 'G' },
] as const;

export function AssistantPanel({ onClose }: { onClose: () => void }) {
  return (
    <section className="side-content" aria-labelledby="assistant-heading">
      <div className="side-header">
        <h2 id="assistant-heading">AI Assistant</h2>
        <button type="button" className="icon-button assistant-close" aria-label="Collapse AI panel" title="Collapse AI panel" onClick={onClose}><PanelRightClose size={17} /></button>
      </div>
      <div className="side-scroll assistant-content">
        <span className="assistant-icon"><Sparkles size={18} /></span>
        <h3>Provider integrations</h3>
        <p>Connect your preferred coding assistant in a future release.</p>
        <ul>
          {providers.map(({ name, company, mark }) => (
            <li className="provider-row" key={name}>
              <span className="provider-mark" aria-hidden="true">{mark}</span>
              <span className="provider-name"><strong>{name}</strong><small>{company}</small></span>
              <span className="provider-status">Planned</span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
