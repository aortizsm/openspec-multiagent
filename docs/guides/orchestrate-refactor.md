# Orquestador (orchestrate-refactor)

Ejecuta el pipeline multiagente de un change sin intervención manual, con perfiles, checkpoints, ledger gate y archivado.

Forma parte de la [documentación del proyecto](../README.md).

## Qué hace la capacidad

`scripts/orchestrate.mjs` ejecuta el pipeline multiagente de un change sin intervención manual: compone el DAG según el perfil declarado, lanza cada agente, aplica checkpoints y rollback, comprueba el ledger de hallazgos y, si todo está en verde, valida y archiva con OpenSpec.

La composición por perfil es:

| Perfil | DAG |
|---|---|
| `lite` | `developer` → `doc-writer` → `code-reviewer` (checklist unificado de código limpio y seguridad) → `verifier`. No ejecuta `test-engineer` ni `security-reviewer`; la documentación nunca se omite. |
| `standard` | `developer` → `[test-engineer ∥ doc-writer]` (test-engineer en modo gap-filler) → `[code-reviewer ∥ security-reviewer ∥ verifier]`. |
| `strict` | `developer` → `[test-engineer ∥ doc-writer]` (cobertura completa) → `[code-reviewer ∥ security-reviewer ∥ verifier]`. |

## Comandos y opciones con ejemplos reales

```bash
node scripts/orchestrate.mjs mi-change
node scripts/orchestrate.mjs mi-change --dry-run
node scripts/orchestrate.mjs --help
```

| Opción | Efecto |
|---|---|
| `--dry-run` | Imprime el plan del perfil declarado sin ejecutar agentes. |
| `--help`, `-h` | Muestra la ayuda. |
| `--from`, `--from=<agente>` | **Rechazado.** El pipeline siempre empieza en `@developer`. |

El nombre del change debe cumplir `^[a-z0-9_-]+$`; cualquier otro valor se rechaza antes de ejecutar.

### Declarar el perfil y los globs de riesgo

En `openspec/changes/mi-change/.openspec.yaml`:

```yaml
# Perfil: lite, standard o strict (por defecto standard)
x-pipeline: standard

# Globs de riesgo (opcional). Lista JSON o separada por comas en una sola línea.
x-risk_globs: ["**/auth/**", "**/migrations/**", "**/sql/**", "**/api/public/**", "**/secrets/**", "**/*.sql", "**/database/**"]
```

El orquestador acepta `pipeline` o `x-pipeline`, y `risk_globs` o `x-risk_globs`. Los globs por defecto son los siete de la lista anterior.

### Escalado por riesgo

Si el diff toca un glob de riesgo:

- `standard` escala a `strict`.
- `lite` es un **error duro**: `lite profile prohibited for changes touching risk paths: <globs>. Use standard or strict.` y no se invoca ningún agente.
- La telemetría registra `profile_escalated: true`, `original_profile` y `matched_globs`.

## Gates, ledger y telemetría

- **Design gate:** exige el directorio del change, `proposal.md`, `design.md` y `tasks.md`, al menos una spec (salvo `skip_specs`), los cinco campos del diseño y las tres secciones del proposal.
- **Fingerprint por gate:** SHA-256 sobre `base_ref`, el diff, proposal/design/tasks/specs, la definición del agente, el modelo resuelto y la versión del formato de bundle. Un gate `PASS` con fingerprint idéntico se salta (`skipped: true`); cualquier byte distinto lo invalida.
- **Checkpoint del grupo concurrente:** antes de `[test-engineer ∥ doc-writer]` se toma un único commit `rollback: impl checkpoint before docs-and-tests`; si un miembro falla, el grupo entero vuelve a ese commit.
- **Reintento de transporte:** un agente que sale con código distinto de cero y no produce veredicto se reintenta **una vez**. Un veredicto `FAIL` no se reintenta a ciegas: sus hallazgos van a `.opencode/run/<change>/<agent>-findings.json` y se enrutan al developer.
- **Ledger gate:** lee la tabla `## Review Findings` de `tasks.md` (requiere columna `status`) y bloquea el archivo si hay `CRITICAL`/`WARNING` con `status=open`, o `resolved` sin `evidence`.
- **Validación de gates:** antes de archivar, todos los gates requeridos del perfil deben tener `PASS` y un fingerprint que coincida con las entradas actuales.
- **Telemetría:** `.run.json` guarda una invocación con `invocation_id`, `profile`, `timestamp` y `gates`; cada gate registra `attempts`, `wall_ms`, `exit_code`, `verdict`, `fingerprint`, `skipped`, `bundle_bytes` y `tokens`. `.gates.json` guarda `base_ref` y el estado de cada gate. Si `opencode stats` no está disponible, `tokens` se registra como `null` y no bloquea.
- **Diff del change:** `git diff <base_ref>` (incluye staged) más el contenido de los no rastreados, persistido en `.opencode/run/<change>/change.diff`.

### Cuándo reejecutar el pipeline completo

- Tras cualquier corrección que cambie comportamiento, tests o specs: vuelve a ejecutar `node scripts/orchestrate.mjs mi-change` desde el principio.
- Tras un `FAIL` del verifier: incorpora el escenario fallido al siguiente bundle, corrige y repite la secuencia completa.
- Los gates con `PASS` y fingerprint sin cambios se saltan solos, así que reejecutar no repite trabajo ya validado.
- No existe reanudación por fase: el pipeline siempre arranca en `@developer`.

## Cómo verificar que funciona

1. Revisa el plan sin ejecutar:

```bash
node scripts/orchestrate.mjs mi-change --dry-run
```

Salida esperada (perfil `standard`): una lista con `1. developer (sequential)`, `2. [test-engineer ∥ doc-writer] (concurrent group 1)`, `3. code-reviewer ∥ security-reviewer ∥ verifier (parallel)`, `Ledger gate`, `Gate validation (fingerprint)`, `openspec validate mi-change` y `openspec archive mi-change --yes`.

2. Comprueba la telemetría tras una ejecución:

```bash
cat openspec/changes/mi-change/.run.json
```

Debe contener `invocations` con `invocation_id`, `profile`, `timestamp` y `gates`.

3. Comprueba los checkpoints y el diff:

```bash
git log --oneline --grep="rollback: impl checkpoint"
ls .opencode/run/mi-change/change.diff
```

4. Valida el change:

```bash
openspec validate mi-change --strict
```

## Errores comunes y su solución

| Error | Causa probable | Solución |
|---|---|---|
| `Invalid change name` | El nombre contiene mayúsculas, espacios o metacaracteres. | Usa solo `[a-z0-9_-]`. |
| `Error: --from has been removed` | Se intentó reanudar desde una fase posterior. | Ejecuta el pipeline completo desde `@developer`. |
| `lite profile prohibited for changes touching risk paths` | `lite` con un diff que toca auth, migraciones, SQL, etc. | Cambia el perfil a `standard` o `strict`. |
| `Gate validation failed: missing/stale` | Un gate no tiene `PASS` o su fingerprint está desactualizado. | Vuelve a ejecutar el pipeline; los gates sin cambios se saltan. |
| `Ledger gate BLOCKED` | Hay hallazgos `CRITICAL`/`WARNING` abiertos. | Corrige y actualiza el ledger con evidencia. |
| `Concurrent group failed after retry` | Falló `test-engineer` o `doc-writer` dos veces. | Corrige los hallazgos y reejecuta el pipeline completo. |
| `designGate` detiene la ejecución | Falta un artefacto o un campo obligatorio. | Completa `proposal.md`, `design.md`, `tasks.md` y las specs. |

## Diagrama de flujo en Mermaid

```mermaid
flowchart TD
    A["node scripts/orchestrate.mjs mi-change"] --> B["Validar nombre y design gate"]
    B --> C["Registrar base_ref y diff del change"]
    C --> D["Leer perfil y globs de riesgo"]
    D --> E{"¿Diff toca riesgo?"}
    E -->|"lite"| F["Error duro; no ejecutar"]
    E -->|"standard"| G["Escalar a strict"]
    E -->|"no"| H["Mantener perfil"]
    G --> I["Ejecutar developer"]
    H --> I
    I --> J["Checkpoint de grupo y [test-engineer ∥ doc-writer]"]
    J --> K{"¿Ambos PASS?"}
    K -->|"no"| L["Consolidar hallazgos y detener"]
    K -->|"sí"| M["[code-reviewer ∥ security-reviewer ∥ verifier]"]
    M --> N{"¿Todos PASS?"}
    N -->|"no"| L
    N -->|"sí"| O["Ledger gate"]
    O --> P{"¿Bloqueado?"}
    P -->|"sí"| L
    P -->|"no"| Q["Validar fingerprints de todos los gates"]
    Q --> R["openspec validate --strict"]
    R --> S["openspec archive --yes"]
```
