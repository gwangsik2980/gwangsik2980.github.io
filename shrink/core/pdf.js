// 공통 부품: PDF 도구 불러오기
// pdf-lib(만들기·고치기)는 index.html이 미리 불러 둠(window.PDFLib), pdf.js(화면에 그리기)는 쓸 때만 불러옴
export function loadPdfJs(){
  if (window.pdfjsLib) return Promise.resolve();
  return new Promise((res, rej) => {
    const s = document.createElement("script");
    s.src = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js";
    s.onload = () => { pdfjsLib.GlobalWorkerOptions.workerSrc = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js"; res(); };
    s.onerror = () => rej(new Error("미리보기 도구를 불러오지 못했어요"));
    document.head.appendChild(s);
  });
}
export async function loadLibPdf(bytes){
  const doc = await PDFLib.PDFDocument.load(bytes, {ignoreEncryption:true, updateMetadata:false});
  if (doc.isEncrypted) throw new Error("암호 걸린 PDF는 다룰 수 없어요");
  return doc;
}
