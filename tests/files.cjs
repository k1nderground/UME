const { app, dialog } = require("electron");
const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");
const temp = fs.mkdtempSync(path.resolve(".user-data/files-"));
const dest = path.join(temp, "test.ume");
const pair = path.join(temp, "test.json");
const exported = path.join(temp, "separate.json");
const source = fs.readFileSync("examples/top-down.ume", "utf8");
const expected = JSON.parse(fs.readFileSync("examples/top-down.json", "utf8"));
let next = dest,
  answer = 1;
dialog.showSaveDialogSync = () => next;
dialog.showOpenDialogSync = () => [temp];
dialog.showMessageBoxSync = () => answer;
app.on("browser-window-created", (_, win) => {
  win.hide();
  const wc = win.webContents;
  wc.on("did-finish-load", async () => {
    try {
      const call = (...args) =>
        wc.executeJavaScript(
          "window.ume.call(..." + JSON.stringify(args) + ")",
        );
      await assert.rejects(call("read", dest));
      assert.equal(await call("save", source, "", "save", [], false), dest);
      assert.deepEqual(
        JSON.parse(await call("read", dest)),
        JSON.parse(source),
      );
      assert.deepEqual(JSON.parse(fs.readFileSync(pair, "utf8")), expected);
      assert.equal(await call("save", source, "", "as", [], false), null);
      const updated = JSON.parse(source);
      updated.project.name = "Updated";
      next = exported;
      await call("save", JSON.stringify(updated), dest, "export", [], false);
      assert.equal(
        JSON.parse(fs.readFileSync(exported, "utf8")).name,
        "Updated",
      );
      assert.deepEqual(JSON.parse(fs.readFileSync(pair, "utf8")), expected);
      await call("save", JSON.stringify(updated), dest, "save", [], false);
      assert.equal(JSON.parse(fs.readFileSync(pair, "utf8")).name, "Updated");
      await assert.rejects(call("save", "{}", dest, "save", [], false));
      assert.equal(JSON.parse(fs.readFileSync(pair, "utf8")).name, "Updated");
      const listing = await call("directory", "open");
      assert.deepEqual(listing.files, [{ path: dest, json: true }]);
      await call("directory", "close");
      next = path.join(temp, "retry.ume");
      const retryPair = path.join(temp, "retry.json");
      fs.mkdirSync(retryPair);
      answer = 0;
      await assert.rejects(
        call("save", source, dest, "as", [], false),
        /retry.json/,
      );
      assert.deepEqual(
        JSON.parse(fs.readFileSync(next, "utf8")),
        JSON.parse(source),
      );
      fs.rmdirSync(retryPair);
      assert.equal(await call("save", source, dest, "as", [], false), next);
      assert.deepEqual(
        JSON.parse(fs.readFileSync(retryPair, "utf8")),
        expected,
      );
      console.log("PASS partial write failure and Save As retry");
      console.log(
        "PASS IPC read, save, overwrite cancel, export, update, invalid data, listing",
      );
      app.exit(0);
    } catch (e) {
      console.error(e);
      app.exit(1);
    }
  });
});
require("../dist-electron/main.cjs");
app.setPath("userData", temp);
setTimeout(() => app.exit(2), 30000);
