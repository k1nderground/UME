const { app, dialog } = require("electron");
const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");
const temp = fs.mkdtempSync(path.resolve(".user-data/session-"));
for (const name of ["side-view.ume", "top-down.ume"])
  fs.copyFileSync("examples/" + name, path.join(temp, name));
const answers = [1, 2],
  asked = [];
dialog.showOpenDialogSync = () => [temp];
dialog.showMessageBoxSync = (_win, options) => {
  asked.push(options.message);
  return answers.shift() ?? 2;
};
const delay = (ms) => new Promise((r) => setTimeout(r, ms));
app.on("browser-window-created", (_, win) => {
  win.hide();
  const wc = win.webContents;
  wc.on("did-finish-load", async () => {
    try {
      const js = (code) => wc.executeJavaScript(code);
      async function until(code) {
        for (let i = 0; i < 80; i++) {
          if (await js(code)) return;
          await delay(100);
        }
        throw Error(code);
      }
      const click = async (selector) => {
        await until(
          "!!document.querySelector(" + JSON.stringify(selector) + ")",
        );
        await js(
          "document.querySelector(" + JSON.stringify(selector) + ").click()",
        );
        await delay(160);
      };
      await until("!!document.querySelector('canvas')");
      await click(".menu button");
      await click(".drop button:nth-of-type(3)");
      for (const [index, name] of [
        [1, "Ember Vault"],
        [2, "Orchard Keep"],
      ]) {
        await click(".files button:nth-child(" + index + ")");
        await until(
          "document.querySelector('header span').textContent==='" + name + "'",
        );
        await click(".center nav button:nth-of-type(3)");
        await until("!!document.querySelector('header b[title]')");
      }
      win.close();
      await delay(850);
      assert.equal(asked.length, 2);
      assert.ok(!win.isDestroyed());
      await click(".files button:first-child");
      await until(
        "document.querySelector('header span').textContent==='Ember Vault'",
      );
      assert.equal(
        await js(
          "document.querySelectorAll('.files button b[title=Изменён]').length",
        ),
        2,
      );
      await delay(300);
      fs.writeFileSync(
        ".user-data/session.png",
        (await wc.capturePage()).resize({ width: 1000 }).toPNG(),
      );
      console.log(
        "PASS directory switching and multi-project close cancellation",
        asked,
      );
      const file = path.join(temp, "side-view.ume");
      const external = JSON.parse(fs.readFileSync(file, "utf8"));
      external.project.name = "External";
      answers.push(1, 0);
      fs.writeFileSync(file, JSON.stringify(external));
      for (let n = 0; n < 80 && asked.length < 3; n++) await delay(100);
      assert.equal(asked.length, 3);
      await delay(350);
      assert.equal(
        await js("document.querySelector('header span').textContent"),
        "Ember Vault",
      );
      external.project.name = "External v2";
      fs.writeFileSync(file, JSON.stringify(external));
      await until(
        "document.querySelector('header span').textContent==='External v2'",
      );
      assert.equal(asked.length, 4);
      fs.copyFileSync(file, path.join(temp, "added.ume"));
      await until(
        "document.querySelector('.files').innerText.includes('added.ume')",
      );
      fs.renameSync(
        path.join(temp, "added.ume"),
        path.join(temp, "renamed.ume"),
      );
      await until(
        "document.querySelector('.files').innerText.includes('renamed.ume')&&!document.querySelector('.files').innerText.includes('added.ume')",
      );
      console.log("PASS external edits keep and reload, add and rename");
      app.exit(0);
    } catch (e) {
      console.error(e);
      app.exit(1);
    }
  });
});
require(
  process.argv.includes("--packed")
    ? "../release/windows/win-unpacked/resources/app.asar/dist-electron/main.cjs"
    : "../dist-electron/main.cjs",
);
app.setPath("userData", temp);
setTimeout(() => app.exit(2), 45000);
