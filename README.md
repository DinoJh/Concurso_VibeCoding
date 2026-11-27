# Quta Thakhi Titicaca 🚤

> *Quta Thakhi* (aimara) = "Camino / Ruta del Lago".
> Concurso de Vibe Coding · Temática: **Transporte en la Región Puno** · Horario 1:45 pm – 4:15 pm (27/11/2026)

Plataforma web que une en tiempo real a **pasajeros** y **operadores de embarcaciones** del Lago Titicaca para prevenir naufragios por sobrecarga, oleaje e informalidad, y para dar transparencia a horarios y tarifas en 4 idiomas (ES · EN · Quechua Collao · Aimara).

## Problema
- Naufragio en Capachica (19/09/2026, 3:30 p. m.): bote sin matrícula ni zarpe, sobrecargado con materiales, volcó con oleaje vespertino.
- Oleajes anómalos de hasta 5 m (18/08/2026) y descenso del nivel del lago (oct. 2026).
- Embarcaderos rurales sin control de zarpe ni seguimiento de llegada.
- Barrera idiomática y falta de información unificada de horarios/tarifas/viento.

## Solución (MVP)
**Interfaz Pasajero:** semáforo climático en vivo (Open-Meteo) con línea de tiempo por hora y franja de riesgo 14–17 h, mapa de muelles (DICAPI vs. rurales sin caseta), zarpes activos en vivo, verificador de embarcación, checklist pre-embarque y tarifas referenciales.

**Interfaz Operador:** calculadora de carga segura (pasajeros + kg + viento + tamaño del bote) → `APTO / PRECAUCIÓN / NO ZARPAR`, registro rápido de zarpe, monitor de travesías con confirmación de llegada, simulación de retraso y botón de emergencia.

**Nivel del lago:** gráfico de 12 meses vs. el promedio histórico, profundidad de cada muelle (navegable / poco profundo / no navegable) marcada en el mapa, control deslizante de demo para simular el descenso, y la calculadora del operador advierte del **riesgo de varar** comparando el calado del bote con la profundidad del muelle.

**Simulación de viajes:** las lanchas navegan animadas sobre el mapa. Si una embarcación zarpa sin cumplir los estándares (sobrecarga, bote < 6 m con oleaje, informal sin chalecos), **se hunde a mitad de la travesía** y se activa la alerta y el protocolo de auxilio en todas las ventanas.

**Tiempo real:** las dos interfaces se sincronizan al instante entre ventanas del navegador con `BroadcastChannel` + `localStorage` (sin servidor). Para la demo: abrir `/` y `/?rol=operador` lado a lado.

## Guion de demo (2 min)
1. Abrir `http://localhost:5173/` (Pasajero) y `http://localhost:5173/?rol=operador` (Operador) lado a lado.
2. Mostrar el semáforo con viento en vivo y la franja de riesgo de 14:00 a 17:00. Cambiar idioma ES → QU → AY → EN.
3. Pulsar **▶ Demo**: zarpan 3 lanchas formales y 1 bote informal sobrecargado (Ccotos → Amantaní, como el caso real).
4. El bote informal **naufraga a mitad de ruta** y la alerta salta en ambas ventanas. Abrir el protocolo de emergencia.
5. En el Operador, probar la calculadora (bote < 6 m + carga + viento 🔴 = NO ZARPAR) y confirmar la llegada segura de una lancha.

## Tecnologías
- Vite + JavaScript (ES Modules), sin framework para máxima velocidad.
- Leaflet + teselas oscuras CARTO/OpenStreetMap.
- API Open-Meteo (sin API key) con datos de respaldo si no hay internet.
- CSS propio (animaciones de oleaje, hundimiento y burbujas).

## Ejecutar
```bash
cd quta-thakhi
npm install
npm run dev
```

## Transparencia de datos
- **En vivo:** Open-Meteo (viento, ráfagas, temperatura), mapas Esri World Imagery.
- **Referencial/demo:** horarios, tarifas, catálogo de embarcaciones (matrículas ficticias), rutas aproximadas sobre el agua. Traducciones QU/AY referenciales, a validar con hablantes nativos.

---

## 🤖 Inteligencia Artificial utilizada
- **Claude Code** (app de escritorio, pestaña Code) con el modelo **Claude Sonnet 5.5** (`claude-sonnet-5-5`), de Anthropic.

## 🧩 Skills / herramientas utilizadas
- Lectura de PDF (reglas del concurso).
- WebSearch: investigación de problemáticas de transporte en Puno (accidentes viales, informalidad, crisis del transporte lacustre).
- Herramientas de archivos (Write/Edit), terminal (PowerShell/Bash) para scaffolding con Vite, npm y git.
- Navegador integrado (Claude Browser) para probar la app en vivo.
- Memoria persistente de Claude Code (reglas del concurso).

## 📝 Historial de prompts
1. *"Buen día, estamos participando en una competencia de vibe coding y queremos que tengas el contexto... Adjuntamos el PDF 'Reglas Concurso de Vibe Coding_final.pdf'... La temática es TRANSPORTE EN LA REGIÓN PUNO... Puedes empezar investigando y explorando problemáticas con sus respectivas soluciones."*
   → Claude leyó las reglas, investigó en la web y propuso 5 ideas (mapa en vivo, verificador QR, transporte lacustre, mapa de riesgo vial, rutas de Juliaca).
2. *"Nos interesa una propuesta que tenga que ver con el lago... necesitamos diseñar y construir Quta Thakhi Titicaca..."* (especificación completa: problema con 5 puntos, Interfaz Cliente, Interfaz Operador, módulo de emergencia, API Open-Meteo, coordenadas reales de muelles, tarifas, vocabulario quechua/aimara) *"...Además queremos simular los viajes, por ejemplo ver un barco y si no cumple los estándares que se hunda en pleno viaje."*
   → Claude propuso la arquitectura (Vite + Leaflet + BroadcastChannel) y construyó el MVP.
3. *"Cabe mencionar que este es el link de GitHub donde estaremos trabajando: https://github.com/DinoJh/Concurso_VibeCoding.git"*
   → Se configuró el remoto y se hicieron los commits dentro del horario permitido.
4. *"Pulir para la demo"*
   → Claude agregó el botón **▶ Demo** (escenario automático con 4 travesías, una de ellas naufraga), contadores en vivo sobre el mapa y verificó la sincronización entre dos pestañas.
5. *"Respondiendo a tu pregunta podemos agregar lo que mencionas, pero primero necesito que descargues las dependencias o librerías necesarias para poder ejecutar el programa"*
   → Claude ejecutó `npm install` (leaflet 1.9.4, vite 8.4.0) y agregó el módulo **Nivel del lago** (serie referencial, profundidad por muelle, riesgo de varar, sincronizado entre ventanas).
