"use client";
import {
  useEffect,
  useLayoutEffect,
  useId,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type ReactNode,
} from "react";
import {
  ArrowRight,
  Check,
  ChevronsRight,
  LoaderCircle,
  X,
} from "lucide-react";

import { motion } from "framer-motion";
import { useTranslate } from "../lib/language";
import { timing, useHydratedReducedMotion } from "./motion";

type Base = Omit<ButtonHTMLAttributes<HTMLButtonElement>, "children"> & {
  loading?: boolean;
  children: ReactNode;
};
type Props = Base &
  (
    | { variant?: "primary" | "outline" | "ghost" | "danger" | "approve" }
    | { variant: "icon"; "aria-label": string }
  );
export function Button({
  variant = "primary",
  loading,
  children,
  disabled,
  className = "",
  type = "button",
  ...rest
}: Props) {
  return (
    <button
      {...rest}
      type={type}
      className={"action button-text " + className}
      data-variant={variant}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
    >
      {loading && (
        <LoaderCircle size={18} aria-hidden className="animate-spin" />
      )}
      {!loading || variant !== "icon" ? children : null}
    </button>
  );
}

export function FilterChip({
  pressed,
  onChange,
  children,
  disabled,
}: {
  pressed: boolean;
  onChange: (next: boolean) => void;
  children: ReactNode;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      className="chip nav-link"
      aria-pressed={pressed}
      disabled={disabled}
      onClick={() => onChange(!pressed)}
    >
      {pressed && <Check size={16} aria-hidden />}
      {children}
    </button>
  );
}

export function Dialog({
  title,
  children,
  onClose,
}: {
  title: string;
  children: ReactNode;
  onClose: () => void;
}) {
  const tr = useTranslate();
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  const reduced = useHydratedReducedMotion();
  const [closing, setClosing] = useState(false);
  useLayoutEffect(() => {
    const el = ref.current!;
    const previous = document.activeElement;
    el.showModal();
    el.querySelector<HTMLElement>("[data-initial-focus]")?.focus();
    return () => {
      el.close();
      if (previous instanceof HTMLElement && previous.isConnected)
        previous.focus({ preventScroll: true });
    };
  }, []);
  function close() {
    if (!closing) setClosing(true);
  }
  function trap(event: React.KeyboardEvent<HTMLDialogElement>) {
    if (event.key !== "Tab") return;
    const controls = Array.from(
      event.currentTarget.querySelectorAll<HTMLElement>(
        'button:not(:disabled),input:not(:disabled),select:not(:disabled),textarea:not(:disabled),a[href],summary,[tabindex="0"]',
      ),
    ).filter((el) => el.getClientRects().length > 0);
    const first = controls[0],
      last = controls.at(-1);
    if (!first || !last) return;
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }
  return (
    <dialog
      onKeyDown={trap}
      ref={ref}
      aria-labelledby={id}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <motion.div
        className="dialog-inner"
        initial={reduced ? false : { opacity: 0, y: 8, scale: 0.98 }}
        animate={
          closing
            ? { opacity: 0, y: 6, scale: 0.985 }
            : { opacity: 1, y: 0, scale: 1 }
        }
        transition={reduced ? { duration: 0 } : timing}
        onAnimationComplete={() => {
          if (closing) onClose();
        }}
      >
        <div className="flex items-center justify-between gap-4 mb-4">
          <h2 className="h4" id={id}>
            {tr(title)}
          </h2>
          <Button variant="icon" aria-label="Close dialog" onClick={close}>
            <X size={20} />
          </Button>
        </div>
        {children}
      </motion.div>
    </dialog>
  );
}

export function SlideConfirm({
  label,
  onConfirm,
  disabled = false,
}: {
  label: string;
  onConfirm: () => void | Promise<void>;
  disabled?: boolean;
}) {
  const [distance, setDistance] = useState(0);
  const reduced = useHydratedReducedMotion();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const locked = useRef(false);
  const button = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const drag = useRef<{ id: number; start: number; max: number } | null>(null);
  const suppress = useRef(false);
  async function confirm() {
    if (locked.current || disabled) return;
    locked.current = true;
    setFailed(false);
    setOpen(false);
    try {
      const pending = onConfirm();
      if (pending) {
        setBusy(true);
        await pending;
      }
    } catch {
      setFailed(true);
    } finally {
      locked.current = false;
      setBusy(false);
    }
  }
  useEffect(() => {
    if (disabled) {
      reset();
      setOpen(false);
    }
  }, [disabled]);
  function reset() {
    drag.current = null;
    setDistance(0);
  }
  return (
    <>
      <button
        ref={button}
        className="slide button-text"
        aria-busy={busy || undefined}
        data-dragging={distance > 0}
        type="button"
        disabled={disabled || busy}
        aria-haspopup="dialog"
        aria-label={label}
        onClick={(e) => {
          if (e.detail === 0 || !suppress.current) setOpen(true);
        }}
        onPointerDown={(e) => {
          suppress.current = false;
          if (
            e.button !== 0 ||
            !e.isPrimary ||
            e.clientX - e.currentTarget.getBoundingClientRect().left > 56
          )
            return;
          button.current?.focus({ preventScroll: true });
          e.currentTarget.setPointerCapture(e.pointerId);
          drag.current = {
            id: e.pointerId,
            start: e.clientX,
            max: e.currentTarget.clientWidth - 52,
          };
        }}
        onPointerMove={(e) => {
          const d = drag.current;
          if (!d || d.id !== e.pointerId) return;
          const x = Math.max(0, Math.min(d.max, e.clientX - d.start));
          if (x > 4) suppress.current = true;
          setDistance(x);
        }}
        onPointerUp={(e) => {
          const d = drag.current;
          if (d && d.id === e.pointerId) {
            if (!disabled && d.max > 0 && e.clientX - d.start >= d.max * 0.9)
              setOpen(true);
            reset();
          }
        }}
        onPointerCancel={() => {
          suppress.current = true;
          reset();
        }}
        onLostPointerCapture={reset}
        onKeyDown={(e) => {
          if (e.key === "Escape") {
            suppress.current = true;
            reset();
          }
        }}
      >
        <motion.span
          className="thumb"
          animate={{ x: distance }}
          transition={distance || reduced ? { duration: 0 } : timing}
        >
          {busy ? (
            <LoaderCircle size={20} className="animate-spin" />
          ) : (
            <ArrowRight size={20} />
          )}
        </motion.span>
        {label}
        <ChevronsRight className="chevrons" size={20} />
      </button>
      {failed && <span role="alert">Could not confirm. Please try again.</span>}
      {open && !disabled && (
        <Dialog title={label} onClose={() => setOpen(false)}>
          <p className="text-secondary mb-6">
            Confirm this action to continue.
          </p>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button onClick={confirm} loading={busy}>
              Confirm
            </Button>
          </div>
        </Dialog>
      )}
    </>
  );
}
