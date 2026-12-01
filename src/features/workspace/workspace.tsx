'use client';

import { Braces, Code2, Eye, Files, GitBranch, Info, List, Maximize2, Minimize2, PanelBottomOpen, Play, Plug, Search, Settings, Sparkles, Square, Terminal } from 'lucide-react';
import { useEffect, useEffectEvent, useRef, useState, type CSSProperties } from 'react';
import { StatusBar } from '@/components/layout/status-bar';
import { Brand } from '@/components/ui/brand';
import { Dialog } from '@/components/ui/dialog';
import { AssistantPanel } from '@/features/ai/assistant-panel';
import { AccountButton, AccountDialog } from '@/features/auth/account-controls';
import { useAccount } from '@/features/auth/use-account';
import { EditorPane, type EditorMode } from '@/features/editor/editor-pane';
import { canRunFile, identifyFile } from '@/features/editor/file-types';
import { OutputPanel } from '@/features/execution/output-panel';
import { useWorkspaceExecution } from '@/features/execution/use-workspace-execution';
import { ExplorerPanel } from '@/features/explorer/explorer-panel';
import { SearchPanel } from '@/features/explorer/search-panel';
import { McpPanel } from '@/features/mcp/mcp-panel';
import { EndSession, SessionSettings, SessionTimer } from '@/features/session/session-controls';
import { useSessionLifecycle } from '@/features/session/use-session-lifecycle';
import { SourceControlPanel } from '@/features/source-control/source-control-panel';
import { BottomPanel, type BottomTab } from '@/features/terminal/bottom-panel';
import { useEditorViewport } from '@/hooks/use-editor-viewport';
import { WorkspaceContext, useWorkspace, useWorkspaceStore } from '@/stores/workspace-context';
import { createWorkspaceStore, sessionIsActive, type WorkspaceSetup } from '@/stores/workspace-store';
import { PanelResizer } from './panel-resizer';
import { WorkspaceSettings } from './workspace-settings';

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
  { id: 'output', label: 'Output', icon: List },
  { id: 'git', label: 'Git', icon: GitBranch },
  { id: 'ai', label: 'AI', icon: Sparkles },
] as const;

type Sidebar = Exclude<(typeof activities)[number]['id'], 'ai'>;
type MobileView = (typeof mobileNavigation)[number]['id'];
type Modal = 'settings' | 'session' | 'end' | 'account';

export function Workspace({ setup }: { setup?: WorkspaceSetup }) {
  const [store] = useState(() => createWorkspaceStore(setup));
  return <WorkspaceContext.Provider value={store}><WorkspaceLayout demo={!setup} /></WorkspaceContext.Provider>;
}

function WorkspaceLayout({ demo }: { demo: boolean }) {
  const workspace = useRef<HTMLDivElement>(null);
  const main = useRef<HTMLElement>(null);
  const store = useWorkspaceStore();
  const active = useWorkspace((state) => state.activePath);
  const name = useWorkspace((state) => state.name);
  const reducedMotion = useWorkspace((state) => state.settings.reducedMotion);
  const expired = useSessionLifecycle();
  const account = useAccount();
  useEditorViewport(workspace);
  const [sidebar, setSidebar] = useState<Sidebar>('explorer');
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [mobileView, setMobileView] = useState<MobileView>('editor');
  const [aiOpen, setAiOpen] = useState(demo);
  const [bottomOpen, setBottomOpen] = useState(demo);
  const [bottomTab, setBottomTab] = useState<BottomTab>('Terminal');
  const [focused, setFocused] = useState(false);
  const [sidebarWidth, setSidebarWidth] = useState(220);
  const [assistantWidth, setAssistantWidth] = useState(240);
  const [bottomHeight, setBottomHeight] = useState(155);
  const [modal, setModal] = useState<Modal | null>(null);
  const execution = useWorkspaceExecution(account, () => setModal('account'));
  const [view, setView] = useState<{ path: string; mode: EditorMode }>();
  const activeType = identifyFile(active ?? '').type;
  const mode = view?.path === active && activeType.preview ? view.mode : 'Editor';
  const readyToRun = active && canRunFile(active);
  const actionLabel = execution.running ? 'Stop execution' : activeType.preview ? 'Open Preview'
    : activeType.validation ? 'Validate JSON'
      : readyToRun ? `Run ${activeType.title}` : activeType.kind === 'configuration' || activeType.kind === 'text' ? 'File info' : 'Runtime unavailable';
  const ActionIcon = execution.running ? Square : activeType.preview ? Eye : activeType.validation ? Braces : readyToRun ? Play : Info;

  useEffect(() => {
    if (!demo) main.current?.focus({ preventScroll: true });
  }, [demo]);

  function showEditor() { setMobileView('editor'); }

  function showSidebar(side: Sidebar) {
    setSidebar(side);
    setSidebarOpen(true);
    setMobileView(side === 'git' ? 'git' : 'files');
  }

  function selectMobile(view: MobileView) {
    if (view === 'files') setSidebar('explorer');
    if (view === 'git') setSidebar('git');
    if (view === 'ai') setAiOpen(true);
    if (view === 'terminal' || view === 'output') {
      setBottomOpen(true);
      setBottomTab(view === 'output' ? 'Output' : 'Terminal');
    }
    if (view === 'editor' && active) setView({ path: active, mode: 'Editor' });
    setMobileView(view);
  }

  function showBottom(tab: BottomTab) {
    setFocused(false);
    setBottomTab(tab);
    setBottomOpen(true);
    setMobileView(tab === 'Output' ? 'output' : 'terminal');
  }

  function runActive() {
    if (!sessionIsActive(store.getState().expiresAt) || modal || execution.authorizationPath) return;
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

  async function endSession() {
    store.getState().clearSession();
    await execution.waitForSessionStop();
    window.location.replace('/');
  }

  const focusLabel = focused ? 'Exit focus mode' : 'Enter focus mode';
  const FocusIcon = focused ? Minimize2 : Maximize2;
  const panelStyles = {
    '--sidebar-size': `${sidebarWidth}px`,
    '--assistant-size': `${assistantWidth}px`,
    '--bottom-size': `${bottomHeight}px`,
  } as CSSProperties;

  return (
    <div className="workspace" ref={workspace} style={panelStyles} data-view={mobileView}
      data-ai={aiOpen} data-sidebar={sidebarOpen} data-focus={focused} data-reduced-motion={reducedMotion}>
      <header className="workspace-header">
        <div className="workspace-identity">
          <button className="workspace-brand" type="button" aria-label="Sessio IDE home" onClick={() => setModal('end')}><Brand compact /></button>
          <span className="workspace-name" title={name}>{name}</span>
        </div>
        <div className="workspace-actions" aria-label="Workspace controls" role="group">
          <SessionTimer onSettings={() => setModal('session')} />
          <div className="action-divider" />
          <button type="button" className="button run-button" title={actionLabel} aria-label={actionLabel === 'Run JavaScript' ? 'Run' : actionLabel}
            aria-keyshortcuts="Control+Shift+Enter Meta+Shift+Enter"
            data-action={ActionIcon === Play ? 'run' : undefined} disabled={(!active && !execution.running) || expired || execution.stopping || execution.phase === 'cleaning-up'} onClick={runActive}><ActionIcon size={15} /><span>{actionLabel}</span></button>
          {!focused && <button type="button" className="icon-button bottom-toggle" aria-pressed={bottomOpen} aria-label={bottomOpen ? 'Hide bottom panel' : 'Show bottom panel'} title={bottomOpen ? 'Hide bottom panel' : 'Show bottom panel'} onClick={() => setBottomOpen(!bottomOpen)}><PanelBottomOpen size={18} /></button>}
          <button type="button" className="icon-button focus-toggle" aria-pressed={focused} aria-label={focusLabel} title={focusLabel} onClick={() => {
            if (!focused) selectMobile('editor');
            setFocused(!focused);
          }}><FocusIcon size={18} /></button>
          <button type="button" className="icon-button" aria-label="Workspace settings" title="Workspace settings" onClick={() => setModal('settings')}><Settings size={18} /></button>
          <AccountButton account={account} onOpen={() => setModal('account')} />
          <button type="button" className="icon-button end-button" aria-label="End local session" title="End local session" onClick={() => setModal('end')}><Square size={15} /></button>
        </div>
      </header>

      <div className="workspace-body">
        <nav className="activity-bar" aria-label="Workspace activity">
          {activities.map(({ id, label, icon: Icon }) => (
            <button key={id} type="button" className="activity-button" aria-label={label} title={label} aria-pressed={id === 'ai' ? aiOpen : sidebarOpen && sidebar === id} onClick={() => {
              if (id === 'ai') setAiOpen(!aiOpen);
              else if (sidebar === id && sidebarOpen) setSidebarOpen(false);
              else showSidebar(id);
            }}><Icon size={20} /></button>
          ))}
          <button type="button" className="activity-button activity-settings" aria-label="Settings" title="Settings" onClick={() => setModal('settings')}><Settings size={19} /></button>
        </nav>

        <aside id="workspace-sidebar" className="workspace-sidebar" aria-label="Workspace navigation">
          {!expired && sidebar === 'explorer' && <ExplorerPanel onEdit={showEditor} onSearch={() => showSidebar('search')} onMcp={() => showSidebar('mcp')} />}
          {!expired && sidebar === 'search' && <SearchPanel onEdit={showEditor} />}
          {sidebar === 'git' && <SourceControlPanel />}
          {sidebar === 'mcp' && <McpPanel />}
        </aside>
        {sidebarOpen && <PanelResizer panel="workspace-sidebar" label="Resize sidebar" axis="x" direction={1}
          value={sidebarWidth} min={150} max={420} onResize={setSidebarWidth} />}

        <main ref={main} className="workspace-main" aria-label="Workspace editor" tabIndex={-1}>
          <EditorPane key={expired ? 'paused' : 'live'} expired={expired} mode={mode}
            onFiles={() => { setFocused(false); showSidebar('explorer'); }}
            onMode={(nextMode) => { if (active) setView({ path: active, mode: nextMode }); }} />
          {bottomOpen && <>
            <PanelResizer panel="workspace-bottom" label="Resize bottom panel" axis="y" direction={-1}
              value={bottomHeight} min={100} max={520} onResize={setBottomHeight} />
            <BottomPanel active={bottomTab} onSelect={(tab) => {
              setBottomTab(tab);
              if (tab === 'Output') setMobileView('output');
              else setMobileView('terminal');
            }} onClose={() => setBottomOpen(false)}
              output={<OutputPanel entry={execution.entry} phase={execution.phase} stopping={execution.stopping} onClear={execution.clear} onStop={execution.stop} />} />
          </>}
        </main>

        {aiOpen && <>
          <PanelResizer panel="workspace-ai" label="Resize AI panel" axis="x" direction={-1}
            value={assistantWidth} min={180} max={420} onResize={setAssistantWidth} />
          <aside id="workspace-ai" className="workspace-ai" aria-label="AI Assistant"><AssistantPanel onClose={() => setAiOpen(false)} /></aside>
        </>}
      </div>

      <StatusBar expired={expired} />
      <nav className="mobile-nav" aria-label="Mobile workspace navigation">
        {mobileNavigation.map(({ id, label, icon: Icon }) => (
          <button type="button" key={id} aria-current={mobileView === id ? 'page' : undefined} onClick={() => selectMobile(id)}><Icon size={19} /><span>{label}</span></button>
        ))}
      </nav>

      {!expired && modal === 'settings' && <WorkspaceSettings onClose={() => setModal(null)} onSession={() => setModal('session')} />}
      {!expired && modal === 'session' && <SessionSettings onClose={() => setModal(null)} />}
      {!expired && modal === 'account' && <AccountDialog account={account} remoteExpiresAt={execution.remoteExpiresAt} onClose={() => setModal(null)} />}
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
      {(expired || modal === 'end') && <EndSession key={expired ? 'expired' : 'manual'} expired={expired}
        remote={Boolean(execution.remoteExpiresAt)} onClose={() => setModal(null)} onEnd={endSession} />}
    </div>
  );
}
