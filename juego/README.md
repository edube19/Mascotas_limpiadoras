# Mascotas Limpiadoras — versión Phaser (pixel art)

Versión gráfica del juego hecha con **Phaser 3 + Vite**. Las reglas y decisiones están en [`../contexto.md`](../contexto.md).

## Requisitos
- Node.js 20 o más reciente (probado con Node 22).

## Comandos (desde la carpeta `juego/`)
| Comando | Qué hace |
|---|---|
| `npm install` | Instala las dependencias (solo la primera vez). |
| `npm run dev` | Abre el juego en modo desarrollo: http://localhost:5173 (se recarga solo al guardar cambios). |
| `npm test` | Corre los tests (motor de reglas y datos). |
| `npm run datos` | Valida `../datos_escenario.xlsx` y lo copia al juego (`src/data/escenario_default.json`). Úsalo cada vez que cambies el Excel. |
| `npm run build` | Genera la versión para publicar en `dist/`. |
| `npm run preview` | Sirve la versión de `dist/` para probarla. |

## Estructura
```
juego/
├─ index.html              página que contiene el canvas
├─ src/
│  ├─ main.js              configuración de Phaser (pixel art, escalado)
│  ├─ config.js            resolución, fuente, colores, mascotas
│  ├─ scenes/              Boot → Menú → Juego → Resultado
│  ├─ logic/               reglas en JS puro (sin Phaser): dado, plano de la casa, motor, bot de simulación
│  ├─ data/                escenario.js (leer/validar Excel), almacen.js (escenario activo),
│  │                       escenario_default.json (generado desde datos_escenario.xlsx)
│  ├─ ui/                  panel.js (ventanas HTML), boton.js (botón pixel y de sonido), intercambio.js (diálogos),
│  │                       editor.js (editor de escenario)
│  ├─ fx/efectos.js        partículas, textos flotantes, destellos, cartas que vuelan
│  ├─ audio/sonidos.js     sonidos chiptune sintetizados (Web Audio, sin archivos)
│  └─ art/                 pixel art dibujado con código: mascotas.js (animadas), casa.js (pisos, paredes,
│                          íconos de muebles, manchas), interfaz.js (dados, íconos de cartas, marcos)
├─ public/assets/          aquí irán los PNG/sonidos definitivos
├─ scripts/excel-a-json.mjs  script de `npm run datos`
└─ tests/                  tests de Vitest
```

## Estado
- ✅ Fase 0: proyecto base, menú y plano de la casa generado desde los datos.
- ✅ Fase 1: motor de reglas (turnos, movimiento, limpieza, recompensas, intercambio) con tests.
- ✅ Fase 2: carga del Excel con validación.
- ✅ Fase 3: juego completo con arte provisional.
- ✅ Fase 4: animaciones, partículas y sonidos.
- ✅ Fase 5: arte final pixel art (dibujado con código).
- ✅ Fase 6: editor de escenario, prueba de dificultad y exportar Excel.
- ✅ Fase 7: publicación automática en GitHub Pages.

## Publicación (GitHub Pages)
El juego está en **https://edube19.github.io/Mascotas_limpiadoras/** y se publica solo:
- Cada push a `main` ejecuta el workflow [`.github/workflows/publicar.yml`](../.github/workflows/publicar.yml): instala, corre los tests, valida el Excel, arma el juego y lo publica. **Si un test falla, no se publica** (la versión anterior sigue en línea).
- El prototipo original (`../index.html`) se publica en `/prototipo/`.
- Se puede publicar a mano desde la pestaña **Actions** de GitHub → "Publicar juego" → *Run workflow*.
- Requisito (una sola vez): en GitHub, **Settings → Pages → Source: "GitHub Actions"**.
- El estado de cada publicación se ve en la pestaña **Actions** del repositorio.

Para otro hosting (itch.io, Netlify…): `npm run build` y sube el contenido de `dist/` (usa rutas relativas, funciona en cualquier carpeta). En itch.io: comprime `dist/` en un .zip y súbelo como proyecto HTML.

El favicon se genera desde el sprite del perro con `node scripts/favicon.mjs`.

## Cómo se juega en pantalla
1. **Menú:** toca una mascota para que juegue o no, y pulsa **JUGAR**.
2. **Moverse:** las habitaciones a las que puedes ir parpadean con **IR AQUÍ**. Haz clic en una.
3. **Limpiar:** pulsa **LANZAR DADO** (solo si tu habitación tiene suciedad). Los objetos que puedes limpiar se resaltan: haz clic en uno. El conejo elige cuántos puntos usar en el primero.
4. **Cartas:** los consumibles de la mochila se pulsan para usarlos (en amarillo los que se pueden usar ahora; en gris, al pulsarlos dice por qué no).
5. **Intercambiar:** botón **INTERCAMBIAR**, una vez por turno.
6. **Habitación limpia:** las otras mascotas que estaban ahí aparecen en el panel con **MOVER** para usar su movimiento extra.
7. **Sonido:** el botón **SON: SÍ / SON: NO** (arriba a la derecha) lo activa o silencia; se recuerda en el navegador.
8. **TERMINAR TURNO** pasa a la siguiente mascota. Abajo, las tarjetas de mascotas muestran su mochila y equipo (clic = detalle). **HISTORIAL** muestra todo lo que pasó.

## Cambiar el escenario
Hay tres caminos:
1. **Editor dentro del juego:** en el menú, **EDITAR ESCENARIO**.
   - Pestañas para las reglas (rondas…), habitaciones, objetos y cartas. Pasa el mouse sobre los títulos de columna para ver qué significa cada una.
   - Las **puertas** se ponen o quitan con los botones de cada habitación (se marcan en las dos).
   - A la derecha se ven los **errores y avisos en vivo**, con el mismo número de fila que tendrá el Excel.
   - **Plano y dificultad:** dibuja el plano y **PROBAR DIFICULTAD** juega 200 partidas con un bot (1, 2 y 3 mascotas) para estimar el % de victorias.
   - **USAR EN EL JUEGO** lo aplica a las próximas partidas (se recuerda en el navegador). **EXPORTAR EXCEL** descarga un `.xlsx` con el formato de `datos_escenario.xlsx`. **ABRIR EXCEL** carga uno en el editor aunque tenga errores, para corregirlos ahí.
   - Si cierras sin aplicar, los cambios quedan como **borrador** y vuelven al abrir el editor. **DESCARTAR** los olvida.
2. **Para todos (el escenario que trae el juego):** edita `datos_escenario.xlsx` (o reemplázalo por uno exportado desde el editor) y ejecuta `npm run datos`. Si hay errores, los muestra con hoja y fila y no cambia nada.
3. **Solo para probar en tu navegador:** en el menú, **CARGAR EXCEL**. Si el archivo tiene errores aparece la lista; si está bien, se usa en las próximas partidas y se recuerda. **USAR POR DEFECTO** vuelve al escenario original.

## Arte y nombres del Excel
Todo el arte se dibuja con código (no hay archivos de imagen). El juego elige el dibujo según el **nombre** que pongas en el Excel:
- **Piso y papel tapiz** de la habitación: si el id o el nombre contiene *baño*, *cocina*, *dormitorio / cuarto*, *comedor* o *recibidor / entrada / pasillo* usa ese estilo; si no, piso de madera.
- **Ícono del objeto**: se reconoce por palabras como *sofá, alfombra, mesa, mesa de centro, florero / planta, silla, vaso / taza, piso, lavamanos, espejo / cuadro, tina / ducha, toalla, cama, lámpara, ropero / armario, vajilla / plato, ventana*. Si no coincide, se dibuja una caja.
- **Ícono de la carta**: sale de su efecto (`evitar_x`, `bonus`, `relanzar`…), así que una carta nueva con un efecto conocido ya tiene dibujo.

Para agregar un mueble nuevo con su propio ícono: dibújalo en `ICONOS_OBJETOS` y añade la palabra en `PALABRAS_OBJETO` (ambos en `src/art/casa.js`).

## Motor de reglas (`src/logic/motor.js`)
La clase `Partida` guarda todo el estado y valida cada acción. Las escenas solo llaman a sus métodos:

| Acción | Método | Para saber si se puede (devuelve el motivo o `null`) |
|---|---|---|
| Moverse | `mover(idHabitacion)` | `motivoNoMover(id)` |
| Movimiento extra de otra mascota | `moverFueraDeTurno(idMascota, idHab)` | `motivoNoMoverFueraDeTurno(...)` |
| Lanzar el dado | `tirar()` | `motivoNoTirar()` |
| Aceptar la X | `aceptarX()` | — |
| Limpiar un objeto | `asignar(uid, puntos?)` | `motivoNoAsignar(uid, puntos?)` |
| Dejar de limpiar | `terminarLimpieza()` | — |
| Usar consumible | `usarConsumible(indice)` | `motivoNoUsar(indice)` |
| Dar / intercambiar | `intercambiar(idOtra, doy, recibo?)` | `motivoNoIntercambiar(...)` |
| Pasar turno | `terminarTurno()` | — |

Si una acción no está permitida lanza `ErrorJuego` con el motivo en español.
`sacarEventos()` devuelve lo que pasó (movimientos, tiradas, recompensas…) para animarlo y mostrarlo en el registro.
