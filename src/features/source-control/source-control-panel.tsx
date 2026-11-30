import { GitBranch } from 'lucide-react';

export function SourceControlPanel() {
  return (
    <section className="side-content" aria-labelledby="git-heading">
      <div className="side-header"><h2 id="git-heading">Source Control</h2></div>
      <div className="side-scroll">
        <div className="planned-content">
          <span className="assistant-icon"><GitBranch size={18} /></span>
          <h3>GitHub integration planned</h3>
          <p>Repository connections and Git operations are unavailable in this release.</p>
        </div>
      </div>
    </section>
  );
}
