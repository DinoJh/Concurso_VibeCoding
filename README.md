# Quta Thakhi Titicaca 🚤

> *Quta Thakhi* (aimara) = "Camino / Ruta del Lago".
> Concurso de Vibe Coding · Temática: **Transporte en la Región Puno** · Horario 1:45 pm – 4:15 pm (27/11/2026)

🌐 **Demo en vivo:** https://concurso-vibe-coding.vercel.app (Pasajero) · https://concurso-vibe-coding.vercel.app/?rol=operador (Operador)

### 🔐 Usuarios de demostración
| Rol | Usuario | Contraseña |
|---|---|---|
| Pasajero | `pasajero` | `pasajero123` |
| Operador | `operador` | `operador123` |

*(Solo para la demo; la sesión es por pestaña, así se pueden abrir ambos roles lado a lado.)*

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

## Guion de demo (qué apretar)
Abrir dos ventanas lado a lado: **Pasajero** `http://localhost:5173/` y **Operador** `http://localhost:5173/?rol=operador`.

### Viajes para probar (Operador → paso 1 "Probar embarcación" → ▶ Simular travesía de prueba)
| Resultado esperado | Embarcación | Ruta | Pasajeros | Carga | Chalecos |
|---|---|---|---|---|---|
| ✅ Llega seguro | Kantuta del Titicaca (14 m) | Puno → Puerto Chilcano (Taquile) | 25 | 300 | ✔ |
| ✅ Llega seguro | Mallku Express (9 m) | Puno → Uros | 12 | 100 | ✔ |
| ✅ Llega seguro | Totora Qhana (7 m) | Llachón → Amantaní | 6 | 120 | ✔ |
| ☠ **Se hunde** (sobrecarga 155 % + informal, caso real 19/09/2026) | (sin nombre) fibra 5 m | Ccotos/Teq'es → Incatiana | 6 | 400 | ✖ |
| ☠ **Se hunde** (sobrecarga + bote < 6 m) | Qutañ Wawa (5.5 m) | Chifrón → Amantaní | 7 | 250 | ✖ |
| ☠ **Se hunde** (sobrecarga de un barco formal) | Willka Uta (6.5 m) | Luquina → Huayllano | 8 | 400 | ✔ |
| ✕ **Reprobado por calado** (canal poco profundo) | Inti Wayra (12 m) | Puno → Uros | 15 | 100 | ✔ |
| ☠ **Se hunde por viento** | cualquier bote < 6 m con carga | cualquier ruta | — | — | — | con 🔴 en *forzar viento* |

### Varios a la vez
Paso 2 "Flota": marcar casillas (o **☑ Todos**) → **▶ Probar seleccionados**. **▶ Demo** reinicia y prueba los 7 barcos (5 aprueban, 2 informales se hunden).

### Fecha, hora y saturación
- En el paso 1 elegir **📅 Fecha y hora de zarpe**: la evaluación usa el **viento pronosticado para esa hora** (Open-Meteo, 3 días).
- Si otro barco ya está programado ±30 min en el mismo corredor (mismo muelle o bahía de Puno), aparece **⚠ Ruta saturada: riesgo de choque** y el sistema **recomienda otra hora** sin cruces ni viento rojo → botón **🕒 Usar hora recomendada**.
- Ejemplo: probar Kantuta (Puno → Taquile) a una hora; luego elegir Inti Wayra, Puno → Amantaní, a la misma hora → aviso de saturación + hora sugerida.

### Publicar y vender
1. Barco aprobado → precio → **Publicar** (usa la fecha/hora probada). Aparece al instante al Pasajero.
2. Pasajero: **🛡 Barco seguro** (pruebas superadas) → **Comprar** → nombre y cantidad → boleto con QR.
3. Operador paso 3: **⛵ Zarpar** → el pasajero ve su barco en el mapa → **✓ Confirmar llegada**. **SOS** abre el protocolo de emergencia.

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
- **Lectura de PDF**: reglas del concurso (`Reglas Concurso de Vibe Coding_final.pdf`).
- **WebSearch**: investigación de problemáticas de transporte en Puno (accidentes viales, informalidad, crisis del transporte lacustre por la sequía).
- **Herramientas de archivos** (Write / Edit / Read) y **terminal** (PowerShell / Bash / Python) para generar y modificar el código.
- **npm / Vite**: creación del proyecto, instalación de dependencias (`leaflet`, `vite`) y compilación.
- **Git / GitHub**: commits y push dentro del horario permitido (1:45 pm – 4:15 pm).
- **Navegador integrado (Claude Browser)**: pruebas en vivo, capturas, consola de errores y verificación de sincronización entre dos pestañas.
- **Memoria persistente de Claude Code**: reglas y contexto del concurso.
- **APIs/datos abiertos**: Open-Meteo (clima por hora), Esri World Imagery (mapa satelital), Leaflet (mapa).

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
8. *"Quiero que pongas ejemplos para poder explicarlo, tal vez un barco que funcione y otro que se hunda, y dime qué apretar para la demostración. Además necesito probar uno por uno, que pueda probar varios a la vez."*
   → Claude agregó los botones **Ejemplo seguro** / **Ejemplo que se hunde**, la selección múltiple de barcos con **Probar seleccionados** (pruebas simultáneas con configuración sugerida por barco), amplió **▶ Demo** a los 7 barcos y escribió el guion de demostración.
9. *"Vale pero caminó por tierra, y no pongas ejemplos en el software, solo dime cuáles viajes son peligrosos para probarlo yo. Como último ponle la fecha para ver a qué hora sería, y si dos barcos por así decirlo chocan que recomiende otra hora el sistema si está muy saturado de viajes (posibles choques)."*
   → Claude corrigió la ruta Ccotos → Incatiana por el agua, quitó los botones de ejemplo (la tabla de viajes peligrosos está en este README), agregó fecha y hora de zarpe con viento pronosticado para esa hora, y la detección de saturación (±30 min en el mismo corredor) con recomendación automática de otra hora.
10. *"Y adjunta todo tal como solicitan las reglas, ya que probablemente sea lo último que realicemos por temas de tiempo."*
    → Claude completó este README con la IA usada, los skills/herramientas, el historial completo de prompts y el guion de demostración, e hizo el commit final dentro del horario.
11. *"De acuerdo, como último te confirmo que esta es la URL utilizada: https://concurso-vibe-coding.vercel.app — ya está vinculado a GitHub y está desplegado. Dicho esto, gracias."*
    → Claude agregó la URL de despliegue (Vercel) al README.
12. *"Nos comunicaron que es hasta las 4:15 pm. ¿Puedes separar los módulos de pasajero y operador en un login para tener esta página más ordenada, y dame los usuarios por default, 1 de cada uno?"*
    → Claude agregó una pantalla de inicio de sesión con un usuario de demostración por rol (sesión por pestaña) y botón Salir.
13. *"Pon un login mucho más profesional con una imagen de fondo, aunque sea navega y sácalo de internet, que se vea bien visualmente siguiendo el diseño de agua."*
    → Claude rediseñó el login con la imagen satelital real del Lago Titicaca (Esri) de fondo, velo degradado de la paleta Agua, olas animadas, panel de presentación y tarjeta translúcida.
14. *"Aunque el diseño es llamativo puedes usar este fondo que te estoy adjuntando (foto de las Islas Flotantes de los Uros). Una vez completado eso sube todo según los requerimientos, y fue un placer trabajar contigo."*
    → Claude reemplazó el fondo del login por la foto de los Uros proporcionada por el equipo, conservando el velo Agua y las olas, y subió el commit final.
