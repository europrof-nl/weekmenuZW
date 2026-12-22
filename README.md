<p align="center"><img src="weekmenu-logo.png" width="160" alt="Weekmenu"></p>

# Weekmenu

App para planear el menú semanal de la cocina (ZW / EP): **Apps Script + Google Sheets**, en neerlandés y español.
Es la app hermana de la *Planning*: mismo diseño, mismo PIN, mismo estilo de trabajo.

## Qué hace

- **Menú semanal** en formato PDF (dos hojas: *Warme maaltijd* y *Keukenbord*, A4 horizontal) o en formato app (un día por tarjeta, cómodo en el móvil).
- **Menú rotativo** de N semanas que llena solo las semanas futuras. Lo cambiado a mano queda marcado (◤) y se puede devolver a la rotación (↺).
- **Desplegables en cada casilla**: platos de su categoría, primero los favoritos que hace tiempo no se dan; en las filas de texto, los textos usados antes.
- **Avisos**: ↻ si un plato se repite en menos de X días, ⚠ si choca con una dieta activa.
- **✨ Completar**: propone platos para las casillas vacías; todo se puede cambiar antes de aplicar.
- **Biblioteca de platos e ideas**: receta, apto para (vegetariano, sin gluten, sin lactosa…), decoración, ración, ingredientes, preparación/horno y estado (💡 idea · 🧪 por probar · ✓ probado). Se llena con *Importar banco de ideas* desde las pestañas `ideen soepen`, `lente ideen`, `Pro ALe` y `ervaringen oven`.
- **Personas por comida**, conectado con la **Maaltijdlijst**: lo apuntado o, si todavía no hay nadie, la media de actividades del mismo tipo (≈). Con las dietas del grupo y aviso si un plato no consta como apto.
- **Decoración automática**: al elegir un plato con decoración conocida, la fila de decoración se llena sola.
- **Dietas** por periodo y **calendario de actividades** (importa la exportación `CDR_ZW_ALL_….xlsx`).
- **Todo configurable** en ⚙ ▸ Ajustes: filas, secciones, colores, categorías, nombres en español, PIN.
- **Importa los menús antiguos** de la hoja *5 weken menu* (formato de bloques por semana).

## Archivos

| Archivo | Qué es |
|---|---|
| `index.html` | Página de entrada para GitHub Pages: abre la app |
| `apps-script/Code.gs` | Servidor (Apps Script): lee y guarda en la hoja |
| `apps-script/Index.html` | La página de la app |
| `apps-script/appsscript.json` | Manifiesto del proyecto (zona horaria, web app) |
| `weekmenu-logo.svg/.png` | Logo |

## Instalar

1. Crea una Google Sheet nueva ▸ **Extensiones ▸ Apps Script**.
2. Pega `apps-script/Code.gs` y crea un archivo HTML llamado **`Index`** con el contenido de `apps-script/Index.html`.
3. Recarga la hoja: aparece el menú **Weekmenu** ▸ *Crear pestañas de la app*.
4. (Opcional) **Weekmenu ▸ Importar menús antiguos…** con la URL de la hoja antigua.
5. **Implementar ▸ Nueva implementación ▸ Aplicación web**.
6. PIN inicial: `1234` — cámbialo en ⚙ ▸ Ajustes.

Pestañas que crea: `Instellingen`, `Menu`, `Rotatie`, `Gerechten`, `Diëten`, `Kalender`, `Log`.
