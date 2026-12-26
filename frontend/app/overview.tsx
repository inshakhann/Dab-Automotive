import { Metric } from "../components/motion";
import { Word } from "../lib/language";
import { Facts, Link, money, when, type Row } from "./ui";
import { Button } from "../components/controls";
import { ArrowUpRight, Printer } from "lucide-react";
type Tile = [string, number | string | null | undefined, string];
function Tiles({
  items,
  className = "",
}: {
  items: Tile[];
  className?: string;
}) {
  return (
    <div className={"metrics " + className}>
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
function Feed({
  name,
  items = [],
  to,
  detail = false,
}: {
  name: string;
  items?: Row[];
  to: string;
  detail?: boolean;
}) {
  return (
    <section className="card stack dashboard-feed" data-destination={to}>
      <h2 className="h3">{name}</h2>
      {items.length ? (
        items.map((v, i) => (
          <a
            key={i}
            className="activity"
            href={"/?view=" + to + (detail && v.id ? "&id=" + v.id : "")}
          >
            <div>
              <b>
                {v.title ||
                  v.service_type ||
                  v.booking_reference ||
                  v.order_number ||
                  v.plate_no ||
                  v.name ||
                  v.type ||
                  v.complaint_details ||
                  "Record #" + v.id}
              </b>
              <p>
                {v.message ||
                  v.complaint_details ||
                  v.sku ||
                  v.package_name ||
                  v.make ||
                  v.notes ||
                  (v.quantity && "Quantity " + v.quantity)}
              </p>
            </div>
            <div>
              <strong>
                {v.progress_stage ||
                  v.status ||
                  (v.web_qty != null
                    ? "Web " + v.web_qty + " · Workshop " + v.workshop_qty
                    : "")}
              </strong>
              <p>
                {v.start_time
                  ? when(v.start_time)
                  : v.total_amount
                    ? money(v.total_amount)
                    : v.due_date?.slice(0, 10) ||
                      (v.created_at && when(v.created_at))}
              </p>
            </div>
          </a>
        ))
      ) : (
        <p>
          <Word>No records to show.</Word>
        </p>
      )}
      <Link to={to}>
        <Word>View all</Word>
      </Link>
    </section>
  );
}
export function GarageOverview({ data: d }: { data: Row }) {
  return (
    <section className="customer-dashboard">
      <Tiles
        className="customer-metrics"
        items={[
          ["Vehicles", d.stats.registeredVehiclesCount, "vehicles"],
          ["Active bookings", d.stats.activeBookingsCount, "myBookings"],
          ["Repairs", d.repairs.length, "jobs"],
          ["Unread alerts", d.stats.unreadNotifications, "notifications"],
        ]}
      />
      <div className="records customer-dashboard-grid">
        <Feed name="Repairs in progress" items={d.repairs} to="jobs" detail />
        <Feed name="Appointments" items={d.activeBookings} to="myBookings" />
        <Feed name="Recent orders" items={d.orders} to="myOrders" detail />
        <Feed
          name="Service reminders"
          items={d.upcomingReminders}
          to="reminders"
        />
        <Feed
          name="Notifications"
          items={d.recentNotifications}
          to="notifications"
        />
      </div>
    </section>
  );
}
export function ShiftOverview({ data: d }: { data: Row }) {
  return (
    <section className="mechanic-dashboard">
      <Tiles
        className="mechanic-metrics"
        items={[
          ["Today's jobs", d.activeJobs?.length, "assigned"],
          ["Other active jobs", d.otherActiveJobs?.length, "assigned"],
          ["Pending requests", d.pendingRequisitions?.length, "requests"],
        ]}
      />
      <div className="records mechanic-dashboard-grid">
        <Feed
          name="Unread notifications"
          items={d.notifications}
          to="notifications"
        />
        <Feed name="Today's work" items={d.activeJobs} to="assigned" detail />
        <Feed
          name="Other assignments"
          items={d.otherActiveJobs}
          to="assigned"
          detail
        />
        <Feed
          name="Pending parts"
          items={d.pendingRequisitions}
          to="requests"
        />
      </div>
      <section className="card stack attendance-summary">
        <h2 className="h3">
          <Word>Today's attendance</Word>
        </h2>
        <Facts data={d.todayAttendance || "No attendance yet"} />
      </section>
    </section>
  );
}
export function StockOverview({ data: d }: { data: Row }) {
  return (
    <section className="inventory-dashboard">
      <Tiles
        className="inventory-metrics"
        items={[
          ["Low stock", d.low_stock_count, "inventory"],
          ["Reserved units", d.reserved_stock, "inventory"],
          ["Pending requests", d.pending_requisitions, "requests"],
          ["New orders", d.pending_orders, "orders"],
        ]}
      />
      <div className="records inventory-dashboard-grid">
        <Feed name="Reorder soon" items={d.low_stock} to="inventory" />
        <Feed
          name="Stock movements"
          items={d.recent_transactions}
          to="transactions"
        />
      </div>
    </section>
  );
}
export function Finance({ data: d }: { data: Row }) {
  const r = d.financial || d,
    amount = (value: number | null) =>
      value == null ? "Unavailable" : money(value);
  return (
    <section className="stack finance financial-dashboard">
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
        className="finance-metrics"
        items={[
          ["Revenue", amount(r.revenue), "reports"],
          ["Expenses", amount(r.expenses.total), "expenses"],
          ["Net result", amount(r.net_profit_loss), "reports"],
        ]}
      />
      <div className="records revenue-sources">
        {Object.entries(r.revenue_sources as Record<string, Row>).map(
          ([name, source]) => (
            <article className="card stack revenue-source" key={name}>
              <h3 className="h3 capitalize">{name}</h3>
              <strong>
                {source.available ? amount(source.total) : "Unavailable"}
              </strong>
              <Link to={name === "store" ? "orders" : "invoices"}>
                Payment records
              </Link>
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
