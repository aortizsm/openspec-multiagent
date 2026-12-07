# architect-shell-editing — Delta

## MODIFIED Requirements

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
