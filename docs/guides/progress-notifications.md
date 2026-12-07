# progress-notifications

Notifica en el escritorio y (opcionalmente) en el móvil cuando una sesión de nivel superior de OpenCode queda inactiva, es decir, cuando el agente ha terminado su turno y espera al usuario. [Volver al inicio](../README.md)

## Qué hace la capacidad

El plugin `openspec-multiagent.notify` se ejecuta dentro del servidor de OpenCode y se suscribe al evento `session.idle`. Cuando una sesión de nivel superior (sin `parentID`) pasa a inactiva, el plugin:

- muestra una notificación de escritorio con `notify-send` o `kdialog` (el primero disponible), y
- envía un mensaje a ntfy (`POST <url>/<topic>`) si `OPENSPEC_MULTIAGENT_NTFY_TOPIC` está definida.

Cada canal es independiente y best-effort: un fallo en uno no detiene al otro ni interrumpe la sesión. Si no hay ningún canal habilitado, el plugin es un no-op inerte.

Solo se notifican las sesiones de nivel superior; las sesiones hijas (subagentes) se ignoran deliberadamente.

## Comandos y opciones con ejemplos reales

Instala el plugin globalmente (una sola vez):

```bash
# 1. Previsualiza qué se copiaría, sin escribir nada
node scripts/install-notify.mjs --dry-run

# 2. Escribe la copia global en el directorio de plugins de OpenCode
node scripts/install-notify.mjs --force
```

También se instala automáticamente al ejecutar el wizard `npx openspec-multiagent init` (paso del plugin de notificaciones, no fatal si falla).

Configura el entorno que arranca OpenCode:

```bash
# Escritorio: desactiva el canal de escritorio (opcional)
export OPENSPEC_MULTIAGENT_DESKTOP_NOTIFY=off

# Móvil: topic requerido para el canal ntfy
export OPENSPEC_MULTIAGENT_NTFY_TOPIC="mi-topic-largo-e-impredecible"

# Móvil: URL base opcional (por defecto https://ntfy.sh)
export OPENSPEC_MULTIAGENT_NTFY_URL="https://ntfy.sh"
```

Opciones del canal de escritorio:
- `notify-send` (portátil, preferido si está instalado)
- `kdialog` (fallback, usado en KDE; popup pasivo de 5 segundos)
- ninguno → no-op silencioso

Opciones del canal móvil:
- `OPENSPEC_MULTIAGENT_NTFY_TOPIC`: topic de ntfy (requerido). Debe ser largo e imposible de adivinar.
- `OPENSPEC_MULTIAGENT_NTFY_URL`: URL base (opcional, por defecto `https://ntfy.sh`; se le quita la barra final).

## Cómo verificar que funciona

1. Instala el plugin y reinicia OpenCode:

   ```bash
   node scripts/install-notify.mjs --force
   ```

2. Ejecuta las pruebas unitarias del plugin (sin red, sin notificaciones reales):

   ```bash
   node tests/notify-plugin.test.mjs
   ```

   Resultado esperado: todas las pruebas pasan (exit 0), incluida la selección de `notify-send`/`kdialog`, el filtro `parentID`, el POST a `<url>/<topic>` y los fallos de canal que no lanzan.

3. Ejecuta el conjunto completo:

   ```bash
   npm test
   npm run check
   ```

4. Verificación real (con el usuario): termina un turno de una sesión de nivel superior y confirma que aparece la notificación de escritorio (sin variables de entorno necesarias) y, si exportaste `OPENSPEC_MULTIAGENT_NTFY_TOPIC`, que llega el push a la app ntfy.

## Errores comunes y su solución

| Error | Causa | Solución |
|-------|-------|----------|
| No aparece la notificación de escritorio | No hay `notify-send` ni `kdialog` instalados, o el servidor no tiene el bus de sesión | Instala `notify-send` o `kdialog` y asegúrate de que `DBUS_SESSION_BUS_ADDRESS`, `DISPLAY`/`WAYLAND_DISPLAY` y `XDG_RUNTIME_DIR` estén definidos en el proceso del servidor |
| No llega el push a ntfy | `OPENSPEC_MULTIAGENT_NTFY_TOPIC` no está exportada o el topic no existe | Exporta el topic en el entorno que arranca OpenCode, instala la app ntfy y suscríbete al topic |
| El plugin no se carga | No se instaló globalmente o OpenCode no se reinició tras la instalación | Ejecuta `node scripts/install-notify.mjs --force` y reinicia OpenCode |
| Notificación duplicada (escritorio + nativa de TUI) | `attention.notifications` de OpenCode también dispara | Desactiva la nativa con `attention.notifications: false` en `cli.json` si prefieres una sola fuente |
| Quiero desactivar solo el escritorio | — | `export OPENSPEC_MULTIAGENT_DESKTOP_NOTIFY=off` |
| Quiero desactivar solo el móvil | — | No definas `OPENSPEC_MULTIAGENT_NTFY_TOPIC` |

## Diagrama de flujo

```mermaid
flowchart TD
    A[Evento session.idle] --> B{¿session.parentID?}
    B -- sí (hijo/subagente) --> C[Ignorar: no notificar]
    B -- no (top-level) --> D[resolveNotificationConfig(process.env)]
    D --> E[buildNotification: título "OpenCode: turno terminado" + resumen corto]
    E --> F{¿Canal desktop habilitado?}
    F -- sí --> G[resolveDesktopCommand: notify-send o kdialog]
    G --> H{¿Comando encontrado?}
    H -- sí --> I[sendDesktop: ejecuta best-effort]
    H -- no --> J[No-op escritorio]
    I --> K[Fin escritorio]
    J --> K
    F -- no --> K
    K --> L{¿ntfy configurado (topic)?}
    L -- sí --> M[sendNtfy: POST <url>/<topic> text/plain]
    L -- no --> N[No-op ntfy]
    M --> O[Fin ntfy]
    N --> O
    O --> P[Fin: la sesión nunca se interrumpe]
    I -.->|fallo tragado, no lanza| K
    M -.->|fallo de red/HTTP, no lanza| O
    style C fill:#f9f,stroke:#333
    style P fill:#9f9,stroke:#333
```

### Seguridad

Los topics de ntfy son públicos: cualquiera que conozca el topic puede leer los mensajes. Elige un topic largo e imposible de adivinar, nunca lo guardes en el repositorio y cámbialo si crees que se ha filtrado. La configuración vive solo en el entorno (`OPENSPEC_MULTIAGENT_NTFY_TOPIC`, `OPENSPEC_MULTIAGENT_NTFY_URL`); el plugin no almacena credenciales ni topics.

### Relación con la notificación nativa de OpenCode

OpenCode ya tiene `attention.notifications`, una función de la TUI que depende de que la terminal admita el escape de notificación y puede pasar desapercibida si la terminal no está enfocada. El plugin `progress-notifications` corre en el servidor, es independiente de la terminal y levanta una notificación de escritorio real a través del bus de sesión. Ambos pueden coexistir; si prefieres una sola fuente, desactiva la nativa con `attention.notifications: false` en tu `cli.json`.
