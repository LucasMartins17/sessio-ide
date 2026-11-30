'use client';

import { Braces, Code2, Eye, Files, GitBranch, Info, PanelBottomOpen, Play, Plug, Search, Settings, Sparkles, Square, Terminal } from 'lucide-react';
import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { StatusBar } from '@/components/layout/status-bar';
import { Brand } from '@/components/ui/brand';
import { Dialog } from '@/components/ui/dialog';
import { AssistantPanel } from '@/features/ai/assistant-panel';
import { EditorPane, type EditorMode } from '@/features/editor/editor-pane';
import { canRunFile, identifyFile } from '@/features/editor/file-types';
import { OutputPanel } from '@/features/execution/output-panel';
import { useWorkspaceExecution } from '@/features/execution/use-workspace-execution';
import { ExplorerPanel } from '@/features/explorer/explorer-panel';
import { SearchPanel } from '@/features/explorer/search-panel';
import { McpPanel } from '@/features/mcp/mcp-panel';
import { EndSession, ExportButton, SessionSettings, SessionTimer } from '@/features/session/session-controls';
import { useSessionLifecycle } from '@/features/session/use-session-lifecycle';
import { SourceControlPanel } from '@/features/source-control/source-control-panel';
import { BottomPanel, type BottomTab } from '@/features/terminal/bottom-panel';
import { useEditorViewport } from '@/hooks/use-editor-viewport';
import { WorkspaceContext, useWorkspace, useWorkspaceStore } from '@/stores/workspace-context';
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
  const active = useWorkspace((state) => state.activePath);
  const expired = useSessionLifecycle();
  const execution = useWorkspaceExecution();
  useEditorViewport(workspace);
  const [sidebar, setSidebar] = useState<Sidebar>('explorer');
  const [mobileView, setMobileView] = useState<MobileView>('editor');
  const [aiOpen, setAiOpen] = useState(true);
  const [bottomOpen, setBottomOpen] = useState(true);
  const [bottomTab, setBottomTab] = useState<BottomTab>('Terminal');
  const [modal, setModal] = useState<Modal | null>(null);
  const [view, setView] = useState<{ path: string; mode: EditorMode }>();
  const activeType = identifyFile(active ?? '').type;
  const mode = view?.path === active && activeType.preview ? view.mode : 'Editor';
  const readyToRun = active && canRunFile(active);
  const actionLabel = execution.running ? 'Stop execution' : activeType.preview ? 'Open Preview'
    : activeType.validation ? 'Validate JSON'
      : readyToRun ? `Run ${activeType.title}` : activeType.kind === 'configuration' || activeType.kind === 'text' ? 'File info' : 'Runtime unavailable';
  const ActionIcon = execution.running ? Square : activeType.preview ? Eye : activeType.validation ? Braces : readyToRun ? Play : Info;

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

  function runActive() {
    if (expired || modal || execution.authorizationPath) return;
    if (execution.running) { void execution.stop(); return; }
    if (!active) return;
    if (activeType.preview) {
      setView({ path: active, mode: 'Preview' });
      showEditor();
      return;
    }
    showBottom('Output');
    if (activeType.validation) {
      const source = store.getState().files.get(active) ?? '';
      try {
        JSON.parse(source);
        execution.notice('Valid JSON', `${active} was parsed successfully.`, 'success');
      } catch (error) {
        const position = error instanceof SyntaxError ? /(?:at position|at offset) (\d+)/.exec(error.message)?.[1] : undefined;
        const line = position ? source.slice(0, Number(position)).split('\n').length : null;
        execution.notice('Invalid JSON', line ? `${active} has a syntax error near line ${line}.` : `${active} could not be parsed as JSON.`, 'error');
      }
    } else if (canRunFile(active)) void execution.run(active);
    else if (activeType.kind === 'configuration' || activeType.kind === 'text') {
      execution.notice('File is for editing', `${activeType.title} does not define a run action.`, 'info');
    } else {
      execution.notice('Runtime unavailable', activeType.compiler
        ? `${activeType.title} requires ${activeType.compiler}. That toolchain is planned.`
        : `${activeType.title} is recognized for editing. This file extension has no active runtime.`, 'warning');
    }
  }

  const onRunShortcut = useEffectEvent((event: KeyboardEvent) => {
    if ((event.ctrlKey || event.metaKey) && event.shiftKey && event.key === 'Enter' &&
      !event.repeat && !document.querySelector('dialog[open]')) {
      event.preventDefault();
      event.stopPropagation();
      runActive();
    }
  });
  useEffect(() => {
    const handler = (event: KeyboardEvent) => onRunShortcut(event);
    window.addEventListener('keydown', handler, true);
    return () => window.removeEventListener('keydown', handler, true);
  }, []);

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
          <button type="button" className="button run-button" title={actionLabel} aria-label={actionLabel === 'Run JavaScript' ? 'Run' : actionLabel}
            aria-keyshortcuts="Control+Shift+Enter Meta+Shift+Enter"
            data-action={ActionIcon === Play ? 'run' : undefined} disabled={!active || expired || execution.stopping} onClick={runActive}><ActionIcon size={15} /><span>{actionLabel}</span></button>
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
          {!expired && sidebar === 'explorer' && <ExplorerPanel onEdit={showEditor} onSearch={() => showSidebar('search')} onMcp={() => showSidebar('mcp')} />}
          {!expired && sidebar === 'search' && <SearchPanel onEdit={showEditor} />}
          {sidebar === 'git' && <SourceControlPanel />}
          {sidebar === 'mcp' && <McpPanel />}
        </aside>

        <main className="workspace-main" aria-label="Workspace editor">
          <EditorPane key={expired ? 'paused' : 'live'} expired={expired} mode={mode} onMode={(nextMode) => { if (active) setView({ path: active, mode: nextMode }); }} />
          {bottomOpen && <BottomPanel active={bottomTab} onSelect={setBottomTab} onClose={() => setBottomOpen(false)}
            output={<OutputPanel entry={execution.entry} running={execution.running} stopping={execution.stopping} onClear={execution.clear} onStop={execution.stop} />} />}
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
        <p className="dialog-copy">Files live in this browser tab. Export JSON or ZIP to keep your work outside the session.</p>
        <div className="settings-actions">
          <button className="button" type="button" onClick={() => setModal('session')}>Session settings</button>
          <ExportButton onExport={() => setModal(null)} />
          <ExportButton format="zip" onExport={() => setModal(null)} />
        </div>
      </Dialog>}
      {!expired && modal === 'session' && <SessionSettings onClose={() => setModal(null)} />}
      {!expired && execution.authorizationPath && <Dialog title="Private sandbox access" onClose={execution.dismissAuthorization}>
        <form onSubmit={(event) => {
          event.preventDefault();
          const value = new FormData(event.currentTarget).get('dev-token');
          if (typeof value === 'string' && execution.authorizationPath) void execution.run(execution.authorizationPath, value);
        }}>
          <p className="dialog-copy">Authorize this local development session to send the selected file to Vercel Sandbox. Use the Sessio development token from your local configuration.</p>
          <label className="form-label" htmlFor="sandbox-dev-token">Local development token</label>
          <input id="sandbox-dev-token" data-initial-focus name="dev-token" type="password" required minLength={32} maxLength={128} autoComplete="off" />
          <div className="dialog-actions"><button type="submit" className="button button-primary">Authorize and run</button></div>
        </form>
      </Dialog>}
      {(expired || modal === 'end') && <EndSession key={expired ? 'expired' : 'manual'} expired={expired} onClose={() => setModal(null)} onEnd={endSession} />}
    </div>
  );
}
