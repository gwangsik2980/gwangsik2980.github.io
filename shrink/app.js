// 껍데기: 첫 화면(아이콘 격자, 12-08 회장 1안) + 아이콘을 누르면 그 도구 파일만 불러와 붙이기
// 주소 뒤 #도구id 로 도구를 엶 → 폰 뒤로 가기·'‹ 도구'로 첫 화면에 돌아옴
// 도구는 처음 열 때 한 번만 붙이고 지우지 않는다(넣어 둔 파일이 남아 있게)
import { TOOLS } from "./tools.js";
import { loadCss } from "./core/ui.js";

const svg = t => `<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${t.icon}</svg>`;
const home = document.getElementById("home"), view = document.getElementById("view"), box = document.getElementById("toolbox");
const slots = {}, mods = {};

home.querySelector(".tiles").innerHTML = TOOLS.map(t =>
  `<a class="tile" href="#${t.id}"><span class="sq">${svg(t)}</span><span class="nm">${t.name}</span></a>`).join("");
for (const t of TOOLS){
  const d = document.createElement("div"); d.className = "tab"; d.hidden = true; box.appendChild(d); slots[t.id] = d;
}

function enter(el){ el.classList.remove("in"); void el.offsetWidth; el.classList.add("in"); }
function showHome(){ view.hidden = true; home.hidden = false; enter(home); }
async function showTool(t){
  home.hidden = true; view.hidden = false;
  for (const k in slots) slots[k].hidden = k !== t.id;
  document.getElementById("vname").textContent = t.name;
  document.getElementById("vic").innerHTML = svg(t);
  enter(view); window.scrollTo(0, 0);
  if (!mods[t.id]){
    mods[t.id] = (async () => {
      if (t.css) await loadCss(`tools/${t.id}/tool.css`);
      const m = (await import(`./tools/${t.id}/tool.js`)).default;
      m.mount(slots[t.id]);
      return m;
    })().catch(err => {
      console.error(err); delete mods[t.id];
      slots[t.id].innerHTML = '<p class="tlead">이 도구를 불러오지 못했어요. 새로 고침해 보세요.</p>';
    });
  }
  const m = await mods[t.id];
  if (m && m.onShow) m.onShow();
}

const OLD = {edit: "pdf-edit"};  // 예전 탭 이름
function route(){
  const id = location.hash.slice(1), t = TOOLS.find(x => x.id === (OLD[id] || id));
  t ? showTool(t) : showHome();
}
window.addEventListener("hashchange", route);
route();
