if (window.__rustcordController) return false;

const styles = new Map();
const patches = new Map();
let webpack;
let component;
let queued = false;
let dispatcher;
let ready;
const timers = new Set();

function webpackRuntime() {
    if (webpack) return webpack;
    const chunks = window.webpackChunkdiscord_app;
    if (!Array.isArray(chunks) || chunks.push === Array.prototype.push) return;
    chunks.push([["rustcord_" + Date.now()], {}, require => { webpack = require; }]);
    return webpack;
}

function find(filter, searchExports = true) {
    const cache = webpackRuntime()?.c;
    if (!cache) return;
    for (const module of Object.values(cache)) {
        const exported = module?.exports;
        if (!exported) continue;
        try {
            if (filter(exported)) return exported;
            if (searchExports && typeof exported === "object") {
                for (const key of Object.keys(exported)) {
                    const value = exported[key];
                    if (value != null && filter(value)) return value;
                }
            }
        } catch { /* An unrelated module can throw while initializing. */ }
    }
}

function waitForModule(filter, { signal, searchExports = true } = {}) {
    return new Promise(resolve => {
        let retries = 0;
        function attempt() {
            if (signal?.aborted) return resolve();
            const value = find(filter, searchExports);
            if (value || ++retries >= 24) return resolve(value);
            setTimeout(attempt, Math.min(300 + retries * 100, 1600));
        }
        attempt();
    });
}

const dataKey = (name, key) => `rustcord:${name}:${key}`;
const data = new Map();
let database;

function loadDatabase() {
    return new Promise(resolve => {
        let request;
        try { request = window.indexedDB.open("rustcord-settings", 1); }
        catch { resolve(); return; }
        request.onupgradeneeded = () => request.result.createObjectStore("data");
        request.onerror = () => resolve();
        request.onblocked = () => resolve();
        request.onsuccess = () => {
            database = request.result;
            const tx = database.transaction("data", "readonly");
            const cursor = tx.objectStore("data").openCursor();
            cursor.onsuccess = () => {
                const row = cursor.result;
                if (!row) return;
                data.set(row.key, row.value);
                row.continue();
            };
            tx.oncomplete = resolve;
            tx.onerror = resolve;
        };
    });
}

function persist(key, value, remove = false) {
    if (!database) return;
    try {
        const tx = database.transaction("data", "readwrite");
        const store = tx.objectStore("data");
        if (remove) store.delete(key);
        else store.put(value, key);
        tx.onerror = () => notify("Rustcord: настройки не удалось сохранить.");
    } catch { notify("Rustcord: настройки не удалось сохранить."); }
}

const api = {
    Data: {
        load(name, key) { return data.get(dataKey(name, key)); },
        save(name, key, value) {
            const id = dataKey(name, key);
            data.set(id, value);
            persist(id, value);
        },
        delete(name, key) {
            const id = dataKey(name, key);
            data.delete(id);
            persist(id, undefined, true);
        }
    },
    DOM: {
        addStyle(key, css) {
            api.DOM.removeStyle(key);
            const sheet = new CSSStyleSheet();
            sheet.replaceSync(css);
            document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
            styles.set(key, sheet);
        },
        removeStyle(key) {
            const sheet = styles.get(key);
            if (!sheet) return;
            document.adoptedStyleSheets = document.adoptedStyleSheets.filter(item => item !== sheet);
            styles.delete(key);
        }
    },
    Webpack: { waitForModule },
    Timeline,
    Plugins: { folder: addonPath }
};

function notify(message) {
    const toast = document.createElement("div");
    toast.className = "rustcord-toast";
    toast.setAttribute("role", "status");
    toast.textContent = String(message).slice(0, 400);
    document.body.append(toast);
    setTimeout(() => toast.remove(), 3500);
}

function openPanel() {
    if (!component) return;
    const existing = document.querySelector("#rustcord-dialog");
    if (existing) { existing.showModal(); return; }
    const dialog = document.createElement("dialog");
    dialog.id = "rustcord-dialog";
    dialog.setAttribute("aria-label", "Настройки Rustcord");
    const close = document.createElement("button");
    close.className = "rustcord-close";
    close.textContent = "Закрыть";
    close.onclick = () => dialog.close();
    dialog.append(close, component.getSettingsPanel());
    dialog.addEventListener("close", () => dialog.remove(), { once: true });
    document.body.append(dialog);
    dialog.showModal();
}

function layoutFactories(value) {
    if (!value || typeof value !== "object") return;
    const methods = {};
    for (const fn of Object.values(value)) {
        if (typeof fn !== "function") continue;
        const token = /\..{1,3}\.(CUSTOM|CATEGORY|PANEL|SIDEBAR_ITEM|SECTION),/.exec(String(fn))?.[1];
        if (token) methods[token] = fn;
    }
    return ["CUSTOM", "CATEGORY", "PANEL", "SIDEBAR_ITEM", "SECTION"].every(key => methods[key]) ? methods : undefined;
}

async function mountNativeSettings() {
    const controller = new AbortController();
    timers.add(controller);
    try {
        const root = await waitForModule(value => value?.key === "$Root" && typeof value.buildLayout === "function",
            { searchExports: true, signal: controller.signal });
        if (!root || controller.signal.aborted) return;
        const registry = find(value => Boolean(layoutFactories(value)), false);
        const factory = layoutFactories(registry);
        const React = find(value => typeof value?.createElement === "function" && typeof value?.useEffect === "function");
        if (!factory || !React) return;
        function Panel() {
            const container = React.useRef(null);
            React.useEffect(() => {
                if (!container.current) return;
                const view = component.getSettingsPanel();
                container.current.append(view);
                return () => view.remove();
            }, []);
            return React.createElement("div", { ref: container });
        }
        const custom = factory.CUSTOM("rustcord_content", { Component: Panel });
        const group = factory.CATEGORY("rustcord_group", { buildLayout: () => [custom] });
        const title = () => "Rustcord";
        const panel = factory.PANEL("rustcord_panel", { buildLayout: () => [group], useTitle: title });
        const item = factory.SIDEBAR_ITEM("rustcord_item", {
            buildLayout: () => [panel], useTitle: title, usePredicate: () => true,
            useSearchTerms: () => ["Rustcord", "Темы", "Дополнения"], icon: () => null
        });
        const section = factory.SECTION("rustcord_section", { useTitle: title, buildLayout: () => [item] });
        const original = root.buildLayout;
        function wrapped(...args) {
            const result = original.apply(this, args);
            return Array.isArray(result) ? [...result, section] : result;
        }
        root.buildLayout = wrapped;
        if (root.buildLayout === wrapped) patches.set(root, { original, wrapped });
    } catch (error) {
        console.warn("[Rustcord] Native settings layout unavailable:", error.message);
    } finally { timers.delete(controller); }
}

function addSettingsShortcut() {
    if (patches.size || document.querySelector("#rustcord-settings-shortcut") || queued) return;
    queued = true;
    setTimeout(() => {
        queued = false;
        if (patches.size || document.querySelector("#rustcord-settings-shortcut")) return;
        const settings = document.querySelector('[class*="sidebarRegion_"] [class^="sidebar_"], [class^="standardSidebarView_"] nav, [class*="settingsModal_"] nav');
        if (!settings) return;
        const button = document.createElement("button");
        button.id = "rustcord-settings-shortcut";
        button.textContent = "Rustcord";
        button.onclick = openPanel;
        settings.append(button);
    }, 350);
}

const shortcut = event => {
    if (event.ctrlKey && event.altKey && event.code === "KeyR" && !event.repeat) {
        event.preventDefault();
        openPanel();
        return;
    }
    addSettingsShortcut();
};
document.addEventListener("click", addSettingsShortcut, true);
document.addEventListener("keydown", shortcut, true);
api.DOM.addStyle("rustcord-host", `
    #rustcord-dialog {margin:auto;width:min(670px,calc(100vw - 30px));max-height:85vh;overflow:auto;
        border:1px solid var(--border-subtle,#42444b);border-radius:8px;padding:24px;
        background:var(--background-base-low,var(--background-primary,#313338));color:var(--text-default,#dbdee1);
        box-shadow:0 12px 40px #0006}
    #rustcord-dialog::backdrop {background:#080b11b9}
    .rustcord-close,#rustcord-settings-shortcut {cursor:pointer;border:0;border-radius:6px;padding:8px 10px;
        background:var(--background-modifier-selected,#404249);color:var(--header-primary,#f2f3f5);font:inherit}
    .rustcord-close {float:right;margin-left:12px}
    .rustcord-close:hover,#rustcord-settings-shortcut:hover {background:var(--background-modifier-hover,#393b42)}
    #rustcord-settings-shortcut {margin:8px;width:calc(100% - 16px);text-align:left}
    .rustcord-toast {position:fixed;right:20px;bottom:20px;z-index:10000;max-width:330px;
        background:#24342d;color:#eef6f1;border:1px solid #6f9e89;border-radius:9px;padding:11px 15px}
`);

const addons = new Map();
window.__rustcordLoadAddon = (name, factory) => {
    if (addons.has(name)) return;
    const cleanup = [];
    const scope = Object.freeze({
        notify,
        addStyle(css) {
            const key = "rustcord-addon-" + name;
            api.DOM.addStyle(key, String(css));
            cleanup.push(() => api.DOM.removeStyle(key));
        },
        async onMessage(listener) {
            if (typeof listener !== "function") throw new TypeError("onMessage expects a function.");
            const isBus = value => ["dispatch", "subscribe", "unsubscribe"].every(key => typeof value?.[key] === "function");
            dispatcher ||= await waitForModule(isBus);
            if (!dispatcher) return;
            const onMessage = event => {
                const message = event.message;
                if (!message) return;
                try {
                    listener(Object.freeze({ id: message.id, content: message.content, channelId: message.channel_id }));
                } catch (error) { console.error("[Rustcord] " + name, error); }
            };
            dispatcher.subscribe("MESSAGE_CREATE", onMessage);
            cleanup.push(() => dispatcher.unsubscribe("MESSAGE_CREATE", onMessage));
        }
    });
    try {
        const exported = factory(scope);
        const plugin = typeof exported === "function" ? new exported() : exported;
        if (typeof plugin?.start !== "function") throw new Error("Missing start()");
        Promise.resolve(plugin.start()).catch(error => console.error("[Rustcord] " + name, error));
        addons.set(name, { plugin, cleanup });
    } catch (error) {
        for (const dispose of cleanup) dispose();
        console.error("[Rustcord] " + name, error);
    }
};
window.__rustcordController = "starting";
window.addEventListener("pagehide", event => {
    if (event.persisted) return;
    for (const controller of timers) controller.abort();
    for (const { plugin, cleanup } of addons.values()) {
        try { plugin.stop?.(); }
        catch (error) { console.error("[Rustcord] Add-on cleanup:", error); }
        for (const dispose of cleanup) dispose();
    }
    for (const [root, { original, wrapped }] of patches) {
        if (root.buildLayout === wrapped) root.buildLayout = original;
    }
    component?.stop();
}, { once: true });

async function start() {
    if (ready) return false;
    ready = true;
    await loadDatabase();
    const Plugin = panelFactory(api);
    component = new Plugin();
    component.start();
    mountNativeSettings();
    window.__rustcordController = true;
    return true;
}
return start();
