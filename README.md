# English Learn

Web para **aprender inglés** con un traductor enriquecido (nivel Cambridge Dictionary):
significados reales, varios sentidos, ejemplos EN/ES y desglose de idioms/phrasal verbs.
Alrededor: historial cross-device, chat con IA, palabras de la semana/mes y actividades de práctica.

- **Frontend:** React + Vite + TypeScript + Tailwind + React Router.
- **Backend:** Supabase (Auth + Postgres + RLS). Sin servidor propio.
- **IA:** la app usa **tu propia API key** (OpenAI / Claude / Gemini) para lo enriquecido.
  Sin key, funciona un traductor básico gratis (MyMemory) y el resto de funciones IA quedan bloqueadas.

## Puesta en marcha

### 1. Crear el proyecto Supabase
1. Entra a https://supabase.com y crea un proyecto (free tier).
2. En **SQL Editor → New query**, pega el contenido de [`supabase/schema.sql`](supabase/schema.sql) y ejecútalo.
3. En **Authentication → Providers**, deja habilitado **Email**. (Opcional: para pruebas rápidas,
   desactiva "Confirm email" en Authentication → Sign In / Providers → Email.)
4. En **Project Settings → API**, copia la **Project URL** y la **anon public key**.

### 2. Configurar el frontend
```bash
cp .env.example .env
# edita .env y pega VITE_SUPABASE_URL y VITE_SUPABASE_ANON_KEY
npm install
npm run dev
```
Abre http://localhost:5173

### 3. Conectar la IA (opcional, para traducción enriquecida)
En la app: **Ajustes → elegir proveedor (OpenAI/Claude/Gemini) → pegar API key → elegir modelo → probar conexión**.

## Roadmap
Ver el plan por etapas en el archivo de plan. MVP: E1 scaffold · E2 backend · E3 auth ·
E4 ajustes · E5 traductor · E6 historial · E7 chat. Post-MVP: E8 palabras · E9 actividades ·
E10 imágenes · E11 pulido.
