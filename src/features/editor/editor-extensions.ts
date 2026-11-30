import { autocompletion, closeBrackets, closeBracketsKeymap, completeAnyWord } from '@codemirror/autocomplete';
import { defaultKeymap, history, historyKeymap, indentWithTab, insertNewline } from '@codemirror/commands';
import { bracketMatching, HighlightStyle, indentOnInput, indentUnit, syntaxHighlighting } from '@codemirror/language';
import { highlightSelectionMatches, searchKeymap } from '@codemirror/search';
import { EditorState, Prec } from '@codemirror/state';
import { drawSelection, EditorView, highlightActiveLine, highlightActiveLineGutter, keymap, lineNumbers } from '@codemirror/view';
import { tags } from '@lezer/highlight';
import type { FileType } from './file-types';
import type { EditorSettings } from './editor-settings';

const theme = EditorView.theme({
  '&': { height: '100%', color: 'var(--text)', backgroundColor: 'var(--editor)' },
  '&.cm-focused': { outline: 'none' },
  '.cm-scroller': { fontFamily: 'var(--font-code)', fontSize: 'var(--editor-font-size, var(--editor-default-size, .875rem))', lineHeight: '1.75', overscrollBehavior: 'contain' },
  '.cm-content': { padding: '13px 0 28px', caretColor: 'var(--accent-bright)' },
  '.cm-line': { padding: '0 13px' },
  '.cm-gutters': { backgroundColor: 'var(--editor)', color: 'var(--muted)', borderRight: '1px solid var(--border-soft)' },
  '.cm-lineNumbers .cm-gutterElement': { minWidth: '44px', padding: '0 10px 0 5px' },
  '.cm-activeLine, .cm-activeLineGutter': { backgroundColor: 'var(--surface)' },
  '.cm-activeLineGutter': { color: 'var(--text)' },
  '& .cm-selectionBackground, &.cm-focused .cm-selectionBackground, & .cm-content ::selection': { backgroundColor: 'var(--accent-border)' },
  '.cm-selectionMatch, .cm-matchingBracket': { backgroundColor: 'var(--accent-border)' },
  '.cm-cursor, .cm-dropCursor': { borderLeftColor: 'var(--accent-bright)' },
  '.cm-tooltip': { backgroundColor: 'var(--surface)', color: 'var(--text)', border: '1px solid var(--border)' },
  '.cm-tooltip-autocomplete ul li[aria-selected]': { backgroundColor: 'var(--accent-border)', color: 'var(--text)' },
  '.cm-panels': { backgroundColor: 'var(--surface)', color: 'var(--text)' },
  '.cm-textfield, .cm-button': { color: 'var(--text)', background: 'var(--panel)', border: '1px solid var(--border)' },
}, { dark: true });

const highlight = HighlightStyle.define([
  { tag: tags.comment, color: 'var(--syntax-comment)' },
  { tag: [tags.keyword, tags.operatorKeyword, tags.bool, tags.null, tags.self], color: 'var(--syntax-keyword)' },
  { tag: [tags.string, tags.regexp, tags.inserted], color: 'var(--syntax-string)' },
  { tag: [tags.number, tags.atom], color: 'var(--syntax-number)' },
  { tag: [tags.function(tags.variableName), tags.function(tags.propertyName), tags.tagName, tags.url], color: 'var(--syntax-function)' },
  { tag: [tags.propertyName, tags.typeName, tags.className, tags.attributeName], color: 'var(--accent-bright)' },
  { tag: [tags.heading, tags.strong], color: 'var(--syntax-function)', fontWeight: '700' },
  { tag: tags.emphasis, fontStyle: 'italic' },
  { tag: tags.invalid, color: 'var(--error)' },
]);

export const editorExtensions = [
  theme, syntaxHighlighting(highlight), drawSelection(),
  highlightActiveLine(), highlightSelectionMatches(),
  history(), bracketMatching(),
  EditorState.allowMultipleSelections.of(true),
  keymap.of([...defaultKeymap, ...historyKeymap, ...searchKeymap, indentWithTab]),
];

export function preferenceExtensions(settings: EditorSettings, type: FileType) {
  const width = settings.tabSize ?? type.indent;
  return [
    indentUnit.of(' '.repeat(width)), EditorState.tabSize.of(width),
    settings.lineNumbers ? [lineNumbers(), highlightActiveLineGutter()] : [],
    settings.wordWrap ? EditorView.lineWrapping : [],
    settings.closeBrackets ? [closeBrackets(), Prec.high(keymap.of(closeBracketsKeymap))] : [],
    settings.autocomplete ? autocompletion({ maxRenderedOptions: 12 }) : [],
    settings.autoIndent ? indentOnInput() : Prec.high(keymap.of([{ key: 'Enter', run: insertNewline, shift: insertNewline }])),
  ];
}

export function documentExtensions(path: string, type: FileType) {
  const brackets = ['(', '[', '{', "'", '"', '`'];
  // Keep angle brackets available as comparison operators outside markup.
  if (type.id === 'html' || type.id === 'xml') brackets.push('<');

  return [
    Prec.high(EditorState.languageData.of(() => [{ closeBrackets: { brackets }, ...(type.comments ? { commentTokens: type.comments } : {}) }])),
    type.autocomplete === 'words' ? EditorState.languageData.of(() => [{ autocomplete: completeAnyWord }]) : [],
    EditorView.contentAttributes.of({
      'aria-label': `Code editor: ${path}`,
      'data-file-type': type.id,
      autocapitalize: 'off',
      autocorrect: 'off',
      spellcheck: 'false',
    }),
  ];
}
