# BowlShift: Employee management and shift scheduling

BowlShift is a fully Hebrew (RTL) web system for managing employees and building a weekly shift schedule. The manager sends employees an availability form via Google Forms, and the system builds an automatic shift schedule from the responses, plus an Excel file and a printable availability file, and emails them.

The system was built for a single user, the business manager, so accessibility comes first: large fonts, high contrast, prominent buttons, and no drag-and-drop.


## How it works

1. **Start of the week:** The manager clicks **"Create / update submission form"**. The server fetches active employees from Supabase and calculates the dates of the coming week. It then calls Google Apps Script, which updates a fixed Google Form: an employee list opens, plus an availability grid of morning, evening, or double for each day. The script also clears old responses. Finally, a form link is returned, which can be shared on WhatsApp or copied.
2. **Employees fill out the form,** one response per employee.
3. **End of the week:** The manager clicks **"Build shift schedule"**, and the click sends a trigger to a Make webhook.
4. **The build:** Make reads the responses from the Apps Script and sends them to `/api/build-xlsx`. In return it receives the schedule file (Excel), a printable availability file (PDF, one landscape A4 page), and an HTML email body, and emails the files.

There is no shifts table in the database. The schedule is rebuilt from the responses on every run, with no persisted state.

## Main features

- **Employee management:** Add, edit, temporarily deactivate, and delete with a double confirmation. Each employee has up to three roles in priority order: front desk, cafeteria, kitchen, laser, waiter, piccolo. The same role cannot appear twice, and this is also enforced in the database.
- **Deterministic assignment** (`src/lib/assign-schedule.ts`):
  - An employee is assigned only to a shift they marked as available and to a role that appears in their priorities.
  - Important roles are filled first. Waiter is filled last, and it is allowed to leave it empty.
  - Among equal candidates, the one for whom the role ranks higher in their priorities is chosen, and then the one who is less loaded.
  - A double shift on the same day only for an employee who marked "double", and only when there is no other option.
- **Flexible name matching:** Names and priorities come from Supabase, and the name from the form is matched to an employee on the list even when it contains a small typo. Matching strips niqqud, normalizes final letters, and uses edit distance, so no employee silently drops out of the schedule.
- **Availability screen** (`/availability`): A view of every employee's availability for the week, with download as Excel or PDF.
- **Schedule download** as an Excel file directly from the app.
- **Security:**
  - All routes are protected. `src/proxy.ts` refreshes the session and redirects an unauthenticated user to `/login`.
  - Every Server Action checks authorization on its own.
  - The employees table is protected by RLS.
  - `/api/build-xlsx` is protected by a shared secret in the `x-build-secret` header.

## Tech stack

- Next.js 16 (App Router), React 19, TypeScript
- Tailwind CSS 4, shadcn/ui and Radix UI, Sonner for toasts
- Supabase: email-and-password auth and a Postgres database with RLS
- ExcelJS for Excel files, PDFKit with the Noto Sans Hebrew font for PDF files
- Google Apps Script and Google Forms for the submission form
- Make for automation and sending the email

## Setup and running

### 1. Supabase
1. Create a new project at [supabase.com](https://supabase.com).
2. In the **SQL Editor**, run `supabase/schema.sql`. The file creates the `employees` table, the role list, and the RLS rules.
3. Create an admin user: **Authentication → Users → Add user**, and check **Auto Confirm User**. There is no open signup in the app.

### 2. Forms engine (Apps Script)
Follow the instructions in [`apps-script/README.md`](apps-script/README.md): paste `Code.gs`, run `setup()`, and deploy as a Web App.

### 3. Environment variables
Copy `.env.example` to `.env.local` and fill in the variables:

| Variable | Purpose |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase public (anon) key |
| `SUPABASE_SERVICE_ROLE_KEY` | Secret server key, for fetching employees in `/api/build-xlsx` |
| `WEBHOOK_URL` | The Make webhook that triggers schedule building |
| `BUILD_XLSX_SECRET` | Shared secret that protects `/api/build-xlsx` |
| `FORMS_SCRIPT_URL` | Apps Script Web App URL |
| `FORMS_SHARED_SECRET` | The shared secret configured in the Apps Script |

Variables without `NEXT_PUBLIC_` stay on the server and are not exposed to the browser.

### 4. Running

```bash
git clone https://github.com/LiavSu/bowl-shift.git
cd bowl-shift
npm install
npm run dev      # http://localhost:3000
npm run build && npm start   # production
npm run lint
```

### 5. Make
The Make scenario reads the responses via `{FORMS_SCRIPT_URL}?action=responses&secret=...`, sends them to `/api/build-xlsx` with the `x-build-secret` header, and maps the returned files to email attachments:
- `xlsx_base64`: the schedule.
- `availability_xlsx_base64`: the printable PDF.
- `availability_excel_base64`: an Excel copy, optional.

## Project structure

```
src/
  app/
    page.tsx, weekly-actions.tsx    home page: form creation and schedule building
    employees/                      employee management
    availability/                   availability view and download
    login/                          sign in
    api/build-xlsx/                 schedule build, availability file, and email body
    api/schedule-xlsx/, api/availability-xlsx/, api/availability-pdf/   downloads
  lib/
    assign-schedule.ts              assignment algorithm
    availability.ts                 reading form responses
    build-schedule-xlsx.ts          schedule file and HTML view for the email
    build-availability-xlsx.ts / build-availability-pdf.ts
    supabase/                       Supabase clients for server and browser
  proxy.ts                          route protection and session refresh
apps-script/Code.gs                 Google Form engine
supabase/schema.sql                 database schema and RLS
public/fonts/                       Noto Sans Hebrew (OFL license)
```

## Screenshots

There are currently no screenshots in the repo. You can add here the shift-app screenshots that appear on the portfolio, with employee names blurred.

## Status

In use at Bowling 7 for building the weekly schedule. All data, meaning employees and responses, lives in Supabase and Google Forms, not in the repo. All keys are loaded from environment variables.
