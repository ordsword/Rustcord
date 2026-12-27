const fs = require("node:fs");
const path = require("node:path");
const Module = require("node:module");
const { app } = require("electron");

const archive = path.join(process.resourcesPath, "rustcord-original.asar");
const original = require(path.join(archive, "package.json"));
const base = path.join(app.getPath("appData"), "Rustcord");
const addonsPath = path.join(base, "addons");
const renderer = fs.readFileSync(path.join(__dirname, "runtime.js"), "utf8");
const timeline = fs.readFileSync(path.join(__dirname, "timeline.js"), "utf8");
const panel = fs.readFileSync(path.join(__dirname, "panel.js"), "utf8");
const allowedOrigin = "https://discord.com";
let mounted;

function getOrigin(url) {
    try { return new URL(url).origin; }
    catch { return ""; }
}

function addons() {
    try {
        return fs.readdirSync(addonsPath, { withFileTypes: true })
            .filter(entry => entry.isFile() && /^[a-z\d][a-z\d_-]{0,47}\.plugin\.js$/i.test(entry.name))
            .sort((a, b) => a.name.localeCompare(b.name))
            .slice(0, 20)
            .flatMap(entry => {
                const file = path.join(addonsPath, entry.name);
                if (fs.statSync(file).size > 100000) return [];
                return [{ name: entry.name, source: fs.readFileSync(file, "utf8") }];
            });
    } catch { return []; }
}

app.on("web-contents-created", (_event, contents) => {
    if (contents.getType() !== "window") return;
    contents.on("dom-ready", async () => {
        if (contents.isDestroyed() || getOrigin(contents.getURL()) !== allowedOrigin) return;
        // A Discord popup can also be same-origin. A live main window owns the settings.
        if (mounted && mounted !== contents && !mounted.isDestroyed()) return;
        const script = `(() => {
            const addonPath = ${JSON.stringify(addonsPath)};
            const Timeline = (() => {
                const module = { exports: {} };
                ${timeline}
                return module.exports;
            })();
            const panelFactory = host => {
                const module = { exports: {} };
                ${panel}
                return module.exports;
            };
            ${renderer}
        })()`;
        try {
            if (!await contents.executeJavaScript(script)) return;
            mounted = contents;
            for (const { name, source } of addons()) {
                const addonScript = `window.__rustcordLoadAddon?.(${JSON.stringify(name)}, (Rustcord) => {
                    const module = { exports: {} };
                    ${source}
                    return module.exports;
                })`;
                await contents.executeJavaScript(addonScript).catch(error => {
                    console.error("[Rustcord] Add-on " + name + ":", error.message);
                });
            }
        } catch (error) {
            console.error("[Rustcord] Renderer did not initialize:", error.message);
        }
    });
});

app.setName(original.productName || original.name);
if (original.version) app.setVersion(original.version);
app.setAppPath(archive);
const entry = path.resolve(archive, original.main);
Module._load(entry, null, true);


