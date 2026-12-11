import { flushSync } from 'react-dom';
import { useRef, useState } from 'react';
import { Moon, Sun } from 'lucide-react';
import './theme-toggle.css';

type Theme = 'dark' | 'light';
type CircularViewTransition = {
  ready: Promise<void>;
  finished: Promise<void>;
  skipTransition: () => void;
};
type ViewTransitionDocument = Document & {
  startViewTransition?: (update: () => void) => CircularViewTransition;
};

interface ThemeToggleProps {
  theme: Theme;
  onChange: (theme: Theme) => void;
  duration?: number;
}

const CIRCULAR_DURATION = 780;

export function ThemeToggle({ theme, onChange, duration = CIRCULAR_DURATION }: ThemeToggleProps) {
  const buttonRef = useRef<HTMLButtonElement>(null);
  const locked = useRef(false);
  const [busy, setBusy] = useState(false);

  const toggle = async () => {
    if (locked.current) return;
    locked.current = true;
    setBusy(true);

    const next: Theme = theme === 'dark' ? 'light' : 'dark';
    const safeDuration = Number.isFinite(duration) ? Math.max(0, duration) : CIRCULAR_DURATION;
    let committed = false;
    const commit = () => {
      if (committed) return;
      committed = true;
      flushSync(() => onChange(next));
    };

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const doc = document as ViewTransitionDocument;

    try {
      if (reducedMotion || safeDuration === 0 || !doc.startViewTransition) {
        commit();
        return;
      }

      const transition = doc.startViewTransition(commit);
      let wave: Animation | undefined;
      const watchdog = window.setTimeout(() => transition.skipTransition(), safeDuration + 1500);

      try {
        await transition.ready;
        const bounds = buttonRef.current?.getBoundingClientRect();
        const x = bounds ? bounds.left + bounds.width / 2 : window.innerWidth / 2;
        const y = bounds ? bounds.top + bounds.height / 2 : window.innerHeight / 2;
        const radius = Math.ceil(Math.max(
          Math.hypot(x, y),
          Math.hypot(window.innerWidth - x, y),
          Math.hypot(x, window.innerHeight - y),
          Math.hypot(window.innerWidth - x, window.innerHeight - y),
        ));
        const closed = `circle(0px at ${x}px ${y}px)`;
        const open = `circle(${radius}px at ${x}px ${y}px)`;
        const pseudoElement = `::view-transition-${next === 'light' ? 'new' : 'old'}(root)`;

        wave = document.documentElement.animate(
          { clipPath: next === 'light' ? [closed, open] : [open, closed] },
          {
            duration: safeDuration,
            easing: 'cubic-bezier(0.4, 0, 0.2, 1)',
            fill: 'both',
            pseudoElement,
          } as KeyframeAnimationOptions,
        );
        await wave.finished;
      } catch {
        // If a snapshot or animation fails, keep the selected theme and release the page.
      } finally {
        transition.skipTransition();
        wave?.cancel();
        window.clearTimeout(watchdog);
      }
      await transition.finished.catch(() => {});
    } catch {
      commit();
    } finally {
      locked.current = false;
      setBusy(false);
    }
  };

  return (
    <button
      ref={buttonRef}
      type="button"
      className={`theme-toggle ${theme}`}
      aria-label={`Cambiar a tema ${theme === 'dark' ? 'claro' : 'oscuro'}`}
      aria-pressed={theme === 'light'}
      aria-busy={busy}
      disabled={busy}
      onClick={toggle}
    >
      <Moon size={14} aria-hidden="true" />
      <span className="theme-toggle-knob" />
      <Sun size={14} aria-hidden="true" />
    </button>
  );
}
