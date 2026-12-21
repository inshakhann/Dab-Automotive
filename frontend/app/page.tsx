import { readSession } from "../lib/session";
import Application from "./application";
import "./application.css";
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ view?: string; id?: string }>;
}) {
  const { view, id } = await searchParams;
  return (
    <>
      {process.env.DAB_DEMO === "1" && (
        <div className="text-center bg-accent text-ink py-2 px-4 text-sm font-bold">
          Local demo · Sample records and prices · Email, maps, external AI and
          messaging off
        </div>
      )}
      <Application
        demo={process.env.DAB_DEMO === "1"}
        {...await readSession()}
        requested={String(view || "")}
        id={Number(id) || undefined}
      />
    </>
  );
}
