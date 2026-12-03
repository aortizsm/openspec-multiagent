# Servidores MCP (configure-mcp-servers)

Configura las entradas MCP que usan los agentes en OpenCode con la forma V2 `mcp.servers.<name>`.

Forma parte de la [documentación del proyecto](../README.md).

## Qué hace la capacidad

Configura las entradas MCP que usan los agentes en OpenCode. La forma que lee OpenCode V2 es `mcp.servers.<name>`; cada entrada declara `type: local` (con `command`) o `type: remote` (con `url`). La capacidad cubre cinco servidores:

| Servidor | Para qué sirve | Forma canónica |
|---|---|---|
| `context7` | Documentación actualizada de librerías y frameworks. | `remote` con `url` o `local` con `@upstash/context7-mcp`. |
| `engram` | Memoria persistente del proyecto. | `local` con `engram mcp`. |
| `codegraph` | Grafo de símbolos del código. | `local`, cableado por `codegraph install`. |
| `filesystem` | Lectura/escritura de archivos del proyecto. | `local` con `@modelcontextprotocol/server-filesystem` y el directorio. |
| `github` | PRs, issues y releases. | `local` con `@modelcontextprotocol/server-github` y `env.GITHUB_TOKEN`. |

## Comandos y opciones con ejemplos reales

### Configuración completa

```bash
npm run setup
```

El wizard escribe `filesystem` y `github` si no existen y configura Context7, CodeGraph y Engram. Para el proyecto destino:

```bash
npx openspec-multiagent init --context7 remote --engram local
```

### Context7

```bash
npm run install-context7
npm run install-context7 -- --local
npm run install-context7 -- --project
npm run install-context7 -- --print
npm run install-context7 -- --remove
```

| Opción | Efecto |
|---|---|
| `--remote` | Servidor remoto alojado (por defecto). |
| `--local` | Servidor stdio local `@upstash/context7-mcp`. |
| `--project` | Escribe en `./opencode.json` del directorio actual en vez de la configuración de usuario. |
| `--api-key <KEY>` | Añade `Authorization: Bearer <KEY>` para más cuota. |
| `--print` | Imprime el fragmento JSON y no toca ningún fichero. |
| `--remove` | Elimina la entrada `context7` (incluida la forma V1 `mcp.context7`). |

### Engram

```bash
npm run install-engram
npm run install-engram -- --project
npm run install-engram -- --print
npm run install-engram -- --remove
```

`ENGRAM_BIN` permite apuntar a un binario concreto. Si Engram no está instalado, el script lo descarga en el directorio de usuario.

### CodeGraph

```bash
npm run install-codegraph
```

Ese script ejecuta `codegraph install --target=opencode --location=global --yes && codegraph init --yes`.

### Entradas V2 en la configuración

Así se ve el bloque `mcp.servers` (fragmento; los comandos exactos dependen de lo que instale cada herramienta):

```jsonc
{
  "mcp": {
    "servers": {
      "context7": {
        "type": "remote",
        "url": "https://mcp.context7.com/mcp"
      },
      "engram": {
        "type": "local",
        "command": ["engram", "mcp"]
      },
      "filesystem": {
        "type": "local",
        "command": ["npx", "-y", "@modelcontextprotocol/server-filesystem", "/ruta/a/tu/proyecto"]
      },
      "github": {
        "type": "local",
        "command": ["npx", "-y", "@modelcontextprotocol/server-github"],
        "env": { "GITHUB_TOKEN": "{env:GITHUB_TOKEN}" }
      }
    }
  }
}
```

Reglas de la forma V2:

- Todo cuelga de `mcp.servers.<name>`; la forma V1 `mcp.<name>` es configuración muerta en OpenCode V2.
- `enabled` no es un campo V2. Para dejar un servidor configurado pero desconectado se usa `disabled: true`.
- El token de GitHub va en `env.GITHUB_TOKEN`; en un fichero versionado se referencia como `{env:GITHUB_TOKEN}`, nunca en claro.

## Cómo verificar que funciona

```bash
npm run check
```

Salida esperada: `context7`, `engram`, `filesystem` y `github` aparecen como `ok` o `none` (opcionales y no bloqueantes), y la última línea es `status: READY`. Un servidor ausente no hace fallar el preflight.

Para inspeccionar solo la configuración:

```bash
npm run check -- --json
```

El JSON incluye `results` con `{ name, status, detail, fix }`. Busca `"name": "context7"`, `"name": "engram"`, `"name": "filesystem"` y `"name": "github"`.

Comprobación directa del fichero:

```bash
node -e "const c=require('./opencode.json'); console.log(Object.keys(c.mcp?.servers ?? {}))"
```

Debe listar los servidores configurados bajo `mcp.servers`.

Tras cambiar la configuración, reinicia OpenCode o ejecuta `/mcps` para conectar los servidores.

## Errores comunes y su solución

| Error | Causa probable | Solución |
|---|---|---|
| `context7: wrong-shape` | La entrada está en `mcp.context7` (V1). | Ejecuta `npx openspec-multiagent init` o `npm run install-context7` para migrarla a `mcp.servers.context7`. |
| `context7-shape: 'enabled' is not a V2 field` | Campo obsoleto en la entrada. | Elimina `enabled`; usa `disabled: true` si quieres desconectarlo. |
| `github` no aparece como `ok` | Falta la entrada o el token. | Ejecuta `npm run setup` con un `GITHUB_TOKEN` válido o añade la entrada manualmente con `env.GITHUB_TOKEN`. |
| `engram: configured in MCP but binary not found on PATH` | Entrada presente pero binario ausente. | Instala Engram o define `ENGRAM_BIN`. |
| El servidor no conecta tras editarlo | OpenCode mantiene la sesión anterior. | Reinicia OpenCode o ejecuta `/mcps`. |
| `codegraph: command not found` | CodeGraph no está en el `PATH`. | `npm i -g @colbymchenry/codegraph` y `npm run install-codegraph`. |

## Diagrama de flujo en Mermaid

```mermaid
flowchart LR
    A["Elegir servidor"] --> B{"¿Ya existe en mcp.servers?"}
    B -->|"sí"| C["No sobrescribir; reportar ya configurado"]
    B -->|"no"| D{"¿Tipo?"}
    D -->|"remote"| E["type: remote + url"]
    D -->|"local"| F["type: local + command"]
    F --> G{"¿github?"}
    G -->|"sí"| H["Añadir env.GITHUB_TOKEN"]
    G -->|"no"| I["Escribir entrada"]
    H --> I
    E --> I
    I --> J["npm run check"]
    J --> K{"¿status READY?"}
    K -->|"sí"| L["Reiniciar OpenCode o /mcps"]
    K -->|"no"| M["Leer problems y corregir"]
    M --> J
```
