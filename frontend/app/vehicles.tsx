"use client";
import { Word } from "../lib/language";
import { Act, api, Facts, Form, Link, List } from "./ui";

const carFields = [
  "make",
  "model",
  "year:number",
  "plate_no",
  "fuel_type?",
  "mileage:number?",
];

export default function Vehicles() {
  return (
    <>
      <section className="card stack">
        <h2 className="h3"><Word>Add a vehicle</Word></h2>
        <Form
          fields={carFields}
          submit="Save vehicle"
          run={async (v) => {
            await api("vehicles", "POST", v);
            location.reload();
          }}
        />
      </section>
      <List
        path="vehicles"
        render={(r, refresh) => (
          <>
            <h2 className="h3">{r.make} {r.model} · {r.plate_no}</h2>
            <Facts data={r} omit={["make", "model", "plate_no"]} />
            <details>
              <summary><Word>Edit vehicle</Word></summary>
              <Form
                fields={carFields}
                initial={r}
                submit="Save changes"
                run={async (v) => {
                  await api("vehicles/" + r.vehicle_id, "PATCH", v);
                  refresh();
                }}
              />
              <Act
                danger
                label="Remove vehicle"
                path={"vehicles/" + r.vehicle_id}
                method="DELETE"
                confirm="Remove this vehicle from your garage?"
                refresh={refresh}
              />
            </details>
          </>
        )}
      />
      <Link to="book">Book service</Link>
    </>
  );
}
