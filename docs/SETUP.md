# Local setup

## Requirements
- Node.js 22 or newer
- npm
- The 5H Lawn Care Clerk application and Supabase project

## Install
1. Clone the repository.
2. Run `npm install`.
3. Copy `.env.example` to `.env`.
4. Add the Clerk Publishable Key, Supabase Project URL, and Supabase Publishable Key.
5. Run `npm run dev`.

## Authentication and database
The app uses Clerk for the single-owner sign-in. The Supabase client is created with the signed-in Clerk session token so Supabase can evaluate the existing owner-only Row Level Security policies.

Only public/publishable keys belong in the browser environment. Never add Clerk Secret Keys, Supabase service-role keys, or database passwords to source control or Vite environment variables.

The six existing Supabase tables are not recreated by this application foundation. Database access and data workflows will be introduced in later milestones and tested with the authenticated owner session.

## GitHub Pages
Vite is configured with the repository base path `/5H-Lawn-care/`. The GitHub Actions workflow builds the app and deploys the `dist` directory when changes reach `main`.

In GitHub, open **Settings → Pages** and set **Build and deployment → Source** to **GitHub Actions**.

Clerk must allow the deployed GitHub Pages URL in its application domain/origin settings before production sign-in can be tested.
