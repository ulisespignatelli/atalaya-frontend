# Atalaya Web

Interfaz web de [Atalaya](https://github.com/ulisespignatelli/atalaya), la plataforma de seguridad OT con un modelo de planta único. Este repositorio es **solo el frontend**: se levanta por separado y consume la API de solo lectura del backend.

![Panel de riesgo](docs/img/panel.png)

## Qué muestra (versión 0.1)

- **Panel de riesgo:** hallazgos por severidad, carga en riesgo en el peor caso y qué sigue funcionando si se aísla la red.
- **Mapa de planta:** zonas por nivel Purdue, equipos marcados por severidad, detalle de cada equipo y conductos declarados.
- **Hallazgos:** filtros por severidad y por motor, con detalle y referencias a IEC 62443.
- **Consecuencias físicas:** MW sin servicio, sobrecargas y tensiones fuera de rango por punto de entrada.
- **Aislamiento y recuperación:** escenarios, estado de cada función, orden de recuperación frente al RTO y generación del runbook en Markdown.

Es de solo lectura: no sube archivos ni modifica nada. Las secciones "En camino" del menú corresponden a etapas todavía no hechas de la hoja de ruta de Atalaya.

## Levantar todo en local

Necesitás dos terminales. Primero el backend (repositorio `atalaya`, con el extra de la API):

```powershell
cd atalaya
py -3.13 -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -e ".[consequence,api]"
python -m atalaya demo
python -m atalaya serve -m atalaya-demo\incident-model.json
```

La API queda en `http://127.0.0.1:8000`. Después, este frontend (Node 20 o superior):

```powershell
cd atalaya-web
npm install
npm run dev
```

Abrí `http://127.0.0.1:5173`. En desarrollo, Vite reenvía `/api` al backend, así que no hace falta configurar nada.

## Scripts

| Comando | Qué hace |
|---|---|
| `npm run dev` | servidor de desarrollo en 127.0.0.1:5173 |
| `npm run typecheck` | verificación de tipos (TypeScript estricto) |
| `npm test` | tests (validación de respuestas, formato, URL de la API) |
| `npm run build` | build de producción en `dist/`, con CSP estricta |

## Variables de entorno

Copiá `.env.example` a `.env` solo si lo necesitás.

- `VITE_DEV_API`: a dónde reenvía el proxy de desarrollo (por defecto `http://127.0.0.1:8000`).
- `VITE_API_URL`: URL fija de la API para un build servido aparte (`http(s)://host[:puerto]`, sin ruta). Queda permitida en `connect-src`. El backend tiene que aceptar el origen del frontend con `--cors-origin`.

## Seguridad

- **Respuestas validadas:** cada respuesta de la API se verifica (tipos, severidades, números finitos) antes de llegar a la interfaz; si no coincide, se muestra un error y no se renderiza nada.
- **Sin HTML inyectado:** todo texto del modelo (nombres de equipos, detalles, el runbook) se muestra como texto. No se usa `dangerouslySetInnerHTML`, `eval` ni `innerHTML`.
- **CSP estricta en el build:** `default-src 'none'`, sin scripts ni estilos en línea y conexiones solo al mismo origen y a la API configurada. Los gráficos son SVG con atributos, no estilos en línea.
- **Pedidos acotados:** solo GET, sin cookies ni credenciales, sin redirecciones, con tiempo límite y tope de tamaño de respuesta.
- **Dependencias mínimas:** React y herramientas de build; `npm audit` en CI y Dependabot semanal.
- Vite escucha solo en 127.0.0.1. La API no tiene autenticación todavía: no la expongas fuera de tu equipo sin un proxy con control de acceso.

## Licencia

MIT. Los datos del demo son ficticios.
