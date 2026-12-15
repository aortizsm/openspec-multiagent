# Soporte de Codex para VS Code (codex-vscode-support)

Permite elegir Codex como host durante la inicialización de un proyecto y ejecutar el flujo multiagente de OpenSpec desde el chat de la extensión Codex en VS Code, manteniendo OpenCode sin cambios y sin tocar CODEX_HOME ni archivos de usuario globales de Codex.

Forma parte de la [documentación del proyecto](../README.md).

## Qué hace la capacidad

Esta capacidad extiende el wizard de inicialización del proyecto destino (`npx openspec-multiagent init`) con una elección de host: **OpenCode** o **Codex**. OpenCode sigue siendo el predeterminado y su comportamiento no cambia. Cuando se elige Codex:

- Se inicializa OpenSpec para Codex con `openspec init --tools codex`, solo dentro del proyecto destino.
- Se instalan siete definiciones de agente personalizado de Codex en `.codex/agents/` del proyecto: `developer`, `test-engineer`, `doc-writer`, `code-reviewer`, `security-reviewer`, `verifier` y `command-runner`.
- Se instala la habilidad de flujo `openspec-multiagent` en `.agents/skills/openspec-multiagent/SKILL.md` del proyecto.
- Nunca se escribe en `CODEX_HOME` ni en configuración de usuario global de Codex; el usuario instala y accede a la extensión Codex para VS Code por separado.
- Se omiten los pasos y plugins solo de OpenCode: CodeGraph, Context7 y Engram (servidores MCP de OpenCode), el selector de modelos de agent-models y el plugin de notificaciones de progreso.

Desde el chat de Codex, la conversación principal actúa como arquitecto: descubre y diseña el change, pide una aprobación explícita del diseño en lenguaje natural, delega la implementación al agente developer, ejecuta las fases de calidad (test-engineer y doc-writer en paralelo en standard/strict; doc-writer en serie en lite), luego revisión de código, revisión de seguridad y verificación, gestiona paquetes de corrección cuando hay hallazgos bloqueantes, y archiva solo cuando todo está en verde.

## Comandos y opciones con ejemplos reales

### Elección del host en la inicialización del proyecto

```bash
# Interactivo: el wizard ofrece OpenCode o Codex antes de escribir nada
npx openspec-multiagent init

# Configura Codex sin preguntar
npx openspec-multiagent init --host codex

# Configura OpenCode explícitamente (equivalente al predeterminado)
npx openspec-multiagent init --host opencode

# Solo informa de lo que haría, sin escribir archivos
npx openspec-multiagent init --host codex --dry-run

# No interactivo (CI/scripts): sin --host se elige OpenCode por defecto
npx openspec-multiagent init --no-prompt
```

Opciones relevantes de `scripts/init.mjs`:

| Opción | Efecto |
|---|---|
| `--host <host>` | Selecciona el host de IA: `opencode` (predeterminado) o `codex`. Un valor distinto falla con error antes de escribir. |
| `--dry-run` | Informa de las acciones sin escribir nada. |
| `--no-prompt` | No pregunta; usa los valores por defecto (sin host: OpenCode). |
| `--skip-openspec-init` | No ejecuta `openspec init`. |
| `--global-agents` | Instala agentes para todos los proyectos (solo OpenCode). |
| `--context7`, `--api-key`, `--no-api-key`, `--skip-context7`, `--engram` | Solo para OpenCode; se omiten con Codex. |
| `--help` | Muestra la ayuda y sale. |

### Instalación directa de los assets de Codex

```bash
# Instala los siete agentes y la habilidad en el proyecto actual
node scripts/install-codex.mjs

# Fuerza la sobrescritura de archivos existentes
node scripts/install-codex.mjs --force

# Informa de qué se copiaría, sin escribir
node scripts/install-codex.mjs --dry-run

# Muestra la ayuda del instalador
node scripts/install-codex.mjs --help
```

El instalador escribe solo en el proyecto destino:

- `./.codex/agents/*.toml` — definiciones de agente personalizado de Codex.
- `./.agents/skills/openspec-multiagent/SKILL.md` — habilidad de flujo OpenSpec multiagente.

Los archivos existentes se preservan a menos que se use `--force`. Nunca escribe en `CODEX_HOME`.

### Uso desde el chat de Codex en VS Code

1. Instala y accede a la extensión Codex para VS Code por separado (el setup no la instala).
2. Abre el proyecto inicializado con `--host codex`.
3. Pídele al chat que use la habilidad `openspec-multiagent` para el change.
4. La conversación principal guía el diseño y pide una aprobación explícita antes de implementar (respuesta libre en lenguaje natural; no usa la herramienta `question` de OpenCode ni palabras mágicas).
5. Delegando las fases: implementación → calidad (según el perfil) → revisión → verificación → corrección si hace falta → archivo solo si todo pasa.
   - `@command-runner` está disponible bajo demanda para comandos de inspección de solo lectura permitidos (no es una fase del pipeline); devuelve un reporte conciso y deja el salida completo en `.opencode/run/<change>/commands/<invocation>.log` (ignorado por Git).

## Cómo verificar que funciona

1. Comprueba la selección de host sin escribir:

```bash
npx openspec-multiagent init --host codex --dry-run
```

Resultado esperado: lista las acciones de Codex (OpenSpec para Codex, agentes en `.codex/agents/`, habilidad en `.agents/skills/`) y termina sin modificar el proyecto.

2. Ejecuta la instalación real y comprueba los archivos generados:

```bash
npx openspec-multiagent init --host codex
ls .codex/agents/          # developer.toml, test-engineer.toml, doc-writer.toml, code-reviewer.toml, security-reviewer.toml, verifier.toml, command-runner.toml
ls .agents/skills/openspec-multiagent/  # contiene SKILL.md
```

3. Confirma que no hay escritura fuera del proyecto: `CODEX_HOME` y la configuración global de Codex permanecen sin cambios.

4. Valida el change y ejecuta la suite del proyecto:

```bash
openspec validate codex-vscode-support --strict
npm test
```

5. Comprueba la protección contra hosts inválidos:

```bash
npx openspec-multiagent init --host invalido   # error antes de escribir, salida != 0
```

6. Comprueba que OpenCode sigue sin cambios en un proyecto ya inicializado con OpenCode (sus agentes, plugins y configuración permanecen intactos).

## Errores comunes y su solución

| Error | Causa probable | Solución |
|---|---|---|
| `ERROR: --host must be 'opencode' or 'codex'` | Se pasó un valor distinto para `--host`. | Usa `--host opencode` o `--host codex`. |
| El chat de Codex no encuentra la habilidad `openspec-multiagent` | La extensión Codex no está instalada o con sesión iniciada, o la habilidad no está en `.agents/skills/openspec-multiagent/SKILL.md`. | Instala y accede a la extensión Codex para VS Code por separado; verifica la ruta del archivo instalado. |
| Se esperan plugins de OpenCode (selector de modelos, notificaciones, MCP) con Codex | Esos helpers son solo de OpenCode y se omiten deliberadamente para el host Codex. | No están soportados por Codex en este change; no se presentan como funcionalidad de Codex. |
| Los revisores de Codex podrían editar archivos | Su límite de solo lectura es instruccional, no un sandbox técnico: heredan el modo de permiso del chat padre. | Configura un modo de permiso adecuado en el chat padre; no afirmes aislamiento técnico de los roles de solo lectura. |
| Un proyecto ya inicializado con OpenCode pierde su setup al elegir Codex | No debería ocurrir: elegir un host añade archivos sin borrar los del otro host. | Verifica que `.opencode/` y los archivos de OpenCode siguen presentes; el instalador no elimina archivos de otros hosts. |

## Diagrama de flujo en Mermaid

```mermaid
flowchart TD
    A["npx openspec-multiagent init"] --> B{"¿Host indicado?"}
    B -->|"no, TTY interactivo"| C["Menú: OpenCode o Codex"]
    B -->|"no, sin TTY (--no-prompt)"| D["OpenCode por defecto"]
    B -->|"sí: --host <valor>"| E{"¿Valor válido?"}
    E -->|"opencode o codex"| F["Selecciona el host"]
    E -->|"otro valor"| G["Error: falla antes de escribir"]
    C -->|"Codex"| F
    C -->|"OpenCode"| F
    D --> F
    F -->|"OpenCode"| H["Setup OpenCode existente (sin cambios)"]
    F -->|"Codex"| I["openspec init --tools codex en el proyecto"]
    I --> J["Copia .codex/agents/*.toml (7 agentes)"]
    J --> K["Copia .agents/skills/openspec-multiagent/SKILL.md"]
    K --> L["Chat de Codex VS Code: usa openspec-multiagent"]
    L --> M["Aprobación explícita del diseño (lenguaje natural)"]
    M --> N["Implementación → calidad → revisión → verificación → archivo"]
    G --> Z["Fin sin cambios"]
    H --> Z
    N --> Z
```