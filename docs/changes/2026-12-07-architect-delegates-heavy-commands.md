# architect-delegates-heavy-commands

## Contexto

El usuario mantiene `@architect` en el modelo más caro que puede pagar, porque ese modelo planifica, revisa y conduce el loop. Pero el requisito vigente «El architect ejecuta los comandos propios del proyecto» (añadido por el change archivado `architect-runs-project-commands`) obligaba al architect a ejecutar por sí mismo **todos** los comandos del proyecto. Así, cada suite de tests, build, linter y análisis pagaba tokens del modelo caro sobre salidas de comando grandes y ruidosas. Ese cambio había resuelto un problema real —no devolver al usuario comandos que el propio agente podía ejecutar—, pero se pasó de corrección en coste.

Ejecutar un comando no es planificar ni implementar, y `@developer` ya corre en un modelo más barato (confirmado por el usuario). Mover allí la ejecución pesada recorta el coste del loop sin pedir al usuario que ejecute nada.

## Qué cambió

- **Prompt del architect (`opencode/agents/architect.md` y su espejo `.opencode/agents/architect.md`):** el párrafo de ejecución se parte en *local* vs *delegado*. El architect ejecuta por sí mismo solo sus comandos baratos de flujo e inspección —el CLI de OpenSpec (`openspec validate/list/show/new/archive`), la inspección git de solo lectura (`git status/diff/log/show`) y la inspección trivial de ficheros (`ls`, `pwd`, `cat`, `head`, `tail`, `wc`, `echo`)— y delega los comandos pesados del proyecto —suites de tests, builds, linters, comprobadores de tipos, herramientas de análisis y scripts del proyecto (`npm run <script>`, `make`, `composer`, `pytest`, y cualquier comando con tiempo de ejecución o salida significativos), estén o no nombrados— a `@developer` en una sola instrucción de solo lectura.
- **Contrato de ejecución delegada:** la instrucción pide ejecutar exactamente ese comando, reportar la salida verbatim, no cambiar ningún fichero y no continuar el trabajo que el comando revele; el architect usa la salida reportada como si la hubiera ejecutado él.
- **Prompt del developer (`opencode/agents/developer.md` y su espejo):** nueva sección «Command execution on behalf of @architect» con el contrato de solo lectura —ejecutar exactamente ese comando, reportar la salida verbatim, no cambiar ningún fichero y no arreglar, refactorizar ni continuar el trabajo que el comando revele.
- **`AGENTS.md`:** nueva sección «Ejecución de comandos del architect» que registra la frontera local vs delegado, la prohibición de delegar al usuario y que las revisiones de base de datos de solo lectura se quedan con el architect.
- **`README.md`:** fila del rol `@architect` y nota de `shell` alineadas con la nueva frontera.
- **Spec `architect-shell-editing` (vía delta del change):** se MODIFICA el requisito «El architect ejecuta los comandos propios del proyecto» para expresar la separación local/delegado; se conservan la prohibición de allowlist cerrada, la regla de no delegar un comando al usuario, la no-mutación y la revisión de base de datos local.
- **`tests/run.mjs`:** regresiones de contrato de prompt para ambos prompts y ambas copias.
- **Sin cambios de permisos, de runtime ni de enrutamiento de modelos.** `shell: "*"` ya estaba permitido en la capa de herramienta y `@developer` ya corría en un modelo más barato.

## Por qué

- **D1 — Separar por coste, no por rol.** El architect mantiene local lo pequeño, rápido y propio de su loop (CLI de OpenSpec, git de solo lectura, inspección trivial) y delega lo pesado (tests, builds, linters, type-checkers, análisis, scripts). Es la frontera «solo los pesados» y la que realmente reduce coste, porque solo la salida grande o larga es caro.
- **D2 — Describir el conjunto delegado por propiedad, nunca cerrarlo.** El prompt nombra categorías pero termina en «estén o no nombrados», así que no se convierte en la allowlist cerrada que el change anterior eliminó a propósito. El requisito conserva su escenario de «no cierra el conjunto de comandos».
- **D3 — El delegado es `@developer`, con contrato de solo lectura.** Una sola instrucción: ejecutar exactamente ese comando, reportar la salida verbatim, no cambiar ningún fichero y no continuar el trabajo. Sin agente nuevo (YAGNI); el contrato vive en ambos prompts para que las dos partes coincidan.
- **D4 — La revisión de base de datos se queda local.** Es reunión de evidencia de salida pequeña, con reglas de *binding* y protección de credenciales; delegarla movería credenciales y reglas de seguridad sin ahorro real.
- **D5 — La delegación sustituye a la delegación al usuario, no al contrario.** Las reglas de no delegar en el usuario y de no afirmar incapacidad general quedan intactas; solo es nueva la elección entre «ejecutarlo» y «delegarlo en `@developer`».
- **D6 — Se conserva el nombre del requisito y se cambia su cuerpo.** El delta usa MODIFIED con el encabezado existente y un bloque de reemplazo completo; renombrar añadiría RENAMED + MODIFIED y riesgo de archivo sin ganancia de comportamiento.
- **D7 — Cubrir las dos copias y los dos lados del contrato.** `opencode/agents/*.md` es la fuente y `.opencode/agents/*.md` el espejo local; el change edita ambos y los tests afirman ambos, según el contrato de identidad byte a byte existente.
- **Alternativas descartadas:** cambiar los permisos de la capa de herramienta o el enrutamiento de modelos (ya cubiertos), mover el CLI de OpenSpec o la inspección trivial fuera del modelo del architect, delegar la revisión de base de datos, permitir que `@developer` mute el repositorio durante una ejecución delegada y re-arquitecturar el orquestador.

## Cómo se usa

- El architect sigue ejecutando su propio loop sin más pasos: `openspec validate`, `git status/diff/log/show`, `ls`/`pwd`/`cat`/`head`/`tail`/`wc`/`echo`.
- Cuando necesita un comando pesado, lo delega en `@developer` con una instrucción de una sola ejecución de solo lectura: ejecutar exactamente ese comando, reportar la salida verbatim, no cambiar ningún fichero y no continuar el trabajo que revele. El architect usa la salida reportada como si la hubiera ejecutado él.
- Los comandos que el usuario pide explícitamente se ejecutan tal cual; ningún comando se delega al usuario.
- En este repositorio los prompts corregidos entran en vigor de inmediato (OpenCode lee las definiciones locales del proyecto). En otros proyectos, un `npm run install-agents` normal **omite** los ficheros de agente que ya existen en el directorio de usuario (`~/.config/opencode/agents/`): `scripts/install-agents.mjs` salta los existentes salvo que se pase `--force`. Por eso los agents de nivel de usuario solo se actualizan con:

```bash
node scripts/install-agents.mjs --force
# o, para sobrescribir todos los agentes:
npm run reinstall
```

## Impacto / Migración

- **Sin migración de datos ni de runtime.** El cambio es de prompt y guía; no toca el orquestador ni el código de runtime.
- **Sin cambios de permisos** (`shell: "*"` ya estaba permitido en la capa de herramienta) **ni de enrutamiento de modelos** (`@developer` ya corría en un modelo más barato; el usuario lo confirma).
- **Otros proyectos** conservan el prompt antiguo hasta que reinstalan los agentes a nivel de usuario con `scripts/install-agents.mjs --force` o `npm run reinstall`; hasta entonces sus architects mantienen el texto anterior.
- **Sin agente ni script npm nuevos.** El delegado es `@developer`, ya existente.

## Evidencia

Verificación independiente de `@verifier` (2026-12-07): **10 PASS, 0 FAIL, 0 UNVERIFIABLE**.

- `npm test` → exit 0 (296 tests, 0 fallos) — incluye los contratos de prompt nuevos (`assertExecutionMandate`, `assertDatabaseReviewsStayLocal`, `assertDeveloperRunAndReportContract`) y las pruebas de identidad byte a byte de las dos copias.
- `npm run check` → exit 0 (`status: READY`).
- `openspec validate architect-delegates-heavy-commands --strict` → exit 0.
- `.opencode/agents/architect.md` y `.opencode/agents/developer.md` byte-idénticos a sus fuentes (`opencode/agents/*.md`).
- `README.md` y `AGENTS.md` ya no describen al architect como ejecutor de todos los comandos del proyecto.

Revisión de seguridad `@security-reviewer`: PASS, sin hallazgos (sin ampliación de permisos; el contrato de solo lectura es reducción de riesgo). Revisión de código `@code-reviewer`: APPROVED, sin hallazgos abiertos.
