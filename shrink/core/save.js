// 공통 부품: 저장하기 · 여러 개를 ZIP 하나로
export function save(blob, name){
  const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}

// files: [{name, blob}] — 같은 이름은 (1)(2)를 붙임
export async function zipOf(files, opts = {}){
  const z = new JSZip(), used = new Set();
  for (const f of files){
    let n = f.name, k = 1; while (used.has(n)) n = f.name.replace(/(\.[^.]+)$/, `(${k++})$1`);
    used.add(n); z.file(n, f.blob, opts.store ? {compression:"STORE"} : undefined);
  }
  return z.generateAsync({type:"blob"});
}
