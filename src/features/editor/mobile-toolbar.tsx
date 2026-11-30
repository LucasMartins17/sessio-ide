import { cursorCharLeft, cursorCharRight, cursorLineDown, cursorLineUp, indentLess, indentMore, insertTab, redo, undo } from '@codemirror/commands';
import { EditorView } from '@codemirror/view';
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, ChevronDown, ChevronUp, IndentDecrease, IndentIncrease, Redo2, Undo2 } from 'lucide-react';
import { useState, type MouseEvent } from 'react';
import type { FileTypeId } from './file-types';

const symbols = ['{', '}', '(', ')', '[', ']', ';', ':', '=', '<', '>', '/', '\\', '"', "'"];
const additionalSymbols = ['_', '.', ',', '-', '+', '*', '?', '!', '@', '#', '$', '%', '&', '|', '`', '~', '^'];
const bracesFirst = ['{', '}', '(', ')', '[', ']', ';', '=', '"', "'"];
const markupFirst = ['<', '>', '/', '=', '"', "'", '-', '!', ':'];
const priorities: Partial<Record<FileTypeId, string[]>> = {
  python: [':', '(', ')', '[', ']', '=', '_', '"', "'", '#'],
  javascript: bracesFirst, typescript: bracesFirst, java: bracesFirst,
  c: bracesFirst, cpp: bracesFirst, csharp: bracesFirst,
  html: markupFirst, xml: markupFirst, vue: markupFirst, svelte: markupFirst,
};

const actions = [
  { label: 'Tab', run: insertTab },
  { label: 'Undo', icon: Undo2, run: undo },
  { label: 'Redo', icon: Redo2, run: redo },
  { label: 'Move cursor left', icon: ArrowLeft, run: cursorCharLeft },
  { label: 'Move cursor right', icon: ArrowRight, run: cursorCharRight },
  { label: 'Move cursor up', icon: ArrowUp, run: cursorLineUp },
  { label: 'Move cursor down', icon: ArrowDown, run: cursorLineDown },
  { label: 'Decrease indentation', icon: IndentDecrease, run: indentLess },
  { label: 'Increase indentation', icon: IndentIncrease, run: indentMore },
];

function typeSymbol(view: EditorView, symbol: string) {
  const { state } = view;
  const { from, to } = state.selection.main;
  const insert = () => state.update(state.replaceSelection(symbol), { userEvent: 'input.type', scrollIntoView: true });
  if (!state.facet(EditorView.inputHandler).some((handler) => handler(view, from, to, symbol, insert))) view.dispatch(insert());
}

function preserveEditorFocus(event: MouseEvent<HTMLButtonElement>) {
  event.preventDefault();
}

export function MobileToolbar({ getEditor, language, expandedByDefault }: {
  getEditor: () => EditorView | null;
  language: FileTypeId;
  expandedByDefault: boolean;
}) {
  const [expanded, setExpanded] = useState(expandedByDefault);
  const [symbolsVisible, setSymbolsVisible] = useState(true);
  const ordered = [...new Set([...(priorities[language] ?? []), ...symbols, ...additionalSymbols])];

  function apply(run: (view: EditorView) => void) {
    const view = getEditor();
    if (!view) return;
    if (view.composing) {
      view.contentDOM.blur();
      queueMicrotask(() => {
        if (getEditor() !== view) return;
        run(view);
        view.focus();
      });
      return;
    }
    run(view);
    view.focus();
  }

  return (
    <div className="mobile-tools" aria-label="Programming toolbar" role="group">
      <div className="mobile-actions-row">
        <button type="button" className="mobile-symbol-toggle" aria-label={symbolsVisible ? 'Hide symbols' : 'Show symbols'} aria-expanded={symbolsVisible}
          onMouseDown={preserveEditorFocus} onClick={() => setSymbolsVisible(!symbolsVisible)}>{'{ }'}</button>
        <div className="mobile-tools-row mobile-tools-actions">
        {actions.map(({ label, icon: Icon, run }) => (
          <button key={label} type="button" aria-label={label} title={label} onMouseDown={preserveEditorFocus} onClick={() => apply(run)}>
            {Icon ? <Icon size={17} /> : 'Tab'}
          </button>
        ))}
        </div>
      </div>
      {symbolsVisible && <div className="mobile-symbols">
        <button type="button" className="mobile-symbol-toggle" aria-label="Additional symbols" aria-expanded={expanded}
          onMouseDown={preserveEditorFocus} onClick={() => setExpanded(!expanded)}>
          {expanded ? <ChevronDown size={16} /> : <ChevronUp size={16} />}
        </button>
        <div className="mobile-tools-row mobile-tools-symbols">
        {ordered.slice(0, 15).map((symbol) => (
          <button key={symbol} type="button" aria-label={`Insert ${symbol}`} onMouseDown={preserveEditorFocus} onClick={() => apply((view) => typeSymbol(view, symbol))}>
            {symbol}
          </button>
        ))}
        </div>
      </div>}
      {symbolsVisible && expanded && <div className="mobile-tools-row mobile-tools-symbols" role="group" aria-label="Additional programming symbols">
        {ordered.slice(15).map((symbol) => (
          <button key={symbol} type="button" aria-label={`Insert ${symbol}`} onMouseDown={preserveEditorFocus} onClick={() => apply((view) => typeSymbol(view, symbol))}>{symbol}</button>
        ))}
      </div>}
    </div>
  );
}
