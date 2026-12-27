"use client";
import { useState } from "react";
import { PublicShell, StaffShell } from "../../components/shells";
import { Feedback } from "../../components/feedback";
import { staff, type Item, type Role } from "../../lib/navigation";
export default function AccountShell({
  role,
  error,
  unread,
}: {
  role: Role;
  error?: boolean;
  unread?: number;
}) {
  const [publicView, setPublic] = useState(false);
  const [selected, setSelected] = useState<Item>();
  const content = (
    <main className="card m-6">
      <h1 className="h3 mb-4">{selected?.name || "Navigation shell"}</h1>
      {error ? (
        <Feedback
          state="error"
          title="Session unavailable"
          retry={() => location.reload()}
        >
          Only public navigation is available.
        </Feedback>
      ) : (
        <Feedback state="unavailable" title="Screen unavailable">
          This preview contains navigation only.
        </Feedback>
      )}
      <a href="/" className="inline-link inline-flex items-center min-h-11">
        Component showcase
      </a>
    </main>
  );
  const props = {
    children: content,
    onNavigate: setSelected,
    onSwitch: () => {
      setSelected(undefined);
      setPublic(!publicView);
    },
  };
  return staff(role) && !publicView ? (
    <StaffShell
      {...props}
      role={role}
      unread={unread}
      active={
        selected?.key ??
        (role === "mechanic"
          ? "shift"
          : role === "store_manager"
            ? "stock"
            : "dashboard")
      }
    />
  ) : (
    <PublicShell {...props} role={role} active={selected?.key ?? "home"} />
  );
}
