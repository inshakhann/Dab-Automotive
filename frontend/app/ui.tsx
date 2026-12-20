"use client";
import { Word, useTranslate } from "../lib/language";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Button, Dialog } from "../components/controls";
import { RecordTable } from "../components/record-table";
import { Reveal } from "../components/motion";
import { Skeleton } from "../components/feedback";
export type Row = Record<string, any>;
export const title = (s: string) =>
  s
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replaceAll("_", " ")
    .replace(/^./, (c) => c.toUpperCase());
export const money = (v: number) =>
  "PKR " + Number(v).toLocaleString("en-PK", { maximumFractionDigits: 2 });
export const when = (s: string) =>
  new Date(s).toLocaleString("en-GB", {
    timeZone: "Asia/Karachi",
    dateStyle: "medium",
    timeStyle: "short",
  });
export const today = () =>
  new Date(Date.now() + 18000000).toISOString().slice(0, 10);
export function go(view: string, id?: number) {
  location.assign(
    "/?view=" + encodeURIComponent(view) + (id ? "&id=" + id : ""),
  );
}
export function Link({
  to,
  id,
  children,
}: {
  to: string;
  id?: number;
  children: ReactNode;
}) {
  return (
    <a className="jump" href={"/?view=" + to + (id ? "&id=" + id : "")}>
      {typeof children === "string" ? <Word>{children}</Word> : children}{" "}
      <span aria-hidden>↗</span>
    </a>
  );
}
export async function api(
  path: string,
  method = "GET",
  body?: Row,
): Promise<Row> {
  const multi = body instanceof FormData;
  const res = await fetch("/api/" + path, {
    method,
    cache: "no-store",
    headers: {
      "x-dab": "1",
      ...(!multi && body ? { "Content-Type": "application/json" } : {}),
    },
    body: multi ? body : body ? JSON.stringify(body) : undefined,
  });
  const json = await res.json().catch(() => null);
  if (res.status === 401 && !path.startsWith("auth/")) go("login");
  if (!res.ok || !json || json.success === false)
    throw Object.assign(
      Error(
        (res.status === 403 ? "Access denied. " : "") +
          (json?.errors?.map?.((x: Row) => x.msg || x.message).join(" · ") ||
            json?.message ||
            "Request failed (" + res.status + "). Try again."),
      ),
      { status: res.status },
    );
  return json;
}
export function rows(r: Row): Row[] {
  return (
    [
      r.messages,
      r.data?.records,
      r.data,
      r.users,
      r.reviews,
      r.conversations,
      r.notifications,
      r.reminders,
      r.expenses,
      r.logs,
      r.settings,
      r.data?.items,
    ].find(Array.isArray) || []
  );
}
export function useData(path: string, poll = 0) {
  const [result, set] = useState<{
      path: string;
      data?: Row;
      error?: Error & { status?: number };
    }>(),
    [tick, bump] = useState(0);
  useEffect(() => {
    if (!path) return;
    let alive = true,
      busy = false;
    async function read() {
      if (busy) return;
      busy = true;
      try {
        let data = await api(path);
        // Selection controls request the entire catalogue, one API page at a time.
        if (path.endsWith("limit=100")) {
          const items = [...rows(data)];
          let page = 1;
          while (alive && items.length === page * 100) {
            const next = await api(
              path +
                (path.startsWith("users?")
                  ? "&page=" + (page + 1)
                  : "&offset=" + items.length),
            );
            const batch = rows(next);
            if (
              batch.length &&
              JSON.stringify(batch[0]) ===
                JSON.stringify(items[items.length - 100])
            )
              throw Error("Server did not advance to the next page.");
            items.push(...batch);
            page++;
          }
          data = { ...data, data: items };
        }
        if (alive) set({ path, data });
      } catch (error) {
        if (alive) set({ path, error: error as Error });
      } finally {
        busy = false;
      }
    }
    read();
    const t = poll ? setInterval(read, poll) : undefined;
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, [path, tick, poll]);
  const current = result?.path === path ? result : undefined;
  const refresh = () => bump((n) => n + 1);
  const wait = current?.error ? (
    <div role="alert">
      {current.error.message}{" "}
      <Button variant="outline" onClick={refresh}>
        Retry
      </Button>
    </div>
  ) : !current?.data && path ? (
    <Skeleton kind={path.startsWith("store/products") ? "products" : "table"} />
  ) : null;
  return {
    data: current?.data || {},
    list: rows(current?.data || {}),
    error: current?.error,
    refresh,
    wait,
  };
}
export function Read({
  path,
  children,
  poll,
}: {
  path: string;
  poll?: number;
  children: (r: Row, refresh: () => void) => ReactNode;
}) {
  const d = useData(path, poll);
  return d.wait || children(d.data, d.refresh);
}
const privateField =
  /password|token|secret|hash|idempotency|photo_url|confirmation_id|image_url/i;
const codeField = /(^id$|_id$|^sku$|plate_no|booking_reference|order_number)/i;

export function Facts({ data, omit = [] }: { data: any; omit?: string[] }) {
  if (data == null || data === "") return <>—</>;
  if (Array.isArray(data)) {
    // Restrict tabular previews to flat records with stable, unique identifiers.
    if (
      data.length > 1 &&
      data.every(
        (r) => r && typeof r === "object" && Number.isSafeInteger(r.id),
      ) &&
      new Set(data.map((r) => r.id)).size === data.length &&
      !omit.includes("id")
    ) {
      const columns = Object.keys(data[0]).filter(
        (k) => k !== "id" && !omit.includes(k) && !privateField.test(k),
      );
      if (
        columns.length &&
        columns.length <= 5 &&
        data.every((r) =>
          columns.every(
            (k) =>
              Object.hasOwn(r, k) && (r[k] == null || typeof r[k] !== "object"),
          ),
        )
      ) {
        return (
          <RecordTable
            label="Records"
            items={data}
            keyOf={(r) => "#" + r.id}
            columns={["ID", ...columns.map(title)]}
            identity={(r) => <span className="tech-code">#{r.id}</span>}
            cells={(r) =>
              columns.map((k) => (
                <td key={k} className={codeField.test(k) ? "tech-code" : ""}>
                  <Facts data={r[k]} />
                </td>
              ))
            }
            detail={(r) => <Facts data={r} omit={omit} />}
          />
        );
      }
    }
    return data.length ? (
      <div className="stack">
        {data.map((x, i) => (
          <div key={i} className="inset">
            <Facts data={x} omit={omit} />
          </div>
        ))}
      </div>
    ) : (
      <>None</>
    );
  }
  if (typeof data !== "object")
    return (
      <bdi>
        {typeof data === "boolean"
          ? data
            ? "Yes"
            : "No"
          : /^\d{4}-\d\d-\d\dT/.test(String(data))
            ? when(data)
            : String(data)}
      </bdi>
    );
  return (
    <dl className="facts">
      {Object.entries(data)
        .filter(
          ([k, v]) => !omit.includes(k) && v != null && !privateField.test(k),
        )
        .map(([k, v]) => (
          <div key={k} className={typeof v === "object" ? "wide" : ""}>
            <dt>
              <Word>{title(k)}</Word>
            </dt>
            <dd className={codeField.test(k) ? "tech-code" : undefined}>
              <Facts data={v} />
            </dd>
          </div>
        ))}
    </dl>
  );
}
type Choice = string | [string | number, string];
export type Field =
  | string
  | {
      name: string;
      label?: string;
      type?: string;
      options?: Choice[];
      multiple?: boolean;
      optional?: boolean;
      min?: number | string;
      max?: number;
      step?: number;
      initial?: any;
    };
export const choose = (
  name: string,
  options: Choice[],
  label?: string,
  optional = false,
): Field => ({ name, options, label, optional });
export const options = (
  a: Row[],
  key = "id",
  label = "name",
): [number, string][] => a.map((r) => [r[key], r[label] + " · #" + r[key]]);
export function Form({
  fields = [],
  initial = {},
  submit,
  run,
  confirm,
  danger,
  clear,
  quiet,
  disabled,
  onEdit,
}: {
  fields?: Field[];
  initial?: Row;
  submit: string;
  run: (v: Row) => Promise<any>;
  confirm?: string;
  danger?: boolean;
  clear?: boolean;
  quiet?: boolean;
  disabled?: boolean;
  onEdit?: () => void;
}) {
  const tr = useTranslate();
  const form = useRef<HTMLFormElement>(null),
    lock = useRef(false);
  const [busy, setBusy] = useState(false),
    [err, error] = useState(""),
    [ok, success] = useState(""),
    [pending, ask] = useState<Row>();
  const defs = fields.map((f): Exclude<Field, string> => {
    if (typeof f !== "string") return f;
    const [name, type] = f.replace("?", "").split(":");
    return { name, type, optional: f.includes("?") };
  });
  async function execute(v: Row) {
    if (lock.current) return;
    lock.current = true;
    ask(undefined);
    setBusy(true);
    error("");
    success("");
    try {
      const result = await run(v);
      if (!quiet) success(result?.message || "Saved.");
      if (clear) form.current?.reset();
    } catch (e) {
      error((e as Error).message);
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  return (
    <form
      className={fields.length ? "entry" : "action"}
      ref={form}
      onChange={() => {
        onEdit?.();
        success("");
        error("");
      }}
      onSubmit={(e) => {
        e.preventDefault();
        const values: Row = {},
          fd = new FormData(e.currentTarget);
        for (const f of defs) {
          if (f.multiple) {
            const selected = fd.getAll(f.name).map(Number);
            if (!selected.length) {
              error("Select at least one service.");
              return;
            }
            values[f.name] = selected;
            continue;
          }
          const x = fd.get(f.name);
          if (x === null || x === "") continue;
          values[f.name] = f.type === "number" ? Number(x) : x;
        }
        if (confirm) ask(values);
        else execute(values);
      }}
    >
      {defs.map((f) => {
        const v = initial[f.name] ?? f.initial ?? "";
        if (f.multiple)
          return (
            <fieldset key={f.name} className="stack inset">
              <legend>{f.label}</legend>
              {f.options?.length ? (
                f.options.map((o) => {
                  const [id, t] = typeof o === "string" ? [o, o] : o;
                  return (
                    <label key={id} className="actions">
                      <input
                        type="checkbox"
                        name={f.name}
                        value={id}
                        defaultChecked={Array.isArray(v) && v.includes(id)}
                      />
                      {t}
                    </label>
                  );
                })
              ) : (
                <p>Add services first.</p>
              )}
            </fieldset>
          );
        return (
          <label key={f.name}>
            {tr(f.label || title(f.name))}
            {f.optional ? " (" + tr("optional") + ")" : ""}
            {f.options ? (
              <select
                required={!f.optional}
                name={f.name}
                defaultValue={String(v)}
              >
                <option value="">{tr("Select…")}</option>
                {f.options.map((o) => {
                  const [id, t] = typeof o === "string" ? [o, title(o)] : o;
                  return (
                    <option value={id} key={id}>
                      {typeof o === "string" ? tr(String(t)) : t}
                    </option>
                  );
                })}
              </select>
            ) : (
              <input
                name={f.name}
                type={f.type || "text"}
                required={!f.optional}
                defaultValue={f.type === "date" ? String(v).slice(0, 10) : v}
                min={f.min ?? (f.type === "number" ? 0 : undefined)}
                max={f.max}
                step={f.step ?? (f.type === "number" ? "any" : undefined)}
                autoComplete={
                  f.name === "credential"
                    ? "off"
                    : f.type === "password"
                      ? submit === "Sign in"
                        ? "current-password"
                        : "new-password"
                      : f.name === "otp"
                        ? "one-time-code"
                        : undefined
                }
                minLength={
                  f.type === "password" && f.name !== "credential"
                    ? 8
                    : undefined
                }
                accept={
                  f.type === "file"
                    ? "image/jpeg,image/png,image/webp"
                    : undefined
                }
              />
            )}
          </label>
        );
      })}
      <Button
        type="submit"
        loading={busy}
        disabled={disabled || busy}
        variant={danger ? "danger" : fields.length ? "primary" : "outline"}
      >
        {tr(submit)}
      </Button>
      {err && <p role="alert">{err}</p>}
      {ok && <p role="status">{tr(ok)}</p>}
      {pending && (
        <Dialog title={tr(submit)} onClose={() => ask(undefined)}>
          <p className="mb-4">{tr(confirm ?? "")}</p>
          <Button
            variant={danger ? "danger" : "primary"}
            onClick={() => execute(pending)}
          >
            {tr("Confirm")}
          </Button>
        </Dialog>
      )}
    </form>
  );
}
export function Act({
  path,
  label,
  refresh,
  method = "PUT",
  body,
  confirm,
  danger,
}: {
  path: string;
  label: string;
  refresh: () => void;
  method?: string;
  body?: Row;
  confirm?: string;
  danger?: boolean;
}) {
  return (
    <Form
      submit={label}
      confirm={confirm}
      danger={danger}
      run={async () => {
        const r = await api(path, method, body);
        refresh();
        return r;
      }}
    />
  );
}
export function List({
  path,
  render,
  filters = [],
  paged = false,
  poll,
  limit = 12,
}: {
  path: string;
  render: (v: Row, refresh: () => void) => ReactNode;
  filters?: Field[];
  paged?: boolean;
  poll?: number;
  limit?: number;
}) {
  const [page, set] = useState(1),
    [q, query] = useState("");
  const endpoint =
    path +
    (path.includes("?") ? "&" : "?") +
    "limit=" +
    limit +
    "&" +
    (paged ? "page=" + page : "offset=" + (page - 1) * limit) +
    "&" +
    q;
  const { list, refresh, wait, data } = useData(endpoint, poll);
  return (
    <>
      {!!filters.length && (
        <details className="card">
          <summary>
            <Word>Filters</Word>
          </summary>
          <Form
            fields={filters}
            quiet
            submit="Apply filters"
            run={async (v) => {
              set(1);
              query(new URLSearchParams(v).toString());
            }}
          />
        </details>
      )}
      {wait ||
        (!list.length ? (
          <p className="inset">
            <Word>No records found.</Word>
          </p>
        ) : (
          <div className="records">
            {list.map((r, i) => (
              <Reveal
                index={i}
                as="article"
                className="card stack"
                key={endpoint + "-" + (r.id ?? i)}
              >
                {render(r, refresh)}
              </Reveal>
            ))}
          </div>
        ))}
      {(page > 1 || list.length === limit) && (
        <div className="actions">
          <Button
            variant="outline"
            disabled={page === 1}
            onClick={() => set(page - 1)}
          >
            <Word>Previous</Word>
          </Button>
          Page {page}
          <Button
            variant="outline"
            disabled={
              list.length < limit ||
              page * limit >= Number(data.pagination?.total)
            }
            onClick={() => set(page + 1)}
          >
            <Word>Next</Word>
          </Button>
        </div>
      )}
    </>
  );
}
