import {Word} from "../lib/language";
import { Translation, WorkshopInfo } from "./workshop-info";
import {
  Progress,
  Corrections,
  JobIndex,
  WorkerHistory,
  Attendance,
} from "./workshop-history";
import { ShiftOverview } from "./overview";
import { PickupMap } from "./pickup-map";
import { useState, useEffect, useRef } from "react";
import {
  Act,
  api,
  choose,
  Facts,
  Form,
  go,
  Link,
  List,
  money,
  options,
  Read,
  rows,
  today,
  useData,
  when,
  type Row,
  type Field,
} from "./ui";
import { MediaCard } from "../components/media";
import { Button } from "../components/controls";
import type { Role } from "../lib/navigation";

import { ReviewForm } from "./community";
function Catalogue({ role }: { role: Role }) {
  const owner = role === "owner";
  const services = useData(owner ? "services?limit=100" : "");
  if (services.wait) return services.wait;
  return (
    <>
      {["packages", "services", ...(owner ? ["bays"] : [])].map((path) => {
        const pack = path === "packages",
          bay = path === "bays";
        const edit = (r: Row = {}, refresh = () => location.reload()) => {
          const id = r.package_id || r.service_id;
          return (
            <details className="inset">
              <summary>
                {id ? "Edit" : "Add"} {path.slice(0, -1)}
              </summary>
              <Form
                fields={[
                  "name",
                  "description?",
                  ...(!bay
                    ? [
                        "price:number",
                        {
                          name: "duration",
                          type: "number",
                          label: "Duration in minutes",
                        },
                      ]
                    : []),
                  ...(pack
                    ? [
                        {
                          name: "serviceIds",
                          label: "Included services",
                          multiple: true,
                          options: options(services.list, "service_id"),
                        },
                      ]
                    : []),
                ]}
                initial={{
                  ...r,
                  duration: r.estimated_duration,
                  serviceIds: r.services?.map((s: Row) => s.service_id),
                }}
                submit="Save"
                run={async (v) => {
                  await api(
                    path + (id ? "/" + id : ""),
                    id ? (pack ? "PUT" : "PATCH") : "POST",
                    v,
                  );
                  refresh();
                }}
              />
              {!pack && !bay && id && (
                <Act
                  label="Deactivate service"
                  path={"services/" + id}
                  method="DELETE"
                  confirm={
                    "Remove " +
                    r.name +
                    " from the catalogue? Services linked to packages are protected."
                  }
                  danger
                  refresh={refresh}
                />
              )}
              {pack && id && (
                <Act
                  label="Remove package"
                  danger
                  confirm="Remove this package from the catalogue?"
                  path={path + "/" + id}
                  method="DELETE"
                  refresh={refresh}
                />
              )}
            </details>
          );
        };
        return (
          <section className="stack" key={path}>
            <h2 className="h2 capitalize">{path}</h2>
            {owner && edit()}
            <List
              path={path}
              render={(r, refresh) => (
                <>
                  <h3 className="h3">{r.name || r.bay_name}</h3>
                  {r.price != null && (
                    <strong className="text-accent h4">
                      {money(r.price)} · {r.estimated_duration || r.duration}{" "}
                      min
                    </strong>
                  )}
                  <p>{r.description}</p>
                  {!pack && !bay && role !== "guest" && (
                    <Translation id={r.service_id} type="service" />
                  )}
                  {pack && (
                    <p>{r.services?.map((s: Row) => s.name).join(" · ")}</p>
                  )}
                  {owner && (
                    <span className="tech-code">
                      #{r.package_id || r.service_id || r.bay_id}
                    </span>
                  )}
                  {owner && !bay && edit(r, refresh)}
                  {pack && ["guest", "customer"].includes(role) && (
                    <Link
                      to={role === "guest" ? "login" : "book"}
                      id={r.package_id}
                    >
                      {role === "guest" ? "Sign in to book" : "Book package"}
                    </Link>
                  )}
                </>
              )}
            />
          </section>
        );
      })}
      <WorkshopInfo />
    </>
  );
}
function Booking({ id, current }: { id?: number; current?: Row }) {
  const [selection, set] = useState<Row>();
  const cars = useData(current ? "" : "vehicles?limit=100"),
    packages = useData(current ? "" : "packages?limit=100");
  const slots = useData(
    selection
      ? "bookings/slots?" +
          new URLSearchParams({
            date: selection.date,
            packageId: selection.packageId,
          })
      : "",
  );
  if (cars.wait || packages.wait) return cars.wait || packages.wait;
  if (!current && !cars.list.length)
    return <Link to="vehicles"><Word>Add a vehicle first</Word></Link>;
  if (!current && !packages.list.length)
    return <p><Word>No active packages are available.</Word></p>;
  return (
    <section className="card stack">
      <p><Word>Appointment times are shown in Pakistan time.</Word></p>
      <Form
        fields={[
          ...(current
            ? []
            : [
                choose(
                  "vehicleId",
                  options(cars.list, "vehicle_id", "plate_no"),
                  "Vehicle",
                ),
                choose(
                  "packageId",
                  packages.list.map((r) => [
                    r.package_id,
                    r.name + " · " + money(r.price),
                  ]),
                  "Package",
                ),
              ]),
          { name: "date", type: "date", min: today() },
        ]}
        initial={{ packageId: id }}
        onEdit={() => set(undefined)}
        submit="Find times"
        quiet
        run={async (v) =>
          set({ ...v, packageId: current?.package_id || v.packageId })
        }
      />
      {selection &&
        (slots.wait ||
          (!slots.list.length ? (
            <p><Word>No opening on this date. Choose another day.</Word></p>
          ) : (
            <Form
              key={JSON.stringify(selection)}
              fields={[
                choose(
                  "startTime",
                  slots.list.map((s) => [s.startTime, when(s.startTime)]),
                  "Available appointments",
                ),
              ]}
              confirm={"Reserve this time on " + selection.date + "?"}
              submit={current ? "Reschedule" : "Book appointment"}
              quiet
              run={async (v) => {
                await api(
                  current ? "bookings/" + current.booking_id : "bookings",
                  current ? "PUT" : "POST",
                  current
                    ? v
                    : {
                        ...v,
                        vehicleId: +selection.vehicleId,
                        packageId: +selection.packageId,
                      },
                );
                go("myBookings");
              }}
            />
          )))}
    </section>
  );
}
const carFields = [
  "make",
  "model",
  "year:number",
  "plate_no",
  "fuel_type?",
  "mileage:number?",
];
const jobFields = [
  "complaint_details",
  choose("priority", ["Low", "Normal", "High", "Urgent"], undefined, true),
  {
    name: "deadline",
    label: "Deadline (Pakistan time)",
    type: "datetime-local",
    optional: true,
  },
];
const workerFields = [
  "designation",
  "skills?",
  "shift_start:time?",
  "shift_end:time?",
];
function Pickup({ bookingId,demo }: { bookingId: number;demo:boolean }) {
  const [estimate, set] = useState<Row>();
  const version=useRef(0);
  const wrap=useRef<HTMLDivElement>(null);
  function invalidate(){version.current++;set(undefined)}
  return (
    <details>
      <summary><Word>Request pickup</Word></summary>
      {demo?<p><Word>Map disabled in local demo. Enter coordinates below.</Word></p>:<PickupMap select={point=>{
        for(const [name,value] of Object.entries(point)){
          const field=wrap.current?.querySelector<HTMLInputElement>('input[name="'+name+'"]');
          if(field)field.value=String(value);
        }
        invalidate();
        wrap.current?.querySelector<HTMLInputElement>('input[name="latitude"]')?.focus();
      }}/>}
      <div ref={wrap}>
      <Form
        fields={[
          "address",
          { name: "latitude", type: "number", min: -90, max: 90 },
          { name: "longitude", type: "number", min: -180, max: 180 },
        ]}
        onEdit={invalidate}
        quiet
        submit="Estimate fee"
        run={async (v) => {
          set(undefined);
          const revision=++version.current;
          const r = await api("pickups/estimate", "POST", {
            latitude: v.latitude,
            longitude: v.longitude,
          });
          if(revision===version.current)set({ v:{...v,address:r.data.address||v.address}, quote: r.data });
        }}
      />
      </div>
      {estimate && (
        <>
          <section className="inset stack">
            <h3 className="h4">
              {money(estimate.quote.pickup_fee)} · {estimate.quote.distance_km}{" "}
              km
            </h3>
            <p>
              {estimate.quote.distance_method === "google_drive"
                ? "Google driving distance"
                : "Straight-line estimate. Actual road distance may differ."}
            </p>
            <p>
              {estimate.quote.address && 'Address from map — review before submitting: '}{estimate.v.address} · {estimate.v.latitude},{" "}
              {estimate.v.longitude}
            </p>
          </section>
          <Act
            label="Request pickup"
            method="POST"
            path="pickups"
            body={{ bookingId, ...estimate.v }}
            confirm="Submit the displayed address and coordinates?"
            refresh={() => go("pickups")}
          />
        </>
      )}
    </details>
  );
}
const transitions: Record<string, string[]> = {
  Pending: ["Inspection"],
  Assigned: ["Inspection"],
  Inspection: ["AwaitingParts", "In-Repair"],
  AwaitingParts: ["In-Repair"],
  "In-Repair": ["Quality-Check"],
  "Quality-Check": ["Completed", "In-Repair"],
};
function Job({ id, role }: { id: number; role: Role }) {
  const path = "jobs/" + id,
    owner = role === "owner",
    mechanic = role === "mechanic";
  const [live, set] = useState(false),
    [revision, bump] = useState(0);
  useEffect(() => {
    const es = new EventSource("/events/" + id);
    es.onmessage = (e) => {
      if (e.data === "connected") set(true);
      if (e.data === "update") bump((n) => n + 1);
      if (e.data === "denied") es.close();
    };
    es.onerror = () => set(false);
    return () => es.close();
  }, [id]);
  const { data, wait, refresh } = useData(
    path + "/progress?revision=" + revision,
    30000,
  );
  if (wait) return wait;
  const j = data.data,
    active = !!transitions[j.status];
  return (
    <>
      <Link to={mechanic ? "assigned" : "jobs"}><Word>All job cards</Word></Link>
      <section className="card stack">
        <h2 className="h2">
          Job #{id} · {j.progress_stage || j.status}
        </h2>
        <p className={live ? "text-success" : ""}>
          {live ? "Live updates connected" : "Checking every 30 seconds"}
        </p>
        <Progress job={j} />
        {j.status === "Completed" && <Corrections id={id} write={role==="owner"||mechanic} />}
        <Facts data={j} omit={["photos"]} />
        <div className="records">
          {j.photos?.map((p: Row) => (
            <MediaCard
              key={p.id}
              src={
                p.photo_url?.startsWith("/uploads/")
                  ? "/api" + p.photo_url
                  : undefined
              }
              alt={p.caption || "Workshop progress"}
              timestamp={when(p.uploaded_at || p.created_at)}
            />
          ))}
        </div>
      </section>
      {["Pending", "Assigned"].includes(j.status) && owner && (
        <Read path={path + "/availability"}>
          {({ data }) => (
            <section className="card stack">
              <h2 className="h3"><Word>Assignment</Word></h2>
              <Form
                fields={[
                  choose(
                    "workerId",
                    options(
                      data.mechanics.filter((m: Row) => m.available),
                      "id",
                      "full_name",
                    ),
                    "Mechanic",
                  ),
                  choose(
                    "bayId",
                    options(
                      data.bays.filter((b: Row) => b.available),
                      "bay_id",
                      "bay_name",
                    ),
                    "Bay",
                    true,
                  ),
                ]}
                submit="Assign job"
                run={async (v) => {
                  await api(path + "/assign", "PUT", v);
                  refresh();
                }}
              />
              <details>
                <summary><Word>Workload and availability</Word></summary>
                <Facts data={data} />
              </details>
            </section>
          )}
        </Read>
      )}
      {active && (owner || mechanic) && (
        <section className="card stack">
          <details>
            <summary><Word>Edit job</Word></summary>
            <Form
              fields={jobFields}
              initial={{
                ...j,
                deadline: j.deadline
                  ? new Date(Date.parse(j.deadline) + 18000000)
                      .toISOString()
                      .slice(0, 16)
                  : "",
              }}
              submit="Update job"
              run={async (v) => {
                if (v.deadline) v.deadline += "+05:00";
                await api(path, "PUT", v);
                refresh();
              }}
            />
          </details>
          {mechanic && (
            <>
              <details>
                <summary><Word>Inspection</Word></summary>
                <Form
                  fields={[
                    "component",
                    "condition",
                    "faults_found?",
                    "mechanic_notes?",
                  ]}
                  submit="Save inspection"
                  run={async ({ component, condition, ...v }) => {
                    await api(path + "/inspection", "POST", {
                      ...v,
                      checklist_data: { [component]: condition },
                    });
                    refresh();
                  }}
                />
              </details>
              <Form
                fields={["photo:file", "caption?"]}
                submit="Upload photo"
                clear
                run={async (v) => {
                  const f = new FormData();
                  f.append("photo", v.photo);
                  if (v.caption) f.append("caption", v.caption);
                  await api(path + "/photos", "POST", f);
                  refresh();
                }}
              />
              <Link to="requests" id={id}>
                Request parts
              </Link>
            </>
          )}
          <Form
            key={j.status}
            fields={[
              choose(
                "newStatus",
                [...transitions[j.status], "Cancelled"],
                "Next status",
              ),
            ]}
            submit="Change status"
            confirm="Apply this job transition? Completion generates an invoice. Cancellation closes the booking."
            run={async (v) => {
              await api(path + "/status", "PUT", v);
              refresh();
            }}
          />
        </section>
      )}
    </>
  );
}
export default function Workshop({
  demo,
  role,
  view,
  id,
}: {
  demo: boolean;
  role: Role;
  view: string;
  id?: number;
}) {
  const owner = role === "owner",
    customer = role === "customer",
    mechanic = role === "mechanic";
  switch (view) {
    case "services":
      return <Catalogue role={role} />;
    case "vehicles":
      return id ? (
        <>
          <Link to="vehicles"><Word>All vehicles</Word></Link>
          <List
            path={"vehicles/" + id + "/history"}
            render={(r) => <><Facts data={r} />{r.job_status==='Completed' && <Corrections id={r.job_card_id} write={role==='owner'} />}</>}
          />
        </>
      ) : (
        <>
          {customer && (
            <details className="card">
              <summary><Word>Add a vehicle</Word></summary>
              <Form
                fields={carFields}
                submit="Save vehicle"
                run={async (v) => {
                  await api("vehicles", "POST", v);
                  location.reload();
                }}
              />
            </details>
          )}
          <List
            path="vehicles"
            render={(r, refresh) => (
              <>
                <h2 className="h3">
                  {r.make} {r.model} · {r.plate_no}
                </h2>
                <Facts data={r} omit={["make", "model", "plate_no"]} />
                <Link to="vehicles" id={r.vehicle_id}>
                  Maintenance history
                </Link>
                {customer && (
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
                )}
              </>
            )}
          />
          {customer && <Link to="book">Book service</Link>}
        </>
      );
    case "book":
      return <Booking id={id} />;
    case "schedule":
    case "bookings":
    case "myBookings":
      return (
        <>
          <div className="actions">
            {customer && <Link to="book">Book service</Link>}
            {!mechanic && <Link to="pickups">Pickups</Link>}
          </div>
          <List
            path={
              mechanic
                ? "bookings/assigned"
                : customer
                  ? "bookings"
                  : "bookings/admin"
            }
            render={(r, refresh) => {
              const path = "bookings/" + r.booking_id,
                open =
                  ["pending", "confirmed"].includes(r.status) &&
                  !r.job_card_created;
              return (
                <>
                  <h2 className="h3">
                    {r.booking_reference} · {when(r.start_time)}
                  </h2>
                  <Facts data={r} omit={["booking_reference", "start_time"]} />
                  {customer && r.status === "completed" && (
                    <ReviewForm booking={r.booking_id} />
                  )}
                  {r.job_card_created && (
                    <Link to={mechanic ? "assigned" : "jobs"}>
                      View repairs
                    </Link>
                  )}
                  {open && customer && <Pickup demo={demo} bookingId={r.booking_id} />}
                  {open && (owner || customer) && (
                    <>
                      <details>
                        <summary><Word>Change appointment</Word></summary>
                        <Booking current={r} />
                      </details>
                      <Act
                        label="Cancel booking"
                        path={path + "/cancel"}
                        confirm="Release this appointment?"
                        refresh={refresh}
                        danger
                      />
                    </>
                  )}
                  {owner && r.status === "pending" && (
                    <Act
                      label="Confirm booking"
                      path={path + "/confirm"}
                      refresh={refresh}
                    />
                  )}
                  {owner && open && (
                    <details>
                      <summary><Word>Create job card</Word></summary>
                      <Form
                        fields={jobFields}
                        submit="Create job"
                        run={async (v) => {
                          if (v.deadline) v.deadline += "+05:00";
                          const j = await api("jobs/create", "POST", {
                            ...v,
                            booking_id: r.booking_id,
                            vehicle_id: r.vehicle_id,
                          });
                          go("jobs", j.data.id);
                        }}
                      />
                    </details>
                  )}
                </>
              );
            }}
          />
        </>
      );
    case "pickups":
      return (
        <List
          path="pickups"
          render={(r, refresh) => (
            <>
              <Facts data={r} />
              {owner && (
                <Form
                  fields={[
                    choose("status", ["confirmed", "picked_up", "cancelled"]),
                  ]}
                  confirm="Change this pickup?"
                  submit="Update pickup"
                  run={async (v) => {
                    await api("pickups/" + r.pickup_id + "/status", "PUT", v);
                    refresh();
                  }}
                />
              )}
            </>
          )}
        />
      );
    case "assigned":
    case "jobs":
      return id ? (
        <Job id={id} role={role} />
      ) : (
        <JobIndex mechanic={mechanic} />
      );
    case "shift":
    case "attendance":
      return (
        <Read path="dashboard/mechanic" poll={20000}>
          {({ data }, refresh) => (
            <>
              <div className="actions">
                {["check-in", "check-out"].map((a) => (
                  <Act
                    key={a}
                    label={a === "check-in" ? "Check in" : "Check out"}
                    path={"attendance/" + a}
                    method="POST"
                    body={{}}
                    refresh={refresh}
                  />
                ))}
                <Link to="assigned">My jobs</Link>
              </div>
              {view === "attendance" && (
                <Attendance key={JSON.stringify(data.todayAttendance)} />
              )}
              {view === "shift" ? (
                <ShiftOverview data={data} />
              ) : (
                <Facts data={data.todayAttendance || "No attendance today"} />
              )}
            </>
          )}
        </Read>
      );
    case "invoices":
      return id ? (
        <Read path={"invoices/" + id}>
          {({ data }, refresh) => (
            <section className="card stack">
              <Link to="invoices"><Word>All invoices</Word></Link>
              <Facts data={data} />
              <a className="jump" href={"/api/invoices/" + id + "/pdf"}>
                Download PDF
              </a>
              {owner && (
                <Form
                  fields={[
                    "amount_paid:number",
                    choose("payment_method", [
                      "Cash",
                      "Manual",
                      "Bank Transfer",
                    ]),
                  ]}
                  submit="Record workshop payment"
                  confirm="Record money already received?"
                  run={async (v) => {
                    await api("invoices/" + id + "/payments", "POST", v);
                    refresh();
                  }}
                />
              )}
            </section>
          )}
        </Read>
      ) : (
        <List
          path="invoices"
          render={(r) => (
            <>
              <Facts data={r} />
              <Link to="invoices" id={r.id}>
                Invoice #{r.id}
              </Link>
            </>
          )}
        />
      );
    case "workforce":
      return (
        <>
          {owner && (
            <Read path="users?status=active&limit=100">
              {(r) => (
                <details className="card">
                  <summary><Word>Add worker</Word></summary>
                  <Form
                    fields={[
                      choose(
                        "user_id",
                        options(
                          rows(r).filter((u) => u.role === "mechanic"),
                          "id",
                          "full_name",
                        ),
                        "Mechanic",
                      ),
                      ...workerFields,
                    ]}
                    submit="Add worker"
                    run={async (v) => {
                      await api("workers", "POST", v);
                      location.reload();
                    }}
                  />
                </details>
              )}
            </Read>
          )}
          <List
            path="workers"
            render={(r, refresh) => (
              <>
                <Facts data={r} />
                <WorkerHistory worker={r.id} />
                {owner && (
                  <details>
                    <summary><Word>Edit worker</Word></summary>
                    <Form
                      initial={r}
                      fields={[
                        ...workerFields,
                        choose("status", ["Active", "Inactive"]),
                      ]}
                      submit="Update worker"
                      run={async (v) => {
                        await api("workers/" + r.id, "PUT", v);
                        refresh();
                      }}
                    />
                    <Act
                      label="Remove worker"
                      danger
                      confirm="Remove this worker?"
                      method="DELETE"
                      path={"workers/" + r.id}
                      refresh={refresh}
                    />
                  </details>
                )}
              </>
            )}
          />
        </>
      );
    default:
      return <Button onClick={() => go("home")}>Home</Button>;
  }
}
