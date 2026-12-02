# 3D Golf – Admin panel (frontend)

The web app admins and instructors use to manage the 3D Golf learning platform. It covers Phases 1 and 2:

- **Phase 1:** login and the email-link pages, users, roles and permissions, the audit log, and the user's own account settings (now with a profile photo).
- **Phase 2:** courses (modules, lessons, translations, prices, preview, publishing and versions), the media library, languages, content pages and FAQs.

It talks to the backend API in `../../3DG_ADMIN_BE` (see that repository's README and its Postman collection for the API contract).

## Stack

React 19 · Vite 8 (with the React Compiler) · JavaScript with JSDoc types · React Router 7 · TanStack Query 5 · axios · React Hook Form + zod · Tailwind CSS 4 + shadcn/ui · lucide-react · Vitest + React Testing Library · ESLint 9 + Prettier.

## Setup

Requirements: Node.js 20+ and the backend running on `http://localhost:3000`.

```bash
# 1. Start the backend (in ../../3DG_ADMIN_BE)
npm run db:migrate
npm run db:seed        # creates the admin set by SEED_ADMIN_EMAIL / SEED_ADMIN_PASSWORD
npm run dev

# 2. Start this app
npm install
cp .env.example .env.local
npm run dev            # http://localhost:5173
```

The app must run on port **5173**: the backend's CORS settings and the links in its emails point there. Vite is set to `strictPort`, so it fails rather than silently moving to another port.

With the backend's `MAIL_TRANSPORT=console`, emails are printed in the backend terminal. Copy the invitation, password-reset and email-change links from there.

## Environment variables

| Variable                    | Default                 | Description                                                                |
| --------------------------- | ----------------------- | -------------------------------------------------------------------------- |
| `VITE_API_BASE_URL`         | `http://localhost:3000` | Base URL of the API, without a trailing slash                              |
| `VITE_SUPPORTED_CURRENCIES` | `GBP,USD,EUR`           | Currencies on the Pricing tab. Must match the API's `SUPPORTED_CURRENCIES` |

## Scripts

| Command           | What it does                                        |
| ----------------- | --------------------------------------------------- |
| `npm run dev`     | Dev server on port 5173                             |
| `npm run build`   | Production build into `dist/`                       |
| `npm run preview` | Serve the production build                          |
| `npm run lint`    | ESLint; fails on any warning                        |
| `npm test`        | Run the tests once (`npm run test:watch` to watch)  |
| `npm run format`  | Format with Prettier (`format:check` to check only) |

## Folder structure

```
src/
  api/                  The only code that talks to the API
    client.js             axios instance, token refresh, session-end handling
    tokenStorage.js       where tokens live (swap this to move to cookies)
    errors.js             ApiError, error codes, session-ending rules
    endpoints/*.js        one function per API request
    queryKeys.js          TanStack Query keys
    types.js              JSDoc typedefs for the API's data
  auth/                 Session and permissions
    AuthProvider.jsx      restore on start, login, logout
    authContext.js        useAuth(), useMe(), useTimeZone()
    usePermission.js      usePermission(key), useIsAdmin()
    Can.jsx               <Can permission="…">
    guards.jsx            RequireAuth, RequirePermission, RedirectIfAuthenticated
  components/           Shared components (AppShell, forms, dialogs, tables…)
    ui/                   shadcn/ui components (generated; edit sparingly)
  features/             One folder per area: pages, dialogs and query hooks
    auth/ dashboard/ users/ roles/ audit/ account/ errors/
    courses/ media/ languages/ pages/ faqs/
  hooks/                URL query state, debouncing, unsaved-changes warning
  lib/                  Pure helpers: dates, permissions, form errors, schemas, user agent,
                        content (money, slugs, file kinds)
  theme/                Brand colours, fonts, light/dark mode (see "Theme" below)
  assets/               Logo
  routes.jsx            All routes and their permission guards
  main.jsx              Providers and entry point
```

Tests sit next to the code they test (`*.test.js`, `*.test.jsx`).

## How authentication works

- **Tokens.** The access token (valid 15 minutes) is kept in memory only. The refresh token (valid 30 days, single use) is kept in `localStorage`, so a page reload can restore the session. Only `src/api/tokenStorage.js` touches storage.
- **Silent refresh.** When a request fails with `401 TOKEN_EXPIRED`, the client refreshes once, stores both new tokens and replays the request. Requests that fail while a refresh is running wait for that same refresh. Refreshes are also serialised across browser tabs with the Web Locks API. This matters because a refresh token can be used only once: reusing one ends the whole session.
- **Session end.** `401 SESSION_EXPIRED`, `UNAUTHENTICATED` and `INVALID_TOKEN`, a failed refresh, and `403 ACCOUNT_INACTIVE` all clear the tokens and send the user to `/login` with a message. After logging in again, the user returns to the page they were on.
- **App start.** If a refresh token is stored, the app refreshes it and loads `GET /me` before showing protected pages. If the server can't be reached, it shows a retry screen and keeps the tokens.
- **Logout** calls the API, then clears the tokens even if that call fails. Logging out in one tab logs out the other tabs too.

## Permissions

The sidebar, the route guards and the action buttons all read `permissions` from `GET /me`:

| Area                                                            | Permission                                             |
| --------------------------------------------------------------- | ------------------------------------------------------ |
| Dashboard, My account                                           | everyone                                               |
| Users, Roles & permissions (view)                               | `users.read`                                           |
| Invite, edit, activate/deactivate users                         | `users.manage` (only admins can change admin accounts) |
| Create, rename, duplicate, delete roles; change their access    | `roles.manage`                                         |
| Audit log, user History tab                                     | `audit.read`                                           |
| Courses, Media library, Languages (view)                        | `courses.read`                                         |
| Create and edit courses, upload files                           | `courses.manage`                                       |
| Publish, unpublish, archive, restore                            | `courses.publish`                                      |
| Add and change languages                                        | `languages.manage`                                     |
| Pages and FAQs                                                  | `pages.manage`                                         |
| Enrolments, Courses/Students tabs                               | `enrolments.read`                                      |
| Enrol, change expiry, revoke, restore                           | `enrolments.manage`                                    |
| Assessments, Question banks, Grading                            | `assessments.read`                                     |
| Edit banks/questions, assessments                               | `assessments.manage`                                   |
| Mark written answers, release results                           | `assessments.grade`                                    |
| Grant or revoke retake overrides                                | `retakes.override`                                     |
| Payments page, payment lists                                    | `payments.read`                                        |
| Record and void payments                                        | `payments.manage`                                      |
| Certificates register, course Certificate tab, templates (view) | `certificates.read`                                    |
| Create/edit templates, course certificate settings              | `certificates.templates`                               |
| Issue by hand, reissue                                          | `certificates.issue`                                   |
| Revoke certificates                                             | `certificates.revoke`                                  |
| Emails page, email templates and reminder settings (view)       | `notifications.read`                                   |
| Edit templates and settings, send again, cancel, Run now        | `notifications.manage`                                 |
| Course Announcements tab (post, delete)                         | `announcements.manage`                                 |

The API enforces the same rules; the UI only hides what the user can't do.

### Roles & permissions page (`/roles`)

- **Roles list** (left on large screens, a _Role_ dropdown on small ones): admin, instructor, custom roles A–Z, student, each with how many people have it. The selected role is in the URL (`?role=`), so links can point at it. _See who_ opens Users filtered by the role.
- **Access by area.** Each area (Courses & content, Enrolments, Assessments, Payments, …) has one choice: **No access / View only / Can edit / Full access** (some areas use their own words, e.g. _Can grade_, _Can issue_). Extras such as _Post course announcements_ and _Give extra attempts_ are switches. The bar under each area shows the level at a glance, and the line under the choices says what it means (e.g. "Hidden from the menu"). The areas come from the API (`GET /roles/areas`); the helpers are in `src/lib/access.js`.
- **Custom** means the role has some permissions of an area that don't match a level (e.g. set before this page existed); pick a level to tidy it up. _Show individual permissions_ lists every key with a checkbox for fine-tuning; keys other ones need are locked while those are on.
- **Saving.** Changes are collected; a bar at the bottom lists them ("Payments: No access → Can edit") with **Save changes** and **Discard**. Leaving the page with unsaved changes asks first. Changes apply straight away to everyone with the role.
- **Custom roles.** **New role**: a name, what it's for, and _Start from_ (blank or a copy of another role). **Duplicate** does the same with "(copy)". **Rename** changes the name and description (built-in roles too). **Delete** (custom roles only) asks where to move the people who have it. Custom roles appear in the role pickers of Invite and Edit user and in the Users filter.
- **Compare** tab (`?view=compare`): every staff role side by side, one row per area.
- **Fixed roles.** Admin always has full access and student uses the student app, so their access is shown but can't be changed.
- **Who can change what.** Without `roles.manage` the page is view-only. Staff who have it but aren't admins can't change their own role, can only give access they have themselves (higher levels are disabled), and can only invite or assign people to roles within their own access.

## Dashboard (`/`)

- Greeting and date, and a **period** choice (7 / 30 / 90 days); every figure compares with the period before (e.g. "+20%", "No change", "New this period").
- **Quick actions**, shown when allowed: _Add a course_, _Enrol a student_, _Record a payment_, _Invite someone_.
- **Needs your attention**: answers to mark, emails that failed, certificate renewal requests, access ending within 14 days, courses still in draft, each linking to the filtered list. "All caught up" when there's nothing.
- **Key figures**: active students, new enrolments, courses finished, pass rate, payments received, certificates issued.
- **Charts**: enrolments per day (switch to _Finished_) and payments per day, with values on hover and a table for screen readers; **Most active courses** with completion bars; **Recent activity** from the audit log; and **Go to** shortcuts.
- One request (`GET /dashboard`); sections the user can't see aren't sent, so a role only sees its own areas. Helpers are in `src/lib/dashboard.js`, the chart in `src/features/dashboard/ColumnChart.jsx`.

## Courses and content (Phase 2)

How the screens map to the API's content model (see the backend README, "Courses and content"):

- **Editing language.** The course editor, page editor and FAQs have an _Editing language_ picker, kept in `?lang=`. Everything you type is saved in that language. Titles not yet translated show the fallback language's text, greyed, with its code.
- **Course editor tabs** (`/courses/:id?tab=`):
  - **Content:** modules and lessons. Up/down buttons reorder them (keyboard friendly, no drag and drop). Clicking a lesson opens the lesson editor: settings shared by all languages (type, length, module), then the content, resources and captions for the editing language. A warning icon marks lessons missing their video, PDF or text.
  - **Details:** course text for the editing language, settings (URL name, fallback language, access days) and the cover image.
  - **Pricing:** one price per currency, typed as e.g. `499.00` and sent in minor units (`49900`).
  - **Publishing:** status per language, **Preview** (exactly what would be published, with blocking errors and fallback warnings), **Publish…** (several languages at once, all or nothing; `PUBLISH_BLOCKED` errors are listed per language in the dialog), **As a student** and **Unpublish**.
  - **Versions:** every published version, newest first, viewable as published.
- **Drafts are safe to edit.** Students only see published versions, so "Unpublished changes" badges show where the draft has moved on.
- **Files** are uploaded once to the media library and picked from there (the picker can also upload). Uploads show progress and can be cancelled; there is no client time limit, since videos can be 2 GB. File links in responses are signed and expire after a few hours, so screens re-fetch rather than cache them for long. A file used by a course can't be deleted; its detail panel lists where it is used.
- **Media library by language** (`/media?place=es` or `?place=es/<folderId>`): each language has its own library, plus **Shared** for files every language uses (logos, covers, diagrams). The tree on the left (a **Folder** dropdown on smaller screens) shows each language and Shared, with folders inside (up to 5 levels). **New folder**, **Rename folder** and **Delete folder** (empty folders only) work on the open place. **Upload file** saves into the open place, and the upload form can choose another. Search covers the whole language and adds a Folder column. Files are moved with the **Move** button on a row, **Move selected** after ticking several, or from the file's detail panel. Moving a file into another language is refused while lessons in a different language use it, and the dialog links to those courses. Moving it to Shared is always allowed. Place helpers live in `src/lib/mediaPlaces.js`.
- **Lessons only use files in their language.** In the lesson editor, the video, PDF and resource pickers show the lesson language's files plus Shared (the picker's **Folder** list narrows it to one folder), and uploads from the picker go into that language. Caption pickers follow the subtitle language. The API rejects other files with `WRONG_LANGUAGE`.
- **Text fields** for descriptions, lesson text and pages accept Markdown. The admin shows it as plain text; the student portal renders it.

## Enrolments (Phase 3)

- **Enrolments page** (`/enrolments`): every student's course access with status (Active, Expired, Revoked, plus Completed), progress and the access end date. Search by student or course, filter by course and status, sort; filters live in the URL. **Export CSV** downloads the rows matching the current filters.
- **Enrol a student**: search students by name or email, pick a published course and choose how long access lasts: the course default (its access days), until a date, or no expiry. A date means "until the end of that day" in your time zone. Enrolling someone whose access was revoked or had expired restores the same enrolment with their progress.
- **Enrolment detail** (`/enrolments/:id`): access dates, who granted it, the admin note, and progress lesson by lesson (completed, started with the video position, not started) with where the student will continue. **Change expiry** adds days, sets a date or removes the limit; **Revoke** (with an optional reason) blocks the student immediately; **Restore access** undoes it.
- **Elsewhere**: student accounts get a **Courses** tab (enrol them in another course from there); the course editor gets a **Students** tab with an export of that course's enrolments; the Users page has an export button (**Export students** when filtered to students).
- CSV downloads need the API to expose `Content-Disposition` for the file name; the backend does this through its CORS settings.

## Student pages (temporary)

Until the student app exists, this app handles the links in students' account emails, under `/student`. They call the student API (`/api/app/auth/*`):

| Page                                         | Opened from                                                     |
| -------------------------------------------- | --------------------------------------------------------------- |
| `/student/accept-invite?token=`              | Invitation (admin-created student)                              |
| `/student/verify-email?token=`               | Sign-up verification (can resend)                               |
| `/student/reset-password?token=`             | Password reset                                                  |
| `/student/forgot-password`                   | Asking for a reset link                                         |
| `/student/confirm-email-change?token=`       | Email change                                                    |
| `/student`                                   | Start page and "password set"                                   |
| `/student/login`, `/student/courses`         | Student login, then My courses                                  |
| `/student/verify`, `/student/verify/:number` | Public certificate check (QR code and link on each certificate) |

**My courses** lists every course the student is enrolled in (active and expired) with what is left: days of access (`/api/app/courses` `expiresAt`), lessons (`progress`) and required assessments not yet passed, with attempts left on each (`/api/app/courses/:id/assessments` `eligibility`). The student session is kept in this browser tab only (sessionStorage) and never mixes with the admin login.

**Course player.** Students can also study and take assessments here (`src/features/student/`, loaded as one separate chunk):

- `/student/courses/:courseId`: the course outline. Progress, a **Start / Continue / Review** button to the resume lesson, modules with each lesson's status, and assessments placed after their module (or at the end).
- `/student/courses/:courseId/lessons/:lessonId`: one lesson, with previous / next links.
  - **Video:** resumes from the saved position and saves it every 15 s of watching, on pause, at the end and when leaving. The API completes it at 90% watched.
  - **PDF:** shown inline on tablet and desktop, plus **Open the PDF**.
  - **Text:** Markdown.
  - Non-video lessons have **Mark as complete**.
- `/student/courses/:courseId/assessments/:assessmentId`: the rules (questions, pass mark, time limit, attempts), instructions, the student's status (ready, wait until, retake fee needed with the amount, passed) and past attempts. **Start / Retake / Continue attempt**, with a confirmation first when timed.
- `/student/attempts/:attemptId?course=`: answering an attempt.
  - Each answer is saved as it's given (written answers after a 1 s pause and on leaving the box), with a "Saved" note. Leaving and coming back keeps them.
  - Timed attempts show a countdown; at 0 the answers are submitted automatically.
  - **Submit** warns about unanswered questions.
  - Afterwards it shows the result as far as the assessment allows (score, feedback, correct answers), or "waiting for marking".

Inline PDFs need the API to let this app frame media files. It does for every `CORS_ORIGINS`, `ADMIN_APP_URL` and `USER_APP_URL` origin.

Set the API's `USER_APP_URL` to `<this app's URL>/student` (for example `http://localhost:5173/student`). When the student app is ready, give it the same four token pages and point `USER_APP_URL` at it instead.

## Assessments and retakes (Phase 4)

- **Question banks** (`/question-banks`): reusable sets of questions, optionally grouped under a course. Four question types: single answer, multiple answers, true/false and written answer. Questions take Markdown, points and an optional explanation, and can be reordered. A question used by an assessment can't be deleted (editing it only affects attempts started afterwards; past attempts keep the copy the student answered).
- **Assessments** (`/assessments`, and the course editor's **Assessments** tab): each belongs to a course and sits after a module or at the end. The editor (`/assessments/:id?tab=`) has:
  - **Settings:** pass mark, when it opens (any time, or after the lessons), required for completion, what students see after grading (score only, score and feedback, score and correct answers, or hidden until released), time limit, attempts allowed, questions drawn per attempt, shuffling, and retake rules (wait, retake period, fee).
  - **Questions:** add questions from any bank, reorder, remove.
  - **Attempts:** every attempt with its result, filterable.
  - **Retakes:** the rules in force, plus **overrides**: one extra attempt for one student, ignoring the attempt limit and retake period, optionally skipping the wait and the fee. The dialog shows the student's current eligibility. An override is used up when the attempt starts.
  - Actions: **Publish** (needs at least one question), **Unpublish**, **Archive** (read-only, results kept), **Restore as draft**, **Delete** (only while nobody has attempted it), **Release results** (for hidden results).
- **Grading** (`/attempts`): opens on the "Needs grading" queue, oldest first. The attempt page shows every answer against the correct ones. Written answers get points (with 0 / full-points shortcuts) and an optional comment; the score is final once saved. **Re-mark** changes any marks later. Choice questions are marked automatically; multiple-answer questions score all or nothing.
- **Enrolment detail** lists the student's attempts in that course.
- A retake fee blocks retakes until staff record the payment (see Payments) or an override waives it.

## Payments (Phase 5, manual)

There is no online payment yet. Staff record money they received another way (bank transfer, cash, card machine, cheque) or mark a place as free:

- **While enrolling**: the **Enrol a student** dialog has a **Payment** section: _Not paid yet_ (default) or _Record a payment now_. The amount is pre-filled from the course price and can be changed (discounts, part payments). Access is given either way.
- **Later, on the enrolment** (`/enrolments/:id`): the **Payments** section shows the payment state (Paid £…, Free, Not paid), every payment and **Record payment**. Several payments per enrolment are allowed (instalments).
- **Retake fees**: an assessment with a fee gets a **Retake fees** card on its **Retakes** tab. **Record retake fee** (pick the student) unlocks **one** retake; the attempt limit and waiting period still apply. The list shows whether each payment has been used and for which attempt; the attempt page says "retake fee paid".
- **Payments page** (`/payments`): every payment, filterable by course, purpose (course or retake fee), method, status, dates (days in your time zone, "to" inclusive) and search (student, course, reference). It shows the total received per currency for the current filters, and **Export CSV**.
- **Mistakes are voided, not deleted**: **Void** asks for a reason; the payment stays in the list as _Voided_ and no longer counts. A retake fee whose retake has started can't be voided.
- **Fields**: how they paid, the day it was received (today = now; earlier days are stored as midday in your time zone; future days are refused), amount and currency (_Complimentary_ = free, amount 0), an optional reference and note.
- The **Enrolments** page has a **Payment** column and filter (Paid, Free, Not paid), and its CSV export includes the payment columns.

## Certificates (Phase 6)

How the screens map to the backend's certificate rules (see the backend README, "Certificates"):

- **Templates** (`/certificates/templates`): reusable branding: heading, statement, signatory name and title, footer text, accent colour, and a logo and signature image picked from the media library (PNG or JPEG). **Preview PDF** opens a sample in a new tab. A template used by a course can't be deleted. Editing a template doesn't change certificates already issued.
- **Course editor, Certificate tab** (`/courses/:id?tab=certificate`): switch certificates on, choose the template, an optional credential name (empty = the course title) and how long certificates stay valid (never, 1/2/3/5 years or any number of months). Switching on also issues certificates to students who have already finished; the toast says how many. The counts link to the register filtered to the course.
- **Automatic issue**: a student gets a certificate when they have finished every lesson and passed every required published assessment (a hidden result counts once released). Staff don't need to do anything.
- **Register** (`/certificates`): every certificate with its status (_Valid_, _Expired_, _Revoked_, _Replaced_) and an _Override_ mark. Search by certificate ID, student or course; filter by course, status, how it was issued, overrides and issue dates (days in your time zone, "to" inclusive). **Export CSV**.
- **Certificate page** (`/certificates/:id`): what is printed, who issued it and why, the verification link, **Download PDF** (revoked and replaced certificates carry a watermark), and for current certificates:
  - **Reissue** (reason required): a new certificate ID with the student's current name and the course's current template; the award date stays. Keep the expiry, set a new date (renewal) or remove it. The old ID shows as _Replaced_ and links to the new one.
  - **Revoke** (reason required): the public check shows it as revoked, the student can't download it any more and is told by email. A revoked certificate is never issued again automatically; issue one by hand if needed.
- **Enrolment detail** has a **Certificate** section: the requirements with ticks, the current certificate (download, reissue, revoke) and earlier ones. **Issue certificate** (reason required) works when certificates are on for the course; if the student hasn't met the requirements, the dialog lists what is missing and needs **Issue anyway** ticked. That is recorded as an override in the register and the audit log.
- **Students** see a **Certificate** card on the course page (what is still needed, or the certificate with its ID, dates, status, **Download certificate (PDF)** and the public check link), the certificate on its course card in **My courses** (downloadable even after course access ends), and a toast when finishing the last lesson earns one.
- **Public check** (`/student/verify/:number`, no login): shows whether the certificate is valid, expired, revoked or replaced, with the name, credential and dates. `/student/verify` has a box to type an ID (lower case, spaces and missing dashes are fixed). The API's `CERTIFICATE_VERIFY_URL` defaults to `USER_APP_URL/verify`, which is this page.
- PDF downloads use the logged-in session (the API needs a token), so they are fetched and saved as files rather than opened as plain links.

## Emails (Phase 7)

How the screens map to the backend's email rules (see the backend README, "Notifications"):

- **Emails** (`/emails`, menu item _Emails_): every email the platform sends. Counts for _Waiting to send_, _Sent_ (with the last 7 days), _Failed_ and _Not sent on purpose_ (switched off, or the student opted out); clicking a count filters the list. Search by address, name or subject; filter by status, type, template and dates (days in your time zone, "to" inclusive). **Export CSV**.
  - Click a subject to see the email: recipient, language, dates, tries, the text and each send attempt with the mail server's answer. Emails with a one-time sign-in or reset link never show their text.
  - Failed emails are retried automatically (after 1, 5, 15, 60… minutes). When the tries run out they wait here: **Send again** (one) or **Retry all** (every failed email matching the filters). Waiting emails can be **cancelled**.
  - **Run now** checks for due reminders and sends what is waiting, without waiting for the timer.
  - A note at the top says when the server only prints emails (`MAIL_TRANSPORT=console`) or the background sender is off.
- **Templates and reminders** (`/emails/templates`):
  - **Reminders** card: how many days before course access ends, a certificate expires and a retake deadline passes reminders go out (e.g. `14, 3`; empty = off; up to 5 steps, 1–365 days), the **certificate renewal link** (`{certificateNumber}` is replaced; empty = the student's My courses page, where they can ask to renew) and the tries per email.
  - The templates by type, with _Off_ and _Edited_ marks and whether students can turn them off in their own settings.
- **Template editor** (`/emails/templates/:key`): subject and text per language (no text in a language = the English text). Placeholder buttons insert `{{name}}` at the cursor; required ones are marked. The preview with sample details updates as you type and lists unknown or missing placeholders. **Send test to me** sends the unsaved text with "[Test]" in front of the subject. **Reset to default** goes back to the built-in text. Optional emails (e.g. _Course enrolment_) have an on/off switch; account, payment and certificate-record emails can't be switched off.
- **Course editor, Announcements tab** (`/courses/:id?tab=announcements`, published courses): title, plain-text message and audience (_students with access now_, or _everyone enrolled, including expired access_). Posting shows it on the student's course page and emails it (unless they turned off course updates). Each announcement lists its email counts and links to its emails in the log. Deleting removes it from the course page and cancels emails not yet sent.
- **Renewal requests**: students can **Ask to renew** a certificate within 90 days of its expiry (or after). The register shows _Renewal requested_ (with a filter), and the certificate page shows the request with **Reissue with new expiry** (renews it and closes the request) or **Dismiss request** (optional staff note; the student can ask again).
- **Students** see the latest announcement on the course page (older ones folded), and the renewal button on the course page's certificate card and in My courses.

## Theme

The look follows the 3D Golf Decoded website (https://3dgolfdecoded.com/): lime green on black, **Oxanium** for headings and **Roboto** for text.

**To change colours, fonts or corner rounding, edit one file: `src/theme/brand.css`.** Everything else is derived from it, in both light and dark mode.

| File                                             | What it does                                                                                     |
| ------------------------------------------------ | ------------------------------------------------------------------------------------------------ |
| `src/theme/brand.css`                            | Brand values: colours, fonts, radius. **Edit this.**                                             |
| `src/theme/tokens.css`                           | Turns the brand into light/dark tokens (`--primary`, `--muted`, …) with `color-mix()`.           |
| `src/index.css`                                  | Exposes the tokens to Tailwind (`bg-primary`, `text-success`, `font-heading`, …).                |
| `src/theme/theme.test.js`                        | Fails `npm test` if a colour change makes any text unreadable (WCAG AA contrast), in both modes. |
| `src/theme/ThemeProvider.jsx`, `ThemeToggle.jsx` | Light / Dark / System switch (sun/moon button in the sidebar and on the login pages).            |

- **Light and dark mode.** Dark is the default, to match the website. The choice is saved per browser. In light mode the lime is too pale for text on white, so "primary" becomes a deeper shade of the same green, mixed automatically from `--brand-primary`.
- **The sidebar and login pages are always dark,** like the website. The logo has white lettering, so keep it on `bg-sidebar`.
- **Never use raw colours** (`bg-green-100`, `#95c624`, `text-red-800`) in components. Use the tokens (`bg-primary`, `text-success`, `bg-warning-soft`, `text-destructive`, …) so theme changes reach every screen.
- **Changing a font:** install it from [Fontsource](https://fontsource.org), update the import in `src/main.jsx` and the `--brand-font-*` value in `brand.css`.
- **After changing a colour,** run `npm test`. If a contrast check fails, adjust the mix percentage for that token in `tokens.css`.

## Responsive layout

Every screen is checked from 320px phones up to 2560px monitors. Tailwind breakpoints: `sm` 640, `md` 768, `lg` 1024 (sidebar appears), `xl` 1280.

- **Lists:** below `md`, tables are replaced by cards. Render `<MobileList>` / `<MobileListItem>` (`src/components/MobileList.jsx`) for phones and wrap the table in `hidden md:block`. Pass the same error/empty `state` to both. Hide less important columns until there is room (`hidden xl:table-cell`).
- **Filter bars:** `grid grid-cols-2 gap-3 sm:flex sm:flex-wrap`, with `col-span-2` on wide controls (search, long selects).
- **Long text** (emails, names, IDs): add `wrap-anywhere`, and `min-w-0` on the grid or flex item that holds it, or it will push the page sideways. Shorten UUIDs and put the full value in `title`.
- **Tap targets:** at least 24×24px. Small controls (text links, checkboxes, switches) get the `touch-target` utility, which enlarges the clickable area without changing the look.
- **Dialogs** are capped to the screen height and scroll inside, so long forms work on small phones.
- **Page titles:** use `<PageHeader>`. Its actions drop below the title on narrow screens.

## Conventions

- **Errors:** switch on `error.code`, never on the message. Use `handleFormError()` (`src/lib/formErrors.js`) for forms: it maps `VALIDATION_ERROR` details and chosen codes (for example `EMAIL_TAKEN`) onto fields, and shows anything else as a toast.
- **Dates:** the API sends UTC. Show dates with `<FormattedDate>` or `formatDate()`, which use the user's time zone from their preferences.
- **List filters** live in the URL query string, so links and the back button work.
- **Types:** API data is documented with JSDoc `@typedef`s in `src/api/types.js`.
