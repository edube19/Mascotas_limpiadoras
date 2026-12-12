# 🧹 Mascotas Limpiadoras

Juego **cooperativo** pensado para mesa, con versión para el navegador en pixel art.
Un perro, un gato y un conejo deben **limpiar la casa antes de que vuelvan los dueños**.

> Detalle de personajes, objetos y cartas: ver [catalogo.md](catalogo.md).
> Reglas de diseño y decisiones del proyecto: ver [contexto.md](contexto.md).

---

## 🎮 Jugar
**Online:** https://edube19.github.io/Mascotas_limpiadoras/ (versión Phaser en pixel art, se actualiza sola con cada cambio en `main`).

En tu computadora: ver [juego/README.md](juego/README.md) (`npm install` y `npm run dev` dentro de `juego/`).

## Cómo abrir el prototipo original
El primer prototipo (sin movimiento por la casa ni intercambio) sigue en `index.html` y online en https://edube19.github.io/Mascotas_limpiadoras/prototipo/.
1. Haz doble clic en `index.html` (se abre en tu navegador).
2. En el menú elige qué mascotas juegan (1 a 3) y cuántas rondas hay antes de que lleguen los dueños.
3. Pulsa **▶ Jugar**.

> Cargar/descargar Excel requiere conexión a internet (usa una librería online). El resto funciona sin conexión.

---

## Objetivo
Dejar **todas las fichas de suciedad (FS)** de la casa en 0 antes de que termine la última ronda.
- ✅ Si la casa queda limpia → **ganan todos**.
- 🚪 Si llegan los dueños y queda suciedad → **pierden** (se muestra el % que alcanzaron a limpiar).

## Preparación
- La casa tiene un **Recibidor** vacío y **5 habitaciones** con varios objetos cada una, conectadas entre sí.
- Todas las mascotas **empiezan en el Recibidor**.
- Cada objeto tiene un número de **FS** (fichas marrones).
- Algunos objetos son **delicados** y tienen una penalización <span>`-x`</span> al dado.
- Se baraja un **mazo de recompensas** (consumibles + objetos de limpieza).

## El dado especial (1d6)
| Cara | Efecto |
|---|---|
| 1 – 5 | Puntos de limpieza |
| ❌ X | La mascota se distrae y **pierde el turno** (¡aún son animales!) |

## Turno de una mascota
> ⚠️ El movimiento y el intercambio ya son reglas oficiales, pero el prototipo `index.html` todavía no los tiene. Se agregan en la versión Phaser (`juego/`).

1. **Muévete (opcional):** puedes avanzar **1 habitación** conectada. Puedes moverte antes o después de limpiar. Pueden estar varias mascotas en la misma habitación.
2. **Lanza el dado.**
   - Si sale **X**, pierdes el turno (salvo que uses una carta que lo evite).
   - El perro suma 1d4, el conejo +1 y el equipo puede sumar puntos o dados extra.
   - Si al gato le sale X, vuelve a tirar (una vez por turno).
3. **Asigna los puntos** a un objeto **de la habitación donde estás**.
   - Se limpian tantas FS como puntos tengas, **menos la penalización** si el objeto es delicado.
   - Los puntos que sobren se pierden.
   - El conejo puede repartir sus puntos entre **dos** objetos.
4. Si con tu limpieza una **habitación queda sin FS**:
   - robas **1 recompensa**;
   - **todas las mascotas que estén ahí** ganan **1 movimiento extra**.
5. **Intercambio (1 vez por turno):** puedes darle un consumible a otra mascota si está en tu misma habitación, o intercambiar uno por uno con cualquiera esté donde esté.
6. Pasa el turno a la siguiente mascota. Cada **ronda tiene 3 turnos**: con 3 mascotas juega cada una; con 2 se alternan; con 1 juega las 3 veces.

## Recompensas
- **Consumibles** 🍖: se guardan en la mochila y se gastan al usarlos (clic sobre la carta cuando está resaltada).
- **Objetos de limpieza** 🧽: se equipan y dan su efecto en todas las tiradas (algunos tienen usos limitados).

## Las mascotas (resumen)
| | Habilidad |
|---|---|
| 🐶 Perro | +1d4 a su tirada |
| 🐱 Gato | Ignora penalizaciones de objetos delicados. Si saca X, vuelve a tirar (1 vez por turno) |
| 🐰 Conejo | +1 a cada tirada y reparte sus puntos entre 2 objetos |

---

## Editar el escenario
Hay dos formas:

**1. Desde el juego** → menú **✏️ Editar escenario**. Pestañas para Config, Habitaciones, Objetos, Consumibles y Limpieza. Pulsa *Guardar cambios* (se guarda en el navegador).

**2. Con Excel** → edita `datos_escenario.xlsx` y cárgalo con **📂 Cargar Excel**. Para obtener el escenario actual como Excel usa **💾 Descargar Excel**.

### Hojas del Excel
| Hoja | Columnas |
|---|---|
| Config | `clave`, `valor` (`rondas`, `turnos_por_ronda`, `recompensas_por_habitacion`, `movimiento_por_turno`) |
| Habitaciones | `id`, `nombre`, `orden`, `col`, `fila` (posición en el plano), `conecta` (ids separados por coma), `inicio` (1 = habitación inicial) |
| Objetos | `habitacion_id`, `nombre`, `fs`, `penalizacion`, `cantidad` |
| Consumibles | `nombre`, `efecto`, `valor`, `cantidad`, `descripcion` |
| Limpieza | `nombre`, `efecto`, `valor`, `usos`, `cantidad`, `descripcion` |

### Códigos de efecto
| Código | Dónde | Efecto |
|---|---|---|
| `evitar_x` | Consumibles | Si sale X, vuelve a tirar |
| `relanzar` | Consumibles | Repite la tirada (antes de asignar puntos) |
| `bonus` | Ambos | +`valor` puntos (consumible: una vez · limpieza: siempre) |
| `turno_extra` | Consumibles | Juegas otro turno después de este |
| `mover_extra` | Consumibles | `valor` movimientos extra este turno |
| `movimiento_extra` | Limpieza | `valor` movimientos extra cada turno |
| `ignorar_fragil` | Limpieza | Ignora penalizaciones de objetos delicados |
| `reducir_fragil` | Limpieza | Reduce la penalización en `valor` |
| `dado_extra` | Limpieza | Lanza un dado extra de `valor` caras |

## Archivos
| Archivo | Para qué |
|---|---|
| `index.html` | El prototipo jugable (sin movimiento ni intercambio) |
| `juego/` | Versión gráfica pixel art con Phaser (en construcción, ver `juego/README.md`) |
| `datos_escenario.xlsx` | Datos editables del escenario |
| `README.md` | Este documento |
| `catalogo.md` | Descripción detallada de personajes y cartas |
| `contexto.md` | Notas de diseño y decisiones del proyecto |
