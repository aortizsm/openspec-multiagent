# Documentación por capacidad (documentation-writer)

Gestiona la documentación de cada change: el agente `@doc-writer` actualiza o crea una guía por capacidad tocada, regenera el índice y la referencia de comandos, y declara una cobertura que el orquestador exige.

Forma parte de la [documentación del proyecto](../README.md).

## Qué hace la capacidad

`@doc-writer` produce documentación de uso para el change en curso. Su superficie de escritura es exactamente `docs/**`: no edita código, tests, definiciones de agentes, artefactos de `openspec/` ni configuración. Si un cambio exige tocar una fuente, un test, un prompt o una configuración para documentarlo, el agente describe el requisito en `docs/` y no hace esa edición.

El `@architect` lo invoca en todos los perfiles de pipeline (`lite`, `standard` y `strict`); ningún perfil desactiva la documentación. En `standard` y `strict` corre en paralelo con `@test-engineer` después de `@developer`. En `lite` corre en serie después de `@developer` y antes de las revisiones, porque no hay fase de tests con la que emparejarlo. `lite` omite solo `@test-engineer` y `@security-reviewer`, nunca `@doc-writer`.

### Superficie y momento de invocación

| Aspecto | Comportamiento |
|---|---|
| Superficie de escritura | `docs/**` y nada más. |
| Quién lo invoca | `@architect`, en cada cambio que altera comportamiento, configuración o uso. |
| Perfiles | `lite`, `standard` y `strict`; ninguno lo omite. |
| Posición | Después de `@developer`; en paralelo con `@test-engineer` cuando hay tests, en serie en `lite`. |
| Antes de | Las revisiones paralelas y la verificación. |
| Sin efecto observable | El `@architect` registra la decisión de omitir documentación en `tasks.md`. |

### Guías resueltas: actualizar, crear y podar

El bundle de contexto del agente nombra las **capacidades tocadas** por el change y, cuando existe, incluye el contenido actual de `docs/guides/<capability>.md`. A partir de esa lista el agente aplica estas reglas:

- **Actualizar en el sitio:** si `docs/guides/<capability>.md` existe, se edita ese archivo y se conservan sus secciones. No se renombra.
- **Crear:** si la capacidad tocada no tiene guía, se crea `docs/guides/<capability>.md` con el estándar de cinco partes de `docs/README.md`.
- **Podar:** el texto que describe banderas, comandos o comportamientos eliminados por el diff se elimina o se corrige; no se deja documentación obsoleta.
- **Nunca renombrar:** el nombre del archivo sigue siendo `docs/guides/<capability>.md`; renombrarlo rompe el índice y los enlaces existentes.
- **Frontera del README raíz:** `README.md` en la raíz del repositorio pertenece a `@developer`. `@doc-writer` escribe solo bajo `docs/` y no lo toca.

El contenido de las guías se coloca en el bundle antes que el diff, con un límite duro de 60 KB. Si hay presión de presupuesto, se resume el diff (que ya admite resumen) en lugar de recortar la guía que hay que actualizar.

### Contrato de cobertura

El veredicto del agente incluye una lista `coverage` con una entrada por capacidad tocada:

```text
{ "capability": "<nombre>", "guide": "docs/guides/<nombre>.md",
  "action": "updated" | "created" | "not-applicable", "reason": "<motivo>" }
```

Tras un `PASS` de `@doc-writer` con una lista de capacidades tocadas no vacía, el orquestador comprueba que cada capacidad aparezca en `coverage`. Si falta alguna, el gate no queda en `PASS`: devuelve `DOC-COVERAGE` con un hallazgo y el change no se archiva. Una actualización parcial deja de ser invisible.

Un change declarado con `skip_specs: true` no tiene delta y su lista de capacidades tocadas está vacía; en ese caso la cobertura no se exige. El `@architect` registra la decisión de documentación en `tasks.md` y `npm run docs:audit` mantiene visible la deuda de guías.

### Límites

`@doc-writer` no afirma resultados de verificación. En `docs/changes/<fecha>-<change>.md` deja `## Evidencia` como `Pendiente de verificación independiente.`; el `@architect` la cierra con el resultado observado de `@verifier`.

## Comandos y opciones con ejemplos reales

La capacidad expone los generadores de documentación y la auditoría. Todos se ejecutan desde la raíz del repositorio.

| Comando | Qué hace | Persistencia |
|---|---|---|
| `npm run docs:index` | Imprime el bloque de índice generado en stdout. | No escribe. |
| `npm run docs:index -- --write` | Reescribe solo el bloque gestionado de `docs/README.md`. | Escribe el bloque entre los marcadores. |
| `npm run docs:commands` | Imprime la referencia de comandos generada en stdout. | No escribe. |
| `npm run docs:commands -- --write` | Reescribe solo el bloque gestionado de `docs/reference/commands.md`. | Escribe el bloque entre los marcadores. |
| `npm run docs:audit` | Lista capacidades sin guía y guías mal formadas. | Solo informa; siempre sale con código 0. |

Ejemplos ejecutables:

```bash
# Previsualizar el índice de capacidades sin tocar el árbol
npm run docs:index

# Persistir el índice tras crear o editar una guía
npm run docs:index -- --write

# Previsualizar y persistir la referencia de comandos
npm run docs:commands
npm run docs:commands -- --write

# Comprobar deuda de documentación y páginas mal formadas
npm run docs:audit
```

Nunca se edita a mano el contenido entre `<!-- docs:index:start -->` y `<!-- docs:index:end -->` ni entre `<!-- docs:commands:start -->` y `<!-- docs:commands:end -->`: lo reescriben los generadores. El contenido curado fuera de los marcadores se conserva.

Para inspeccionar la cobertura declarada por una ejecución:

```bash
jq '.coverage' .opencode/run/mi-change/doc-writer-verdict.json
```

## Cómo verificar que funciona

1. Comprueba que no hay guías mal formadas y revisa la deuda pendiente:

```bash
npm run docs:audit
```

Salida esperada: la lista de capacidades sin guía (si existe deuda), la lista de guías sin encabezado `#` o sin propósito de una línea (si existe alguna), y código de salida 0 en ambos casos.

2. Comprueba la idempotencia de los generadores: ejecuta dos veces cada uno y confirma que la segunda pasada no cambia el árbol.

```bash
npm run docs:index -- --write
npm run docs:index -- --write
npm run docs:commands -- --write
npm run docs:commands -- --write
```

Salida esperada: la segunda pasada deja `docs/README.md` y `docs/reference/commands.md` byte a byte iguales.

3. Ejecuta la suite del proyecto:

```bash
npm test
```

Salida esperada: exit 0. La suite incluye los contratos del prompt del agente y de los generadores.

4. Confirma la composición del pipeline sin ejecutar agentes:

```bash
node scripts/orchestrate.mjs mi-change --dry-run
```

Salida esperada: en `standard`/`strict`, `@developer` y el grupo concurrente `[@test-engineer ∥ @doc-writer]`; en `lite`, `@developer` → `@doc-writer` en serie.

5. Revisa el veredicto tras una ejecución real: `.opencode/run/mi-change/doc-writer-verdict.json` debe contener una entrada de `coverage` por cada capacidad tocada.

## Errores comunes y su solución

| Error | Causa probable | Solución |
|---|---|---|
| `docs:audit` lista una capacidad sin guía | El change tocó la capacidad pero no se creó su guía. | Crea `docs/guides/<capability>.md` con el estándar de cinco partes y regenera el índice. |
| `docs:audit` marca una guía como mal formada | Falta el encabezado `#` inicial o el propósito de una línea después. | Añade un único `# <Capacidad>` y una frase de propósito en la primera línea de párrafo. |
| El gate devuelve `DOC-COVERAGE` | El veredicto omitió una capacidad tocada en `coverage`. | Añade la entrada con `capability`, `guide`, `action` y `reason`, y vuelve a ejecutar el agente. |
| El índice enlaza a una guía inexistente | Se renombró o movió la guía. | Restaura el nombre `docs/guides/<capability>.md`; nunca se renombra una guía existente. |
| El contenido generado no aparece | Se ejecutó el generador sin `--write`. | Repite el comando con `-- --write`. |
| Se intentó documentar el `README.md` raíz | Esa superficie pertenece a `@developer`. | Describe el cambio en `docs/` y deja la edición del README raíz a `@developer`. |
| Queda texto de una bandera eliminada | El change borró comportamiento y no se podó la guía. | Elimina o corrige el texto afectado antes de cerrar la documentación. |
| Un change `skip_specs` no tiene cobertura | No hay delta, así que la lista de capacidades tocadas está vacía. | Registra la decisión en `tasks.md`; la cobertura no se exige en ese caso. |

## Diagrama de flujo en Mermaid

```mermaid
flowchart TD
    A["@architect prepara el change"] --> B["buildDocWriterBundle: capacidades tocadas + guías actuales"]
    B --> C{"¿Existe docs/guides/<capability>.md?"}
    C -->|"sí"| D["Actualizar en el sitio y conservar secciones"]
    C -->|"no"| E["Crear con el estándar de cinco partes"]
    D --> F["Regenerar docs:index y docs:commands"]
    E --> F
    F --> G["Escribir veredicto con coverage por capacidad"]
    G --> H{"¿Cada capacidad tocada tiene entrada?"}
    H -->|"no"| I["Gate DOC-COVERAGE: hallazgos al bundle de corrección"]
    H -->|"sí"| J["PASS; @architect cierra Evidencia tras @verifier"]
```
