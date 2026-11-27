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
Un **sistema de transporte lacustre** con dos roles conectados en tiempo real:

**⚓ Operador (dueño de barco / capitán de muelle)**
1. **Probar embarcación:** elige barco, ruta, pasajeros, carga y chalecos. El sistema evalúa 5 pruebas (matrícula, chalecos, carga, viento según eslora y calado vs. profundidad del muelle) y lanza una **simulación de travesía** sobre el mapa. Si el barco no cumple, **se hunde a mitad de ruta**.
2. **Flota y publicación:** los barcos que superan la simulación quedan *Aprobados* y el operador los **pone en producción** (hora y precio). Los reprobados no pueden publicarse.
3. **Viajes con pasajeros:** zarpe real (bloqueado si el clima lo vuelve crítico), seguimiento, confirmación de llegada segura, retraso y SOS.
4. **Nivel del lago:** profundidad por muelle y riesgo de varar.

**🎫 Pasajero (turista / poblador)**
- Clima en lenguaje simple (☀️ / 🌬️ / ⛈️) y franja horaria por colores.
- **Viajes disponibles:** solo barcos aprobados y publicados, con hora, precio, asientos libres y sello **🛡 Barco seguro** (muestra las pruebas superadas).
- **Comprar boleto** con código tipo QR y recordatorio de seguridad con íconos.
- **Mis boletos:** estado del viaje y su barco en el mapa (el pasajero no ve las pruebas internas del operador ni los viajes de otros).

Diseño claro con paleta *Agua* (Azul Océano, Cian Agua, Aguamarina, Espuma de Mar), textos cortos, botones grandes y 4 idiomas.

**Tiempo real:** las dos interfaces se sincronizan al instante entre ventanas con `BroadcastChannel` + `localStorage` (sin servidor).

## Guion de demo (2 min)
1. Abrir `http://localhost:5173/` (Pasajero) y `http://localhost:5173/?rol=operador` (Operador) lado a lado.
2. Operador → **▶ Demo**: se prueban 3 barcos. Dos aprueban y el bote informal sobrecargado (Ccotos → Amantaní, como el caso real del 19/09/2026) **se hunde** en la simulación.
3. Operador → **Publicar** el barco aprobado. En la ventana del Pasajero aparece al instante en *Viajes disponibles*.
4. Pasajero → **Comprar** boleto (ver sello 🛡 Barco seguro y código QR).
5. Operador → **Zarpar**. El pasajero ve su barco navegando en el mapa; el operador confirma la llegada segura.

## Tecnologías
- Vite + JavaScript (ES Modules), sin framework para máxima velocidad.
- Leaflet + imágenes satelitales Esri World Imagery (sin API key).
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
6. *"Encontramos ciertos aspectos que pueden mejorarse: 1) varios barcos parecen caminar por tierra; 2) la interfaz debería ser sencilla, sin tanto texto, para personas de todas las edades; 3) el pasajero ve zarpes en vivo — indaga si es correcto y corrige errores similares; 4) el pasajero debe poder separar boletos, ver qué barcos están disponibles y si son seguros; 5) el operador prueba los barcos y si pasan las simulaciones los pone en producción y al pasajero le aparecen para comprar; 6) diseño elegante y profesional con la paleta de colores adjunta (Agua)."*
   → Claude recalibró las rutas sobre el agua con la imagen satelital, rediseñó el flujo (prueba → aprobación → publicación → venta de boletos → zarpe), ocultó al pasajero las pruebas internas y los viajes ajenos, y aplicó un diseño claro con la paleta Agua.
7. *"Completar QU y AY"*
   → Claude tradujo al quechua collao y aimara (referencial) todos los textos nuevos del flujo de boletos, pruebas y flota, y verificó en el navegador que no quedara texto en español.
