import { useRef, type KeyboardEvent, type PointerEvent } from 'react';

export function PanelResizer({ panel, label, axis, direction, value, min, max, onResize }: {
  panel: string;
  label: string;
  axis: 'x' | 'y';
  direction: 1 | -1;
  value: number;
  min: number;
  max: number;
  onResize: (size: number) => void;
}) {
  const drag = useRef<{ pointer: number; start: number; size: number }>(null);
  const horizontal = axis === 'x';

  function resize(size: number) {
    const bounds = document.querySelector('.workspace-body')?.getBoundingClientRect();
    const available = bounds ? Math.floor(horizontal ? bounds.width * .34 : bounds.height * .65) : max;
    onResize(Math.max(min, Math.min(max, available, Math.round(size))));
  }

  function panelSize() {
    const bounds = document.getElementById(panel)?.getBoundingClientRect();
    return bounds ? (horizontal ? bounds.width : bounds.height) : value;
  }

  function position(event: PointerEvent<HTMLDivElement>) {
    return horizontal ? event.clientX : event.clientY;
  }

  function keyboardResize(event: KeyboardEvent<HTMLDivElement>) {
    const decrease = horizontal ? 'ArrowLeft' : 'ArrowUp';
    const increase = horizontal ? 'ArrowRight' : 'ArrowDown';
    const step = event.shiftKey ? 40 : 12;
    if (event.key === 'Home') resize(min);
    else if (event.key === 'End') resize(max);
    else if (event.key === decrease || event.key === increase) {
      resize(panelSize() + direction * step * (event.key === increase ? 1 : -1));
    } else return;
    event.preventDefault();
  }

  return (
    <div className="panel-resizer" role="separator" tabIndex={0}
      aria-label={label} aria-controls={panel} aria-orientation={horizontal ? 'vertical' : 'horizontal'}
      aria-valuemin={min} aria-valuemax={max} aria-valuenow={value} aria-valuetext={`${value} pixels`}
      onKeyDown={keyboardResize}
      onPointerDown={(event) => {
        if (event.button !== 0 || drag.current) return;
        drag.current = { pointer: event.pointerId, start: position(event), size: panelSize() };
        event.currentTarget.setPointerCapture(event.pointerId);
        event.currentTarget.focus();
        event.preventDefault();
      }}
      onPointerMove={(event) => {
        const active = drag.current;
        if (active?.pointer === event.pointerId) resize(active.size + direction * (position(event) - active.start));
      }}
      onLostPointerCapture={() => { drag.current = null; }}
    />
  );
}
