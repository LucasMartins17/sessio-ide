import Link from 'next/link';
import type { Metadata } from 'next';
import { Braces, Clock3, Code2, FileCode2, FileText, FolderOpen, Github, Smartphone } from 'lucide-react';
import { Brand } from '@/components/ui/brand';
import { CodePreview } from '@/components/layout/code-preview';
import './home.css';

const details = [
  { icon: Code2, title: 'Intelligent editor', description: 'Syntax highlighting, local autocomplete, file search, and isolated HTML, CSS, and Markdown previews.' },
  { icon: Smartphone, title: 'Built for touch', description: 'Use your native keyboard with a contextual symbol bar and Focus mode.' },
  { icon: Clock3, title: 'Temporary workspaces', description: 'Choose a starter and a session duration. Files stay in this tab until you export them.' },
];

const repository = 'https://github.com/LucasMartins17/sessio-ide';

export const metadata: Metadata = {
  alternates: { canonical: '/' },
};

export default function HomePage() {
  return (
    <div className="home-page">
      <header className="home-header home-width">
        <Link href="/" aria-label="Sessio IDE home"><Brand /></Link>
        <div className="flex items-center gap-5">
          <a className="home-source" href={repository}><Github size={17} /><span>View on GitHub</span></a>
        </div>
      </header>
      <main className="home-width">
        <section className="home-hero" aria-labelledby="home-title">
          <div className="home-copy">
            <p className="home-kicker"><span /> Public Alpha <small>v0.1.0-alpha</small></p>
            <h1 id="home-title">Code anywhere.<br /><em>Keep what matters.</em></h1>
            <p className="home-intro">A lightweight, mobile-first IDE for temporary coding sessions. Open a workspace and start editing right in your browser.</p>
            <div className="home-actions">
              <form action="/workspace/new"><button className="button button-primary home-cta" type="submit"><Code2 size={19} /> Open Workspace</button></form>
              <a href={`${repository}#readme`}>Documentation</a>
            </div>
            <p className="home-note">Runs in your browser · No account required</p>
          </div>
          <div className="preview-window" aria-label="Sessio IDE workspace preview" role="img">
            <div className="preview-title" aria-hidden="true"><span className="preview-dots"><i /><i /><i /></span><span>demo-workspace</span><span className="preview-local"><i /> Local</span></div>
            <div className="preview-body" aria-hidden="true">
              <div className="preview-tree">
                <div className="preview-tree-title">EXPLORER</div>
                <div><FolderOpen size={14} /> src</div>
                <div className="preview-file-selected"><FileCode2 size={14} /> index.js</div>
                <div><Braces size={14} /> package.json</div>
                <div><FileText size={14} /> README.md</div>
              </div>
              <div className="preview-edit">
                <div className="preview-tab"><FileCode2 size={14} /> index.js</div>
                <CodePreview />
              </div>
            </div>
            <div className="preview-status" aria-hidden="true"><span>Ln 7, Col 1</span><span>JavaScript</span></div>
          </div>
        </section>
        <section className="home-features" aria-label="Workspace features">
          {details.map(({ icon: Icon, title, description }) => (
            <div className="home-feature" key={title}>
              <span className="home-feature-icon"><Icon size={18} /></span>
              <div><h2>{title}</h2><p>{description}</p></div>
            </div>
          ))}
        </section>
        <p className="home-roadmap"><strong>Planned</strong> Public sandbox execution, GitHub workflows, MCP, and AI provider integrations. <a href={`${repository}/blob/main/docs/ROADMAP.md`}>View roadmap</a></p>
      </main>
      <footer className="home-footer home-width">
        <span>Sessio IDE</span>
        <a href={`${repository}/blob/main/docs/PRIVACY.md`}>Privacy</a>
        <a href={`${repository}/blob/main/LICENSE`}>Open source · MIT License</a>
      </footer>
    </div>
  );
}
