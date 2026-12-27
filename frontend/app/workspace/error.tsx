"use client";
import { Feedback } from "../../components/feedback";
export default function WorkspaceError({ reset }: { reset: () => void }) {
  return (
    <main className="max-w-dab mx-auto p-6">
      <h1 className="h3">Workspace</h1>
      <Feedback
        state="error"
        title="Unable to load this workspace"
        retry={reset}
      >
        Check your connection or try again.
      </Feedback>
    </main>
  );
}
