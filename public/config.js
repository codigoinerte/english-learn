// Configuración de runtime. En el contenedor `web` este archivo se SOBRESCRIBE al arrancar
// (docker/web/40-runtime-config.sh). En desarrollo (`npm run dev`) queda vacío y se usan las
// variables VITE_* del .env.
window.__ENV__ = {}
