# Mascotas Limpiadoras — versión Phaser (pixel art)

Versión gráfica del juego hecha con **Phaser 3 + Vite**. Las reglas y decisiones están en [`../contexto.md`](../contexto.md).

## Requisitos
- Node.js 20 o más reciente (probado con Node 22).

## Comandos (desde la carpeta `juego/`)
| Comando | Qué hace |
|---|---|
| `npm install` | Instala las dependencias (solo la primera vez). |
| `npm run dev` | Abre el juego en modo desarrollo: http://localhost:5173 (se recarga solo al guardar cambios). |
| `npm test` | Corre los tests del motor de reglas. |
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
│  ├─ data/                escenario_default.json (mismo contenido que datos_escenario.xlsx)
│  └─ art/pixelSprites.js  arte provisional dibujado con código
├─ public/assets/          aquí irán los PNG/sonidos definitivos
└─ tests/                  tests de Vitest
```

## Estado
- ✅ Fase 0: proyecto base, menú y plano de la casa generado desde los datos.
- ✅ Fase 1: motor de reglas (turnos, movimiento, limpieza, recompensas, intercambio) con tests.
- ⏳ Fase 2: carga del Excel con validación.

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
