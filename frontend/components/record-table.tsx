"use client";

import {
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { LayoutGroup, motion } from "framer-motion";
import { ArrowLeft, ArrowUpRight } from "lucide-react";
import { Button } from "./controls";
import { DataTable, Reveal, timing, useHydratedReducedMotion } from "./motion";

export function RecordTable<T>({
  label,
  columns,
  items,
  keyOf,
  identity,
  cells,
  detail,
  backLabel = "Back to records",
}: {
  label: string;
  columns: string[];
  items: T[];
  keyOf: (item: T) => string;
  identity: (item: T) => ReactNode;
  cells: (item: T) => ReactNode;
  detail: (item: T) => ReactNode;
  backLabel?: string;
}) {
  const scope = useId();
  const reduce = useHydratedReducedMotion();
  const [selected, select] = useState<string>();
  const current = items.find((item) => keyOf(item) === selected);
  const trigger = useRef<string>("");
  const panel = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (selected) panel.current?.querySelector("button")?.focus();
    else if (trigger.current) {
      document.getElementById(trigger.current)?.focus();
      trigger.current = "";
    }
  }, [selected]);

  function shared(item: T) {
    return (
      <motion.span
        layoutId={reduce ? undefined : keyOf(item)}
        transition={timing}
        className="record-identity"
      >
        {identity(item)}
      </motion.span>
    );
  }
  return (
    <LayoutGroup id={scope}>
      {current === undefined ? (
        <DataTable label={label} columns={[...columns, "Details"]}>
          {items.map((item) => (
            <tr key={keyOf(item)}>
              <td>{shared(item)}</td>
              {cells(item)}
              <td>
                <Button
                  id={scope + "-" + keyOf(item)}
                  variant="icon"
                  aria-label={"Inspect " + keyOf(item)}
                  onClick={(event) => {
                    trigger.current = event.currentTarget.id;
                    select(keyOf(item));
                  }}
                >
                  <ArrowUpRight size={18} />
                </Button>
              </td>
            </tr>
          ))}
        </DataTable>
      ) : (
        <div
          ref={panel}
          className="record-detail"
          onKeyDown={(e) => {
            if (e.key === "Escape") {
              e.stopPropagation();
              select(undefined);
            }
          }}
        >
          <Button variant="outline" onClick={() => select(undefined)}>
            <ArrowLeft size={18} />
            {backLabel}
          </Button>
          {shared(current)}
          <Reveal className="record-info">{detail(current)}</Reveal>
        </div>
      )}
    </LayoutGroup>
  );
}
