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

El prompt de `architect.md` MUST indicar que el architect ejecuta por sí mismo solo sus comandos de flujo e inspección trivial (OpenSpec CLI, git de solo lectura, inspección de ficheros) y MUST delegar en `@developer`, con una instrucción de solo lectura, los comandos pesados del proyecto (tests, builds, linters, análisis, scripts). MUST NOT delegar un comando al usuario ni afirmar incapacidad general de ejecución. Las revisiones de base de datos de solo lectura quedan en el architect.

#### Scenario: Comando del proyecto disponible

- **WHEN** el architect necesita ejecutar una suite de tests, un build, un linter, un comprobador de tipos, una herramienta de análisis o un script del proyecto
- **THEN** lo delega a `@developer` en una sola instrucción que pide ejecutar exactamente ese comando, reportar la salida verbatim y no cambiar ningún fichero, y usa la salida reportada como si la hubiera ejecutado él

#### Scenario: Comandos de flujo e inspección locales

- **WHEN** el architect necesita el CLI de OpenSpec o una inspección git o de fichero trivial
- **THEN** los ejecuta él mismo, porque son pequeños, rápidos y forman parte del loop

#### Scenario: El delegado de comandos no muta el repositorio

- **WHEN** el architect delega un comando
- **THEN** la instrucción prohíbe cambiar ficheros y exige reportar la salida sin arreglar ni continuar el trabajo que el comando revele

#### Scenario: La revisión de base de datos no se delega

- **WHEN** el usuario pide una revisión de tabla de solo lectura
- **THEN** el architect la ejecuta con su cliente configurado bajo las reglas de revisión de base de datos, sin delegarla a `@developer`

#### Scenario: Nunca se delega al usuario

- **WHEN** un comando puede ejecutarse en el entorno del architect
- **THEN** lo ejecuta el architect o lo delega a `@developer`, y nunca pide al usuario que lo ejecute

#### Scenario: El prompt no cierra el conjunto de comandos

- **WHEN** un mantenedor inspecciona `architect.md`
- **THEN** no encuentra una allowlist cerrada de comandos de solo lectura que excluya los comandos propios del proyecto

#### Scenario: Comando no disponible

- **WHEN** un comando falla o la herramienta no está instalada en el entorno
- **THEN** reporta el bloqueo concreto y el siguiente paso mínimo, sin afirmar una incapacidad general para ejecutar comandos

#### Scenario: La ejecución de inspección no muta el repositorio

- **WHEN** el architect ejecuta un comando de inspección o verificación
- **THEN** usa el modo no mutante del comando (`--dry-run` o flags de solo lectura) y no deja el repositorio modificado

#### Scenario: El architect no muta sin petición del usuario

- **WHEN** un comando solo puede ejecutarse mutando el proyecto y el usuario no lo ha pedido
- **THEN** el architect reporta qué cambiaría antes de ejecutarlo y no lo ejecuta

#### Scenario: La frontera de edición se mantiene

- **WHEN** el architect necesita un cambio de comportamiento en el código fuente del proyecto
- **THEN** lo delega a `@developer` mediante una fila en el `tasks.md` del change en lugar de editar el fichero por sí mismo
