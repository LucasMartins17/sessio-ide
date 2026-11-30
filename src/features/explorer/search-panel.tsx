import { Search } from 'lucide-react';
import { useDeferredValue, useMemo, useState } from 'react';
import { useWorkspace } from '@/stores/workspace-context';
import { FileIcon } from './file-icon';

export function SearchPanel({ onEdit }: { onEdit: () => void }) {
  const [query, setQuery] = useState('');
  const term = useDeferredValue(query.trim());
  const files = useWorkspace((state) => state.files);
  const open = useWorkspace((state) => state.openFile);

  const matches = useMemo(() => {
    if (!term) return [];
    const results: { path: string; line: number; text: string; offset: number; length: number }[] = [];
    const pattern = new RegExp(term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'iu');
    for (const [path, content] of files) {
      let offset = 0;
      const lines = content.split('\n');
      for (const [index, text] of lines.entries()) {
        const match = pattern.exec(text);
        if (match) results.push({ path, line: index + 1, text, offset: offset + match.index, length: match[0].length });
        if (results.length === 100) return results;
        offset += text.length + 1;
      }
    }
    return results;
  }, [files, term]);

  return (
    <section className="side-content" aria-labelledby="search-heading">
      <div className="side-header"><h2 id="search-heading">Search</h2></div>
      <label className="search-field"><Search size={16} /><input type="search" aria-label="Search file contents" placeholder="Search file contents" value={query} onChange={(event) => setQuery(event.target.value)} /></label>
      {term && <p className="search-count" role="status">{matches.length === 100 ? 'First 100 matching lines' : `${matches.length} matching ${matches.length === 1 ? 'line' : 'lines'}`}</p>}
      <ul className="side-scroll search-results">
        {matches.map(({ path, line, text, offset, length }) => (
          <li key={`${path}:${line}`}>
            <button type="button" className="search-result" onClick={() => { open(path, { path, offset, length }); onEdit(); }}>
              <span><FileIcon path={path} size={13} />{path}:{line}</span>
              <code>{text.trim()}</code>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
