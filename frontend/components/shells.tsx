"use client";
import { motion } from "framer-motion";
import { timing, useHydratedReducedMotion } from "./motion";
import { Word, useTranslate } from "../lib/language";
import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  Bell,
  Menu,
  Search,
  ChevronDown,
  PanelLeftClose,
  PanelLeftOpen,
  ArrowUpRight,
  CircleUserRound,
  Command,
  LayoutDashboard,
  CalendarDays,
  Wrench,
  UsersRound,
  CarFront,
  Boxes,
  ShoppingBag,
  FileText,
  ChartNoAxesCombined,
  Settings2,
  ClipboardList,
  Clock,
  MessageSquare,
  Wallet,
  X,
} from "lucide-react";
import {
  accountItems,
  groups,
  item,
  publicItems,
  roles,
  staff,
  type Role,
  type Staff,
  type Item,
  type Destination,
} from "../lib/navigation";
import { Button, Dialog } from "./controls";
import { Avatar } from "./media";
import type { ApiRow } from "../lib/api";

type Props = {
  active: Destination;
  onNavigate: (entry: Item) => void;
  children: ReactNode;
  onSwitch?: () => void;
};
const icons = {
  dashboard: LayoutDashboard,
  shift: LayoutDashboard,
  stock: LayoutDashboard,
  bookings: CalendarDays,
  jobs: Wrench,
  workforce: UsersRound,
  vehicles: CarFront,
  inventory: Boxes,
  orders: ShoppingBag,
  invoices: FileText,
  reports: ChartNoAxesCombined,
  settings: Settings2,
  audit: ClipboardList,
  accounts: UsersRound,
  assigned: Wrench,
  schedule: CalendarDays,
  attendance: Clock,
  requests: ClipboardList,
  store: ShoppingBag,
  reviews: MessageSquare,
  expenses: Wallet,
};
function Brand() {
  return (
    <span className="brand">
      <b>DAB</b>
      <i />
      <i /> <span>Automotive</span>
    </span>
  );
}

function Choices({
  items,
  onChoose,
}: {
  items: Item[];
  onChoose: (i: Item) => void;
}) {
  return (
    <div className="choices">
      {items.map((i) => (
        <button
          className="nav-link"
          type="button"
          key={i.key}
          onClick={() => onChoose(i)}
        >
          <Word>{i.name}</Word>
          <ArrowUpRight size={16} />
        </button>
      ))}
    </div>
  );
}

export function PublicShell({
  role,
  active,
  onNavigate,
  children,
  onSwitch,
}: Props & { role: Role }) {
  const [menu, setMenu] = useState<"account" | "menu">();
  const links = publicItems(role);
  const choose = (entry: Item) => {
    setMenu(undefined);
    onNavigate(entry);
  };
  return (
    <>
      <header className="public-header bg-glass">
        <div className="public-row">
          <button className="logo" onClick={() => choose(item("home"))}>
            <Brand />
            <span className="sr-only"> home</span>
          </button>
          <nav aria-label="Public navigation">
            {links.map((i) => (
              <button
                key={i.key}
                aria-current={active === i.key ? "page" : undefined}
                className="nav-link"
                onClick={() => choose(i)}
              >
                <Word>{i.name}</Word>
              </button>
            ))}
          </nav>
          <button
            className="pill nav-link"
            aria-haspopup="dialog"
            onClick={() => setMenu("account")}
          >
            <CircleUserRound size={18} />
            <Word>{roles[role]}</Word>
            <ChevronDown size={16} />
          </button>
          {role === "guest" && (
            <Button className="sign-in" onClick={() => choose(item("login"))}>
              <Word>Sign in</Word>
              <ArrowUpRight size={18} />
            </Button>
          )}
          <Button
            className="mobile"
            variant="icon"
            aria-label="Open public navigation"
            onClick={() => setMenu("menu")}
          >
            <Menu size={20} />
          </Button>
        </div>
      </header>
      {menu && (
        <Dialog
          title={menu === "menu" ? "Navigation" : roles[role]}
          onClose={() => setMenu(undefined)}
        >
          <Choices
            items={[...(menu === "menu" ? links : []), ...accountItems(role)]}
            onChoose={choose}
          />
          {staff(role) && onSwitch && (
            <Button
              onClick={() => {
                setMenu(undefined);
                onSwitch();
              }}
            >
              My workspace
            </Button>
          )}
        </Dialog>
      )}
      {children}
    </>
  );
}

export function StaffShell({
  role,
  active,
  unread,
  notificationItems = [],
  notificationLoading = false,
  notificationError = "",
  onLoadNotifications,
  onNavigate,
  children,
  onSwitch,
}: Props & {
  role: Staff;
  unread?: number;
  notificationItems?: ApiRow[];
  notificationLoading?: boolean;
  notificationError?: string;
  onLoadNotifications?: () => void;
}) {
  const reduced = useHydratedReducedMotion();
  const [compact, setCompact] = useState(false);
  const [dialog, setDialog] = useState<"menu" | "search" | "account">();
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const notificationAnchor = useRef<HTMLDivElement>(null);
  const [query, setQuery] = useState("");
  const tr = useTranslate();
  const sections = groups(role);
  const choices = [...sections.flatMap((s) => s.items), ...accountItems(role)];
  const results = choices.filter((i) =>
    (i.name + " " + tr(i.name))
      .toLowerCase()
      .includes(query.trim().toLowerCase()),
  );
  const choose = (i: Item) => {
    setDialog(undefined);
    setNotificationsOpen(false);
    onNavigate(i);
  };
  const search = () => {
    setNotificationsOpen(false);
    setQuery("");
    setDialog("search");
  };
  useEffect(() => {
    function hotkey(e: KeyboardEvent) {
      if (
        (e.metaKey || e.ctrlKey) &&
        e.key.toLowerCase() === "k" &&
        !document.querySelector("dialog[open]")
      ) {
        e.preventDefault();
        search();
      }
    }
    window.addEventListener("keydown", hotkey);
    return () => window.removeEventListener("keydown", hotkey);
  }, []);
  useEffect(() => {
    if (!notificationsOpen) return;
    function dismissOutside(event: PointerEvent) {
      if (!notificationAnchor.current?.contains(event.target as Node))
        setNotificationsOpen(false);
    }
    function dismissOnEscape(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      setNotificationsOpen(false);
      notificationAnchor.current
        ?.querySelector<HTMLButtonElement>(".bell")
        ?.focus({ preventScroll: true });
    }
    document.addEventListener("pointerdown", dismissOutside);
    document.addEventListener("keydown", dismissOnEscape);
    return () => {
      document.removeEventListener("pointerdown", dismissOutside);
      document.removeEventListener("keydown", dismissOnEscape);
    };
  }, [notificationsOpen]);
  function toggleNotifications() {
    const opening = !notificationsOpen;
    setNotificationsOpen(opening);
    if (opening) onLoadNotifications?.();
  }
  function links(collapsed: boolean) {
    return (
      <nav aria-label="Staff navigation">
        {sections.map((s) => (
          <section key={s.label}>
            <div className="eyebrow">
              <Word>{s.label}</Word>
            </div>
            {s.items.map((entry) => {
              const Icon = icons[entry.key as keyof typeof icons];
              return (
                <button
                  className="rail-link nav-link"
                  aria-label={tr(entry.name)}
                  title={collapsed ? entry.name : undefined}
                  key={entry.key}
                  aria-current={active === entry.key ? "page" : undefined}
                  onClick={() => choose(entry)}
                >
                  <Icon size={20} strokeWidth={1.8} />
                  {!collapsed && (
                    <motion.span
                      initial={reduced ? false : { opacity: 0 }}
                      animate={{ opacity: 1 }}
                      transition={reduced ? { duration: 0 } : timing}
                    >
                      {tr(entry.name)}
                    </motion.span>
                  )}
                </button>
              );
            })}
          </section>
        ))}
      </nav>
    );
  }
  return (
    <motion.div
      className="staff-layout"
      data-compact={compact}
      initial={false}
      animate={{ "--rail-size": compact ? "80px" : "260px" }}
      transition={reduced ? { duration: 0 } : timing}
    >
      <aside className="rail">
        <div className="rail-header">
          {!compact && <Brand />}
          <Button
            variant="icon"
            aria-label={compact ? "Expand sidebar" : "Collapse sidebar"}
            aria-expanded={!compact}
            onClick={() => setCompact(!compact)}
          >
            {compact ? (
              <PanelLeftOpen size={20} />
            ) : (
              <PanelLeftClose size={20} />
            )}
          </Button>
        </div>
        {links(compact)}
        <button
          className="rail-account nav-link"
          aria-label={roles[role] + " account"}
          onClick={() => setDialog("account")}
        >
          <Avatar name={roles[role]} active />
          {!compact && (
            <>
              <Word>{roles[role]}</Word>
              <ChevronDown className="ml-auto" size={16} />
            </>
          )}
        </button>
      </aside>
      <div className="workspace">
        <header className="staff-header">
          <Button
            className="mobile"
            variant="icon"
            aria-label="Open staff navigation"
            onClick={() => setDialog("menu")}
          >
            <Menu size={20} />
          </Button>
          <span className="h4">
            {tr(choices.find((i) => i.key === active)?.name || "Dashboard")}
          </span>
          <button
            className="search body-sm"
            aria-label="Search workspace"
            aria-keyshortcuts="Control+K Meta+K"
            onClick={search}
          >
            <Search size={18} />
            <span>Search workspace</span>
            <kbd aria-hidden="true">
              <Command size={14} />
            </kbd>
          </button>
          <div className="notification-anchor" ref={notificationAnchor}>
            <Button
              className="bell"
              variant="icon"
              aria-label={
                "Notifications" +
                (unread === undefined ? "" : ", " + unread + " unread")
              }
              aria-expanded={notificationsOpen}
              onClick={toggleNotifications}
            >
              <Bell size={22} />
              {!!unread && <span>{unread > 99 ? "99+" : unread}</span>}
            </Button>
            {notificationsOpen && (
              <section
                className="notification-popover"
                id="staff-notifications"
                role="region"
                aria-label={tr("Notifications")}
                aria-busy={notificationLoading || undefined}
              >
                <div className="notification-heading">
                  <div>
                    <h2 id="staff-notifications-title" className="h4">
                      <Word>Notifications</Word>
                    </h2>
                    <p className="notification-count">
                      {unread ?? 0} <Word>unread</Word>
                    </p>
                  </div>
                  <Button
                    variant="icon"
                    className="notification-close"
                    aria-label="Close notifications"
                    onClick={() => setNotificationsOpen(false)}
                  >
                    <X size={18} />
                  </Button>
                </div>
                {notificationLoading ? (
                  <div
                    className="notification-loading"
                    role="status"
                    aria-label="Loading notifications"
                  >
                    <span />
                    <span />
                    <span />
                  </div>
                ) : notificationError ? (
                  <div className="notification-feedback">
                    <p role="alert">{notificationError}</p>
                    {onLoadNotifications && (
                      <Button
                        variant="outline"
                        onClick={onLoadNotifications}
                      >
                        <Word>Retry</Word>
                      </Button>
                    )}
                  </div>
                ) : notificationItems.length ? (
                  <ul className="notification-list">
                    {notificationItems.map((notice, index) => {
                      const title =
                        typeof notice.title === "string" && notice.title.trim()
                          ? notice.title
                          : typeof notice.type === "string" && notice.type.trim()
                            ? notice.type
                            : "Notification";
                      const message =
                        typeof notice.message === "string"
                          ? notice.message.trim()
                          : "";
                      const createdAt =
                        typeof notice.created_at === "string"
                          ? notice.created_at
                          : "";
                      const timestamp = Date.parse(createdAt);
                      const key =
                        typeof notice.id === "string" ||
                        typeof notice.id === "number"
                          ? notice.id
                          : `${createdAt}-${index}`;
                      return (
                        <li key={key}>
                          <button
                            className="notification-item"
                            data-unread={notice.is_read === false}
                            aria-label={`${notice.is_read === false ? "Unread" : "Read"}: ${title}${message ? ". " + message : ""}`}
                            onClick={() => choose(item("notifications"))}
                          >
                            <span
                              className="notification-status"
                              aria-hidden="true"
                            />
                            <span className="notification-copy">
                              <strong>{title}</strong>
                              {message && <span>{message}</span>}
                              {Number.isFinite(timestamp) && (
                                <time dateTime={createdAt}>
                                  {new Intl.DateTimeFormat(undefined, {
                                    timeZone: "Asia/Karachi",
                                    dateStyle: "medium",
                                    timeStyle: "short",
                                  }).format(timestamp)}
                                </time>
                              )}
                            </span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                ) : (
                  <p className="notification-empty" role="status">
                    {onLoadNotifications
                      ? tr("You're all caught up.")
                      : tr(
                          "Notification preview is unavailable in this component showcase.",
                        )}
                  </p>
                )}
                <Button
                  variant="ghost"
                  className="notification-view-all"
                  onClick={() => choose(item("notifications"))}
                >
                  <Word>View all notifications</Word>
                  <ArrowUpRight size={16} aria-hidden="true" />
                </Button>
              </section>
            )}
          </div>
        </header>
        {children}
      </div>
      {dialog && (
        <Dialog
          title={
            dialog === "search"
              ? "Search workspace"
              : dialog === "menu"
                ? "Workspace"
                : roles[role]
          }
          onClose={() => setDialog(undefined)}
        >
          {dialog === "search" ? (
            <>
              <input
                className="field input-text"
                aria-label="Search destinations"
                placeholder="Search destinations"
                data-initial-focus
                onChange={(e) => setQuery(e.target.value)}
                value={query}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && results.length) choose(results[0]);
                }}
              />
              {results.length ? (
                <Choices items={results} onChoose={choose} />
              ) : (
                <p role="status" className="text-muted mt-4">
                  No destinations found
                </p>
              )}
            </>
          ) : (
            <>
              {dialog === "menu" && links(false)}
              <Choices items={accountItems(role)} onChoose={choose} />
              {onSwitch && (
                <Button
                  variant="outline"
                  onClick={() => {
                    setDialog(undefined);
                    onSwitch();
                  }}
                >
                  Public view
                </Button>
              )}
            </>
          )}
        </Dialog>
      )}
    </motion.div>
  );
}
