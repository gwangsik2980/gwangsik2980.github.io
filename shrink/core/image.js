// 공통 부품: 사진 열기 → 크기 맞추기 → JPG/PNG로 굽기
// 압축 강도 (용량 줄이기·사진→PDF가 같이 씀)
export const LEVELS = {
  low:  {q:.82, max:2600},   // 화질 우선
  mid:  {q:.70, max:1900},   // 추천 (A4 스캔 기준 약 200dpi)
  high: {q:.55, max:1400},   // 최대한 작게 (약 150dpi)
};

export async function decodeBlob(blob){
  try { return await createImageBitmap(blob, {imageOrientation:"from-image"}); }
  catch(e){
    // 일부 브라우저(HEIC 등)는 <img>로만 열림
    const url = URL.createObjectURL(blob);
    try {
      const img = new Image(); img.src = url; await img.decode(); return img;
    } finally { URL.revokeObjectURL(url); }
  }
}
export function fitSize(w, h, max){
  const s = Math.min(1, max / Math.max(w, h));
  return [Math.max(1, Math.round(w*s)), Math.max(1, Math.round(h*s))];
}
export function drawTo(src, w, h, whiteBg){
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  const g = c.getContext("2d");
  if (whiteBg){ g.fillStyle = "#fff"; g.fillRect(0,0,w,h); }
  g.imageSmoothingEnabled = true; g.imageSmoothingQuality = "high";
  g.drawImage(src, 0, 0, w, h);
  return c;
}
export const toBlob = (c, type, q) => new Promise((res, rej) => c.toBlob(b => b ? res(b) : rej(new Error("인코딩 실패")), type, q));
export function hasAlpha(c){
  const d = c.getContext("2d").getImageData(0,0,c.width,c.height).data;
  for (let i = 3; i < d.length; i += 4) if (d[i] < 250) return true;
  return false;
}
export function freeCanvas(c){ c.width = c.height = 0; }
