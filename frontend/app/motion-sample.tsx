"use client";
import { useId } from "react";
import { motion } from "framer-motion";
import { CarFront, Gauge, Timer, Wrench } from "lucide-react";
import { RecordTable } from "../components/record-table";
import { Status } from "../components/feedback";
import {
  Metric,
  Reveal,
  timing,
  useHydratedReducedMotion,
} from "../components/motion";

const jobs = [
  {
    id: "JOB-0428",
    car: "Toyota Corolla",
    plate: "DAB 024",
    bay: "01",
    service: "Brake inspection",
    state: "In repair",
  },
  {
    id: "JOB-0429",
    car: "Honda Civic",
    plate: "DAB 105",
    bay: "02",
    service: "Oil & filter change",
    state: "Ready",
  },
  {
    id: "JOB-0430",
    car: "Suzuki Swift",
    plate: "DAB 339",
    bay: "03",
    service: "Wheel alignment",
    state: "Inspection",
  },
];

function Trend({ values }: { values: number[] }) {
  const id = useId();
  const reduced = useHydratedReducedMotion();
  const path = values
    .map((v, i) => (i ? "L" : "M") + i * 20 + " " + (44 - v))
    .join(" ");
  return (
    <svg
      className="metric-trend"
      aria-hidden
      viewBox="0 0 208 48"
      preserveAspectRatio="none"
    >
      <defs>
        <linearGradient id={id} x1="0" x2="0" y1="0" y2="1">
          <stop stopColor="currentColor" stopOpacity=".24" />
          <stop offset="1" stopColor="currentColor" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={path + " L200 48 H0 Z"} fill={"url(#" + id + ")"} />
      <motion.path
        d={path}
        initial={reduced ? false : { pathLength: 0 }}
        animate={{ pathLength: 1 }}
        transition={{ ...timing, duration: reduced ? 0 : 0.55 }}
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        vectorEffect="non-scaling-stroke"
        strokeLinejoin="round"
      />
      <circle cx="200" cy={44 - values[10]} r="3" fill="currentColor" />
    </svg>
  );
}

export function MotionSample() {
  return (
    <section
      className="sample-board"
      aria-label="Workshop component demonstration"
    >
      <div className="sample-heading">
        <h2 className="h2">
          Workshop pulse<span aria-hidden>.</span>
        </h2>
        <span className="eyebrow">Sample data</span>
      </div>
      <div className="sample-metrics">
        <Metric
          label="Active bays"
          value={6}
          index={0}
          icon={<Gauge size={20} />}
        >
          <Trend values={[8, 10, 7, 21, 19, 24, 15, 18, 34, 29, 38]} />
        </Metric>
        <Metric
          label="Jobs today"
          value={24}
          index={1}
          icon={<Wrench size={20} />}
        >
          <Trend values={[5, 7, 16, 11, 15, 25, 22, 28, 26, 31, 40]} />
        </Metric>
        <Metric
          label="Avg. time (min)"
          value={48}
          index={2}
          icon={<Timer size={20} />}
        >
          <Trend values={[32, 23, 29, 33, 21, 25, 18, 24, 10, 15, 9]} />
        </Metric>
      </div>
      <Reveal className="card queue-card" index={3}>
        <div className="card-title">
          <h3 className="h4">Service queue</h3>
          <span className="caption text-muted">3 examples</span>
        </div>
        <RecordTable
          label="Sample service queue"
          columns={["Vehicle / Job", "Bay", "Status"]}
          items={jobs}
          keyOf={(job) => job.id}
          backLabel="Back to queue"
          identity={(item) => (
            <>
              <span className="vehicle-icon">
                <CarFront size={20} />
              </span>
              <span>
                {item.car}
                <small className="job-id">{item.id}</small>
              </span>
            </>
          )}
          cells={(item) => (
            <>
              <td>
                <span className="tech-code">{item.bay}</span>
              </td>
              <td>
                <Status live={item.state === "In repair"} label={item.state} />
              </td>
            </>
          )}
          detail={(job) => (
            <>
              <h3 className="h4">{job.service}</h3>
              <span className="plate">{job.plate}</span>
              <span>Bay {job.bay}</span>
              <Status live={job.state === "In repair"} label={job.state} />
            </>
          )}
        />
      </Reveal>
    </section>
  );
}
