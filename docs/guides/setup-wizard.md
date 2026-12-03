# Wizard de instalación (setup-wizard)

Prepara el entorno del flujo multiagente en este repositorio y en el proyecto destino.

Forma parte de la [documentación del proyecto](../README.md).

## Qué hace la capacidad

Prepara el entorno para el flujo multiagente en dos lugares distintos:

- **Este repositorio (fuente del toolkit):** `npm run setup` (o `node scripts/setup.mjs`) comprueba Node.js, npm, la configuración de OpenCode y CodeGraph, pide el `GITHUB_TOKEN`, instala dependencias, verifica la CLI de OpenSpec, configura Context7, instala las definiciones de agentes, instala CodeGraph y Engram, escribe las entradas MCP de `filesystem` y `github`, y termina ejecutando el preflight.
- **Tu proyecto destino:** `npx openspec-multiagent init` (o `npm run init` desde este repo) ejecuta seis pasos: inicializa OpenSpec, copia los agentes, cablea CodeGraph, configura Context7 y Engram, y verifica con `check.mjs`.

La capacidad no implementa el flujo de agentes: solo deja los prerrequisitos listos y verificables.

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

Los seis pasos de `init` son: (1) proyecto OpenSpec con `openspec init --tools opencode --no-animation`, (2) definiciones de agentes y selector global `/agent-models`, (3) CodeGraph obligatorio, (4) Context7 opcional, (5) Engram opcional, (6) verificación con `check.mjs`.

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
