/* CogniTrek 強勢族群（每日漲停／漲幅 ≥ 8%）與月營收圖表 */
(() => {
  "use strict";
  const $ = (s, r = document) => r.querySelector(s);
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const fmtN = (v, d = 0) => (v == null || Number.isNaN(v) ? "–" : Number(v).toLocaleString("zh-TW", { minimumFractionDigits: d, maximumFractionDigits: d }));
  const sgnCls = (v) => (v == null ? "" : v > 0 ? "up" : v < 0 ? "down" : "");
  const sgnTxt = (v, d = 1) => (v == null ? "–" : (v > 0 ? "+" : "") + Number(v).toFixed(d));
  const store = {
    get(k, d) { try { const v = localStorage.getItem("ct:hot:" + k); return v == null ? d : v; } catch { return d; } },
    set(k, v) { try { localStorage.setItem("ct:hot:" + k, v); } catch { /* ignore */ } },
  };

  let IDX = null, DAY = null, mode = store.get("mode", "all"), grp = "", curDate = "";

  async function getJSON(u) { const r = await fetch(u, { cache: "no-cache" }); if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); }

  let onHot = false;
  document.addEventListener("ct:tab", (e) => { onHot = e.detail === "hot"; if (onHot) show(); });
  document.addEventListener("ct:auth", () => { if (onHot) show(); });

  async function show() {
    const v = $("#hotView");
    // 登入後解鎖
    const A = window.CTAuth;
    if (!A) { v.innerHTML = '<p class="hint">確認登入狀態中…</p>'; return; }
    if (!A.user) {
      v.innerHTML = window.CTLock ? window.CTLock("強勢族群・登入後解鎖", "每日漲停與漲幅 ≥ 8% 個股、所屬族群、近期新聞與月營收圖表，登入會員即可查看。")
        : '<div class="lock lock-mid"><h3>強勢族群・登入後解鎖</h3><div class="lock-act"><button class="primary" data-a2="login">登入</button></div></div>';
      return;
    }
    if (!IDX) {
      v.innerHTML = '<p class="hint">載入中…</p>';
      try { IDX = await getJSON("data/daily/index.json"); } catch { IDX = { dates: [] }; }
    }
    if (!IDX.dates.length) { v.innerHTML = '<div class="lock"><h3>強勢族群資料準備中</h3><p>每個交易日收盤後自動更新，第一份資料產生後就會出現在這裡。</p></div>'; return; }
    if (!curDate) curDate = IDX.dates[0];
    if (!DAY || DAY.d !== curDate) {
      v.innerHTML = '<p class="hint">載入中…</p>';
      try { DAY = await getJSON(`data/daily/${curDate}.json`); } catch (e) { v.innerHTML = `<p class="warn">讀取失敗：${esc(e.message)}</p>`; return; }
    }
    await loadPrev();
    draw();
  }

  function chipTags(code) {
    const CT = window.CT; if (!CT) return "";
    const r = CT.byCode.get(code); if (!r) return "";
    const c = CT.cfg();
    return (CT.pass.streak(r, c) ? '<span class="tag hot">連增</span>' : "") + (CT.pass.cum(r, c) ? '<span class="tag hot">累積</span>' : "") + (CT.pass.jump(r, c) ? '<span class="tag hot">跳升</span>' : "");
  }

  // 前 5 個交易日的漲停名單（算「連 N 日漲停」）
  const PREV = new Map();
  let PREV_DAYS = [];
  async function loadPrev() {
    const i = IDX.dates.indexOf(curDate);
    PREV_DAYS = i >= 0 ? IDX.dates.slice(i + 1, i + 6) : [];
    await Promise.all(PREV_DAYS.filter((d) => !PREV.has(d)).map(async (d) => {
      try { const j = await getJSON(`data/daily/${d}.json`); PREV.set(d, new Set((j.items || []).filter((x) => x.lu).map((x) => x.c))); }
      catch { PREV.set(d, new Set()); }
    }));
  }
  function luStreak(x) {
    if (!x.lu) return 0;
    let n = 1;
    for (const d of PREV_DAYS) { if (PREV.get(d)?.has(x.c)) n++; else break; }
    return n;
  }

  // 族群小圖示（依族群名稱關鍵字對應）
  const ICONS = [
    [/資安|零信任|身分認證|威脅|SOC/, "🛡️"], [/衛星/, "🛰️"], [/無人機/, "🚁"], [/機器人|自動化|減速機|線性傳動|馬達/, "🤖"],
    [/光通訊|光收發|矽光子|CPO|雷射|磊晶|光纖/, "🔗"], [/網通|交換器|通信網路|5G/, "📡"],
    [/PCB|載板|銅箔|CCL|玻纖|鑽針|印刷電路/, "🟩"], [/記憶體|DRAM|NAND|快閃/, "💾"],
    [/IC ?設計|矽智財|ASIC|SoC|控制晶片|驅動|網通晶片|高速傳輸/, "💡"],
    [/晶圓|代工|半導體設備|製程|光罩|廠務|封測|封裝|測試介面|半導體/, "🔬"],
    [/散熱/, "❄️"], [/BBU|電池|儲能/, "🔋"], [/電源|功率/, "🔌"], [/連接器|線材|電線|電纜/, "🔌"], [/機殼|滑軌/, "🗄️"],
    [/伺服器|AI|資料中心|IDC/, "🧠"], [/工業電腦|準系統|品牌|電腦及週邊|電腦週邊/, "🖥️"],
    [/被動元件|電子零組件|零組件/, "🧩"], [/電子通路|通路/, "🏪"], [/光電|面板|LED|顯示|觸控/, "📺"],
    [/重電|變壓器|配電|電機/, "⚡"], [/綠能|綠電|太陽能|風電|環保/, "☀️"], [/汽車|車用|電動車/, "🚗"], [/機械|工具機/, "🏭"],
    [/生技|醫療|醫藥|製藥/, "🧬"], [/金融|銀行|保險|證券/, "🏦"], [/營建|建材|營造/, "🏗️"], [/航運|海運|航空/, "🚢"],
    [/鋼鐵|金屬/, "⚙️"], [/塑膠|化學|化工/, "🧪"], [/紡織|纖維/, "🧵"], [/食品/, "🍜"], [/觀光|餐旅/, "🏨"], [/水泥/, "🧱"],
    [/百貨|貿易/, "🛍️"], [/油電|燃氣/, "⛽"], [/造紙/, "📄"], [/橡膠/, "🛞"], [/玻璃|陶瓷/, "🏺"], [/雲端|數位/, "☁️"],
    [/軟體|SaaS|App|系統整合|資訊服務|金融科技/, "💻"], [/文化|創意|運動|休閒/, "🎨"], [/居家/, "🏠"], [/電子/, "🔧"],
  ];
  const grpIcon = (g) => (ICONS.find(([re]) => re.test(g)) || [null, "🏷️"])[1];

  // 從新聞標題抽出「可能受惠題材」：去掉時間、代號、股名與「亮燈漲停／大漲逾 9%」這類描述
  const GENERIC = /(即時新聞|盤中速報|盤後|盤中|早盤|午盤|尾盤|今日|今天|股價|大漲|急漲|上漲|走高|攻上|強攻|亮燈|鎖漲停|漲停板|漲停|飆漲|噴出|帶量|爆量|量增|逾?\d+(\.\d+)?%|買盤|急速|湧入|創新高|創高|再創|新高|焦點股|熱門股|台股|股市|速報|快訊|直擊|強勢|勁揚|翻紅|精選|逼近|短線|大幅|走強|直攻|攻頂|再攻|叩關|連漲\d*日?|近\d+日漲?|\d{1,2}:\d{2})/g;
  const BAD_SEG = /公告|受邀|說明會|自結|報表|注意股|處置|財報|投資亮點|理柴|方格子|比率|貼文|討論/;
  const PREFER = /題材|受惠|訂單|營收|AI|概念|合作|擴產|接單|出貨|漲價|報價|法說|獲利|併購|轉型|需求|前景|布局|新品|認證/;
  function themeOf(x) {
    const names = [x.n, x.n.replace(/[-*].*$/, ""), x.c].filter(Boolean);
    for (const n of x.news || []) {
      if (/公告本公司|受邀|自結|代子公司|董事會決議/.test(n[0])) continue;  // 例行公告不是題材
      let t = String(n[0]).replace(/[【\[《(（〈][^】\]》)）〉]*[】\]》)）〉]/g, " ").replace(/「[^」]*」/g, " ").replace(/(\d),(\d)/g, "$1$2");
      names.forEach((k) => { t = t.split(k).join(" "); });
      const segs = t.split(/[，,、；;｜|：:！!？?\s—~／]+/)
        .map((g) => g.split(/強?鎖?[\d.,]+元|漲停價|成交[\d,]+張/)[0].trim())
        .filter((g) => !BAD_SEG.test(g) && g.replace(GENERIC, "").replace(/[0-9０-９.,%％\/的與及和是在後再]/g, "").length >= 4);
      if (!segs.length) continue;
      const pick = segs.find((g) => PREFER.test(g)) || segs[0];
      const clean = pick.replace(/^(股價|今日|盤中)/, "");
      return clean.length > 26 ? clean.slice(0, 25) + "…" : clean;
    }
    return "";
  }

  function draw() {
    const v = $("#hotView"), d = DAY.d;
    const all = DAY.items || [];
    const base = all.filter((x) => mode === "lu" ? x.lu : true);
    const counts = new Map();
    base.forEach((x) => (x.grp || []).forEach((g) => counts.set(g, (counts.get(g) || 0) + 1)));
    const groups = [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
    if (grp && !counts.has(grp)) grp = "";
    const list = base.filter((x) => !grp || (x.grp || []).includes(grp));
    const lu = all.filter((x) => x.lu).length;
    const date = (s) => `${s.slice(0, 4)}/${s.slice(4, 6)}/${s.slice(6)}`;
    v.innerHTML = `<div class="hot">
      <div class="hot-head">
        <div><h2>強勢族群</h2><p class="hint">漲停 ${lu} 檔 · 漲幅 ≥ 8% 共 ${all.length} 檔 · 點族群標籤篩選 · 點個股看月營收與股價</p></div>
        <div class="hot-ctl">
          <select id="hotDate" aria-label="日期">${IDX.dates.map((x) => `<option value="${x}" ${x === d ? "selected" : ""}>${date(x)}</option>`).join("")}</select>
          <div class="seg" role="group" aria-label="篩選">
            <button data-mode="lu" class="${mode === "lu" ? "on" : ""}">漲停</button>
            <button data-mode="all" class="${mode === "all" ? "on" : ""}">漲幅 ≥ 8%</button>
          </div>
        </div>
      </div>
      <div class="grp-chips"><button data-grp="" class="${grp ? "" : "on"}">全部 <b>${base.length}</b></button>${groups.map(([g, n]) => `<button data-grp="${esc(g)}" class="${g === grp ? "on" : ""}"><i aria-hidden="true">${grpIcon(g)}</i>${esc(g)} <b>${n}</b></button>`).join("")}</div>
      ${list.length ? `<div class="table-wrap"><table class="hot-tbl"><thead><tr>
        <th>所</th><th class="l">代號 名稱</th><th class="l">族群</th><th>漲幅</th><th>收盤</th><th>量(張)</th><th>外資</th><th>投信</th><th>自營</th><th class="l ai">可能受惠題材</th>
      </tr></thead><tbody>${list.map(row).join("")}</tbody></table></div>` : '<p class="empty">這天沒有符合條件的個股。</p>'}
      <p class="hint">「可能受惠題材」${DAY.ai ? "由 Gemini 依近期新聞摘要" : "由近 7 天新聞標題自動擷取"}，點「新聞 ↗」看原文；僅供參考，非投資建議。　資料更新於 ${esc(DAY.updated || "")}</p>
    </div>`;
  }
  function row(x) {
    const inst = x.inst || [null, null, null];
    return `<tr data-rev="${x.c}" data-m="${esc(x.m)}">
      <td><span class="mk ${x.m === "上櫃" ? "otc" : ""}">${x.m === "上櫃" ? "櫃" : "市"}</span></td>
      <td class="l name"><b>${x.c}</b> ${esc(x.n)}${x.lu ? '<span class="tag lu">漲停</span>' : ""}${chipTags(x.c)}</td>
      <td class="l grp">${(x.grp || []).map((g) => `<span class="g"><i aria-hidden="true">${grpIcon(g)}</i>${esc(g)}</span>`).join("")}</td>
      <td class="up b">+${x.pct.toFixed(2)}%</td>
      <td class="up" data-l="收盤">${fmtN(x.close, x.close < 100 ? 2 : 1)}</td>
      <td data-l="量(張)">${fmtN(x.vol)}</td>
      ${inst.map((n, k) => `<td class="${sgnCls(n)}" data-l="${["外資", "投信", "自營"][k]}">${n == null ? "–" : (n > 0 ? "+" : "") + fmtN(n)}</td>`).join("")}
      <td class="l ai">${aiCell(x)}</td>
    </tr>`;
  }

  // 理由欄：一句話講受惠題材＋今日走勢；原始新聞收成一個小連結
  function aiCell(x) {
    const th = x.reason || themeOf(x);
    const g = (x.grp || []).filter((k) => !/業$/.test(k));
    const head = th ? esc(th) : g.length ? `${esc(g.join("、"))}族群走強` : '<span class="muted">近期無明確題材新聞</span>';
    const n = luStreak(x);
    const move = x.lu ? (n >= 2 ? `連 ${n} 日漲停` : "今日漲停") : `今日上漲 ${x.pct.toFixed(2)}%`;
    const nw = (x.news || [])[0];
    const link = nw ? `<a class="nw" href="${esc(nw[2])}" target="_blank" rel="noopener" title="${esc(nw[0])}（${esc(nw[1])}）">新聞 ${esc(nw[3])} ↗</a>` : "";
    return `<div class="why"><b>${head}</b><small><span class="mv${n >= 2 ? " hot" : ""}">${move}</span>${x.event ? `・${esc(x.event)}` : ""}${link ? `・${link}` : ""}</small></div>`;
  }

  document.addEventListener("click", (e) => {
    if (e.target.closest("a.nw")) { e.stopPropagation(); return; }
    if (!e.target.closest("#hotView")) return;
    const m = e.target.closest("[data-mode]"); if (m) { mode = m.dataset.mode; store.set("mode", mode); grp = ""; draw(); return; }
    const g = e.target.closest("[data-grp]"); if (g) { grp = g.dataset.grp; draw(); return; }
  });
  document.addEventListener("change", (e) => { if (e.target.id === "hotDate") { curDate = e.target.value; grp = ""; show(); } });

  // ======================= 月營收圖表 =======================
  document.addEventListener("click", (e) => {
    const t = e.target.closest("[data-rev]"); if (!t) return;
    e.preventDefault();
    openRev(t.dataset.rev, t.dataset.m || "");
  });

  let REV = null, PRICE = null, revTab = "rev", RCODE = "";
  async function openRev(code, market) {
    RCODE = code;
    const dlg = $("#revDlg");
    const it = (DAY?.items || []).find((x) => x.c === code);
    const r = window.CT?.byCode.get(code);
    const name = it?.n || r?.name || "";
    $("#revTitle").innerHTML = `<b>${code}</b> ${esc(name)}`;
    const close = it?.close ?? r?.price, pct = it?.pct;
    $("#revSub").innerHTML = `${close != null ? `<span class="px ${sgnCls(pct)}">${fmtN(close, close < 100 ? 2 : 1)}</span>` : ""}${pct != null ? `<span class="${sgnCls(pct)}">${sgnTxt(pct, 2)}%</span>` : ""}
      <span class="muted">${esc(it?.m || r?.market || market || "")} · ${esc(it?.ind || r?.ind || "")}</span>`;
    $("#revBody").innerHTML = '<p class="hint">載入中…</p>';
    if (!dlg.open) dlg.showModal();
    REV = null; PRICE = null;
    try { REV = await getJSON(`data/rev/${code}.json`); } catch { REV = null; }
    try { PRICE = await getJSON(`data/price/${code}.json`); } catch { PRICE = null; }
    drawRev();
  }
  function drawRev() {
    const b = $("#revBody");
    const tabs = [["rev", "月營收"], ["mom", "月增率"], ["yoy", "年增率"], ["chip", "籌碼"]];
    const tabHtml = `<div class="seg rev-tabs">${tabs.map(([k, t]) => `<button data-rt="${k}" class="${revTab === k ? "on" : ""}">${t}</button>`).join("")}</div>`;
    if (revTab === "chip") { b.innerHTML = tabHtml + chipView(RCODE); bindChip(); return; }
    if (!REV || !REV.m?.length) { b.innerHTML = tabHtml + '<p class="empty">尚無月營收資料（資料每月 10 日前陸續更新）。</p>'; return; }
    b.innerHTML = `${tabHtml}
      <div class="rev-legend"><span class="lg bar"></span>${revTab === "rev" ? "營收（億元）" : revTab === "mom" ? "月增率 %" : "年增率 %"}${PRICE ? '<span class="lg line"></span>股價（月收盤）' : ""}</div>
      <div class="rev-chart">${chart()}<div class="rev-tip" hidden></div><div class="rev-xl" hidden></div></div>
      <div class="rev-tbl-wrap"><table class="rev-tbl"><thead><tr><th class="l">日期</th><th>月營收<small>(億元)</small></th><th>MoM<small>(%)</small></th><th>YoY<small>(%)</small></th><th>累計 YoY<small>(%)</small></th></tr></thead><tbody>
      ${[...REV.m].reverse().map(([ym, v, mom, yoy, cum]) => `<tr><td class="l">${ym.slice(0, 4)}/${ym.slice(4)}</td><td>${fmtN(v, 2)}</td><td class="${sgnCls(mom)}">${sgnTxt(mom)}</td><td class="${sgnCls(yoy)}">${sgnTxt(yoy)}</td><td class="${sgnCls(cum)}">${sgnTxt(cum)}</td></tr>`).join("")}
      </tbody></table></div>
      <p class="hint">資料來源：公開資訊觀測站月營收彙總表、Yahoo 財經月收盤價。</p>`;
    hoverAt(GEO.n - 1);
  }
  let GEO = null;
  function hoverAt(i) {
    const box = $("#revBody .rev-chart"); if (!box || !GEO) return;
    i = Math.max(0, Math.min(GEO.n - 1, i));
    const r = GEO.rows[i], cx = GEO.x(i) + GEO.bw / 2;
    const ln = box.querySelector(".cur"); if (ln) { ln.setAttribute("x1", cx); ln.setAttribute("x2", cx); ln.style.display = ""; }
    const v = GEO.vals[i], p = GEO.pm?.get(r[0]);
    const lab = revTab === "rev" ? "月營收" : revTab === "mom" ? "月增率" : "年增率";
    const val = v == null ? "–" : revTab === "rev" ? `${fmtN(v, 2)} 億元` : `${sgnTxt(v)}%`;
    const tip = box.querySelector(".rev-tip");
    tip.innerHTML = `<b>${r[0].slice(0, 4)}/${r[0].slice(4)}</b><span>${lab}</span><em>${val}</em>${GEO.pm ? `<span>股價</span><em>${p == null ? "–" : fmtN(p, p < 100 ? 2 : 1)}</em>` : ""}`;
    tip.hidden = false;
    const xl = box.querySelector(".rev-xl");
    xl.textContent = `${r[0].slice(0, 4)}/${r[0].slice(4)}`; xl.hidden = false;
    const pct = (cx / GEO.W) * 100;
    xl.style.left = `${Math.min(88, Math.max(12, pct))}%`;
    tip.style.left = pct < 50 ? "auto" : "12%"; tip.style.right = pct < 50 ? "12%" : "auto";
  }
  function onMove(e) {
    const svg = e.target.closest?.("#revBody .rev-chart svg"); if (!svg || !GEO) return;
    const rc = svg.getBoundingClientRect();
    const px = ((e.touches ? e.touches[0].clientX : e.clientX) - rc.left) * GEO.W / rc.width;
    hoverAt(Math.floor((px - GEO.P.l) / GEO.bw));
  }
  document.addEventListener("pointermove", onMove);
  document.addEventListener("pointerdown", onMove);
  document.addEventListener("touchmove", onMove, { passive: true });
  document.addEventListener("click", (e) => { const t = e.target.closest("[data-rt]"); if (t) { revTab = t.dataset.rt; drawRev(); } });

  function chart() {
    const rows = REV.m.slice(-60);
    const sm = innerWidth < 600, W = sm ? 420 : 720, H = sm ? 260 : 300, P = { l: sm ? 34 : 52, r: sm ? 38 : 56, t: 22, b: 26 };
    const n = rows.length, bw = (W - P.l - P.r) / n;
    const idx = revTab === "rev" ? 1 : revTab === "mom" ? 2 : 3;
    const vals = rows.map((r) => r[idx]);
    const nums = vals.filter((x) => x != null);
    let lo = revTab === "rev" ? 0 : Math.min(0, ...nums), hi = Math.max(...nums, revTab === "rev" ? 1 : 0);
    if (revTab !== "rev") { const m = Math.max(Math.abs(lo), Math.abs(hi)) || 1; lo = Math.max(lo, -m); hi = m; lo = Math.min(lo, 0); }
    const pad = (hi - lo) * 0.08; hi += pad; if (revTab !== "rev") lo -= pad;
    const y = (v) => P.t + (hi - v) * (H - P.t - P.b) / (hi - lo || 1);
    const x = (i) => P.l + i * bw;
    const maxI = revTab === "rev" ? vals.indexOf(Math.max(...nums)) : -1;
    let s = "";
    for (let k = 0; k <= 4; k++) { const v = lo + (hi - lo) * k / 4; s += `<line class="gl" x1="${P.l}" x2="${W - P.r}" y1="${y(v)}" y2="${y(v)}"/><text class="ax" x="${P.l - 6}" y="${y(v) + 4}" text-anchor="end">${v.toFixed(revTab === "rev" ? (hi < 20 ? 1 : 0) : 0)}</text>`; }
    const z = y(Math.max(lo, 0));
    rows.forEach((r, i) => {
      const v = vals[i]; if (v == null) return;
      const top = Math.min(y(v), z), h = Math.max(1, Math.abs(y(v) - z));
      const cls = revTab === "rev" ? "rb" : v >= 0 ? "rb pos" : "rb neg";
      s += `<rect class="${cls}" x="${(x(i) + bw * 0.12).toFixed(1)}" y="${top.toFixed(1)}" width="${(bw * 0.76).toFixed(1)}" height="${h.toFixed(1)}"/>`;
      if (r[0].endsWith("01")) s += `<text class="ax" x="${x(i) + bw / 2}" y="${H - 8}" text-anchor="start">${r[0].slice(0, 4)}</text>`;
    });
    if (maxI >= 0) { const cx = x(maxI) + bw / 2, cy = y(vals[maxI]); s += `<g class="maxtag"><rect x="${cx - 17}" y="${cy - 22}" width="34" height="16" rx="3"/><text x="${cx}" y="${cy - 10}" text-anchor="middle">最高</text></g>`; }
    const pm = PRICE?.m?.length ? new Map(PRICE.m) : null;
    GEO = { rows, vals, n, bw, W, H, P, x, pm };
    if (pm) {
      const pts = rows.map((r, i) => [i, pm.get(r[0])]).filter((p) => p[1] != null);
      if (pts.length > 1) {
        const pv = pts.map((p) => p[1]); let plo = Math.min(...pv), phi = Math.max(...pv); const pp = (phi - plo) * 0.1 || 1; plo = Math.max(0, plo - pp); phi += pp * 1.6;
        const py = (v) => P.t + (phi - v) * (H - P.t - P.b) / (phi - plo);
        s += `<path class="pl" d="${pts.map((p, j) => (j ? "L" : "M") + (x(p[0]) + bw / 2).toFixed(1) + " " + py(p[1]).toFixed(1)).join("")}"/>`;
        for (let k = 0; k <= 4; k++) { const v = plo + (phi - plo) * k / 4; s += `<text class="ax" x="${W - P.r + 6}" y="${py(v) + 4}">${v.toFixed(v < 100 ? 1 : 0)}</text>`; }
      }
    }
    s += `<line class="cur" x1="0" x2="0" y1="${P.t - 6}" y2="${H - P.b}" style="display:none"/><rect class="hit" x="${P.l}" y="0" width="${W - P.l - P.r}" height="${H}"/>`;
    return `<svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="近五年月營收與股價">${s}</svg>`;
  }
  // ---------------- 籌碼分頁（集保每週大戶／散戶持股） ----------------
  let CG = null;
  function chipView(code) {
    const S = window.CT?.chip?.series(code);
    if (!S || S.pts.length < 2) return '<p class="empty">這檔沒有集保籌碼資料（籌碼資料每週六更新，僅收錄上市櫃普通股）。</p>';
    const P = S.pts, L = P[P.length - 1], F0 = P[P.length - 2];
    const dl = (k, d = 2) => { const v = L[k] - F0[k]; return `<em class="${sgnCls(v)}">${sgnTxt(v, d)}</em>`; };
    const sm = innerWidth < 600, W = sm ? 420 : 720, H = sm ? 240 : 270, M = { l: sm ? 34 : 44, r: sm ? 40 : 54, t: 18, b: 26 };
    const n = P.length, bw = (W - M.l - M.r) / n, x = (i) => M.l + i * bw + bw / 2;
    // 三條線畫「相對第一週的變化（百分點）」，各自的增減趨勢才看得出來；實際比例見上方與游標資訊框
    const base = { b400: P.find((p) => p.b400 != null)?.b400, b1000: P.find((p) => p.b1000 != null)?.b1000, rPct: P.find((p) => p.rPct != null)?.rPct };
    const rel = (k) => (p) => (p[k] == null || base[k] == null ? null : p[k] - base[k]);
    const vs = P.flatMap((p) => ["b400", "b1000", "rPct"].map((k) => rel(k)(p))).filter((v) => v != null).concat(0);
    let lo = Math.min(...vs), hi = Math.max(...vs); const pad = (hi - lo) * 0.12 || 0.5; lo -= pad; hi += pad;
    const y = (v) => M.t + ((hi - v) * (H - M.t - M.b)) / (hi - lo);
    const pv = P.map((p) => p.p).filter((v) => v != null);
    let plo = Math.min(...pv), phi = Math.max(...pv); const pp = (phi - plo) * 0.12 || 1; plo -= pp; phi += pp;
    const py = (v) => M.t + ((phi - v) * (H - M.t - M.b)) / (phi - plo);
    const line = (k, cls, f = y) => { const g = f === y ? rel(k) : (p) => p[k]; const pts = P.map((p, i) => [i, g(p)]).filter((q) => q[1] != null); return pts.length > 1 ? `<path class="${cls}" d="${pts.map(([i, v], j) => (j ? "L" : "M") + x(i).toFixed(1) + " " + f(v).toFixed(1)).join("")}"/>` : ""; };
    let s = "";
    for (let k = 0; k <= 4; k++) { const v = lo + ((hi - lo) * k) / 4; s += `<line class="gl" x1="${M.l}" x2="${W - M.r}" y1="${y(v)}" y2="${y(v)}"/><text class="ax" x="${M.l - 6}" y="${y(v) + 4}" text-anchor="end">${v > 0.005 ? "+" : ""}${Math.abs(v) < 0.005 ? "0" : v.toFixed(hi - lo < 10 ? 1 : 0)}</text>`; }
    s += `<line class="zero" x1="${M.l}" x2="${W - M.r}" y1="${y(0)}" y2="${y(0)}"/>`;
    if (pv.length > 1) for (let k = 0; k <= 4; k++) { const v = plo + ((phi - plo) * k) / 4; s += `<text class="ax" x="${W - M.r + 6}" y="${py(v) + 4}">${v.toFixed(v < 100 ? 1 : 0)}</text>`; }
    const step = Math.max(1, Math.ceil(n / (sm ? 5 : 8)));
    P.forEach((p, i) => { if ((i % step === 0 && n - 1 - i >= step / 2) || i === n - 1) s += `<text class="ax" x="${x(i)}" y="${H - 8}" text-anchor="middle">${+p.d.slice(4, 6)}/${+p.d.slice(6)}</text>`; });
    s += (pv.length > 1 ? line("p", "cp-px", py) : "") + line("rPct", "cp-r") + line("b1000", "cp-b1") + line("b400", "cp-b4");
    s += `<line class="cur" x1="0" x2="0" y1="${M.t - 6}" y2="${H - M.b}" style="display:none"/><rect class="hit" x="${M.l}" y="0" width="${W - M.l - M.r}" height="${H}"/>`;
    CG = { P, W, M, bw, n, x, rl: S.retailLabel };
    return `<div class="chip-kpi">
        <span>&gt;400 張大戶 <b>${fmtN(L.b400, 2)}%</b>${dl("b400")}</span>
        <span>&gt;1000 張大戶 <b>${fmtN(L.b1000, 2)}%</b>${dl("b1000")}</span>
        <span>散戶（${esc(S.retailLabel)}） <b>${fmtN(L.rPct, 2)}%</b>${dl("rPct")}</span>
        <span class="muted">大戶連增 ${S.su400}｜${S.su1000} 週・散戶連減 ${S.sdR} 週</span></div>
      <div class="rev-legend"><span class="lg cl4"></span>&gt;400 張<span class="lg cl1"></span>&gt;1000 張<span class="lg clr"></span>散戶<span class="muted">（持股比例較 ${+P[0].d.slice(4, 6)}/${+P[0].d.slice(6)} 增減，百分點）</span><span class="lg line"></span>股價（週收盤，右軸）</div>
      <div class="chip-chart"><svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="大戶與散戶持股走勢">${s}</svg><div class="rev-tip" hidden></div><div class="rev-xl" hidden></div></div>
      <h4 class="chip-h">每週籌碼明細<small>紅＝較前一週增加、綠＝減少</small></h4>
      ${window.CT.chip.table(code)}
      <p class="hint">資料來源：集保結算所股權分散表（每週）。<a href="https://norway.twsthr.info/StockHolders.aspx?stock=${code}" target="_blank" rel="noopener">神秘金字塔 ↗</a></p>`;
  }
  function bindChip() {
    const box = $("#revBody .chip-chart"); if (!box || !CG) return;
    const svg = box.querySelector("svg"), tip = box.querySelector(".rev-tip"), xl = box.querySelector(".rev-xl"), ln = svg.querySelector(".cur");
    const at = (i) => {
      i = Math.max(0, Math.min(CG.n - 1, i));
      const p = CG.P[i], cx = CG.x(i), d = `${p.d.slice(0, 4)}/${p.d.slice(4, 6)}/${p.d.slice(6)}`;
      ln.setAttribute("x1", cx); ln.setAttribute("x2", cx); ln.style.display = "";
      tip.innerHTML = `<b>${d}</b><span>&gt;400 張</span><em>${fmtN(p.b400, 2)}%</em><span>&gt;1000 張</span><em>${fmtN(p.b1000, 2)}%</em><span>散戶</span><em>${fmtN(p.rPct, 2)}%</em><span>股價</span><em>${p.p == null ? "–" : fmtN(p.p, p.p < 100 ? 2 : 1)}</em>`;
      tip.hidden = false;
      const pct = (cx / CG.W) * 100;
      xl.textContent = `${+p.d.slice(4, 6)}/${+p.d.slice(6)}`; xl.hidden = false; xl.style.left = `${Math.min(92, Math.max(8, pct))}%`;
      tip.style.left = pct < 50 ? "auto" : "12%"; tip.style.right = pct < 50 ? "10%" : "auto";
    };
    const move = (e) => { const rc = svg.getBoundingClientRect(); at(Math.floor((((e.touches ? e.touches[0].clientX : e.clientX) - rc.left) * CG.W / rc.width - CG.M.l) / CG.bw)); };
    svg.addEventListener("pointermove", move); svg.addEventListener("pointerdown", move);
    at(CG.n - 1);
  }

  $("#revX")?.addEventListener("click", () => $("#revDlg").close());
  $("#revDlg")?.addEventListener("click", (e) => { if (e.target.id === "revDlg") e.target.close(); });
})();
