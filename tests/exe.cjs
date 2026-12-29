const { chromium } = require("playwright-core");
const { spawn } = require("node:child_process");
const fs = require("node:fs"),
  path = require("node:path"),
  assert = require("node:assert/strict");
const delay = (ms) => new Promise((r) => setTimeout(r, ms));
const version = require("../package.json").version;
const exe = path.resolve(
  process.argv[2] || "release/windows/UME-Portable-" + version + ".exe",
);
fs.mkdirSync(".user-data", { recursive: true });
const root = fs.mkdtempSync(path.resolve(".user-data/exe-")),
  dir = path.join(root, "Карты");
fs.mkdirSync(dir);
const write = (name, data) =>
  fs.writeFileSync(path.join(root, name), JSON.stringify(data));
const read = (file) => JSON.parse(fs.readFileSync(file, "utf8"));
write("last.json", dir);
write("settings.json", { Projects: true, Language: "en" });
const source = read("examples/side-view.ume");
source.objects = [];
source.editor.camera.zoom = 1;
write("Карты/A.ume", source);
fs.copyFileSync("examples/top-down.ume", path.join(dir, "B.ume"));
const portFile = path.join(root, "DevToolsActivePort");
async function run() {
  console.log(exe, root);
  const child = spawn(
    exe,
    [
      "--user-data-dir=" + root,
      "--remote-debugging-address=127.0.0.1",
      "--remote-debugging-port=0",
      path.join(dir, "A.ume"),
    ],
    { windowsHide: true, stdio: "ignore" },
  );
  child.unref();
  for (let n = 0; n < 600 && !fs.existsSync(portFile); n++) {
    if (child.exitCode !== null) throw Error("exit " + child.exitCode);
    await delay(150);
  }
  const [port, endpoint] = fs
    .readFileSync(portFile, "utf8")
    .trim()
    .split(/\r?\n/);
  const browser = await chromium.connectOverCDP(
    "ws://127.0.0.1:" + port + endpoint,
  );
  const context = browser.contexts()[0];
  const page = context.pages()[0] || (await context.waitForEvent("page"));
  page.setDefaultTimeout(7500);
  const errors = [];
  page.on("pageerror", (err) => errors.push(err.message));
  page.on("dialog", async (d) => {
    console.log("dialog", d.message());
    await d.accept();
  });
  const q = (s) => page.locator(s),
    key = (k) => page.keyboard.press(k),
    mouse = page.mouse;
  try {
    await q("canvas").waitFor();
    console.log("window", await page.title(), await q("footer").innerText());
    console.log("Checking project argument");
    await q("header span").filter({ hasText: "Ember Vault" }).waitFor();
    const box = await q("#view").boundingBox(),
      x = Math.round(box.x + box.width / 2) + 10,
      y = Math.round(box.y + box.height / 2) - 10;
    const fields = q("aside:last-child label input:not([type])");
    const values = async () =>
      fields.evaluateAll((inputs) =>
        inputs.slice(0, 4).map((n) => Number(n.value)),
      );
    const check = async (expected) => {
      await delay(130);
      assert.deepEqual(await values(), expected);
    };
    await key("1");
    await mouse.move(x, y);
    await mouse.down();
    await mouse.move(x + 90, y - 50, { steps: 5 });
    await mouse.up();
    await check([0, 0, 3, 2]);
    console.log("PASS draw");
    const drag = async (dx, dy, mx, my) => {
      await mouse.move(x + dx, y + dy);
      await mouse.down();
      await mouse.move(x + dx + mx, y + dy + my, { steps: 4 });
      await mouse.up();
    };
    await drag(95, -30, 80, 40);
    await check([2, 0, 3, 2]);
    await key("Control+z");
    await drag(110, 10, 40, 40);
    await check([0, -1, 4, 3]);
    await key("Control+z");
    await drag(50, -30, -40, 40);
    await check([-1, -1, 3, 2]);
    await key("Control+z");
    await check([0, 0, 3, 2]);
    console.log("PASS axis arrow, corner resize and center handle");
    await mouse.move(x + 20, y - 25);
    await mouse.down({ button: "right" });
    await mouse.move(x + 150, y + 50);
    await mouse.move(x + 20, y - 25);
    await mouse.up({ button: "right" });
    await check([0, 0, 3, 2]);
    console.log("PASS right drag never deletes");
    await mouse.move(x + 90, y - 50);
    await mouse.down();
    await mouse.down({ button: "right" });
    await mouse.move(x + 140, y - 30);
    await mouse.up({ button: "right" });
    await mouse.move(x + 190, y - 30);
    await mouse.up();
    await key("Home");
    await check([0, 0, 3, 2]);
    await mouse.move(x + 160, y + 110);
    await mouse.down();
    await mouse.move(x + 230, y + 80);
    await key("Escape");
    await mouse.up();
    await check([0, 0, 3, 2]);
    await page.keyboard.down("Control");
    await page.keyboard.down("Shift");
    await mouse.click(x + 15, y - 20);
    await page.keyboard.up("Shift");
    await page.keyboard.up("Control");
    const [fx, fy] = await values();
    assert.ok(!Number.isInteger(fx) && !Number.isInteger(fy));
    await key("Control+z");
    await check([0, 0, 3, 2]);
    console.log("PASS pan, escape, free overlap");
    await mouse.move(x + 90, y - 50);
    await key("g");
    await key("x");
    await mouse.move(x + 170, y + 25);
    await key("Enter");
    await check([2, 0, 3, 2]);
    await key("s");
    await key("y");
    await mouse.move(x + 170, y - 110);
    await key("Escape");
    await check([2, 0, 3, 2]);
    await key("Control+z");
    await check([0, 0, 3, 2]);
    await key("Control+y");
    await check([2, 0, 3, 2]);
    await fields.first().fill("-2.75");
    await fields.first().press("Enter");
    await check([-2.75, 0, 3, 2]);
    console.log("PASS G/X, S/Y cancel, history, inspector");
    await key("Control+d");
    await check([-1.75, 1, 3, 2]);
    await key("Delete");
    await key("Control+z");
    await check([-1.75, 1, 3, 2]);
    const color = q("aside:last-child .color input:not([type])");
    await color.fill("#123ABC");
    await color.press("Enter");
    assert.equal(await color.inputValue(), "#123ABC");
    await q("aside:last-child select").selectOption("trap");
    await q("aside:last-child select").blur();
    assert.equal(await color.inputValue(), "#123ABC");
    await q("aside:last-child button")
      .filter({ hasText: "Send to back" })
      .click();
    await key("Control+c");
    await key("Control+s");
    await q("header b[title]").waitFor({ state: "detached" });
    const saved = read(path.join(dir, "A.json"));
    assert.equal(saved.objects.length, 2);
    assert.equal(saved.objects[0].type, "trap");
    assert.equal(saved.objects[0].colorOverride, "#123ABC");
    assert.equal(saved.objects[1].colorOverride, null);
    assert.ok(saved.objects[0].zIndex < saved.objects[1].zIndex);
    console.log("PASS type, HEX, zIndex");
    await q(".files button").filter({ hasText: "B.ume" }).click();
    await q("header span").filter({ hasText: "Orchard Keep" }).waitFor();
    await mouse.move(x, y);
    await key("Control+v");
    await check([0, 0, 3, 2]);
    assert.equal(await color.inputValue(), "#123ABC");
    await key("Control+z");
    console.log("PASS duplicate, delete, save pair, switch, paste");
    await q("aside:first-child > button:last-child").click();
    await q("form input[required]").fill("Lava");
    await q("form .primary").click();
    await page.keyboard.down("Control");
    await mouse.click(x + 160, y + 110);
    await page.keyboard.up("Control");
    await check([6, -4, 1, 1]);
    await key("Control+s");
    await q("header b[title]").waitFor({ state: "detached" });
    assert.ok(
      read(path.join(dir, "B.json")).types.some((k) => k.name === "Lava"),
    );
    await q(".type").last().locator("button").last().click();
    await q("form .end button").first().click();
    await q("aside:last-child p")
      .filter({ hasText: "Missing local type" })
      .waitFor();
    await q(".type").last().locator("button").last().click();
    await q("form .primary").click();
    await q("article").waitFor({ state: "detached" });
    assert.equal(await q("aside:last-child p").count(), 0);
    console.log("PASS delete and restore custom type");
    await key("Control+,");
    await q("article select").first().selectOption("ru");
    await q("article nav button").nth(1).click();
    await q("article select").first().selectOption("light");
    await q("article nav button").nth(2).click();
    await q(".shortcut")
      .filter({ hasText: "Выделение" })
      .locator("button")
      .first()
      .click();
    await key("k");
    await key("Escape");
    await q("article").waitFor({ state: "detached" });
    assert.ok(await q(".app.light").count());
    await key("k");
    assert.ok(await q("aside:first-child > button.active").count());
    console.log("PASS custom type, language, theme, rebind");
    await key("Control+n");
    await q("form input[required]").fill("Проба");
    await q("form select").selectOption("top");
    await q("form .primary").click();
    await q("header span").filter({ hasText: "Проба" }).waitFor();
    assert.equal(await q("aside:last-child select").inputValue(), "top");
    console.log("PASS new project top");
    await page.screenshot({ path: path.join(root, "result.png") });
    assert.deepEqual(errors, []);
  } finally {
    console.log("errors", errors);
    await page.evaluate(() => window.ume.call("quit")).catch(() => {});
    await browser.close().catch(() => {});
  }
}
run().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
