// Escenario activo: el que trae el juego o uno cargado desde Excel (se recuerda en este navegador).
import escenarioDefault from './escenario_default.json';
import { normalizar, validar } from './escenario.js';

const CLAVE = 'mascotas_limpiadoras.escenario';
const POR_DEFECTO = { nombre: 'por defecto', datos: normalizar(escenarioDefault), propio: false };

function leerGuardado() {
  try {
    const guardado = JSON.parse(localStorage.getItem(CLAVE));
    if (!guardado?.datos) return null;
    const datos = normalizar(guardado.datos);
    // Si las reglas cambiaron y el escenario guardado ya no es válido, se descarta.
    if (validar(datos).errores.length) return null;
    return { nombre: guardado.nombre, datos, propio: true };
  } catch {
    return null;
  }
}

let actual = leerGuardado() ?? POR_DEFECTO;

export function escenarioActual() {
  return actual;
}

/** Usa un escenario ya validado y lo recuerda para la próxima vez. */
export function usarEscenario(nombre, datos) {
  actual = { nombre, datos, propio: true };
  try { localStorage.setItem(CLAVE, JSON.stringify({ nombre, datos })); } catch { /* sin almacenamiento: dura esta sesión */ }
}

export function restaurarPorDefecto() {
  actual = POR_DEFECTO;
  try { localStorage.removeItem(CLAVE); } catch { /* nada */ }
}
