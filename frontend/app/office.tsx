import {Word} from "../lib/language";
import { Finance } from "./overview";
import { useState } from "react";
import {
  Act,
  api,
  choose,
  Facts,
  Form,
  Link,
  List,
  Read,
  today,
  type Row,
} from "./ui";
import type { Role } from "../lib/navigation";
const category = [
  "rent",
  "utilities",
  "salaries",
  "supplies",
  "maintenance",
  "marketing",
  "transport",
  "other",
];
const expense = [
  "title",
  choose("category", category),
  "amount:number",
  "expense_date:date",
  "notes?",
];
const range = ["start_date:date", "end_date:date"];
const profile = [
  "full_name",
  "email:email",
  "phone:tel",
  choose("preferred_language", ["en", "ur"], undefined, true),
];
function Accounts({ owner }: { owner: boolean }) {
  const role = choose("role", [
    "customer",
    "mechanic",
    "store_manager",
    "administrator",
    "owner",
  ]);
  return (
    <Read path="users/me">
      {({ user }) => (
        <section className="screen-accounts">
          <details className="card account-create">
            <summary><Word>Create approved account</Word></summary>
            <Form
              fields={[...profile, role, "password:password"]}
              confirm="Create this active account?"
              submit="Create account"
              run={async (v) => {
                await api("users", "POST", v);
                location.reload();
              }}
            />
          </details>
          <List
            path="users"
            paged
            filters={[
              choose(
                "status",
                ["pending", "active", "inactive", "rejected"],
                undefined,
                true,
              ),
            ]}
            render={(r, refresh) => {
              const path = "users/" + r.id;
              return (
                <article className="account-record" data-status={r.status}>
                  <h2 className="h3">{r.full_name}</h2>
                  <Facts data={r} omit={["full_name"]} />
                  {user.id !== r.id &&
                    (r.status === "pending" ? (
                      <Form
                        fields={[choose("decision", ["approve", "reject"])]}
                        confirm="Submit this staff decision? The server may notify the applicant."
                        submit="Review request"
                        run={async (v) => {
                          await api(path + "/staff-decision", "PUT", v);
                          refresh();
                        }}
                      />
                    ) : (
                      r.status !== "rejected" && (
                        <details>
                          <summary><Word>Manage account</Word></summary>
                          <Form
                            fields={profile}
                            initial={r}
                            submit="Save user"
                            run={async (v) => {
                              await api(path, "PUT", v);
                              refresh();
                            }}
                          />
                          <Form
                            fields={[role]}
                            initial={r}
                            submit="Change role"
                            confirm="Change privileges and revoke existing sessions?"
                            run={async (v) => {
                              await api(path + "/role", "PUT", v);
                              refresh();
                            }}
                          />
                          <Act
                            label={
                              r.status === "active" ? "Deactivate" : "Activate"
                            }
                            confirm="Change this account’s access?"
                            path={path + "/status"}
                            body={{
                              status:
                                r.status === "active" ? "inactive" : "active",
                            }}
                            refresh={refresh}
                          />
                        </details>
                      )
                    ))}
                </article>
              );
            }}
          />
        </section>
      )}
    </Read>
  );
}
export default function Office({
  view,
  role,
  demo,
}: {
  view: string;
  role: Role;
  demo: boolean;
}) {
  const owner = role === "owner";
  const [dates, set] = useState<Row>({
    start_date: today().slice(0, 8) + "01",
    end_date: today(),
  });
  switch (view) {
    case "accounts":
      return <Accounts owner={owner} />;
    case "audit":
      return (
        <section className="screen-audit">
        <List
          path="audit-logs"
          paged
          filters={[
            "action?",
            "actor_user_id:number?",
            "entity_type?",
            "entity_id:number?",
            "start_date:date?",
            "end_date:date?",
          ]}
          render={(r) => <article className="audit-record"><Facts data={r} /></article>}
        />
        </section>
      );
    case "settings":
      return (
        <section className="screen-settings">
          <p>
            Provider keys stay private. Google services and generative guidance
            remain unverified. Prompt changes do not alter deterministic booking
            or reminder rules.
          </p>
          <Read path="settings">
            {({ settings }, refresh) => (
              <div className="records settings-grid">
                {settings.map((s: Row) => (
                  <section
                    className="card stack setting-card"
                    key={s.key}
                    data-setting-type={s.type}
                  >
                    <h2 className="h4">{s.key}</h2>
                    {s.type === "secret" ? (
                      <>
                        <p>
                          {s.configured
                            ? "Configured · value hidden"
                            : "No saved key"}
                        </p>
                        {demo ? (
                          <p><Word>Key changes unavailable in the demo.</Word></p>
                        ) : (
                          <>
                            <Form
                              clear
                              fields={[
                                {
                                  name: "credential",
                                  label: "New provider key",
                                  type: "password",
                                },
                              ]}
                              submit="Save private key"
                              confirm={
                                "Replace the stored value for " +
                                s.key +
                                "? This does not enable the provider."
                              }
                              run={async (v) => {
                                if (!window.isSecureContext)
                                  throw Error("Use HTTPS or localhost.");
                                await api("settings", "PUT", {
                                  settings: { [s.key]: v.credential },
                                });
                                refresh();
                              }}
                            />
                            {s.configured && (
                              <Act
                                path="settings"
                                label="Remove stored key"
                                body={{ settings: { [s.key]: null } }}
                                refresh={refresh}
                                danger
                                confirm={
                                  "Remove the saved key for " + s.key + "?"
                                }
                              />
                            )}
                          </>
                        )}
                      </>
                    ) : (
                      <Form
                        fields={[
                          s.type === "boolean"
                            ? choose("value", ["true", "false"])
                            : {
                                name: "value",
                                optional: s.key.endsWith("_reply"),
                                label: s.key.endsWith("_reply") ? "Public reply (max 500 characters, blank restores default)" : undefined,
                                type:
                                  s.type === "integer"
                                    ? "number"
                                    : s.type === "url"
                                      ? "url"
                                      : "text",
                              },
                        ]}
                        initial={s}
                        submit="Update setting"
                        confirm={"Change " + s.key + " for the workshop?"}
                        run={async (v) => {
                          await api("settings", "PUT", {
                            settings: {
                              [s.key]:
                                s.type === "boolean"
                                  ? v.value === "true"
                                  : s.key.endsWith('_reply') ? v.value ?? '' : v.value,
                            },
                          });
                          refresh();
                        }}
                      />
                    )}
                  </section>
                ))}
              </div>
            )}
          </Read>
        </section>
      );
    case "expenses":
      return (
        <section className="screen-expenses">
          {owner && (
            <details className="card expense-create">
              <summary><Word>New expense</Word></summary>
              <Form
                fields={expense}
                submit="Add expense"
                run={async (v) => {
                  await api("expenses", "POST", v);
                  location.reload();
                }}
              />
            </details>
          )}
          <List
            paged
            path="expenses"
            filters={[
              choose("category", category, undefined, true),
              "start_date:date?",
              "end_date:date?",
            ]}
            render={(r, refresh) => (
              <article className="expense-record">
                <Facts data={r} />
                {owner && (
                  <details>
                    <summary><Word>Edit expense</Word></summary>
                    <Form
                      fields={expense}
                      initial={r}
                      submit="Save expense"
                      run={async (v) => {
                        await api("expenses/" + r.id, "PUT", v);
                        refresh();
                      }}
                    />
                    <Act
                      label="Delete expense"
                      path={"expenses/" + r.id}
                      method="DELETE"
                      confirm="Delete this expense?"
                      danger
                      refresh={refresh}
                    />
                  </details>
                )}
              </article>
            )}
          />
        </section>
      );
    default:
      return (
        <section className={"screen-finance screen-" + view}>
          {view === "dashboard" && (
            <div className="actions finance-tools">
              <Link to="services"><Word>Services & packages</Word></Link>
              <Link to="pickups">Pickups</Link>
              <Link to="reports"><Word>Profit & loss</Word></Link>
            </div>
          )}
          <div className="finance-date-filter">
          <Form
            fields={range}
            initial={dates}
            submit="Apply dates"
            quiet
            run={async (v) => {
              if (v.end_date < v.start_date)
                throw Error("End date must follow start date.");
              set(v);
            }}
          />
          </div>
          <Read
            path={
              (view === "dashboard"
                ? "dashboard/admin"
                : "reports/profit-loss") +
              "?" +
              new URLSearchParams(dates)
            }
          >
            {(r) => (
              <section className="card finance-report">
                <Finance data={r.dashboard || r.report} />
              </section>
            )}
          </Read>
        </section>
      );
  }
}
