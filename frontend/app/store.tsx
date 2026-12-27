import {Word} from "../lib/language";
import { StockOverview } from "./overview";
import { useRef } from "react";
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
  useData,
  type Row,
  type Field,
} from "./ui";
import type { Role } from "../lib/navigation";
const categoryFields = ["name", "slug", "description?"];
const partFields = [
  "name",
  "description?",
  "unit_cost:number",
  "unit_price:number",
  "low_stock_threshold:number?",
];
import { Translation } from "./workshop-info";
import { ReviewForm } from "./community";
function ProductEditor({
  categories,
  product,
  refresh,
}: {
  categories: Row[];
  product?: Row;
  refresh: () => void;
}) {
  const parts = useData(product ? "" : "inventory/parts?limit=100");
  return (
    parts.wait || (
      <details className="inset product-editor">
        <summary>{product ? "Edit product" : "New product"}</summary>
        <Form
          fields={[
            choose("category_id", options(categories), "Category"),
            ...(!product
              ? [choose("part_id", options(parts.list), "Stock item"), "sku"]
              : []),
            ...categoryFields,
            "price:number",
            "image_url:url?",
            {
              name: "fit",
              label:
                "Compatibility · make, model, first year, last year (separate vehicles with ;)",
              optional: true,
            },
          ]}
          initial={{
            ...product,
            fit: product?.compatibility
              ?.map((f: Row) =>
                [f.make, f.model, f.year_from, f.year_to].join(", "),
              )
              .join("; "),
          }}
          submit="Save product"
          run={async ({ fit, ...v }) => {
            const compatibility = fit
              ? fit.split(";").map((line: string) => {
                  const [make, model, a, b] = line
                    .split(",")
                    .map((x) => x.trim());
                  if (!make || !model || !(+a <= +b))
                    throw Error("Check the vehicle and year range.");
                  return { make, model, year_from: +a, year_to: +b };
                })
              : [];
            await api(
              "store/products" + (product ? "/" + product.id : ""),
              product ? "PATCH" : "POST",
              { ...v, compatibility },
            );
            refresh();
          }}
        />
        {product && (
          <Act
            path={"store/products/" + product.id}
            method="DELETE"
            label="Archive product"
            danger
            confirm="Remove this listing?"
            refresh={() => go("store")}
          />
        )}
      </details>
    )
  );
}
function Shop({ role, id }: { role: Role; id?: number }) {
  const manager = role === "store_manager",
    customer = role === "customer";
  const cats = useData("store/categories?limit=100"),
    cars = useData(customer ? "vehicles?limit=100" : "");
  if (cats.wait) return cats.wait;
  if (id)
    return (
      <Read path={"store/products/" + id}>
        {({ data: p }, refresh) => (
          <article className="card stack product-detail screen-product-detail">
            <Link to="store"><Word>All products</Word></Link>
            <Product p={p} />
            {role !== "guest" && <Translation type="product" id={p.id} />}
            <h3 className="h3"><Word>Vehicle compatibility</Word></h3>
            <Facts data={p.compatibility} />
            {manager && (
              <ProductEditor
                categories={cats.list}
                product={p}
                refresh={refresh}
              />
            )}
            {role === "guest" && <Link to="login"><Word>Sign in to shop</Word></Link>}
            {customer &&
              (p.available_stock > 0 ? (
                <Form
                  fields={[
                    {
                      name: "quantity",
                      type: "number",
                      min: 1,
                      max: p.available_stock,
                      step: 1,
                      initial: 1,
                    },
                  ]}
                  submit="Set cart quantity"
                  quiet
                  run={async (v) => {
                    await api("store/cart/items/" + id, "PUT", v);
                    go("cart");
                  }}
                />
              ) : (
                <p><Word>Out of stock</Word></p>
              ))}
          </article>
        )}
      </Read>
    );
  const cat = (r?: Row) => (
    <Form
      fields={categoryFields}
      initial={r}
      submit={r ? "Edit category" : "Add category"}
      run={async (v) => {
        await api(
          "store/categories" + (r ? "/" + r.id : ""),
          r ? "PUT" : "POST",
          v,
        );
        cats.refresh();
      }}
    />
  );
  return (
    <section className="screen-store">
      {manager && (
        <>
          <details className="card category-manager">
            <summary><Word>Manage categories</Word></summary>
            {cat()}
            {cats.list.map((c) => (
              <div key={c.id}>{cat(c)}</div>
            ))}
          </details>
          <ProductEditor
            categories={cats.list}
            refresh={() => location.reload()}
          />
        </>
      )}
      {cars.wait}
      <List
        path="store/products"
        filters={[
          "search?",
          choose("category_id", options(cats.list), "Category", true),
          ...(cars.list.length
            ? [
                choose(
                  "vehicle_id",
                  options(cars.list, "vehicle_id", "plate_no"),
                  "My vehicle",
                  true,
                ),
              ]
            : []),
          "make?",
          "model?",
          "year:number?",
          "min_price:number?",
          "max_price:number?",
        ]}
        render={(p) => (
          <article className="product-record">
            <Product p={p} />
            <Link to="store" id={p.id}>
              Details & fit
            </Link>
          </article>
        )}
      />
    </section>
  );
}
function Product({ p }: { p: Row }) {
  return (
    <>
      {p.image_url?.startsWith("https://") && (
        <img
          referrerPolicy="no-referrer"
          loading="lazy"
          className="rounded-xl object-contain h-48"
          src={p.image_url}
          alt={p.name}
        />
      )}
      <span className="tech-code">
        {p.category} / {p.sku}
      </span>
      <h2 className="h3">{p.name}</h2>
      <strong className="h4 text-accent">{money(p.price)}</strong>
      <p>{p.description}</p>
      <p><bdi>{p.available_stock}</bdi> <Word>available</Word></p>
    </>
  );
}
function Cart() {
  const key = useRef("");
  return (
    <Read path="store/cart">
      {(r, refresh) => {
        const items = rows(r);
        if (!items.length)
          return (
            <section className="screen-cart">
              <p><Word>Your cart is empty.</Word></p>
              <Link to="store"><Word>Browse parts</Word></Link>
            </section>
          );
        return (
          <section className="screen-cart">
            {items.map((p) => {
              const path = "store/cart/items/" + p.product_id;
              return (
                <article className="card stack cart-line" key={p.product_id}>
                  <h2 className="h3">
                    {p.name} · {money(p.total)}
                  </h2>
                  <Form
                    fields={[
                      {
                        name: "quantity",
                        type: "number",
                        step: 1,
                        min: 1,
                        max: p.available_stock,
                      },
                    ]}
                    initial={p}
                    submit="Update quantity"
                    run={async (v) => {
                      await api(path, "PUT", v);
                      key.current = "";
                      refresh();
                    }}
                  />
                  <Act
                    label="Remove"
                    method="DELETE"
                    danger
                    confirm="Remove this item?"
                    path={path}
                    refresh={refresh}
                  />
                </article>
              );
            })}
            <section className="card stack checkout-summary">
              <h2 className="h2">Total {money(items[0].cart_total)}</h2>
              <p>
                Online payment is unavailable. Bank transfers require staff
                verification.
              </p>
            </section>
            <div className="checkout-form">
            <Form
              fields={[
                "delivery_address",
                choose("payment_method", ["COD", "Bank Transfer"]),
                "notes?",
              ]}
              submit="Place order"
              confirm={
                "Place this order for " + money(items[0].cart_total) + "?"
              }
              quiet
              run={async (v) => {
                key.current ||= crypto.randomUUID();
                const r = await api("store/checkout", "POST", {
                  ...v,
                  idempotency_key: key.current,
                });
                go("myOrders", r.data.id);
              }}
            />
            </div>
          </section>
        );
      }}
    </Read>
  );
}
function Orders({
  manager,
  id,
  view,
  customer,
}: {
  manager: boolean;
  id?: number;
  view: string;
  customer: boolean;
}) {
  if (!id)
    return (
      <section className="screen-orders order-list">
      <List
        path="store/orders"
        render={(r) => (
          <article className="order-record" data-status={r.status}>
            <h2 className="h3">{r.order_number}</h2>
            <strong>
              {money(r.total_amount)} · {r.status}
            </strong>
            <p>{r.payment_status}</p>
            <Link to={view} id={r.id}>
              Open order
            </Link>
          </article>
        )}
      />
      </section>
    );
  const path = "store/orders/" + id;
  return (
    <Read path={path} poll={30000}>
      {({ data: o }, refresh) => {
        const next: Row = {
          Placed: "Packed",
          Packed: "Dispatched",
          Dispatched: "Delivered",
        };
        const early = ["Placed", "Packed"].includes(o.status),
          paid = o.payment_status === "Paid";
        const kind = paid ? "Refund" : "Payment";
        return (
          <section
            className={"card stack order-detail screen-order-detail screen-" + view}
            data-status={o.status}
          >
            <Link to={view}><Word>All orders</Word></Link>
            <h2 className="h2">{o.order_number}</h2>
            <Facts data={o} />
            {customer && early && paid && (
              <p>
                This order has been paid. Contact the store for a refund before
                cancellation.
              </p>
            )}
            {manager && next[o.status] && o.payment_status !== "Refunded" && (
              <Act
                path={path + "/status"}
                label={"Mark " + next[o.status]}
                body={{ status: next[o.status] }}
                refresh={refresh}
                confirm="Advance this order?"
              />
            )}
            {(manager || customer) && early && !paid && (
              <Act
                path={path + "/status"}
                danger
                label="Cancel order"
                body={{ status: "Cancelled" }}
                refresh={refresh}
                confirm="Cancel and release the reserved stock?"
              />
            )}
            {manager &&
              o.status !== "Cancelled" &&
              (o.payment_status === "Pending" || (paid && early)) && (
                <Act
                  path={path + "/payments"}
                  method="POST"
                  label={"Record " + kind}
                  body={{ kind }}
                  refresh={refresh}
                  confirm={
                    "Record a full " +
                    kind.toLowerCase() +
                    " of " +
                    money(o.total_amount) +
                    " already made?"
                  }
                />
              )}
            {customer &&
              o.status === "Delivered" &&
              o.items.map((x: Row) => (
                <ReviewForm
                  key={x.product_id}
                  product={x.product_id}
                  name={x.product_name}
                />
              ))}
          </section>
        );
      }}
    </Read>
  );
}
export default function Store({
  role,
  view,
  id,
}: {
  role: Role;
  view: string;
  id?: number;
}) {
  const manager = role === "store_manager",
    mechanic = role === "mechanic";
  switch (view) {
    case "stock":
      return (
        <section className="screen-stock">
          <Read path="dashboard/inventory" poll={30000}>
            {(r) => <StockOverview data={r.data} />}
          </Read>
        </section>
      );
    case "store":
      return <Shop role={role} id={id} />;
    case "cart":
      return <Cart />;
    case "orders":
    case "myOrders":
      return (
        <Orders
          manager={manager}
          customer={role === "customer"}
          view={view}
          id={id}
        />
      );
    case "transactions":
      return (
        <section className="screen-transactions">
        <List
          path="inventory/transactions"
          render={(r) => <article className="movement-record"><Facts data={r} /></article>}
        />
        </section>
      );
    case "requests":
      return (
        <section className="screen-requests">
          {mechanic && (
            <Read path="jobs/assigned?limit=100">
              {(jobs) => (
                <Read path="inventory/parts?limit=100">
                  {(parts) => (
                    <Form
                      fields={[
                        choose(
                          "job_card_id",
                          options(rows(jobs), "id", "plate_no"),
                          "Job",
                        ),
                        choose("part_id", options(rows(parts)), "Part"),
                        { name: "quantity", type: "number", min: 1, step: 1 },
                      ]}
                      initial={{ job_card_id: id }}
                      submit="Request part"
                      run={async (v) => {
                        await api("inventory/requisitions", "POST", {
                          job_card_id: +v.job_card_id,
                          items: [
                            { part_id: +v.part_id, quantity: v.quantity },
                          ],
                        });
                        go("requests");
                      }}
                    />
                  )}
                </Read>
              )}
            </Read>
          )}
          <List
            path="inventory/requisitions"
            render={(r, refresh) => (
              <article className="requisition-record" data-status={r.status}>
                <Facts data={r} />
                {mechanic && r.status === "Pending" && (
                  <Act
                    path={"inventory/requisitions/" + r.id + "/cancel"}
                    label="Cancel request"
                    confirm="Withdraw this pending parts request?"
                    danger
                    refresh={refresh}
                  />
                )}
                {manager && r.status === "Pending" && (
                  <Form
                    fields={[
                      choose("decision", ["approve", "reject"]),
                      {
                        name: "reason",
                        label: "Reason required if rejecting",
                        optional: true,
                      },
                    ]}
                    submit="Submit decision"
                    confirm="Apply this stock decision?"
                    run={async (v) => {
                      await api(
                        "inventory/requisitions/" + r.id + "/decision",
                        "PUT",
                        v,
                      );
                      refresh();
                    }}
                  />
                )}
              </article>
            )}
          />
        </section>
      );
    default:
      return (
        <section className="screen-inventory">
          {!mechanic && <Link to="transactions">Stock movements</Link>}
          {manager && (
            <details className="card">
              <summary><Word>Add part</Word></summary>
              <Form
                fields={[
                  "sku",
                  ...partFields,
                  "unit?",
                  "workshop_qty:number?",
                  "web_qty:number?",
                ]}
                submit="Create part"
                run={async (v) => {
                  await api("inventory/parts", "POST", v);
                  location.reload();
                }}
              />
            </details>
          )}
          <List
            path="inventory/parts"
            filters={[
              "search?",
              choose("low_stock", ["true", "false"], undefined, true),
            ]}
            render={(r, refresh) => {
              const path = "inventory/parts/" + r.id;
              return (
                <article className="part-record" data-low-stock={Boolean(r.low_stock)}>
                  <h2 className="h3">{r.name}</h2>
                  <Facts data={r} omit={["name"]} />
                  {manager && (
                    <>
                      <details>
                        <summary><Word>Edit part</Word></summary>
                        <Form
                          fields={partFields}
                          initial={r}
                          submit="Update part"
                          run={async (v) => {
                            await api(path, "PATCH", v);
                            refresh();
                          }}
                        />
                        <Act
                          path={path}
                          method="DELETE"
                          label="Archive"
                          danger
                          confirm="Archive this part?"
                          refresh={refresh}
                        />
                      </details>
                      <details>
                        <summary><Word>Move stock</Word></summary>
                        <Form
                          fields={[
                            choose("type", [
                              "Purchase",
                              "Allocation",
                              "Adjustment",
                            ]),
                            choose(
                              "location",
                              ["web", "workshop"],
                              "Purchase destination or movement source",
                            ),
                            {
                              name: "quantity",
                              type: "number",
                              min: -1000000,
                              step: 1,
                            },
                            "notes?",
                          ]}
                          confirm="Allocation transfers to the opposite location. Only adjustments can be negative. Continue?"
                          submit="Post movement"
                          run={async ({ type, location, ...v }) => {
                            await api(path + "/adjustments", "POST", {
                              ...v,
                              type,
                              ...(type === "Purchase"
                                ? { destination_stock: location }
                                : {
                                    source_stock: location,
                                    ...(type === "Allocation"
                                      ? {
                                          destination_stock:
                                            location === "web"
                                              ? "workshop"
                                              : "web",
                                        }
                                      : {}),
                                  }),
                            });
                            refresh();
                          }}
                        />
                      </details>
                    </>
                  )}
                </article>
              );
            }}
          />
        </section>
      );
  }
}
