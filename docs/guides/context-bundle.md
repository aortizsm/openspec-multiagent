# Bundles de contexto (context-bundle)

Entrega a cada agente el contexto de su rol sin que relea todo el repositorio, con un presupuesto de 60 KB.

Forma parte de la [documentación del proyecto](../README.md).

## Qué hace la capacidad

Hay dos mecanismos complementarios para entregar contexto a un agente sin que relea todo el repositorio:

1. **Bundle manual de un change** — `scripts/context-bundle.mjs` concatena `proposal.md`, `design.md`, `tasks.md`, la primera spec Markdown y el `git diff` del working tree en un único documento Markdown que se imprime en stdout.
2. **Bundles por rol del orquestador** — antes de invocar a cada agente, `scripts/orchestrate.mjs` construye un bundle específico del rol (≤ 60 KB) y lo escribe en `.opencode/run/<change>/<agent>-bundle.md`. El mensaje de invocación pasa la ruta y el agente la lee primero.

En ambos casos el presupuesto es 60 KB. Si el diff excede el presupuesto del bundle por rol, se sustituye por un resumen más la lista de ficheros y la ruta al diff completo.

## Comandos y opciones con ejemplos reales

### Bundle manual

```bash
npm run context -- mi-change
npm run context-bundle -- mi-change
node scripts/context-bundle.mjs mi-change
```

No tiene flags. El nombre del change es obligatorio. La salida va a stdout, así que puedes redirigirla:

```bash
npm run context -- mi-change > /tmp/mi-change-bundle.md
```

Orden de secciones del bundle manual:

1. `# Context Bundle: <change>`
2. `## Proposal`
3. `## Design`
4. `## Tasks`
5. `## Spec` (la primera spec Markdown encontrada, ordenada)
6. `## Git Diff` (salida de `git diff` del working tree)

### Bundles por rol

No se invocan a mano: los genera el orquestador.

```bash
node scripts/orchestrate.mjs mi-change
```

Antes de cada agente escribe:

```text
.opencode/run/mi-change/developer-bundle.md
.opencode/run/mi-change/test-engineer-bundle.md
.opencode/run/mi-change/doc-writer-bundle.md
.opencode/run/mi-change/code-reviewer-bundle.md
.opencode/run/mi-change/security-reviewer-bundle.md
.opencode/run/mi-change/verifier-bundle.md
```

Contenido por rol:

| Agente | Contenido del bundle |
|---|---|
| `developer` | `tasks.md`, todas las specs, decisiones de `design.md`, caché de scout y hallazgos previos. |
| `test-engineer` | Escenarios de la spec, mapa de cobertura de `tasks.md` y convenciones de test del scout. |
| `doc-writer` | Escenarios de las capacidades tocadas, decisiones de `design.md`, diff (o resumen y lista de ficheros), guías existentes, puntero al estándar de `docs/README.md`, caché de scout y hallazgos previos. |
| `code-reviewer` | Diff, escenarios y los 12 criterios de código limpio. |
| `security-reviewer` | Diff, los 12 criterios de seguridad y escenarios relevantes. |
| `verifier` | Escenarios, comandos del proyecto y `git diff --stat`. |

El mensaje que recibe cada agente tiene la forma:

```text
Change: <change>. Context bundle: <ruta>. Read it first. Write your verdict JSON to: <ruta-del-veredicto>
```

### Caché de scout

```text
.opencode/cache/scout-<HEAD>.md
```

El resultado de `@repo-scout` se cachea por `git rev-parse HEAD`. Los agentes posteriores de la misma ejecución reutilizan la caché; un HEAD distinto la invalida y `@repo-scout` se vuelve a ejecutar.

## Cómo verificar que funciona

1. Genera el bundle manual y comprueba las secciones:

```bash
npm run context -- mi-change | grep -E "^## "
```

Salida esperada: `## Proposal`, `## Design`, `## Tasks`, `## Spec` y `## Git Diff`.

2. Comprueba el tamaño de un bundle por rol tras ejecutar el orquestador:

```bash
wc -c .opencode/run/mi-change/doc-writer-bundle.md
```

El contrato es `<= 61440` bytes (60 KB).

3. Comprueba la caché de scout:

```bash
ls .opencode/cache/
```

Debe existir `scout-<HEAD>.md` para el HEAD actual.

4. Comprueba el contrato de veredicto:

```bash
cat .opencode/run/mi-change/verifier-verdict.json
```

Debe contener `agent`, `verdict`, `findings` y `summary`.

## Errores comunes y su solución

| Error | Causa probable | Solución |
|---|---|---|
| `ERROR: se requiere el nombre del cambio como argumento` | Falta el nombre. | `npm run context -- mi-change`. |
| `ERROR: change 'mi-change' not found` | No existe `openspec/changes/mi-change/`. | Comprueba el nombre con `openspec list`. |
| `change artifact not found: .../proposal.md` | Falta un artefacto obligatorio. | Completa `proposal.md`, `design.md` y `tasks.md`. |
| `specs directory not found` o `no spec markdown found` | El change no tiene `specs/*/spec.md`. | Añade la spec del delta antes de generar el bundle. |
| `ERROR: invalid change name` | El nombre contiene `/`, `\` o `..`. | Usa el nombre simple del directorio del change. |
| El bundle por rol supera 60 KB | El diff es demasiado grande. | El orquestador resume el diff y añade la ruta completa; revisa la lista de ficheros. |
| La caché de scout no se reutiliza | Cambió el HEAD. | Es el comportamiento esperado: `@repo-scout` se ejecuta de nuevo. |

## Diagrama de flujo en Mermaid

```mermaid
flowchart TD
    A["Inicio de una fase"] --> B{"¿Bundle manual o por rol?"}
    B -->|"manual"| C["Leer proposal, design, tasks, primera spec y git diff"]
    C --> D["Imprimir # Context Bundle en stdout"]
    B -->|"por rol"| E["Leer artefactos del change y caché de scout"]
    E --> F{"¿Diff supera el presupuesto?"}
    F -->|"sí"| G["Resumen + lista de ficheros + ruta al diff completo"]
    F -->|"no"| H["Incluir diff completo"]
    G --> I["Escribir .opencode/run/<change>/<agent>-bundle.md"]
    H --> I
    I --> J["Mensaje: Context bundle: ruta. Read it first."]
    J --> K["Agente escribe <agent>-verdict.json"]
    K --> L["Orquestador lee el veredicto JSON"]
```
