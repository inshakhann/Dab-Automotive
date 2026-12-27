"use client";
import {Word} from "../lib/language";
import { Translation, WorkshopInfo } from "./workshop-info";
import { PickupMap } from "./pickup-map";
import { useEffect, useState, useRef } from "react";
import { Act, api, choose, Facts, Form, go, Link, List, money, options, today, useData, when, type Row } from "./ui";
import type { Role } from "../lib/navigation";
import { useAppDispatch, useAppSelector } from "../lib/hooks";
import { fetchVehicles } from "../lib/features/vehicles/vehicleSlice";
import { fetchPackages } from "../lib/features/services/serviceSlice";
import { createBooking, rescheduleBooking } from "../lib/features/booking/bookingSlice";
export function Catalogue({ role }: { role: Role }) {
  const owner = role === "owner";
  const services = useData(owner ? "services?limit=100" : "");
  if (services.wait) return services.wait;
  return (
    <div className="screen-services">
      {["packages", "services", ...(owner ? ["bays"] : [])].map((path) => {
        const pack = path === "packages",
          bay = path === "bays";
        const edit = (r: Row = {}, refresh = () => location.reload()) => {
          const id = r.package_id || r.service_id;
          return (
            <details className="inset catalogue-editor">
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
          <section className="stack catalogue-section" key={path} data-catalogue={path}>
            <h2 className="h2 capitalize"><Word>{path.replace(/^./, (c) => c.toUpperCase())}</Word></h2>
            {owner && edit()}
            <List
              path={path}
              render={(r, refresh) => (
                <article className="catalogue-record" data-kind={path}>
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
                </article>
              )}
            />
          </section>
        );
      })}
      <WorkshopInfo />
    </div>
  );
}
export function Booking({ id, current }: { id?: number; current?: Row }) {
  const [selection, set] = useState<Row>();
  const dispatch=useAppDispatch();
  const cars=useAppSelector((state)=>state.vehicles);
  const packages=useAppSelector((state)=>state.services);
  useEffect(()=>{
    if(!current){dispatch(fetchVehicles());dispatch(fetchPackages());}
  },[dispatch,current]);
  const slots = useData(
    selection
      ? "bookings/slots?" +
          new URLSearchParams({
            date: selection.date,
            packageId: selection.packageId,
          })
      : "",
  );
  if (cars.loading || packages.loading) return null;
  if (!current && !cars.items.length)
    return <Link to="vehicles"><Word>Add a vehicle first</Word></Link>;
  if (!current && !packages.packages.length)
    return <p><Word>No active packages are available.</Word></p>;
  return (
    <section className="card stack booking-panel">
      <header className="booking-intro">
        <span className="eyebrow"><Word>Appointment</Word></span>
        <p><Word>Appointment times are shown in Pakistan time.</Word></p>
      </header>
      <ol className="booking-flow" aria-label="Booking steps">
        <li
          data-complete={Boolean(current) || Boolean(selection)}
          aria-current={!selection ? "step" : undefined}
        >
          <span>01</span><Word>Choose date and package</Word>
        </li>
        <li
          data-complete={Boolean(selection)}
          aria-current={selection ? "step" : undefined}
        >
          <span>02</span><Word>Choose an available time</Word>
        </li>
      </ol>
      <div className="booking-criteria">
      <Form
        fields={[
          ...(current
            ? []
            : [
                choose(
                  "vehicleId",
                  options(cars.items, "vehicle_id", "plate_no"),
                  "Vehicle",
                ),
                choose(
                  "packageId",
                  packages.packages.map((r) => [
                    r.package_id as number,
                    String(r.name) + " · " + money(Number(r.price)),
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
      </div>
      {selection &&
        <div className="booking-results">
        {slots.wait ||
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
                if (current) {
                  await dispatch(rescheduleBooking({
                    id: current.booking_id,
                    payload: v,
                  })).unwrap();
                } else {
                  await dispatch(createBooking({
                    ...v,
                    vehicleId: +selection.vehicleId,
                    packageId: +selection.packageId,
                  })).unwrap();
                }
                go("myBookings");
              }}
            />
          ))}
        </div>}
    </section>
  );
}
export function Pickup({ bookingId,demo }: { bookingId: number;demo:boolean }) {
  const [estimate, set] = useState<Row>();
  const version=useRef(0);
  const wrap=useRef<HTMLDivElement>(null);
  function invalidate(){version.current++;set(undefined)}
  return (
    <details className="pickup-request">
      <summary><Word>Request pickup</Word></summary>
      {demo?<p className="pickup-demo-note"><Word>Map disabled in local demo. Enter coordinates below.</Word></p>:<div className="pickup-map-panel"><PickupMap select={point=>{
        for(const [name,value] of Object.entries(point)){
          const field=wrap.current?.querySelector<HTMLInputElement>('input[name="'+name+'"]');
          if(field)field.value=String(value);
        }
        invalidate();
        wrap.current?.querySelector<HTMLInputElement>('input[name="latitude"]')?.focus();
      }}/>
      </div>}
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
