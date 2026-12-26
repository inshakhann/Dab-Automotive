"use client";
import {Word, LanguageButton,useTranslate} from "../lib/language";
import { GarageOverview } from "./overview";
import { useEffect, useState } from "react";
import { PublicShell, StaffShell } from "../components/shells";
import { Fade } from "../components/feedback";
import {
  item,
  groups,
  staff,
  publicItems,
  accountItems,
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
import { WorkshopInfo } from "./workshop-info";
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
    forgot = mode === "forgot-password";
  return (
    <section className="card stack access" data-login-ready={hydrated}>
      <h2 className="h2">
        {tr(signup
          ? "Create account"
          : reset
            ? "Enter your code"
            : forgot
              ? "Recover access"
              : "Welcome back")}
      </h2>
      {notice && <p role="status">{notice}</p>}
      {auth.error && <p role="alert">{auth.error}</p>}
      {signup && <p><Word>Staff accounts require approval before sign-in.</Word></p>}
      <Form
        key={mode}
        initial={{ email }}
        fields={[
          "email:email",
          ...(signup
            ? [
                "full_name",
                "phone:tel",
                choose(
                  "role",
                  ["customer", "mechanic", "store_manager"],
                  "Account type",
                ),
              ]
            : []),
          ...(reset
            ? ["otp", "new_password:password", "confirm_password:password"]
            : forgot
              ? []
              : ["password:password"]),
        ]}
        quiet
        submit={
          signup
            ? "Register"
            : reset
              ? "Reset password"
              : forgot
                ? "Request code"
                : "Sign in"
        }
        run={async (v) => {
          if (reset && v.new_password !== v.confirm_password)
            throw Error("Passwords must match.");
          const r =
            mode === "login"
              ? await dispatch(login({ email: v.email, password: v.password })).unwrap()
              : await api("auth/" + mode, "POST", v);
          save(v.email);
          if (mode === "login") {
            location.replace("/");
            return;
          }
          say(r.message || "Request accepted.");
          set(forgot ? "reset-password" : "login");
        }}
      />
      <div className="actions">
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
    <>
      <section className="drive">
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
      <div className="records">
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
          <article key={to} className="card stack">
            <h2 className="h3"><Word>{name}</Word></h2>
            <p><Word>{copy}</Word></p>
            <Link to={to}><Word>{name}</Word></Link>
          </article>
        ))}
      </div>
    </>
  );
}
function Garage() {
  const p = useData("customers/me");
  if (p.error?.status === 404)
    return (
      <section className="card stack">
        <h2 className="h3"><Word>Set up your garage</Word></h2>
        <Link to="profile"><Word>Activate your garage profile first</Word></Link>
      </section>
    );
  return (
    p.wait || (
      <>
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
        <Read path="dashboard/user" poll={30000}>
          {(r) => <GarageOverview data={r.dashboard} />}
        </Read>
      </>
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
  useEffect(() => setHydrated(true), []);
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
    <main id="main" className="app-main" data-app-ready={hydrated}>
      <div style={{textAlign:"end"}}><LanguageButton /></div>
      <Fade>
        <div className="stack">
          {(problem || error || !allowed) && (
            <p role="alert">
              {problem ||
                (error
                  ? "Session unavailable. Check your connection or sign in again."
                  : role === "guest"
                    ? "Please sign in to continue."
                    : "This area is unavailable for your account.")}
            </p>
          )}
          {key !== "home" && (
            <div>
              <div className="eyebrow text-accent">
                DAB / {role.replace("_", " ")}
              </div>
              <h1 className="h1">
                <Word>{key === "jobs" && role === "customer"
                  ? "Repair tracking"
                  : item(key).name}</Word>
              </h1>
            </div>
          )}
          {key === "home" ? (
            <Home role={role} />
          ) : key === "login" ? (
            <Login hydrated={hydrated} />
          ) : key === "logout" ? (
            <Form
              submit="Sign out"
              quiet
              run={() => navigate(item("logout"))}
            />
          ) : key === "profile" ? (
            <Profile customer={role === "customer"} />
          ) : key === "garage" ? (
            <Garage />
          ) : key === "notifications" ? (
            <>
              <Act
                label="Mark all read"
                method="PATCH"
                path="notifications/read-all"
                refresh={() => location.reload()}
              />
              <List
                path="notifications"
                poll={60000}
                render={(r, reload) => (
                  <>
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
                  </>
                )}
              />
            </>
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
      unread={unread}
      onSwitch={() => go("home")}
    />
  ) : (
    <PublicShell {...props} role={role} onSwitch={() => go(start)} />
  );
}
