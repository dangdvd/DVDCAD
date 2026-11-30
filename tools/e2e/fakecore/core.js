/* Lõi giả — chỉ để kiểm add-in addins/dvdrebar.js khi chưa có lõi thật chạy giao thức proto 2 (không phải mã DVD Rebar).
   Trả lời đúng khuôn RPC trong addins/dvdrebar.md: bắt tay dvdcad.hello → dvdrebar.ready (proto 2), dvdrebar.rpc → dvdrebar.rpc.result.
   Hình: dựng đơn giản theo thông số (nhịp, cỡ) — bê tông, thanh thép (XDATA DVDRebar TYPE REBAR), đường rải (DIST), tag (INSERT DVD_TAG2 + thuộc tính, TAG),
   kích thước, một nhóm cấu kiện; hoặc gói hình mẫu /__fix/<loại>.json (gói v3 hay { standards, entities }) khi bài kiểm cho và thông số còn mặc định.
   Luật liên kết (chép / xoá / sửa) là bản rút gọn để kiểm đường đi dữ liệu của add-in, không phải luật thật của DVD Rebar. */
(function () {
    'use strict';
    const LOCAL = /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d{1,5})?$/i;
    const okOrigin = o => o === location.origin || LOCAL.test(o);
    const MODE = new URLSearchParams(location.search).get('nhung') || '';
    const METHODS = ['hello', 'status', 'kinds', 'new', 'describe', 'set', 'listAdd', 'listRemove', 'validate', 'preview', 'render', 'schedule', 'importDwg',
        'copyBars', 'editBar', 'scheduleBars', 'describeBar'];
    const LOG = (window.__fakeLog = []);

    /* ------------------------------------------------------------ mô hình (XML đơn giản) */
    const KINDS = [
        { kind: 'beam', catalog: 'Dầm', studio: 'Beam', prefix: 'D', create: true, draw: true },
        { kind: 'column', catalog: 'Cột', studio: 'Column', prefix: 'C', create: true, draw: true },
        { kind: 'pile_cap', catalog: 'Móng cọc', studio: 'PileCap', prefix: 'M', create: true, draw: true }];
    const DEF = { beam: { spans: '4200 6000 3600', b: '220', h: '400' }, column: { spans: '3600 3300', b: '300', h: '300' }, pile_cap: { spans: '1500 1500', b: '1800', h: '800' } };
    const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    const toXml = m => '<?xml version="1.0" encoding="utf-16"?>\n<FakeModel kind="' + esc(m.kind) + '" name="' + esc(m.name) + '" spans="' + esc(m.spans) + '" b="' + esc(m.b) + '" h="' + esc(m.h) + '" fx="' + (m.fx ? 1 : 0) + '"/>';
    function fromXml(x) {
        const at = k => { const r = new RegExp(' ' + k + '="([^"]*)"').exec(String(x || '')); return r ? r[1].replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&') : null; };
        const kind = at('kind'); if (!kind) throw err('invalid', 'XML không phải mô hình của lõi giả');
        return { kind, name: at('name') || 'CK', spans: at('spans') || DEF[kind].spans, b: at('b') || DEF[kind].b, h: at('h') || DEF[kind].h, fx: at('fx') === '1' };
    }
    const cat = k => (KINDS.find(x => x.kind === k) || { catalog: k }).catalog;
    const FIELDS = [['Name', 'Tên', ''], ['Spans', 'Các nhịp L trục', 'mm'], ['B', 'Bề rộng b', 'mm'], ['H', 'Chiều cao h', 'mm']];
    const PROP = { Name: 'name', Spans: 'spans', B: 'b', H: 'h' };
    function member(m) {
        const fields = FIELDS.map(([n, l, u]) => ({ name: n, label: l, unit: u, tab: 'Chung', group: 'g', kind: 'text', value: String(m[PROP[n]]), enabled: true, readonly: false, settable: true, numeric: n !== 'Name' && n !== 'Spans' }));
        return { kind: m.kind, catalog: cat(m.kind), name: m.name, title: cat(m.kind) + ' ' + m.name, xml: toXml(m), error: check(m), sheet: { type: 'FakeModel', path: '', groups: [{ key: 'g', title: 'Thông số', tab: 'Chung', fields: FIELDS.map(f => f[0]) }], fields } };
    }
    const spansOf = m => String(m.spans).trim().split(/\s+/).map(Number);
    function check(m) { const s = spansOf(m); if (!s.length || s.some(v => !(v > 0))) return 'Nhịp phải là các số > 0'; if (!(+m.b > 0) || !(+m.h > 0)) return 'b, h phải > 0'; return null; }
    function err(code, message) { const e = new Error(message); e.code = code; return e; }

    /* ------------------------------------------------------------ dựng hình (gói v3) */
    const STD = {
        scale: 25,
        layers: [['DVD_BT', 4, 'Continuous', 18], ['DVD_THEP', 1, 'Continuous', 50], ['DVD_DAI', 30, 'Continuous', 35], ['DVD_TAG', 3, 'Continuous', 18], ['DVD_TEXT', 7, 'Continuous', 18],
            ['DVD_DIM', 3, 'Continuous', 13], ['DVD_RAI', 6, 'Continuous', 13]].map(([name, color, linetype, weight]) => ({ name, color, linetype, weight, description: '', plot: true })),
        textStyle: { name: 'DVD_TEXT', font: 'Arial', widthFactor: 0.8, height: 0 },
        dimStyle: { name: 'DVD_1-25', vars: { DIMSCALE: '25', DIMTXSTY: 'DVD_TEXT', DIMTXT: '2.5', DIMASZ: '1.2', DIMEXE: '2', DIMEXO: '1.5', DIMGAP: '0.6', DIMTAD: '1', DIMTIH: '0', DIMBLK: '_ARCHTICK', DIMDEC: '0', DIMCLRD: '3', DIMCLRE: '3', DIMCLRT: '7' } },
        tagBlock: { name: 'DVD_TAG2', radius: 3.5, circle: { color: 3 }, attributes: [{ tag: 'MARK', prompt: 'Số hiệu', x: 0, y: 0, height: 2.5, justify: 'MiddleCenter', color: 7 }, { tag: 'DESC', prompt: 'Mô tả', x: 4.3, y: 0.28, height: 2.5, justify: 'BottomLeft', color: 0 }, { tag: 'DESC2', prompt: 'Mô tả 2', x: 4.3, y: -0.28, height: 2.5, justify: 'TopLeft', color: 0 }] }
    };
    const N = v => Math.round(v * 1e6) / 1e6;
    function rebarX(o) {
        return { app: 'DVDRebar', type: 'REBAR', pairs: [['V', 1071, 1], ['MARK', 1000, o.mark], ['DIA', 1040, o.dia], ['GRADE', 1000, o.dia >= 14 ? 'CB400-V' : 'CB300-V'], ['KIND', 1000, o.kind || 'CHU'],
            ['COUNT', 1071, o.count], ['SPACING', 1040, o.spacing || 0], ['DISTLEN', 1040, o.distLen || 0], ['MEMBER', 1000, o.member], ['MEMBERCOUNT', 1071, 1], ['EXTRA', 1040, 0], ['FIXED', 1040, 0], ['DETAIL', 1070, 0]]
                .concat(o.dist ? [['DIST', 1005, o.dist]] : []) };
    }
    function build(m) {
        const ents = []; let h = 0x1000; const H = () => (h++).toString(16).toUpperCase();
        const add = e => { e.handle = H(); ents.push(e); return e; };
        const s = spansOf(m), L = s.reduce((a, b) => a + b, 0), B = +m.b, D = +m.h, c = 30, k = 25;
        const xs = [0]; for (const v of s) xs.push(xs[xs.length - 1] + v);
        // bê tông + gối
        add({ type: 'LINE', layer: 'DVD_BT', color: 256, pts: [[-150, 0], [L + 150, 0]] });
        add({ type: 'LINE', layer: 'DVD_BT', color: 256, pts: [[-150, -D], [L + 150, -D]] });
        for (const x of xs) add({ type: 'LINE', layer: 'DVD_BT', color: 256, pts: [[x, -D - 300], [x, 300]] });
        // thép chủ trên / dưới
        const top = add({ type: 'LWPOLYLINE', layer: 'DVD_THEP', color: 256, pts: [[-120 + c, -D + 50], [-120 + c, -c], [L + 120 - c, -c], [L + 120 - c, -D + 50]], rebar: { mark: '1', dia: 18, bars: 2 }, xdata: rebarX({ mark: '1', dia: 18, count: 2, member: m.name }) });
        const bot = add({ type: 'LWPOLYLINE', layer: 'DVD_THEP', color: 256, pts: [[-120 + c, -D + c + 250], [-120 + c, -D + c], [L + 120 - c, -D + c], [L + 120 - c, -D + c + 250]], rebar: { mark: '2', dia: 20, bars: 3 }, xdata: rebarX({ mark: '2', dia: 20, count: 3, member: m.name }) });
        // đai + đường rải
        const n = Math.max(2, Math.round(s[0] / 200) + 1);
        const st = add({ type: 'LWPOLYLINE', layer: 'DVD_DAI', color: 256, pts: [[300, -c], [300, -D + c]], rebar: { mark: '3', dia: 8, bars: n }, xdata: null });
        const dist = add({ type: 'LWPOLYLINE', layer: 'DVD_RAI', color: 256, pts: [[100, -D / 2], [s[0] - 100, -D / 2]] });
        st.xdata = rebarX({ mark: '3', dia: 8, count: n, spacing: 200, distLen: s[0] - 200, kind: 'DAI', member: m.name, dist: dist.handle });
        dist.xdata = { app: 'DVDRebar', type: 'DIST', pairs: [['REBAR', 1005, st.handle]] };
        // tag (đường dẫn + khối DVD_TAG2 có thuộc tính)
        const tag = (bar, x, y, desc) => { const ld = add({ type: 'LINE', layer: 'DVD_TAG', color: 256, pts: [[x, bar.pts[1][1]], [x, y]] });
            add({ type: 'INSERT', layer: 'DVD_TAG', color: 256, pts: [[x, y]], block: 'DVD_TAG2', scale: k, attrs: [{ tag: 'MARK', text: bar.rebar.mark, at: [x, y], just: 'MiddleCenter', height: 62.5, color: 7 }, { tag: 'DESC', text: desc, at: [x + 107.5, y + 7], just: 'BottomLeft', height: 62.5, color: 0 }, { tag: 'DESC2', text: '', at: [x + 107.5, y - 7], just: 'TopLeft', height: 62.5, color: 0 }],
                xdata: { app: 'DVDRebar', type: 'TAG', pairs: [['REBAR', 1005, bar.handle], ['LEADER', 1005, ld.handle], ['STYLE', 1000, 'O'], ['SIDE', 1000, 'R']] } }); };
        tag(top, 1300, 600, '2%%c18'); tag(bot, 2300, -D - 600, '3%%c20'); tag(st, 600, -D - 900, '%%c8a200');
        // kích thước nhịp + chữ
        for (let i = 0; i < s.length; i++) add({ type: 'DIMENSION', layer: 'DVD_DIM', color: 256, src: 'DimChainH', pts: [[xs[i], -D - 1100], [xs[i + 1], -D - 1100], [(xs[i] + xs[i + 1]) / 2, -D - 1200]], text: '', style: 'DVD_1-25', value: s[i] });
        add({ type: 'TEXT', layer: 'DVD_TEXT', color: 256, pts: [[L / 2, 900]], text: cat(m.kind).toUpperCase() + ' ' + m.name + ' (' + B + 'x' + D + ')', height: 87.5, widthFactor: 0.8, style: 'DVD_TEXT', just: 'BottomCenter' });
        return ents;
    }
    const FIXC = new Map();
    async function fixture(kind) {
        if (FIXC.has(kind)) return FIXC.get(kind);
        let v = null; try { const r = await fetch('/__fix/' + kind + '.json', { cache: 'no-store' }); if (r.ok) v = await r.json(); } catch (_) { }
        FIXC.set(kind, v); return v;
    }
    const bboxOf = ents => { let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity; for (const e of ents) for (const p of e.pts || []) { x0 = Math.min(x0, p[0]); y0 = Math.min(y0, p[1]); x1 = Math.max(x1, p[0]); y1 = Math.max(y1, p[1]); } return [x0, y0, x1, y1]; };
    async function packet(m, v) {
        const fx = m.fx && v >= 3 ? await fixture(m.kind) : null;   // gói mẫu chỉ cho gói v3 (bài X3); v1 / v2: hình dựng theo thông số
        let ents, std = STD;
        if (fx) { ents = JSON.parse(JSON.stringify(fx.ents || fx.entities || [])); std = fx.standards || STD; for (const e of ents) if (e.xdata) for (const p of e.xdata.pairs || []) if (p[0] === 'MEMBER') p[2] = m.name; }
        else ents = build(m);
        const bb = bboxOf(ents);
        const counts = { total: ents.length, xdata: ents.filter(e => e.xdata).length };
        for (const e of ents) counts[e.type] = (counts[e.type] || 0) + 1;
        const d = { type: 'dvdrebar.insert', v: v >= 3 ? 3 : 2, name: m.name, kind: m.kind, title: cat(m.kind) + ' ' + m.name, units: 'mm', source: 'lõi giả', base: { x: bb[0], y: bb[1] }, bbox: bb, standards: std, ents, counts };
        if (v >= 3) { d.groups = [{ name: m.name, xdata: { app: 'DVDRebar', type: m.kind, pairs: [['NAME', 1000, m.name]] }, ents: ents.map(e => e.handle) }]; d.links = links(ents);
            // như lõi thật (render v: 3): số hiệu ở XDATA MARK của thanh, thuộc tính MARK của tag còn "-" (add-in điền theo thanh)
            for (const e of ents) if (e.type === 'INSERT' && e.xdata && e.xdata.type === 'TAG') for (const a of e.attrs || []) if (a.tag === 'MARK') a.text = '-'; }
        else for (const e of ents) { delete e.xdata; delete e.handle; }
        return d;
    }
    function links(ents) {
        const out = []; const ref = (e, k) => { const p = e.xdata && e.xdata.pairs.find(x => x[0] === k); return p ? p[2] : null; };
        for (const b of ents.filter(e => e.xdata && e.xdata.type === 'REBAR')) out.push({ bar: b.handle, source: ref(b, 'SRC') || '', tags: ents.filter(e => e.xdata && e.xdata.type === 'TAG' && ref(e, 'REBAR') === b.handle).map(e => e.handle), dists: ents.filter(e => e.xdata && e.xdata.type === 'DIST' && ref(e, 'REBAR') === b.handle).map(e => e.handle), details: [], labels: [] });
        return out;
    }
    function svgOf(ents) {
        const bb = bboxOf(ents), w = bb[2] - bb[0] || 1, h = bb[3] - bb[1] || 1;
        return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="' + [bb[0] - 100, -bb[3] - 100, w + 200, h + 200].join(' ') + '">' + ents.filter(e => e.type === 'LINE' || e.type === 'LWPOLYLINE').map(e => '<polyline fill="none" stroke="' + (e.layer === 'DVD_THEP' ? '#d00' : '#06c') + '" stroke-width="20" points="' + e.pts.map(p => p[0] + ',' + (-p[1])).join(' ') + '"/>').join('') + '</svg>';
    }

    /* ------------------------------------------------------------ XDATA: dạng DVDCAD [[mã, giá trị]…] (TYPE trước) ↔ { type, pairs: [[khoá, mã, giá trị]] } */
    function parseX(x) {
        if (!x) return null; if (!Array.isArray(x)) return { type: x.type, pairs: (x.pairs || []).map(p => p.slice()) };
        const out = { type: null, pairs: [] };
        for (let i = 0; i + 1 < x.length; i += 2) { const k = String(x[i][1]); if (k === 'TYPE' && out.type == null) { out.type = String(x[i + 1][1]); continue; } out.pairs.push([k, +x[i + 1][0], x[i + 1][1]]); }
        return out;
    }
    const listX = o => [[1000, 'TYPE'], [1000, o.type]].concat(...o.pairs.map(p => [[1000, p[0]], [p[1], p[2]]]));
    const getP = (o, k) => { const p = o && o.pairs.find(x => x[0] === k); return p ? p[2] : null; };
    const setP = (o, k, code, v) => { const i = o.pairs.findIndex(x => x[0] === k); if (v == null) { if (i >= 0) o.pairs.splice(i, 1); return; } if (i >= 0) o.pairs[i] = [k, code, v]; else o.pairs.push([k, code, v]); };
    const lenOf = g => { let s = 0; const p = (g && g.pts) || []; for (let i = 1; i < p.length; i++) s += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); return s; };

    /* ------------------------------------------------------------ RPC proto 2 */
    function copyBars(P) {
        const items = new Map(); for (const it of P.items || []) items.set(String(it.handle).toUpperCase(), Object.assign({}, it, { x: parseX(it.xdata) }));
        const op = String(P.op || 'COPY').toUpperCase(), mode = String((P.settings && P.settings.copyMode) || 'display').toLowerCase();
        const mod = new Map(), erase = [];
        const touch = it => { mod.set(it.handle, it); return it.x; };
        const live = [...items.values()].filter(it => !it.erased);
        if (op === 'COPY' || op === 'MIRROR' || op === 'ARRAY') {
            const clones = (P.appended || []).map(h => items.get(String(h).toUpperCase())).filter(Boolean);
            const map = new Map(); for (const c of clones) if (c.src) map.set(String(c.src).toUpperCase(), c.handle);
            for (const c of clones) {
                if (!c.x) continue;
                if (c.x.type === 'REBAR' && c.src) { const x = touch(c); if (/count|thống kê/.test(mode)) { setP(x, 'COPYOK', 1070, 1); } else { setP(x, 'DETAIL', 1070, 1); setP(x, 'SRC', 1005, String(c.src).toUpperCase()); setP(x, 'CPYD', 1070, 1); } }
                else if (c.x.type === 'TAG' || c.x.type === 'DIST' || c.x.type === 'BARLBL') { const r = String(getP(c.x, 'REBAR') || '').toUpperCase(); if (map.has(r)) setP(touch(c), 'REBAR', 1005, map.get(r)); }
            }
        } else if (op === 'ERASE') {
            for (const h of P.erased || []) { const it = items.get(String(h).toUpperCase()); if (!it || !it.x || it.x.type !== 'REBAR' || getP(it.x, 'DETAIL')) continue;
                const cps = live.filter(c => c.x && c.x.type === 'REBAR' && String(getP(c.x, 'SRC') || '').toUpperCase() === it.handle);
                if (!cps.length) continue; const a = cps[0], ax = touch(a); setP(ax, 'DETAIL', 1070, 0); setP(ax, 'SRC', 1005, null); setP(ax, 'CPYD', 1070, null); setP(ax, 'ADPT', 1000, it.handle);
                for (const o of cps.slice(1)) setP(touch(o), 'SRC', 1005, a.handle);
                for (const t of live.filter(c => c.x && c.x.type === 'TAG' && String(getP(c.x, 'REBAR') || '').toUpperCase() === it.handle)) setP(touch(t), 'REBAR', 1005, a.handle); }
        } else if (op === 'OOPS') {
            for (const h of P.unerased || P.appended || []) { const it = items.get(String(h).toUpperCase()); if (!it || !it.x || it.x.type !== 'REBAR') continue;
                for (const a of live.filter(c => c.x && String(getP(c.x, 'ADPT') || '').toUpperCase() === it.handle)) { const ax = touch(a); setP(ax, 'DETAIL', 1070, 1); setP(ax, 'SRC', 1005, it.handle); setP(ax, 'CPYD', 1070, 1); setP(ax, 'ADPT', 1000, null);
                    for (const o of live.filter(c => c.x && c.x.type === 'REBAR' && String(getP(c.x, 'SRC') || '').toUpperCase() === a.handle)) setP(touch(o), 'SRC', 1005, it.handle);
                    for (const t of live.filter(c => c.x && c.x.type === 'TAG' && String(getP(c.x, 'REBAR') || '').toUpperCase() === a.handle)) setP(touch(t), 'REBAR', 1005, it.handle); } }
        } else throw err('invalid', 'op không có: ' + op);
        return { add: [], modify: [...mod.values()].map(it => ({ handle: it.handle, xdata: listX(it.x) })), erase, op, mode };
    }
    function editBar(P) {
        const x = parseX(P.xdata); if (!x || x.type !== 'REBAR') throw err('invalid', 'không phải thanh thép');
        const e = P.edit || {}; const out = { handle: String(P.handle).toUpperCase() };
        if (e.dia != null) setP(x, 'DIA', 1040, +e.dia); if (e.count != null) setP(x, 'COUNT', 1071, e.count | 0); if (e.spacing != null) setP(x, 'SPACING', 1040, +e.spacing);
        out.xdata = listX(x);
        const modify = [out];
        if (Array.isArray(e.path) && e.path.length >= 2) out.geom = { pts: e.path.map(p => Array.isArray(p) ? [p[0], p[1]] : [p.x, p.y]), bulges: e.path.map(p => Array.isArray(p) ? (p[2] || 0) : (p.bulge || 0)), closed: !!e.closed };
        const dia = getP(x, 'DIA'), cnt = getP(x, 'COUNT'), sp = getP(x, 'SPACING');
        const desc = sp > 0 ? '%%c' + dia + 'a' + sp : cnt + '%%c' + dia;
        for (const it of P.context || []) { const t = parseX(it.xdata); if (!t || t.type !== 'TAG' || String(getP(t, 'REBAR') || '').toUpperCase() !== out.handle) continue;
            const g = JSON.parse(JSON.stringify(it.geom || {})); for (const a of g.attrs || []) if (a.tag === 'DESC') a.text = desc; modify.push({ handle: String(it.handle).toUpperCase(), geom: { attrs: g.attrs } }); }
        const cut = Math.round(lenOf(out.geom || P.geom));
        return { add: [], modify, erase: [], cutLength: cut, message: 'Thanh ' + (getP(x, 'MARK') || '?') + ': ' + desc + ', L cắt ' + cut + ' mm' };
    }
    function scheduleBars(P) {
        const rows = new Map(); let total = 0; const byDia = new Map();
        for (const it of P.items || []) { const x = parseX(it.xdata); if (!x || x.type !== 'REBAR' || getP(x, 'DETAIL')) continue;
            const dia = +getP(x, 'DIA'), n = (getP(x, 'COUNT') | 0) * (getP(x, 'MEMBERCOUNT') | 0 || 1), L = Math.round(lenOf(it.geom)), kg = n * L / 1000 * dia * dia * 0.00617;
            const mem = String(getP(x, 'MEMBER') || ''), k = mem + '|' + getP(x, 'MARK') + '|' + dia + '|' + L; const r = rows.get(k) || { member: mem, mark: getP(x, 'MARK'), dims: String(L), dia, grade: getP(x, 'GRADE'), length: L, members: 1, perMember: 0, bars: 0, totalM: 0, kg: 0 };
            r.perMember += getP(x, 'COUNT') | 0; r.bars += n; r.totalM += n * L / 1000; r.kg += kg; rows.set(k, r); total += kg;
            const d = byDia.get(dia) || { dia, bars: 0, m: 0, kg: 0 }; d.bars += n; d.m += n * L / 1000; d.kg += kg; byDia.set(dia, d); }
        const groups = []; for (const r of rows.values()) { let g = groups.find(x => x.label === r.member); if (!g) groups.push(g = { label: r.member, kg: 0, rows: [] }); g.rows.push(r); g.kg += r.kg; }
        const t = Math.round(total * 100) / 100;
        return { members: groups.length, totalKg: t, totalText: t.toLocaleString('vi-VN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }), groups, byDia: [...byDia.values()].sort((a, b) => a.dia - b.dia), failed: [], notes: ['Lõi giả: thống kê từ ' + (P.items || []).length + ' đối tượng trên bản vẽ.'] };
    }
    function describeBar(P) {
        const x = parseX(P.xdata); if (!x || x.type !== 'REBAR') throw err('invalid', 'không phải thanh thép');
        const dia = getP(x, 'DIA'), cnt = getP(x, 'COUNT'), sp = getP(x, 'SPACING'), det = !!getP(x, 'DETAIL');
        const L = Math.round(lenOf(P.geom));
        return { title: 'Thanh ' + (getP(x, 'MARK') || '?') + ' — ' + (getP(x, 'MEMBER') || ''), mark: getP(x, 'MARK'), dia, count: cnt, spacing: sp, cutLength: L, detail: det, source: getP(x, 'SRC') || null,
            lines: ['Φ' + dia + ' ' + (getP(x, 'GRADE') || ''), 'Số lượng ' + cnt + (sp > 0 ? ', khoảng cách ' + sp + ' mm' : ''), 'Chiều dài cắt ' + L + ' mm', det ? 'Hình thể hiện (không thống kê)' + (getP(x, 'SRC') ? ', thanh gốc ' + getP(x, 'SRC') : '') : 'Thống kê'] };
    }
    async function rpc(method, P) {
        switch (method) {
            case 'hello': return { proto: 2, app: 'lõi giả', methods: METHODS, packets: [1, 2, 3] };
            case 'status': return { signedIn: true, email: 'kiem.thu@example.test', licensed: true, licenseText: 'Lõi giả — luôn có bản quyền', canInsert: true, devServer: true };
            case 'kinds': return KINDS;
            case 'new': { const k = P.kind; if (!DEF[k]) throw err('unsupported', 'loại ' + k); return member(Object.assign({ kind: k, name: P.name || 'CK1', fx: true }, DEF[k])); }
            case 'describe': return member(fromXml(P.xml));
            case 'set': { const m = fromXml(P.xml), p = PROP[P.field]; if (!p) throw err('invalid', 'ô ' + P.field);
                const t = String(P.text == null ? '' : P.text).trim(); const old = m[p]; m[p] = t; m.fx = m.fx && p === 'name';
                const e = check(m); if (e && p !== 'name') { m[p] = old; return Object.assign(member(m), { fieldError: e, written: false }); } return Object.assign(member(m), { written: true }); }
            case 'listAdd': case 'listRemove': return member(fromXml(P.xml));
            case 'validate': { const m = fromXml(P.xml); return { name: m.name, error: check(m) }; }
            case 'preview': { const m = fromXml(P.xml); return { svg: svgOf(build(m)) }; }
            case 'render': { const m = fromXml(P.xml); const d = await packet(m, P.v | 0); return { name: m.name, counts: d.ents.length + ' đối tượng (lõi giả)', packet: d }; }
            case 'schedule': { const out = { members: 0, totalKg: 0, totalText: '0,00', groups: [], byDia: [], failed: [], notes: ['Lõi giả: thống kê theo thông số.'] };
                for (const it of P.items || []) { const m = fromXml(it.xml); const d = await packet(m, 3); const s = scheduleBars({ items: d.ents.filter(e => e.xdata).map(e => ({ handle: e.handle, xdata: listX(parseX(e.xdata)), geom: e })) });
                    out.members++; out.totalKg += s.totalKg; out.groups.push(...s.groups); }
                out.totalKg = Math.round(out.totalKg * 100) / 100; out.totalText = out.totalKg.toLocaleString('vi-VN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
                if (P.packet) { const ents = []; let y = 0; const T = (x, s) => ents.push({ t: 'text', layer: 'DVD_TEXT', x, y, h: 250, text: String(s), rot: 0, ha: 'left', va: 'bottom' });
                    T(0, (P.title || 'BẢNG THỐNG KÊ THÉP') + ' (lõi giả)'); for (const g of out.groups) for (const r of g.rows) { y -= 400; T(0, g.label); T(2500, r.mark); T(4000, 'Φ' + r.dia); T(5500, r.bars); T(7000, r.kg.toFixed(2)); ents.push({ t: 'line', layer: 'DVD_TEXT', x1: 0, y1: y - 80, x2: 9000, y2: y - 80 }); }
                    y -= 400; T(0, 'Tổng ' + out.totalText + ' kg'); out.packet = { type: 'dvdrebar.insert', v: 1, name: 'TK', title: 'Thống kê', kind: 'schedule', units: 'mm', base: { x: 0, y }, bbox: [0, y, 9000, 400], layers: [{ name: 'DVD_TEXT', color: 7 }], ents }; }
                if (P.csv) out.csv = 'member;mark;dia;kg\n' + out.groups.flatMap(g => g.rows.map(r => [g.label, r.mark, r.dia, r.kg.toFixed(2)].join(';'))).join('\n');
                return out; }
            case 'importDwg': throw err('unsupported', 'lõi giả không đọc bản vẽ AutoCAD');
            case 'copyBars': return copyBars(P);
            case 'editBar': return editBar(P);
            case 'scheduleBars': return scheduleBars(P);
            case 'describeBar': return describeBar(P);
        }
        throw err('bad', 'không có lệnh ' + method);
    }

    /* ------------------------------------------------------------ bắt tay + RPC (kiểm nguồn, trả đúng nguồn) */
    window.addEventListener('message', async e => {
        if (!okOrigin(e.origin) || !e.source) return;
        const d = e.data; if (!d || typeof d !== 'object') return;
        const reply = m => e.source.postMessage(m, e.origin);
        if (d.type === 'dvdcad.hello') { reply(MODE === 'api' ? { type: 'dvdrebar.ready', v: 1, api: true, proto: 2, methods: METHODS, packets: [1, 2, 3] } : { type: 'dvdrebar.ready', v: 1 }); return; }
        if (d.type === 'dvdrebar.rpc' && MODE === 'api') {
            LOG.push({ method: d.method, params: d.params });
            try { reply({ type: 'dvdrebar.rpc.result', v: 1, id: d.id, ok: true, result: await rpc(d.method, d.params || {}) }); }
            catch (x) { reply({ type: 'dvdrebar.rpc.result', v: 1, id: d.id, ok: false, error: { code: x.code || 'error', message: String(x.message || x) } }); }
        }
    });
    window.__fakeRpc = rpc;
})();
