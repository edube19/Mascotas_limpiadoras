// Todo el arte del juego está dibujado con código (pixel art), sin archivos de imagen.
import { crearMascotas } from './mascotas.js';
import { crearTexturasCasa } from './casa.js';
import { crearTexturasInterfaz } from './interfaz.js';

export { claveIcono, claveMancha, clavePiso, clavePared, tipoHabitacion } from './casa.js';
export { claveIconoCarta, marco } from './interfaz.js';

/** Crea todas las texturas y animaciones. Se llama una vez en BootScene. */
export function crearTexturas(scene) {
  crearMascotas(scene);
  crearTexturasCasa(scene);
  crearTexturasInterfaz(scene);
}
