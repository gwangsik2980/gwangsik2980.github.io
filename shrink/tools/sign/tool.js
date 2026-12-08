// 도구: 서명·도장 — 서명을 그리거나 도장 사진을 넣고 PDF 위에 붙이기
// 이 도구는 core/ 만 쓰고 다른 도구 파일은 부르지 않는다
import { baseOf, scoped } from "../../core/util.js";
import { decodeBlob, fitSize, drawTo } from "../../core/image.js";
import { loadPdfJs, loadLibPdf } from "../../core/pdf.js";
import { save } from "../../core/save.js";
import { bindPick } from "../../core/files.js";
import { statusLine } from "../../core/ui.js";

const HTML = `
    <p class="tlead">서명을 그리거나 도장 사진을 넣고, PDF 위 원하는 곳을 눌러 붙입니다.</p>
    <section class="card">
      <label class="drop small" for="sPick"><b>PDF 넣기</b><span>서명할 PDF 한 개</span></label>
      <input type="file" id="sPick" accept=".pdf,application/pdf">
    </section>
    <section class="card">
      <div class="label">서명·도장</div>
      <div class="pad-wrap"><canvas id="pad"></canvas><span class="pad-hint" id="padHint">여기에 손가락이나 마우스로 서명</span></div>
      <div class="actions" style="margin-top:10px">
        <button class="btn" id="padClear">지우기</button>
        <button class="btn" id="padSave">이 서명 기억</button>
        <label class="btn" for="stampPick">도장 사진 넣기</label>
        <input type="file" id="stampPick" accept="image/*">
      </div>
      <div class="sigs" id="sigs"></div>
      <div class="hint">고른 서명이 흰 테두리로 표시돼요. 도장 사진의 흰 바탕은 자동으로 투명하게 바꿉니다. ‘기억’한 서명은 이 기기에만 저장돼요.</div>
    </section>
    <section class="card" id="sStageCard" hidden>
      <div class="pager"><button class="btn" id="sPrev">이전</button><span id="sPg"></span><button class="btn" id="sNext">다음</button></div>
      <div class="stage" id="stage"><canvas id="sCanvas"></canvas><div class="layer" id="layer"></div></div>
      <div class="hint">쪽을 누르면 고른 서명이 그 자리에 붙어요. 끌어서 옮기고, 오른쪽 아래 모서리로 크기 조절, × 로 지우기.</div>
      <div class="actions"><button class="btn white" id="sSave" disabled>서명한 PDF 저장</button></div>
      <div class="status" id="sStatus"></div>
    </section>`;

function trimCanvas(c){
  const g = c.getContext("2d"), d = g.getImageData(0, 0, c.width, c.height).data;
  let x0 = c.width, y0 = c.height, x1 = -1, y1 = -1;
  for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) if (d[(y * c.width + x) * 4 + 3] > 8){
    if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
  }
  if (x1 < 0) return null;
  const m = 4, w = x1 - x0 + 1 + m * 2, h = y1 - y0 + 1 + m * 2, o = document.createElement("canvas");
  o.width = w; o.height = h; o.getContext("2d").drawImage(c, x0 - m, y0 - m, w, h, 0, 0, w, h);
  return o;
}

let api = null;   // 탭을 다시 열 때 쓰는 onShow

function mount(root){
  root.innerHTML = HTML;
  const $ = scoped(root);
  const S = {pj: null, bytes: null, name: "", page: 1, n: 0, places: [], sigs: [], active: null, padDirty: false};
  let seq = 0;
  const sStatus = statusLine($("#sStatus"));
  const pad = $("#pad"), pctx = pad.getContext("2d");

  function padFit(){
    const r = pad.getBoundingClientRect(); if (!r.width) return;
    const dpr = Math.min(3, window.devicePixelRatio || 1);
    if (pad.width === Math.round(r.width * dpr)) return;
    pad.width = Math.round(r.width * dpr); pad.height = Math.round(r.height * dpr); S.padDirty = false; $("#padHint").hidden = false;
  }
  let drawing = null;
  pad.addEventListener("pointerdown", e => {
    padFit(); pad.setPointerCapture(e.pointerId);
    const r = pad.getBoundingClientRect(), k = pad.width / r.width;
    drawing = {k, x: (e.clientX - r.left) * k, y: (e.clientY - r.top) * k};
    pctx.lineCap = pctx.lineJoin = "round"; pctx.strokeStyle = "#111"; pctx.lineWidth = 2.6 * k;
    pctx.beginPath(); pctx.arc(drawing.x, drawing.y, pctx.lineWidth / 2, 0, 7); pctx.fillStyle = "#111"; pctx.fill();
    S.padDirty = true; S.active = "pad"; $("#padHint").hidden = true; sigRender();
  });
  pad.addEventListener("pointermove", e => {
    if (!drawing) return;
    const r = pad.getBoundingClientRect(), x = (e.clientX - r.left) * drawing.k, y = (e.clientY - r.top) * drawing.k;
    pctx.beginPath(); pctx.moveTo(drawing.x, drawing.y); pctx.lineTo(x, y); pctx.stroke();
    drawing.x = x; drawing.y = y;
  });
  ["pointerup","pointercancel"].forEach(t => pad.addEventListener(t, () => drawing = null));
  function padClear(){ pctx.clearRect(0, 0, pad.width, pad.height); S.padDirty = false; $("#padHint").hidden = false; }
  $("#padClear").onclick = () => { padClear(); if (S.active === "pad") S.active = null; sigRender(); };

  function addSig(c, saved){
    const sig = {id: ++seq, url: c.toDataURL("image/png"), ar: c.width / c.height, saved};
    S.sigs.push(sig); S.active = sig.id; sigRender(); return sig;
  }
  function padToSig(){
    if (!S.padDirty) return null;
    const t = trimCanvas(pad); if (!t) return null;
    const sig = addSig(t, false); padClear(); return sig;
  }
  $("#padSave").onclick = () => {
    const sig = S.padDirty ? padToSig() : S.sigs.find(s => s.id === S.active);
    if (!sig){ sStatus("먼저 서명을 그려 주세요"); return; }
    sig.saved = true; sigPersist(); sigRender(); sStatus("서명을 이 기기에 기억했어요");
  };
  bindPick($("#stampPick"), async ([f]) => {
    if (!f) return;
    try {
      const bmp = await decodeBlob(f), [w, h] = fitSize(bmp.width, bmp.height, 700);
      const c = drawTo(bmp, w, h, false), g = c.getContext("2d"), id = g.getImageData(0, 0, w, h), d = id.data;
      for (let i = 0; i < d.length; i += 4){        // 흰 바탕 → 투명
        const m = Math.min(d[i], d[i+1], d[i+2]);
        if (m > 225) d[i+3] = 0; else if (m > 190) d[i+3] = Math.round(d[i+3] * (225 - m) / 35);
      }
      g.putImageData(id, 0, 0);
      addSig(trimCanvas(c) || c, false); sStatus("도장을 넣었어요. PDF 위를 눌러 붙이세요");
    } catch(err){ sStatus("사진을 열지 못했어요"); }
  });
  function sigPersist(){
    try { localStorage.setItem("gwang-sigs", JSON.stringify(S.sigs.filter(s => s.saved).slice(-6).map(s => ({url: s.url, ar: s.ar})))); } catch(e){}
  }
  function sigRender(){
    const box = $("#sigs"); box.innerHTML = "";
    for (const s of S.sigs){
      const el = document.createElement("div"); el.className = "sig" + (S.active === s.id ? " on" : "");
      el.innerHTML = `<img alt="서명"><button class="del" title="지우기">×</button>`;
      el.querySelector("img").src = s.url;
      el.onclick = e => {
        if (e.target.classList.contains("del")){ S.sigs.splice(S.sigs.indexOf(s), 1); if (S.active === s.id) S.active = null; sigPersist(); }
        else S.active = s.id;
        sigRender();
      };
      box.appendChild(el);
    }
  }
  try { (JSON.parse(localStorage.getItem("gwang-sigs") || "[]")).forEach(s => S.sigs.push({id: ++seq, url: s.url, ar: s.ar, saved: true})); } catch(e){}
  if (S.sigs.length) S.active = S.sigs[S.sigs.length - 1].id;
  sigRender();

  bindPick($("#sPick"), async ([f]) => {
    if (!f) return;
    try {
      await loadPdfJs();
      const bytes = new Uint8Array(await f.arrayBuffer());
      await loadLibPdf(bytes);
      if (S.pj) S.pj.destroy();
      S.pj = await pdfjsLib.getDocument({data: bytes.slice()}).promise;
      Object.assign(S, {bytes, name: f.name, page: 1, n: S.pj.numPages, places: []});
      $("#sStageCard").hidden = false; sStatus(""); await sDraw();
    } catch(err){ sStatus("PDF를 열지 못했어요: " + (err.message || "")); $("#sStageCard").hidden = false; }
  });
  let sDrawing = 0;
  async function sDraw(){
    if (!S.pj) return;
    const my = ++sDrawing;
    $("#sPg").textContent = `${S.page} / ${S.n}`;
    const pg = await S.pj.getPage(S.page);
    const stage = $("#stage"), cw = stage.parentNode.clientWidth - 36 || 300;
    const vp0 = pg.getViewport({scale: 1});
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const vp = pg.getViewport({scale: cw / vp0.width * dpr});
    const c = document.createElement("canvas"); c.width = vp.width; c.height = vp.height;
    await pg.render({canvasContext: c.getContext("2d"), viewport: vp}).promise;
    if (my !== sDrawing) return;
    const old = $("#sCanvas"); c.id = "sCanvas"; old.replaceWith(c);
    sLayer();
    $("#sSave").disabled = !S.places.length;
  }
  function sLayer(){
    const L = $("#layer"); L.innerHTML = "";
    for (const p of S.places.filter(p => p.page === S.page)){
      const sig = S.sigs.find(s => s.id === p.sig) || p.sigObj;
      const el = document.createElement("div"); el.className = "placed";
      Object.assign(el.style, {left: p.x * 100 + "%", top: p.y * 100 + "%", width: p.w * 100 + "%", height: p.h * 100 + "%"});
      el.innerHTML = `<img alt=""><span class="rs"></span><button class="rm">×</button>`;
      el.querySelector("img").src = sig.url;
      el.querySelector(".rm").onclick = ev => { ev.stopPropagation(); S.places.splice(S.places.indexOf(p), 1); sLayer(); $("#sSave").disabled = !S.places.length; };
      el.addEventListener("pointerdown", ev => {
        if (ev.target.classList.contains("rm")) return;
        ev.preventDefault(); ev.stopPropagation(); el.setPointerCapture(ev.pointerId);
        const r = L.getBoundingClientRect(), resize = ev.target.classList.contains("rs");
        const st = {x: ev.clientX, y: ev.clientY, p: {...p}};
        const mv = e2 => {
          const dx = (e2.clientX - st.x) / r.width, dy = (e2.clientY - st.y) / r.height;
          if (resize){
            p.w = Math.max(.03, Math.min(1 - p.x, st.p.w + dx)); p.h = p.w * r.width / sig.ar / r.height;
          } else {
            p.x = Math.max(0, Math.min(1 - p.w, st.p.x + dx)); p.y = Math.max(0, Math.min(1 - p.h, st.p.y + dy));
          }
          Object.assign(el.style, {left: p.x * 100 + "%", top: p.y * 100 + "%", width: p.w * 100 + "%", height: p.h * 100 + "%"});
        };
        const up = () => { el.removeEventListener("pointermove", mv); el.removeEventListener("pointerup", up); el.removeEventListener("pointercancel", up); };
        el.addEventListener("pointermove", mv); el.addEventListener("pointerup", up); el.addEventListener("pointercancel", up);
      });
      L.appendChild(el);
    }
  }
  $("#layer").addEventListener("click", e => {
    if (e.target !== $("#layer")) return;
    let sig = S.active === "pad" || (S.padDirty && !S.active) ? padToSig() : S.sigs.find(s => s.id === S.active);
    if (!sig && S.padDirty) sig = padToSig();
    if (!sig){ sStatus("먼저 위에서 서명을 그리거나 고르세요"); return; }
    const r = e.currentTarget.getBoundingClientRect();
    const w = .26, h = w * r.width / sig.ar / r.height;
    const fx = (e.clientX - r.left) / r.width, fy = (e.clientY - r.top) / r.height;
    S.places.push({page: S.page, sig: sig.id, sigObj: sig, x: Math.max(0, Math.min(1 - w, fx - w / 2)), y: Math.max(0, Math.min(1 - h, fy - h / 2)), w, h});
    sStatus(""); sLayer(); $("#sSave").disabled = false;
  });
  $("#sPrev").onclick = () => { if (S.page > 1){ S.page--; sDraw(); } };
  $("#sNext").onclick = () => { if (S.page < S.n){ S.page++; sDraw(); } };
  $("#sSave").onclick = async () => {
    $("#sSave").disabled = true; sStatus("저장 중…");
    try {
      const doc = await loadLibPdf(S.bytes), cache = new Map();
      for (const p of S.places){
        const sig = p.sigObj;
        if (!cache.has(sig)) cache.set(sig, await doc.embedPng(sig.url));
        const vp = (await S.pj.getPage(p.page)).getViewport({scale: 1});
        const [ax, ay] = vp.convertToPdfPoint(p.x * vp.width, p.y * vp.height);
        const [bx, by] = vp.convertToPdfPoint((p.x + p.w) * vp.width, (p.y + p.h) * vp.height);
        const rot = (vp.rotation || 0) % 360;
        const opt = {x: Math.min(ax, bx), y: Math.min(ay, by), width: Math.abs(bx - ax), height: Math.abs(by - ay)};
        if (rot === 90 || rot === 270){ [opt.width, opt.height] = [opt.height, opt.width]; }
        if (rot === 90){ opt.x = Math.max(ax, bx); opt.rotate = PDFLib.degrees(90); opt.y = Math.min(ay, by); }
        else if (rot === 180){ opt.x = Math.max(ax, bx); opt.y = Math.max(ay, by); opt.rotate = PDFLib.degrees(180); }
        else if (rot === 270){ opt.x = Math.min(ax, bx); opt.y = Math.max(ay, by); opt.rotate = PDFLib.degrees(270); }
        doc.getPage(p.page - 1).drawImage(cache.get(sig), opt);
      }
      save(new Blob([await doc.save({useObjectStreams: true})], {type: "application/pdf"}), baseOf(S.name) + "_서명.pdf");
      sStatus("저장했어요");
    } catch(err){ console.error(err); sStatus("저장하지 못했어요: " + (err.message || "")); }
    $("#sSave").disabled = !S.places.length;
  };
  window.addEventListener("resize", () => { if (!root.hidden){ padFit(); if (S.pj) sDraw(); } });

  api = { onShow(){ setTimeout(() => { padFit(); if (S.pj) sDraw(); }, 0); } };
}

export default { mount, onShow: () => api && api.onShow() };
