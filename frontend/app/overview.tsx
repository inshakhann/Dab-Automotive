import { Metric } from "../components/motion";
import { Word } from "../lib/language";
import { Facts, money, type Row } from "./ui";
import { Button } from "../components/controls";
import { ArrowUpRight, Printer } from "lucide-react";
type Tile = [string, number | string | null | undefined, string];
function Tiles({ items }: { items: Tile[] }) {
  return (
    <div className="metrics">
      {items.map(([name, value, to], index) => (
        <Metric
          key={name}
          href={"/?view=" + to}
          label={name}
          value={value ?? "Unavailable"}
          index={index}
          icon={<ArrowUpRight size={18} />}
        />
      ))}
    </div>
  );
}
export function Finance({ data: d }: { data: Row }) {
  const r = d.financial || d,
    amount = (value: number | null) =>
      value == null ? "Unavailable" : money(value);
  return (
    <section className="stack finance">
      <h2 className="h2">
        <Word>Profit & loss</Word>
      </h2>
      <p>
        Payments received less recorded expenses · {r.period.start_date} –{" "}
        {r.period.end_date} UTC
      </p>
      {!r.complete && (
        <p role="alert">
          Some revenue sources are unavailable. Totals are incomplete.
        </p>
      )}
      <Tiles
        items={[
          ["Revenue", amount(r.revenue), "reports"],
          ["Expenses", amount(r.expenses.total), "expenses"],
          ["Net result", amount(r.net_profit_loss), "reports"],
        ]}
      />
      <div className="records">
        {Object.entries(r.revenue_sources as Record<string, Row>).map(
          ([name, source]) => (
            <article className="card stack" key={name}>
              <h3 className="h3 capitalize">{name}</h3>
              <strong>
                {source.available ? amount(source.total) : "Unavailable"}
              </strong>
            </article>
          ),
        )}
      </div>
      <section className="card stack">
        <h3 className="h3">Expenses</h3>
        <Facts data={r.expenses} />
      </section>
      {d.operations && (
        <section className="card stack">
          <h3 className="h3">
            <Word>Operations</Word>
          </h3>
          <Facts data={d.operations} />
        </section>
      )}
      {d.administration && (
        <section className="card stack">
          <h3 className="h3">Administration</h3>
          <Facts data={d.administration} />
          <Facts data={d.health} />
        </section>
      )}
      <Button variant="outline" onClick={() => window.print()}>
        <Printer size={18} />
        Print report
      </Button>
    </section>
  );
}
