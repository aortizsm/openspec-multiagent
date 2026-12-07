# progress-notifications Specification

## Purpose
Push a short desktop notification (and optionally a mobile one) when an OpenCode session finishes a turn and is waiting for the user, so a long agent run does not have to be watched in the terminal.

## Requirements

### Requirement: Aviso al terminar el turno de una sesión de nivel superior

El plugin MUST suscribirse al evento `session.idle` y MUST enviar una notificación cuando la sesión inactiva no tiene sesión padre. MUST ignorar las sesiones hijas (subagentes), para no notificar cada subagente.

#### Scenario: Turno de nivel superior terminado

- **WHEN** una sesión de nivel superior pasa a inactiva
- **THEN** el plugin envía una notificación a cada canal habilitado con un resumen corto de la sesión

#### Scenario: Sesión hija ignorada

- **WHEN** una sesión hija (subagente) pasa a inactiva
- **THEN** el plugin no envía ninguna notificación

### Requirement: Canal de escritorio

El plugin MUST enviar una notificación de escritorio usando el primer comando disponible de `notify-send` o `kdialog`. Si ninguno está disponible, MUST no-op sin fallo. El canal de escritorio MUST poder desactivarse por entorno.

#### Scenario: Notificación de escritorio

- **WHEN** el turno de una sesión de nivel superior termina y hay un notificador de escritorio disponible
- **THEN** el plugin muestra una notificación del sistema con el resumen de la sesión

#### Scenario: Sin notificador de escritorio

- **WHEN** ni `notify-send` ni `kdialog` están disponibles
- **THEN** el plugin no intenta la notificación de escritorio y no produce ningún error

#### Scenario: Escritorio desactivado

- **WHEN** el canal de escritorio está desactivado por entorno
- **THEN** el plugin no lanza ninguna notificación de escritorio

### Requirement: Canal móvil por ntfy

El plugin MUST leer el topic del canal móvil de `OPENSPEC_MULTIAGENT_NTFY_TOPIC` y la URL base de `OPENSPEC_MULTIAGENT_NTFY_URL` (por defecto `https://ntfy.sh`), sin credencial alguna en el repositorio. Cuando el topic no está definido, MUST no enviar al móvil y MUST no fallar.

#### Scenario: Topic configurado

- **WHEN** `OPENSPEC_MULTIAGENT_NTFY_TOPIC` está definida
- **THEN** el plugin hace una petición POST a `<url>/<topic>` con el mensaje de la sesión

#### Scenario: Topic ausente

- **WHEN** `OPENSPEC_MULTIAGENT_NTFY_TOPIC` no está definida
- **THEN** el plugin no realiza ninguna petición al móvil y no produce ningún error

#### Scenario: Sin secretos en el repositorio

- **WHEN** un mantenedor busca credenciales en el plugin
- **THEN** no encuentra ningún topic, token ni URL con credenciales incrustadas

### Requirement: El envío es best-effort y no interrumpe la sesión

El plugin MUST tratar cualquier fallo de red, de subproceso o de configuración como no fatal: MUST NOT propagar el error ni interrumpir ni marcar como fallida la sesión de OpenCode.

#### Scenario: Fallo de un canal

- **WHEN** una notificación de un canal falla
- **THEN** la sesión continúa y el otro canal, si está habilitado, se intenta igualmente

### Requirement: Disponible en todos los proyectos

El toolkit MUST instalar el plugin en el directorio global de plugins de OpenCode, de modo que las notificaciones funcionen en cualquier proyecto sin copiar nada a cada uno.

#### Scenario: Instalación global

- **WHEN** el usuario inicializa el toolkit
- **THEN** el plugin de notificaciones queda instalado en el directorio global de plugins de OpenCode
