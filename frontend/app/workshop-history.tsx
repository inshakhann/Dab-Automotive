import {Word,useTranslate} from "../lib/language";
import { useState } from "react";
import { api, Form, Facts, Link, List, Read, type Row } from "./ui";
import { Button } from "../components/controls";

export function Capacity() {
  const tr = useTranslate();
  return (
    <Read path="workshop/capacity" poll={30000}>
      {({ data }) => (
        <section className="card capacity capacity-live">
          <div>
            <h2 className="h4"><Word>Workshop bookings right now</Word></h2>
            <p>
              {data.total
                ? tr("{reserved} of {total} active bays reserved")
                    .replace("{reserved}", data.reserved)
                    .replace("{total}", data.total)
                : tr("No active bays listed")}
            </p>
          </div>
          {!!data.total && (
            <progress
              aria-label="Reserved bays"
              value={data.reserved}
              max={data.total}
            />
          )}
          <Link to="services"><Word>See services</Word></Link>
        </section>
      )}
    </Read>
  );
}

export function Corrections({id,write}:{id:number;write:boolean}) {
  const [open,toggle]=useState(false);
  const [revision,refresh]=useState(0);
  const path="workshop/jobs/"+id+"/corrections";
  return <details onToggle={e=>toggle(e.currentTarget.open)}>
    <summary><Word>Maintenance corrections</Word></summary>
    {open && <>
      {write && <Form fields={["correction"]} submit="Append correction" clear
        confirm="Append a permanent correction visible to the customer? The original record will remain unchanged."
        run={async v=>{await api(path,"POST",v); refresh(n=>n+1)}} />}
      <List key={revision} path={path} render={r=><Facts data={r} />} />
    </>}
  </details>
}

export function Progress({ job }: { job: Row }) {
  const stages = [
    "Received",
    "Inspection",
    "In Repair",
    "Quality Check",
    "Ready",
  ];
  if (job.status === "Cancelled") return <p role="status"><Word>Repair cancelled</Word></p>;
  const waiting = job.status === "AwaitingParts";
  const current = waiting ? 1 : stages.indexOf(job.progress_stage);
  if (current < 0) return <p>Current stage · {job.status}</p>;
  return (
    <section
      className="progress-panel"
      aria-label="Repair progress"
      aria-live="polite"
    >
      <ol className="repair-track">
        {stages.map((s, i) => (
          <li
            key={s}
            aria-current={i === current ? "step" : undefined}
            data-reached={i <= current}
          >
            <span>{i + 1}</span>
            {s}
          </li>
        ))}
      </ol>
      {waiting && <p><Word>Waiting for parts before repair can continue.</Word></p>}
    </section>
  );
}

export function Archive({
  worker,
  mechanic = false,
}: {
  worker?: number;
  mechanic?: boolean;
}) {
  return (
    <List
      path={"workshop/archive" + (worker ? "?worker_id=" + worker : "")}
      render={(r) => (
        <article className="archive-record">
          <h3 className="h4">
            {r.plate_no} · {r.status}
          </h3>
          <Facts data={r} omit={["plate_no", "status"]} />
          <Link to={mechanic ? "assigned" : "jobs"} id={r.id}>
            Open job #{r.id}
          </Link>
        </article>
      )}
    />
  );
}
export function Attendance({ worker }: { worker?: number }) {
  return (
    <List
      path={"workshop/attendance" + (worker ? "?worker_id=" + worker : "")}
      render={(r) => (
        <article className="attendance-record">
          <h3 className="h4">{r.shift_date}</h3>
          <p>
            {r.arrival} – {r.departure || "Still checked in"} · Pakistan time
          </p>
          <strong className={r.is_late ? "text-warning" : "text-success"}>
            {r.is_late ? "Late arrival" : "On time"}
          </strong>
        </article>
      )}
    />
  );
}
export function WorkerHistory({ worker }: { worker: number }) {
  const [view, set] = useState("");
  return (
    <section className="worker-history">
      <div className="actions history-tabs" role="group" aria-label="Worker history">
        {["Shifts", "Closed jobs"].map((label) => (
          <Button
            key={label}
            variant="outline"
            aria-expanded={view === label}
            onClick={() => set(view === label ? "" : label)}
          >
            {label}
          </Button>
        ))}
      </div>
      {view === "Shifts" ? (
        <Attendance worker={worker} />
      ) : view === "Closed jobs" ? (
        <Archive worker={worker} />
      ) : null}
    </section>
  );
}
export function JobIndex({ mechanic }: { mechanic: boolean }) {
  const [archive, set] = useState(false);
  return (
    <section className="job-index">
      <div className="job-index-tools">
        <Button
          variant="outline"
          aria-pressed={archive}
          onClick={() => set(!archive)}
        >
          {archive ? "Show all jobs" : "Closed job archive"}
        </Button>
      </div>
      {archive ? (
        <Archive mechanic={mechanic} />
      ) : (
        <List
          path={mechanic ? "jobs/assigned" : "jobs"}
          render={(r) => (
            <article className="job-summary">
              <h2 className="h3">
                {r.plate_no} · {r.status}
              </h2>
              <Facts data={r} omit={["plate_no", "status"]} />
              <Link to={mechanic ? "assigned" : "jobs"} id={r.id}>
                Open job #{r.id}
              </Link>
            </article>
          )}
        />
      )}
    </section>
  );
}
