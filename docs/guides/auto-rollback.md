# Rollback automático (auto-rollback)

Crea checkpoints con commits y restaura el árbol de trabajo cuando una fase del pipeline falla.

Forma parte de la [documentación del proyecto](../README.md).

## Qué hace la capacidad

Antes de una fase del pipeline, el orquestador crea un commit de checkpoint con `git commit --allow-empty`. Si la fase falla, restaura el árbol de trabajo al checkpoint con `git reset --hard`, de modo que un fallo no deja cambios a medias.

Hay dos familias de checkpoint:

| Familia | Mensaje del commit | Para qué |
|---|---|---|
| Checkpoint de fase | `rollback: checkpoint before <phase>` | Punto de restauración general antes de una fase. |
| Checkpoint de implementación | `rollback: impl checkpoint before <agent>` | Punto por agente de implementación (`developer`, `test-engineer`) o por **grupo** concurrente (`docs-and-tests`). |

En la fase concurrente `[test-engineer ∥ doc-writer]` no hay checkpoints por agente: los dos escriben a la vez y un reset de uno borraría los ficheros del otro. El orquestador toma **un único checkpoint de grupo**, `rollback: impl checkpoint before docs-and-tests`, y revierte el grupo entero si cualquiera de los dos falla.

Los gates de solo lectura (`code-reviewer`, `security-reviewer`, `verifier`) nunca revierten código.

## Comandos y opciones con ejemplos reales

```bash
# Guardar un checkpoint de fase antes de una fase concreta
npm run rollback:save -- before-developer

# Restaurar el último checkpoint de fase
npm run rollback
```

Equivalentes literales:

```bash
node scripts/rollback.mjs save before-developer
node scripts/rollback.mjs rollback
```

La CLI también expone los checkpoints de implementación, que no tienen script npm:

```bash
# Checkpoint antes de un agente de implementación
node scripts/rollback.mjs save-impl developer

# Restaurar el checkpoint de ese agente
node scripts/rollback.mjs rollback-impl developer

# Checkpoint único del grupo concurrente
node scripts/rollback.mjs save-impl docs-and-tests
node scripts/rollback.mjs rollback-impl docs-and-tests
```

| Comando | Argumento | Efecto |
|---|---|---|
| `save <phase>` | Nombre de fase | Crea `rollback: checkpoint before <phase>`. |
| `rollback` | — | Restaura el checkpoint de fase más reciente. |
| `save-impl <agent>` | Agente o grupo | Crea `rollback: impl checkpoint before <agent>`. |
| `rollback-impl <agent>` | Agente o grupo | Restaura el checkpoint de implementación de ese agente o grupo. |

Los nombres de fase y de agente solo admiten minúsculas, dígitos, guiones y guiones bajos (`^[a-z0-9_-]+$`). El script falla con código 1 si no está dentro de un repositorio git, si falta el argumento o si no encuentra ningún checkpoint.

## Cómo se usa desde el orquestador

- `developer`: `saveImplementationCheckpoint('developer')` antes de ejecutar; `rollbackImplementation('developer')` si el gate falla.
- `test-engineer` (secuencial): igual, con su propio nombre.
- Grupo concurrente: `saveImplementationCheckpoint('docs-and-tests')` una vez antes de `[test-engineer ∥ doc-writer]`; si algún miembro falla, `rollbackImplementation('docs-and-tests')`. Tras corregir, el grupo se vuelve a ejecutar.
- Revisores y verifier: `noopCheckpoint()` / `noopRollback()`; un fallo de revisión conserva la implementación del developer.

## Cómo verificar que funciona

1. Comprueba que se creó el checkpoint:

```bash
git log --oneline --grep="rollback: checkpoint before"
git log --oneline --grep="rollback: impl checkpoint before"
```

Debe aparecer el commit con el mensaje exacto de la fase o del agente.

2. Comprueba el comportamiento fuera de un repositorio git:

```bash
cd /tmp && node /ruta/al/repo/scripts/rollback.mjs rollback; echo "exit: $?"
```

Salida esperada: `Error: not inside a git repository` y `exit: 1`.

3. Comprueba un nombre inválido:

```bash
node scripts/rollback.mjs save "Fase Con Espacios"; echo "exit: $?"
```

Debe rechazarlo con `Invalid phase name` y salir con código distinto de cero.

4. Tras un rollback, revisa que el árbol quedó limpio en el commit esperado:

```bash
git status --short
git log -1 --oneline
```

## Errores comunes y su solución

| Error | Causa probable | Solución |
|---|---|---|
| `Error: not inside a git repository` | Se ejecutó fuera de un repo git. | Ejecuta el script dentro del repositorio del proyecto. |
| `Error: no rollback checkpoint found` | No existe ningún commit `rollback: checkpoint before`. | Guarda uno con `npm run rollback:save -- <phase>`. |
| `Error: no implementation checkpoint found for <agent>` | No hay checkpoint de ese agente o grupo. | Créalo con `node scripts/rollback.mjs save-impl <agent>`. |
| `Invalid phase name` | Mayúsculas, espacios o símbolos. | Usa solo `[a-z0-9_-]`. |
| Se perdió trabajo no confirmado | `git reset --hard` descarta cambios sin commit. | Confirma o guarda (`git stash`) antes de revertir. |
| Un reset de un agente borró al hermano | Se intentó checkpoint por agente en la fase concurrente. | Usa el checkpoint de grupo `docs-and-tests`; es el único seguro mientras ambos escriben. |

## Diagrama de flujo en Mermaid

```mermaid
flowchart TD
    A["Fase del pipeline"] --> B["Crear commit de checkpoint"]
    B --> C{"¿Fase de solo lectura?"}
    C -->|"revisor o verifier"| D["Noop: no checkpoint ni rollback"]
    C -->|"implementación"| E{"¿Fase concurrente?"}
    E -->|"sí"| F["Checkpoint único: docs-and-tests"]
    E -->|"no"| G["Checkpoint por agente: developer o test-engineer"]
    F --> H["Ejecutar la fase"]
    G --> H
    H --> I{"¿La fase falla?"}
    I -->|"no"| J["Continuar pipeline"]
    I -->|"sí"| K["git reset --hard al checkpoint"]
    K --> L["Corregir y reejecutar"]
    L --> A
```
