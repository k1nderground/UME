const { app } = require("electron");
const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");
const temp = fs.mkdtempSync(path.resolve(".user-data/stress-"));
const delay = (ms) => new Promise((r) => setTimeout(r, ms));
app.on("browser-window-created", (_, win) => {
  win.hide();
  const wc = win.webContents;
  wc.setBackgroundThrottling(false);
  wc.on("did-finish-load", async () => {
    try {
      const js = (code) => wc.executeJavaScript(code);
      for (
        let j = 0;
        j < 100 && !(await js("typeof window.stress==='function'"));
        j++
      )
        await delay(100);
      await js("window.stress(5000)");
      await delay(400);
      await js(
        "document.querySelector('.center nav button:nth-of-type(5)').click()",
      );
      await delay(1000);
      assert.match(
        await js("document.querySelector('footer').innerText"),
        /5000/,
      );
      for (let i = 0; i < 8; i++) {
        wc.sendInputEvent({
          type: "mouseWheel",
          x: 510,
          y: 310,
          deltaX: 0,
          deltaY: i < 4 ? 90 : -90,
        });
        await delay(100);
      }
      await delay(350);
      fs.writeFileSync(
        ".user-data/stress.png",
        (await wc.capturePage()).resize({ width: 700 }).toPNG(),
      );
      console.log("PASS 5000 objects, focus and wheel");
      app.exit(0);
    } catch (e) {
      console.error(e);
      app.exit(1);
    }
  });
});
require("../dist-electron/main.cjs");
app.setPath("userData", temp);
setTimeout(() => app.exit(2), 60000);
