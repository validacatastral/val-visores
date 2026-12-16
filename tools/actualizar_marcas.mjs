/* ValidaCatastral ©diegocampos — val-visores · reemplaza SOLO el bloque de conexión de marcas
   (<script type="module" data-marcas="1"> … </script>) en todos los visores publicados,
   incluidas las versiones anteriores y visores/. No toca VISOR_SNAP, los datos, los nombres
   de archivo ni los enlaces. El bloque nuevo es tools/bloque_marcas.js (copia del de val-vias).
   Verifica por archivo: todo lo que está fuera del bloque queda idéntico (bytes), VISOR_SNAP igual
   (sha256) y no queda signInAnonymously. Si algo no cuadra, no escribe nada.
   Uso:  node tools/actualizar_marcas.mjs            (aplica)
         node tools/actualizar_marcas.mjs --revisar  (solo verifica, no escribe)            */
import fs from "fs";
import path from "path";
import crypto from "crypto";
import { fileURLToPath } from "url";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SOLO_REVISAR = process.argv.includes("--revisar");
const BLOQUE = fs.readFileSync(path.join(RAIZ, "tools", "bloque_marcas.js"), "utf8");
if(/signInAnonymously/.test(BLOQUE)) throw new Error("El bloque nuevo contiene signInAnonymously");
const ABRE = '<script type="module" data-marcas="1">', CIERRA = "</script>";
const sha = s => crypto.createHash("sha256").update(s).digest("hex");

function htmls(dir){
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap(e => {
    const p = path.join(dir, e.name);
    if(e.isDirectory()) return e.name.startsWith(".") || e.name === "node_modules" || e.name === "tools" ? [] : htmls(p);
    return e.name.endsWith(".html") ? [p] : [];
  });
}
function partes(s){
  const i = s.indexOf(ABRE);
  if(i < 0) return null;
  if(s.indexOf(ABRE, i + 1) >= 0) throw new Error("más de un bloque de marcas");
  const a = i + ABRE.length, b = s.indexOf(CIERRA, a);
  return { antes: s.slice(0, a), bloque: s.slice(a, b), despues: s.slice(b) };
}
function snap(s){
  const m = s.match(/<script data-visor="1">window\.VISOR_SNAP=[\s\S]*?<\/script>/g);
  if(!m || m.length !== 1) throw new Error("VISOR_SNAP no encontrado una sola vez");
  return sha(m[0]);
}

const plan = [], errores = [];
for(const f of htmls(RAIZ).sort()){
  const rel = path.relative(RAIZ, f), s = fs.readFileSync(f, "utf8"), p = partes(s);
  if(!p){ if(/signInAnonymously/.test(s)) errores.push(rel + ": tiene signInAnonymously fuera de un bloque de marcas"); else console.log("·  " + rel + " (sin visor, no se toca)"); continue; }
  try{
    const nuevo = p.antes + BLOQUE + p.despues, q = partes(nuevo);
    if(q.antes !== p.antes || q.despues !== p.despues) throw new Error("cambió algo fuera del bloque");
    if(snap(s) !== snap(nuevo)) throw new Error("VISOR_SNAP distinto");
    if(/signInAnonymously/.test(nuevo)) throw new Error("queda signInAnonymously");
    plan.push({ rel, f, s, nuevo, igual: p.bloque === BLOQUE, snap: snap(s).slice(0, 12), fuera: sha(p.antes + p.despues).slice(0, 12) });
  }catch(e){ errores.push(rel + ": " + e.message); }
}
if(errores.length){ console.error("NO se escribió nada:\n  " + errores.join("\n  ")); process.exit(1); }
for(const x of plan){
  if(!x.igual && !SOLO_REVISAR) fs.writeFileSync(x.f, x.nuevo);
  const leido = SOLO_REVISAR ? x.s : fs.readFileSync(x.f, "utf8"), r = partes(leido);
  const ok = sha(r.antes + r.despues).slice(0, 12) === x.fuera && snap(leido).slice(0, 12) === x.snap && (SOLO_REVISAR || !/signInAnonymously/.test(leido));
  const estado = x.igual ? "ya estaba al día" : SOLO_REVISAR ? "pendiente" : "actualizado";
  console.log((ok ? "✓  " : "✗  ") + x.rel + " · " + estado + " · datos sha256 " + x.snap + " igual · fuera del bloque " + x.fuera + " igual · signInAnonymously: " + (/signInAnonymously/.test(leido) ? "SÍ" : "no"));
  if(!ok) process.exitCode = 1;
}
console.log(plan.length + " visores revisados" + (SOLO_REVISAR ? " (sin escribir)" : ""));
