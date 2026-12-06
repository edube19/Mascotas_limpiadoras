// Convierte ../datos_escenario.xlsx en src/data/escenario_default.json (los datos que trae el juego).
// Uso (desde juego/):  npm run datos            → usa ../datos_escenario.xlsx
//                      npm run datos -- otro.xlsx
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { leerExcel } from '../src/data/escenario.js';

const raiz = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const origen = resolve(raiz, process.argv[2] ?? '../datos_escenario.xlsx');
const destino = resolve(raiz, 'src/data/escenario_default.json');

const { datos, errores, avisos } = leerExcel(readFileSync(origen));

for (const a of avisos) console.log(`⚠️  ${a}`);
if (errores.length) {
  for (const e of errores) console.log(`❌ ${e}`);
  console.log(`\nNo se actualizó el juego: corrige ${errores.length} error(es) en ${origen}`);
  process.exit(1);
}
writeFileSync(destino, `${JSON.stringify(datos, null, 2)}\n`, 'utf8');
const objetos = datos.Objetos.reduce((a, o) => a + (o.cantidad || 1), 0);
const fs = datos.Objetos.reduce((a, o) => a + o.fs * (o.cantidad || 1), 0);
console.log(`✅ ${datos.Habitaciones.length} habitaciones, ${objetos} objetos (${fs} FS), ${datos.Consumibles.length} consumibles, ${datos.Limpieza.length} objetos de limpieza.`);
console.log(`   Guardado en ${destino}`);
