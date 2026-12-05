# opencode-desktop-prompt-enhancer

[English](README.md) | [简体中文](README.zh.md) | [日本語](README.ja.md) | [한국어](README.ko.md) | [Español](README.es.md) | [Français](README.fr.md)

Plugin GUI para OpenCode **Desktop** (canal experimental) y una guarda de tiempo de ejecución en el servidor. Reescribe el borrador del composer de la sesión con el **modelo actual** para convertirlo en un prompt más claro y ejecutable, en dos estilos —una instrucción de cuatro secciones o una guiada de cinco— y evita que los agentes vuelvan a decidir el idioma de razonamiento.

## Qué hace

- **Enhance** — el comando `/enhance` o la píldora **Enhance** situada encima del composer. Lee el borrador actual como texto plano (las menciones `@text` se leen; los adjuntos no), lo reescribe con el modelo actual del composer y escribe el resultado **directamente en el composer**. No hay vista previa ni diálogo de confirmación.
- **Enhance 2 (guiado)** — el comando `/enhance2` o la píldora **Enhance 2**. La reescritura usa cinco secciones — `## Goal`, `## Context`, `## Done Looks Like`, `## Avoid`, `## Check Your Work` — y termina con una línea que pide al agente destinatario hasta cinco preguntas de aclaración antes de empezar.
- **Salida por secciones fijas** — el estilo clásico siempre usa `## Goal`, `## Context`, `## Constraints` y `## Output Requirements`, en ese orden, para que los agentes posteriores puedan analizarla.
- **Undo** — la acción del toast, la píldora **Undo** o `/enhance-undo` restauran el borrador anterior a la mejora. Se conserva la mejora más reciente por sesión; se borra al recargar el plugin.
- **Vinculación a la sesión y entrega entre sesiones** — cada ejecución pertenece a la sesión en la que empezó. Si se cambia de sesión mientras el modelo trabaja, el resultado se guarda en memoria para esa sesión y se escribe automáticamente en el composer al volver. Nunca cae en el borrador de otra sesión; Undo también se guarda por sesión.
- **Estado de ejecución por sesión** — solo la sesión que está mejorando tiene sus comandos y píldoras deshabilitados; las demás siguen disponibles.
- **Control de idioma** — el idioma de salida sigue al borrador por defecto; `/enhance-lang auto|zh|en` lo elige y la elección se guarda.
- **Preparación del modelo** — espera brevemente el catálogo de modelos del composer en el primer uso y reintenta unas cuantas veces una respuesta "Model not found" mientras se estabiliza el catálogo del servidor.
- **Guarda de idioma de razonamiento en el servidor** — añade una instrucción de nivel system a cada petición del bucle del agente (agentes principales, subagentes y continuaciones de herramientas). Conserva las partes system existentes y la adición es idempotente.
- **Motivos de fallo concretos** — si la ejecución falla, el toast muestra la causa subyacente (por ejemplo `UnexpectedStatus: 502`); los fallos de conexión y de pasarela se explican en lenguaje llano y el error original se conserva como detalle.
- **Nunca envía** — el prompt permanece en el composer para que lo revises y lo envíes.

## Requisitos

- OpenCode Desktop **2.2.6** — el tiempo de ejecución de escritorio proporciona `@opencode/plugin/gui`; los tipos se verificaron con 2.2.6.
- La guarda del servidor usa `@opencode/plugin` **2.3.0**.
- Tanto `dist/server.js` como `dist/gui-experimental.cjs` se probaron (smoke test) cargando bajo Desktop CLI **2.4.3**.
- El canal de plugins GUI sigue marcado como **experimental** en la serie 2.2 y puede cambiar entre versiones menores; compila y monta según tu versión local.

## Instalación

### Opción 1 — instalar desde GitHub (recomendada; incluye el paquete precompilado)

```sh
opencode plugin add github:leotse28/opencode-desktop-prompt-enhancer
```

O añadirlo al `~/.config/opencode/opencode.json` **global** (Desktop solo lee este archivo):

```jsonc
{
  "$schema": "https://opencode.ai/config.json",
  "plugins": ["github:leotse28/opencode-desktop-prompt-enhancer"]
}
```

> Algunas compilaciones antiguas de OpenCode V2 gestionan mal la especificación `github:`; si la instalación falla, usa la opción 2.

### Opción 2 — compilar desde el código fuente

```sh
git clone https://github.com/leotse28/opencode-desktop-prompt-enhancer.git
cd opencode-desktop-prompt-enhancer
npm install       # dependencias de compilación
npm run typecheck # comprobación de tipos
npm run build     # genera dist/server.js y dist/gui-experimental.cjs
# tras editar el código: npm run dev (vite build --watch)
```

Después añade la **ruta absoluta** del clon al array `plugins` del `~/.config/opencode/opencode.json` global:

```jsonc
{ "plugins": ["C:/Users/BY/OpencodeProjects/opencode-desktop-prompt-enhancer"] }
```

Las rutas relativas se resuelven respecto al directorio del archivo de configuración; las absolutas se usan tal cual. Si el comando no aparece, reinicia Desktop o revisa el estado de carga, los interruptores y Reload en Settings > Extensions > Plugins.

## Uso

| Disparador | Qué hace |
|---|---|
| `/enhance` | Reescribe el borrador actual (cuatro secciones) |
| Píldora **Enhance** | Igual que `/enhance`; la etiqueta pasa a "Enhancing…" mientras la ejecución está en curso |
| `/enhance2` | Reescribe el borrador actual con el estilo guiado de cinco secciones |
| Píldora **Enhance 2** | Igual que `/enhance2`; la etiqueta pasa a "Enhancing…" mientras la ejecución está en curso |
| `/enhance-undo` | Restaura el borrador anterior a la última mejora |
| Píldora **Undo** | Igual que `/enhance-undo` |
| `/enhance-lang auto\|zh\|en` | Elige el idioma del prompt reescrito y lo recuerda |
| Acción "Undo" del toast | Restaura tras un reemplazo correcto |

Un borrador vacío muestra una guía en lugar de un error. Si no se puede resolver un modelo, o el modelo no devuelve texto utilizable, el borrador queda intacto y un toast explica el motivo.

## Límites de comportamiento (decisiones de diseño)

- **Reemplaza el borrador en el mismo sitio, nunca envía.** La decisión sigue siendo tuya; desde v0.3.1 el reemplazo es totalmente automático y Undo es la red de seguridad.
- Solo lee y escribe el composer de la **sesión enrutada actual**. Home, la página de borradores y las sesiones de subagentes no tienen composer; se informa con honestidad, sin adivinar.
- **La entrega entre sesiones vive en memoria.** Un resultado guardado sobrevive al cambio de sesión, pero no a una recarga del plugin ni a un reinicio de la aplicación.
- La mejora llama al endpoint de generación sin estado integrado en Desktop (`experimental.generate.text`, argumentos `{prompt, model}`) con el modelo de `composer.model()`. El endpoint es **experimental** y se factura a tu modelo y cuota configurados.
- El borrador y el texto generado solo viven en memoria y nunca se persisten. El único ajuste persistente es la elección de idioma.
- No implementado: historial de Undo de varios pasos (solo el más reciente), interfaz de ajustes y mejora automática al cambiar de sesión (el host no expone suscripción a eventos de cambio; hoy la función es "entregar entre sesiones", no "disparar al cambiar").

## Historial de versiones

| Versión | Aspectos destacados |
|---|---|
| v0.5.0 | Estilo guiado Enhance 2; `/enhance-lang`; espera el catálogo de modelos y reintenta "Model not found"; Undo por sesión; fallos de conexión y pasarela explicados en lenguaje llano; confirmación de escritura |
| v0.4.0 | Guarda de idioma en el servidor: un hook `context` añade una instrucción de nivel system de resolución de idioma para agentes principales, subagentes y continuaciones de herramientas |
| v0.3.1 | Reemplazo totalmente automático: se elimina el diálogo de vista previa y el resultado se escribe directamente en el composer |
| v0.3.0 | Entrega entre sesiones: si se cambia de sesión durante la mejora, el resultado se guarda y se escribe al volver |
| v0.2.1 | Se elimina la instrucción adicional; el toast de fallo muestra el motivo concreto; la vinculación a la sesión evita entregas erróneas; salida estructurada en cuatro secciones |
| v0.2.0 | Undo, instrucciones adicionales, control de idioma, guía para borradores vacíos |
| v0.1.0 | Primera versión: comando `/enhance` y botón Enhance, reemplazo directo |

## Registro de diseño (ADR-lite)

- Contexto y opciones: un plugin de servidor que expone el endpoint de mejora por RPC, o la GUI llamando directamente al endpoint de generación sin estado; la prevención del bucle de idioma podía vivir solo en instrucciones en prosa o en un hook de tiempo de ejecución.
- Elección: la GUI se encarga de la mejora del prompt; un hook `context` del servidor añade la guarda de resolución de idioma sin reemplazar los prompts de los agentes.
- Consecuencias: la GUI sigue llamando directamente a `experimental.generate.text`; el hook del servidor conserva las partes system existentes y es idempotente; editar el código exige recompilar; la API de la GUI es experimental y está acoplada a la versión.

## Desinstalación

Elimina la entrada del array `plugins` en `opencode.json` y borra el directorio.

## Estado (modo honesto)

- El 2026-12-05 los tres scripts de prueba principales pasan contra el `dist/` compilado: `test-build-prompt.cjs` (32 aserciones), `test-language-guard.cjs` (7 aserciones) y `test-undo-action.cjs` (4 aserciones): 43 aserciones, 0 fallos.
- El árbol actual aísla el estado de ejecución por sesión, guarda Undo por sesión y separa las decisiones puras en `undoAction`, `networkCause`, `statusOf`, `gatewayCause` y `responseText`; todas están cubiertas por las aserciones anteriores.
- Los registros de Desktop CLI 2.4.3 muestran que tanto `dist/server.js` como `dist/gui-experimental.cjs` se cargan. No se realizó una captura a nivel de petición real de la guarda inyectada.
- La representación real en Desktop, los toasts, las llamadas al modelo y la entrega entre sesiones **no están probados por máquina** — no hay automatización de GUI; requieren aceptación manual.
- El espacio de pruebas `PromptEnhacerProject/` figura en `.gitignore`, así que un clon nuevo no contiene los scripts de prueba y `npm test` no puede ejecutarse hasta añadirlos.
- La guarda es defensiva: no modifica el plugin local independiente `think-language-temperature`, que emite el marcador de tiempo de ejecución.
- Antes de cargar un plugin local, confirma que tu compilación de Desktop no rechaza plugins GUI de terceros (Settings > Extensions > Plugins).