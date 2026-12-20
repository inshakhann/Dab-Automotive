
"use client";

import { api, Form, List, Facts, Act, today } from "./ui";

export default function Reminders() {
  return (
    <>
      <Form
        fields={[
          "service_type",
          { name: "due_date", type: "date", min: today() },
          "vehicle_info?",
          "notes?",
        ]}
        submit="Add reminder"
        run={async (v) => {
          await api("agents/reminders", "POST", v);
          location.reload();
        }}
      />
      <List
        path="agents/reminders"
        render={(r, refresh) => (
          <>
            <Facts data={r} />
            {r.status === "pending" && (
              <Act
                path={"agents/reminders/" + r.id}
                label="Cancel reminder"
                confirm="Cancel this reminder?"
                method="DELETE"
                danger
                refresh={refresh}
              />
            )}
          </>
        )}
      />
    </>
  );
}
