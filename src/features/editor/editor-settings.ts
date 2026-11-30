export const editorDefaults = {
  fontSize: null as number | null,
  tabSize: null as number | null,
  wordWrap: false,
  lineNumbers: true,
  closeBrackets: true,
  autocomplete: true,
  autoIndent: true,
  mobileToolbar: 'compact' as 'compact' | 'expanded' | 'hidden',
  reducedMotion: false,
};

export type EditorSettings = typeof editorDefaults;
