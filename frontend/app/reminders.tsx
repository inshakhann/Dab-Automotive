"use client";

import { List, Facts, Act } from "./ui";

export default function Reminders() {
  return (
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
  );
}
