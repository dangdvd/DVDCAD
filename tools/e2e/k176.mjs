// Đợt 176 K (W5b) — bài kiểm add-in addins/dvdrebar.js với lõi DVD Rebar thật: các loại cấu kiện còn thiếu vẽ bằng lệnh cùng tên bản AutoCAD
// (DVDLANHTO, DVDCOC, DVDVACHVAT, DVDTUONGVAY, DVDMONGBE, DVDGIANGMONG, DVDTHANGXOAN / REQUAT / LIMON / CX, DVDTUONGCHAN, DVDPARAPET, DVDSENO, DVDOVANG, DVDCKDB › TamCap).
// Gọi từ run.mjs (--k176): k176Tests(ctx).
//   K1 mỗi lệnh: hộp thông số → Vẽ → điểm chèn → cấu kiện rời trong bản vẽ: thanh mang XDATA DVDRebar, nhóm cấu kiện (XDATA loại liên kết như AutoCAD: TAPERDRAW146,
//      DWALLDRAW, STAIRDRAW, LINK126, SPECDRAW; bộ lanh tô / giằng / móng bè: như AutoCAD không có XDATA nhóm), 1005 trỏ được
//   K2 thống kê (DVDTHONGKE từ thanh trên bản vẽ) có thép của mọi cấu kiện mới
//   K3 NOD DVDRebar khi lưu có LINTELS130 / PILECAGES / TAPERWALLS146 / DWALLS / STAIRS2 / SPECIAL129; lưu DXF 2018 → mở lại: đủ cấu kiện, nhóm, NOD
//   K4 ribbon DVD Rebar có các nút mới; DVDCHUACOWEB không còn liệt kê các loại này

const PAGE = `(() => { if (window.__k) return 1;
  const B = () => window.__dvdrebarBridge;
  window.__k = {
    kv(L) { const o = {}; L = L || []; for (let i = 0; i + 1 < L.length; i += 2) if (L[i][0] === 1000) o[String(L[i][1]).toUpperCase()] = L[i + 1][1]; return o; },
    async draw(cmd, at, kw) { DVDCmd.run(cmd); await __e.w(200); if (kw) { const t0 = Date.now(); while (!DVDAcad.busy() && Date.now() - t0 < 10000) await __e.w(50); await __e.w(150); DVDCmd.run(kw); }
      if (!(await __e.clickOk('Vẽ', 120000))) return 'không thấy hộp thoại';
      const t0 = Date.now(); while (!(DVDAcad.busy() && /Điểm chèn/.test(window.__prompt || '')) && Date.now() - t0 < 60000) await __e.w(80);
      await __e.w(250); const pr = window.__prompt; DVDCmd.run(at); await __e.idle(5000);
      if (DVDAcad.busy() && window.__prompt === pr) DVDCmd.run(at); await __e.idle(60000); await B().idle(); return 'ok'; },
    member(name, kind) { return B().db.members.find(m => m.name === name && m.kind === kind); },
    stats(m) { const g = m && m.loose && DVDCAD.groups().find(x => x.name === m.loose.group); const ents = g ? DVDCAD.group.members(g.name) : [];
      let bars = 0, ok = 0, bad = 0; const objs = new Set(); for (const e of ents) objs.add(e.grp || e);
      for (const e of objs) { const L = DVDCAD.xdata.get(e, 'DVDRebar') || []; if (this.kv(L).TYPE === 'REBAR') bars++; for (const it of L) if (it[0] === 1005) { if (B().byH(it[1])) ok++; else bad++; } }
      const xd = g && (g.xd || []).find(x => /^DVDRebar$/i.test(x[0])); return { group: g ? g.name : null, n: objs.size, bars, ok, bad, type: xd ? this.kv(xd[1]).TYPE || '' : null }; }
  }; return 1; })()`;

const KINDS = [
    { kind: "lintel", cmd: "DVDLANHTO", name: "LT1", sched: "LT11", type: null },   // thép thống kê theo loại lanh tô (LT11, LT12…) như AutoCAD
    { kind: "pile_cage", cmd: "DVDCOC", name: "CKN1", type: "LINK126" },
    { kind: "taper_wall", cmd: "DVDVACHVAT", name: "SW1", type: "TAPERDRAW146" },
    { kind: "diaphragm_wall", cmd: "DVDTUONGVAY", name: "TV1", type: "DWALLDRAW" },
    { kind: "raft", cmd: "DVDMONGBE", name: "MBE1", type: null },
    { kind: "tie_beam", cmd: "DVDGIANGMONG", name: "GM1", type: null },
    { kind: "spiral_stair", cmd: "DVDTHANGXOAN", name: "CTX1", type: "STAIRDRAW" },
    { kind: "winder_stair", cmd: "DVDTHANGREQUAT", name: "CTRQ1", type: "STAIRDRAW" },
    { kind: "limon_stair", cmd: "DVDTHANGLIMON", name: "CTL1", type: "STAIRDRAW" },
    { kind: "cantilever_stair", cmd: "DVDTHANGCX", name: "CTCX1", type: "STAIRDRAW" },
    { kind: "retaining_wall", cmd: "DVDTUONGCHAN", name: "TC1", type: "SPECDRAW" },
    { kind: "parapet", cmd: "DVDPARAPET", name: "TCM1", type: "SPECDRAW" },
    { kind: "gutter", cmd: "DVDSENO", name: "SN1", type: "SPECDRAW" },
    { kind: "canopy", cmd: "DVDOVANG", name: "OV1", type: "SPECDRAW" },
    { kind: "steps", cmd: "DVDCKDB", kw: "TamCap", name: "BTC1", type: "SPECDRAW" },
];
const NODS = ["LINTELS130", "PILECAGES", "TAPERWALLS146", "DWALLS", "STAIRS2", "SPECIAL129"];

export async function k176Tests({ step, ev, waitFor, sleep, saveText, getBig }) {
    await ev(PAGE);
    await ev("(async () => { await __e.fresh(); return 1; })()");
    let i = 0;
    for (const K of KINDS) {
        const at = `${(i % 5) * 60000},${-Math.floor(i / 5) * 60000}`; i++;
        await step("K176", `K1 ${K.cmd}${K.kw ? " › " + K.kw : ""} (${K.kind} ${K.name}) → cấu kiện rời: thanh XDATA DVDRebar, nhóm ${K.type || "không XDATA (như AutoCAD)"}, 1005 trỏ được`, async () => {
            const r0 = await ev(`__k.draw(${JSON.stringify(K.cmd)}, ${JSON.stringify(at)}, ${JSON.stringify(K.kw || null)})`, 240000);
            if (r0 !== "ok") return { ok: false, detail: r0 + " · " + await ev("__e.dlgText().slice(0, 300)") };
            const r = await ev(`(() => { const m = __k.member(${JSON.stringify(K.name)}, ${JSON.stringify(K.kind)}); return Object.assign({ have: !!m, loose: !!(m && m.loose), names: __dvdrebarBridge.db.members.map(x => x.kind + ':' + x.name) }, __k.stats(m)); })()`);
            const typeOk = K.type ? r.type === K.type : true;
            return { ok: r.have && r.loose && r.bars >= 1 && r.bad === 0 && typeOk && r.n > 5, detail: JSON.stringify(Object.assign({}, r, { names: r.names.slice(-3) })) };
        });
    }
    await step("K176", "K2 DVDTHONGKE (thép trên bản vẽ) có thép của mọi cấu kiện mới", async () => {
        const r = await ev(`(async () => { const sd = await __dvdrebarBridge.schedData(); const s = sd && sd.s; const txt = JSON.stringify(s || {}).toUpperCase();
          const kg = s && s.byDia ? s.byDia.reduce((a, d) => a + (+d.kg), 0) : 0; return { kg, txt: txt.length, has: ${JSON.stringify(KINDS.map(K => K.sched || K.name))}.filter(n => txt.includes('"' + n + '"') || txt.includes(n + ' ') || txt.includes(' ' + n)) }; })()`, 240000);
        const miss = KINDS.filter(K => !r.has.includes(K.sched || K.name));
        return { ok: r.kg > 0 && miss.length === 0, detail: `${r.kg.toFixed(2)} kg; thiếu: ${miss.map(K => K.name).join(", ") || "0"}` };
    });
    await step("K176", "K3 NOD DVDRebar (LINTELS130, PILECAGES, TAPERWALLS146, DWALLS, STAIRS2, SPECIAL129) khi lưu; DXF 2018 mở lại đủ cấu kiện + nhóm + NOD", async () => {
        const ready = await waitFor(`(() => { const N = __dvdrebarBridge.nod; return N && !N.dirty && N.nodes && ${JSON.stringify(NODS)}.every(k => N.nodes.some(n => n.name === k)) ? 1 : 0; })()`, 120000);
        if (!ready) return { ok: false, detail: "chưa dựng được NOD: " + await ev("JSON.stringify({ err: __dvdrebarBridge.nod.err, n: (__dvdrebarBridge.nod.nodes || []).map(n => n.name) })") };
        const r = await ev(`(async () => {
          const chk = () => { const d = DVDCAD.dictionary('DVDRebar') || []; const cnt = k => { const n = d.find(x => x.name === k); return n ? n.items.map(i => i[1]).join('').length : 0; };
            return { keys: d.map(n => n.name), ph: d.some(n => /DVDRG/.test(n.items.map(i => i[1]).join(''))), len: Object.fromEntries(${JSON.stringify(NODS)}.map(k => [k, cnt(k)])) }; };
          const names = () => __dvdrebarBridge.db.members.map(m => m.kind + ':' + m.name);
          const groups = () => DVDCAD.groups().filter(g => /^DVDR_/i.test(g.name)).length;
          const t = __e.dxf(); const a = chk(), na = names(), ga = groups(); window.__k176 = t;
          await __e.openDxf(t, 'k176.dxf'); await __e.w(800); await __dvdrebarBridge.idle(); const b = chk(), nb = names(), gb = groups();
          return { a, b, na, nb, ga, gb }; })()`, 300000);
        saveText("k176_cad.dxf", await getBig("window.__k176"));
        const want = KINDS.map(K => K.kind + ":" + K.name);
        const lost = want.filter(x => !r.nb.includes(x));
        const nodOk = x => !x.ph && NODS.every(k => x.keys.includes(k) && x.len[k] > 0);
        return { ok: nodOk(r.a) && nodOk(r.b) && !lost.length && r.gb >= r.ga && r.ga >= KINDS.length, detail: `NOD lưu ${JSON.stringify(r.a.len)} · mở lại ${JSON.stringify(r.b.keys)} · cấu kiện ${r.na.length} → ${r.nb.length}, mất: ${lost.join(", ") || 0} · nhóm ${r.ga} → ${r.gb}` };
    });
    await step("K176", "K4 ribbon DVD Rebar có nút các lệnh mới; DVDCHUACOWEB không còn liệt kê lanh tô / vách vát / tường vây / móng bè / lồng cọc / giằng / thang đặc biệt / cấu kiện đặc biệt", async () => {
        const r = await ev(`(() => { const R = DVDAcad.ribbon && DVDAcad.ribbon.RIB, cmds = new Set(); const walk = a => { for (const x of a || []) { if (!x) continue; if (Array.isArray(x)) { if (typeof x[0] === 'string') cmds.add(x[0]); continue; } if (x.cmd) cmds.add(x.cmd); if (x.items) walk(x.items); if (x.menu) walk(x.menu); } };
          for (const p of ((R && R.dvdrebar) || {}).panels || []) walk(p.items);
          DVDCmd.run('DVDCHUACOWEB'); return { cmds: [...cmds], dlg: '' }; })()`);
        await sleep(400);
        const dlg = await ev("__e.dlgText()");
        await ev("__e.clickOk(null, 2000)", 5000);
        const want = [...new Set(KINDS.map(K => K.cmd).concat(["DVDBE"]))];
        const miss = want.filter(c => !r.cmds.includes(c));
        const still = ["Lanh tô", "Vách vát", "Tường vây", "Móng bè", "Lồng thép cọc", "Giằng móng", "Thang xoắn", "Cấu kiện đặc biệt, Bể"].filter(t => dlg.includes(t));
        return { ok: !miss.length && !still.length && /chưa có/i.test(dlg), detail: `thiếu nút: ${miss.join(", ") || 0} · còn trong DVDCHUACOWEB: ${still.join(", ") || 0}` };
    });
}
