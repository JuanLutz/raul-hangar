/*
  Arte incluido en la consola. Cada nombre corresponde a un archivo en assets/<grupo>/<nombre>.svg.
  Para sumar arte: copiá el archivo a su carpeta y agregá el nombre acá. Las imágenes subidas
  desde Admin siempre tienen prioridad sobre este arte de fábrica.

  units    assets/units/<chasis>.svg y variantes <chasis>-orugas|-multipata|-flotante;
           type-<figura>.svg es el arte genérico de un tipo (mecha, tanque, infanteria, aereo).
  tokens   assets/tokens/<chasis>.svg, vista cenital para las fichas redondas de la mesa.
  modules  assets/modules/<módulo>.svg, íconos de las ranuras.
  terrain  assets/terrain/<tipo>.svg (o { id, file } para otro formato), textura de un tipo de terreno.
  mats     assets/mats/<file>, tapetes elegibles en la mesa: { id, name, file }.
*/
window.Raul = window.Raul || {};
window.Raul.ASSETS = {
  units: ['canonera', 'cazador-flotante', 'cazador-multipata', 'cazador-orugas', 'cazador', 'escuadra', 'explorador-flotante', 'explorador-multipata', 'explorador-orugas', 'explorador', 'guardian-flotante', 'guardian-multipata', 'guardian-orugas', 'guardian', 'reconocimiento', 'tanque-pesado', 'titan-flotante', 'titan-multipata', 'titan-orugas', 'titan', 'type-aereo', 'type-infanteria', 'type-mecha-flotante', 'type-mecha-multipata', 'type-mecha-orugas', 'type-mecha', 'type-tanque'],
  tokens: ['canonera', 'cazador', 'escuadra', 'explorador', 'guardian', 'reconocimiento', 'tanque-pesado', 'titan'],
  modules: ['ablativo', 'canon-auto', 'ceramico', 'cohetes', 'cuchilla', 'designador', 'ecm', 'escudo', 'fusiles', 'internos', 'lanzallamas', 'laser', 'martillo', 'misiles-aa', 'obus', 'retrocohetes', 'riel', 'servos'],
  terrain: ['edificio', 'muro', 'bosque', 'ruinas', 'escombros', 'agua', 'colina'],
  mats: [
    { id: 'desierto-industrial', name: 'Desierto industrial', file: 'desierto-industrial.svg' },
    { id: 'ciudad-en-ruinas', name: 'Ciudad en ruinas', file: 'ciudad-en-ruinas.svg' },
    { id: 'cubierta-orbital', name: 'Cubierta orbital', file: 'cubierta-orbital.svg' },
    { id: 'tundra-congelada', name: 'Tundra congelada', file: 'tundra-congelada.svg' },
    { id: 'pantano-selvatico', name: 'Pantano selvático', file: 'pantano-selvatico.svg' }
  ]
};
