// 도구 목록 — 새 도구는 tools/<id>/ 폴더 하나 + 여기 한 줄
// id: 폴더 이름 · name: 아이콘 아래 이름 · group: 문서/사진/글 · accepts: 받는 파일 종류
// css: tool.css가 있으면 true · icon: 24칸 선 그림(svg 안쪽, 흰 선)
export const TOOLS = [
  {id: "shrink",   name: "용량 줄이기", group: "문서", accepts: ["pdf","img","ooxml","hwpx"], css: true,
   icon: '<path d="M4 14h6v6"/><path d="M20 10h-6V4"/><path d="M14 10l7-7"/><path d="M3 21l7-7"/>'},
  {id: "pdf-edit", name: "PDF 편집",   group: "문서", accepts: ["pdf"],
   icon: '<path d="M8 3h8l4 4v11H8z"/><path d="M16 3v4h4"/><path d="M4 7v14h12"/>'},
  {id: "sign",     name: "서명·도장",   group: "문서", accepts: ["pdf"], css: true,
   icon: '<path d="M15 4l5 5-9.5 9.5H5.5v-5z"/><path d="M13 6l5 5"/><path d="M3 21h18"/>'},
  {id: "img2pdf",  name: "사진→PDF",   group: "사진", accepts: ["img"],
   icon: '<rect x="3" y="4" width="12" height="10" rx="1.5"/><path d="M3 12l3.5-3 3 2.5 2-1.5 3.5 3"/><path d="M18 9h3v12H9v-4"/>'},
];
