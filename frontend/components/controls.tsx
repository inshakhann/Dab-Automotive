"use client";
import {
  useEffect,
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
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => {
    const el = ref.current!;
    const previous = document.activeElement;
    el.showModal();
    el.querySelector<HTMLElement>("[data-initial-focus]")?.focus();
    return () => {
      el.close();
      if (previous instanceof HTMLElement) previous.focus();
    };
  }, []);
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
        onClose();
      }}
      onClick={(e) => {
        if (e.target === ref.current) onClose();
      }}
    >
      <div className="dialog-inner">
        <div className="flex items-center justify-between gap-4 mb-4">
          <h2 className="h4" id={id}>
            {title}
          </h2>
          <Button variant="icon" aria-label="Close dialog" onClick={onClose}>
            <X size={20} />
          </Button>
        </div>
        {children}
      </div>
    </dialog>
  );
}

export function SlideConfirm({
  label,
  onConfirm,
  disabled = false,
}: {
  label: string;
  onConfirm: () => void;
  disabled?: boolean;
}) {
  const [distance, setDistance] = useState(0);
  const [open, setOpen] = useState(false);
  const drag = useRef<{ id: number; start: number; max: number } | null>(null);
  const suppress = useRef(false);
  function reset() {
    drag.current = null;
    setDistance(0);
  }
  return (
    <>
      <button
        className="slide button-text"
        type="button"
        disabled={disabled}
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
        onPointerCancel={reset}
        onLostPointerCapture={reset}
        onKeyDown={(e) => {
          if (e.key === "Escape") {
            suppress.current = true;
            reset();
          }
        }}
      >
        <span
          className="thumb"
          style={{ transform: "translateX(" + distance + "px)" }}
        >
          <ArrowRight size={20} />
        </span>
        {label}
        <ChevronsRight className="chevrons" size={20} />
      </button>
      {open && !disabled && (
        <Dialog title={label} onClose={() => setOpen(false)}>
          <p className="text-secondary mb-6">
            Confirm this action to continue.
          </p>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={() => {
                setOpen(false);
                onConfirm();
              }}
            >
              Confirm
            </Button>
          </div>
        </Dialog>
      )}
    </>
  );
}
