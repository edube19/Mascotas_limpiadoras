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
│  ├─ scenes/              Boot → Menú → Juego
│  ├─ logic/               reglas en JS puro (sin Phaser): dado, plano de la casa…
│  ├─ data/                escenario.js (leer/validar Excel), almacen.js (escenario activo),
│  │                       escenario_default.json (generado desde datos_escenario.xlsx)
│  ├─ ui/panel.js          ventana HTML para mensajes largos (errores del Excel)
│  └─ art/pixelSprites.js  arte provisional dibujado con código
├─ public/assets/          aquí irán los PNG/sonidos definitivos
├─ scripts/excel-a-json.mjs  script de `npm run datos`
└─ tests/                  tests de Vitest
```

## Estado
- ✅ Fase 0: proyecto base, menú y plano de la casa generado desde los datos.
- ✅ Fase 1: motor de reglas (turnos, movimiento, limpieza, recompensas, intercambio) con tests.
- ✅ Fase 2: carga del Excel con validación.
- ⏳ Fase 3: escenas jugables con arte provisional.

## Cambiar el escenario
Hay dos caminos:
1. **Para todos (el escenario que trae el juego):** edita `datos_escenario.xlsx` y ejecuta `npm run datos`. Si hay errores, los muestra con hoja y fila y no cambia nada.
2. **Solo para probar en tu navegador:** en el menú, **CARGAR EXCEL**. Si el archivo tiene errores aparece la lista; si está bien, se usa en las próximas partidas y se recuerda. **USAR POR DEFECTO** vuelve al escenario original.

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
