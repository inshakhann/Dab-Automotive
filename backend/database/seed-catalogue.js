// Adds a starter catalogue so a new site is not empty. Prices and stock are
// samples: replace them in the owner and store manager screens.
// A section that already holds any record is left untouched, so it is safe to rerun.
const path = require("path");
if (
  process.env.NODE_ENV !== "production" &&
  process.env.DAB_SKIP_DOTENV !== "1"
) {
  require("dotenv").config({ path: path.join(__dirname, "..", ".env") });
}
const pool = require("../src/config/db");

// name, description, minutes, PKR
const services = [
  ["Oil and filter change", "Engine oil and oil filter replacement.", 45, 3500],
  ["Brake inspection", "Pads, discs, fluid and brake lines checked.", 60, 2500],
  ["Engine diagnostics", "Fault code scan and engine health check.", 90, 4000],
  ["AC service", "Cooling check, cabin filter clean and gas top-up.", 90, 5500],
  ["Wheel alignment and balancing", "Alignment and balancing of all four wheels.", 60, 3000],
  ["Battery and electrical check", "Battery, alternator and wiring test.", 45, 1500],
];
// name, description, minutes, PKR, included services
const packages = [
  ["Basic service", "Oil change with a brake inspection.", 105, 5500, [0, 1]],
  ["Full service", "Oil change, brakes, diagnostics and electrical check.", 240, 10500, [0, 1, 2, 5]],
  ["Summer AC package", "AC service with a battery and electrical check.", 135, 6500, [3, 5]],
  ["Road trip check", "Brakes, wheel alignment and electrical check.", 165, 6500, [1, 4, 5]],
];
const bays = ["Bay 1", "Bay 2", "Bay 3"];
const categories = [
  ["Filters", "filters"],
  ["Brakes", "brakes"],
  ["Engine", "engine"],
  ["Electrical", "electrical"],
];
// name, sku, category, cost, price, web stock, workshop stock, description, fits
const corolla = ["Toyota", "Corolla", 2014, 2024];
const civic = ["Honda", "Civic", 2016, 2022];
const city = ["Honda", "City", 2009, 2021];
const alto = ["Suzuki", "Alto", 2019, 2024];
const products = [
  ["Oil filter", "DAB-OF-01", 0, 550, 900, 25, 15, "Spin-on engine oil filter.", [corolla, civic, city]],
  ["Air filter", "DAB-AF-01", 0, 900, 1500, 20, 10, "Panel engine air filter.", [corolla, civic]],
  ["Cabin AC filter", "DAB-CF-01", 0, 700, 1200, 20, 10, "Dust and pollen cabin filter.", [corolla, civic, city]],
  ["Front brake pads", "DAB-BP-01", 1, 3200, 4800, 12, 8, "Front axle brake pad set.", [corolla, civic]],
  ["Brake fluid DOT 4 500 ml", "DAB-BF-01", 1, 650, 1100, 30, 15, "Brake and clutch fluid.", [corolla, civic, city, alto]],
  ["Spark plug set of 4", "DAB-SP-01", 2, 2400, 3600, 15, 8, "Four spark plugs.", [corolla, city]],
  ["Engine oil 5W-30 4 L", "DAB-EO-01", 2, 6200, 8500, 18, 12, "Synthetic blend engine oil.", [corolla, civic, city, alto]],
  ["Wiper blade pair", "DAB-WB-01", 3, 800, 1400, 25, 10, "Driver and passenger wiper blades.", [corolla, civic, alto]],
  ["Headlight bulb H4", "DAB-HB-01", 3, 350, 650, 40, 20, "Halogen headlight bulb, 60/55 W.", [corolla, city, alto]],
];
const slug = (text) =>
  text.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

async function seedCatalogue() {
  let client;
  try {
    client = await pool.connect();
    await client.query("BEGIN");
    await client.query("SELECT pg_advisory_xact_lock(874235)");
    const empty = async (...tables) => {
      for (const table of tables)
        if ((await client.query(`SELECT 1 FROM ${table} LIMIT 1`)).rowCount)
          return false;
      return true;
    };
    const insert = async (sql, values) =>
      (await client.query(sql, values)).rows[0];

    if (await empty("services", "service_packages")) {
      const ids = [];
      for (const row of services)
        ids.push(
          (
            await insert(
              "INSERT INTO services(name,description,estimated_duration,price) VALUES($1,$2,$3,$4) RETURNING service_id",
              row,
            )
          ).service_id,
        );
      for (const [name, description, minutes, price, included] of packages) {
        const { package_id } = await insert(
          "INSERT INTO service_packages(name,description,estimated_duration,price) VALUES($1,$2,$3,$4) RETURNING package_id",
          [name, description, minutes, price],
        );
        for (const index of included)
          await client.query(
            "INSERT INTO package_services(package_id,service_id) VALUES($1,$2)",
            [package_id, ids[index]],
          );
      }
      console.log(`Added ${services.length} services and ${packages.length} packages.`);
    } else console.log("Services or packages already exist. Left unchanged.");

    if (await empty("workshop_bays")) {
      for (const name of bays)
        await client.query("INSERT INTO workshop_bays(bay_name) VALUES($1)", [name]);
      console.log(`Added ${bays.length} workshop bays.`);
    } else console.log("Workshop bays already exist. Left unchanged.");

    if (await empty("product_categories", "parts", "products")) {
      const ids = [];
      for (const row of categories)
        ids.push(
          (
            await insert(
              "INSERT INTO product_categories(name,slug) VALUES($1,$2) RETURNING id",
              row,
            )
          ).id,
        );
      for (const [name, sku, category, cost, price, web, workshop, description, fits] of products) {
        const part = await insert(
          "INSERT INTO parts(sku,name,description,unit_cost,unit_price) VALUES($1,$2,$3,$4,$5) RETURNING id",
          [sku, name, description, cost, price],
        );
        await client.query(
          "INSERT INTO inventory(part_id,workshop_qty,web_qty,low_stock_threshold) VALUES($1,$2,$3,5)",
          [part.id, workshop, web],
        );
        for (const [stock, quantity] of [["workshop", workshop], ["web", web]])
          await client.query(
            "INSERT INTO inventory_transactions(part_id,type,quantity,source_stock,destination_stock,notes) VALUES($1,'Purchase',$2,'supplier',$3,'Starter catalogue')",
            [part.id, quantity, stock],
          );
        const product = await insert(
          "INSERT INTO products(category_id,part_id,name,slug,sku,description,price) VALUES($1,$2,$3,$4,$5,$6,$7) RETURNING id",
          [ids[category], part.id, name, slug(name), sku, description, price],
        );
        for (const [make, model, from, to] of fits)
          await client.query(
            "INSERT INTO product_compatibility(product_id,make,model,year_from,year_to) VALUES($1,$2,$3,$4,$5)",
            [product.id, make, model, from, to],
          );
      }
      console.log(`Added ${categories.length} categories and ${products.length} parts.`);
    } else console.log("Store records already exist. Left unchanged.");

    await client.query("COMMIT");
    console.log("Starter catalogue ready. Review the sample prices and stock before taking orders.");
  } catch (error) {
    if (client) await client.query("ROLLBACK").catch(() => {});
    console.error("Catalogue setup failed:", error.message);
    process.exitCode = 1;
  } finally {
    if (client) client.release();
    await pool.end();
  }
}
seedCatalogue();
