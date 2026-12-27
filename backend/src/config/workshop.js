const fs = require("node:fs");
const path = require("node:path");
const file = path.resolve(__dirname, "../../.env.workshop");
// Optional machine-specific workshop overrides. Never forward arbitrary env values.
const local = process.env.DAB_SKIP_DOTENV === "1"
  ? {}
  : fs.existsSync(file)
  ? require("dotenv").parse(fs.readFileSync(file))
  : {};
const hours = "9:00 AM to 7:00 PM (Pakistan time)";
const opening = 9,
  closing = 19;
function fits(start, end) {
  const stamp = new Date(start.getTime() + 5 * 3600000)
    .toISOString()
    .slice(0, 10);
  return (
    start.getTime() >= Date.parse(stamp + "T09:00:00+05:00") &&
    end.getTime() <= Date.parse(stamp + "T19:00:00+05:00") &&
    end > start
  );
}
function pickup() {
  const fixture =
    process.env.NODE_ENV === "test" && process.env.DAB_LOCAL_DEMO !== "1";
  const read = (key, fallback) =>
    fixture ? process.env[key] : local[key] || process.env[key] || fallback;
  return {
    latitude: read("WORKSHOP_LATITUDE", "33.6531382"),
    longitude: read("WORKSHOP_LONGITUDE", "73.0417772"),
    rate: read("PICKUP_FEE_PER_KM", "100"),
  };
}
function publicDetails() {
  const contact =
    process.env.NODE_ENV === "test" && process.env.DAB_LOCAL_DEMO !== "1"
      ? ""
      : local.WORKSHOP_HELPLINE || process.env.WORKSHOP_HELPLINE || "";
  return {
    hours,
    address: "North Star Auto Workshop, Auto Market, I-10/3, Islamabad 44000",
    map: "https://maps.app.goo.gl/3cAyf1QuThKTsdbv5",
    phone: /^\+?\d{8,15}$/.test(contact)
      ? "+" + contact.replace(/^\+/, "")
      : null,
    rate: Number(pickup().rate) || null,
  };
}
module.exports = { hours, opening, closing, fits, pickup, publicDetails };
