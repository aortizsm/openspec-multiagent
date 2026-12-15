# Flujo multiagente (multiagent-workflow)

Define cómo trabaja el equipo de agentes sobre un change de OpenSpec, desde el diseño y la aprobación única hasta la verificación y el archivado.

Forma parte de la [documentación del proyecto](../README.md).

## Qué hace la capacidad

Define cómo trabaja el equipo de agentes sobre un change de OpenSpec: el `@architect` prepara el diseño, el usuario lo aprueba **una sola vez**, y después la implementación atraviesa fases de calidad y verificación antes del archivado. La composición depende del perfil declarado en `.openspec.yaml`:

```text
standard/strict: @developer → [@test-engineer ∥ @doc-writer] → [@code-reviewer ∥ @security-reviewer ∥ @verifier] → archive
lite:            @developer → @doc-writer → [@code-reviewer ∥ @verifier] → archive
```

`lite` omite solo `@test-engineer` y `@security-reviewer`; la documentación con `@doc-writer` se ejecuta en todos los perfiles. Si en `standard` se omite `@test-engineer` porque el mapa de cobertura está completo, `@doc-writer` sigue ejecutándose antes de las revisiones.

Los nueve roles del flujo son:

| Agente | Papel |
|---|---|
| `@architect` | Prepara proposal/design/tasks, pide la aprobación única, consolida hallazgos, valida y archiva. |
| `@ux-designer` | Solo si hay UI/UX; wireframes ASCII y tokens antes de implementar. |
| `@developer` | Implementa el change, aplica test-first cuando aporta y refina código limpio. |
| `@test-engineer` | Cubre escenarios de la spec que falten, en paralelo con `@doc-writer` en `standard`/`strict`. |
| `@doc-writer` | Escribe solo `docs/**`: guías, referencia de comandos y diagramas Mermaid, en todos los perfiles; en serie en `lite`. |
| `@code-reviewer` | Revisa corrección y mantenibilidad con severidades; en `lite` aplica además el checklist unificado de seguridad. |
| `@security-reviewer` | Evalúa los 12 criterios de seguridad en `standard`/`strict`; `lite` no lo invoca. |
| `@verifier` | Ejecuta los comandos reales y da veredicto por escenario. |
| `@command-runner` | Ejecuta bajo demanda un único comando de inspección de solo lectura permitido (`git status/diff/log/show/ls-files`, `openspec show/list/validate`, `cat/ls/pwd/head/tail/wc/echo`), devuelve un reporte conciso y guarda el salida completo en `.opencode/run/<change>/commands/<invocation>.log` (ignorado por Git). Es opcional, no es una fase del pipeline y nunca duplica comandos de `@developer`, `@test-engineer` ni `@verifier`. |

Además existen dos agentes de apoyo opcionales, `@repo-scout` y `@diff-summarizer`, que no son fases obligatorias ni sustituyen ningún gate.

## Comandos y opciones con ejemplos reales

### Crear y preparar el change

```bash
openspec new change mi-change
openspec show mi-change
openspec list
```

El `@architect` completa `proposal.md`, `design.md` y `tasks.md` bajo `openspec/changes/mi-change/`. El diseño debe contener `status`, `executive_summary`, `artifacts`, `risks` y `next_recommended`; el proposal debe contener `## Intent`, `## Why` y `## What Changes`. Si falta algo, no se delega.

### Modo de ejecución al iniciar el change

Antes de cualquier descubrimiento o propuesta, el `@architect` pregunta al usuario, a través de un solo menú de selección de OpenCode (`question` tool), si ejecutar en modo **automatic** o **assisted**, con una respuesta libre siempre disponible. El architect no avanza al descubrimiento ni a la propuesta hasta que el usuario responde.

- **automatic:** el architect ejecuta el pipeline sin preguntar en cada handoff de agente, salvo que llegue a un bloqueo material que no pueda resolver desde artefactos aprobados o contexto del repositorio; entonces detiene el pipeline y reporta el bloqueo sin inventar una decisión.
- **assisted:** el architect pregunta y espera al usuario en un handoff de agente cuando queda una duda material que necesita aclaración, y prosigue sin prompt cuando la siguiente tarea está clara.
- **Modo ya nombrado:** si la solicitud del usuario ya selecciona automatic o assisted, el architect lo honra sin volver a preguntar.
- **No es aprobación de diseño:** elegir el modo de ejecución no sustituye la aprobación final del diseño; tras seleccionar el modo, el architect prepara la propuesta y el diseño y solicita la aprobación única del usuario antes de que inicie cualquier agente.

### Aprobar el diseño

El `@architect` presenta el diseño con el menú de selección de OpenCode. Cualquier respuesta de aprobación ("sí", "adelante", "hazlo" o la opción del menú) vale; no hay que escribir una palabra concreta. Tras esa aprobación no hay aprobaciones intermedias.

### Ejecutar el loop completo

```bash
node scripts/orchestrate.mjs mi-change
node scripts/orchestrate.mjs mi-change --dry-run
```

`--dry-run` imprime el plan del perfil declarado sin ejecutar agentes. `--help` muestra la ayuda. La opción antigua `--from` se rechaza con error: toda ejecución empieza en `@developer`.

### Ejecución desde el chat de Codex (host codex)

Cuando el proyecto se inicializa con `--host codex`, el chat de la extensión Codex en VS Code impulsa el flujo usando la habilidad instalada `openspec-multiagent` y los agentes personalizados bajo `.codex/agents/`:

- La conversación principal actúa como arquitecto: descubrimiento, diseño y aprobación explícita del diseño en lenguaje natural **antes** de delegar la implementación. No usa la herramienta `question` de OpenCode ni requiere una palabra mágica; acepta respuestas libres.
- **standard/strict:** implementación → [test-engineer ∥ doc-writer] → [code-reviewer ∥ security-reviewer ∥ verifier] solo después de que ambos anteriores terminen.
- **lite:** implementación → doc-writer → code-reviewer → verifier; se omiten solo test-engineer y security-reviewer.
- Los roles de revisión (code-reviewer, security-reviewer, verifier) son de solo lectura por instrucción. Codex no da a los subagentes un sandbox técnico independiente: heredan el modo de permiso del chat padre. Esta limitación se documenta en la guía de Codex y en las instrucciones de cada agente.
- Cuando un revisor reporta un hallazgo que bloquea la aceptación o el verifier devuelve FAIL, se registra la evidencia, se envía un paquete de corrección consolidado al desarrollador, se repiten las fases de calidad necesarias y no se archiva mientras quede un gate de bloqueo abierto.

### Validar y archivar

```bash
openspec validate mi-change --strict
openspec archive mi-change --yes
```

Solo el `@architect` archiva, y solo cuando los gates de calidad, verificación y validación están en verde.

## Aprobación única, rondas de corrección y artefactos

- **Una aprobación:** el usuario aprueba el diseño completo antes de que ejecute ningún agente. Después, el architect continúa por implementación, revisión, verificación y archivo sin pedir aprobaciones intermedias.
- **Rondas de corrección:** tras cada fase de calidad, el architect envía a `@developer` **un único bundle consolidado** con todos los hallazgos accionables. Cada hallazgo se registra en la tabla `## Review Findings` de `tasks.md` con ID, origen, severidad, criterio/escenario vinculado, ubicación, corrección, estado (`open`, `resolved`, `not adopted`) y evidencia.
- **Qué consume ronda:** solo bloquea la aceptación un `CRITICAL` o un `WARNING` ligado a un criterio o escenario. Un `SUGGESTION`, una corrección de documentación o ledger, o un problema previo fuera de alcance se registran con su disposición y no consumen ronda.
- **Allowance:** se declara por change en `.openspec.yaml` con `correction_rounds` (o `x-correction_rounds`); por defecto tres. Un valor que no sea entero positivo falla cerrado antes de ejecutar ningún agente.
- **No convergencia:** si un hallazgo resuelto reaparece sin evidencia nueva, o el developer y un revisor no se ponen de acuerdo, el ciclo se detiene y se muestra el ledger; no se archiva.
- **Re-verificación proporcional:** una corrección que no cambia comportamiento (comentarios, documentación, evidencia del ledger) la confirma el agente de origen y se reejecutan los checks afectados; una corrección que cambia comportamiento, tests o specs reinicia la secuencia de calidad completa.

### Dónde viven los artefactos

| Ruta | Contenido |
|---|---|
| `openspec/changes/<change>/` | `proposal.md`, `design.md`, `tasks.md`, `specs/*/spec.md` y `.openspec.yaml`. |
| `openspec/changes/<change>/.run.json` | Telemetría de cada invocación y gate. |
| `.opencode/run/<change>/` | Bundles por rol, veredictos, hallazgos y `change.diff`. |
| `.opencode/cache/scout-<HEAD>.md` | Caché de `@repo-scout` por HEAD. |
| `docs/` | `CHANGELOG.md`, `changes/<fecha>-<change>.md` y `guides/<capability>.md`. |

## Cómo verificar que funciona

1. Comprueba que el change existe y está bien formado:

```bash
openspec validate mi-change --strict
```

Salida esperada: validación correcta y código de salida 0.

2. Comprueba que los artefactos esperados existen:

```bash
ls openspec/changes/mi-change
ls .opencode/run/mi-change
```

Deben aparecer `proposal.md`, `design.md`, `tasks.md` y `specs/`; tras una ejecución, los bundles y veredictos por agente.

3. Revisa el plan de ejecución sin efectos:

```bash
node scripts/orchestrate.mjs mi-change --dry-run
```

Debe listar los agentes secuenciales, el grupo concurrente `[test-engineer ∥ doc-writer]` (en `standard`/`strict`) y el grupo paralelo de revisión y verificación. En `lite` debe listar `developer` → `doc-writer` en serie y el grupo paralelo `[code-reviewer ∥ verifier]`.

4. Ejecuta la suite del proyecto:

```bash
npm test
```

## Errores comunes y su solución

| Error | Causa probable | Solución |
|---|---|---|
| No se delega al developer | Falta un campo obligatorio del diseño o una sección del proposal. | Completa `status`, `executive_summary`, `artifacts`, `risks`, `next_recommended`, y `## Intent`, `## Why`, `## What Changes`. |
| `Error: --from has been removed` | Se intentó reanudar desde una fase posterior. | Ejecuta `node scripts/orchestrate.mjs mi-change` desde el principio. |
| El archivado queda bloqueado | Hay filas `CRITICAL`/`WARNING` con `status=open` o `resolved` sin evidencia. | Corrige y actualiza el ledger de `tasks.md` con evidencia de cierre. |
| Un revisor y el developer no convergen | Desacuerdo repetido sobre el mismo hallazgo. | El architect detiene el ciclo y presenta el ledger; no se archiva. |
| Se agotó el allowance | Quedan hallazgos bloqueantes tras las rondas declaradas. | Detente, muestra el ledger al usuario y no archives. |
| Un cambio de código invalida la verificación | El developer modificó código tras un reporte limpio. | Vuelve a ejecutar la secuencia de calidad completa. |

## Diagrama de flujo en Mermaid

```mermaid
flowchart TD
    A["@architect prepara proposal, design, tasks y specs"] --> B["Presenta el diseño"]
    B --> C{"Aprobación única del usuario"}
    C -->|"revisar o rechazar"| A
    C -->|"aprobar"| D{"¿Hay UI/UX?"}
    D -->|"sí"| E["@ux-designer"]
    D -->|"no"| F["@developer implementa"]
    E --> F
    F --> G{"¿Perfil lite?"}
    G -->|"sí"| H["@doc-writer en serie"]
    G -->|"no"| I["[@test-engineer ∥ @doc-writer]"]
    H --> J{"¿Fase previa PASS?"}
    I --> J
    J -->|"no"| K["Bundle de corrección a @developer"]
    K --> F
    J -->|"sí"| L["Grupo paralelo de revisión y verificación (en lite sin @security-reviewer)"]
    L --> M{"¿Gates y verificación en verde?"}
    M -->|"no"| K
    M -->|"sí"| N["Ledger gate y openspec validate --strict"]
    N --> O{"¿Sin hallazgos abiertos?"}
    O -->|"no"| K
    O -->|"sí"| P["@architect archiva el change"]
```
