# Instalación global (codex-global-install)

Instala una vez por máquina, en el directorio de inicio del usuario, los agentes de Codex, la habilidad de flujo de OpenSpec y los agentes de OpenCode, sin tocar CODEX_HOME y sin alterar la elección de host por proyecto de init.

Forma parte de la [documentación del proyecto](../README.md).

## Qué hace la capacidad

La capacidad expone el comando `npx openspec-multiagent install --host <host>` para hacer una instalación única por máquina de los recursos del flujo multiagente de OpenSpec, de modo que cualquier proyecto pueda usarlos sin reinstalarlos proyecto a proyecto:

- **`--host opencode`:** copia las definiciones de agente de OpenCode (`.md`) de `opencode/agents/` en `~/.config/opencode/agents/`.
- **`--host codex`:** copia los siete agentes personalizados de Codex (`.toml`) de `codex/agents/` en `~/.codex/agents/` y la habilidad de flujo `openspec-multiagent` de `codex/skills/openspec-multiagent/` en `~/.agents/skills/openspec-multiagent/`.
- **`--host both` (predeterminado):** instala ambos hosts globalmente.
- **`--dry-run`:** informa de las acciones que tomaría sin escribir ningún archivo.
- **`--force`:** sobrescribe archivos existentes; sin él, los archivos existentes se preservan.
- Un valor de `--host` no válido termina con error **antes de escribir nada**.
- Nunca escribe en `CODEX_HOME` fuera de las ubicaciones instaladas (solo `~/.codex/agents/` para los agentes de Codex).

Este comando es por máquina y es independiente de `init`: `npx openspec-multiagent install` no inicializa ni modifica ningún proyecto. La elección de host por proyecto de `npx openspec-multiagent init` (OpenCode, Codex o ambos) se conserva sin cambios.

## Comandos y opciones con ejemplos reales

### Opciones

| Opción | Efecto |
|---|---|
| `--host <host>` | Host a instalar: `opencode`, `codex` o `both`. Predeterminado: `both`. Se valida antes de escribir nada; un valor inválido sale con código 2 sin modificar nada. |
| `--dry-run` | Muestra qué se escribiría y a dónde, sin crear ni modificar archivos. Sale con código 0. |
| `--force` | Sobrescribe los archivos que ya existen en el destino (por defecto se omiten y se preservan). |
| `--help` | Muestra la ayuda del instalador y sale. |

### Ejemplos ejecutables

```bash
# Instala ambos hosts globalmente (predeterminado cuando no se pasa --host)
npx openspec-multiagent install --host both

# Solo agentes de Codex y la habilidad de flujo, una vez por máquina
npx openspec-multiagent install --host codex

# Solo las definiciones de agente de OpenCode a nivel de usuario
npx openspec-multiagent install --host opencode

# Previsualizar qué se escribiría sin tocar el sistema
npx openspec-multiagent install --host codex --dry-run

# Sobrescribir archivos existentes (útil para actualizar)
npx openspec-multiagent install --host both --force

# Mostrar la ayuda del instalador
npx openspec-multiagent install --help
```

El mismo comportamiento se invoca directamente como script del repositorio:

```bash
node scripts/install-global.mjs --host codex
```

## Cómo verificar que funciona

1. **Previsualizar sin escribir (`--dry-run`):**

   ```bash
   npx openspec-multiagent install --host codex --dry-run
   ```

   Resultado esperado: lista `Would install N items to ...` para `~/.codex/agents/` y `~/.agents/skills/openspec-multiagent/`, termina con `Dry-run complete: ...; CODEX_HOME is not modified...` y código de salida 0. No se crea ningún archivo.

2. **Instalar realmente y comprobar los archivos:**

   ```bash
   npx openspec-multiagent install --host codex
   ls ~/.codex/agents/
   ls ~/.agents/skills/openspec-multiagent/
   ```

   Resultado esperado: siete archivos `.toml` de agente en `~/.codex/agents/` y los archivos de la habilidad (por ejemplo `SKILL.md`) en `~/.agents/skills/openspec-multiagent/`.

3. **Comprobar OpenCode globalmente:**

   ```bash
   npx openspec-multiagent install --host opencode
   ls ~/.config/opencode/agents/
   ```

   Resultado esperado: los archivos `.md` de agente de OpenCode en `~/.config/opencode/agents/`.

4. **Host inválido falla antes de escribir:**

   ```bash
   npx openspec-multiagent install --host bogus; echo "exit: $?"
   ```

   Resultado esperado: `ERROR: --host must be 'opencode', 'codex' or 'both' (got 'bogus')`, código de salida 2, y ningún directorio ni archivo creado.

5. **Preservación de archivos existentes:** vuelve a ejecutar el mismo comando sin `--force`; los archivos ya instalados se omiten (`skipped`) y se conservan. Úsalo con `--force` solo cuando quieras sobrescribirlos.

6. **`init` no se ve afectado:** `npx openspec-multiagent init` sigue ofreciendo o eligiendo el host por proyecto (OpenCode o Codex) e inicializa solo ese proyecto; `install` no configura ningún proyecto.

## Errores comunes y su solución

| Error | Causa probable | Solución |
|---|---|---|
| `ERROR: --host must be 'opencode', 'codex' or 'both' (got 'bogus')` | El valor pasado a `--host` no es válido. | Usa `opencode`, `codex` o `both`. La validación ocurre antes de escribir nada, así que no quedan archivos parciales. |
| `ERROR: no .md agent definitions found in .../opencode/agents` | Faltan los archivos fuente de agente de OpenCode. | Ejecuta el comando desde la raíz del repositorio del toolkit; los fuentes viven en `opencode/agents/`. |
| `ERROR: no .toml agent definitions found in .../codex/agents` | Faltan los archivos fuente de agente de Codex (`.toml`). | Ejecuta desde la raíz del repositorio; los fuentes viven en `codex/agents/`. |
| `ERROR: no skill files found in .../codex/skills/openspec-multiagent` | Faltan los archivos fuente de la habilidad de flujo. | Ejecuta desde la raíz del repositorio; los fuentes viven en `codex/skills/openspec-multiagent/`. |
| Los archivos existentes no se sobrescriben | Por defecto el instalador preserva los archivos ya instalados. | Vuelve a ejecutar con `--force` si quieres reemplazar los existentes. |
| `install` parece no instalar nada en el proyecto actual | `install` escribe solo en el directorio de usuario (`~`); nunca toca el proyecto actual. | Para configurar un proyecto usa `npx openspec-multiagent init --host <host>`. |

## Diagrama de flujo en Mermaid

```mermaid
flowchart TD
    A["npx openspec-multiagent install --host <host>
(predeterminado: both)"] --> B{"¿Host válido?
opencode / codex / both"}
    B -->|"no"| C["Error: --host inválido; salida 2
Sin escritura previa"]
    B -->|"sí"| D{"¿--dry-run?"}
    D -->|"sí"| E["Reportar las acciones sin escribir archivos
salida 0"]
    D -->|"no"| F{"¿--host opencode o both?"}
    F -->|"sí"| G["Copiar agentes OpenCode (.md)
a ~/.config/opencode/agents/"]
    F -->|"no"| H["¿--host codex o both?"]
    G --> H
    H -->|"sí"| I["Copiar siete agentes Codex (.toml)
a ~/.codex/agents/
Copiar la habilidad a
~/.agents/skills/openspec-multiagent/"]
    H -->|"no"| J["Resumen de la instalación"]
    I --> J
    E --> J
    C --> J
    J --> K["Resumen: instalados / omitidos (usa --force)
CODEX_HOME sin tocar fuera de las ubicaciones instaladas"]
```
