# Cómo se armó la base de alimentos (nov 2026)

## 1. Alimentos genéricos → `js/realfoods.js`
- Fuente: **Tabla de Composición de Alimentos INTA 2018** (PDF escaneado que entregó Joaquín).
- `inta2018-transcripcion.txt`: página;nombre;fuente;kcal;proteína;CHO disp.;fibra;lípidos (por 100 g).
  Fuente según el superíndice de la tabla: 1 USDA, 2 Tabla Chilena (Schmidt-Hebbel), 3 análisis INTA, 4 etiqueta, 6 INTA.
- `gen.py` arma la base: elige una versión por alimento (prefiere 3 > 2 > 6 > 1 > 4), asigna grupo de intercambio,
  calcula la porción, agrega medidas caseras (`medidas.py`, de la Base NT y la tabla de equivalencias INTA) y suma
  los alimentos del USDA que la tabla no trae (`keep_old.py`). Carnes y pescados crudos quedan con "(crudo)".
- Para corregir un valor: editar el .txt y volver a correr `python3 gen.py` (y el bloque que escribe realfoods.js),
  o más simple: el coach sube un CSV con el mismo nombre desde Biblioteca y reemplaza al de la base.

## 2. Productos envasados de Chile → `js/offchile.js`
- Fuente: Open Food Facts (ODbL), copia en Hugging Face (`openfoodfacts/product-database`, food.parquet).
- `off-1-buscar-chile.py` busca las filas con `en:chile` (lee solo esa columna, por rangos HTTP);
  `off-2-descargar.py` baja nombre, marca, nutrientes y porción de esas filas.
- Filtro: deben traer kcal, CHO, lípidos y proteína, y las kcal deben cuadrar con 4·C + 4·P + 9·G (±15 %).
- Resultado nov 2026: 8.135 productos chilenos → 5.076 aceptados.

## 3. Ampliación de diciembre 2026 (v1.79.0)
### Envasados (Open Food Facts) → `js/offchile.js`: 5.076 → 8.392 productos
- `off-1b-buscar-chile-780.py`: busca filas con `en:chile` **o** código de barras chileno (780…, 13 dígitos) → 12.825 filas.
- `off-2b-descargar.py`: baja además fibra, azúcares, grasa saturada, sodio/sal y países.
- `off-3-filtrar.py`: nombre en español (o el principal), primera marca, kcal desde kJ si falta; acepta si kcal cuadra ±15 %
  con 4C+4P+9G (o contando la fibra a 2 kcal/g). Se conservan los 211 productos de la versión anterior que ya no salían.
- Columnas nuevas 8–11: fibra, azúcares, grasa saturada (g) y sodio (mg) por 100 g → el panel de micronutrientes del coach los usa.
- Se descartaron por falta de datos en OFF: 3.290 sin tabla completa, 747 sin nombre, 572 con kcal que no cuadran.

### Naturales (USDA) → `js/realfoods.js`: 600 → 997 alimentos (+ KFC)
- Fuente: USDA FoodData Central (SR Legacy + Foundation, dominio público), copia CSV en Hugging Face
  (`yvfu/FoodData_Central_csv_2025-04-24`): food.csv, food_nutrient.csv, nutrient.csv, food_category.csv.
- `usda/lista_usda.txt`: lista curada a mano (nombre en español; descripción USDA; grupo; medida casera; g).
  Grupo: C = carne (magra/grasa según la regla de gen.py), V = verdura (libre consumo si ≤ 20 kcal), L = lácteo (regla de gen.py), - = sin grupo.
- `usda/match.py` empareja por descripción exacta; `usda/patch.py` descarta duplicados de la base y corrige nombres;
  `usda/build_usda.py` calcula macros (CHO disponibles = totales − fibra), porción de intercambio y micronutrientes.
- Se agregan **al final** de REAL_FOODS para no cambiar los ids de los anteriores.
- `usda/micro_map.txt`: 32 alimentos INTA que no tenían micros, emparejados a mano (solo si kcal ±25 %, proteína ±5 g y grasa ±6 g).

### Jumbo
- No se usó: el sitio no se puede descargar desde el entorno de trabajo y muchas fichas traen la tabla como foto.
  Para un producto puntual que falte, el cliente lo escanea o lo crea con "Producto con etiqueta".

## 4. Porciones del manual de intercambio (v1.108, dic 2026)
- `porciones.py`: asocia 505 alimentos de `js/realfoods.js` a su alimento del manual (`js/intercambio.js` + extras del PDF
  "Porciones de Intercambio" de Joaquín) → grupo, g de 1 porción y medida casera del manual; la medida anterior queda como 2ª medida.
  La lista `MAP` (índice de REAL_FOODS → nombre del manual) está hecha a mano. Idempotente.
- `porciones-off.mjs`: lo mismo para envasados simples de Open Food Facts → `js/offporc.js` (regla por nombre + chequeo de macros).
