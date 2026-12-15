# architect-shell-editing Specification

## Purpose
Definir cómo `architect.md` delimita la ejecución de comandos y la edición de archivos del architect: ejecuta por sí mismo solo sus comandos de flujo e inspección trivial (CLI de OpenSpec, git de solo lectura, inspección trivial de ficheros) y delega en `@developer`, con una instrucción de solo lectura, la ejecución de los comandos pesados del proyecto; las revisiones de base de datos de solo lectura se quedan con el architect. Sus recursos escribibles son `openspec/**`, `AGENTS.md`, `opencode/agents/*`, `.opencode/agents/*`, `README.md` y `docs/**` (el registro del proceso y la guía de agentes), mientras que tests, código fuente y `scripts/**` los cambia `@developer`.

## Requirements

### Requirement: Frontera de edición del architect

El `architect.md` MUST declarar como recursos escribibles del architect `openspec/**`, `AGENTS.md`, `opencode/agents/*`, `.opencode/agents/*`, `README.md` y `docs/**`, que son el registro del proceso y la guía de agentes, y MUST delegar en `@developer` mediante una fila del `tasks.md` del change cualquier cambio en tests, código fuente o `scripts/**`, porque alteran comportamiento verificable. El prompt MUST NOT presentar `shell` como vía de edición de archivos.

#### Scenario: Frontera de edición documentada

- **WHEN** el usuario lee `architect.md`
- **THEN** encuentra la lista de recursos escribibles y la regla de que el resto de archivos los cambia `@developer` mediante una fila de `tasks.md`

#### Scenario: Alcance de shell como ejecución, no edición

- **WHEN** el usuario revisa los permisos descritos en `architect.md`
- **THEN** ve que `shell *` sirve para ejecutar comandos y que no se presenta como vía de edición de archivos

#### Scenario: Sin instrucción de edición por shell

- **WHEN** se revisa `architect.md` buscando una vía de edición alternativa a la herramienta `edit`
- **THEN** no existe ninguna instrucción que use `sed`, `echo` o redirección para modificar archivos

#### Scenario: El espejo local de agentes es un recurso escribible

- **WHEN** el architect necesita sincronizar `.opencode/agents/<name>.md` con su fuente en `opencode/agents/<name>.md`
- **THEN** lo edita directamente con la herramienta `edit`, porque es uno de sus recursos escribibles

#### Scenario: Los archivos que cambian comportamiento no son recursos escribibles

- **WHEN** el architect necesita cambiar un test, código fuente o un `script`
- **THEN** lo delega a `@developer` mediante una fila del `tasks.md` del change, en lugar de editarlo por sí mismo

### Requirement: El architect ejecuta los comandos propios del proyecto
El prompt de `architect.md` MUST delegar en `@command-runner` los comandos ad hoc de solo lectura que no pertenezcan a un gate ni requieran una mutación de OpenSpec; MUST delegar los comandos pesados del proyecto a `@developer` en una sola instrucción de solo lectura con salida verbatim; y MUST mantener en `@architect` el preflight, la creación/archivo OpenSpec y las revisiones de base de datos de solo lectura. MUST NOT delegar comandos al usuario.

#### Scenario: Comando del proyecto disponible
- **WHEN** @architect necesita tests, build, linter, comprobador de tipos, análisis o un script del proyecto
- **THEN** delega exactamente ese comando a @developer en una instrucción de solo lectura y usa la salida reportada verbatim
- **THEN** @command-runner no ejecuta ni resume ese comando

#### Scenario: Comandos de flujo e inspección locales
- **WHEN** @architect necesita un comando rutinario de inspección Git, consulta OpenSpec de solo lectura o inspección de archivos fuera de una tarea de calidad
- **THEN** entrega a @command-runner el comando exacto, directorio de trabajo, propósito y señal esperada, en lugar de ejecutarlo directamente
- **THEN** @architect conserva directamente el preflight, la creación de un change y su archivo

#### Scenario: El delegado de comandos no muta el repositorio
- **WHEN** @architect delega un comando rutinario a @command-runner o un comando pesado a @developer
- **THEN** el agente ejecuta exactamente el comando indicado, no cambia archivos de proyecto, no repara ni continúa el trabajo revelado y reporta el estado de salida

#### Scenario: La revisión de base de datos no se delega
- **WHEN** el usuario pide una revisión de tabla de solo lectura
- **THEN** @architect identifica la base de datos y usa por sí mismo el cliente configurado bajo las reglas de database-review
- **THEN** no delega la consulta a @command-runner ni a @developer

#### Scenario: Nunca se delega al usuario
- **WHEN** un comando puede ejecutarse por @architect o por un agente autorizado
- **THEN** @architect lo ejecuta dentro de sus excepciones o lo delega al agente correspondiente
- **THEN** nunca solicita al usuario que lo ejecute

#### Scenario: El prompt no cierra el conjunto de comandos
- **WHEN** @architect necesita un comando de proyecto no listado expresamente
- **THEN** los comandos pesados siguen delegándose a @developer
- **THEN** los comandos rutinarios se delegan a @command-runner solo cuando cumplen su alcance de solo lectura y sus permisos explícitos

#### Scenario: Comando no disponible
- **WHEN** un comando o la herramienta necesaria no está disponible
- **THEN** informa el bloqueo concreto y el siguiente paso mínimo sin afirmar una incapacidad general

#### Scenario: La ejecución de inspección no muta el repositorio
- **WHEN** una herramienta ofrece flags de solo lectura o `--dry-run`
- **THEN** el agente delegado usa esos modos y no deja el repositorio modificado

#### Scenario: El architect no muta sin petición del usuario
- **WHEN** un comando solo puede ejecutarse modificando el proyecto y el usuario no lo ha pedido
- **THEN** el agente no lo ejecuta y reporta qué cambiaría

#### Scenario: La frontera de edición se mantiene
- **WHEN** @architect necesita cambiar tests, código fuente o `scripts/**`
- **THEN** lo delega a @developer mediante una fila de `tasks.md`, en lugar de editarlo o entregarlo a @command-runner

#### Scenario: Un agente de calidad ya posee el comando
- **WHEN** un test, build, lint o verificación ya está asignado a @developer, @test-engineer o @verifier
- **THEN** el command-runner no vuelve a ejecutarlo
