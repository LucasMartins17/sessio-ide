'use client';

import { Code2, Files, GitBranch, PanelBottomOpen, Play, Plug, Search, Settings, Sparkles, Square, Terminal } from 'lucide-react';
import { useRef, useState } from 'react';
import { StatusBar } from '@/components/layout/status-bar';
import { Brand } from '@/components/ui/brand';
import { Dialog } from '@/components/ui/dialog';
import { AssistantPanel } from '@/features/ai/assistant-panel';
import { EditorPane } from '@/features/editor/editor-pane';
import { ExplorerPanel } from '@/features/explorer/explorer-panel';
import { SearchPanel } from '@/features/explorer/search-panel';
import { McpPanel } from '@/features/mcp/mcp-panel';
import { EndSession, ExportButton, SessionSettings, SessionTimer } from '@/features/session/session-controls';
import { useSessionLifecycle } from '@/features/session/use-session-lifecycle';
import { SourceControlPanel } from '@/features/source-control/source-control-panel';
import { BottomPanel, type BottomTab } from '@/features/terminal/bottom-panel';
import { useEditorViewport } from '@/hooks/use-editor-viewport';
import { WorkspaceContext, useWorkspaceStore } from '@/stores/workspace-context';
import { createWorkspaceStore } from '@/stores/workspace-store';

const activities = [
  { id: 'explorer', label: 'Explorer', icon: Files },
  { id: 'search', label: 'Search', icon: Search },
  { id: 'git', label: 'Source Control', icon: GitBranch },
  { id: 'mcp', label: 'MCP', icon: Plug },
  { id: 'ai', label: 'AI Assistant', icon: Sparkles },
] as const;

const mobileNavigation = [
  { id: 'files', label: 'Files', icon: Files },
  { id: 'editor', label: 'Editor', icon: Code2 },
  { id: 'terminal', label: 'Terminal', icon: Terminal },
  { id: 'git', label: 'Git', icon: GitBranch },
  { id: 'ai', label: 'AI', icon: Sparkles },
] as const;

type Sidebar = Exclude<(typeof activities)[number]['id'], 'ai'>;
type MobileView = (typeof mobileNavigation)[number]['id'];
type Modal = 'settings' | 'session' | 'end';

export function Workspace() {
  const [store] = useState(createWorkspaceStore);
  return <WorkspaceContext.Provider value={store}><WorkspaceLayout /></WorkspaceContext.Provider>;
}

function WorkspaceLayout() {
  const workspace = useRef<HTMLDivElement>(null);
  const store = useWorkspaceStore();
  const expired = useSessionLifecycle();
  useEditorViewport(workspace);
  const [sidebar, setSidebar] = useState<Sidebar>('explorer');
  const [mobileView, setMobileView] = useState<MobileView>('editor');
  const [aiOpen, setAiOpen] = useState(true);
  const [bottomOpen, setBottomOpen] = useState(true);
  const [bottomTab, setBottomTab] = useState<BottomTab>('Terminal');
  const [modal, setModal] = useState<Modal | null>(null);

  function showEditor() { setMobileView('editor'); }

  function showSidebar(side: Sidebar) {
    setSidebar(side);
    setMobileView(side === 'git' ? 'git' : 'files');
  }

  function selectMobile(view: MobileView) {
    if (view === 'files') setSidebar('explorer');
    if (view === 'git') setSidebar('git');
    if (view === 'ai') setAiOpen(true);
    if (view === 'terminal') setBottomOpen(true);
    setMobileView(view);
  }

  function showBottom(tab: BottomTab) {
    setBottomTab(tab);
    setBottomOpen(true);
    setMobileView('terminal');
  }

  function endSession() {
    store.getState().clearSession();
    window.location.replace('/');
  }

  return (
    <div className="workspace" ref={workspace} data-view={mobileView} data-ai={aiOpen} data-bottom={bottomOpen}>
      <header className="workspace-header">
        <div className="workspace-identity">
          <button className="workspace-brand" type="button" aria-label="Sessio IDE home" onClick={() => setModal('end')}><Brand compact /></button>
          <span className="workspace-name">demo-workspace</span>
        </div>
        <div className="workspace-actions" aria-label="Workspace controls" role="group">
          <SessionTimer onSettings={() => setModal('session')} />
          <div className="action-divider" />
          <button type="button" className="button run-button" title="Run" aria-label="Run" onClick={() => showBottom('Output')}><Play size={15} /><span>Run</span></button>
          <button type="button" className="icon-button bottom-toggle" aria-label={bottomOpen ? 'Hide bottom panel' : 'Show bottom panel'} title={bottomOpen ? 'Hide bottom panel' : 'Show bottom panel'} onClick={() => setBottomOpen(!bottomOpen)}><PanelBottomOpen size={18} /></button>
          <button type="button" className="icon-button" aria-label="Workspace settings" title="Workspace settings" onClick={() => setModal('settings')}><Settings size={18} /></button>
          <button type="button" className="icon-button end-button" aria-label="End local session" title="End local session" onClick={() => setModal('end')}><Square size={15} /></button>
        </div>
      </header>

      <div className="workspace-body">
        <nav className="activity-bar" aria-label="Workspace activity">
          {activities.map(({ id, label, icon: Icon }) => (
            <button key={id} type="button" className="activity-button" aria-label={label} title={label} aria-pressed={id === 'ai' ? aiOpen : sidebar === id} onClick={() => {
              if (id === 'ai') setAiOpen(!aiOpen);
              else showSidebar(id);
            }}><Icon size={20} /></button>
          ))}
          <button type="button" className="activity-button activity-settings" aria-label="Settings" title="Settings" onClick={() => setModal('settings')}><Settings size={19} /></button>
        </nav>

        <aside className="workspace-sidebar" aria-label="Workspace navigation">
          {sidebar === 'explorer' && <ExplorerPanel onEdit={showEditor} onSearch={() => showSidebar('search')} onMcp={() => showSidebar('mcp')} />}
          {sidebar === 'search' && <SearchPanel onEdit={showEditor} />}
          {sidebar === 'git' && <SourceControlPanel />}
          {sidebar === 'mcp' && <McpPanel />}
        </aside>

        <main className="workspace-main" aria-label="Workspace editor">
          <EditorPane expired={expired} />
          {bottomOpen && <BottomPanel active={bottomTab} onSelect={setBottomTab} onClose={() => setBottomOpen(false)} />}
        </main>

        {aiOpen && <aside className="workspace-ai" aria-label="AI Assistant"><AssistantPanel onClose={() => setAiOpen(false)} /></aside>}
      </div>

      <StatusBar expired={expired} />
      <nav className="mobile-nav" aria-label="Mobile workspace navigation">
        {mobileNavigation.map(({ id, label, icon: Icon }) => (
          <button type="button" key={id} aria-current={mobileView === id ? 'page' : undefined} onClick={() => selectMobile(id)}><Icon size={19} /><span>{label}</span></button>
        ))}
      </nav>

      {!expired && modal === 'settings' && <Dialog title="Workspace settings" onClose={() => setModal(null)}>
        <p className="dialog-copy">Files live in this browser tab. Export a JSON copy to keep your work outside the session.</p>
        <div className="settings-actions">
          <button className="button" type="button" onClick={() => setModal('session')}>Session settings</button>
          <ExportButton onExport={() => setModal(null)} />
        </div>
      </Dialog>}
      {!expired && modal === 'session' && <SessionSettings onClose={() => setModal(null)} />}
      {(expired || modal === 'end') && <EndSession key={expired ? 'expired' : 'manual'} expired={expired} onClose={() => setModal(null)} onEnd={endSession} />}
    </div>
  );
}
