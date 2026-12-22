"use client";
import { Word, saveLanguage } from "../lib/language";
import { api, Form, Link, useData, choose, Read } from "./ui";

export default function CustomerProfile({ customer }: { customer: boolean }) {
  const p = useData(customer ? "customers/me" : "");
  const create = p.error?.status === 404;

  return (
    <>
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
                if (v.preferred_language && v.preferred_language !== user.preferred_language)
                  return saveLanguage(v.preferred_language === "ur");
                refresh();
              }}
            />
          </section>
        )}
      </Read>
      {customer &&
        (create || !p.wait ? (
          <section className="card stack">
            <h2 className="h3"><Word>Garage profile</Word></h2>
            <Form
              fields={["address?", "city?"]}
              initial={p.data.data}
              submit={create ? "Activate garage" : "Save address"}
              run={async (v) => {
                await api("customers/me", create ? "POST" : "PATCH", v);
                p.refresh();
              }}
            />
            <Link to="garage">My garage</Link>
          </section>
        ) : (
          p.wait
        ))}
    </>
  );
}
