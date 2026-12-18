# Dentist Kale | Clinic Management

A browser-based rebuild of the original JavaFX appointment manager, designed for deployment on Vercel.

## Included

- Email/password sign-in through Supabase Auth
- Appointment dashboard with search and status filters
- Booking form with patient, doctor, room, date and time details
- Doctor and room management
- Appointment status updates: Pending, Confirmed, Completed, Cancelled
- WhatsApp message hand-off using `wa.me` (staff reviews/sends the message in WhatsApp)
- PostgreSQL persistence through Supabase
- Database-level overlap protection for both doctor schedules and rooms

## Stack

Next.js 15, React 19, TypeScript, CSS, Supabase PostgreSQL and Supabase Auth.

## 1. Create the database

1. Create a Supabase project at https://supabase.com.
2. Open **SQL Editor** in the Supabase dashboard.
3. Run the complete contents of `supabase/schema.sql`.
4. In **Authentication → Providers**, enable Email.
5. In **Authentication → Settings**, disable public sign-ups for a private clinic deployment.
6. Create the clinic administrator under **Authentication → Users**.

The SQL creates starter records for Dr. Chintamani Kale, Room 1 and Room 2. Edit these in the app or SQL to match the clinic.

## 2. Configure locally

```bash
npm install
cp .env.example .env.local
```

Set these values in `.env.local` using **Supabase → Project Settings → API**:

```env
NEXT_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=YOUR_SUPABASE_ANON_OR_PUBLISHABLE_KEY
```

Then run:

```bash
npm run dev
```

Open http://localhost:3000.

## 3. Deploy to Vercel

1. Push this folder to a GitHub repository.
2. In Vercel, choose **Add New → Project** and import that repository.
3. Add `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` under **Project → Settings → Environment Variables**.
4. Deploy. Vercel should detect Next.js automatically.
5. Open the deployed URL and sign in with the administrator user created in Supabase.

You can also deploy from the project directory using the Vercel CLI (`npx vercel`).

## Important production notes

- Never put the Supabase `service_role` key in a `NEXT_PUBLIC_` variable or browser code.
- Only create accounts for authorised clinic staff. Keep public sign-ups disabled.
- The current WhatsApp action opens a prefilled WhatsApp message; it does not silently send messages. Automatic sending requires the WhatsApp Business Platform and server-side credentials.
- The app currently gives every authenticated clinic user the same access. Before adding multiple roles, implement role-based policies and a staff-membership table in Supabase.
- Patient names and phone numbers are personal data. Use strong staff passwords, restrict access, and establish appropriate clinic privacy, consent, retention and backup procedures before using real patient records.
- Appointment overlap is checked by PostgreSQL constraints, so simultaneous booking attempts cannot reserve the same doctor or room slot.

## Project structure

```text
app/
  globals.css
  layout.tsx
  page.tsx
components/
  dashboard.tsx
lib/
  supabase.ts
  types.ts
supabase/
  schema.sql
.env.example
```
