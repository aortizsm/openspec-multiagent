# include-doc-writer-in-model-routing

## Contexto

El agente `@doc-writer` se introdujo en los changes `docs-writer-agent` y `doc-writer-always-in-flow`, pero las superficies que enumeran los roles del toolkit para el enrutamiento de modelos nunca se actualizaron. El síntoma reportado por el usuario: `/agent-models` no ofrece `@doc-writer`, así que no se le puede asignar un modelo desde la TUI, y las plantillas de ejemplo no lo mapean.

El defecto concreto era deriva (*drift*): un agente nuevo sin sus entradas de enrutamiento de modelos. En el estado previo, `opencode/plugins/agent-models/routing.mjs` listaba nueve roles en `BUNDLED_ROLES` y omitía `doc-writer` (el selector itera esa lista, así que el rol nunca aparecía; la copia global que carga OpenCode tenía la misma omisión); `opencode.models.example.jsonc`, `opencode.routing.example.jsonc` y `opencode.clinepass.example.jsonc` mapeaban ocho subagentes; y el escenario «Recommended mapping covers every bundled agent» de `agent-model-routing` seguía diciendo «eight subagent IDs» mientras `opencode/agents/` ya tenía nueve subagentes.

## Qué cambió

- **`opencode/plugins/agent-models/routing.mjs`:** `BUNDLED_ROLES` pasa de nueve a diez entradas, con `{ id: "doc-writer", title: "@doc-writer" }` colocado junto a los demás subagentes (después de `test-engineer`). El selector itera la lista, así que el rol ya se ofrece y se le guarda la asignación como a cualquier otro.
- **`opencode.models.example.jsonc`:** nueva entrada `doc-writer` en el mapa `agents`, con el mismo modelo que `test-engineer` (`opencode-go/mimo-v2.6-flash`).
- **`opencode.routing.example.jsonc`:** nueva entrada `doc-writer` con el mismo modelo que `test-engineer` (`nvidia/nemotron-3.5-super-vl-120b-a12b`).
- **`opencode.clinepass.example.jsonc`:** nueva entrada `doc-writer` con el mismo modelo que `test-engineer` (`cline-pass/mimo-v2.6-flash`).
- **`tests/agent-model-plugin.test.mjs`:** regresión de paridad que deriva el conjunto de roles esperado de `opencode/agents/*.md` y comprueba que cada definición de agente tenga su entrada en `BUNDLED_ROLES` y que cada rol subagente empaquetado aparezca en el mapa `agents` de cada plantilla de ejemplo. Es la guarda contra la deriva recurrente.
- **Spec `agent-model-routing` (vía delta del change):** el escenario «Recommended mapping covers every bundled agent» del requisito «Non-active per-agent model template» pasa de «all eight subagent IDs» a «all nine subagent IDs» y nombra `doc-writer` entre las asignaciones MiMo.
- **Documentación:** `docs/guides/agent-model-routing.md` y esta entrada.
- **Sin cambios de permisos, de runtime del orquestador ni de prompts de agente.** Ningún modelo se asigna a `doc-writer` en el `.opencode/opencode.jsonc` de este proyecto (el usuario lo elige en el menú).

## Por qué

- **D1 — La fuente de verdad de los roles es `opencode/agents/*.md`.** La prueba de paridad deriva el conjunto esperado de las definiciones de agente en disco y lo compara con `BUNDLED_ROLES` y con cada plantilla de ejemplo. Así la guarda captura la clase real del defecto en vez de mantener una segunda lista a mano.
- **D2 — `doc-writer` copia el modelo de `test-engineer` en cada ejemplo.** Los dos corren en paralelo en la misma fase del pipeline, así que darles el mismo modelo es el valor por defecto menos sorprendente y mantiene cada ejemplo coherente.
- **D3 — Se arreglan las tres plantillas, no solo la nombrada por la spec.** La spec solo nombra `opencode.models.example.jsonc`, pero los otros dos ejemplos describen el mismo conjunto de roles y tenían la misma deriva; dejarlos mal conservaría una segunda lista en silencio inconsistente.
- **D4 — Se actualiza el escenario, no se añade un requisito nuevo.** El escenario ya afirma que la plantilla cubre todos los agentes empaquetados; lo único incorrecto era su recuento y su lista obsoletos. Un delta MODIFIED mantiene la spec honesta con el cambio más pequeño.
- **D5 — El fallo es la lista, no el enlace de modelos.** La escritura de la configuración del proyecto y la resolución de modelos (`project-config.mjs`, `model-reference.mjs`) ya iteran la lista de roles de forma genérica; basta añadir el id del rol, sin casos especiales.
- **Alternativas descartadas:** asignar por defecto un modelo a `doc-writer` en la configuración de este proyecto (lo elige el usuario), cambiar cómo se almacenan, resuelven o validan los modelos, tocar permisos o prompts, y rehacer la UI del selector.

## Cómo se usa

- El plugin instalado en el usuario conserva la lista de roles que tenía al instalarse. Para que `/agent-models` muestre `@doc-writer` en esta máquina u otros proyectos, reinstala el plugin global:

```bash
node scripts/install-agent-models.mjs --force --dry-run   # previsualiza el destino
node scripts/install-agent-models.mjs --force             # escribe la copia global
```

La reinstalación escribe únicamente bajo `~/.config/opencode/plugins/agent-models/` y **no** toca `~/.config/opencode/opencode.json`.

- Abre `/agent-models` en el proyecto y elige `@doc-writer`; la asignación se guarda en la configuración del proyecto activo, igual que para el resto de subagentes:

```text
/agent-models
```

- Comprobar que la copia global ya lista el rol:

```bash
grep -n doc-writer ~/.config/opencode/plugins/agent-models/routing.mjs
```

## Impacto / Migración

- **Visible para el usuario:** `/agent-models` pasa a listar `@doc-writer` y las plantillas de ejemplo lo mapean.
- **Migración:** ninguna de datos. La corrección de la fuente aplica en este repositorio de inmediato; otros proyectos y esta máquina la recogen al reinstalar el plugin global con `node scripts/install-agent-models.mjs --force`. Después el usuario abre `/agent-models` y asigna un modelo a `@doc-writer`, que se guarda en la configuración del proyecto activo.
- **Sin agente ni script npm nuevos**, y sin cambios de permisos, de orquestador ni de prompts.
- **Rollback:** `git revert` del diff del change.

## Evidencia

Verificación independiente de `@verifier` (2026-12-07): **5 PASS, 0 FAIL, 0 UNVERIFIABLE**.

- `npm test` → exit 0 (308 tests, 0 fallos); `agent-model-plugin.test.mjs` 50/50, incluido el test de paridad.
- `npm run check` → exit 0 (`status: READY`).
- `openspec validate include-doc-writer-in-model-routing --strict` → exit 0.
- `doc-writer` presente en `BUNDLED_ROLES` y en las tres plantillas de ejemplo (`opencode.models.example.jsonc`, `opencode.routing.example.jsonc`, `opencode.clinepass.example.jsonc`).

Revisión de seguridad `@security-reviewer`: PASS, sin hallazgos (sin secretos; sin ampliación de capacidades). Revisión de código `@code-reviewer`: APPROVED, sin hallazgos abiertos.
