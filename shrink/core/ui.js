// 공통 부품: 화면 조각
// 상태 글 한 줄: const st = statusLine(el); st("저장 중…"); st("")
export const statusLine = el => m => { el.textContent = m || ""; };

// 고르기 단추 묶음(.seg): 누른 단추에 on, onPick(단추) — false를 돌려주면 안 바꿈
export function segPick(el, onPick){
  el.onclick = e => {
    const b = e.target.closest("button"); if (!b) return;
    if (onPick(b) === false) return;
    el.querySelectorAll("button").forEach(x => x.classList.toggle("on", x === b));
  };
}

// 도구 전용 CSS 한 번만 붙이기
const loaded = new Map();
export function loadCss(href){
  if (!loaded.has(href)) loaded.set(href, new Promise(res => {
    const l = document.createElement("link"); l.rel = "stylesheet"; l.href = href;
    l.onload = l.onerror = () => res(); document.head.appendChild(l);
  }));
  return loaded.get(href);
}
