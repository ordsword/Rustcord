const ROW = /^chat-messages-(\d{17,20})-(\d{17,20})$/;
const SELECTOR = '[id^="chat-messages-"]';
const OWN = ".rustcord-inline";

function createElement(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text) node.textContent = text;
    return node;
}

class Timeline {
    constructor(owner) {
        this.owner = owner;
        this.hints = new Map();
    }

    start() {
        this.stop();
        const app = document.querySelector("#app-mount") || document.body;
        this.observer = new MutationObserver(records => {
            if (records.some(record => {
                if (record.target.closest?.(OWN)) return false;
                return [...record.addedNodes, ...record.removedNodes].some(node =>
                    node.nodeType === 1 && !node.matches(OWN) &&
                    (node.matches(SELECTOR) || node.querySelector(SELECTOR)));
            })) this.schedule();
        });
        this.observer.observe(app, { childList: true, subtree: true });
        this.schedule();
    }

    stop() {
        this.observer?.disconnect();
        this.observer = undefined;
        clearTimeout(this.timer);
        this.timer = undefined;
        this.lastList = undefined;
        this.hints.clear();
        document.querySelectorAll(OWN).forEach(node => node.remove());
    }

    schedule() {
        if (this.timer !== undefined || !this.observer) return;
        this.timer = setTimeout(() => {
            this.timer = undefined;
            this.render();
        }, 60);
    }

    channel() {
        return /^\/channels\/[^/]+\/(\d{17,20})(?:\/|$)/.exec(location.pathname)?.[1];
    }

    visibleRows() {
        const channel = this.channel();
        if (!channel) return [];
        return Array.from(document.querySelectorAll(SELECTOR)).flatMap(node => {
            const match = ROW.exec(node.id);
            return match?.[1] === channel ? [{ node, id: match[2], channel }] : [];
        });
    }

    snapshot(row) {
        const id = row.id;
        const body = document.getElementById("message-content-" + id);
        if (!body || !row.node.contains(body)) return;
        const text = body.innerText;
        if (!text?.trim()) return;
        const original = this.owner.messageStore?.getMessage(row.channel, id);
        return {
            id, channelId: row.channel, content: typeof original?.content === "string" ? original.content : text.slice(0, 4000),
            author: original?.author?.globalName || original?.author?.username ||
                document.getElementById("message-username-" + id)?.textContent?.trim() || ""
        };
    }

    beforeDelete(ids, channel) {
        if (channel !== this.channel()) return;
        const pending = new Set(ids);
        for (const row of this.visibleRows()) {
            if (!pending.has(row.id)) continue;
            const snapshot = this.snapshot(row);
            if (snapshot && !this.owner.cache.has(row.id)) this.owner.remember(snapshot);
            this.hints.set(row.id, { parent: row.node.parentElement });
            if (this.hints.size > 150) this.hints.delete(this.hints.keys().next().value);
        }
    }

    beforeEdit(id, channel) {
        if (!id || channel !== this.channel() || this.owner.cache.has(id)) return;
        const node = document.getElementById("chat-messages-" + channel + "-" + id);
        if (!node) return;
        const snapshot = this.snapshot({ node, id, channel });
        const text = document.getElementById("message-content-" + id);
        if (snapshot && text?.innerText) this.owner.remember({ ...snapshot, content: text.innerText.slice(0, 4000) });
    }

    render() {
        const channel = this.channel();
        const rows = this.visibleRows();
        const nodes = new Map(rows.map(row => [row.id, row.node]));
        for (const row of rows) {
            if (!this.owner.cache.has(row.id)) {
                const snapshot = this.snapshot(row);
                if (snapshot) this.owner.remember(snapshot);
            }
            const edit = this.owner.edits.get(row.id);
            const old = row.node.querySelector(".rustcord-inline--edit");
            if (!edit || !this.owner.settings.showEdits || edit.channelId !== channel) {
                old?.remove();
                continue;
            }
            if (old?.dataset.version === String(edit.revision)) continue;
            const marker = createElement("details", "rustcord-inline rustcord-inline--edit");
            marker.dataset.version = String(edit.revision);
            marker.open = old?.open || false;
            marker.append(createElement("summary", "rustcord-inline__badge", "Изменено · " + edit.versions.length));
            for (const version of edit.versions) {
                const block = createElement("div", "rustcord-inline__version");
                block.append(
                    createElement("time", "", new Date(version.changedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })),
                    createElement("div", "rustcord-inline__text", version.content || "Нет текста")
                );
                marker.append(block);
            }
            const text = document.getElementById("message-content-" + row.id);
            if (text?.parentElement && row.node.contains(text)) {
                if (old) old.replaceWith(marker);
                else text.after(marker);
            }
        }

        const lastRow = rows.at(-1)?.node;
        if (lastRow?.parentElement) this.lastList = { channel, parent: lastRow.parentElement };
        const items = this.owner.settings.showDeletes ? this.owner.log.filter(item => item.channelId === channel) : [];
        const wanted = new Set(items.map(item => item.id));
        const active = new Map();
        for (const node of document.querySelectorAll(".rustcord-inline--deleted")) {
            if (!wanted.has(node.dataset.id) || node.dataset.channel !== channel || nodes.has(node.dataset.id)) node.remove();
            else active.set(node.dataset.id, node);
        }
        // IDs are decimal Discord snowflakes. Length followed by lexical order preserves chronology.
        const compare = (a, b) => a.length - b.length || a.localeCompare(b);
        const first = rows[0], last = rows.at(-1);
        for (const item of items.toSorted((a, b) => compare(a.id, b.id))) {
            if (nodes.has(item.id) || active.has(item.id)) continue;
            const hint = this.hints.get(item.id);
            const hasHint = hint?.parent?.isConnected && hint.parent === this.lastList?.parent;
            const between = first && last && compare(item.id, first.id) >= 0 && compare(item.id, last.id) <= 0;
            if (!hasHint && !between) continue;
            const after = rows.find(row => compare(row.id, item.id) > 0);
            const parent = after?.node.parentElement || (hasHint ? hint.parent : this.lastList?.parent);
            if (!parent?.isConnected || (!rows.length && this.lastList?.channel !== channel)) continue;
            const tombstone = createElement(parent.matches("ol,ul") ? "li" : "div", "rustcord-inline rustcord-inline--deleted");
            tombstone.dataset.id = item.id;
            tombstone.dataset.channel = channel;
            const label = createElement("div", "rustcord-inline__label");
            label.append(createElement("strong", "", item.author || "Сообщение"),
                createElement("span", "rustcord-inline__badge", "Удалено"),
                createElement("time", "", new Date(item.deletedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })));
            tombstone.append(label, createElement("div", "rustcord-inline__text", item.content || "Нет текста"));
            if (after?.node.parentElement === parent) parent.insertBefore(tombstone, after.node);
            else parent.append(tombstone);
        }
    }
}

module.exports = Timeline;
