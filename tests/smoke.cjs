const { app } = require("electron");
const fs = require("node:fs");
const delay = (ms) => new Promise((r) => setTimeout(r, ms));
app.on("browser-window-created", (_, win) => {
  win.hide();
  const wc = win.webContents;
  wc.on("console-message", (details) => console.log(details.message));
  wc.on("did-finish-load", async () => {
    try {
      const js = (code) => wc.executeJavaScript(code);
      for (
        let n = 0;
        n < 80 && !(await js("!!document.querySelector('canvas')"));
        n++
      )
        await delay(250);
      console.log(await js("document.body.innerText.slice(0,350)"));
      const [x, y] = await js(
        "(()=>{document.querySelector('.type button').click();const r=document.querySelector('canvas').getBoundingClientRect();return [Math.floor(r.x+r.width/2)+10,Math.floor(r.y+r.height/2)-10]})()",
      );
      for (const [type, dx] of [
        ["mouseMove", 0],
        ["mouseDown", 0],
        ["mouseMove", 150],
        ["mouseUp", 150],
      ]) {
        wc.sendInputEvent({
          type,
          x: x + dx,
          y,
          button: "left",
          clickCount: 1,
        });
        await delay(180);
      }
      const status = () => js("document.querySelector('footer').innerText");
      console.log(await status());
      fs.writeFileSync(
        ".user-data/check.png",
        (await wc.capturePage()).resize({ width: 960 }).toPNG(),
      );
      if (
        !(await status()).includes(" 1 ") &&
        !/Objects\s*1|Объекты\s*1/.test(await status())
      )
        throw Error("draw");
      await js("document.querySelector('nav button').click()");
      await delay(150);
      console.log(await status());
      if (!/Objects\s*0|Объекты\s*0/.test(await status())) throw Error("undo");
      app.exit(0);
    } catch (e) {
      console.error(e);
      app.exit(1);
    }
  });
});
require("../dist-electron/main.cjs");
setTimeout(() => app.exit(2), 45000);
