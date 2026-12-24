import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { X } from 'lucide-react';

export function usePanel() {
  const location = useLocation(),
    navigate = useNavigate();
  const panel: string | undefined = location.state?.panel;
  function open(name: string) {
    navigate(location.pathname + location.search + location.hash, {
      state: { ...location.state, panel: name },
      replace: !!panel,
    });
  }
  return { panel, open, close: () => navigate(-1) };
}

export function Panel({
  title,
  kind = '',
  close,
  children,
  footer,
  brand,
}: {
  title: string;
  kind?: string;
  close: () => void;
  children: ReactNode;
  footer?: ReactNode;
  brand?: ReactNode;
}) {
  const { panel } = usePanel();
  useEffect(() => {
    if (panel) return;
    const dismissOnRouteChange = () => close();
    window.addEventListener('popstate', dismissOnRouteChange);
    return () => window.removeEventListener('popstate', dismissOnRouteChange);
  }, [close, panel]);
  const dialog = useRef<HTMLDialogElement>(null);
  const timer = useRef<number>(undefined);
  const start = useRef<[number, number] | null>(null);
  const [leaving, setLeaving] = useState(false);
  function dismiss() {
    if (timer.current !== undefined) return;
    setLeaving(true);
    timer.current = window.setTimeout(
      close,
      matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 260,
    );
  }
  useLayoutEffect(() => {
    const el = dialog.current!;
    const previous = document.activeElement as HTMLElement | null;
    el.showModal();
    el.querySelector<HTMLInputElement>('input[type=search]')?.focus({ preventScroll: true });
    return () => {
      clearTimeout(timer.current);
      el.close();
      previous?.focus({ preventScroll: true });
    };
  }, []);
  useEffect(() => {
    const v = window.visualViewport;
    if (!v) return;
    function size() {
      if (!v || !dialog.current) return;
      dialog.current.style.setProperty('--view', v.height + 'px');
      dialog.current.style.setProperty(
        '--lift',
        Math.max(0, innerHeight - v.height - v.offsetTop) + 'px',
      );
    }
    size();
    v.addEventListener('resize', size);
    v.addEventListener('scroll', size);
    return () => {
      v.removeEventListener('resize', size);
      v.removeEventListener('scroll', size);
    };
  }, []);
  return (
    <dialog
      ref={dialog}
      className={'sx-panel ' + kind + (leaving ? ' leaving' : '')}
      aria-label={title}
      onKeyDownCapture={(e) => {
        if (e.key === 'Escape') {
          e.preventDefault();
          dismiss();
        }
      }}
      onCancel={(e) => {
        e.preventDefault();
        dismiss();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) dismiss();
      }}
    >
      <div className="sx-surface">
        <div
          className="sx-panel-head"
          onPointerDown={(e) => {
            start.current = [e.clientX, e.clientY];
            e.currentTarget.setPointerCapture(e.pointerId);
          }}
          onPointerUp={(e) => {
            if (!start.current) return;
            const dx = e.clientX - start.current[0],
              dy = e.clientY - start.current[1];
            if ((dy > 55 && dy > Math.abs(dx)) || (dx > 80 && dx > Math.abs(dy))) dismiss();
            start.current = null;
          }}
        >
          {brand || <strong className="font-display text-xl">{title}</strong>}
          <button
            type="button"
            className="sx-icon"
            aria-label={'Close ' + title}
            onPointerDown={(e) => e.stopPropagation()}
            onPointerUp={(e) => e.stopPropagation()}
            onClick={dismiss}
          >
            {kind === 'menu' ? <span className="sx-burger" /> : <X size={20} />}
          </button>
        </div>
        <div className="sx-body">{children}</div>
        {footer && <div className="sx-foot">{footer}</div>}
      </div>
    </dialog>
  );
}
