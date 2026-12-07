# Enrutamiento de modelos por agente (agent-model-routing)

Permite asignar un modelo de OpenCode a cada rol del toolkit desde la TUI, sin editar ficheros a mano y sin compartir asignaciones entre proyectos.

Forma parte de la [documentación del proyecto](../README.md).

## Qué hace la capacidad

Permite asignar un modelo de OpenCode a cada rol del toolkit desde la TUI, sin editar ficheros a mano y sin compartir asignaciones entre proyectos. El selector `/agent-models` se instala una vez en los plugins globales del usuario y, en cada proyecto, lee y escribe únicamente la configuración de ese proyecto.

Dos piezas conviven:

- **Selector interactivo `/agent-models`** — elige rol y modelo del catálogo que OpenCode expone en la ubicación del proyecto; guarda la asignación en la configuración del proyecto.
- **Plantilla `opencode.models.example.jsonc`** — ejemplo inactivo y sin credenciales que se puede copiar a un proyecto para fijar el modelo de sesión y los overrides de los nueve subagentes (incluido `@doc-writer`).

## Comandos y opciones con ejemplos reales

### Instalar el selector global

```bash
npx openspec-multiagent init
```

`init` instala el plugin una vez en `$XDG_CONFIG_HOME/opencode/plugins/agent-models/` o, por defecto, en `~/.config/opencode/plugins/agent-models/` (Windows: `%APPDATA%\opencode\plugins\agent-models\`). No crea una copia local en el proyecto y no modifica el `opencode.json` ni el `cli.json` globales.

Instalador independiente (mismo destino):

```bash
npx --yes --package=github:aortizsm/openspec-multiagent openspec-multiagent-install-agent-models --dry-run
npx --yes --package=github:aortizsm/openspec-multiagent openspec-multiagent-install-agent-models
npx --yes --package=github:aortizsm/openspec-multiagent openspec-multiagent-install-agent-models --force
```

| Opción | Efecto |
|---|---|
| `--dry-run` | Muestra el destino global sin escribir. |
| `--force` | Sobrescribe una copia global existente. |
| `--help` | Muestra la ayuda. |

El plugin instalado en el usuario conserva la lista de roles que tenía al instalarse. Si `/agent-models` no muestra `@doc-writer`, reinstala el plugin global para recoger la lista actualizada:

```bash
node scripts/install-agent-models.mjs --force --dry-run   # previsualiza el destino global
node scripts/install-agent-models.mjs --force             # escribe la copia global
```

La reinstalación escribe únicamente bajo `~/.config/opencode/plugins/agent-models/` y **no** modifica `~/.config/opencode/opencode.json`.

### Usar el selector

Dentro de OpenCode, en cualquier proyecto:

```text
/agent-models
```

Muestra los roles empaquetados y su asignación actual, incluidos modelos configurados que ya no estén disponibles en el catálogo. Los roles incluyen `@architect` y los nueve subagentes (`@developer`, `@test-engineer`, `@doc-writer`, `@verifier`, `@ux-designer`, `@repo-scout`, `@diff-summarizer`, `@code-reviewer` y `@security-reviewer`). Al elegir un rol se abre la lista de modelos disponibles para `/models` en esa ubicación.

### Activar la plantilla de modelos

```bash
cp opencode.models.example.jsonc /ruta/al/proyecto/opencode.jsonc
# o bien:
mkdir -p /ruta/al/proyecto/.opencode
cp opencode.models.example.jsonc /ruta/al/proyecto/.opencode/opencode.jsonc
```

La plantilla fija `model` (sesión primaria) y `agents.<id>.model` para nueve subagentes. `@doc-writer` copia el modelo de `@test-engineer`, porque los dos corren en paralelo en el pipeline. No se carga mientras conserve el nombre de ejemplo.

### Conectar el proveedor

```text
/connect
/models
```

`/connect` enlaza el proveedor (por ejemplo, OpenCode Go) y `/models` confirma que los identificadores configurados existen. La plantilla no contiene credenciales.

## Asignación por proyecto, string frente a objeto, variantes

### Dónde se guarda

- Subagentes: `agents.<id>.model` en la configuración reconocida del proyecto.
- `@architect`: el `model` raíz del proyecto (modelo por defecto de la sesión primaria).
- Nunca en la configuración de usuario.

Si el proyecto no tiene configuración reconocida, el selector crea `.opencode/opencode.jsonc`. Si hay varias, actualiza la que OpenCode fusiona al final: `.opencode/` prevalece sobre la raíz del proyecto; dentro de `.opencode/`, `opencode.jsonc` va después de `opencode.json`; en la raíz, `opencode.json` va después de `opencode.jsonc`.

### String frente a objeto

OpenCode admite un selector de modelo en forma de string o de objeto. El selector muestra cualquiera de las dos y guarda el reemplazo como un string validado `provider/model[#variant]`. Un objeto existente se conserva hasta que lo reemplazas.

### Variantes

- A un **subagente** se le ofrece el `Default (no variant)` y las variantes disponibles de su modelo.
- A **`@architect`** no se le ofrecen variantes: el `model` raíz del proyecto no persiste una variante.

### Confirmación de `@architect`

Asignar modelo a `@architect` exige confirmación explícita. El aviso indica que cambia el modelo por defecto de **todos** los agentes primarios en sesiones nuevas y que no altera una sesión ya abierta. Cancelar deja la configuración intacta.

### Límites de seguridad

| Límite | Valor |
|---|---|
| Tamaño de configuración del proyecto | 1 MiB |
| Profundidad de anidamiento | 64 niveles |
| Modelos en el catálogo | 2.000 |
| Variantes por modelo | 256 |

Superar un límite muestra un error y no escribe la configuración.

## Cómo verificar que funciona

1. Abre OpenCode en el proyecto y ejecuta `/agent-models`. Debe mostrar los roles y sus asignaciones, incluido `@doc-writer`. Si no aparece, reinstala el plugin global (`node scripts/install-agent-models.mjs --force`).
2. Asigna un modelo a un subagente y cancela en otra prueba: la cancelación no debe cambiar nada.
3. Comprueba el fichero del proyecto:

```bash
grep -nE '"(model|agents)"' .opencode/opencode.jsonc
```

Debe aparecer `agents.<id>.model` para el subagente y/o `model` para `@architect`, y no debe haber cambiado la configuración de usuario.

4. Abre otro proyecto y ejecuta `/agent-models`: la asignación del primer proyecto no debe aparecer.

## Errores comunes y su solución

| Error | Causa probable | Solución |
|---|---|---|
| `No models are available` | El catálogo del proyecto está vacío. | Conecta un proveedor con `/connect` y comprueba `/models`. |
| `Models could not be loaded` | OpenCode no pudo cargar el catálogo en esa ubicación. | Reintenta en la ubicación correcta del proyecto; revisa la configuración del proveedor. |
| `configuration exceeds safety limits` | Configuración > 1 MiB o anidamiento > 64. | Reduce el fichero; el selector no lo modifica. |
| `catalog is too large` | Más de 2.000 modelos. | Limita el catálogo del proyecto. |
| `variant list is too large` | Más de 256 variantes en el modelo elegido. | Elige otro modelo; no se guarda nada. |
| La asignación no se guarda | Fallo de escritura o plataforma sin `/proc/self/fd`. | Comprueba permisos y que el sistema soporte operaciones descriptor-relative; el selector falla cerrado. |
| Sigue apareciendo una copia antigua del plugin | Copia local en `.opencode/plugins/agent-models/`. | Inspecciónala y elimínala solo si no tiene personalizaciones. |
| `/agent-models` no ofrece `@doc-writer` | El plugin global instalado es anterior a que el rol se añadiera a `BUNDLED_ROLES`. | Reinstala el plugin global con `node scripts/install-agent-models.mjs --force`; no toca `~/.config/opencode/opencode.json`. |

## Diagrama de flujo en Mermaid

```mermaid
flowchart TD
    A["/agent-models en OpenCode"] --> B["Leer configuración del proyecto"]
    B --> C["Leer catálogo de modelos disponible"]
    C --> D{"¿Catálogo vacío o con error?"}
    D -->|"sí"| E["Informar y no cambiar nada"]
    D -->|"no"| F["Elegir rol"]
    F --> G{"¿Rol es @architect?"}
    G -->|"sí"| H["Mostrar efecto en sesiones nuevas y pedir confirmación"]
    G -->|"no"| I["Ofrecer modelos y variantes del subagente"]
    H --> J{"¿Confirma?"}
    J -->|"no"| E
    J -->|"sí"| K["Guardar model raíz del proyecto"]
    I --> L["Guardar agents.<id>.model"]
    K --> M["Confirmar guardado tras escribir"]
    L --> M
    M --> N["Resto de proyectos sin cambios"]
```
