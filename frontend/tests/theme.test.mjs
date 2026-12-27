import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { groups, validRole, publicItems } from "../lib/navigation.ts";
const css = readFileSync("app/theme.css", "utf8");
const colors = Object.fromEntries(
  [...css.matchAll(/--color-([\w-]+):\s*#([\da-f]{6})/gi)].map(
    ([, name, h]) => [name, h],
  ),
);
function luminance(name) {
  return colors[name]
    .match(/../g)
    .map((c) => parseInt(c, 16) / 255)
    .reduce(
      (sum, x, i) =>
        sum +
        [0.2126, 0.7152, 0.0722][i] *
          (x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4),
      0.05,
    );
}
function check(fg, bg, minimum = 4.5) {
  const ratio = luminance(fg) / luminance(bg);
  assert.ok(ratio >= minimum, fg + " on " + bg + " " + ratio);
  return ratio;
}
test("AA palette and meaningful borders", () => {
  const ratios = [];
  for (const surface of ["canvas", "panel", "raised", "hover"]) {
    for (const color of [
      "primary",
      "secondary",
      "muted",
      "accent",
      "light",
      "pressed",
      "success",
      "danger",
      "warning",
      "info",
    ])
      ratios.push(check(color, surface));
    check("control", surface, 3);
  }
  for (const color of ["accent", "light", "pressed", "success", "danger"])
    ratios.push(check(color, "ink"));
  console.log("Lowest text contrast", Math.min(...ratios).toFixed(2));
});
test("Staff resources are listed in Swagger and follow the role matrix", () => {
  const paths = JSON.parse(
    readFileSync("../backend/docs/openapi.json", "utf8"),
  ).paths;
  const keys = (r) =>
    groups(r)
      .flatMap((x) => x.items)
      .map((i) => {
        assert.ok(paths["/" + i.resource], i.resource);
        return i.key;
      });
  assert.deepEqual(keys("mechanic"), [
    "shift",
    "assigned",
    "schedule",
    "attendance",
    "inventory",
    "requests",
  ]);
  assert.deepEqual(keys("store_manager"), [
    "stock",
    "inventory",
    "requests",
    "store",
    "orders",
    "reviews",
  ]);
  assert.ok(
    keys("owner").includes("requests") && !keys("owner").includes("settings"),
  );
  assert.ok(
    keys("administrator").includes("audit") &&
      !keys("administrator").includes("requests"),
  );
  assert.ok(!publicItems("mechanic").some((i) => i.key === "store"));
  assert.ok(!validRole("__proto__") && !validRole("admin"));
});
