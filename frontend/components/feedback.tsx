"use client";
import { motion, MotionConfig } from "framer-motion";
import { CircleAlert, Inbox, LockKeyhole } from "lucide-react";
import type { ReactNode } from "react";
import { Button } from "./controls";

export function Fade({ children }: { children: ReactNode }) {
  return (
    <MotionConfig reducedMotion="user">
      <motion.div
        className="fade"
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.25 }}
      >
        {children}
      </motion.div>
    </MotionConfig>
  );
}
export function Status({ live, label }: { live: boolean; label: string }) {
  return (
    <span className="status caption" data-live={live}>
      <span aria-hidden />
      {label}
    </span>
  );
}
export function Skeleton({ kind }: { kind: "table" | "products" }) {
  return (
    <div role="status" aria-label="Loading" className={"skeleton " + kind}>
      <span className="sr-only">Loading</span>
      {Array.from({ length: kind === "table" ? 4 : 3 }, (_, i) => (
        <div key={i} />
      ))}
    </div>
  );
}
export function Feedback({
  state,
  title,
  children,
  retry,
}: {
  state: "empty" | "error" | "unavailable";
  title: string;
  children?: ReactNode;
  retry?: () => void;
}) {
  const Icon = { empty: Inbox, error: CircleAlert, unavailable: LockKeyhole }[
    state
  ];
  return (
    <div className="feedback" role={state === "error" ? "alert" : "status"}>
      <Icon
        className={state === "error" ? "text-danger" : "text-muted"}
        size={24}
      />
      <div>
        <strong className="form-label">{title}</strong>
        <div className="body-sm text-muted">{children}</div>
      </div>
      {state === "error" && retry && (
        <Button variant="outline" onClick={retry}>
          Retry
        </Button>
      )}
    </div>
  );
}
