"use client";
import { useState, type ReactNode } from "react";
import { ArrowRight, Check, Plus, Trash2, ArrowUpRight } from "lucide-react";
import { PublicShell, StaffShell } from "../components/shells";
import {
  Button,
  Dialog,
  FilterChip,
  SlideConfirm,
} from "../components/controls";
import { Feedback, Skeleton, Fade, Status } from "../components/feedback";
import { MotionSample } from "./motion-sample";
import { Reveal } from "../components/motion";
import { Avatar, MediaCard, VehicleSlot } from "../components/media";
import { roles, staff, type Item, type Role } from "../lib/navigation";

const palette = [
  ["Canvas", "0B0B10"],
  ["Panel", "141419"],
  ["Raised", "1E1E26"],
  ["Hover", "272732"],
  ["Racing yellow", "FFD426"],
  ["Light", "FFE471"],
  ["Pressed", "EABA00"],
];
const semantic = [
  ["Success", "57E6A5"],
  ["Danger", "FF8791"],
  ["Warning", "FFB762"],
  ["Info", "89C5FF"],
];
function Card({
  title,
  hint,
  children,
}: {
  title: string;
  hint: string;
  children: ReactNode;
}) {
  return (
    <Reveal as="section" className="card" index={1}>
      <div className="card-title">
        <h2 className="h4">{title}</h2>
        <span className="eyebrow">{hint}</span>
      </div>
      {children}
    </Reveal>
  );
}
function Library({ show }: { show: (name: string) => void }) {
  const [repair, setRepair] = useState(false);
  const [state, setState] = useState("Empty");
  return (
    <div className="library">
      <MotionSample />
      <Card title="Color palette" hint="Obsidian + racing yellow">
        <div className="palette">
          {palette.map(([label, hex]) => (
            <div key={hex}>
              <div className="swatch" style={{ background: "#" + hex }} />
              <div className="form-label">{label}</div>
              <span className="hex">#{hex}</span>
            </div>
          ))}
        </div>
        <div className="semantics">
          {semantic.map(([label, hex]) => (
            <div className="body-sm" key={hex}>
              <i style={{ background: "#" + hex }} />
              {label}
              <span className="hex">#{hex}</span>
            </div>
          ))}
        </div>
      </Card>
      <Card title="Typography" hint="3 font families">
        <div className="type-grid">
          <section>
            <p className="eyebrow">Plus Jakarta Sans · 800</p>
            <div className="hero-title">
              Built for <span className="text-accent">motion.</span>
            </div>
            <p className="body-sm text-muted">
              Hero display <span className="desktop-size">· 56 / 64 px</span>
            </p>
          </section>
          <section>
            <p className="eyebrow">Inter · 400</p>
            <p className="body text-secondary mt-2 mb-4">
              Book a service and track your repair.
            </p>
            <p className="eyebrow">JetBrains Mono · 500</p>
            <p className="tech-code text-accent mt-2">
              JOB-00428 · SKU-FLT-016
            </p>
          </section>
        </div>
        <details>
          <summary className="form-label">Full type scale</summary>
          {[
            "h1",
            "h2",
            "h3",
            "h4",
            "body-lg",
            "body",
            "body-sm",
            "caption",
            "nav-link",
            "inline-link",
            "footer-heading",
            "footer-link",
            "form-label",
            "input-text",
            "table-head",
            "table-cell",
            "button-text",
            "kpi",
            "job-id",
            "sku",
            "plate",
            "otp",
          ].map((c) => (
            <div className="type-row" key={c}>
              <code className="hex">{c}</code>
              <span className={c}>
                {(
                  {
                    kpi: "1,280",
                    "job-id": "JOB-00428",
                    plate: "DAB 024",
                    sku: "FLT-016",
                    otp: "128 640",
                  } as Record<string, string>
                )[c] || "DAB Automotive"}
              </span>
            </div>
          ))}
        </details>
      </Card>
      <Card title="Buttons & controls" hint="Interaction samples">
        <div className="actions">
          <Button onClick={() => show("Book service")}>
            Book service <ArrowRight size={18} />
          </Button>
          <Button variant="outline" onClick={() => show("View details")}>
            View details
          </Button>
          <Button variant="ghost" onClick={() => show("Cancel")}>
            Cancel
          </Button>
          <Button
            variant="icon"
            aria-label="Add item"
            onClick={() => show("Add item")}
          >
            <Plus size={20} />
          </Button>
          <Button variant="danger" onClick={() => show("Delete")}>
            <Trash2 size={16} />
            Delete
          </Button>
          <Button variant="approve" onClick={() => show("Approve")}>
            <Check size={18} />
            Approve
          </Button>
          <Button disabled>Disabled</Button>
          <Button loading variant="outline">Loading</Button>
        </div>
        <div className="actions">
          <FilterChip pressed={!repair} onChange={() => setRepair(false)}>
            All jobs
          </FilterChip>
          <FilterChip pressed={repair} onChange={() => setRepair(!repair)}>
            In repair
          </FilterChip>
          <span className="focus-sample button-text">Keyboard focus</span>
          <SlideConfirm
            label="Slide to confirm"
            onConfirm={() => show("Confirmation control")}
          />
        </div>
      </Card>
      <Card title="Media & identity" hint="Studio placeholders">
        <div className="media-grid">
          <MediaCard
            src="/studio.svg"
            alt="Illustrated coupe in a dark studio"
            bay="Sample bay"
            timestamp="14:30"
          />
          <VehicleSlot label="Yellow coupe illustration">
            <img src="/coupe.svg" alt="" />
          </VehicleSlot>
        </div>
        <div className="actions">
          <Avatar name="Small avatar" />
          <Avatar name="Large avatar" size={48} active />
          <span className="body-sm text-muted">
            40 px / 48 px · Active ring
          </span>
        </div>
      </Card>
      <Card title="Feedback" hint="State preview">
        <div className="actions">
          {["Empty", "Error", "Table loading", "Grid loading"].map((name) => (
            <FilterChip
              key={name}
              pressed={name === state}
              onChange={() => setState(name)}
            >
              {name}
            </FilterChip>
          ))}
        </div>
        <div className="mt-6">
          {state === "Empty" ? (
            <Feedback state="empty" title="No items yet">
              Items will appear here.
            </Feedback>
          ) : state === "Error" ? (
            <Feedback
              state="error"
              title="Sample loading error"
              retry={() => setState("Table loading")}
            >
              Try the loading state again.
            </Feedback>
          ) : (
            <Skeleton kind={state === "Table loading" ? "table" : "products"} />
          )}
        </div>
      </Card>
      <Card title="Service availability" hint="Preview only">
        <div className="flex gap-4 flex-wrap">
          <Status live={false} label="Backend disconnected" />
          <Status live={false} label="Calls disabled" />
        </div>
        <Feedback state="unavailable" title="Unavailable in this preview">
          Google Maps, Google Translate and AI symptom guidance are unavailable.
          No live requests are sent.
        </Feedback>
      </Card>
      <footer className="flex flex-wrap justify-between gap-4 items-center text-muted">
        <span className="footer-heading">DAB Automotive</span>
        <a
          className="inline-link flex items-center gap-2 min-h-11"
          href="/workspace"
        >
          Account-aware shell <ArrowUpRight size={16} />
        </a>
      </footer>
    </div>
  );
}

export default function Showcase() {
  const [role, setRole] = useState<Role>("owner");
  const [message, setMessage] = useState("");
  const [publicView, setPublic] = useState(false);
  const open = (i: Item) => setMessage(i.name);
  const library = <Library show={setMessage} />;
  const hasStaff = staff(role) && !publicView;
  return (
    <Fade>
      <main className="board">
        <h1 className="sr-only">DAB Automotive interface library</h1>
        <a className="skip" href="#examples">
          Skip to component examples
        </a>
        <div className="board-label">
          <span className="eyebrow">
            <b>01</b> Public navigation
          </span>
          <i />
          <span className="eyebrow">DAB Automotive · UI kit</span>
        </div>
        <PublicShell
          role={publicView ? role : role === "customer" ? "customer" : "guest"}
          active="home"
          onNavigate={open}
          onSwitch={() => setPublic(false)}
        >
          <div className="board-label selector-line">
            <span className="eyebrow">
              <b>02</b> {hasStaff ? "Staff workspace" : "Public layout"}
            </span>
            <i />
            <label className="demo form-label">
              Demo only
              <select
                aria-label="Demo only – navigation role"
                value={role}
                onChange={(e) => {
                  setRole(e.target.value as Role);
                  setPublic(false);
                }}
              >
                {Object.entries(roles).map(([key, name]) => (
                  <option key={key} value={key}>
                    {name}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div id="examples" tabIndex={-1}>
            {hasStaff && staff(role) ? (
              <StaffShell
                key={role}
                role={role}
                active={
                  role === "mechanic"
                    ? "shift"
                    : role === "store_manager"
                      ? "stock"
                      : "dashboard"
                }
                onNavigate={open}
                onSwitch={() => setPublic(true)}
              >
                {library}
              </StaffShell>
            ) : (
              library
            )}
          </div>
        </PublicShell>
        {message && (
          <Dialog title={message} onClose={() => setMessage("")}>
            <Feedback state="unavailable" title="Component demonstration">
              This example does not open a business screen or change any
              records.
            </Feedback>
          </Dialog>
        )}
      </main>
    </Fade>
  );
}
