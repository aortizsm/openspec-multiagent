# architect-command-runner

## Contexto

El `@architect` ejecuta directamente comandos de inspección rutinarios (Git, OpenSpec, listado de archivos) que no pertenecen a ningún gate de calidad. Eso expone el modelo caro del architect a salida de comandos que no necesita interpretar en detalle, y duplica trabajo que un rol on-demand y de menor coste puede absorber. No existía un agente dedicado a ejecutar un único comando de solo lectura y devolver un resultado conciso con el salida completa en un log recuperable.

## Qué cambió

- **`opencode/agents/command-runner.md`** y **`.opencode/agents/command-runner.md`:** nuevo agente `@command-runner` con permisos de shell deny-by-default y una allowlist explícita de comandos de solo lectura (`git status/diff/log/show/ls-files`, `openspec show/list/validate`, `cat/ls/pwd/head/tail/wc/echo`). Ejecuta exactamente un comando, no encadena, no edita ni repara, y su única salida de archivo es el log de runtime en `.opencode/run/<change>/commands/<invocation>.log`. Devuelve comando, directorio, código de salida, duración, resumen conciso y referencia al log completo; nunca expone credenciales en la respuesta al architect.
- **`opencode/agents/architect.md`** y **`.opencode/agents/architect.md`:** el architect delega los comandos de inspección rutinarios a `@command-runner` (comando exacto, directorio de trabajo, propósito y señal esperada), conserva el preflight, la creación/archivo de cambios OpenSpec y las revisiones de base de datos de solo lectura, y sigue delegando comandos pesados a `@developer` en una sola instrucción con salida verbatim. Nunca delega comandos al usuario. Ambas copias byte-idénticas.
- **`AGENTS.md`:** documenta la delegación a `@command-runner` y aclara que preflight, base de datos y ciclo OpenSpec se quedan con el architect.
- **`opencode/plugins/agent-models/routing.mjs`:** añade `command-runner` a `BUNDLED_ROLES` (11 roles, incluye el on-demand runner).
- **`opencode.models.example.jsonc`, `opencode.routing.example.jsonc`, `opencode.clinepass.example.jsonc`:** mapean `command-runner` al modelo de bajo coste existente (`opencode-go/mimo-v2.6-flash` / equivalente de bajo coste). `.opencode/opencode.jsonc` no se toca; no se modifica la asignación activa del architect.
- **`codex/agents/command-runner.toml`** y **`.codex/agents/command-runner.toml`:** agente personalizado de Codex con el mismo contrato de comandos, modelo configurable por el usuario y declaración explícita de que hereda el modo de permiso del chat padre (sin sandbox técnico independiente). No toca `CODEX_HOME`.
- **`codex/skills/openspec-multiagent/SKILL.md`** y **`.agents/skills/openspec-multiagent/SKILL.md`:** añaden la delegación on-demand a `@command-runner`, su frontera de permisos heredada y que no es una fase del pipeline de calidad.
- **`scripts/init.mjs`, `scripts/install-codex.mjs`:** añaden idempotentemente `.opencode/run/` a `.gitignore` preservando comentarios y entradas existentes (dry-run, archivo existente, archivo ausente y repetición).
- **`tests/run.mjs`, `tests/agent-model-plugin.test.mjs`, `tests/codex-support.test.mjs`, `tests/lib.test.mjs`:** regresiones de contrato del prompt del command-runner, paridad de roles en el selector de modelos, recuento de agentes Codex (siete) y enrutamiento del ejemplo de modelos.
- **`docs/changes/2026-12-15-command-runner.md`**, **`docs/CHANGELOG.md`**, **`docs/guides/multiagent-workflow.md`**, **`docs/guides/setup-wizard.md`**, **`docs/guides/codex-vscode-support.md`**, **`docs/guides/codex-global-install.md`**: documentación en español del nuevo rol.

## Por qué

- Reduce la exposición del modelo caro del `@architect` a salida de comandos rutinarios que no requiere interpretar.
- Mantiene intactos los propietarios existentes: `@developer` para comandos pesados, `@architect` para preflight, base de datos y ciclo OpenSpec, `@verifier` y los revisores para sus gates. El runner no se añade a ningún perfil de pipeline (`lite`/`standard`/`strict`).
- El log completo queda en un directorio ignorado por Git, recuperable solo a petición o para evidenciar un fallo.
- En Codex la restricción es instruccional (hereda permiso del padre), no un sandbox independiente, y se declara explícitamente.
- El modelo del rol es configurable; sin sobrescritura hereda el modelo padre, por lo que el usuario debe elegir uno de bajo coste para obtener ahorro.

## Cómo se usa

Desde el chat de OpenCode o Codex, cuando el `@architect` necesita un comando de inspección de solo lectura fuera de una tarea de calidad:

1. Le entrega a `@command-runner` el comando exacto, el directorio de trabajo, el propósito y la señal esperada.
2. `@command-runner` lo ejecuta una vez en el directorio indicado (solo comandos de la allowlist; ningún otro).
3. Devuelve un reporte conciso: comando, directorio, código de salida, duración, resultado y referencia al log completo.
4. El salida completo (stdout + stderr) queda en `.opencode/run/<change>/commands/<invocation>.log` (ignorado por Git) y se recupera solo cuando el architect lo pide o para evidenciar un fallo.

Comandos pesados (tests, build, lint, type check, análisis, scripts del proyecto) siguen yendo a `@developer`. Revisiones de base de datos, preflight, `openspec new change` y `openspec archive` siguen con `@architect`. El runner nunca se invoca al usuario ni se añade como fase requerida del pipeline.

## Impacto / Migración

- **Visible para el usuario:** nuevo rol opcional `@command-runner` disponible en OpenCode y Codex; asignable a un modelo de bajo coste mediante `/agent-models` (OpenCode) o configuración del rol (Codex).
- **Migración:** ninguna de datos. Los agentes nuevos se instalan con `scripts/install-agents.mjs` (OpenCode) y `scripts/install-codex.mjs` / `init --host codex` (Codex). `.opencode/run/` queda ignorado por Git.
- **Permisos:** OpenCode aplica una allowlist deny-by-default; Codex declara la herencia de permiso del padre sin sandbox propio.
- **No cambia:** `.opencode/opencode.jsonc`, la asignación activa de modelos del architect, la orden del pipeline de calidad ni las responsabilidades de `@verifier` y otros roles de revisión.
- **Rollback:** `git revert` del diff del change.

## Evidencia

Verificación independiente de `@verifier`: PASS. `npm test` completó las 10 suites con 0 fallos; `openspec validate architect-command-runner --strict` pasó.
