"use client";

import { animate, useReducedMotion } from "framer-motion";
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";

export const ease = [0.2, 0.75, 0.25, 1] as const;
export const timing = { duration: 0.25, ease };

export function useHydratedReducedMotion() {
  const preference = useReducedMotion();
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => setHydrated(true), []);
  return hydrated && preference === true;
}

// Keep the server-rendered document readable before hydration and without JS.
export function Reveal({
  children,
  className,
  index = 0,
  as = "div",
}: {
  children: ReactNode;
  className?: string;
  index?: number;
  as?: "div" | "article" | "section";
}) {
  const ref = useRef<HTMLElement | null>(null);
  const reduce = useReducedMotion();
  const order = useRef(index);
  useLayoutEffect(() => {
    const node = ref.current;
    if (
      !node ||
      reduce ||
      matchMedia("(prefers-reduced-motion: reduce)").matches
    )
      return;
    const controls = animate(
      node,
      { opacity: [0, 1], y: [8, 0] },
      {
        ...timing,
        delay: Math.min(order.current, 5) * 0.04,
      },
    );
    function clear() {
      controls.stop();
      node!.style.removeProperty("opacity");
      node!.style.removeProperty("transform");
    }
    controls.then(clear);
    return clear;
  }, [reduce]);
  const Tag = as;
  return (
    <Tag
      ref={(node) => {
        ref.current = node;
      }}
      className={className}
      data-reveal=""
    >
      {children}
    </Tag>
  );
}

export function Counter({ value }: { value: string | number }) {
  const el = useRef<HTMLSpanElement>(null);
  const reduce = useReducedMotion();
  const previous = useRef(0);
  const currency =
    typeof value === "string" && /^PKR -?[\d,]+(?:\.\d{1,2})?$/.test(value);
  const number = currency
    ? Number(value.slice(4).replaceAll(",", ""))
    : Number(value);
  const countable = currency
    ? Number.isFinite(number)
    : /^-?\d+$/.test(String(value)) && Number.isSafeInteger(number);
  useLayoutEffect(() => {
    const node = el.current;
    const from = previous.current;
    previous.current = countable ? number : 0;
    if (
      !node ||
      !countable ||
      reduce ||
      from === number ||
      matchMedia("(prefers-reduced-motion: reduce)").matches
    )
      return;
    const formatter = currency
      ? new Intl.NumberFormat("en-PK", { maximumFractionDigits: 2 })
      : null;
    const tween = animate(from, number, {
      duration: 0.55,
      ease,
      onUpdate: (n) => {
        node.textContent = formatter
          ? "PKR " + formatter.format(n)
          : String(Math.round(n));
      },
      onComplete: () => {
        node.textContent = String(value);
      },
    });
    return () => {
      tween.stop();
      node.textContent = String(value);
    };
  }, [number, countable, currency, reduce, value]);
  return (
    <>
      <span className="sr-only">{value}</span>
      <span aria-hidden ref={el} className="counter">
        {value}
      </span>
    </>
  );
}

export function Metric({
  label,
  value,
  icon,
  children,
  index,
  href,
}: {
  label: ReactNode;
  value: string | number;
  icon?: ReactNode;
  children?: ReactNode;
  index: number;
  href?: string;
}) {
  const contents = (
    <>
      <span className="metric-label">
        {label}
        {icon}
      </span>
      <strong className="kpi">
        <Counter value={value} />
      </strong>
      {children}
    </>
  );
  return (
    <Reveal index={index} className="metric-wrap">
      {href ? (
        <a href={href} className="card metric">
          {contents}
        </a>
      ) : (
        <div className="card metric">{contents}</div>
      )}
    </Reveal>
  );
}

export function DataTable({
  label,
  columns,
  children,
}: {
  label: string;
  columns: string[];
  children: ReactNode;
}) {
  return (
    <div className="table-frame" role="region" aria-label={label} tabIndex={0}>
      <table className="records-table">
        <caption className="sr-only">{label}</caption>
        <thead>
          <tr>
            {columns.map((c) => (
              <th key={c} scope="col" className="table-head">
                {c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  );
}
