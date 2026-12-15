# codex-global-install

## Contexto

Quienes trabajan con la extensión Codex para VS Code reinstalaban los agentes de Codex y la habilidad de flujo de OpenSpec dentro de cada proyecto. No había una instalación única a nivel de máquina que pusiera esos recursos al alcance de cualquier proyecto, mientras que `init` seguía configurando un solo proyecto a la vez con su propia elección de host.

## Qué cambió

- **`scripts/install-global.mjs` (nuevo):** instalador global invocado por `npx openspec-multiagent install --host <host>` (delegado desde `scripts/init.mjs`).
- `--host codex` instala seis agentes personalizados de Codex (`.toml`) en `~/.codex/agents/` y la habilidad `openspec-multiagent` en `~/.agents/skills/openspec-multiagent/`.
- `--host opencode` instala las definiciones de agente de OpenCode (`.md`) en `~/.config/opencode/agents/`.
- `--host both` (predeterminado) instala ambos hosts; `--dry-run` solo informa sin escribir; `--force` sobrescribe archivos existentes; por defecto se preservan los existentes.
- Un `--host` inválido sale con error antes de escribir nada. Nunca se escribe en `CODEX_HOME` fuera de las ubicaciones instaladas.
- `scripts/init.mjs` delega el subcomando `install` a `scripts/install-global.mjs`; el comportamiento de `init` y su elección de host por proyecto no cambian.
- Especificaciones: deltas nuevos para `codex-global-install` y `setup-wizard`.
- Documentación: nueva guía `docs/guides/codex-global-install.md`, aclaración en `docs/guides/setup-wizard.md`, esta entrada, actualización de `docs/CHANGELOG.md` y del índice de capacidades de `docs/README.md`.

## Por qué

Evitar que los usuarios de Codex reinstalen los agentes y la habilidad en cada proyecto, y separar claramente la instalación por máquina (`install`) de la inicialización por proyecto (`init`), para que cada proyecto siga eligiendo su host (OpenCode o Codex) independientemente. La instalación es aditiva: no borra agentes por proyecto ni archivos del otro host.

## Cómo se usa

1. Instala una vez por máquina los agentes de Codex y la habilidad:

   ```bash
   npx openspec-multiagent install --host codex
   ```

2. O instala solo OpenCode globalmente, o ambos:

   ```bash
   npx openspec-multiagent install --host opencode
   npx openspec-multiagent install --host both
   ```

3. Prueba sin escribir nada:

   ```bash
   npx openspec-multiagent install --host codex --dry-run
   ```

4. Para sobrescribir archivos ya instalados:

   ```bash
   npx openspec-multiagent install --host both --force
   ```

5. Sigue inicializando cada proyecto con su host:

   ```bash
   npx openspec-multiagent init --host codex
   ```

## Impacto / Migración

- **Visible para el usuario:** nuevo comando `install --host opencode|codex|both` con opciones `--dry-run` y `--force`.
- **Migración:** ninguna requerida. Los proyectos existentes con OpenCode o Codex siguen igual; ejecutar `install` solo añade archivos en el directorio de usuario sin tocar ningún proyecto.
- **Breaking changes:** ninguno.
- **Fuera de alcance:** instalación de la extensión de Codex, inicio de sesión en Codex, modificación de `CODEX_HOME` fuera de `~/.codex/agents/`, y cambios en el comportamiento de `init`.

## Evidencia

Pendiente de verificación independiente.

