// 공통 부품: 파일 고르기 · 끌어 놓기 · 종류 알아보기
import { extOf } from "./util.js";

// input에서 고른 파일을 onFiles([...File])로 넘김. dropEl을 주면 끌어 놓기도 받음
export function bindPick(input, onFiles, dropEl){
  input.onchange = e => { const fs = [...e.target.files]; e.target.value = ""; onFiles(fs); };
  if (!dropEl) return;
  ["dragenter","dragover"].forEach(t => dropEl.addEventListener(t, e => { e.preventDefault(); dropEl.classList.add("over"); }));
  ["dragleave","drop"].forEach(t => dropEl.addEventListener(t, e => { e.preventDefault(); dropEl.classList.remove("over"); }));
  dropEl.addEventListener("drop", e => onFiles([...e.dataTransfer.files]));
}

// pdf | img | ooxml(워드·PPT·엑셀) | hwpx | null
export function kindOf(file){
  const e = extOf(file.name);
  if (e === "pdf" || file.type === "application/pdf") return "pdf";
  if (["jpg","jpeg","png","webp","heic","heif"].includes(e) || /^image\//.test(file.type)) return "img";
  if (["docx","pptx","xlsx"].includes(e)) return "ooxml";
  if (e === "hwpx") return "hwpx";
  return null;
}
