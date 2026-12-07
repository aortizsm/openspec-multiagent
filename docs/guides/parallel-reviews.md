# Revisiones paralelas (parallel-reviews)

Explica cómo el `@architect` ejecuta las revisiones de código y seguridad en paralelo después de la fase de tests y documentación, y qué ocurre cuando una revisión falla.

Forma parte de la [documentación del proyecto](../README.md).

## Qué hace la capacidad

La fase de revisión agrupa a los agentes que evalúan el change después de la implementación. En `standard` y `strict`, `@code-reviewer` y `@security-reviewer` revisan al mismo tiempo, junto con la verificación independiente del `@verifier`, dentro del grupo paralelo que lanza el orquestador. En `lite`, el grupo es `[@code-reviewer ∥ @verifier]`: el revisor de código aplica el checklist unificado de código limpio y seguridad y no se invoca `@security-reviewer`.

La condición de arranque es la misma en todos los perfiles: la fase previa de calidad debe haber terminado correctamente. Esa fase es `[@test-engineer ∥ @doc-writer]` en `standard` y `strict`, y solo `@doc-writer` en `lite`. Las revisiones nunca empiezan mientras la documentación (o los tests, cuando existen) siguen en curso.

### Orden y concurrencia por perfil

| Perfil | Fase previa | Grupo paralelo |
|---|---|---|
| `standard` | `[@test-engineer ∥ @doc-writer]` (gap-filler; `@test-engineer` puede omitirse si el mapa de cobertura está completo) | `[@code-reviewer ∥ @security-reviewer ∥ @verifier]` |
| `strict` | `[@test-engineer ∥ @doc-writer]` (cobertura completa) | `[@code-reviewer ∥ @security-reviewer ∥ @verifier]` |
| `lite` | `@doc-writer` en serie | `[@code-reviewer ∥ @verifier]` |

Si en `standard` se omite `@test-engineer` por cobertura completa, `@doc-writer` sigue ejecutándose y las revisiones esperan a que termine: la documentación nunca se salta.

### Qué ocurre con un fallo

- Un `FAIL` de `@test-engineer` o de `@doc-writer` impide que los revisores y el verificador empiecen; sus hallazgos entran en el bundle de corrección.
- Dentro del grupo paralelo, el orquestador usa `Promise.allSettled`: si un agente hermano falla, los demás no se cancelan y sus resultados se recogen.
- Un `FAIL` de un revisor o del verificador bloquea el archivado y devuelve el trabajo al `@developer` con un bundle consolidado.
- Ningún revisor modifica archivos: devuelve aprobación o hallazgos accionables con severidad y ubicación.
- En `standard` y `strict` se requiere la aprobación de ambos revisores; si cualquiera pide cambios, el ciclo se repite desde la corrección.

### Superficies disjuntas

`@doc-writer` escribe solo bajo `docs/` y `@test-engineer` solo bajo `tests/`; por eso pueden correr a la vez sin pisarse. Los revisores no escriben archivos, así que su paralelismo no compite con ninguna escritura.

## Comandos y opciones con ejemplos reales

El plan y la ejecución del pipeline se controlan con el orquestador y se comprueban con la validación de OpenSpec y la suite del proyecto.

```bash
# Plan del perfil declarado en .openspec.yaml, sin ejecutar agentes
node scripts/orchestrate.mjs mi-change --dry-run

# Ejecución completa del pipeline
node scripts/orchestrate.mjs mi-change

# Ayuda del orquestador
node scripts/orchestrate.mjs --help

# Validación estricta del change
openspec validate mi-change --strict

# Suite del proyecto
npm test
```

El perfil se declara por change en `openspec/changes/<change>/.openspec.yaml` con `x-pipeline` (`lite`, `standard` o `strict`; por defecto `standard`). La opción antigua `--from` se rechaza con error: toda ejecución empieza en `@developer` y no hay reanudación desde una fase posterior.

`--dry-run` imprime la composición sin lanzar agentes. En `lite` debe mostrar `@developer` → `@doc-writer` en secuencia y el grupo `[@code-reviewer ∥ @verifier]`. En `standard`/`strict` debe mostrar el grupo concurrente `[@test-engineer ∥ @doc-writer]` y después el grupo `[@code-reviewer ∥ @security-reviewer ∥ @verifier]`.

## Cómo verificar que funciona

1. Comprueba la composición del perfil sin efectos:

```bash
node scripts/orchestrate.mjs mi-change --dry-run
```

Salida esperada: la secuencia y los grupos descritos arriba para el perfil declarado.

2. Ejecuta el pipeline y revisa los veredictos de los agentes del grupo:

```bash
node scripts/orchestrate.mjs mi-change
ls .opencode/run/mi-change
```

Deben aparecer, entre otros, `code-reviewer-verdict.json`, `security-reviewer-verdict.json` (solo en `standard`/`strict`) y `verifier-verdict.json`. La telemetría de cada gate queda en `openspec/changes/<change>/.run.json`.

3. Confirma que las revisiones esperan a la fase previa: si `@doc-writer` devuelve `FAIL`, los archivos de veredicto de los revisores no deben existir en esa ejecución.

4. Ejecuta la suite del proyecto:

```bash
npm test
```

Salida esperada: exit 0, con los contratos de `tests/pipeline-profiles.test.mjs` y `tests/orchestrator-gates.test.mjs` en verde.

## Errores comunes y su solución

| Error | Causa probable | Solución |
|---|---|---|
| Las revisiones arrancan antes de terminar la documentación | La fase previa no se completó o el perfil se interpretó mal. | Revisa el orden con `--dry-run`; en `lite` las revisiones esperan a `@doc-writer` y en `standard`/`strict` a `[@test-engineer ∥ @doc-writer]`. |
| `@security-reviewer` no se ejecutó en `lite` | Es el comportamiento esperado del perfil. | `lite` usa el checklist unificado de `@code-reviewer`; si necesitas revisión de seguridad separada, usa `standard` o `strict`. |
| Un revisor devuelve `FAIL` y el change no avanza | Hay hallazgos accionables. | Corrige con el bundle consolidado y repite la secuencia de calidad completa. |
| Un agente hermano falla pero los demás terminan | El grupo paralelo usa `Promise.allSettled`. | Recoge todos los resultados; no archives hasta que todos los gates consten en `PASS`. |
| El verificador no debe ejecutarse tras un fallo de calidad | La fase previa no terminó en verde. | Corrige primero; el grupo de revisión y verificación se relanza después. |
| Un fallo de transporte se reintenta a ciegas | No debe ocurrir: solo los fallos de transporte tienen un reintento. | Un veredicto `FAIL` no se reintenta; sus hallazgos van al bundle y a `@developer`. |

## Diagrama de flujo en Mermaid

```mermaid
flowchart TD
    A["@developer termina la implementación"] --> B{"¿Perfil lite?"}
    B -->|"sí"| C["@doc-writer en serie"]
    B -->|"no"| D["[@test-engineer ∥ @doc-writer]"]
    C --> E{"¿Fase previa completa y en PASS?"}
    D --> E
    E -->|"no"| F["Bundle de corrección a @developer; no se archiva"]
    F --> A
    E -->|"sí"| G["Grupo paralelo: [@code-reviewer ∥ @verifier] en lite; [@code-reviewer ∥ @security-reviewer ∥ @verifier] en standard/strict"]
    G --> H{"¿Algún gate falla?"}
    H -->|"sí"| F
    H -->|"no"| I["@architect valida y archiva el change"]
```
