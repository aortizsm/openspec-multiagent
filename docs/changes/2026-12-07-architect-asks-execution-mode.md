# architect-asks-execution-mode

## Contexto

El `multiagent-workflow` spec exige que, al iniciar cada nuevo change, el `@architect` pregunte al usuario si quiere ejecutar en modo automático o asistido (scenario "Execution mode is unspecified"). El prompt instalado del `@architect` (`opencode/agents/architect.md`) nunca hacía esa pregunta: pasaba directo al descubrimiento y la propuesta como si el modo automático estuviera siempre seleccionado. El usuario no tenía la elección que el spec promete y el modo asistido (esperar aclaraciones del usuario en los handoffs de agente con duda material) quedaba prácticamente inaccesible.

## Qué cambió

- **`opencode/agents/architect.md`:** añade una sección `### Execution mode at the start of every change` antes del descubrimiento/propuesta. El `@architect` pregunta, a través de una sola llamada al menú `question` de OpenCode, si ejecutar en modo **automatic** o **assisted**, con opciones seleccionables y una respuesta libre siempre disponible. No avanza al descubrimiento ni a la propuesta hasta que el usuario responde. Si la solicitud del usuario ya nombra un modo, lo honra sin volver a preguntar.
- **`.opencode/agents/architect.md`:** espejo byte-idéntico del prompt fuente, como exige el contrato existente.
- **`openspec/specs/multiagent-workflow/spec.md`:** el scenario "Execution mode is unspecified" se hace más explícito sobre las opciones del menú (automatic / assisted / respuesta libre) y añade el scenario "Execution mode is not design approval" (seleccionar el modo no sustituye la aprobación final del diseño).
- **`AGENTS.md`, `README.md`:** no se modifican, ya que no describen el comportamiento de inicio de cambio (el modo de ejecución); no había texto inexacto que corregir.
- **`tests/run.mjs`:** regresiones de contrato del prompt para ambas copias del architect (pregunta automático/asistido vía menú antes del descubrimiento/propuesta; honra modo pre-seleccionado sin volver a preguntar).
- **Documentación:** esta entrada, una línea en `docs/CHANGELOG.md` y la actualización de `docs/guides/multiagent-workflow.md`.

## Por qué

- El defecto está en el prompt del architect, no en el spec: el spec ya requiere la pregunta y el prompt nunca la implementaba. Corregir el prompt es el cambio más pequeño y correcto.
- La pregunta se hace una sola vez, antes del descubrimiento/propuesta. Coincide con el scenario del spec y no añade aprobaciones intermedias durante el loop.
- El menú ofrece automatic / assisted + respuesta libre, siguiendo la convención existente del proyecto (`question` tool con opciones seleccionables, respuesta libre siempre disponible).
- Ambas copias del prompt se mantienen byte-idénticas; el test de byte-identity cubre ambas.
- **Alternativas descartadas:** cambiar permisos o enrutamiento de modelos (no aplica); dejar que el architect salte proposal/design o aprobación de diseño (no es objetivo del change); añadir aprobaciones intermedias más allá de la existente de diseño.

## Cómo se usa

Al iniciar un nuevo change, antes de cualquier descubrimiento o propuesta:

1. El `@architect` presenta un menú de selección de OpenCode (`question` tool) con las opciones **automatic** y **assisted**, y siempre permite una respuesta libre.
2. El usuario selecciona una opción o escribe una respuesta libre. El architect no avanza al descubrimiento ni a la propuesta hasta que el usuario responde.
3. Si la solicitud del usuario ya especifica un modo (automatic o assisted), el architect lo honra sin volver a preguntar.
4. El modo de ejecución no es aprobación de diseño: tras seleccionar el modo, el architect sigue preparando la propuesta y el diseño, y solicita la aprobación final del diseño antes de que inicie cualquier agente.

No hay comandos nuevos ni variables de entorno. El cambio entra en vigor inmediatamente en este repositorio (OpenCode lee la definición local del proyecto). Otros proyectos lo reciben al reinstalar los agentes a nivel de usuario con `scripts/install-agents.mjs --force` (o `npm run reinstall`).

## Impacto / Migración

- **Visible para el usuario:** al iniciar cada change, el architect pregunta el modo de ejecución (automatic / assisted) mediante menú de selección, con respuesta libre disponible.
- **Migración:** ninguna de datos. No hay cambios de permisos, runtime, enrutamiento de modelos ni prompts intermedios adicionales.
- **El modo de ejecución no sustituye la aprobación del diseño:** sigue habiendo una única aprobación del diseño antes de ejecutar agentes.
- **Rollback:** `git revert` del diff del change.

## Evidencia

Pendiente de verificación independiente.
