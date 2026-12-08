// 공통 부품: 작은 도우미 (모든 도구가 같이 씀 — 고치면 도구 전부 점검)
export const fmt = b => b < 1024 ? b + " B" : b < 1048576 ? (b/1024).toFixed(b < 10240 ? 1 : 0) + " KB" : (b/1048576).toFixed(b < 10485760 ? 2 : 1) + " MB";
export const extOf = n => (n.match(/\.([^.]+)$/) || [,""])[1].toLowerCase();
export const baseOf = n => n.replace(/\.[^.]+$/, "");
export const tick = () => new Promise(r => setTimeout(r, 0));
export const today = () => { const d = new Date(); return d.getFullYear() + String(d.getMonth()+1).padStart(2,"0") + String(d.getDate()).padStart(2,"0"); };
export function moveIn(arr, i, d){ const j = i + d; if (j < 0 || j >= arr.length) return; [arr[i], arr[j]] = [arr[j], arr[i]]; }

// 도구 화면 안에서만 찾는 $ (다른 도구 화면을 건드리지 않게)
export const scoped = root => s => root.querySelector(s);
