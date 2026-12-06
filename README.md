<div align="center">
<img width="1200" height="475" alt="GHBanner" src="https://ai.google.dev/static/site-assets/images/share-ais-513315318.png" />
</div>

# Run and deploy your AI Studio app

This contains everything you need to run your app locally.

View your app in AI Studio: https://ai.studio/apps/dd783fe1-e635-4b0e-8ce2-c2398a275444

## Run Locally

**Prerequisites:**  Node.js


1. Install dependencies:
   `npm install`
2. Create a local `.env` from [.env.example](.env.example), set `DATABASE_URL` to the Supabase Session Pooler connection string from **Project Settings → Connect**, and set `DATABASE_SSL_CA_PATH` to the downloaded root certificate from **Database Settings → SSL Configuration**. Run the SQL in [supabase/schema.sql](supabase/schema.sql) in the Supabase SQL Editor. Keep `.env` private.
3. Set the `GEMINI_API_KEY` in [.env.local](.env.local) to your Gemini API key
4. Run the app:
   `npm run dev`
