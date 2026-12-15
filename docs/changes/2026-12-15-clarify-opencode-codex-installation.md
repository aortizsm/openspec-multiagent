# clarify-opencode-codex-installation

## Contexto

Los usuarios confunden el alcance de los tres comandos de instalación del toolkit: `npm run setup` prepara este repositorio del toolkit, `npx openspec-multiagent init --host <host>` configura un proyecto destino y `npx openspec-multiagent install --host <host>` instala agentes a nivel de usuario sin tocar ningún proyecto. La documentación los describía en lugares separados y faltaba una sección de decisión que pusiera los alcances, destinos y efectos lado a lado.

## Qué cambió

- Nueva sección destacada en `docs/guides/setup-wizard.md` que distingue los tres alcances con una tabla de decisión, comandos concretos, destinos, `--dry-run`, `--force` y los efectos y no-efectos por host.
- Aclara que `install --host opencode` copia solo las definiciones de agente de OpenCode en `~/.config/opencode/agents/` y no instala `/agent-models` (plugin de usuario aparte: `node scripts/install-agent-models.mjs --force`), y que `init --host opencode` instala los pasos y plugins existentes de OpenCode en el proyecto.
- Aclara que `install --host codex` copia los siete agentes personalizados de Codex en `~/.codex/agents/` y la habilidad en `~/.agents/skills/openspec-multiagent/` sin modificar `CODEX_HOME` fuera de las ubicaciones instaladas, y que ni `install` ni ningún otro instalador toca la extensión de Codex para VS Code, que se instala y se accede por separado.
- Aclara que ningún instalador cambia credenciales de proveedor ni el arquitecto de proyecto activo.
- Enlaces a las guías detalladas de Codex: `guides/codex-global-install.md` y `guides/codex-vscode-support.md`.
- Nueva entrada de cambio en español y línea de índice en `docs/CHANGELOG.md`.
- Ningún cambio de comportamiento, scripts, configuración ni specs (`.openspec.yaml` con `skip_specs: true`).

## Por qué

La sección de decisión vive en `setup-wizard.md` porque es la guía de entrada documentada; crear otra guía añadiría navegación sin nuevo comportamiento. Los conteos de agentes de las guías actuales de Codex ya reflejan los siete agentes verificados en `codex/agents/`; solo se preservan los conteos históricos ("seis") de las entradas y del changelog de releases anteriores.

## Cómo se usa

- Preparar el toolkit de este repositorio: `npm run setup` (o `node scripts/setup.mjs`), con `--dry-run` para previsualizar sin escribir.
- Configurar un proyecto destino: `npx openspec-multiagent init --host opencode` o `npx openspec-multiagent init --host codex`, con `--dry-run` para ver el plan sin escribir y `--no-prompt` para uso no interactivo.
- Instalar agentes para el usuario sin inicializar proyectos: `npx openspec-multiagent install --host opencode`, `--host codex` o `--host both`, con `--dry-run` (solo lectura) y `--force` (sobrescribe existentes).
- Guías detalladas: [Instalación global](guides/codex-global-install.md) y [Soporte de Codex para VS Code](guides/codex-vscode-support.md).

## Impacto / Migración

- Impacto visible para el usuario: instrucciones más claras; no cambia el comportamiento ni los destinos de instalación.
- Migración: ninguna. Los comandos y destinos existentes se mantienen sin cambios.
- No cambia: scripts, configuración, specs, credenciales de proveedor ni el arquitecto de proyecto activo.
- Rollback: `git revert` del diff de documentación.

## Evidencia

Verificación independiente de `@verifier`: PASS en los 11 criterios de aceptación. `npm test` pasó las 10 suites con 380 pruebas y 0 fallos; `openspec validate clarify-opencode-codex-installation --strict` pasó.
