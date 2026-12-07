# progress-notifications

## Contexto

El usuario ejecuta el bucle impulsado por `@architect` y quiere saber cuándo el agente ha terminado su turno y está esperando, sin tener que mirar la terminal. OpenCode V2 expone un flujo de eventos del servidor a los plugins, y el evento `session.idle` se dispara cuando una sesión deja de trabajar y devuelve el control al usuario. Un plugin global cubre todos los proyectos sin depender de la cooperación del usuario con prompts.

El defecto que cubre este change: no había forma de recibir aviso fuera de la terminal cuando una sesión de nivel superior queda inactiva. La notificación nativa de OpenCode (`attention.notifications`) es una función de la TUI que depende de que la terminal admita el escape de notificación, así que puede pasar desapercibida.

## Qué cambió

- **`opencode/plugins/notify/`** (`index.js`, `notify.mjs`, `desktop.mjs`, `package.json`): nuevo plugin V2 de OpenCode (`id: "openspec-multiagent.notify"`). Su parte servidor se suscribe al evento `session.idle`, lee la sesión con `ctx.session.get`, ignora las sesiones hijas (tienen `parentID`) y notifica solo las sesiones de nivel superior. Cada canal (escritorio y ntfy) es independiente y best-effort: un fallo en uno no interrumpe el otro ni la sesión.
- **Canal de escritorio:** lanza el primer notificador disponible de `notify-send` o `kdialog`; no-op si ninguno está presente; se desactiva con `OPENSPEC_MULTIAGENT_DESKTOP_NOTIFY=off`. El mensaje lleva el título fijo `OpenCode: turno terminado` y el resumen corto de la sesión (título o nombre del directorio del proyecto), sin contenidos de archivo ni secretos.
- **Canal móvil (ntfy):** `POST <url>/<topic>` con cuerpo `text/plain` y el mensaje de la sesión, usando `OPENSPEC_MULTIAGENT_NTFY_TOPIC` (requerido para el canal) y `OPENSPEC_MULTIAGENT_NTFY_URL` (opcional, por defecto `https://ntfy.sh`). Sin topic definido, no envía y no falla.
- **`scripts/install-notify.mjs`:** instalador con `--dry-run` y `--force` que copia el plugin al directorio global de plugins de OpenCode, sin tocar `opencode.json` ni `cli.json`.
- **`scripts/init.mjs`:** instala el plugin global junto al selector de modelos de agent-models; la instalación es no fatal (no bloquea el resto del wizard si falla).
- **`package.json`:** bin `openspec-multiagent-install-notify`; la cadena `npm test` incluye `tests/notify-plugin.test.mjs`.
- **`tests/notify-plugin.test.mjs`:** pruebas unitarias con exec/fetch inyectados, sin red ni notificaciones reales.
- **Documentación:** `docs/guides/progress-notifications.md` (nueva), esta entrada y una línea en `docs/CHANGELOG.md`.

## Por qué

- El evento `session.idle` con filtro `parentID` es la señal exacta de "el agente terminó y devolvió el control"; notificar solo lo de nivel superior evita el ruido de cada subagente.
- El plugin corre en el servidor, que tiene el bus de sesión (`DBUS_SESSION_BUS_ADDRESS`), así que `kdialog` (presente en la máquina objetivo, donde `notify-send` no está) puede levantar una notificación de escritorio real sin depender de la terminal.
- La configuración es solo por entorno: ningún secreto ni topic se guarda en el repositorio; sin canal habilitado el plugin es un no-op inerte.
- Se replica la forma del plugin existente `agent-models` (parte servidor, paquete, instalador global cableado en `init`).
- **Alternativas descartadas:** notificar en cada subagente (ruido), integrar con las fases del pipeline o el orquestador (fuera de alcance), sustituir las notificaciones nativas de TUI o el paquete de sonido (pueden coexistir), canales arbitrarios o UI de opciones del plugin (fuera de alcance).

## Cómo se usa

Instala el plugin globalmente:

```bash
node scripts/install-notify.mjs --dry-run   # previsualiza qué se copiaría, sin escribir
node scripts/install-notify.mjs --force     # escribe la copia global
```

Reinicia OpenCode (o abre una sesión nueva) para cargar el plugin.

**Notificación de escritorio:** funciona sin variables de entorno si `notify-send` o `kdialog` están instalados y el servidor tiene el bus de sesión. Desactívala con:

```bash
export OPENSPEC_MULTIAGENT_DESKTOP_NOTIFY=off
```

**Notificación móvil (ntfy):** instala la app ntfy, elige un topic largo e imposible de adivinar, suscríbete al topic y exporta las variables en el entorno que arranca OpenCode:

```bash
export OPENSPEC_MULTIAGENT_NTFY_TOPIC="mi-topic-largo-e-impredecible"
export OPENSPEC_MULTIAGENT_NTFY_URL="https://ntfy.sh"   # opcional, es el valor por defecto
```

Cada vez que una sesión de nivel superior pase a inactiva, el plugin muestra la notificación de escritorio y/o envía `POST https://ntfy.sh/<topic>` con el resumen de la sesión.

## Impacto / Migración

- **Visible para el usuario:** nuevas notificaciones de escritorio y (opcional) al móvil al terminar cada turno de una sesión de nivel superior.
- **Migración:** ninguna de datos. Instala el plugin global una sola vez (`node scripts/install-notify.mjs --force`, o mediante `npx openspec-multiagent init`), exporta `OPENSPEC_MULTIAGENT_NTFY_TOPIC` en el entorno que arranca OpenCode si quieres notificaciones móviles, y reinicia OpenCode. Otros proyectos no necesitan nada: el plugin es global.
- **Sin cambios de permisos, de orquestador ni de prompts.** No hay secretos en el repositorio; el plugin es inerte sin un notificador de escritorio o sin topic de ntfy.
- **Rollback:** `git revert` del diff del change.

## Evidencia

Verificación independiente de `@verifier` (2026-12-07): **10 PASS, 0 FAIL, 0 UNVERIFIABLE**.

- `npm test` → exit 0 (292 passed, 0 failed) — incluye `tests/notify-plugin.test.mjs` 26/26.
- `npm run check` → exit 0 (`status: READY`).
- `openspec validate progress-notifications --strict` → exit 0.
- `@code-reviewer` APPROVED y `@security-reviewer` PASS (sin hallazgos; `logOnce` en todos los `catch`, constante compartida `DESKTOP_DISABLED_VALUES`, `setup` dividido en helpers ≤15 líneas, bajo nivel separado del dominio, bloque de instalación de `init.mjs` ya no es código muerto).
