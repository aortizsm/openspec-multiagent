# architect-openspec-first

## Contexto

El prompt del `@architect` ya mandaba el preflight de OpenSpec una vez antes de cualquier otra acción, la carga de la habilidad `openspec-explore` / `openspec-propose` antes de guiar, y el CLI de OpenSpec como fuente principal para el estado de cambios y specs. Pero esas reglas existían solo como texto del prompt, sin un requisito de spec verificable ni una prueba de contrato que las cubra. En una sesión real el architect omitió el preflight, inspeccionó specs con `cat`/`ls` en lugar de `openspec list` / `openspec show`, y cargó la habilidad de exploración solo después de que el usuario se lo señalara. Nada en las puertas actuales detecta ni evita esa deriva.

## Qué cambió

- Nuevo `spec` delta `architect-openspec-first` con 4 requisitos añadidos: preflight antes de la primera acción, habilidad cargada antes de guiar con declaración de la usada, CLI como fuente autoritativa del estado de cambios/specs (lecturas directas solo para contenido de artefactos), y cobertura de contrato + guía endurecida sin tocar permisos.
- Endurecimiento de `A) Preflight` en `opencode/agents/architect.md`: se añade el mandato de orden (una vez por sesión, antes de cualquier inspección, búsqueda o delegación) y se conserva el comportamiento de detenerse y reportar la solución concreta sin editar por su cuenta. Se mantiene el párrafo de Context7 y la lista de bullets de OpenSpec sin cambios, y no se añade ningún encabezado nuevo.
- Endurecimiento de `## OpenSpec Guidance` en el mismo prompt: se añaden (a) la regla de que el CLI es la fuente autoritativa para reportar estado de cambios y specs, y (b) la regla de declarar la habilidad cargada o que ninguna estuvo disponible. No se reestructura ni duplica `### When to explore vs. propose`, `### How to guide` ni `### Definition of done`.
- `.opencode/agents/architect.md` sincronizado byte-idéntico con el origen.
- Nueva sección `## OpenSpec primero en cada sesión` en `AGENTS.md` (español) que documenta las tres reglas para toda sesión.
- Grupo de regresión de contrato `architect-openspec-first:` en `tests/run.mjs` que afirma los tres marcadores en ambas copias del prompt y que los bloques de permisos del frontmatter no cambiaron.
- Entrada `docs/changes/2026-12-03-architect-openspec-first.md`, una línea en `docs/CHANGELOG.md` y un toque a `docs/guides/agent-workflow.md` (fila de responsabilidades de `@architect`).

## Por qué

Se pasa del texto del prompt no verificable a un requisito de spec con prueba de contrato, para que la deriva de OpenSpec-first sea detectable y evitable. La regla de fuente autoritativa se limita al reporte de estado: las lecturas directas de archivos siguen permitidas para inspección de código y trabajo con contenido de artefactos, por lo que no contradice los permisos de lectura de la habilidad `openspec-explore`. Las ediciones ocurren dentro de las secciones existentes para respetar `agent-definition-integrity` (un encabezado por sección, sin duplicados) y conservar `EXPECTED_HEADINGS` sin cambios.

## Cómo se usa

En cada sesión, antes de leer, buscar o delegar:

1. Ejecutar el preflight de OpenSpec una vez: verificar CLI disponible (>= 1.14.0), `openspec/` presente y habilidades `openspec-explore` / `openspec-propose` cargadas. Si falla algo, detenerse, reportar la solución concreta y no editar archivos por cuenta propia.
2. Antes de guiar especificación o diseño, cargar la habilidad que corresponda (`openspec-explore` para ideas ambiguas o requisitos incompletos, `openspec-propose` cuando el intent está claro) y declarar cuál se cargó, o que ninguna estuvo disponible.
3. Reportar el estado de cambios y specs solo a partir del CLI (`openspec list`, `openspec list --specs`, `openspec show <id> --type spec`, `openspec status`, `openspec validate`). Las lecturas directas son válidas para contenido de artefactos, no para reportar estado.

Los comandos del proyecto no cambian: `npm test` ejecuta el harness, que incluye el nuevo grupo `architect-openspec-first:`.

## Impacto / Migración

Sin cambios de comportamiento en tiempo de ejecución ni en el orquestador. No se modifica ningún permiso de agente (frontmatter intacto en ambas copias del prompt), no se toca `scripts/**`, `opencode.json` ni `.opencode/opencode.jsonc`, y no se tocan los prompts de otros agentes. El cambio es orientativo y de contrato; no requiere migración de datos. Rollback: revertir el diff del change; el test de identidad byte a byte garantiza que ambas copias del prompt vuelvan a coincidir.

## Evidencia

`npm test` pasa completo: `tests/run.mjs` 118 passed / 0 failed, y los suites restantes verdes (lib 39, agent-model-plugin 49, orchestrator-gates 10, context-bundles 10, pipeline-profiles 12, baseline-util 6, init-codegraph 12; 256 passed / 0 failed en total). `openspec validate architect-openspec-first --strict` sale con exit 0. El grupo de regresión `architect-openspec-first:` agrega 10 pruebas: 4 de contrato del prompt en la sección 13.5 (cláusula de preflight antes de inspección, declaración de habilidad, CLI como fuente autoritativa y bloques de permisos de frontmatter sin cambios, en ambas copias del prompt) y 6 en las secciones 13.6–13.8 (preflight fallido detiene el flujo, habilidad cargada antes de guiar, lecturas directas permitidas para contenido, sección `## OpenSpec primero en cada sesión` de AGENTS.md y las dos secciones de entrada de docs y enlace en CHANGELOG). `diff opencode/agents/architect.md .opencode/agents/architect.md` está vacío: ambas copias del prompt son byte-idénticas.
