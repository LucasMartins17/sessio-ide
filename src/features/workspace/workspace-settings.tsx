import { useId } from 'react';
import { Dialog } from '@/components/ui/dialog';
import { editorDefaults, type EditorSettings } from '@/features/editor/editor-settings';
import { ExportButton } from '@/features/session/session-controls';
import { useWorkspace } from '@/stores/workspace-context';

const toggles = {
  wordWrap: 'Word wrap',
  lineNumbers: 'Line numbers',
  closeBrackets: 'Auto-close brackets',
  autocomplete: 'Autocomplete',
  autoIndent: 'Automatic indentation',
  reducedMotion: 'Reduce motion',
} as const;

export function WorkspaceSettings({ onClose, onSession }: { onClose: () => void; onSession: () => void }) {
  const settings = useWorkspace((state) => state.settings);
  const update = useWorkspace((state) => state.updateSettings);
  const fontId = useId();
  const tabId = useId();
  const toolbarId = useId();

  return (
    <Dialog title="Workspace settings" onClose={onClose}>
      <div className="settings-fields">
        <label htmlFor={fontId}>Editor font size</label>
        <select id={fontId} value={settings.fontSize ?? ''} onChange={(event) => update({ fontSize: Number(event.target.value) || null })}>
          <option value="">Automatic</option>
          {[12, 14, 16, 18, 20, 22].map((value) => <option key={value} value={value}>{value} px</option>)}
        </select>
        <label htmlFor={tabId}>Tab size</label>
        <select id={tabId} value={settings.tabSize ?? ''} onChange={(event) => update({ tabSize: Number(event.target.value) || null })}>
          <option value="">Language default</option>
          {[2, 4, 8].map((value) => <option key={value} value={value}>{value} spaces</option>)}
        </select>
        <label htmlFor={toolbarId}>Mobile toolbar</label>
        <select id={toolbarId} value={settings.mobileToolbar} onChange={(event) => update({ mobileToolbar: event.target.value as EditorSettings['mobileToolbar'] })}>
          <option value="compact">Compact</option>
          <option value="expanded">Expanded</option>
          <option value="hidden">Hidden</option>
        </select>
      </div>
      <div className="settings-toggles">
        {(Object.keys(toggles) as (keyof typeof toggles)[]).map((key) => (
          <label key={key}><input type="checkbox" checked={settings[key]} onChange={(event) => update({ [key]: event.target.checked })} />{toggles[key]}</label>
        ))}
      </div>
      <p className="dialog-copy settings-note">Preferences apply to this workspace. Your device’s reduced-motion setting is always respected.</p>
      <div className="settings-actions">
        <button className="button" type="button" onClick={() => update(editorDefaults)}>Restore defaults</button>
        <button className="button" type="button" onClick={onSession}>Session settings</button>
        <ExportButton onExport={onClose} />
        <ExportButton format="zip" onExport={onClose} />
      </div>
    </Dialog>
  );
}
