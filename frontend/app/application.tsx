"use client";
import {Word, LanguageButton,useTranslate} from "../lib/language";
import { GarageOverview } from "./overview";
import { useEffect, useRef, useState } from "react";
import { PublicShell, StaffShell } from "../components/shells";
import { Fade } from "../components/feedback";
import {
  item,
  groups,
  staff,
  publicItems,
  accountItems,
  roles,
  type Role,
  type Destination,
  type Item,
} from "../lib/navigation";
import {
  api,
  Form,
  go,
  Link,
  List,
  useData,
  choose,
  Read,
  Facts,
  Act,
} from "./ui";
import type { ApiRow } from "../lib/api";
import { SiteFooter, WorkshopInfo } from "./workshop-info";
import { useAppDispatch, useAppSelector } from "../lib/hooks";
import { login } from "../lib/features/auth/authSlice";
import { Capacity } from "./workshop-history";
import Workshop from "./workshop";
import Store from "./store";
import Profile from "./customer-profile";
import Office from "./office";
import Community from "./community";

function Login({ hydrated }: { hydrated: boolean }) {
  const tr=useTranslate();
  const dispatch=useAppDispatch();
  const auth=useAppSelector((state)=>state.auth);
  const [mode, set] = useState("login"),
    [email, save] = useState(""),
    [notice, say] = useState("");
  const signup = mode === "register",
    reset = mode === "reset-password",
    forgot = mode === "forgot-password",
    verify = mode === "verify-email";
  return (
    <section
      className="card stack access auth-screen"
      data-login-ready={hydrated}
    >
      <header className="auth-heading">
        <span className="auth-emblem" aria-hidden="true">DAB</span>
        <h2 className="h2">
        {tr(signup
          ? "Create account"
          : verify
          ? "Confirm your email"
          : reset
            ? "Enter your code"
            : forgot
              ? "Recover access"
              : "Welcome back")}
        </h2>
      </header>
      {notice && <p role="status">{tr(notice)}</p>}
      {verify && <p><bdi>{email}</bdi></p>}
      {auth.error && <p role="alert">{tr(auth.error)}</p>}
      {signup && (
        <p className="auth-note">
          <Word>Staff accounts require approval before sign-in.</Word>
        </p>
      )}
      <div className="auth-form">
        <Form
          key={mode}
          initial={{ email }}
          fields={[
            ...(verify ? [] : ["email:email"]),
            ...(signup
              ? [
                  "full_name",
                  {
                    name: "phone",
                    type: "tel",
                    hint: "Example: 03001234567 or +923001234567.",
                  },
                  choose(
                    "role",
                    ["customer", "mechanic", "store_manager"],
                    "Account type",
                  ),
                ]
              : []),
            ...(verify
              ? [{ name: "otp", label: "OTP" }]
              : reset
              ? [
                  { name: "otp", label: "OTP" },
                  {
                    name: "new_password",
                    type: "password",
                    hint: "Use at least 8 characters.",
                  },
                  "confirm_password:password",
                ]
              : forgot
                ? []
                : [
                    {
                      name: "password",
                      type: "password",
                      hint: signup ? "Use at least 8 characters." : undefined,
                    },
                  ]),
          ]}
          quiet
          submit={
            signup
              ? "Register"
              : verify
              ? "Confirm email"
              : reset
                ? "Reset password"
                : forgot
                  ? "Request code"
                  : "Sign in"
          }
          run={async (v) => {
            if (reset && v.new_password !== v.confirm_password)
              throw Error("Passwords must match.");
            if (verify) {
              const r = await api("auth/verify-email", "POST", { ...v, email });
              say(r.message);
              set("login");
              return;
            }
            let r;
            try {
              r =
                mode === "login"
                  ? await dispatch(login({ email: v.email, password: v.password })).unwrap()
                  : await api("auth/" + mode, "POST", v);
            } catch (e) {
              if ((e as { code?: string }).code !== "EMAIL_NOT_VERIFIED") throw e;
              save(v.email);
              say((e as Error).message);
              set("verify-email");
              return;
            }
            save(v.email);
            if (mode === "login") {
              location.replace("/");
              return;
            }
            say(String(r.message || "Request accepted."));
            set(
              r.verification_required
                ? "verify-email"
                : forgot
                  ? "reset-password"
                  : "login",
            );
          }}
        />
        {verify && (
          <Form
            submit="Send a new code"
            run={() => api("auth/resend-verification", "POST", { email })}
          />
        )}
      </div>
      <div className="actions auth-switcher" role="group" aria-label="Account options">
        {Object.entries({
          login: "Sign in",
          register: "Create account",
          "forgot-password": "Forgot password?",
          "reset-password": "Already have a code?",
        })
          .filter(([key]) => key !== mode)
          .map(([key, label]) => (
            <button
              className="inline-link"
              key={key}
              onClick={() => {
                set(key);
                say("");
              }}
            >
              {tr(label)}
            </button>
          ))}
      </div>
    </section>
  );
}
function Home({ role }: { role: Role }) {
  return (
    <div className="screen-home">
      <section className="drive home-hero">
        <div className="stack">
          <div className="eyebrow text-accent">DAB / <Word>Workshop & parts</Word></div>
          <h1 className="hero-title">
            <Word>Your car.</Word>
            <br />
            <em><Word>In your hands.</Word></em>
          </h1>
          <p>
            <Word>Book a service, follow your repair and find parts that fit your vehicle.</Word>
          </p>
          <div className="actions">
            <Link to="services">Explore services</Link>
            {role !== "mechanic" && <Link to="store">Parts store</Link>}
          </div>
        </div>
      </section>
      <Capacity />
      <WorkshopInfo />
      <div className="records home-feature-grid">
        {[
          ["services", "Workshop", "Compare packages and service prices."],
          ...(staff(role)
            ? []
            : [
                [
                  "assistant",
                  "Ask DAB",
                  "Check service details and booking options.",
                ],
                [
                  role === "guest" ? "login" : "garage",
                  "My garage",
                  "Vehicles, appointments and repair updates.",
                ],
              ]),
        ].map(([to, name, copy]) => (
          <article
            key={to}
            className="card stack home-feature"
            data-destination={to}
          >
            <h2 className="h3"><Word>{name}</Word></h2>
            <p><Word>{copy}</Word></p>
            <Link to={to}><Word>{name}</Word></Link>
          </article>
        ))}
      </div>
    </div>
  );
}
function Garage() {
  const p = useData("customers/me");
  if (p.error?.status === 404)
    return (
      <section className="screen-garage">
        <div className="card stack garage-onboarding">
          <h2 className="h3"><Word>Set up your garage</Word></h2>
          <Link to="profile"><Word>Activate your garage profile first</Word></Link>
        </div>
      </section>
    );
  return (
    p.wait || (
      <section className="screen-garage">
        <section className="card stack garage-shortcuts">
          <h2 className="h3"><Word>My garage</Word></h2>
          <div className="actions">
          {(
            [
              "book",
              "vehicles",
              "myBookings",
              "jobs",
              "invoices",
              "myOrders",
              "reminders",
              "reviews",
              "assistant",
            ] as Destination[]
          ).map((k) => (
            <Link key={k} to={k}>
              {item(k).name}
            </Link>
          ))}
          </div>
        </section>
        <div className="garage-dashboard">
          <Read path="dashboard/user" poll={30000}>
            {(r) => <GarageOverview data={r.dashboard} />}
          </Read>
        </div>
      </section>
    )
  );
}
export default function Application({
  demo,
  role,
  requested,
  id,
  unread,
  error,
}: {
  role: Role;
  demo: boolean;
  requested: string;
  id?: number;
  unread?: number;
  error?: boolean;
}) {
  const team = staff(role) ? groups(role).flatMap((s) => s.items) : [];
  const start = team[0]?.key || (role === "customer" ? "garage" : "home");
  const view = (requested || start) as Destination;
  const allowed =
    [...team, ...publicItems(role), ...accountItems(role)].some(
      (i) => i.key === view,
    ) ||
    (view === "pickups" && ["owner", "administrator"].includes(role)) ||
    (view === "transactions" &&
      ["owner", "administrator", "store_manager"].includes(role));
  const key = allowed ? view : role === "guest" ? "login" : start;
  const [problem, report] = useState("");
  const [hydrated, setHydrated] = useState(false);
  const [notificationItems, setNotificationItems] = useState<ApiRow[]>([]);
  const [notificationLoading, setNotificationLoading] = useState(false);
  const [notificationError, setNotificationError] = useState("");
  const [notificationCount, setNotificationCount] = useState(unread);
  const notificationRequest = useRef(false);
  useEffect(() => setHydrated(true), []);
  useEffect(() => setNotificationCount(unread), [unread]);
  async function loadNotificationPreview() {
    if (notificationRequest.current) return;
    notificationRequest.current = true;
    setNotificationLoading(true);
    setNotificationError("");
    try {
      const result = await api("notifications?limit=5");
      if (!Array.isArray(result.notifications))
        throw Error("Notification response is invalid.");
      setNotificationItems(
        result.notifications.filter(
          (entry): entry is ApiRow =>
            typeof entry === "object" &&
            entry !== null &&
            !Array.isArray(entry),
        ),
      );
      const count = result.unreadCount;
      if (
        typeof count === "number" &&
        Number.isSafeInteger(count) &&
        count >= 0
      )
        setNotificationCount(count);
    } catch (error) {
      setNotificationError(
        error instanceof Error ? error.message : "Could not load notifications.",
      );
    } finally {
      notificationRequest.current = false;
      setNotificationLoading(false);
    }
  }
  useEffect(() => {
    if (role === "guest") return;
    const check = () =>
      api("users/me")
        .then((r) => {
          if (r.user.role !== role) location.replace("/");
        })
        .catch(() => report("Session check failed. Please sign in again."));
    const t = setInterval(check, 300000);
    window.addEventListener("pageshow", check);
    return () => {
      clearInterval(t);
      window.removeEventListener("pageshow", check);
    };
  }, [role]);
  async function navigate(i: Item) {
    if (i.key !== "logout") return go(i.key);
    try {
      await api("auth/logout", "POST");
      location.replace("/");
    } catch {
      report("Could not sign out. Please retry.");
    }
  }
  const content = (
    <main
      id="main"
      className="app-main"
      data-app-ready={hydrated}
      data-view={key}
    >
      <div style={{textAlign:"end"}}><LanguageButton /></div>
      <Fade>
        <div className="stack">
          {(problem || error || !allowed) && (
            <p role="alert">
              <Word>{problem ||
                (error
                  ? "Session unavailable. Check your connection or sign in again."
                  : role === "guest"
                    ? "Please sign in to continue."
                    : "This area is unavailable for your account.")}</Word>
            </p>
          )}
          {key !== "home" && (
            <div className="page-heading">
              <div className="eyebrow text-accent">
                DAB / <Word>{role === "guest" ? "Workshop & parts" : roles[role]}</Word>
              </div>
              <h1 className="h1">
                <Word>{key === "jobs" && role === "customer"
                  ? "Repair tracking"
                  : key === "login"
                    ? "Your account"
                    : item(key).name}</Word>
              </h1>
            </div>
          )}
          {key === "home" ? (
            <Home role={role} />
          ) : key === "login" ? (
            <Login hydrated={hydrated} />
          ) : key === "logout" ? (
            <section className="card stack signout-screen">
              <span className="auth-emblem" aria-hidden="true">DAB</span>
              <h2 className="h3"><Word>Sign out</Word></h2>
              <Form
                submit="Sign out"
                quiet
                run={() => navigate(item("logout"))}
              />
            </section>
          ) : key === "profile" ? (
            <Profile customer={role === "customer"} />
          ) : key === "garage" ? (
            <Garage />
          ) : key === "notifications" ? (
            <section className="screen-notifications">
              <div className="notification-toolbar card">
                <div className="notification-summary">
                  <span className="eyebrow"><Word>Notifications</Word></span>
                  <strong className="notification-total">
                    {notificationCount ?? 0}
                  </strong>
                  <span className="text-muted"><Word>unread</Word></span>
                </div>
              <Act
                label="Mark all read"
                method="PATCH"
                path="notifications/read-all"
                refresh={() => location.reload()}
              />
              </div>
              <List
                path="notifications"
                poll={60000}
                render={(r, reload) => (
                  <div
                    className="notification-record"
                    data-unread={!r.is_read}
                  >
                    <Facts data={r} />
                    {!r.is_read && (
                      <Act
                        label="Mark read"
                        method="PATCH"
                        path={"notifications/" + r.id + "/read"}
                        refresh={reload}
                      />
                    )}
                    <Act
                      label="Delete"
                      method="DELETE"
                      danger
                      confirm="Remove this notification?"
                      path={"notifications/" + r.id}
                      refresh={reload}
                    />
                  </div>
                )}
              />
            </section>
          ) : ["assistant", "reviews", "reminders"].includes(key) ? (
            <Community role={role} view={key} />
          ) : [
              "store",
              "cart",
              "orders",
              "myOrders",
              "inventory",
              "transactions",
              "requests",
              "stock",
            ].includes(key) ? (
            <Store view={key} role={role} id={id} />
          ) : [
              "accounts",
              "audit",
              "settings",
              "expenses",
              "dashboard",
              "reports",
            ].includes(key) ? (
            <Office demo={demo} view={key} role={role} />
          ) : (
            <Workshop demo={demo} view={key} role={role} id={id} />
          )}
        </div>
      </Fade>
    </main>
  );
  const props = { active: key, onNavigate: navigate, children: content };
  return staff(role) && !["home", "services"].includes(key) ? (
    <StaffShell
      {...props}
      role={role}
      unread={notificationCount}
      notificationItems={notificationItems}
      notificationLoading={notificationLoading}
      notificationError={notificationError}
      onLoadNotifications={loadNotificationPreview}
      onSwitch={() => go("home")}
    />
  ) : (
    <PublicShell {...props} role={role} onSwitch={() => go(start)}>
      {content}
      <SiteFooter />
    </PublicShell>
  );
}
