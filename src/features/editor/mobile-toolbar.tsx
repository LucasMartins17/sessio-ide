import { insertBracket } from '@codemirror/autocomplete';
import { cursorCharLeft, cursorCharRight, cursorLineDown, cursorLineUp, indentLess, indentMore, insertTab, redo, undo } from '@codemirror/commands';
import type { EditorView } from '@codemirror/view';
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, IndentDecrease, IndentIncrease, Redo2, Undo2 } from 'lucide-react';
import type { MouseEvent } from 'react';

const symbols = ['{', '}', '(', ')', '[', ']', ';', ':', '=', '<', '>', '/', '\\', '"', "'"];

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
  view.dispatch(insertBracket(view.state, symbol) ?? view.state.update(view.state.replaceSelection(symbol), {
    userEvent: 'input.type',
    scrollIntoView: true,
  }));
}

function preserveEditorFocus(event: MouseEvent<HTMLButtonElement>) {
  event.preventDefault();
}

export function MobileToolbar({ getEditor }: { getEditor: () => EditorView | null }) {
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
      <div className="mobile-tools-row mobile-tools-actions">
        {actions.map(({ label, icon: Icon, run }) => (
          <button key={label} type="button" aria-label={label} title={label} onMouseDown={preserveEditorFocus} onClick={() => apply(run)}>
            {Icon ? <Icon size={17} /> : 'Tab'}
          </button>
        ))}
      </div>
      <div className="mobile-tools-row mobile-tools-symbols">
        {symbols.map((symbol) => (
          <button key={symbol} type="button" aria-label={`Insert ${symbol}`} onMouseDown={preserveEditorFocus} onClick={() => apply((view) => typeSymbol(view, symbol))}>
            {symbol}
          </button>
        ))}
      </div>
    </div>
  );
}
