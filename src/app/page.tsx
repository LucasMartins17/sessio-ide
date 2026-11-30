import Link from 'next/link';
import { Braces, Clock3, Code2, FileCode2, FileText, FolderOpen, GitBranch, Github, LockKeyhole } from 'lucide-react';
import { Brand } from '@/components/ui/brand';
import { CodePreview } from '@/components/layout/code-preview';
import './home.css';

const details = [
  { icon: Code2, title: 'Built for small screens', description: 'A real code editor with a touch-friendly programming toolbar.' },
  { icon: Clock3, title: 'Temporary by design', description: 'Work in timed sessions and export a copy when you’re ready.' },
  { icon: LockKeyhole, title: 'Private by default', description: 'Your edits stay in browser memory for the life of the session.' },
];

export default function HomePage() {
  return (
    <div className="home-page">
      <header className="home-header home-width">
        <Link href="/" aria-label="Sessio IDE home"><Brand /></Link>
        <div className="flex items-center gap-5">
          <span className="home-release">v0.1.0</span>
          <a className="home-source" href="https://github.com/LucasMartins17/sessio-ide" aria-label="Source code on GitHub"><Github size={17} /><span>GitHub</span></a>
        </div>
      </header>
      <main className="home-width">
        <section className="home-hero" aria-labelledby="home-title">
          <div className="home-copy">
            <p className="home-kicker"><span /> EARLY DEVELOPMENT</p>
            <h1 id="home-title">Code anywhere.<br /><em>Keep what matters.</em></h1>
            <p className="home-intro">A lightweight, mobile-first IDE for temporary coding sessions. Open a workspace and start editing right in your browser.</p>
            <form action="/workspace"><button className="button button-primary home-cta" type="submit"><Code2 size={19} /> Open Workspace</button></form>
            <p className="home-note">Local demo · No account required</p>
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
            <div className="preview-status" aria-hidden="true"><span className="flex items-center gap-1.5"><GitBranch size={13} /> main · demo</span><span>JavaScript</span></div>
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
      </main>
      <footer className="home-footer home-width"><span>Sessio IDE</span><span>Open source · MIT License</span></footer>
    </div>
  );
}
