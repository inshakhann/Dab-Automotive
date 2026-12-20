"use client";
import {
  Word,
  LanguageButton,
  saveLanguage,
  useTranslate,
} from "../lib/language";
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
import { api, Form, go, Link, choose, Read } from "./ui";
import Office from "./office";

function Login() {
  const tr = useTranslate();
  const [mode, set] = useState("login"),
    [email, save] = useState(""),
    [notice, say] = useState("");
  const signup = mode === "register",
    reset = mode === "reset-password",
    forgot = mode === "forgot-password";
  return (
    <section className="card stack access">
      <h2 className="h2">
        {tr(
          signup
            ? "Create account"
            : reset
              ? "Enter your code"
              : forgot
                ? "Recover access"
                : "Welcome back",
        )}
      </h2>
      {notice && <p role="status">{notice}</p>}
      {signup && (
        <p>
          <Word>Staff accounts require approval before sign-in.</Word>
        </p>
      )}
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
          const r = await api("auth/" + mode, "POST", v);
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
function Profile() {
  return (
    <Read path="users/me">
      {({ user }, refresh) => (
        <section className="card stack">
          <h2 className="h3">{user.email}</h2>
          <Form
            fields={[
              "full_name",
              "phone:tel",
              choose("preferred_language", ["en", "ur"]),
            ]}
            initial={user}
            submit="Save profile"
            run={async (v) => {
              await api("users/me", "PUT", v);
              if (
                v.preferred_language &&
                v.preferred_language !== user.preferred_language
              )
                return saveLanguage(v.preferred_language === "ur");
              refresh();
            }}
          />
        </section>
      )}
    </Read>
  );
}
function Home({ role }: { role: Role }) {
  return (
    <>
      <section className="drive">
        <div className="stack">
          <div className="eyebrow text-accent">
            DAB / <Word>Workshop & parts</Word>
          </div>
          <h1 className="hero-title">
            <Word>Your car.</Word>
            <br />
            <em>
              <Word>In your hands.</Word>
            </em>
          </h1>
          <p>
            Sign in to manage your account. Staff access depends on your
            assigned role.
          </p>
          <div className="actions">
            {role === "guest" ? (
              <Link to="login">Sign in</Link>
            ) : (
              <Link to="profile">Profile</Link>
            )}
            {(role === "owner" || role === "administrator") && (
              <Link to="dashboard">Dashboard</Link>
            )}
          </div>
        </div>
      </section>
    </>
  );
}

const available = (entry: Item) =>
  [
    "home",
    "login",
    "profile",
    "logout",
    "accounts",
    "audit",
    "settings",
    "expenses",
    "dashboard",
    "reports",
  ].includes(entry.key);
export default function Application({
  demo,
  role,
  requested,
  error,
}: {
  role: Role;
  demo: boolean;
  requested: string;
  error?: boolean;
}) {
  const team = staff(role)
    ? groups(role)
        .flatMap((s) => s.items)
        .filter(available)
    : [];
  const start = team[0]?.key || (role === "guest" ? "home" : "profile");
  const view = (requested || start) as Destination;
  const allowed = [...team, ...publicItems(role), ...accountItems(role)].some(
    (i) => i.key === view && available(i),
  );
  const key = allowed ? view : role === "guest" ? "login" : start;
  const [problem, report] = useState("");
  useEffect(() => {
    if (role === "guest") return;
    const check = () =>
      api("users/me")
        .then((r) => {
          if (r.user.role !== role) location.replace("/");
        })
        .catch(() => report("Session check failed. Please sign in again."));
    const t = setInterval(check, 60000);
    window.addEventListener("pageshow", check);
    return () => {
      clearInterval(t);
      window.removeEventListener("pageshow", check);
    };
  }, [role]);
  async function navigate(i: Item) {
    if (i.key !== "logout") return go(i.key);
    try {
      await api("logout", "POST");
      location.replace("/");
    } catch {
      report("Could not sign out. Please retry.");
    }
  }
  const content = (
    <main id="main" className="app-main">
      <div style={{ textAlign: "end" }}>
        <LanguageButton />
      </div>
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
                <Word>{item(key).name}</Word>
              </h1>
            </div>
          )}
          {key === "home" ? (
            <Home role={role} />
          ) : key === "login" ? (
            <Login />
          ) : key === "logout" ? (
            <Form
              submit="Sign out"
              quiet
              run={() => navigate(item("logout"))}
            />
          ) : key === "profile" ? (
            <Profile />
          ) : (
            <Office demo={demo} view={key} role={role} />
          )}
        </div>
      </Fade>
    </main>
  );
  const props = {
    available,
    active: key,
    onNavigate: navigate,
    children: content,
  };
  return staff(role) && team.length > 0 && key !== "home" ? (
    <StaffShell {...props} role={role} onSwitch={() => go("home")} />
  ) : (
    <PublicShell {...props} role={role} onSwitch={() => go(start)} />
  );
}
