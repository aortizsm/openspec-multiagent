# codex-vscode-support

## Contexto

El toolkit inicializa proyectos destino solo para OpenCode: instala definiciones de agente, habilidades, plugins y configuración MCP propios de OpenCode. Quienes trabajan con la extensión Codex para VS Code no podían elegir ese host ni ejecutar el flujo multiagente de OpenSpec de forma nativa, aunque Codex admite habilidades y agentes personalizados a nivel de proyecto.

## Qué cambió

- **`scripts/init.mjs`:** añade `--host opencode|codex` y una elección interactiva de host antes de escribir nada; un valor inválido falla antes de modificar el proyecto; sin TTY y sin `--host` se mantiene OpenCode por defecto. Con Codex ejecuta `openspec init --tools codex`, instala los assets de Codex con `scripts/install-codex.mjs` y omite CodeGraph, Context7, Engram, el selector de modelos de agent-models y el plugin de notificaciones de progreso (solo OpenCode).
- **`codex/agents/*.toml`:** seis definiciones de agente personalizado de Codex (developer, test-engineer, doc-writer, code-reviewer, security-reviewer, verifier).
- **`codex/skills/openspec-multiagent/SKILL.md`:** habilidad de flujo con frontmatter YAML válido (`name`, `description`) e instrucciones de Markdown; el instalador la copia en `.agents/skills/openspec-multiagent/SKILL.md` del proyecto (RF-001: se reemplazó la entrada `skill.toml` no reconocida).
- **`scripts/install-codex.mjs`:** instalador con `--dry-run` y `--force` que escribe solo en el proyecto destino (`.codex/agents/` y `.agents/skills/openspec-multiagent/`), preserva archivos existentes y nunca toca `CODEX_HOME` ni archivos de usuario global de Codex.
- **`package.json`:** `npm test` incluye `tests/codex-support.test.mjs`.
- **Especificaciones:** deltas para `codex-vscode-support`, `setup-wizard` y `multiagent-workflow`.
- **Documentación:** nueva guía `docs/guides/codex-vscode-support.md`, esta entrada y actualización de `docs/guides/setup-wizard.md`, `docs/guides/multiagent-workflow.md`, `docs/CHANGELOG.md` y el índice de capacidades de `docs/README.md`.

OpenCode permanece sin cambios: su setup, sus plugins y su configuración no se tocan, y elegir Codex añade archivos sin borrar los de otro host.

## Por qué

Los usuarios de Codex VS Code necesitan el mismo flujo de aprobación, implementación, calidad, corrección, verificación y archivo que OpenCode, con archivos a nivel de proyecto y sin tocar la configuración global de Codex. El host se elige por proyecto porque un equipo puede usar hosts diferentes en la misma máquina.

Alternativas descartadas:

- Elegir el host en el setup del repositorio: `init` corre en el proyecto destino y cada proyecto puede usar un host distinto.
- Adaptar todos los plugins y MCP de OpenCode a Codex: fuera de alcance del núcleo del flujo y ampliaría mucho la superficie de compatibilidad.
- Hacer los hosts excluyentes borrando archivos del host previo: el instalador no puede distinguir con seguridad archivos gestionados por el toolkit de ediciones de usuario.

## Cómo se usa

1. En el proyecto destino, elige el host:

   npx openspec-multiagent init --host codex

   O ejecuta sin opciones para elegir de forma interactiva. Sin TTY y sin `--host` se mantiene OpenCode.
2. Instala y accede a la extensión Codex para VS Code por separado; el setup no la instala ni modifica `CODEX_HOME`.
3. Abre el proyecto en el chat de Codex y pídele que use la habilidad `openspec-multiagent`.
4. La conversación principal presenta el diseño y pide una aprobación explícita en lenguaje natural antes de implementar (sin herramienta `question` de OpenCode ni palabra mágica).
5. Las fases se delegan a los agentes del proyecto en el orden del perfil (standard/strict o lite). Los revisores son de solo lectura por instrucción únicamente; heredan el permiso del chat padre y no tienen un sandbox técnico independiente.
6. Ante un hallazgo de aceptación bloqueante o un veredicto FAIL del verifier, se envía un paquete de corrección consolidado y no se archiva hasta que los gates de bloqueo queden resueltos.
7. Comprueba con `openspec validate codex-vscode-support --strict`.

## Impacto / Migración

- **Visible para el usuario:** nueva opción `--host` en `init`, instalación de agentes y habilidad de Codex, y uso del flujo desde el chat de Codex en VS Code.
- **Migración:** ninguna requerida. Los proyectos existentes con OpenCode siguen igual. Para usar Codex, inicializa con `--host codex` en el proyecto; los archivos de OpenCode se conservan.
- **Breaking changes:** ninguno.
- **Límite documentado:** los roles de solo lectura de Codex (revisores y verificador) se restringen solo por instrucciones; heredan el modo de permiso del chat padre, así que no tienen aislamiento técnico independiente. No se afirma paridad con el aislamiento por agente de OpenCode.
- **Fuera de alcance:** instalación de la extensión Codex, escritorio/CLI de Codex, otros IDE, flujos en la nube, verificación de chat en vivo, y los helpers solo de OpenCode (selector de modelos, notificaciones de progreso, MCP de OpenCode).

## Evidencia

`@code-reviewer` y `@security-reviewer` devolvieron PASS sin hallazgos bloqueantes. `@verifier` reportó PASS con 16 escenarios PASS, 0 FAIL y 2 UNVERIFIABLE justificados: no había una sesión de Codex VS Code para observar el chat en vivo ni un TTY para elegir el host de forma interactiva. El verifier indicó que su shell estaba denegado, así que no pudo ejecutar comandos; la cobertura de código se contrastó con la suite ejecutada por `@developer`.

Evidencia de comandos observada:

- `node tests/codex-support.test.mjs`: 18 pasaron, 0 fallaron.
- `npm run test`: exit code 0; todos los grupos de pruebas pasaron.
- `openspec validate codex-vscode-support --strict`: validación correcta, exit code 0.

Las interacciones en vivo de Codex VS Code y del menú TTY no se afirman como verificadas; sus dos resultados UNVERIFIABLE quedan justificados por la falta de esas interfaces en este entorno.
