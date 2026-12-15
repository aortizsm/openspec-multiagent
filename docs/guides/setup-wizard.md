# Wizard de instalación (setup-wizard)

Prepara el entorno del flujo multiagente en este repositorio y en el proyecto destino.

Forma parte de la [documentación del proyecto](../README.md).

## Qué hace la capacidad

Prepara el entorno para el flujo multiagente en dos lugares distintos:

- **Este repositorio (fuente del toolkit):** `npm run setup` (o `node scripts/setup.mjs`) comprueba Node.js, npm, la configuración de OpenCode y CodeGraph, pide el `GITHUB_TOKEN`, instala dependencias, verifica la CLI de OpenSpec, configura Context7, instala las definiciones de agentes, instala CodeGraph y Engram, escribe las entradas MCP de `filesystem` y `github`, y termina ejecutando el preflight.
- **Tu proyecto destino:** `npx openspec-multiagent init` (o `npm run init` desde este repo) ejecuta seis pasos: inicializa OpenSpec, copia los agentes, cablea CodeGraph, configura Context7 y Engram, y verifica con `check.mjs`.

La capacidad no implementa el flujo de agentes: solo deja los prerrequisitos listos y verificables.

## Alcance de la instalación: toolkit, proyecto o usuario global

Elige el comando según lo que quieras lograr:

| Objetivo | Comando | Alcance |
|---|---|---|
| Preparar este repositorio del toolkit | `npm run setup` o `node scripts/setup.mjs` | Prerrequisitos del toolkit (Node.js, OpenSpec CLI, CodeGraph, Context7, Engram, definiciones de agentes, servidores MCP, preflight); **no** inicializa ningún proyecto destino. |
| Configurar un proyecto destino | `npx openspec-multiagent init --host opencode` o `--host codex` | Un proyecto: OpenSpec más los archivos del host seleccionado; con OpenCode también configura, a nivel de usuario, CodeGraph (`--location=global`), Context7 y Engram. Valida el host antes de escribir; sin TTY usa OpenCode por defecto. |
| Instalar agentes reutilizables para el usuario | `npx openspec-multiagent install --host opencode`, `--host codex` o `--host both` | Directorios de agente y skill de nivel usuario; **no** inicializa ni modifica ningún proyecto. |

### `npm run setup` — prerrequisitos del toolkit, sin tocar proyectos

Prepara **este** repositorio del toolkit, no un proyecto destino: comprueba Node.js, npm, la configuración de OpenCode y CodeGraph, pide el `GITHUB_TOKEN`, instala dependencias, verifica la CLI de OpenSpec, configura Context7, instala las definiciones de agentes, instala CodeGraph y Engram, escribe las entradas MCP de `filesystem` y `github`, y termina ejecutando el preflight.

- Destino: este repositorio.
- `--dry-run`: informa de lo que falta sin instalar ni escribir nada.
- Ejemplos:

```bash
# Previsualizar sin tocar el sistema
npm run setup -- --dry-run

# Ejecutar el setup del toolkit
npm run setup
```

### `npx openspec-multiagent init --host <host>` — un proyecto destino

Configura **un** proyecto destino con el host de IA elegido. Valida el host antes de escribir nada; un valor distinto falla con error antes de modificar el proyecto. Sin TTY y sin `--host` elige OpenCode por defecto, manteniendo la compatibilidad con scripts y CI. `--dry-run` informa de las acciones sin escribir nada.

- **OpenCode (`--host opencode`):** archivos de proyecto: `openspec init --tools opencode` crea el proyecto OpenSpec y `init` copia las definiciones de agente en `.opencode/agents/`; esos son los únicos archivos de proyecto de OpenCode. `init` además configura, a **nivel de usuario** (fuera del proyecto), los integradores de OpenCode: CodeGraph con `--location=global`, y Context7 y Engram en la configuración de usuario de OpenCode (`init` no pasa `--project`, así que no escribe configuración a nivel de proyecto). Los plugins de usuario `/agent-models` y notificaciones de progreso viven en `~/.config/opencode/plugins/agent-models` y se instalan aparte con `node scripts/install-agent-models.mjs --force` / `node scripts/install-notify.mjs --force`; `init` los cablea si ya están presentes, no los instala.
- **Codex (`--host codex`):** ejecuta `openspec init --tools codex` solo dentro del proyecto destino, instala siete agentes personalizados de Codex en `.codex/agents/` y la habilidad `openspec-multiagent` en `.agents/skills/openspec-multiagent/SKILL.md`, y omite todos los pasos solo de OpenCode (CodeGraph, Context7, Engram, agent-models y notificaciones de progreso). Nunca modifica `CODEX_HOME` ni la configuración de usuario global de Codex; la extensión de VS Code se instala y se accede por separado. Elegir un host añade sus archivos sin borrar los del otro host.

Ejemplos:

```bash
# Inicializar el proyecto actual para OpenCode sin preguntas
npx openspec-multiagent init --host opencode --no-prompt

# Inicializar el proyecto actual para Codex
npx openspec-multiagent init --host codex

# Ver el plan sin escribir nada
npx openspec-multiagent init --host codex --dry-run
```

### `npx openspec-multiagent install --host <host>` — agentes a nivel de usuario, sin proyecto

Instala **una vez por máquina**, en el directorio de inicio del usuario, las definiciones de agente reutilizables. Es independiente de `init`: **no inicializa ni modifica ningún proyecto**. Para configurar un proyecto destino usa siempre `npx openspec-multiagent init --host <host>`; `install` no crea ni toca archivos de proyecto.

- `--host opencode`: copia las definiciones de agente de OpenCode (`.md`) de `opencode/agents/` en `~/.config/opencode/agents/`. Instala **agentes únicamente**; no instala `/agent-models` (ese plugin de usuario global se instala aparte con `node scripts/install-agent-models.mjs --force`).
- `--host codex`: copia los siete agentes personalizados de Codex (`.toml`) de `codex/agents/` en `~/.codex/agents/` y la habilidad de flujo `openspec-multiagent` de `codex/skills/openspec-multiagent/` en `~/.agents/skills/openspec-multiagent/`. No toca `CODEX_HOME` fuera de las ubicaciones instaladas.
- `--host both` (predeterminado): instala ambos hosts globalmente.
- `--dry-run`: informa de qué se escribiría y a dónde, sin crear ni modificar archivos. Sale con código 0.
- `--force`: sobrescribe los archivos que ya existen en el destino; sin él se omiten y se preservan.
- Valor de `--host` no válido: termina con error **antes de escribir nada**.
- La extensión de Codex para VS Code se instala y se accede por separado; ningún instalador la toca.
- Ningún instalador cambia credenciales de proveedor ni el arquitecto de proyecto activo.

Ejemplos:

```bash
# Ambos hosts globalmente (predeterminado cuando no se pasa --host)
npx openspec-multiagent install --host both

# Solo agentes de Codex y la habilidad de flujo, una vez por máquina
npx openspec-multiagent install --host codex

# Solo las definiciones de agente de OpenCode a nivel de usuario
npx openspec-multiagent install --host opencode

# Previsualizar qué se escribiría sin tocar el sistema
npx openspec-multiagent install --host codex --dry-run

# Sobrescribir archivos existentes (útil para actualizar)
npx openspec-multiagent install --host both --force
```

Guías detalladas de Codex:

- [Instalación global (codex-global-install)](guides/codex-global-install.md) — instalación `install --host` paso a paso, verificación y errores comunes.
- [Soporte de Codex para VS Code (codex-vscode-support)](guides/codex-vscode-support.md) — inicialización de proyecto con `--host codex` y uso desde el chat de la extensión Codex.

## Comandos y opciones con ejemplos reales

### Setup del repositorio

```bash
npm run setup
```

Equivalente literal:

```bash
node scripts/setup.mjs
```

Opciones de `scripts/setup.mjs`:

| Opción | Efecto |
|---|---|
| `--global` | Instala la CLI de OpenSpec globalmente (`npm i -g`) en lugar de local. |
| `--context7 <remote\|local>` | Cómo cablear Context7. Por defecto `remote`. |
| `--dry-run` | Informa de lo que falta sin instalar ni escribir nada. |
| `--help` | Muestra la ayuda y sale con código 0. |

Ejemplos ejecutables:

```bash
# Previsualizar sin tocar el sistema
npm run setup -- --dry-run

# Instalar la CLI de OpenSpec globalmente
npm run setup -- --global

# Usar el servidor stdio local de Context7
npm run setup -- --context7 local
```

Etapas que recorre el wizard:

1. **Pre-flight:** informa de Node, npm, la existencia de `~/.config/opencode/opencode.json` y de `codegraph` en el `PATH`.
2. **GITHUB_TOKEN:** lo pide por adelantado; es obligatorio para el MCP de GitHub. El token no se guarda en el repositorio.
3. **Dependencias:** `npm install` local, o `npm install -g @fission-ai/openspec@latest` con `--global`.
4. **OpenSpec CLI:** verifica que la versión sea `>= 1.14.0`.
5. **Context7:** ejecuta `scripts/install-context7.mjs` (con `--local` si se pidió).
6. **Agentes:** ejecuta `scripts/install-agents.mjs`.
7. **CodeGraph:** instala `@colbymchenry/codegraph` si falta y lo cablea con `codegraph install --target=opencode --location=global --yes`.
8. **Engram:** ejecuta `scripts/install-engram.mjs`. Este paso exige Linux.
9. **MCP servers:** escribe `filesystem` y `github` si no existen; para GitHub usa `env.GITHUB_TOKEN`.
10. **Preflight:** ejecuta `check.mjs` y muestra el resultado.

### Inicialización del proyecto destino

```bash
npx openspec-multiagent init
```

Opciones de `scripts/init.mjs`:

| Opción | Efecto |
|---|---|
| `--global-agents` | Instala los agentes para todos los proyectos (directorio de usuario) en lugar de solo el actual. |
| `--context7 <mode>` | `remote` (por defecto), `local` o `none`. |
| `--api-key <KEY>` | Añade una API key de Context7 para más cuota. |
| `--no-api-key` | Configura Context7 sin API key (por defecto). |
| `--skip-context7` | No toca la configuración de Context7. |
| `--engram <mode>` | `local` o `none`. |
| `--skip-openspec-init` | No ejecuta `openspec init` (asume que ya está hecho). |
| `--no-prompt` | No pregunta nada; usa los valores por defecto (scripts/CI). |
| `--dry-run` | Muestra lo que haría sin cambiar nada. |
| `--host <host>` | Selecciona el host de IA: `opencode` (predeterminado) o `codex`. Un valor distinto falla con error antes de escribir. |
| `--help` | Muestra la ayuda. |

Ejemplos:

```bash
# Inicializar el proyecto actual sin preguntas
npx openspec-multiagent init --no-prompt

# Context7 remoto con API key y Engram local
npx openspec-multiagent init --context7 remote --api-key "$CONTEXT7_API_KEY" --engram local

# Ver el plan sin escribir
npx openspec-multiagent init --dry-run
```

### Selección de host (OpenCode o Codex)

El wizard inicializa el proyecto destino para un host de IA y valida el host antes de escribir nada:

- **Interactivo sin `--host`:** ofrece OpenCode y Codex, y configura la elección seleccionada.
- **`--host opencode` o `--host codex`:** configura el host indicado sin preguntar.
- **Sin TTY y sin `--host`:** elige OpenCode por defecto, manteniendo la compatibilidad con scripts y CI.
- **Valor inválido:** termina con error antes de modificar el proyecto.
- **`--dry-run`:** informa de las acciones sin escribir nada.

Con **OpenCode** se ejecuta el setup actual sin cambios: a nivel de proyecto, `openspec init --tools opencode` y definiciones de agente en `.opencode/agents/`; a nivel de usuario, los plugins de modelos y notificaciones de progreso en `~/.config/opencode/plugins/agent-models`, CodeGraph con `--location=global`, Context7 y Engram. Los plugins de usuario se instalan aparte (`install-agent-models.mjs --force` / `install-notify.mjs --force`); `init` los cablea si ya existen.

Con **Codex** se ejecuta `openspec init --tools codex` (solo el proyecto destino), se instalan siete agentes personalizados de Codex en `.codex/agents/` y la habilidad `openspec-multiagent` en `.agents/skills/openspec-multiagent/`, y se omiten todos los pasos solo de OpenCode (CodeGraph, Context7, Engram, agent-models, notificaciones de progreso). Nunca se modifica `CODEX_HOME` ni la configuración de usuario global de Codex; la extensión de VS Code se instala y se accede a ella por separado. Elegir un host añade sus archivos sin borrar los del otro host.

En ambos hosts, el wizard añade idempotentemente `.opencode/run/` a `.gitignore` (preservando comentarios y entradas existentes) para que los logs de runtime del `@command-runner` no se rastreen en Git.

Los seis pasos de `init` son los siguientes cuando el host es **OpenCode**: (1) proyecto OpenSpec con `openspec init --tools opencode --no-animation`, (2) definiciones de agentes en `.opencode/agents` (el selector global `/agent-models` se configura a nivel de usuario con `install-agent-models.mjs --force`), (3) CodeGraph obligatorio con `--location=global` (a nivel de usuario), (4) Context7 opcional (configuración de usuario), (5) Engram opcional (configuración de usuario), (6) verificación con `check.mjs`.

Cuando el host es **Codex**, los pasos se adaptan: (1) proyecto OpenSpec con `openspec init --tools codex --no-animation`, (2) definiciones de agente personalizado de Codex en `.codex/agents/*.toml` y la habilidad `openspec-multiagent` en `.agents/skills/openspec-multiagent/SKILL.md` a través de `scripts/install-codex.mjs`, (3) CodeGraph omitido (solo OpenCode), (4) Context7 omitido (solo OpenCode), (5) Engram omitido (solo OpenCode), (6) verificación con `check.mjs`. El Codex path nunca toca `CODEX_HOME` ni la configuración de usuario global de Codex; la extensión de VS Code se instala y se accede a ella por separado.

El comando `npx openspec-multiagent install --host <host>` es independiente de `init`: instala una vez por máquina en el directorio de usuario (agentes de Codex en `~/.codex/agents/`, la habilidad en `~/.agents/skills/openspec-multiagent/` y agentes de OpenCode en `~/.config/opencode/agents/`) y **no inicializa ni modifica ningún proyecto**. Para configurar un proyecto destino usa siempre `npx openspec-multiagent init --host <host>`; `install` no crea ni toca archivos de proyecto.

## Cómo verificar que funciona

Ejecuta el preflight desde la raíz del repositorio o del proyecto:

```bash
npm run check
```

Salida esperada: una línea por componente (`node`, `openspec`, `skills`, `context7`, `engram`, `filesystem`, `github`), una línea `config: <ruta>` y, si no hay problemas, `status: READY`. Si hay un problema, imprime `status: NOT_READY` y una lista de correcciones, y sale con código distinto de cero.

Para una salida legible por máquina:

```bash
npm run check -- --json
```

Imprime un objeto JSON con `status` (`READY` o `NOT_READY`), `results` y `problems`.

También puedes comprobar la ayuda de cada script:

```bash
node scripts/setup.mjs --help
node scripts/init.mjs --help
```

## Errores comunes y su solución

| Error | Causa probable | Solución |
|---|---|---|
| `ERROR: GITHUB_TOKEN is required` | `setup.mjs` pide el token por adelantado y no acepta vacío. | Crea un token con scope `repo` en <https://github.com/settings/tokens> y vuelve a ejecutar el wizard. |
| `ERROR: node >= 20.19.0 is required` | Node.js demasiado antiguo. | Instala Node 20.19.0 o superior y repite. |
| `openspec <versión> is older than required >= 1.14.0` | CLI de OpenSpec desactualizada. | `npm i -g @fission-ai/openspec@latest` o repite con `--global`. |
| `ERROR: Engram requires Linux` | El paso de Engram de `setup.mjs` aborta fuera de Linux. | En macOS/Windows usa `npx openspec-multiagent init` y omite Engram, o instálalo aparte. |
| `ERROR: codegraph CLI not found on PATH after install` | CodeGraph no quedó en el `PATH`. | `npm i -g @colbymchenry/codegraph` y vuelve a ejecutar. |
| `WARNING: could not configure Context7 automatically` | Falló el instalador de Context7. | `node scripts/install-context7.mjs` y revisa la salida. |
| `status: NOT_READY` | Falta un componente o la configuración MCP no tiene la forma V2. | Lee la lista de `problems`; para MCP consulta la guía `configure-mcp-servers`. |

## Diagrama de flujo en Mermaid

```mermaid
flowchart TD
    A["npm run setup / node scripts/setup.mjs"] --> B["Pre-flight: Node, npm, OpenCode, CodeGraph"]
    B --> C["Pedir GITHUB_TOKEN"]
    C --> D{"¿Token vacío?"}
    D -->|"sí"| E["Error y salida"]
    D -->|"no"| F["Instalar dependencias y verificar OpenSpec CLI"]
    F --> G["Configurar Context7"]
    G --> H["Instalar definiciones de agentes"]
    H --> I["Instalar y cablear CodeGraph"]
    I --> J["Instalar Engram (Linux)"]
    J --> K["Escribir MCP filesystem y github"]
    K --> L["Ejecutar npm run check"]
    L --> M{"¿status READY?"}
    M -->|"sí"| N["Listo"]
    M -->|"no"| O["Revisar problems y corregir"]
    O --> L
```
