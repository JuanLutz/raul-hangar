/*
  Catálogo de fábrica y unidades de ejemplo: el punto de partida cuando no hay nada guardado.
  Todo se edita desde Admin; este archivo solo cambia lo que trae la consola "de fábrica".
  Valores con forma { L, M, P, U } = por clase (Liviano, Mediano, Pesado, Ultra).
*/
window.Raul = window.Raul || {};
window.Raul.FACTORY = {
  catalog: {
    version: 2,
    meta: { gameName: 'Raul', unit: '″', tableW: 48, tableH: 36, deployDepth: 6, meleeReach: 1, moveStat: 'mov', jumpStat: 'salto' },
    classes: [
      { id: 'L', name: 'Liviano' },
      { id: 'M', name: 'Mediano' },
      { id: 'P', name: 'Pesado' },
      { id: 'U', name: 'Ultra' }
    ],
    types: [
      { id: 'mecha', name: 'Mecha', shape: 'mecha' },
      { id: 'tanque', name: 'Tanque', shape: 'tanque' },
      { id: 'infanteria', name: 'Infantería', shape: 'infanteria' },
      { id: 'aereo', name: 'Aéreo', shape: 'aereo' }
    ],
    stats: [
      { id: 'blindaje', name: 'Blindaje', short: 'BLI', max: 16, dist: false, track: true },
      { id: 'estructura', name: 'Estructura', short: 'EST', max: 14, dist: false, track: true },
      { id: 'mov', name: 'Movimiento', short: 'MOV', max: 20, dist: true, track: false },
      { id: 'salto', name: 'Salto', short: 'SAL', max: 16, dist: true, track: false },
      { id: 'defensa', name: 'Defensa', short: 'DEF', max: 8, dist: false, track: false }
    ],
    chassis: [
      { id: 'explorador', name: 'Explorador', typeId: 'mecha', classId: 'L', tons: 12, slots: 4, base: 1.25, stats: { blindaje: 6, estructura: 4, mov: 12, salto: 0, defensa: 3 }, desc: 'Mecha liviano y rápido para reconocimiento.' },
      { id: 'cazador', name: 'Cazador', typeId: 'mecha', classId: 'M', tons: 18, slots: 5, base: 1.5, stats: { blindaje: 8, estructura: 6, mov: 10, salto: 0, defensa: 4 }, desc: 'Mecha de línea, equilibrado y versátil.' },
      { id: 'guardian', name: 'Guardián', typeId: 'mecha', classId: 'P', tons: 24, slots: 6, base: 1.75, stats: { blindaje: 10, estructura: 8, mov: 8, salto: 0, defensa: 5 }, desc: 'Mecha pesado para sostener posiciones.' },
      { id: 'titan', name: 'Titán', typeId: 'mecha', classId: 'U', tons: 30, slots: 7, base: 2, stats: { blindaje: 12, estructura: 10, mov: 6, salto: 0, defensa: 6 }, desc: 'Plataforma de artillería ultrapesada.' },
      { id: 'reconocimiento', name: 'Vehículo de reconocimiento', typeId: 'tanque', classId: 'L', tons: 8, slots: 2, base: 1.25, stats: { blindaje: 4, estructura: 3, mov: 12, salto: 0, defensa: 3 }, desc: 'Vehículo rápido sobre ruedas.' },
      { id: 'tanque-pesado', name: 'Tanque pesado', typeId: 'tanque', classId: 'P', tons: 16, slots: 3, base: 2, stats: { blindaje: 8, estructura: 8, mov: 6, salto: 0, defensa: 5 }, desc: 'Tanque acorazado, lento y resistente.' },
      { id: 'escuadra', name: 'Escuadra de infantería', typeId: 'infanteria', classId: 'L', tons: 4, slots: 1, base: 1, stats: { blindaje: 2, estructura: 3, mov: 6, salto: 0, defensa: 4 }, desc: 'Infantería con exoesqueleto liviano.' },
      { id: 'canonera', name: 'Cañonera', typeId: 'aereo', classId: 'M', tons: 12, slots: 3, base: 1.5, stats: { blindaje: 5, estructura: 4, mov: 18, salto: 0, defensa: 4 }, desc: 'Aeronave de ataque.' }
    ],
    modules: [
      { id: 'canon-auto', name: 'Cañón automático', cat: 'arma', slots: 1, tons: { L: 2, M: 3, P: 4, U: 5 }, types: ['mecha', 'tanque', 'aereo'], classes: [], unique: false, stats: {}, traits: ['Ráfaga'], weapon: { melee: false, range: 30, damage: { L: 3, M: 4, P: 6, U: 7 } }, desc: 'Fuego sostenido de calibre medio.' },
      { id: 'laser', name: 'Láser de pulso', cat: 'arma', slots: 1, tons: { L: 3, M: 4, P: 5, U: 6 }, types: ['mecha', 'tanque', 'aereo'], classes: [], unique: false, stats: {}, traits: ['Perforante 1'], weapon: { melee: false, range: 24, damage: { L: 4, M: 6, P: 8, U: 10 } }, desc: 'Daño directo que atraviesa blindaje.' },
      { id: 'cohetes', name: 'Lanzacohetes', cat: 'arma', slots: 1, tons: { L: 2, M: 3, P: 4, U: 5 }, types: ['mecha', 'tanque', 'aereo'], classes: [], unique: false, stats: {}, traits: ['Área 3″', 'Limitado 2'], weapon: { melee: false, range: 18, damage: { L: 3, M: 5, P: 6, U: 8 } }, desc: 'Salva de cohetes que satura una zona.' },
      { id: 'riel', name: 'Riel magnético', cat: 'arma', slots: 2, tons: { L: 5, M: 6, P: 8, U: 10 }, types: ['mecha', 'tanque'], classes: ['M', 'P', 'U'], unique: false, stats: {}, traits: ['Perforante 2', 'Pesada'], weapon: { melee: false, range: 36, damage: { L: 6, M: 8, P: 10, U: 12 } }, desc: 'Ocupa dos ranuras.' },
      { id: 'obus', name: 'Obús', cat: 'arma', slots: 2, tons: { L: 6, M: 7, P: 8, U: 10 }, types: ['mecha', 'tanque'], classes: ['P', 'U'], unique: false, stats: {}, traits: ['Indirecto', 'Área 3″'], weapon: { melee: false, range: 48, damage: { L: 4, M: 5, P: 6, U: 8 } }, desc: 'Artillería de largo alcance.' },
      { id: 'lanzallamas', name: 'Lanzallamas', cat: 'arma', slots: 1, tons: { L: 1, M: 2, P: 2, U: 3 }, types: ['mecha', 'tanque', 'infanteria'], classes: [], unique: false, stats: {}, traits: ['Incendiario'], weapon: { melee: false, range: 8, damage: { L: 3, M: 4, P: 5, U: 6 } }, desc: 'Corto alcance.' },
      { id: 'misiles-aa', name: 'Misiles antiaéreos', cat: 'arma', slots: 1, tons: { L: 2, M: 3, P: 4, U: 5 }, types: ['mecha', 'tanque', 'aereo'], classes: [], unique: false, stats: {}, traits: ['Antiaéreo', 'Guiado'], weapon: { melee: false, range: 30, damage: { L: 3, M: 4, P: 5, U: 6 } }, desc: 'Contra blancos aéreos.' },
      { id: 'fusiles', name: 'Fusiles de asalto', cat: 'arma', slots: 1, tons: 1, types: ['infanteria'], classes: [], unique: false, stats: {}, traits: ['Ráfaga'], weapon: { melee: false, range: 12, damage: 2 }, desc: 'Armamento estándar de escuadra.' },
      { id: 'cuchilla', name: 'Cuchilla térmica', cat: 'arma', slots: 1, tons: { L: 1, M: 2, P: 3, U: 4 }, types: ['mecha'], classes: [], unique: false, stats: {}, traits: ['Parada'], weapon: { melee: true, range: 0, damage: { L: 4, M: 6, P: 8, U: 10 } }, desc: 'Arma de cuerpo a cuerpo.' },
      { id: 'martillo', name: 'Martillo hidráulico', cat: 'arma', slots: 1, tons: { L: 2, M: 3, P: 4, U: 5 }, types: ['mecha'], classes: [], unique: false, stats: {}, traits: ['Aturdir'], weapon: { melee: true, range: 0, damage: { L: 5, M: 7, P: 9, U: 11 } }, desc: 'Golpe de impacto.' },
      { id: 'retrocohetes', name: 'Retrocohetes', cat: 'sistema', slots: 1, tons: 2, types: ['mecha'], classes: [], unique: true, stats: { salto: 8 }, traits: [], weapon: null, desc: 'Permite saltar obstáculos.' },
      { id: 'servos', name: 'Servos rápidos', cat: 'sistema', slots: 1, tons: { L: 1, M: 2, P: 3, U: 4 }, types: ['mecha'], classes: [], unique: true, stats: { mov: 2 }, traits: [], weapon: null, desc: 'Más velocidad.' },
      { id: 'ecm', name: 'Contramedidas', cat: 'sistema', slots: 1, tons: 2, types: ['mecha', 'tanque', 'aereo'], classes: [], unique: true, stats: { defensa: 1 }, traits: ['Interferencia 6″'], weapon: null, desc: 'Dificulta la puntería enemiga.' },
      { id: 'internos', name: 'Internos redundantes', cat: 'sistema', slots: 1, tons: 2, types: ['mecha', 'tanque'], classes: [], unique: false, stats: { estructura: 2 }, traits: [], weapon: null, desc: 'Más estructura.' },
      { id: 'designador', name: 'Designador de blancos', cat: 'soporte', slots: 1, tons: 1, types: ['mecha', 'tanque', 'infanteria', 'aereo'], classes: [], unique: true, stats: {}, traits: ['Marcar blanco'], weapon: null, desc: 'Los aliados suman +1 para impactar al blanco marcado.' },
      { id: 'escudo', name: 'Escudo de combate', cat: 'blindaje', slots: 1, tons: { L: 2, M: 3, P: 4, U: 5 }, types: ['mecha'], classes: [], unique: true, stats: { defensa: 1, mov: -1 }, traits: ['Cobertura propia'], weapon: null, desc: 'Protege, pero pesa.' },
      { id: 'ablativo', name: 'Blindaje ablativo', cat: 'blindaje', slots: 0, tons: { L: 2, M: 3, P: 4, U: 5 }, types: ['mecha', 'tanque'], classes: [], unique: true, stats: { blindaje: 2 }, traits: [], weapon: null, desc: 'Mejora sin ranura.' },
      { id: 'ceramico', name: 'Placas cerámicas', cat: 'blindaje', slots: 0, tons: { L: 1, M: 2, P: 3, U: 4 }, types: ['mecha'], classes: [], unique: true, stats: { blindaje: 1, defensa: 1 }, traits: [], weapon: null, desc: 'Mejora sin ranura.' }
    ],
    terrain: [
      { id: 'edificio', name: 'Edificio', color: '#8fa8c8', shape: 'rect', w: 6, h: 5, los: true, cover: 'heavy', difficult: false, impassable: true },
      { id: 'muro', name: 'Muro', color: '#c3ccd8', shape: 'rect', w: 6, h: 0.75, los: true, cover: 'heavy', difficult: false, impassable: true },
      { id: 'bosque', name: 'Bosque', color: '#3fae7a', shape: 'ellipse', w: 7, h: 6, los: false, cover: 'light', difficult: true, impassable: false },
      { id: 'ruinas', name: 'Ruinas', color: '#c49a4a', shape: 'rect', w: 5, h: 4, los: false, cover: 'heavy', difficult: true, impassable: false },
      { id: 'escombros', name: 'Escombros', color: '#9a7f66', shape: 'ellipse', w: 4, h: 3, los: false, cover: 'light', difficult: true, impassable: false },
      { id: 'agua', name: 'Agua', color: '#3f86c4', shape: 'ellipse', w: 8, h: 5, los: false, cover: 'none', difficult: true, impassable: false },
      { id: 'colina', name: 'Colina', color: '#7d8f52', shape: 'ellipse', w: 10, h: 7, los: true, cover: 'none', difficult: false, impassable: false }
    ],
    options: [
      { id: 'locomocion', name: 'Locomoción', types: ['mecha'], desc: '', choices: [
        { id: 'bipedo', name: 'Bípedo', slots: 0, tons: 0, stats: {}, traits: [], visual: 'bipedo' },
        { id: 'orugas', name: 'Orugas', slots: 1, tons: 0, stats: { mov: -2, blindaje: 1 }, traits: ['Arrollar'], visual: 'orugas' },
        { id: 'multipata', name: 'Multípodo', slots: 1, tons: 0, stats: { defensa: 1 }, traits: ['Todo terreno'], visual: 'multipata' },
        { id: 'flotante', name: 'Antigravedad', slots: 1, tons: { L: 1, M: 2, P: 3, U: 4 }, stats: { mov: 2, blindaje: -1 }, traits: ['Flotar'], visual: 'flotante' }
      ] },
      { id: 'estructura', name: 'Estructura', types: ['mecha'], desc: '', choices: [
        { id: 'estandar', name: 'Estándar', slots: 0, tons: 0, stats: {}, traits: [], visual: '' },
        { id: 'aligerada', name: 'Aligerada', slots: 0, tons: -2, stats: { blindaje: -2, estructura: -1, mov: 1 }, traits: [], visual: '' },
        { id: 'reforzada', name: 'Reforzada', slots: 0, tons: 2, stats: { blindaje: 2, estructura: 1, mov: -1 }, traits: [], visual: '' }
      ] },
      { id: 'motor', name: 'Motor', types: ['tanque'], desc: '', choices: [
        { id: 'diesel', name: 'Diésel', slots: 0, tons: 0, stats: {}, traits: [], visual: '' },
        { id: 'hibrido', name: 'Híbrido', slots: 0, tons: 1, stats: { mov: 2 }, traits: [], visual: '' },
        { id: 'turbina', name: 'Turbina', slots: 0, tons: 2, stats: { mov: 4, blindaje: -1 }, traits: [], visual: '' }
      ] },
      { id: 'tripulacion', name: 'Tripulación', types: [], desc: '', choices: [
        { id: 'regular', name: 'Regular', slots: 0, tons: 0, stats: {}, traits: [], visual: '' },
        { id: 'novata', name: 'Novata', slots: 0, tons: -1, stats: { defensa: -1 }, traits: [], visual: '' },
        { id: 'veterana', name: 'Veterana', slots: 0, tons: 2, stats: { defensa: 1 }, traits: [], visual: '' },
        { id: 'elite', name: 'Élite', slots: 0, tons: 4, stats: { defensa: 1, mov: 1 }, traits: [], visual: '' }
      ] }
    ]
  },
  builds: [
    { id: 'u-alfa', name: 'Alfa', chassisId: 'explorador', options: { locomocion: 'bipedo', estructura: 'estandar', tripulacion: 'veterana' }, modules: ['laser', 'cuchilla', 'retrocohetes'], notes: 'Ejemplo', order: 1 },
    { id: 'u-bravo', name: 'Bravo', chassisId: 'cazador', options: { locomocion: 'bipedo', estructura: 'estandar', tripulacion: 'regular' }, modules: ['canon-auto', 'cohetes', 'ecm', 'servos', 'ablativo'], notes: 'Ejemplo', order: 2 },
    { id: 'u-charlie', name: 'Charlie', chassisId: 'guardian', options: { locomocion: 'orugas', estructura: 'reforzada', tripulacion: 'regular' }, modules: ['riel', 'laser', 'martillo'], notes: 'Ejemplo', order: 3 },
    { id: 'u-delta', name: 'Delta', chassisId: 'titan', options: { locomocion: 'bipedo', estructura: 'reforzada', tripulacion: 'elite' }, modules: ['obus', 'riel', 'misiles-aa'], notes: 'Ejemplo con exceso de tonelaje', order: 4 },
    { id: 'u-eco', name: 'Eco', chassisId: 'tanque-pesado', options: { motor: 'diesel', tripulacion: 'regular' }, modules: ['obus', 'canon-auto'], notes: 'Ejemplo', order: 5 },
    { id: 'u-foxtrot', name: 'Foxtrot', chassisId: 'escuadra', options: { tripulacion: 'veterana' }, modules: ['fusiles'], notes: 'Ejemplo', order: 6 },
    { id: 'u-golf', name: 'Golf', chassisId: 'canonera', options: { tripulacion: 'regular' }, modules: ['cohetes', 'misiles-aa'], notes: 'Ejemplo', order: 7 }
  ],
  mesa: {
    round: 1,
    deps: [
      { id: 'd1', buildId: 'u-alfa', side: 'azul', x: 13, y: 31, dmg: {} },
      { id: 'd2', buildId: 'u-bravo', side: 'azul', x: 22, y: 31.5, dmg: {} },
      { id: 'd3', buildId: 'u-foxtrot', side: 'azul', x: 30, y: 31, dmg: {} },
      { id: 'd4', buildId: 'u-charlie', side: 'rojo', x: 20, y: 4, dmg: { blindaje: 3 } },
      { id: 'd5', buildId: 'u-eco', side: 'rojo', x: 33, y: 4.5, dmg: {} }
    ],
    terrain: [
      { id: 't1', type: 'edificio', shape: 'rect', x: 20, y: 16.5, w: 6, h: 5, rot: 0 },
      { id: 't2', type: 'bosque', shape: 'ellipse', x: 8.5, y: 18, w: 7, h: 6, rot: 0 },
      { id: 't3', type: 'ruinas', shape: 'rect', x: 32.5, y: 18, w: 5, h: 4, rot: 15 },
      { id: 't4', type: 'edificio', shape: 'rect', x: 40, y: 12, w: 4, h: 6, rot: 0 },
      { id: 't5', type: 'muro', shape: 'rect', x: 27, y: 24, w: 6, h: 0.75, rot: -20 },
      { id: 't6', type: 'colina', shape: 'ellipse', x: 41, y: 26, w: 9, h: 6, rot: 0 }
    ]
  }
};
