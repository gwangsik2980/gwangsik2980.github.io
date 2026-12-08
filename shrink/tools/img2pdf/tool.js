// 도구: 사진→PDF — 사진 여러 장을 PDF 한 개로
// 이 도구는 core/ 만 쓰고 다른 도구 파일은 부르지 않는다
import { fmt, tick, today, moveIn, scoped } from "../../core/util.js";
import { LEVELS, decodeBlob, fitSize, drawTo, toBlob, freeCanvas } from "../../core/image.js";
import { save } from "../../core/save.js";
import { bindPick } from "../../core/files.js";
import { statusLine, segPick } from "../../core/ui.js";

const HTML = `
    <p class="tlead">폰으로 찍은 증명서·영수증 사진 여러 장을 PDF 한 개로 묶습니다.</p>
    <section class="card">
      <label class="drop small" for="iPick"><b>사진 넣기</b><span>JPG, PNG, WebP, HEIC · 여러 장 가능</span></label>
      <input type="file" id="iPick" multiple accept="image/*,.heic,.heif">
    </section>
    <section class="card">
      <div class="label">쪽 크기</div>
      <div class="seg" id="iSize">
        <button data-v="a4" class="on">A4<small>여백 있음</small></button>
        <button data-v="a4full">A4<small>꽉 채움</small></button>
        <button data-v="fit">사진 크기<small>그대로</small></button>
      </div>
      <div class="label" style="margin-top:16px">사진 <span id="iCount"></span></div>
      <div class="grid" id="iGrid"><div class="empty">아직 넣은 사진이 없어요</div></div>
      <div class="actions"><button class="btn white" id="iSave" disabled>PDF로 저장</button><button class="btn" id="iClear" disabled>비우기</button></div>
      <div class="hint">사진은 ‘용량 줄이기’의 ‘중’ 강도로 줄여서 넣어요.</div>
      <div class="status" id="iStatus"></div>
    </section>`;

function mount(root){
  root.innerHTML = HTML;
  const $ = scoped(root);
  const I = {list: [], size: "a4"};
  let seq = 0;
  const iStatus = statusLine($("#iStatus"));

  function iRender(){
    const g = $("#iGrid"), n = I.list.length;
    $("#iCount").textContent = n ? `${n}장` : ""; $("#iSave").disabled = $("#iClear").disabled = !n;
    if (!n){ g.innerHTML = '<div class="empty">아직 넣은 사진이 없어요</div>'; return; }
    g.innerHTML = "";
    I.list.forEach((it, k) => {
      const el = document.createElement("div"); el.className = "th";
      el.innerHTML = `<div class="im"><img alt=""></div><div class="no"><b>${k + 1}</b><span></span></div>
        <div class="ctl"><button data-a="l">‹</button><button data-a="n">›</button><button data-a="x">×</button></div>`;
      el.querySelector("img").src = it.url;
      el.querySelector("img").onerror = function(){ this.replaceWith(Object.assign(document.createElement("span"), {textContent: "미리보기 없음", style: "font-size:11px;color:#808080"})); };
      const sn = el.querySelector(".no span"); sn.textContent = it.file.name; sn.title = it.file.name;
      el.onclick = e => {
        const a = e.target.closest("button") && e.target.closest("button").dataset.a; if (!a) return;
        const idx = I.list.indexOf(it);
        if (a === "l") moveIn(I.list, idx, -1); else if (a === "n") moveIn(I.list, idx, 1);
        else { URL.revokeObjectURL(it.url); I.list.splice(idx, 1); }
        iRender();
      };
      g.appendChild(el);
    });
  }

  bindPick($("#iPick"), fs => { for (const f of fs) I.list.push({id: ++seq, file: f, url: URL.createObjectURL(f)}); iRender(); });
  segPick($("#iSize"), b => { I.size = b.dataset.v; });
  $("#iClear").onclick = () => { I.list.forEach(it => URL.revokeObjectURL(it.url)); I.list = []; iStatus(""); iRender(); };
  $("#iSave").onclick = async () => {
    $("#iSave").disabled = true;
    try {
      const doc = await PDFLib.PDFDocument.create(), lv = LEVELS.mid;
      const A4 = [595.28, 841.89];
      for (let k = 0; k < I.list.length; k++){
        iStatus(`만드는 중… ${k + 1}/${I.list.length}`);
        const bmp = await decodeBlob(I.list[k].file), [w, h] = fitSize(bmp.width, bmp.height, lv.max);
        const c = drawTo(bmp, w, h, true); if (bmp.close) bmp.close();
        const jpg = await doc.embedJpg(new Uint8Array(await (await toBlob(c, "image/jpeg", lv.q)).arrayBuffer()));
        freeCanvas(c);
        let pw, ph, m;
        if (I.size === "fit"){ pw = w * 72 / 150; ph = h * 72 / 150; m = 0; }
        else { [pw, ph] = w > h ? [A4[1], A4[0]] : A4; m = I.size === "a4" ? 28 : 0; }
        const s = Math.min((pw - m * 2) / w, (ph - m * 2) / h), dw = w * s, dh = h * s;
        doc.addPage([pw, ph]).drawImage(jpg, {x: (pw - dw) / 2, y: (ph - dh) / 2, width: dw, height: dh});
        await tick();
      }
      const out = new Blob([await doc.save({useObjectStreams: true})], {type: "application/pdf"});
      save(out, `사진모음_${today()}.pdf`);
      iStatus(`저장했어요 · ${I.list.length}쪽 · ${fmt(out.size)}`);
    } catch(err){ console.error(err); iStatus("만들지 못했어요: " + (err.message || "")); }
    $("#iSave").disabled = !I.list.length;
  };
}

export default { mount };
