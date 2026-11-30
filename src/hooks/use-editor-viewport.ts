import { useEffect, type RefObject } from 'react';

export function useEditorViewport(workspace: RefObject<HTMLDivElement | null>) {
  useEffect(() => {
    const element = workspace.current;
    if (!element) return;
    const viewport = window.visualViewport;
    let normalHeight = window.innerHeight;
    let lastWidth = window.innerWidth;
    let frame = 0;

    function syncViewport() {
      if (!element || (viewport && viewport.scale !== 1)) return;
      const width = window.innerWidth;
      const height = viewport?.height ?? window.innerHeight;
      if (width !== lastWidth) {
        normalHeight = window.innerHeight;
        lastWidth = width;
      }
      const editing = element.contains(document.activeElement) &&
        document.activeElement?.matches('.cm-content');
      if (!editing) normalHeight = window.innerHeight;
      const keyboard = width <= 820 && editing && normalHeight - height > 100;
      element.toggleAttribute('data-keyboard', Boolean(keyboard));
      if (keyboard) element.style.setProperty('--visible-height', `${Math.floor(height)}px`);
      else element.style.removeProperty('--visible-height');
    }

    function schedule() {
      window.cancelAnimationFrame(frame);
      frame = window.requestAnimationFrame(syncViewport);
    }

    viewport?.addEventListener('resize', schedule);
    window.addEventListener('resize', schedule);
    element.addEventListener('focusin', schedule);
    element.addEventListener('focusout', schedule);
    return () => {
      window.cancelAnimationFrame(frame);
      viewport?.removeEventListener('resize', schedule);
      window.removeEventListener('resize', schedule);
      element.removeEventListener('focusin', schedule);
      element.removeEventListener('focusout', schedule);
    };
  }, [workspace]);
}
