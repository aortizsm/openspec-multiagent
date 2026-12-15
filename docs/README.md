# Documentación del proyecto

## Inicio

Esta es la página de inicio de la documentación del toolkit multiagente de OpenSpec.

**Qué es.** Este repositorio mantiene el flujo de trabajo multiagente de OpenSpec: un conjunto de agentes (`@architect`, `@developer`, `@test-engineer`, `@doc-writer`, `@code-reviewer`, `@security-reviewer`, `@verifier` y otros) que ejecutan cambios guiados por especificaciones OpenSpec, con revisiones de código y seguridad, verificación independiente y archivo de cambios.

**Dónde empezar.** La guía de entrada es [setup-wizard](guides/setup-wizard.md). Ejecuta `npm run setup` en este repositorio para preparar el entorno (Node.js, OpenSpec CLI, CodeGraph, Context7, Engram, definiciones de agentes y preflight). Si trabajas en un proyecto destino, ejecuta `npx openspec-multiagent init`.
<!-- docs:index:start -->

## Índice de capacidades

Este índice se genera automáticamente con `npm run docs:index` a partir de
las guías de `docs/guides/`. Cada entrada enlaza su guía y resume su
propósito en una línea. Se regenera cada vez que se añade o modifica una
guía; todo lo que queda fuera de estos marcadores se conserva.

- [Enrutamiento de modelos por agente (agent-model-routing)](guides/agent-model-routing.md) — Permite asignar un modelo de OpenCode a cada rol del toolkit desde la TUI, sin editar ficheros a mano y sin compartir asignaciones entre proyectos.
- [Agent workflow](guides/agent-workflow.md) — This guide describes the standard OpenSpec workflow and the boundaries of the nine agent definitions maintained in `opencode/agents/`.
- [Revisión de bases de datos con @architect](guides/architect-database-review.md) — Permite a `@architect` revisar tablas y registros de la base de datos del proyecto de destino.
- [Rollback automático (auto-rollback)](guides/auto-rollback.md) — Crea checkpoints con commits y restaura el árbol de trabajo cuando una fase del pipeline falla.
- [Instalación global (codex-global-install)](guides/codex-global-install.md) — Instala una vez por máquina, en el directorio de inicio del usuario, los agentes de Codex, la habilidad de flujo de OpenSpec y los agentes de OpenCode, sin tocar CODEX_HOME y sin alterar la elección de host por proyecto de init.
- [Soporte de Codex para VS Code (codex-vscode-support)](guides/codex-vscode-support.md) — Permite elegir Codex como host durante la inicialización de un proyecto y ejecutar el flujo multiagente de OpenSpec desde el chat de la extensión Codex en VS Code, manteniendo OpenCode sin cambios y sin tocar CODEX_HOME ni archivos de usuario globales de Codex.
- [Servidores MCP (configure-mcp-servers)](guides/configure-mcp-servers.md) — Configura las entradas MCP que usan los agentes en OpenCode con la forma V2 `mcp.servers.<name>`.
- [Bundles de contexto (context-bundle)](guides/context-bundle.md) — Entrega a cada agente el contexto de su rol sin que relea todo el repositorio, con un presupuesto de 60 KB.
- [Documentación por capacidad (documentation-writer)](guides/documentation-writer.md) — Gestiona la documentación de cada change: el agente `@doc-writer` actualiza o crea una guía por capacidad tocada, regenera el índice y la referencia de comandos, y declara una cobertura que el orquestador exige.
- [Guía de verificación independiente](guides/independent-verification.md) — Para ver el flujo completo y los límites de los nueve agentes del repositorio, consulta la [guía del workflow de agentes](agent-workflow.md).
- [Flujo multiagente (multiagent-workflow)](guides/multiagent-workflow.md) — Define cómo trabaja el equipo de agentes sobre un change de OpenSpec, desde el diseño y la aprobación única hasta la verificación y el archivado.
- [Orquestador (orchestrate-refactor)](guides/orchestrate-refactor.md) — Ejecuta el pipeline multiagente de un change sin intervención manual, con perfiles, checkpoints, ledger gate y archivado.
- [Revisiones paralelas (parallel-reviews)](guides/parallel-reviews.md) — Explica cómo el `@architect` ejecuta las revisiones de código y seguridad en paralelo después de la fase de tests y documentación, y qué ocurre cuando una revisión falla.
- [progress-notifications](guides/progress-notifications.md) — Notifica en el escritorio y (opcionalmente) en el móvil cuando una sesión de nivel superior de OpenCode queda inactiva, es decir, cuando el agente ha terminado su turno y espera al usuario.
- [Wizard de instalación (setup-wizard)](guides/setup-wizard.md) — Prepara el entorno del flujo multiagente en este repositorio y en el proyecto destino.

<!-- docs:index:end -->
## Referencia de comandos

La referencia completa de los scripts de usuario está en [docs/reference/commands.md](reference/commands.md). Se regenera con `npm run docs:commands` y conserva el contenido curado fuera de los marcadores gestionados.

## Historial de cambios

El índice cronológico de los cambios archivados está en [docs/CHANGELOG.md](CHANGELOG.md). Cada cambio visible para el usuario tiene una entrada en `docs/changes/YYYY-MM-DD-<change>.md`.

## Estructura

```
docs/
├── CHANGELOG.md              ← índice cronológico
├── changes/                  ← una entrada por change archivado
│   └── YYYY-MM-DD-<change>.md
├── guides/                   ← manual de uso por capacidad
│   └── <capability>.md
└── reference/
    └── commands.md           ← referencia de comandos curada
```

## Cómo escribir una entrada de changelog

Cada entrada de `docs/changes/YYYY-MM-DD-<change>.md` se deriva de los artefactos del change, **no se inventa**. Fuentes:

1. `openspec/changes/<change>/proposal.md` — el *por qué*.
2. `openspec/changes/<change>/design.md` — decisiones y alternativas descartadas.
3. `openspec/changes/<change>/tasks.md` — qué se tocó.
4. El diff real — qué existe.
5. El reporte del `@verifier` (si existe) — evidencia.

### Secciones obligatorias

| Sección | Qué contiene |
|---------|-------------|
| **Contexto** | Qué problema o necesidad motivó el cambio |
| **Qué cambió** | Resumen de los cambios observables |
| **Por qué** | Decisiones clave y alternativas descartadas |
| **Cómo se usa** | Instrucciones concretas (comandos, ficheros, permisos) |
| **Impacto / Migración** | Qué afecta, cómo migrar, breaking changes |
| **Evidencia** | Veredicto del verifier, tests, validación |

Si una sección no aplica (p. ej. sin migración), dilo explícitamente:

> **Impacto / Migración:** ninguno. Este change es un refactor interno sin efecto observable.

### Idioma

`docs/` se escribe en **español** de forma predeterminada. Si el usuario solicita explícitamente otro idioma para un documento individual, ese documento usa el idioma solicitado y el resto de `docs/` conserva el español como predeterminado. Las specs de OpenSpec y `README.md` se mantienen en inglés. Nombres de ficheros, rutas y comandos conservan su forma literal.

### Reglas

- Un change que no altera comportamiento, configuración ni uso no exige entrada; la decisión se registra en `tasks.md`.
- Si es visible para el usuario, se añade una línea a `docs/CHANGELOG.md`.
- `@code-reviewer` verifica que la doc coincide con el diff (exactitud, no estilo).

## Estándar de contenido de las guías (`docs/guides/<capability>.md`)

Cada guía empieza con un único encabezado `# <Capacidad o nombre de la página>`, seguido de una frase de propósito en una línea y de un enlace de vuelta a esta página de inicio (`../README.md`). El índice de capacidades se genera a partir del encabezado y de la frase de propósito.

Después del encabezado y del propósito, cada guía de capacidad debe contener las cinco partes siguientes, en este orden:

1. **Qué hace la capacidad** — propósito y alcance observable para el usuario.
2. **Comandos y opciones con ejemplos reales** — cada comando que expone la capacidad, sus opciones y ejemplos ejecutables que se pueden copiar y pegar.
3. **Cómo verificar que funciona** — comandos y resultados esperados para comprobar la capacidad.
4. **Errores comunes y su solución** — tabla de errores típicos, causa y cómo arreglarlos.
5. **Diagrama de flujo en Mermaid** — diagrama del camino principal en sintaxis Mermaid.

La referencia completa y canónica es este archivo (`docs/README.md`); el agente `@doc-writer` se remite a ella y no crea plantillas propias.

### Convención de diagramas

- En `docs/**`: los diagramas se escriben siempre en **Mermaid** (` ```mermaid `).
- En los *prompts* de los agentes: los diagramas se escriben en **ASCII**. El ASCII no se usa en los ficheros de `docs/`.

## Referencia de comandos (`docs/reference/commands.md`)

- `npm run docs:commands` regenera el bloque entre los marcadores `<!-- docs:commands:start -->` y `<!-- docs:commands:end -->` a partir de la tabla de scripts de `package.json` y la salida `--help` de cada script de `scripts/` que lo anuncie (detectado estáticamente por la subcadena `--help`, nunca ejecutando un script que no lo anuncie).
- Todo lo que queda fuera de los marcadores es contenido curado (ejemplos, casos de error comunes) que el generador preserva byte a byte.
- Por defecto el generador imprime en stdout; solo con `--write` persiste el fichero.

## ¿Quién escribe cada artefacto?

| Artefacto | Quién lo escribe | Cuándo |
|-----------|-----------------|--------|
| `docs/guides/<capability>.md` | `@doc-writer` | En el mismo diff que el change que toca la capacidad |
| `docs/reference/commands.md` | `@doc-writer` (generado por `docs:commands`) | Cuando se añade o modifica un script de usuario |
| `docs/changes/YYYY-MM-DD-<change>.md` (secciones 1-5) | `@doc-writer` | En el mismo diff que el change |
| `docs/changes/...` (`## Evidencia`) | `@architect` | Tras el resultado observado de `@verifier` |
| `docs/CHANGELOG.md` (línea de índice) | `@doc-writer` | Cuando el change es visible para el usuario |

`@developer` no escribe guías ni entradas de changelog; esa tarea es de `@doc-writer`.

## Documentación obligatoria en todos los perfiles

`@doc-writer` es invocado por `@architect` en cada cambio que altera comportamiento, configuración o uso, en todos los perfiles de pipeline (`lite`, `standard` y `strict`). El perfil `lite` solo omite `@test-engineer` y `@security-reviewer`; nunca omite `@doc-writer`. El `README.md` raíz pertenece a `@developer`: `@doc-writer` escribe únicamente bajo `docs/`.
