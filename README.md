# Equipo IA

Web de agentes de IA («empleados») con un chat por agente. Todos usan el mismo modelo, que eliges tú en `.env`. No depende de Claude: funciona con OpenAI, Gemini, Groq, OpenRouter, Mistral, DeepSeek u Ollama (local y gratis), o con cualquier API compatible con OpenAI (`BASE_URL`).

## Arrancar en tu ordenador
1. Instala Node.js 20.12 o superior.
2. Copia `.env.example` a `.env`, elige `PROVIDER` y pon su clave de API.
3. Ejecuta `npm start` y abre http://localhost:3000

## Búsqueda en línea
Funciona con cualquier proveedor. Crea una clave en tavily.com y ponla en `TAVILY_API_KEY`. Aparecerá la casilla «Buscar en la web».

## Publicarla para que la use cualquiera
Necesita un servidor que esté siempre encendido (Render, Railway o Fly.io). Vercel no sirve tal cual. Sube la carpeta, pon las variables del `.env` en el panel del servicio (nunca subas el archivo `.env`) y arranca con `npm start`.
- La clave de la IA vive solo en el servidor; los visitantes no la ven.
- Pagas tú el uso. Protégelo con `RATE_PER_MIN` (mensajes por minuto y por IP) y `MAX_TOKENS` (longitud máxima de cada respuesta).
- Los agentes y chats se guardan en el navegador de cada visitante.
- Los nombres de modelo por defecto pueden quedarse antiguos: cámbialos con `MODEL`.

## Fase 2: correo
Cada usuario tendría que iniciar sesión con su cuenta de correo (OAuth) y dar permiso. Para Gmail, Google exige verificar la app antes de abrirla al público. No está incluido todavía.
