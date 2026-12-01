# Hangar Raul

Consola para probar el diseño de unidades del juego: armás mechas, tanques, infantería y aeronaves tocando sus ranuras, y las probás en una mesa de guerra con tapete, miniaturas y terreno. Todo el catálogo se edita desde **Admin**. Cada vista entra en una sola pantalla, en teléfono y en compu.

## Cómo abrirla

- **En línea (GitHub Pages):** https://juanlutz.github.io/raul-hangar/ — cada `git push` a `main` actualiza el sitio en un par de minutos. Lo que cambies queda guardado en tu navegador.
- **Local:** doble clic en `index.html`. No hace falta servidor ni compilar. Lo que cambies queda en ese navegador.
- **Publicada (Artifact de Claude):** catálogo, unidades e imágenes se comparten en una base común. La mesa (posiciones, tapete) queda en cada navegador.
- Para pasar datos entre copias: **Admin › Datos › Exportar** y después **Importar** en la otra (incluye las imágenes).

Necesita internet solo para las tipografías (Google Fonts) y los marcos de Arwes (jsDelivr). Sin conexión funciona igual con el estilo base.

## Vistas

| Vista | Qué hace |
| --- | --- |
| Hangar | Imagen de la unidad con sus ranuras alrededor. Tocá una ranura para instalar, cambiar o quitar un módulo. "Mejoras" agrupa lo que no usa ranura. La ficha muestra atributos, opciones (locomoción, estructura…) y armamento. |
| Mesa | Mesa completa a la vista. Desplegás unidades, planificás el movimiento por tramos (arrastrando o con clics) y confirmás. El terreno difícil cuesta el doble y el infranqueable se marca. Línea de visión y cobertura contra cada blanco, rondas, unidades activadas y daño. Tapete y fotos de miniaturas propias. Solo en tablet o compu. |
| Admin | Chasis, módulos, opciones, terreno, atributos, tipos y clases, ajustes de mesa, imágenes e importación/exportación. |

## Arte de fábrica

La carpeta `assets/` trae un pack de ilustraciones SVG de estilo industrial: los 8 chasis de fábrica con sus variantes de locomoción (bípedo, orugas, multípodo, antigravedad), figuras genéricas por tipo, 18 íconos de módulos, 8 fichas cenitales para la mesa, 5 tapetes (desierto industrial, ciudad en ruinas, cubierta orbital, tundra congelada, pantano selvático) y texturas para los 7 tipos de terreno. Abrí `assets/gallery.html` para verlas todas.

`assets/manifest.js` lista qué archivos existen. Para sumar arte nuevo, copiá el archivo a su carpeta y agregá su nombre al manifiesto; no hace falta tocar JavaScript:

| Carpeta | Archivo | Se usa en |
| --- | --- | --- |
| `assets/units/` | `<chasis>.svg`, `<chasis>-orugas.svg`… y `type-<figura>.svg` | Hangar |
| `assets/tokens/` | `<chasis>.svg` | Fichas de la mesa |
| `assets/modules/` | `<módulo>.svg` | Ranuras y selector |
| `assets/terrain/` | `<tipo de terreno>.svg` | Piezas de terreno (se recorta a la forma) |
| `assets/mats/` | cualquier nombre, declarado como `{ id, name, file }` | Tapetes elegibles en Mesa › Tapete |

Orden de prioridad: imagen subida desde Admin > arte de fábrica > figura provisoria dibujada en código.

## Arte propio

Cualquier imagen se reemplaza desde Admin (SVG, PNG, JPG o WebP; las imágenes grandes se reducen solas) y tiene prioridad sobre el arte de fábrica:

| Dónde | Se usa en |
| --- | --- |
| Admin › Chasis › Imagen del hangar | La unidad en el hangar |
| Admin › Chasis › Miniatura de la mesa (o desde la mesa) | La ficha redonda en la mesa |
| Admin › Módulos › Ícono | Las ranuras y el selector |
| Admin › Tipos y clases › imagen del tipo | Todos los chasis de ese tipo sin imagen propia |
| Admin › Terreno › Textura | Las piezas de ese terreno |
| Mesa › Tapete | El fondo de la mesa (solo en este navegador) |

## Estructura

```
index.html            cascarón y carga de scripts (Arwes como módulo)
assets/
  manifest.js         lista del arte de fábrica disponible
  gallery.html        galería para ver todo el arte
  units/ tokens/ modules/ terrain/ mats/
css/
  tokens.css          colores, tipografías, tamaños (el look se cambia acá)
  base.css            reset y cascarón de una pantalla (barra inferior en teléfono)
  components.css      paneles, botones, selectores, campos, hojas emergentes, menús
  hangar.css · mesa.css · admin.css
js/
  data/factory.js     catálogo de fábrica y unidades de ejemplo
  core/util.js        utilidades
  core/state.js       estado, constantes y normalización
  core/rules.js       reglas: calcula la ficha final de una unidad (única fuente de verdad)
  core/sync.js        guardado local y base compartida
  ui/art.js           arte reemplazable, figuras provisorias, íconos, reducción de imágenes
  ui/fx.js            efectos de Arwes y sonidos
  ui/hangar.js · ui/mesa.js · ui/admin.js
  app.js              navegación, hojas, foco, eventos y arranque
```

Los scripts son clásicos y cuelgan de `window.Raul`, por eso funciona con doble clic.

## Modelo de datos

- `meta`: nombre del juego, unidad, tamaño de mesa, zona de despliegue, alcance de cuerpo a cuerpo y atributos de movimiento y salto.
- `classes`, `types`, `stats`: clases de tamaño, tipos de unidad y atributos.
- `chassis`: tipo, clase, toneladas, ranuras, base y atributos base.
- `modules`: categoría, ranuras (0 = mejora), toneladas, compatibilidad, modificadores, rasgos y `weapon` opcional (`range`, `damage`, `melee`).
- `options`: grupos de alternativas que pueden usar ranuras y toneladas y cambiar la figura.
- `terrain`: tipos de terreno con `los` (tapa visión), `cover`, `difficult`, `impassable`, color y tamaño inicial.

Cualquier tonelaje o daño puede ser fijo (`3`) o por clase (`{ "L": 2, "M": 3, "P": 4, "U": 5 }`). Una unidad guarda solo elecciones (`chassisId`, `options`, `modules`); la ficha se calcula con `Raul.rules.compute(unidad)`.

## Cómo extender

- **Datos nuevos:** desde Admin, sin código.
- **Una regla de validación:** `js/core/rules.js`, función `compute` (sumá a `r.issues`).
- **Una regla de mesa:** `js/ui/mesa.js` (`legCost` para movimiento, `lineOfSight` para visión).
- **Arte nuevo:** archivo en `assets/<carpeta>/` y su nombre en `assets/manifest.js`.
- **Una figura provisoria:** `BODY` / `LEGS` en `js/ui/art.js` y el nombre en `R.C.SHAPE_NAMES` (`js/core/state.js`).
- **El look:** `css/tokens.css`.

## Accesibilidad

Teclado completo y foco visible, controles nativos (radios, casillas, selects), hojas emergentes que atrapan el foco y vuelven al botón que las abrió, avisos para lectores de pantalla al instalar módulos o mover unidades, objetivos táctiles de 44 px, contraste AA, "reducir movimiento" y alto contraste de Windows. En la mesa: elegí una unidad, enfocá la mesa y planificá con las flechas (Mayúscula = paso fino); Enter confirma, Retroceso quita un tramo, Escape cancela.
