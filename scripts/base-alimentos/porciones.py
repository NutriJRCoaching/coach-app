# Porciones de intercambio del MANUAL de Joaquín → base de alimentos reales (js/realfoods.js)
# Manual = js/intercambio.js (su "Base de Datos NT", la misma de los planes) + los pocos alimentos que solo
# aparecen en su guía PDF "Porciones de Intercambio" (PDF_EXTRA).
# Para cada alimento de REAL_FOODS que corresponde a uno del manual se asigna:
#   grupo = el del manual · g por porción = gramos del manual · medida casera = la del manual (con sus gramos)
# La medida casera anterior (si había otra, ej. "1 pechuga") pasa a las columnas 10–11 como 2ª medida.
# Uso: python3 scripts/base-alimentos/porciones.py   (reescribe js/realfoods.js; se puede correr varias veces)
import json, subprocess, re, os
ROOT = os.path.dirname(os.path.abspath(__file__)) + "/../.."
node = lambda code: json.loads(subprocess.check_output(["node", "-e", code], cwd=ROOT))
IC = {r[0]: (r[1], r[2], r[3]) for r in node("import('./js/intercambio.js').then(m=>console.log(JSON.stringify(m.INTERCAMBIO)))")}
PDF_EXTRA = {  # (grupo, medida, g) — de la guía PDF, no están en intercambio.js
  "Pan de molde blanco": ("Cereales", "2 rebanadas", 60), "Pan rallado": ("Cereales", "2 cdas colmadas", 35),
  "Crutones": ("Cereales", "1 taza", 35), "Fideos de arroz cocidos": ("Cereales", "¾ taza", 130),
  "Pan pita blanco o integral": ("Cereales", "1 ½ unidades", 60), "Granola": ("Cereales", "⅓ taza", 30),
  "Yuca": ("Cereales", "½ taza", 120), "Berros": ("Verduras libre consumo", "2 tazas", 100),
  "Repollo morado": ("Verduras libre consumo", "½ taza", 30), "Rúcula": ("Verduras libre consumo", "1 taza", 40),
  "Porotos verdes crudos": ("Verduras generales", "¾ taza", 70), "Arándanos": ("Frutas", "¾ taza", 115),
  "Mango": ("Frutas", "½ taza", 100),
}
M = {**{k: v for k, v in IC.items() if v[0]}, **PDF_EXTRA}
OIL = "Aceite de maravilla"  # aceites puros que el manual no nombra = misma porción (4 cdtas · 20 g)
MAP = {
 # Aceites y grasas
 286:"Aceite de canola", 287:OIL, 288:"Aceite de maíz", 289:"Aceite de maravilla", 290:"Aceite de oliva", 291:"Aceite de oliva",
 292:OIL, 293:OIL, 294:"Aceite de soya", 974:OIL, 975:OIL, 976:OIL, 977:OIL, 875:OIL,
 295:"Crema chantilly", 297:"Crema ácida líquida", 553:"Crema espesa", 872:"Crema espesa", 298:"Grasa animal",
 299:"Manteca vegetal", 979:"Manteca de cerdo/chicharrones", 300:"Mantequilla/margarina", 876:"Mantequilla/margarina",
 301:"Mantequilla/margarina", 302:"Margarina diet", 303:"Margarina diet", 304:"Mayonesa", 305:"Mayonesa",
 122:"Tocino", 909:"Tocino", 112:"Paté",
 # Alimentos ricos en lípidos
 36:"Quesos untables", 195:"Almendras/saladas", 820:"Almendras/saladas", 196:"Avellanas", 841:"Avellanas",
 199:"Maní/salado", 201:"Maní/salado", 202:"Nueces", 205:"Pistacho", 826:"Pistacho", 360:"Aceitunas (grasa)",
 361:"Aceitunas (grasa)", 399:"Palta (grasa)", 400:"Palta (grasa)", 586:"Mantequilla de Maní", 827:"Mantequilla de Maní",
 828:"Mantequilla de Maní", 830:"Mix frutos secos",
 # Azúcar y dulces
 404:"Azúcar", 405:"Azúcar", 588:"Azúcar", 1018:"Azúcar", 407:"Miel de abeja", 408:"Miel de palma", 527:"Salsa de tomates o kétchup",
 1022:"Mermelada", 427:"Mermelada", 428:"Mermelada", 429:"Mermelada sin azucar", 1028:"Gomitas", 422:"Jalea en polvo",
 425:"Dulce de membrillo", 426:"Manjar", 1024:"Manjar", 451:"Néctar promedio", 453:"Néctar promedio", 455:"Néctar promedio",
 456:"Néctar promedio", 452:"Jugo larga vida diet", 454:"Jugo larga vida diet", 457:"Jugo larga vida diet", 458:"Jugo larga vida diet",
 465:"Bebida gaseosa", 467:"Bebida gaseosa", 468:"Bebida gaseosa", 469:"Bebida gaseosa",
 409:"Alfajor", 412:"Berlín", 413:"Biscochos simple o relleno", 420:"Chocolate de leche", 416:"Chocolate c/maní, almendras o cereal",
 435:"Pie de limón", 436:"Strudel de manzana", 437:"Sustancia simple o con grasa", 438:"Sustancia simple o con grasa",
 # Lácteos
 1:"Leche de cabra", 2:"Leche entera pasteurizada", 842:"Leche entera pasteurizada", 847:"Leche entera pasteurizada",
 5:"Leche larga vida semidescremada", 12:"Leche larga vida semidescremada", 843:"Leche larga vida semidescremada", 844:"Leche larga vida semidescremada",
 9:"Leche Descremada", 845:"Leche Descremada", 848:"Leche cultivada descremada",
 4:"Leche líquida saborizada", 6:"Leche líquida saborizada", 7:"Leche líquida saborizada", 8:"Leche líquida saborizada", 846:"Leche líquida saborizada",
 10:"Leche en polvo 26% MG", 11:"Leche en polvo 26% MG", 13:"Leche en polvo 12-18% MG", 14:"Leche en polvo 12-18% MG",
 16:"Leche en polvo 0-2%", 17:"Leche en polvo 0-2%", 15:"Leche Purita Cereal", 19:"Leche evaporada", 18:"Leche condensada",
 20:"Quesillo", 22:"Quesillo", 21:"Quesillo light", 37:"Ricota", 858:"Ricota", 597:"Leche de soya", 42:"Tofu", 811:"Tofu",
 431:"Mousse vainilla", 39:"Yogurt descremado", 851:"Yogurt descremado", 549:"Yogurt griego descremado",
 38:"Yogurt con sabor", 854:"Yogurt con sabor", 44:"Yogurt con frutas", 45:"Yogurt con frutas", 43:"Yogurt con frutas",
 439:"Arroz con leche", 440:"Flan promedio", 441:"Flan promedio", 443:"Leche asada", 444:"Sémola con leche y caramelo",
 23:"Queso chanco, mantecoso", 30:"Queso chanco, mantecoso", 24:"Queso cheddar, pategrás", 33:"Queso cheddar, pategrás",
 29:"Queso gouda", 35:"Queso holandés, rincón, suizo", 865:"Queso holandés, rincón, suizo", 866:"Queso holandés, rincón, suizo",
 26:"Queso de cabra", 32:"Queso Parmesano", 34:"Queso Parmesano", 868:"Queso Parmesano",
 # Carnes altas en grasa
 85:"Cazuela (vacuno)", 76:"Lomo vetado", 570:"Lomo vetado", 891:"Lomo vetado", 73:"Huachalomo", 78:"Plateada", 573:"Plateada",
 898:"Asado de tira / osobuco", 897:"Asado de tira / osobuco", 83:"Carne molida corriente", 565:"Carne molida corriente",
 566:"Carne molida corriente", 567:"Carne molida corriente", 886:"Carne molida corriente", 887:"Carne molida corriente",
 64:"Pernil pierna (cordero/cerdo)", 117:"Pernil pierna (cordero/cerdo)", 907:"Pernil pierna (cordero/cerdo)",
 60:"Chuleta de cordero y cerdo", 61:"Chuleta de cordero y cerdo", 66:"Chuleta de cordero y cerdo", 575:"Chuleta de cordero y cerdo",
 56:"Cazuela de cordero y cerdo", 65:"Cazuela de cordero y cerdo", 99:"Lengua cocida", 100:"Lengua cocida", 105:"Ubre", 121:"Seso cocido",
 120:"Salame", 968:"Salame", 123:"Turín", 101:"Jamón crudo", 102:"Jamón", 124:"Vienesa", 126:"Vienesa", 971:"Vienesa",
 125:"Vienesa de pavo", 119:"Queso de cabeza", 109:"Longaniza", 110:"Mortadela", 118:"Prieta",
 155:"Jurel en aceite o agua", 156:"Jurel en aceite o agua", 949:"Jurel en aceite o agua", 148:"Atún en aceite",
 167:"Sardinas en aceite", 950:"Sardinas en aceite", 168:"Sardina española", 131:"Cholgas en aceite", 134:"Choritos en aceite",
 135:"Erizos", 149:"Cojinova, mero, sierra", 159:"Cojinova, mero, sierra", 169:"Cojinova, mero, sierra",
 170:"Trucha de cultivo", 171:"Trucha de cultivo", 172:"Trucha de cultivo", 164:"Salmón crudo", 165:"Salmón crudo", 166:"Salmón crudo",
 560:"Truto corto de pollo (sin hueso)", 561:"Truto corto de pollo (sin hueso)", 922:"Truto corto de pollo (sin hueso)", 923:"Truto corto de pollo (sin hueso)",
 888:"Hamburguesa de vacuno",
 # Carnes bajas en grasa
 75:"Lomo liso", 569:"Lomo liso", 892:"Lomo liso", 72:"Filete y asiento picana", 77:"Filete y asiento picana", 571:"Filete y asiento picana",
 572:"Filete y asiento picana", 893:"Filete y asiento picana", 79:"Pollo ganso", 894:"Pollo ganso", 80:"Posta negra", 81:"Posta rosada",
 568:"Posta negra", 895:"Posta negra", 84:"Carne molida (tártaro)", 564:"Carne molida (tártaro)", 69:"Pulpa de cordero",
 68:"Pulpa de cerdo", 906:"Pulpa de cerdo", 67:"Filete de cerdo", 905:"Filete de cerdo", 50:"Pato cocido (sin piel)", 933:"Pato cocido (sin piel)",
 51:"Pollo cocido", 558:"Pollo cocido", 559:"Pollo cocido", 920:"Pollo cocido", 929:"Pollo cocido", 58:"Pierna de pavo", 932:"Pierna de pavo",
 92:"Charqui", 70:"Conejo crudo o cocido", 71:"Conejo crudo o cocido", 918:"Conejo crudo o cocido", 86:"Contre de pollo cocido",
 87:"Corazón cocido", 903:"Corazón cocido", 90:"Riñón cocido", 89:"Guatita cruda", 88:"Criadillas", 95:"Carne vegetal",
 104:"Jamón de pavo", 106:"Jamón de pavo", 107:"Jamón de pavo", 113:"Jamón de pavo", 114:"Jamón de pavo", 900:"Carne mechada (cocida)",
 972:"Hamburguesa de pollo", 138:"Machas en conserva", 175:"Ovas promedio", 147:"Atún en agua",
 142:"Camarón (todo tipo)", 143:"Camarón (todo tipo)", 581:"Camarón (todo tipo)", 954:"Camarón (todo tipo)", 955:"Camarón (todo tipo)",
 130:"Cholga", 132:"Choritos", 133:"Choritos", 582:"Choritos", 963:"Choritos", 146:"Jaiba (todo tipo)", 956:"Jaiba (todo tipo)",
 127:"Almejas", 583:"Almejas", 128:"Almejas en conserva al agua", 140:"Ostras", 161:"Pejerrey", 141:"Piure",
 150:"Carpa, corvina, congrio", 151:"Carpa, corvina, congrio", 152:"Carpa, corvina, congrio", 153:"Carpa, corvina, congrio", 948:"Carpa, corvina, congrio",
 154:"Jurel, lenguado, merluza", 157:"Jurel, lenguado, merluza", 158:"Jurel, lenguado, merluza", 579:"Jurel, lenguado, merluza",
 946:"Jurel, lenguado, merluza", 947:"Jurel, lenguado, merluza", 160:"Pejegallo, roncador, reineta", 162:"Pejegallo, roncador, reineta",
 163:"Pejegallo, roncador, reineta", 580:"Pejegallo, roncador, reineta",
 46:"Clara de huevo", 47:"Huevo de codorniz", 48:"Huevo entero", 555:"Huevo entero", 880:"Huevo entero",
 # Leguminosas secas
 177:"Arveja seca cruda", 180:"Harina cruda de arveja", 181:"Garbanzo cocido", 804:"Garbanzo cocido", 182:"Garbanzo crudo",
 183:"Harina precocida de garbanzo", 184:"Haba seca", 186:"Harina cruda de lenteja", 187:"Lenteja cocida", 805:"Lenteja cocida",
 188:"Lenteja cruda", 806:"Lenteja cruda", 189:"Poroto cocido", 798:"Poroto cocido", 799:"Poroto cocido", 800:"Poroto cocido",
 801:"Poroto cocido", 802:"Poroto cocido", 803:"Poroto cocido", 190:"Poroto crudo", 194:"Poroto crudo",
 # Cereales, papas y leguminosas frescas
 178:"Arveja cruda o cocida", 665:"Arveja cruda o cocida", 523:"Arveja cruda o cocida", 179:"Arvejitas enlatadas o cocidas",
 185:"Haba cocida", 193:"Poroto granado crudo", 203:"Castaña", 524:"Castaña", 206:"Piñón", 213:"Crutones",
 215:"Pan centeno molde", 218:"Marraqueta / Hallulla", 220:"Marraqueta / Hallulla", 219:"Pan integral molde", 770:"Pan integral molde",
 221:"Pan de molde blanco", 223:"Pan pita blanco o integral", 773:"Pan pita blanco o integral", 224:"Pan rallado",
 226:"Tortilla de taco", 518:"Tortilla de taco", 227:"Arroz cocido", 744:"Arroz cocido", 745:"Arroz cocido", 746:"Arroz cocido",
 228:"Arroz crudo", 229:"Arroz integral cocido", 230:"Arroz integral crudo", 231:"Cabritas", 782:"Cabritas",
 232:"Choclo crudo", 233:"Choclo cocido", 539:"Choclo cocido", 234:"Choclo congelado", 704:"Choclo congelado",
 235:"Mote trigo", 237:"Quínoa cocida", 238:"Quínoa cruda", 241:"Avena", 751:"Avena", 242:"Corn flakes", 243:"Granola", 796:"Granola",
 245:"Cous Cous cocido", 246:"Cous Cous crudo", 247:"Fideos cocidos", 515:"Fideos cocidos", 764:"Fideos cocidos",
 248:"Fideos crudos", 514:"Fideos crudos", 249:"Fideos de arroz cocidos", 254:"Champaña (galleta)",
 257:"Galletas de Arroz", 259:"Galletas de Arroz", 260:"Galletas de Arroz", 261:"Galletas de Arroz", 272:"Galletas de Arroz",
 264:"Soda (galleta)", 271:"Galleta de agua", 268:"Galletas de vino", 269:"Galletas de vino",
 273:"Chuchoca", 275:"Harina de trigo", 516:"Harina de trigo", 276:"Harina tostada", 278:"Chuño", 279:"Maicena", 280:"Sémola", 281:"Tapioca",
 282:"Camote", 522:"Camote", 283:"Papa cocida o cruda", 284:"Papa cocida o cruda", 285:"Papa cocida o cruda", 678:"Papa cocida o cruda",
 679:"Papa cocida o cruda", 702:"Yuca", 765:"Pan Hamburguesa",
 # Frutas
 362:"Arándanos", 712:"Arándanos", 364:"Caqui", 365:"Cerezas", 366:"Chirimoya", 367:"Ciruelas", 368:"Ciruelas desecadas",
 370:"Damasco", 372:"Durazno", 373:"Duraznos en conserva", 374:"Frambuesa", 375:"Frutilla", 714:"Frutilla", 377:"Grosella",
 381:"Higos", 382:"Higos secos", 383:"Huesillos", 384:"Kiwi", 385:"Limón", 386:"Mandarina", 369:"Mandarina", 387:"Mango",
 388:"Manzana", 389:"Manzana", 390:"Manzana", 391:"Manzana", 392:"Manzana", 393:"Manzana", 394:"Melón", 721:"Melón", 722:"Melón",
 395:"Membrillo", 396:"Mora", 715:"Mora", 397:"Naranja", 398:"Níspero", 401:"Papaya", 402:"Pasas", 403:"Pepino dulce",
 541:"Plátano", 542:"Pera", 543:"Uva", 544:"Piña", 733:"Piña enlatada", 545:"Tuna", 546:"Sandía", 728:"Pera/manzana desecada",
 736:"Compota de fruta", 446:"Jugo de naranja/limón natural", 449:"Jugo de naranja/limón natural", 450:"Jugo de pomelo natural",
 # Verduras
 306:"Acelga cruda", 307:"Acelga cocida", 308:"Achicoria", 309:"Ajo", 536:"Alcachofa cocida", 534:"Berenjena cocida",
 315:"Betarraga cruda", 529:"Betarraga cocida", 530:"Brócoli cocido", 698:"Brócoli cocido", 317:"Cebolla cruda", 528:"Cebolla cruda",
 318:"Cebollín", 671:"Cebollín", 319:"Champiñones crudos", 320:"Champiñones cocidos/enlatados", 325:"Champiñones cocidos/enlatados",
 326:"Cochayuyo", 531:"Coliflor cocida", 535:"Espárragos cocidos", 330:"Espinaca cruda", 331:"Espinaca cocida", 697:"Espinaca cocida",
 339:"Penca", 343:"Pimentón verde/rojo", 344:"Pimentón verde/rojo", 684:"Pimentón verde/rojo", 345:"Poroto verde enlatado",
 346:"Porotos verdes crudos", 532:"Porotos verdes cocidos", 350:"Repollitos de Bruselas cocidos", 351:"Repollo", 352:"Repollo morado",
 353:"Tomate crudo", 354:"Ulte", 355:"Zanahoria cocida", 356:"Zanahoria cruda", 693:"Zanahoria cruda",
 533:"Zapallo cocido", 668:"Zapallo cocido", 695:"Zapallo cocido", 311:"Apio", 313:"Berros", 328:"Endivia",
 333:"Lechuga", 334:"Lechuga", 335:"Lechuga", 675:"Lechuga", 676:"Lechuga", 340:"Pepino", 341:"Pickle", 342:"Pickle",
 348:"Rabanito", 358:"Zapallo italiano crudo", 359:"Zapallo italiano cocido", 538:"Rúcula",
}
GRAMS_ONLY = re.compile(r"^\d+\s*g\b")  # "6 g": no sirve como medida casera

rows = node("import('./js/realfoods.js').then(m=>console.log(JSON.stringify(m.REAL_FOODS)))")
src = open(ROOT + "/js/realfoods.js", encoding="utf-8").read().split("\n")
start = next(i for i, l in enumerate(src) if l.startswith("export const REAL_FOODS")) + 1
end = next(i for i in range(start, len(src)) if src[i].startswith("];"))
rowpos = [i for i in range(start, end) if src[i].lstrip().startswith("[")]
assert len(rowpos) == len(rows), (len(rowpos), len(rows))
changes, report = 0, []
for i, key in MAP.items():
    r = rows[i]
    if key not in M: raise SystemExit(f"No está en el manual: {key} (fila {i} {r[0]})")
    cat, med, g = M[key]
    while len(r) < 12: r.append(None)
    old = (r[1], r[6], r[7], r[8])
    if r[10] is None and r[7] and r[8] and r[7] != med: r[10], r[11] = r[7], r[8]  # conserva la medida anterior como 2ª
    r[1], r[6] = cat, g
    if not GRAMS_ONLY.match(med): r[7], r[8] = med, g
    if r[10] == r[7]: r[10] = r[11] = None
    if old != (r[1], r[6], r[7], r[8]): changes += 1
    report.append(f"{r[0]}\t{old[0]} → {cat}\t{old[1]} → {g} g\t{old[2] or '—'} ({old[3] or '—'} g) → {r[7]} ({r[8]} g)\t[{key}]")
fmt = lambda v: "null" if v is None else json.dumps(v, ensure_ascii=False) if isinstance(v, str) else (str(int(v)) if float(v).is_integer() else str(v))
for k, r in enumerate(rows):
    if k not in MAP: continue
    while len(r) > 10 and r[-1] is None: r.pop()
    src[rowpos[k]] = "  [" + ",  ".join(fmt(v) for v in r) + "]" + ("," if k < len(rows) - 1 else "")
open(ROOT + "/js/realfoods.js", "w", encoding="utf-8").write("\n".join(src))
open("/tmp/porciones-reporte.tsv", "w").write("alimento\tgrupo\tg porción\tmedida casera\tmanual\n" + "\n".join(report))
print(f"{len(MAP)} alimentos asociados al manual · {changes} cambiaron")
