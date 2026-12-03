# docs-writer-agent

## Contexto

La regla de documentación ya existía en `project-documentation`, pero no se cumplía: solo 3 de 25 capacidades tenían guía y las entradas de change describían el cambio, no cómo usarlo. La tarea de documentación recaía en `@developer` y competía con la implementación, así que era lo primero que se abandonaba bajo presión. El resultado era concreto: al terminar una funcionalidad no quedaba una referencia de uso, de revisión ni de flujo.

## Qué cambió

- **Nuevo agente `@doc-writer`** (`opencode/agents/doc-writer.md` y su copia byte-idéntica en `.opencode/agents/doc-writer.md`). Su superficie de escritura es exactamente `docs/**`: no toca código, tests, prompts, `openspec/` ni configuración.
- **Fase concurrente `[test-engineer ∥ doc-writer]`** después de `@developer` en los perfiles `standard` y `strict`; `lite` no invoca a `@doc-writer`. Las revisiones esperan a que terminen ambos.
- **Estándar de contenido** en `docs/README.md`: cada guía debe explicar qué hace la capacidad, sus comandos y opciones con ejemplos ejecutables, cómo verificarla, errores comunes con su solución y un diagrama de flujo en Mermaid.
- **Referencia de comandos generada** por `npm run docs:commands` (`scripts/docs-commands.mjs`) en `docs/reference/commands.md`, dentro de los marcadores `<!-- docs:commands:start -->` y `<!-- docs:commands:end -->`. El contenido curado fuera de los marcadores se preserva.
- **Auditoría informativa** `npm run docs:audit` (`scripts/docs-audit.mjs`): enumera las capacidades de `openspec/specs/` sin `docs/guides/<capability>.md` y sale siempre con código 0.
- **`## Evidencia` pasa a `@architect`**: `@doc-writer` escribe las otras cinco secciones y deja `Pendiente de verificación independiente.`; el architect la cierra con el resultado observado de `@verifier`.
- **Bundle de contexto por rol para `@doc-writer`** (`buildDocWriterBundle`, ≤ 60 KB) y `doc-writer` añadido a los hallazgos previos y a los gates requeridos.
- **Rollback de grupo**: la fase concurrente usa un único checkpoint `rollback: impl checkpoint before docs-and-tests` en lugar de checkpoints por agente.
- **Backfill de siete guías** de capacidades orientadas al usuario y actualización de `AGENTS.md`, `README.md` y `docs/guides/agent-workflow.md`.

## Por qué

- **D1 — Separar superficies de escritura.** `@doc-writer` escribe solo `docs/**` y `@developer` conserva código, tests y `scripts/**`. Superficies disjuntas es lo que hace segura la concurrencia. La alternativa (mantener la documentación en el diff del developer) reproducía exactamente el fallo medido.
- **D2 — Paralelo con tests, no después del verifier.** La fase `[test-engineer ∥ doc-writer]` no añade tiempo de reloj; ponerla tras la verificación habría serializado la documentación y retrasado la entrada hasta el final.
- **D3 — Un checkpoint de grupo.** Dos agentes escribiendo a la vez no pueden compartir checkpoints por agente: un reset de uno borraría los ficheros del otro. El grupo es la unidad de rollback.
- **D4 — Un `FAIL` de documentación es un fallo de gate normal.** Bloquea las revisiones y entra en el bundle de corrección, igual que `@test-engineer`. La alternativa de solo avisar recreaba la deuda silenciosa.
- **D5 — Un único estándar en `docs/README.md`.** Sin plantilla aparte que pueda desviarse. Mermaid es la convención de `docs/`; el ASCII se queda en los prompts de los agentes.
- **D6 — Marcadores gestionados.** El generador reescribe solo el bloque entre marcadores; los ejemplos curados viven fuera y sobreviven. Por defecto imprime en stdout y solo persiste con `--write`.
- **D7 — Auditoría informativa.** Una prueba global de "toda capacidad tiene guía" fallaría hoy por deuda que este change no elimina; la auditoría la hace contable sin poner la suite en rojo.
- **D8 — Evidencia después de verificar.** La entrada no puede afirmar un resultado que aún no ha ocurrido; el architect la cierra con el veredicto observado.

## Cómo se usa

- Ejecutar el pipeline completo de un change con el nuevo agente:

```bash
node scripts/orchestrate.mjs mi-change
```

En `standard` y `strict` verás el grupo `[test-engineer ∥ doc-writer]`; en `lite`, no.

- Regenerar la referencia de comandos:

```bash
npm run docs:commands          # imprime el bloque en stdout
npm run docs:commands -- --write   # lo persiste en docs/reference/commands.md
```

- Ver la deuda de documentación:

```bash
npm run docs:audit
```

- Consultar las guías nuevas:

```text
docs/guides/setup-wizard.md
docs/guides/configure-mcp-servers.md
docs/guides/agent-model-routing.md
docs/guides/multiagent-workflow.md
docs/guides/orchestrate-refactor.md
docs/guides/auto-rollback.md
docs/guides/context-bundle.md
```

- Instalar el nuevo agente en un proyecto existente:

```bash
npm run install-agents
# o, para reinstalar todo:
npm run reinstall
```

## Impacto / Migración

- **Sin breaking changes para usuarios del toolkit.** El pipeline gana un agente y dos scripts npm; los proyectos que ya instalaron agentes siguen funcionando y recogen `@doc-writer` en el siguiente `npm run install-agents` o `npm run reinstall`.
- **`lite` no cambia:** sigue siendo `developer → code-reviewer → verifier` y no invoca `@doc-writer`.
- **Rollback:** un change en vuelo puede revertirse con `git revert` del diff; la copia instalada de `doc-writer.md` se revierte con él y la prueba de identidad byte a byte protege el par.
- **Permisos de agentes existentes:** sin cambios.
- **Configuración global de OpenCode:** no se modifica.

## Evidencia

Verificación independiente del `@verifier`, 2026-12-03, sobre el árbol final:

- `npm test`: exit 0 — 277 tests, 0 fallos (`run.mjs` 134, `lib` 39, `agent-model-plugin` 49, `orchestrator-gates` 11, `context-bundles` 13, `pipeline-profiles` 13, `baseline-util` 6, `init-codegraph` 12).
- `openspec validate docs-writer-agent --strict`: exit 0.
- `npm run docs:audit`: exit 0, 16 capabilities sin guía y ninguna guía malformada; la suite no se bloquea por esa deuda.
- Ambos generadores son idempotentes: dos `--write` consecutivos dejan `docs/README.md` y `docs/reference/commands.md` byte a byte iguales, con un único par de marcadores.
- `node scripts/orchestrate.mjs --help`, `docs/reference/commands.md` y la composición real del DAG coinciden en `developer → [test-engineer ∥ doc-writer] → [code-reviewer ∥ security-reviewer ∥ verifier]`.
- Copias byte-idénticas de `doc-writer.md` y `architect.md` (origen e instalada); permisos de los agentes existentes sin cambios.
- `@verifier`: 11 escenarios PASS, 0 FAIL, 0 UNVERIFIABLE. Las tres suites de comandos que su sandbox no pudo ejecutar están cubiertas por tests que ejecutan el binario real.
- Revisión: `@code-reviewer` PASS (RF-005 resuelto), `@security-reviewer` PASS sin hallazgos, `@test-engineer` PASS.

Ronda de corrección: 1 de 3 (RF-005, help del orquestador obsoleto). RF-006/007 (endurecimiento de allowlist) y RF-008/009 (drift preexistente, guías fuera de alcance) quedaron registrados como `not adopted` con su motivo en `tasks.md`.

