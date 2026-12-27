/**
 * @name Rustcord
 * @author Rustcord
 * @description Темы, локальный журнал удалений и настройки производительности для Discord Desktop.
 * @version 1.1.0
 */

const PLUGIN = "Rustcord";
const APPEARANCE = "rustcord-appearance";
const PANEL = "rustcord-panel";
const CACHE_LIMIT = 2500;
const LOG_LIMIT = 150;
const DEFAULTS = {
    enabled: false, mode: "gradient", first: "#17222d", second: "#315450", accent: "#b0e9ce",
    angle: 125, opacity: 66, image: "", motion: false, effects: false, logger: false, persistLog: false,
    showDeletes: true, showEdits: true, third: "#20294b", gradientStops: 2, midpoint: 50,
    panel: "#141a25", text: "#ebedf2", muted: "#a9b0ba", textOverride: false,
    imageFit: "cover", imageX: 50, imageY: 50, dim: 12, radius: 8, typeSize: 16
};
const PRESETS = [
    ["Северное сияние", "#17222d", "#315450", "#b0e9ce"],
    ["Сумерки", "#141a3b", "#674266", "#ebc7ee"],
    ["Угли", "#2c1f23", "#744e3d", "#ffd2a7"],
    ["Blurple", "#1e2146", "#424aaa", "#bfc4ff"],
    ["Графит", "#161719", "#383b42", "#cad3e2"]
];
const PANEL_CSS = `
.rustcord {
    --rc-surface:var(--background-base-lower,var(--background-secondary,#232428));
    --rc-sink:var(--background-base-lowest,var(--background-tertiary,#1e1f22));
    --rc-border:var(--border-subtle,#42444b);
    --rc-brand:var(--brand-500,#5865f2);
    --rc-selected:var(--background-modifier-selected,#404249);
    color:var(--text-default,var(--text-normal,#dbdee1));
    font-family:var(--font-primary,"gg sans",sans-serif);
    font-size:14px;min-width:0
}
.rustcord * {box-sizing:border-box}
.rustcord h2,.rustcord h3,.rustcord p {margin:0}
.rustcord h2 {font-size:22px;line-height:1.2;font-weight:700}
.rustcord h3 {font-size:16px;line-height:1.25;font-weight:650}
.rustcord p,.rustcord small {color:var(--text-muted,#b5bac1);line-height:1.4}
.rustcord__header {display:grid;gap:6px;margin-bottom:16px}
.rustcord__tabs,.rustcord__options,.rustcord__buttons {display:flex;gap:4px;flex-wrap:wrap}
.rustcord__tabs {border-bottom:1px solid var(--rc-border);margin-bottom:16px;gap:16px}
.rustcord button {padding:7px 12px;border:0;border-radius:4px;color:inherit;background:var(--rc-sink);font:inherit;font-weight:600;cursor:pointer}
.rustcord button:hover {background:var(--rc-selected)}
.rustcord button[aria-pressed=true] {background:var(--rc-selected);color:var(--header-primary,#fff)}
.rustcord .rustcord__tabs button {padding:8px 0 11px;background:transparent;color:var(--text-muted,#b5bac1);border-radius:0;border-bottom:2px solid transparent}
.rustcord .rustcord__tabs button:hover,.rustcord .rustcord__tabs button[aria-pressed=true] {color:var(--header-primary,#fff)}
.rustcord .rustcord__tabs button[aria-pressed=true] {border-bottom-color:var(--rc-brand)}
.rustcord .rustcord__primary {background:var(--rc-brand);color:#fff}
.rustcord :focus-visible,.rustcord-inline :focus-visible {outline:2px solid var(--focus-primary,#00a8fc);outline-offset:3px}
.rustcord__preview {height:186px;background-size:cover;background-position:center;border:1px solid var(--rc-border);border-radius:8px;display:grid;place-items:center;margin-bottom:12px;overflow:hidden;padding:15px}
.rustcord__preview > div {width:min(380px,100%);background:#292b32df;border:1px solid #ffffff25;border-radius:8px;padding:13px;color:#f2f3f5}
.rustcord__preview p {color:inherit;margin-top:8px;font-size:13px}
.rustcord__controls {display:grid;gap:10px;margin-top:12px}
.rustcord__group {display:grid;gap:0;border:1px solid var(--rc-border);border-radius:7px;background:var(--rc-surface);overflow:hidden}
.rustcord__group h3 {padding:12px 13px 6px}
.rustcord label {display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;padding:9px 13px}
.rustcord label + label {border-top:1px solid var(--rc-border)}
.rustcord label > span {min-width:100px}
.rustcord input {accent-color:var(--rc-brand)}
.rustcord input[type=range] {width:min(145px,40vw)}
.rustcord input[type=color] {width:32px;height:24px;padding:0;border:0;background:none;cursor:pointer}
.rustcord input[type=text],.rustcord textarea,.rustcord select {padding:8px;border:1px solid var(--rc-border);border-radius:4px;background:var(--rc-sink);color:inherit;font:inherit}
.rustcord input[type=text],.rustcord textarea {width:100%}
.rustcord textarea {min-height:145px;resize:vertical;font:13px/1.5 monospace}
.rustcord__box {padding:13px;border:1px solid var(--rc-border);border-radius:7px;background:var(--rc-surface);display:grid;gap:9px;margin:9px 0}
.rustcord__box label {padding-inline:0}
.rustcord__status {min-height:18px;font-size:13px;margin-top:10px}
.rustcord-inline--deleted {box-sizing:border-box;list-style:none;padding:7px 12px;margin:5px 16px 5px 56px;
    color:var(--text-default,#dbdee1);background:color-mix(in srgb,var(--status-danger,#f23f43) 11%,transparent);
    border-inline-start:2px solid var(--status-danger,#f23f43);border-radius:4px}
.rustcord-inline--edit {margin-top:4px;font-size:12px;color:var(--text-muted,#b5bac1)}
.rustcord-inline__badge {font-size:11px;padding:1px 5px;border-radius:4px;background:var(--background-modifier-selected,#404249);
    color:var(--text-default,#dbdee1);display:inline-block;font-weight:600}
.rustcord-inline--edit summary {cursor:pointer;list-style:none}
.rustcord-inline--edit summary::before {content:"▸";margin-inline-end:4px}
.rustcord-inline--edit[open] summary::before {content:"▾"}
.rustcord-inline__label {display:flex;align-items:baseline;gap:7px;margin-bottom:3px}
.rustcord-inline time {font-size:11px;color:var(--text-muted,#b5bac1)}
.rustcord-inline__text {white-space:pre-wrap;overflow-wrap:anywhere;user-select:text}
.rustcord-inline__version {padding:4px 8px;margin-top:4px;border-inline-start:2px solid var(--border-subtle,#42444b)}
`;
const color = (value, fallback) => typeof value === "string" && /^#[a-f0-9]{6}$/i.test(value) ? value : fallback;
const clamp = (value, max, fallback) => Number.isFinite(Number(value)) ? Math.max(0, Math.min(max, Number(value))) : fallback;
const safeImage = value => typeof value === "string" && value.length < 1900000 && /^data:image\/webp;base64,[a-z0-9+/=]+$/i.test(value);

function normalize(raw = {}) {
    return {
        ...Object.fromEntries(["enabled", "motion", "effects", "logger", "persistLog"].map(key => [key, raw[key] === true])),
        showDeletes: raw.showDeletes !== false, showEdits: raw.showEdits !== false,
        textOverride: raw.textOverride === true,
        mode: ["solid", "gradient", "image"].includes(raw.mode) ? raw.mode : DEFAULTS.mode,
        first: color(raw.first, DEFAULTS.first),
        second: color(raw.second, DEFAULTS.second),
        accent: color(raw.accent, DEFAULTS.accent),
        angle: clamp(raw.angle, 360, DEFAULTS.angle),
        opacity: clamp(raw.opacity, 100, DEFAULTS.opacity),
        third: color(raw.third, DEFAULTS.third),
        gradientStops: Number(raw.gradientStops) === 3 ? 3 : 2,
        midpoint: clamp(raw.midpoint, 100, DEFAULTS.midpoint),
        panel: color(raw.panel, DEFAULTS.panel),
        text: color(raw.text, DEFAULTS.text),
        muted: color(raw.muted, DEFAULTS.muted),
        imageFit: ["cover", "contain", "auto"].includes(raw.imageFit) ? raw.imageFit : DEFAULTS.imageFit,
        imageX: clamp(raw.imageX, 100, DEFAULTS.imageX),
        imageY: clamp(raw.imageY, 100, DEFAULTS.imageY),
        dim: clamp(raw.dim, 85, DEFAULTS.dim),

        radius: clamp(raw.radius, 24, DEFAULTS.radius),
        typeSize: Math.max(12, clamp(raw.typeSize, 21, DEFAULTS.typeSize)),
        image: safeImage(raw.image) ? raw.image : ""
    };
}

function background(theme) {
    if (theme.mode === "solid") return "none";
    const dim = Math.round(theme.dim * 2.55).toString(16).padStart(2, "0");
    const layer = theme.dim ? `linear-gradient(#000000${dim},#000000${dim}),` : "";
    if (theme.mode === "image") return theme.image ? `${layer}url("${theme.image}")` : "none";
    const stops = theme.gradientStops === 3 ? `${theme.first},${theme.second} ${theme.midpoint}%,${theme.third}` :
        `${theme.first},${theme.midpoint}%,${theme.second}`;
    return `${layer}linear-gradient(${theme.angle}deg,${stops})`;
}

function appearance(theme) {
    const css = [];
    if (theme.enabled) {
        const alpha = Math.round(theme.opacity * 2.55).toString(16).padStart(2, "0");
        const surface = theme.panel + alpha;
        const backdrop = background(theme);
        const size = theme.mode === "image" ? theme.imageFit : "cover";
        const position = theme.mode === "image" ? `${theme.imageX}% ${theme.imageY}%` : "center";
        const text = theme.textOverride ? `--text-default:${theme.text};--text-normal:${theme.text};--text-muted:${theme.muted};` : "";
        css.push(`
            #app-mount {
                background-color:${theme.first} !important;
                background-image:${backdrop} !important;
                background-position:${position} !important;
                background-size:${size} !important;
                background-repeat:no-repeat !important;
                background-attachment:fixed !important;
            }
            #app-mount, #app-mount :is(.theme-dark,.theme-light) {
                --background-base-lowest:${surface};
                --background-base-lower:${surface};
                --background-base-low:${surface};
                --background-primary:${surface};
                --background-secondary:${surface};
                --background-tertiary:${surface};
                --background-base-lowest-tint:${surface};
                --text-link:${theme.accent};
                ${text}
            }
            #app-mount :is([class^="app_"],[class^="appMount_"],[class^="bg_"],[class^="base_"],
                [class^="content_"],[class^="chat_"],[class^="appAsidePanelWrapper_"]) {
                background:transparent !important;
            }
            #app-mount [id^="message-content-"] { font-size:${theme.typeSize}px; }
            #app-mount [class^="channelTextArea_"] { border-radius:${theme.radius}px !important; }
            #app-mount :is([class^="chatContent_"],[class^="sidebar_"],[class^="guilds_"]) {
                background-color:${surface} !important;
            }
        `);
    }
    if (theme.motion) css.push(`
        #app-mount :is([class*="animated_"],[class^="tooltip_"],[class^="popout_"],[role="dialog"]) {
            animation-duration:0.01ms !important;
            transition-duration:0.01ms !important;
        }
    `);
    if (theme.effects) css.push(`
        #app-mount :is([class^="backdrop_"],[class^="backdropWithLayer_"],[class^="layer_"]) {
            backdrop-filter:none !important;
        }
    `);
    return css.join("\n");
}

function element(tag, text = "", className = "") {
    const node = document.createElement(tag);
    if (text) node.textContent = text;
    if (className) node.className = className;
    return node;
}

async function encodeImage(file) {
    if (!file || file.size > 20000000 || !/^image\/(png|jpeg|webp|gif)$/.test(file.type)) {
        throw new Error("Выбери PNG, JPEG, WebP или GIF до 20 МБ.");
    }
    const bitmap = await createImageBitmap(file);
    try {
        const scale = Math.min(1, 1500 / Math.max(bitmap.width, bitmap.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(bitmap.width * scale));
        canvas.height = Math.max(1, Math.round(bitmap.height * scale));
        canvas.getContext("2d").drawImage(bitmap, 0, 0, canvas.width, canvas.height);
        const value = canvas.toDataURL("image/webp", 0.79);
        if (!safeImage(value)) throw new Error("Выбери изображение меньшего размера.");
        return value;
    } finally { bitmap.close(); }
}

module.exports = class Rustcord {
    start() {
        this.settings = normalize(host.Data.load(PLUGIN, "settings") || {});
        this.cache = new Map();
        this.edits = new Map();
        this.timeline = new host.Timeline(this);
        this.editRevision = 0;
        const saved = this.settings.persistLog ? host.Data.load(PLUGIN, "deletions") : [];
        this.log = Array.isArray(saved) ? saved.slice(0, LOG_LIMIT) : [];

        this.page = "theme";
        this.active = true;
        host.DOM.addStyle(PANEL, PANEL_CSS);
        this.apply();
        this.bindLogger();

    }

    stop() {
        this.active = false;
        if (this.logSaveTimer) this.saveLog();
        this.logDiscovery?.abort();

        this.unbindLogger();

        host.DOM.removeStyle(APPEARANCE);
        host.DOM.removeStyle(PANEL);
    }

    apply() {
        host.DOM.removeStyle(APPEARANCE);
        const css = appearance(this.settings);
        if (css) host.DOM.addStyle(APPEARANCE, css);
    }

    update(patch) {
        if (!this.active) return;
        const previous = this.settings;
        const next = normalize({ ...previous, ...patch });
        host.Data.save(PLUGIN, "settings", next);
        this.settings = next;
        if (previous.logger !== next.logger) this.bindLogger();
        this.timeline.schedule();
        if (previous.persistLog !== next.persistLog) {
            if (next.persistLog) this.saveLog();
            else {
                clearTimeout(this.logSaveTimer);
                this.logSaveTimer = undefined;
                host.Data.delete(PLUGIN, "deletions");
            }
        }
        if (Object.keys(patch).some(key => !["logger", "persistLog", "showDeletes", "showEdits"].includes(key))) this.apply();

    }

    bindLogger() {
        this.logDiscovery?.abort();
        this.unbindLogger();
        if (!this.settings.logger) return;
        const controller = new AbortController();
        this.logDiscovery = controller;
        this.timeline.start();
        const isStore = item => typeof item?.getMessage === "function" && typeof item?.getMessages === "function";
        Promise.resolve(host.Webpack.waitForModule(isStore, { searchExports: true, signal: controller.signal })).then(store => {
            if (store && !controller.signal.aborted) this.messageStore = store;
        }).catch(() => {});
        const isDispatcher = item => ["subscribe", "unsubscribe", "dispatch"].every(key => typeof item?.[key] === "function");
        Promise.resolve(host.Webpack.waitForModule(isDispatcher, { searchExports: true, signal: controller.signal })).then(dispatcher => {
            if (!dispatcher || !this.active || controller.signal.aborted) return;
            this.dispatcher = dispatcher;
            this.subscriptions = {
                MESSAGE_CREATE: event => this.capture(event.message, event),
                MESSAGE_UPDATE: event => this.capture(event.message, event, true),
                MESSAGE_DELETE: event => this.record([event.id], event),
                MESSAGE_DELETE_BULK: event => this.record(event.ids || [], event),
                CHANNEL_SELECT: () => this.timeline.schedule()
            };
            for (const [type, callback] of Object.entries(this.subscriptions)) dispatcher.subscribe(type, callback);
    
        }).catch(() => {});
    }

    unbindLogger() {
        if (this.dispatcher) {
            for (const [type, callback] of Object.entries(this.subscriptions)) {
                this.dispatcher.unsubscribe(type, callback);
            }
        }
        this.dispatcher = undefined;
        this.messageStore = undefined;
        this.timeline?.stop();
        this.cache?.clear();
    }

    capture(message, event, edit = false) {
        if (!message?.id || typeof message.content !== "string") return;
        const channelId = message.channel_id || event.channelId || event.channel_id;
        if (!channelId) return;
        if (edit) this.timeline.beforeEdit(message.id, channelId);
        const previous = this.cache.get(message.id);
        const content = message.content.slice(0, 4000);
        if (edit && previous?.channelId === channelId && previous.content !== content) {
            const older = this.edits.get(message.id);
            this.edits.delete(message.id);
            this.edits.set(message.id, {
                channelId, revision: ++this.editRevision,
                versions: [{ content: previous.content, changedAt: Date.now() }, ...(older?.versions || [])].slice(0, 5)
            });
            if (this.edits.size > LOG_LIMIT) this.edits.delete(this.edits.keys().next().value);
            this.timeline.schedule();
        }
        this.remember({
            id: message.id, channelId, content,
            author: message.author?.global_name || message.author?.globalName || message.author?.username || previous?.author || ""
        });
    }

    remember(message) {
        this.cache.delete(message.id);
        this.cache.set(message.id, message);
        if (this.cache.size > CACHE_LIMIT) this.cache.delete(this.cache.keys().next().value);
    }

    record(ids, event) {
        const channelId = event.channelId || event.channel_id;
        this.timeline.beforeDelete(ids, channelId);
        const entries = [];
        for (const id of ids) {
            const message = this.cache.get(id);
            if (!message || (channelId && message.channelId !== channelId)) continue;
            this.cache.delete(id);
            entries.push({ ...message, id, deletedAt: Date.now() });
        }
        if (!entries.length) return;
        this.log = [...entries, ...this.log].slice(0, LOG_LIMIT);
        this.timeline.schedule();
        if (this.settings.persistLog && !this.logSaveTimer) {
            this.logSaveTimer = setTimeout(() => this.saveLog(), 500);
        }

    }

    saveLog() {
        clearTimeout(this.logSaveTimer);
        this.logSaveTimer = undefined;
        if (this.settings.persistLog) host.Data.save(PLUGIN, "deletions", this.log);
    }

    getSettingsPanel() {
        const root = element("div", "", "rustcord");
        const header = element("header", "", "rustcord__header");
        header.append(element("h2", "Rustcord"), element("p", "Оформление и дополнения для Discord Desktop"));
        const tabs = element("div", "", "rustcord__tabs");
        const content = element("div");
        const status = element("p", "", "rustcord__status");
        status.setAttribute("role", "status");
        root.append(header, tabs, content, status);

        const showStatus = text => { status.textContent = text; };
        const safe = action => async () => {
            try { await action(); }
            catch (error) { showStatus(error.message || "Не удалось выполнить действие."); }
        };
        const button = (text, action, parent, primary = false) => {
            const node = element("button", text, primary ? "rustcord__primary" : "");
            node.type = "button";
            node.onclick = safe(action);
            parent.append(node);
            return node;
        };
        const control = (label, input, parent) => {
            const row = element("label");
            row.append(element("span", label), input);
            parent.append(row);
            return input;
        };
        const toggle = (label, key, parent) => {
            const input = element("input");
            input.type = "checkbox";
            input.checked = this.settings[key];
            input.onchange = safe(() => this.update({ [key]: input.checked }));
            return control(label, input, parent);
        };
        const pages = [["theme", "Темы"], ["addons", "Дополнения"], ["log", "Сообщения"], ["speed", "Производительность"]];
        const links = new Map();
        for (const [page, label] of pages) links.set(page, button(label, () => {
            this.page = page;
            showStatus("");
            render();
        }, tabs));

        const render = () => {
            content.replaceChildren();

            for (const [page, link] of links) link.setAttribute("aria-pressed", String(this.page === page));
            if (this.page === "theme") {
                const preview = element("div", "", "rustcord__preview");
                const mock = element("div");
                const title = element("h3", "# мастерская");
                mock.append(title, element("p", "Анна · Уже вижу новую тему."));
                preview.append(mock);
                const paint = theme => {
                    preview.style.backgroundColor = theme.first;
                    preview.style.backgroundImage = background(theme);
                    preview.style.backgroundSize = theme.mode === "image" ? theme.imageFit : "cover";
                    preview.style.backgroundPosition = theme.mode === "image" ? `${theme.imageX}% ${theme.imageY}%` : "center";
                    preview.style.backgroundRepeat = "no-repeat";
                    title.style.color = theme.accent;
                    mock.style.color = theme.textOverride ? theme.text : "#f2f3f5";
                    mock.style.borderRadius = `${theme.radius}px`;
                    mock.style.backgroundColor = theme.panel + Math.round(Math.max(35, theme.opacity) * 2.55).toString(16).padStart(2, "0");
                    mock.querySelector("p").style.fontSize = `${theme.typeSize}px`;
                };
                paint(this.settings);
                content.append(preview);
                const options = element("div", "", "rustcord__options");
                for (const [mode, label] of [["gradient", "Градиент"], ["solid", "Цвет"], ["image", "Картинка"]]) {
                    const item = button(label, () => { this.update({ mode }); render(); }, options);
                    item.setAttribute("aria-pressed", String(mode === this.settings.mode));
                }
                content.append(options);
                const controls = element("div", "", "rustcord__controls");
                const group = name => {
                    const panel = element("div", "", "rustcord__group");
                    panel.append(element("h3", name));
                    controls.append(panel);
                    return panel;
                };
                const wallpaper = group("Фон");
                toggle("Применить тему к Discord", "enabled", wallpaper);
                const field = (parent, label, key, type, min, max, suffix = "") => {
                    const input = element("input");
                    input.type = type;
                    if (type === "range") {
                        input.min = String(min);
                        input.max = String(max);
                    }
                    input.value = this.settings[key];
                    const value = () => type === "range" ? input.valueAsNumber : input.value;
                    control(label, input, parent);
                    const caption = input.previousElementSibling;
                    function preview() {
                        if (type === "range") caption.textContent = label + " · " + value() + suffix;
                    }
                    input.oninput = () => {
                        preview();
                        paint({ ...this.settings, [key]: value() });
                    };
                    input.onchange = safe(() => this.update({ [key]: value() }));
                    preview();
                };
                const select = (parent, label, key, items, rerender = false) => {
                    const input = element("select");
                    for (const [value, text] of items) {
                        const option = element("option", text);
                        option.value = value;
                        input.append(option);
                    }
                    input.value = this.settings[key];
                    input.onchange = safe(() => {
                        this.update({ [key]: input.value });
                        if (rerender) render();
                        else paint(this.settings);
                    });
                    control(label, input, parent);
                };
                if (this.settings.mode !== "image") field(wallpaper, "Основной цвет", "first", "color");
                if (this.settings.mode === "gradient") {
                    select(wallpaper, "Количество цветов", "gradientStops", [["2", "Два"], ["3", "Три"]], true);
                    field(wallpaper, "Второй цвет", "second", "color");
                    if (this.settings.gradientStops === 3) field(wallpaper, "Третий цвет", "third", "color");
                    field(wallpaper, "Направление", "angle", "range", 0, 360, "°");
                    field(wallpaper, "Точка перехода", "midpoint", "range", 1, 99, "%");
                    field(wallpaper, "Затемнение", "dim", "range", 0, 85, "%");
                }
                if (this.settings.mode === "image") {
                    const input = element("input");
                    input.type = "file";
                    input.accept = "image/png,image/jpeg,image/webp,image/gif";
                    input.onchange = safe(async () => {
                        if (!input.files[0]) return;
                        const image = await encodeImage(input.files[0]);
                        this.update({ image });
                        paint(this.settings);
                        showStatus("Картинка сохранена.");
                    });
                    control("Локальная картинка", input, wallpaper);
                    select(wallpaper, "Размер картинки", "imageFit", [["cover", "Заполнить"], ["contain", "Уместить"], ["auto", "Исходный"]]);
                    field(wallpaper, "По горизонтали", "imageX", "range", 0, 100, "%");
                    field(wallpaper, "По вертикали", "imageY", "range", 0, 100, "%");
                    field(wallpaper, "Затемнение", "dim", "range", 0, 85, "%");
                }
                const surface = group("Панели и чат");
                field(surface, "Цвет панелей", "panel", "color");
                field(surface, "Плотность панелей", "opacity", "range", 0, 100, "%");
                field(surface, "Скругление поля ввода", "radius", "range", 0, 24, " px");
                const typography = group("Текст");
                field(typography, "Размер сообщений", "typeSize", "range", 12, 21, " px");
                field(typography, "Цвет ссылок", "accent", "color");
                const textToggle = toggle("Собственные цвета текста", "textOverride", typography);
                textToggle.onchange = safe(() => { this.update({ textOverride: textToggle.checked }); render(); });
                if (this.settings.textOverride) {
                    field(typography, "Основной текст", "text", "color");
                    field(typography, "Второстепенный текст", "muted", "color");
                }
                const presets = element("div", "", "rustcord__buttons");
                for (const [name, first, second, accent] of PRESETS) {
                    button(name, () => { this.update({ mode: "gradient", first, second, accent, gradientStops: 2, midpoint: 50 }); render(); }, presets);
                }
                button("Сбросить тему", () => {
                    const { logger, persistLog, showDeletes, showEdits, motion, effects, ...theme } = DEFAULTS;
                    this.update(theme);
                    render();
                }, presets);
                controls.append(presets);
                content.append(controls);
            } else if (this.page === "addons") {
                const box = element("div", "", "rustcord__box");
                box.append(element("h3", "Свой плагин"), element("p", "Сохрани файл в папку дополнений Rustcord и перезапусти Discord. Устанавливай только код, которому доверяешь."));
                const name = element("input");
                name.type = "text";
                name.maxLength = 48;
                name.value = this.pluginName || "RustcordExample";
                name.oninput = () => { this.pluginName = name.value; };
                control("Имя файла", name, box);
                const editor = element("textarea");
                editor.spellcheck = false;
                editor.maxLength = 100000;
                editor.value = this.pluginDraft ?? [
                    "module.exports = class Example {",
                    '    start() { Rustcord.notify("Привет из Rustcord"); }',
                    "    stop() {}",
                    "};"
                ].join("\n");
                editor.oninput = () => { this.pluginDraft = editor.value; };
                control("JavaScript", editor, box);
                const actions = element("div", "", "rustcord__buttons");
                button("Сохранить .plugin.js", () => {
                    const id = name.value.trim();
                    if (!/^[a-z0-9][a-z0-9_-]{0,47}$/i.test(id) || /^rustcord$/i.test(id)) {
                        throw new Error("Используй латиницу, цифры, дефис или подчёркивание.");
                    }
                    if (!editor.value.trim()) throw new Error("Добавь код плагина.");
                    const js = [
                        "/**", ` * @name ${id}`, " * @author Local", " * @description Локальное дополнение Rustcord",
                        " * @version 1.1.0", " */", "", editor.value
                    ].join("\n");
                    const link = element("a");
                    const url = URL.createObjectURL(new Blob([js], { type: "text/javascript" }));
                    link.href = url;
                    link.download = id + ".plugin.js";
                    document.body.append(link);
                    link.click();
                    link.remove();
                    setTimeout(() => URL.revokeObjectURL(url), 1000);
                    showStatus("Файл подготовлен. Перенеси его в папку плагинов.");
                }, actions, true);
                button("Скопировать путь к папке", async () => {
                    await navigator.clipboard.writeText(host.Plugins.folder);
                    showStatus("Путь скопирован. Вставь его в адресную строку Проводника.");
                }, actions);
                box.append(actions);
                content.append(box);
            } else if (this.page === "log") {
                const box = element("div", "", "rustcord__box");
                box.append(element("h3", "Метки в переписке"), element("p",
                    "Удаления остаются на месте в канале. У отредактированного сообщения нажми «Изменено», чтобы открыть предыдущий текст."));
                toggle("Отслеживать удаления и правки", "logger", box);
                toggle("Оставлять удалённые сообщения в чате", "showDeletes", box);
                toggle("Показывать предыдущие версии", "showEdits", box);
                toggle("Сохранять сведения об удалениях после перезапуска", "persistLog", box);
                button("Очистить сохранённые изменения", () => {
                    this.log = [];
                    this.edits.clear();
                    this.cache.clear();
                    this.saveLog();
                    this.timeline.schedule();
                    showStatus("Сохранённые изменения очищены.");
                }, box);
                box.append(element("p", "Rustcord показывает текст только тех сообщений, которые успел увидеть. История правок хранится до закрытия клиента."));
                content.append(box);
            } else {
                const box = element("div", "", "rustcord__box");
                box.append(element("h3", "Эффекты интерфейса"), element("p", "Эти переключатели отключают часть визуальных эффектов Discord."));
                toggle("Меньше анимаций", "motion", box);
                toggle("Убрать размытие под окнами", "effects", box);
                content.append(box);
            }
        };
        render();
        return root;
    }
};
