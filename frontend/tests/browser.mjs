import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const browser = await chromium.launch({ channel: "chrome", headless: true });
const base =
  process.env.PREVIEW_URL ||
  "http://127.0.0.1:" +
    (process.env.PREVIEW_PORT === "3101" ? "3101" : "3100");
const errors = [];
try {
  for (const width of [360, 768, 1280]) {
    const p = await browser.newPage({
      viewport: { width, height: width === 1280 ? 960 : 820 },
      reducedMotion: "reduce",
    });
    p.setDefaultTimeout(8000);
    p.on("pageerror", (e) => errors.push(e.message));
    await p.goto(base + "/design", { waitUntil: "networkidle" });
    await p.addScriptTag({ path: require.resolve("axe-core/axe.min.js") });
    const button = (name) => p.getByRole("button", { name, exact: true });
    const press = (k) => p.keyboard.press(k);
    const dialog = p.getByRole("dialog");
    const check = async (label) => {
      const violations = await p.evaluate(async () =>
        (
          await window.axe.run(document, {
            runOnly: {
              type: "tag",
              values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"],
            },
          })
        ).violations.map((v) => [
          v.id,
          v.nodes.map((n) => n.target.join(" ")).slice(0, 4),
        ]),
      );
      if (violations.length) errors.push({ width, label, violations });
      assert.equal(
        await p.evaluate(() => document.documentElement.scrollWidth),
        width,
      );
    };
    await check("gallery");
    assert.deepEqual(
      await p
        .locator("button,a,summary,select")
        .evaluateAll((nodes) =>
          nodes
            .filter(
              (n) =>
                n.offsetWidth && (n.offsetWidth < 44 || n.offsetHeight < 44),
            )
            .map((n) => [n.className, n.offsetWidth, n.offsetHeight]),
        ),
      [],
    );
    const min = await p.evaluate(() => {
      const luminance = (color) =>
        color
          .match(/[0-9.]+/g)
          .slice(0, 3)
          .map(Number)
          .map((c) => c / 255)
          .reduce(
            (s, n, i) =>
              s +
              [0.2126, 0.7152, 0.0722][i] *
                (n <= 0.04045 ? n / 12.92 : ((n + 0.055) / 1.055) ** 2.4),
            0.05,
          );
      const ratios = [];
      for (const el of document.querySelectorAll(
        ".eyebrow,.form-label,.hex,.demo,button,.hero-title,.tech-code,.feedback strong,.text-muted,.search span",
      )) {
        if (!el.getClientRects().length) continue;
        const color = luminance(getComputedStyle(el).color);
        let bg = el;
        while (bg && getComputedStyle(bg).backgroundColor.startsWith("rgba("))
          bg = bg.parentElement;
        if (!bg) continue;
        const surface = luminance(getComputedStyle(bg).backgroundColor);
        ratios.push(Math.max(color, surface) / Math.min(color, surface));
      }
      return Math.min(...ratios);
    });
    console.log(width, "minimum opaque sample contrast", min.toFixed(2));
    assert.ok(Number.isFinite(min) && min >= 4.5);
    assert.equal(
      await p.locator(".fade").evaluate((n) => getComputedStyle(n).transform),
      "none",
    );
    assert.equal(
      await p
        .locator(".chevrons")
        .evaluate((n) => getComputedStyle(n).animationName),
      "none",
    );
    if (width >= 1024)
      assert.equal(
        await p
          .locator('.rail-link[aria-label="Dashboard"] > span')
          .evaluate((n) => getComputedStyle(n).opacity),
        "1",
      );
    await press("Tab");
    assert.equal(
      await p.evaluate(() => document.activeElement.className),
      "skip",
    );
    await press("Tab");
    assert.ok(
      await p.evaluate(() =>
        getComputedStyle(document.activeElement).outline.includes(
          "rgb(255, 212, 38)",
        ),
      ),
    );
    const bell = button("Notifications");
    await bell.click();
    const notificationPanel = p.getByRole("region", {
      name: "Notifications",
    });
    await notificationPanel.waitFor();
    await p
      .getByText(
        "Notification preview is unavailable in this component showcase.",
      )
      .waitFor();
    await check("notification dropdown");
    await press("Escape");
    assert.ok(await bell.evaluate((el) => el === document.activeElement));
    if (width < 1024) {
      for (const name of ["Open public navigation", "Open staff navigation"]) {
        await button(name).focus();
        await press("Enter");
        await dialog.waitFor();
        await press("Shift+Tab");
        assert.ok(
          await dialog.evaluate((n) => n.contains(document.activeElement)),
        );
        await press("Escape");
        await dialog.waitFor({ state: "hidden" });
        assert.ok(
          await button(name).evaluate((n) => n === document.activeElement),
        );
      }
    } else {
      await button("Collapse sidebar").focus();
      await press("Space");
      assert.equal(
        await p.locator(".rail").evaluate((el) => el.offsetWidth),
        80,
      );
      await check("compact");
      await button("Expand sidebar").click();
      assert.equal(
        await p.locator(".rail").evaluate((el) => el.offsetWidth),
        260,
      );
    }
    await button("Search workspace").focus();
    await press("Control+k");
    await dialog.waitFor();
    assert.equal(
      await p.evaluate(() => document.activeElement.tagName),
      "INPUT",
    );
    await press("Shift+Tab");
    await press("Tab");
    await p.keyboard.type("zzzz");
    await p.getByText("No destinations found").waitFor();
    await check("search");
    await press("Escape");
    await press("Meta+k");
    await dialog.waitFor();
    await press("Escape");
    const inspect = button("Inspect JOB-0428");
    await inspect.focus();
    await press("Enter");
    await button("Back to queue").waitFor();
    assert.ok(
      await button("Back to queue").evaluate(
        (el) => el === document.activeElement,
      ),
    );
    await check("detail");
    await press("Escape");
    await inspect.waitFor();
    assert.ok(await inspect.evaluate((el) => el === document.activeElement));
    assert.deepEqual(await p.locator(".counter").allTextContents(), [
      "6",
      "24",
      "48",
    ]);
    assert.equal(
      await p
        .locator(".sample-board")
        .evaluate((el) => el.getAnimations({ subtree: true }).length),
      0,
    );
    await button("In repair").focus();
    await press("Space");
    assert.equal(
      await button("In repair").getAttribute("aria-pressed"),
      "true",
    );
    const slide = button("Slide to confirm");
    await slide.focus();
    await press("Enter");
    await dialog.waitFor();
    await press("Escape");
    assert.ok(await slide.evaluate((el) => el === document.activeElement));
    await slide.click();
    await dialog.waitFor();
    await button("Confirm").focus();
    await press("Tab");
    assert.ok(
      await button("Close dialog").evaluate(
        (el) => document.activeElement === el,
      ),
    );
    await press("Shift+Tab");
    assert.ok(
      await button("Confirm").evaluate((el) => document.activeElement === el),
    );
    await press("Escape");
    await slide.scrollIntoViewIfNeeded();
    const box = await slide.boundingBox();
    for (const cancel of [false, true]) {
      await p.mouse.move(box.x + 22, box.y + 26);
      await p.mouse.down();
      await p.mouse.move(
        box.x + 22 + (box.width - 54) * (cancel ? 0.95 : 0.86),
        box.y + 26,
        { steps: 5 },
      );
      if (cancel) await press("Escape");
      await p.mouse.up();
      assert.equal(await dialog.count(), 0);
    }
    await p.mouse.move(box.x + 22, box.y + 26);
    await p.mouse.down();
    await p.mouse.move(box.x + box.width - 16, box.y + 26, { steps: 8 });
    await p.mouse.up();
    await dialog.waitFor();
    await press("Escape");
    await slide.focus();
    await press("Space");
    await button("Confirm").click();
    await p.getByRole("heading", { name: "Confirmation control" }).waitFor();
    await press("Escape");
    await button(
      "Enlarge Illustrated coupe in a dark studio, Sample bay · 14:30",
    ).click();
    await dialog.waitFor();
    await press("Escape");
    for (const name of ["Error", "Table loading", "Grid loading", "Empty"])
      await button(name).click();
    await p.locator("summary").click();
    await check("type");
    await p.getByLabel("Demo only – navigation role").selectOption("mechanic");
    await press("Control+k");
    await dialog.waitFor();
    assert.ok(!(await dialog.innerText()).includes("Orders"));
    assert.ok((await dialog.innerText()).includes("My jobs"));
    await press("Escape");
    for (const [role, allowed, denied] of [
      ["administrator", "Audit log", "Requisitions"],
      ["store_manager", "Orders", "Workforce"],
      ["owner", "Workforce", "Audit log"],
    ]) {
      await p.getByLabel("Demo only – navigation role").selectOption(role);
      await press("Control+k");
      await dialog.waitFor();
      assert.ok((await dialog.innerText()).includes(allowed));
      assert.ok(!(await dialog.innerText()).includes(denied));
      await press("Escape");
    }
    await p.getByLabel("Demo only – navigation role").selectOption("customer");
    await check("customer");
    await p.goto(base + "/workspace?role=owner", { waitUntil: "commit" });
    await p.waitForURL(base + "/", { waitUntil: "networkidle" });
    await p.locator("main").waitFor();
    await p.addScriptTag({ path: require.resolve("axe-core/axe.min.js") });
    await check("guest workspace");
    assert.equal(await p.locator(".rail").count(), 0);
    assert.equal(await p.locator("select").count(), 0);
    await p.route("**/api/**", (route) =>
      route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ success: true, data: [] }),
      }),
    );
    await p.goto(base + "/?view=services", { waitUntil: "networkidle" });
    await p.addScriptTag({ path: require.resolve("axe-core/axe.min.js") });
    await p.getByRole("heading", { name: "Services", exact: true }).waitFor();
    assert.equal(await p.locator(".page-heading").count(), 1);
    await check("public services query view");
    await p.close();
    console.log(width, "px interactions passed");
  }
  for (const width of [360, 768, 1280]) {
    const p = await browser.newPage({
      viewport: { width, height: 840 },
      reducedMotion: "no-preference",
    });
    p.on("pageerror", (e) => errors.push(e.message));
    await p.goto(base + "/design", { waitUntil: "networkidle" });
    await p.evaluate(() => {
      window.samples = [];
      function frame() {
        window.samples.push([
          document.querySelector(".rail").offsetWidth,
          document.documentElement.scrollWidth,
          document.querySelector(".record-identity")?.getBoundingClientRect()
            .width,
        ]);
        requestAnimationFrame(frame);
      }
      frame();
    });
    for (const name of [
      ...(width === 1280 ? ["Collapse sidebar", "Expand sidebar"] : []),
      "Inspect JOB-0428",
      "Back to queue",
    ]) {
      await p.getByRole("button", { name, exact: true }).click();
      await p.waitForTimeout(400);
    }
    const frames = await p.evaluate(() => window.samples);
    assert.ok(
      frames.every(([, scroll]) => scroll === width),
      "Overflow during animation at " + width,
    );
    if (width === 1280)
      assert.ok(frames.some(([rail]) => rail > 80 && rail < 260));
    assert.ok(
      new Set(frames.map((row) => row[2])).size > 2,
      "Shared element should interpolate",
    );
    await p.close();
    console.log(width, "px motion passed");
  }
  if (errors.length) console.log(JSON.stringify(errors[0]));
  assert.deepEqual(errors, []);
  console.log(
    "No browser errors or automated WCAG violations in sampled states.",
  );
} finally {
  await browser.close();
}
