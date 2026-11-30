import { GitBranch } from 'lucide-react';

export function SourceControlPanel() {
  return (
    <section className="side-content" aria-labelledby="git-heading">
      <div className="side-header"><h2 id="git-heading">Source Control</h2></div>
      <div className="side-scroll">
        <div className="planned-content">
          <span className="assistant-icon"><GitBranch size={18} /></span>
          <h3>GitHub integration planned</h3>
          <p>This demo uses the sample branch name <code>main</code>. Repository connections and Git operations are unavailable.</p>
        </div>
      </div>
    </section>
  );
}
