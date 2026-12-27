import { Skeleton } from "../../components/feedback";
export default function Loading() {
  return (
    <main className="max-w-dab mx-auto p-6">
      <h1 className="h3 mb-6">Loading workspace</h1>
      <Skeleton kind="table" />
    </main>
  );
}
