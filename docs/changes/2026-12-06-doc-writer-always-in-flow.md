# doc-writer-always-in-flow

## Contexto

Tras `docs-writer-agent` quedaron dos huecos concretos. El perfil `lite` no invocaba a `@doc-writer`, mientras que `project-documentation` prohíbe archivar un cambio de comportamiento sin una guía actualizada: o se violaba el gate o `lite` se volvía ilegal. Además, un ajuste sin delta de spec (una bandera, un valor por defecto, un mensaje) llegaba al agente sin identidad de capacidad y solo con los *nombres* de las guías existentes, así que la guía quedaba obsoleta mientras el veredicto seguía diciendo `PASS`. El bundle de contexto de un change llevaba escenarios, decisiones de diseño, la lista de ficheros de guía y el estándar, pero no decía "estas son las guías que hay que actualizar", no incluía su contenido y no declaraba cobertura.

## Qué cambió

- **`@doc-writer` se invoca en todos los perfiles.** `lite` pasa a `developer` → `doc-writer` → `code-reviewer` → `verifier`; `standard` y `strict` mantienen `developer` → `[test-engineer ∥ doc-writer]` → `[code-reviewer ∥ security-reviewer ∥ verifier]`. `lite` sigue omitiendo `test-engineer` y `security-reviewer`, pero nunca la documentación.
- **Capacidades tocadas resueltas en el bundle.** `touchedCapabilities(changeName)` en `scripts/lib.mjs` deriva las capacidades de los directorios bajo `openspec/changes/<change>/specs/`; `buildDocWriterBundle` emite una sección `### touched capabilities`, incluye el contenido de `docs/guides/<capability>.md` cuando existe y dice explícitamente cuándo falta. El límite duro de 60 KB se mantiene y la guía se coloca antes que el diff.
- **Regla de actualización en el prompt.** Si la guía existe, se actualiza en el sitio y se conservan sus secciones; si no, se crea con el estándar de cinco partes; nunca se renombra; se poda el texto que describe comportamiento eliminado; el `README.md` raíz sigue siendo superficie de `@developer`.
- **Cobertura declarada y exigida.** El veredicto de `@doc-writer` incluye `coverage` (`capability`, `guide`, `action`, `reason`). Tras un `PASS` con lista de capacidades tocadas no vacía, `scripts/orchestrate.mjs` falla el gate con `DOC-COVERAGE` si falta una capacidad.
- **Specs alineadas:** `documentation-writer` añade "Documentation is part of every behavior change", "Documentation target is resolved, not guessed" y "Documentation coverage is declared", y retira "Documentation runs in parallel with tests"; `multiagent-workflow` sustituye "Profile-specific DAG composition" por una composición que incluye `doc-writer` en `lite`; `parallel-reviews` extiende el orden para que las revisiones esperen a la documentación aunque no haya tests.
- **Documentación y prompts:** `AGENTS.md`, `README.md`, `opencode/agents/architect.md` (y su copia instalada), `docs/README.md`, `docs/guides/agent-workflow.md`, `docs/guides/multiagent-workflow.md` y las guías nuevas `docs/guides/documentation-writer.md` y `docs/guides/parallel-reviews.md`.

## Por qué

- **D1 — `lite` ejecuta la documentación en serie.** No hay `test-engineer` con quien emparejarla y un grupo "concurrente" de un solo miembro añadiría maquinaria sin beneficio: `developer` → `doc-writer` → `code-reviewer` → `verifier`.
- **D2 — Una sola fuente de "qué toca este change".** `touchedCapabilities` alimenta tanto el bundle como el gate de cobertura; con `skip_specs: true` la lista está vacía, la cobertura no se exige y la decisión se registra en `tasks.md`, con `docs:audit` como red de seguridad.
- **D3 — El bundle resuelve guías, no nombres.** Incluye el contenido actual y una instrucción de acción por capacidad; ante presión de presupuesto se resume el diff (que ya admite resumen) en lugar de recortar la guía.
- **D4 — La cobertura la exige el orquestador, no solo el revisor.** Una actualización parcial se convierte en un fallo de gate visible, no en un `PASS` silencioso.
- **D5 — La regla vive en el prompt.** Actualizar en el sitio, crear con el estándar, nunca renombrar, podar lo obsoleto y respetar la frontera del `README.md` raíz.
- **D6 — Los requisitos invertidos se sustituyen, no se editan.** "Documentation runs in parallel with tests" y "Profile-specific DAG composition" se retiran con motivo y migración explícitos y se reañaden con nombres que describen la nueva semántica; una edición MODIFIED que borrase escenarios no pasaría la validación.
- **D7 — El coste extra de `lite` se documenta.** El perfil sigue siendo "lite" para tests y seguridad; la documentación no es un coste de revisión y no se salta, así que nadie debe esperar una ejecución sin documentación.
- **Alternativas descartadas:** un grupo concurrente de un solo miembro, editar requisitos invirtiendo su semántica, generar un sitio estático, cambiar el formato de diagramas y reescribir las 17 capacidades que aún no tienen guía (la deuda se mantiene visible con la auditoría).

## Cómo se usa

- Ver la composición del perfil sin ejecutar agentes:

```bash
node scripts/orchestrate.mjs mi-change --dry-run
node scripts/orchestrate.mjs mi-change
```

En `lite` el plan muestra `developer` → `doc-writer` y el grupo `[code-reviewer ∥ verifier]`; en `standard`/`strict`, el grupo `[test-engineer ∥ doc-writer]` y el grupo de revisión y verificación.

- Regenerar el índice de capacidades y comprobar la deuda de documentación:

```bash
npm run docs:index -- --write
npm run docs:audit
```

- La cobertura declarada queda en el veredicto del agente y puede inspeccionarse:

```bash
jq '.coverage' .opencode/run/mi-change/doc-writer-verdict.json
```

Cada entrada tiene la forma `{ "capability": "...", "guide": "docs/guides/....md", "action": "updated|created|not-applicable", "reason": "..." }`. Una capacidad tocada sin entrada produce el hallazgo `DOC-COVERAGE` y bloquea el `PASS`.

- Instalar la versión actualizada de los agentes en un proyecto existente:

```bash
npm run install-agents
# o, para reinstalar todo:
npm run reinstall
```

## Impacto / Migración

- **BREAKING (corrección intencionada):** `lite` ejecuta un agente más y ya no puede archivar un cambio de comportamiento sin documentación. Los proyectos lo recogen con el siguiente `npm run install-agents` o `npm run reinstall`.
- **Sin agente nuevo, sin script npm nuevo y sin cambios de permisos** en los agentes existentes.
- **Un change con `skip_specs: true`** no tiene delta, así que la cobertura no se exige; el `@architect` registra la decisión de documentación en `tasks.md` y `npm run docs:audit` mantiene visible la deuda.
- **Rollback:** `git revert` del diff del change; las copias instaladas de los agentes se revierten con él y la prueba de identidad byte a byte protege los pares.
- **Specs:** la sustitución es neta tras el archivado; el requisito antiguo se retira y el nuevo se añade en la misma sincronización.

## Evidencia

Verificación independiente del `@verifier`, 2026-12-07, sobre el árbol final:

- `npm test`: exit 0 — 293 tests, 0 fallos (`run.mjs` 141, `lib` 39, `agent-model-plugin` 49, `orchestrator-gates` 18, `context-bundles` 15, `pipeline-profiles` 13, `baseline-util` 6, `init-codegraph` 12).
- `openspec validate doc-writer-always-in-flow --strict`: exit 0.
- Composición verificada: `lite` = `developer → doc-writer → code-reviewer → verifier`; `standard`/`strict` = `developer → [test-engineer ∥ doc-writer] → [code-reviewer ∥ security-reviewer ∥ verifier]`. Omisión de `test-engineer` por cobertura completa ya no arrastra la documentación (test de runtime: `doc-writer:end:0 < code-reviewer:start`).
- `DOC-COVERAGE`: cobertura completa pasa; capacidad tocada ausente falla; `not-applicable` cuenta como cubierta; lista vacía (`skip_specs`) no se exige; cobertura no-array produce fallo registrado sin lanzar (tests 11f–11h y la integración con `DOC_WRITER_COVERAGE=broken`).
- Bundle de `doc-writer`: sección `### touched capabilities`, contenido de la guía existente antes del diff, nota explícita cuando la guía no existe, tope de 60 KB.
- Tras la ronda 1, `@security-reviewer` aprobó sin hallazgos, `@code-reviewer` aprobó con RF-002 resuelto y `@test-engineer` confirmó que ningún assertion se debilitó.
- Ronda de corrección: 1 de 3 (RF-002, validación de `verdict.coverage`). RF-001 (fecha del entry) resuelto.

