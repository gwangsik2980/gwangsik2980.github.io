// 도구: PDF 편집 — 합치기·순서·회전·빼기·고른 쪽만·쪽별 ZIP
// 이 도구는 core/ 만 쓰고 다른 도구 파일은 부르지 않는다
import { tick, today, baseOf, moveIn, scoped } from "../../core/util.js";
import { freeCanvas } from "../../core/image.js";
import { loadPdfJs, loadLibPdf } from "../../core/pdf.js";
import { save } from "../../core/save.js";
import { bindPick } from "../../core/files.js";
import { statusLine } from "../../core/ui.js";

const HTML = `
    <p class="tlead">PDF 여러 개를 한 파일로 합치고, 쪽 순서를 바꾸거나 돌리거나 빼고, 필요한 쪽만 따로 저장합니다.</p>
    <section class="card">
      <label class="drop small" for="ePick"><b>PDF 넣기</b><span>여러 개 넣으면 넣은 순서대로 이어 붙어요</span></label>
      <input type="file" id="ePick" multiple accept=".pdf,application/pdf">
    </section>
    <section class="card">
      <div class="label">쪽 <span id="eCount"></span></div>
      <div class="hint" style="margin:0 0 10px">쪽을 누르면 선택돼요. ‹ › 로 순서, ↻ 로 회전, × 로 빼기.</div>
      <div class="grid" id="eGrid"><div class="empty">아직 넣은 PDF가 없어요</div></div>
      <div class="actions">
        <button class="btn white" id="eSave" disabled>전체를 한 PDF로 저장</button>
        <button class="btn" id="eSaveSel" disabled>고른 쪽만 저장</button>
        <button class="btn" id="eSplit" disabled>쪽마다 나눠 저장(ZIP)</button>
      </div>
      <div class="actions" style="margin-top:8px">
        <button class="btn" id="eSelAll" disabled>모두 선택</button>
        <button class="btn" id="eRotSel" disabled>고른 쪽 회전</button>
        <button class="btn" id="eDelSel" disabled>고른 쪽 빼기</button>
        <button class="btn" id="eClear" disabled>비우기</button>
      </div>
      <div class="status" id="eStatus"></div>
    </section>`;

function mount(root){
  root.innerHTML = HTML;
  const $ = scoped(root);
  const E = {srcs: [], pages: []};
  let seq = 0;
  const eStatus = statusLine($("#eStatus"));

  async function eAdd(files){
    try { await loadPdfJs(); } catch(err){ eStatus(err.message); return; }
    for (const f of files){
      eStatus(`${f.name} 여는 중…`);
      try {
        const bytes = new Uint8Array(await f.arrayBuffer());
        await loadLibPdf(bytes);                         // 암호 확인
        const pj = await pdfjsLib.getDocument({data: bytes.slice()}).promise;
        const s = E.srcs.push({name: f.name, bytes, pj}) - 1;
        for (let i = 0; i < pj.numPages; i++) E.pages.push({id: ++seq, s, i, rot: 0, sel: false, thumb: null});
      } catch(err){ eStatus(`${f.name}: 열지 못했어요 (${err.message || "알 수 없는 오류"})`); return eRender(); }
    }
    eStatus(""); eRender(); eThumbs();
  }
  let eThumbBusy = false;
  async function eThumbs(){
    if (eThumbBusy) return; eThumbBusy = true;
    let p;   // 그리는 동안 순서가 바뀌어도 빠짐없이: 매번 아직 안 그린 쪽을 찾음
    while ((p = E.pages.find(x => !x.thumb && !x.fail))){
      try {
        const pg = await E.srcs[p.s].pj.getPage(p.i + 1);
        const vp0 = pg.getViewport({scale: 1}), vp = pg.getViewport({scale: 220 / Math.max(vp0.width, vp0.height)});
        const c = document.createElement("canvas"); c.width = vp.width; c.height = vp.height;
        await pg.render({canvasContext: c.getContext("2d"), viewport: vp}).promise;
        p.thumb = c.toDataURL("image/jpeg", .7); freeCanvas(c);
        const img = root.querySelector(`#eGrid [data-id="${p.id}"] img`); if (img) img.src = p.thumb;
      } catch(e){ p.fail = true; }
    }
    eThumbBusy = false;
  }
  function eRender(){
    const g = $("#eGrid"), n = E.pages.length, ns = E.pages.filter(p => p.sel).length;
    $("#eCount").textContent = n ? `${n}쪽` + (ns ? ` · ${ns}쪽 선택` : "") : "";
    ["#eSave","#eSplit","#eSelAll","#eClear"].forEach(s => $(s).disabled = !n);
    ["#eSaveSel","#eRotSel","#eDelSel"].forEach(s => $(s).disabled = !ns);
    $("#eSelAll").textContent = n && ns === n ? "선택 해제" : "모두 선택";
    if (!n){ g.innerHTML = '<div class="empty">아직 넣은 PDF가 없어요</div>'; return; }
    g.innerHTML = "";
    E.pages.forEach((p, k) => {
      const el = document.createElement("div"); el.className = "th" + (p.sel ? " sel" : ""); el.dataset.id = p.id;
      el.innerHTML = `<span class="chk">${p.sel ? "✓" : ""}</span><div class="im"><img alt=""></div>
        <div class="no"><b>${k + 1}</b><span></span></div>
        <div class="ctl"><button data-a="l" title="앞으로">‹</button><button data-a="r" title="회전">↻</button><button data-a="n" title="뒤로">›</button><button data-a="x" title="빼기">×</button></div>`;
      const img = el.querySelector("img"); if (p.thumb) img.src = p.thumb;
      img.style.transform = `rotate(${p.rot}deg)`;
      const sn = el.querySelector(".no span"); sn.textContent = E.srcs.length > 1 ? `${baseOf(E.srcs[p.s].name)} p${p.i + 1}` : `원래 ${p.i + 1}쪽`; sn.title = E.srcs[p.s].name;
      el.onclick = e => {
        const a = e.target.closest("button") && e.target.closest("button").dataset.a;
        const idx = E.pages.indexOf(p);
        if (a === "l") moveIn(E.pages, idx, -1);
        else if (a === "n") moveIn(E.pages, idx, 1);
        else if (a === "r") p.rot = (p.rot + 90) % 360;
        else if (a === "x") E.pages.splice(idx, 1);
        else p.sel = !p.sel;
        eRender();
      };
      g.appendChild(el);
    });
  }
  async function eBuild(pages){
    const out = await PDFLib.PDFDocument.create(), cache = {};
    let k = 0;
    for (const p of pages){
      if (!cache[p.s]) cache[p.s] = await loadLibPdf(E.srcs[p.s].bytes);
      const [pg] = await out.copyPages(cache[p.s], [p.i]);
      if (p.rot) pg.setRotation(PDFLib.degrees((pg.getRotation().angle + p.rot) % 360));
      out.addPage(pg);
      if (++k % 10 === 0){ eStatus(`만드는 중… ${k}/${pages.length}`); await tick(); }
    }
    return new Blob([await out.save({useObjectStreams: true})], {type: "application/pdf"});
  }
  async function eRun(fn){
    root.querySelectorAll(".actions .btn").forEach(b => b.disabled = true);
    try { await fn(); eStatus("저장했어요"); } catch(err){ console.error(err); eStatus("저장하지 못했어요: " + (err.message || "")); }
    eRender();
  }
  const eName = suf => (E.srcs.length > 1 ? "합친파일_" + today() : baseOf(E.srcs[0].name)) + suf;

  bindPick($("#ePick"), eAdd);
  $("#eSave").onclick = () => eRun(async () => { const b = await eBuild(E.pages); save(b, eName("_편집.pdf")); eStatus(""); });
  $("#eSaveSel").onclick = () => eRun(async () => save(await eBuild(E.pages.filter(p => p.sel)), eName("_고른쪽.pdf")));
  $("#eSplit").onclick = () => eRun(async () => {
    const z = new JSZip(), base = eName("");
    for (let k = 0; k < E.pages.length; k++){
      eStatus(`나누는 중… ${k + 1}/${E.pages.length}`);
      z.file(`${base}_${String(k + 1).padStart(3, "0")}.pdf`, await eBuild([E.pages[k]]));
    }
    save(await z.generateAsync({type: "blob"}), base + "_쪽별.zip");
  });
  $("#eSelAll").onclick = () => { const all = E.pages.every(p => p.sel); E.pages.forEach(p => p.sel = !all); eRender(); };
  $("#eRotSel").onclick = () => { E.pages.forEach(p => { if (p.sel) p.rot = (p.rot + 90) % 360; }); eRender(); };
  $("#eDelSel").onclick = () => { E.pages = E.pages.filter(p => !p.sel); eRender(); };
  $("#eClear").onclick = () => { E.srcs.forEach(s => s.pj.destroy()); E.srcs = []; E.pages = []; eStatus(""); eRender(); };
}

export default { mount };
