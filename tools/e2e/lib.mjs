// Khung kiểm đầu–cuối DVDCAD: máy chủ tĩnh + Edge (Chromium) headless điều khiển qua CDP.
// Chỉ dùng thư viện có sẵn của Node (>= 22: fetch, WebSocket toàn cục) — không cần cài gói.
import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { existsSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { join, extname, normalize, resolve } from "node:path";
import { spawn } from "node:child_process";

export const sleep = ms => new Promise(r => setTimeout(r, ms));

const MIME = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".mjs": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8",
    ".json": "application/json", ".wasm": "application/wasm", ".png": "image/png", ".svg": "image/svg+xml", ".ico": "image/x-icon", ".webmanifest": "application/manifest+json",
    ".dat": "application/octet-stream", ".dxf": "application/octet-stream", ".dwg": "application/octet-stream", ".lsp": "text/plain; charset=utf-8", ".md": "text/plain; charset=utf-8",
    ".txt": "text/plain; charset=utf-8", ".ttf": "font/ttf", ".woff2": "font/woff2" };

// Máy chủ tĩnh: root → "/", mounts { "/__f/": thư mục } (tệp thử). Không đệm (no-store). spa: đường dẫn không đuôi → index.html.
// headers: tệp kiểu _headers của Cloudflare Pages (khối "/đường/dẫn/*" + dòng "  Tên: giá trị", "  ! Tên" = bỏ tiêu đề của khối trước) — gắn tiêu đề như máy chủ thật.
export function parseHeaders(text) {
    const rules = []; let cur = null;
    for (const raw of String(text || "").split(/\r?\n/)) {
        if (!raw.trim() || /^\s*#/.test(raw)) continue;
        if (!/^\s/.test(raw)) { cur = { pat: raw.trim(), set: [], del: [] }; rules.push(cur); continue; }
        if (!cur) continue; const t = raw.trim();
        if (t.startsWith("!")) { cur.del.push(t.slice(1).trim().toLowerCase()); continue; }
        const i = t.indexOf(":"); if (i > 0) cur.set.push([t.slice(0, i).trim(), t.slice(i + 1).trim()]);
    }
    const match = (pat, path) => pat.endsWith("*") ? path.startsWith(pat.slice(0, -1)) : path === pat;
    return path => { const h = {}; for (const r of rules) if (match(r.pat, path)) { for (const d of r.del) for (const k of Object.keys(h)) if (k.toLowerCase() === d) delete h[k]; for (const [k, v] of r.set) h[k] = v; } return h; };
}
export function serveStatic(root, port, { mounts = {}, spa = false, log = null, headers = null } = {}) {
    root = resolve(root);
    const ms = Object.entries(mounts).map(([p, d]) => [p, resolve(d)]);
    const isFile = async p => { try { return (await stat(p)).isFile(); } catch { return false; } };
    const srv = createServer(async (req, res) => {
        try {
            const url = new URL(req.url, "http://x");
            let path = decodeURIComponent(url.pathname), base = root, rel = path;
            for (const [p, d] of ms) if (path.startsWith(p)) { base = d; rel = path.slice(p.length - 1); break; }
            let file = normalize(join(base, rel));
            if (!file.startsWith(base)) { res.writeHead(403).end(); return; }
            if (path.endsWith("/")) file = join(file, "index.html");
            if (!(await isFile(file))) {
                if (spa && base === root && !extname(path)) file = join(root, "index.html");
                else { res.writeHead(404, { "Content-Type": "text/plain" }).end("404"); if (log) log(`404 ${path}`); return; }
            }
            const body = await readFile(file);
            res.writeHead(200, Object.assign({ "Content-Type": MIME[extname(file).toLowerCase()] || "application/octet-stream", "Cache-Control": "no-store" }, headers ? headers(path) : {}));
            res.end(body);
        } catch (e) { try { res.writeHead(500).end(String(e)); } catch { } }
    });
    return new Promise((ok, bad) => { srv.once("error", bad); srv.listen(port, "127.0.0.1", () => ok(srv)); });
}

const EDGE = [process.env.E2E_BROWSER, "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe", "C:/Program Files/Microsoft/Edge/Application/msedge.exe",
    "/usr/bin/microsoft-edge", "/usr/bin/chromium", "/usr/bin/chromium-browser", "/usr/bin/google-chrome"].filter(Boolean);

// Trình duyệt headless + một trang; trả { ev, waitFor, shot, send, close, events, console }
export async function launch({ port = 9390, profile, width = 1500, height = 950, lang = "vi-VN", log = () => { } } = {}) {
    const exe = EDGE.find(p => existsSync(p)); if (!exe) throw new Error("không thấy Edge / Chromium (đặt E2E_BROWSER)");
    rmSync(profile, { recursive: true, force: true }); mkdirSync(profile, { recursive: true });
    const br = spawn(exe, ["--headless=new", `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, `--window-size=${width},${height}`,
        `--lang=${lang}`, `--accept-lang=${lang}`, "--no-first-run", "--no-default-browser-check", "--disable-extensions", "--disable-background-timer-throttling", "--disable-renderer-backgrounding",
        "--disable-backgrounding-occluded-windows", "--disable-features=CalculateNativeWinOcclusion", "about:blank"], { stdio: "ignore" });
    let list = null;
    for (let k = 0; k < 80 && !list; k++) { await sleep(250); try { list = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json(); } catch { } }
    if (!list) { br.kill(); throw new Error("trình duyệt không mở cổng CDP"); }
    const ws = new WebSocket(list.find(t => t.type === "page").webSocketDebuggerUrl);
    await new Promise((ok, bad) => { ws.onopen = ok; ws.onerror = bad; });
    let id = 0; const pending = new Map(), events = [], consoleMsgs = [];
    ws.onmessage = m => {
        const d = JSON.parse(m.data);
        if (d.id && pending.has(d.id)) { const p = pending.get(d.id); pending.delete(d.id); d.error ? p.rej(new Error(d.error.message)) : p.res(d.result); return; }
        if (d.method === "Runtime.consoleAPICalled") { const t = d.params.args.map(a => a.value ?? a.description ?? "").join(" "); consoleMsgs.push({ type: d.params.type, text: t }); if (d.params.type === "error") log("[console] " + t.slice(0, 300)); }
        else if (d.method === "Runtime.exceptionThrown") { const t = d.params.exceptionDetails?.exception?.description || d.params.exceptionDetails?.text; consoleMsgs.push({ type: "exception", text: t }); log("[ngoại lệ] " + String(t).slice(0, 300)); }
        else events.push(d);
    };
    const send = (method, params = {}) => new Promise((res, rej) => { const i = ++id; pending.set(i, { res, rej }); ws.send(JSON.stringify({ id: i, method, params })); });
    await send("Runtime.enable"); await send("Page.enable");
    try { await send("Emulation.setLocaleOverride", { locale: lang }); } catch { }   // giao diện DVDCAD theo tiếng Việt (chữ nút hộp thoại cố định)
    await send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile: false });
    const ev = async (expr, ms = 120000) => {
        const r = await Promise.race([send("Runtime.evaluate", { expression: expr, awaitPromise: true, returnByValue: true }), sleep(ms).then(() => ({ timeout: true }))]);
        if (r.timeout) throw new Error("hết giờ: " + expr.slice(0, 100));
        if (r.exceptionDetails) throw new Error("JS: " + String(r.exceptionDetails.exception?.description || r.exceptionDetails.text).slice(0, 500));
        return r.result?.value;
    };
    const waitFor = async (expr, ms = 60000, every = 200) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { try { const v = await ev(expr, 15000); if (v) return v; } catch { } await sleep(every); } return null; };
    const shot = async file => { const r = await send("Page.captureScreenshot", { format: "png" }); writeFileSync(file, Buffer.from(r.data, "base64")); return file; };
    const go = async url => { await send("Page.navigate", { url }); };
    const close = async () => { try { ws.close(); } catch { } try { br.kill(); } catch { } await sleep(500); try { rmSync(profile, { recursive: true, force: true }); } catch { } };
    return { ev, waitFor, shot, send, go, close, events, console: consoleMsgs };
}
