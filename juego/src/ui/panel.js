import { sonar } from '../audio/sonidos.js';
// Panel HTML encima del canvas, para mensajes largos (errores del Excel, etc.).
// Los textos se insertan con textContent: nada del Excel se interpreta como HTML.

const panel = () => document.getElementById('panel');

/**
 * @param {{titulo: string, texto?: string, errores?: string[], avisos?: string[], items?: string[], nodo?: HTMLElement,
 *          botones?: {texto: string, accion?: () => void, principal?: boolean}[]}} opciones
 *   `items`: lista simple de textos. `nodo`: contenido HTML propio (formularios), creado con DOM.
 */
export function mostrarPanel({ titulo, texto = '', errores = [], avisos = [], items = [], nodo = null, botones = [{ texto: 'OK', principal: true }] }) {
  const el = panel();
  el.replaceChildren();
  const caja = document.createElement('div');
  caja.className = 'caja';

  const h = document.createElement('h2');
  h.textContent = titulo;
  caja.append(h);
  if (texto) {
    const p = document.createElement('p');
    p.textContent = texto;
    caja.append(p);
  }
  const lista = (items, clase, encabezado) => {
    if (!items.length) return;
    const t = document.createElement('h3');
    t.textContent = encabezado;
    const ul = document.createElement('ul');
    ul.className = clase;
    for (const item of items) {
      const li = document.createElement('li');
      li.textContent = item;
      ul.append(li);
    }
    caja.append(t, ul);
  };
  lista(errores, 'errores', `Errores (${errores.length})`);
  lista(avisos, 'avisos', `Avisos (${avisos.length})`);
  if (items.length) {
    const ul = document.createElement('ul');
    for (const item of items) {
      const li = document.createElement('li');
      li.textContent = item;
      ul.append(li);
    }
    caja.append(ul);
  }
  if (nodo) caja.append(nodo);

  const fila = document.createElement('div');
  fila.className = 'botones';
  for (const b of botones) {
    const btn = document.createElement('button');
    btn.textContent = b.texto;
    if (b.principal) btn.className = 'principal';
    btn.onclick = () => { sonar('click'); cerrarPanel(); b.accion?.(); };
    fila.append(btn);
  }
  caja.append(fila);
  el.append(caja);
  el.hidden = false;
}

export function cerrarPanel() {
  panel().hidden = true;
}

/** Abre el selector de archivos y devuelve { nombre, contenido: ArrayBuffer } o null si se cancela. */
export function elegirArchivo(accept) {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = accept;
    input.onchange = async () => {
      const f = input.files?.[0];
      resolve(f ? { nombre: f.name, contenido: await f.arrayBuffer() } : null);
    };
    input.oncancel = () => resolve(null);
    input.click();
  });
}
