---
name: clinic-ui-design
description: UI design standards, bgColor theme tokens, light/dark mode system, SOLID sidebar architecture, and responsive UX guidelines for the Clinic SaaS platform.
---

# Clinic SaaS UI & Design System Guidelines

This skill defines the mandatory UI, theming, and layout patterns for all AI agents working on the Clinic SaaS application.

---

## 1. Background Color Rule (STRICT)

> [!IMPORTANT]
> **NO PLAIN WHITE PAGE BACKGROUNDS UNDER THE DASHBOARD!**
> Under the dashboard layout, the canvas is `.app-ambient` (built on `bgColor`, `#f1f5f8`); pages sit on it transparently.
> Never use `bg-white` for full-page backgrounds, canvas wrappers, or sidebar containers.

- **Canvas:** `DashboardShell` renders `.app-ambient`: the `bgColor` canvas (`#0b1120` in dark) with three soft,
  fixed, static colour glows. The shell and `<main>` are transparent over it; never give a page a background.
- **Glass surfaces** (utilities in `src/app/globals.css`; they handle dark mode, "reduce transparency" and
  browsers without blur themselves, so don't add `bg-*`/`border-*`/`dark:` colours next to them):

  | Utility | Use | Blur? |
  |---|---|---|
  | `glass-card` | Cards, tables, panels, empty states: `rounded-xl glass-card` | No (the glows behind are already soft) |
  | `glass-bar` | Sticky/fixed bars that content scrolls under: the top bar (desktop), mobile bar, sticky toolbars | Yes |
  | `glass-pop` | Floating layers that stay still over the page: dialogs, dropdowns | Yes |
  | `glass-menu` | A menu opened **inside** a `glass-bar` (theme menu), and sliding panels (mobile drawer) | No, solid fill |

- **Performance (STRICT):** `backdrop-filter` re-renders whatever is behind it on every scroll frame. Use it only
  through `glass-bar` / `glass-pop`, only on the few elements that float over moving content, and never on cards,
  rows or list items. Never blur something that slides or fades (the mobile drawer and its dimmed backdrop have
  no blur; the closed drawer is `invisible`), and never animate the ambient layer.
- **Shadows stay tight:** buttons get `shadow-[0_1px_2px_rgba(15,23,42,0.12),inset_0_1px_0_rgba(255,255,255,0.2)]`
  (the primary `<Button>` grows a small blue one on hover). No large coloured glows under buttons.
- **No `glass-pop` inside a `glass-bar`:** a blurred element only blurs what is inside its blurred parent, so the
  page shows through sharp. Use `glass-menu` there.
- **Sticky toolbars** inside a page stick below the floating top bar: `sticky top-(--app-sticky-top)`.
- **Sidebar:** transparent component; the desktop shell gives it a translucent white edge (no blur). The active
  link is a raised white pill.

---

## 2. Dark & Light Mode System

- **Default Mode:** Light mode ("white mode") is the default.
- **Implementation:** Powered by `ThemeProvider` in `src/context/theme-context.tsx`.
- **Modes Supported:** `"light"` (default), `"dark"`, and `"system"` (auto-detect OS preference).
- **Tailwind Activation:** Classes are toggled via the `.dark` class on the `<html>` root (`darkMode: "class"`).
- **Storage:** Persisted in `localStorage` under key `clinic_ui_theme`.
- **Usage in Components:**
  ```tsx
  import { useTheme } from "@/context/theme-context";

  const { theme, resolvedTheme, setTheme, toggleTheme } = useTheme();
  ```

---

## 3. SOLID Architecture for Layout & Navigation

All navigation and sidebar elements MUST adhere to SOLID principles:

1. **Single Responsibility (SRP):**
   - Each component has one distinct job:
     - `SidebarBrand`: Renders logo and typography.
     - `SidebarItem`: Renders a single active-aware navigation link.
     - `SidebarNav`: Semantic `<nav>` list container.
     - `TopBar`: Welcomes the signed-in user (name, role, clinic) on every page and holds `ThemeMenu`.
     - `ThemeMenu`: Light / Dark / Auto; it lives in the top bar, never in the sidebar.
     - `MobileSidebar`: Responsive sliding drawer for small screens.
     - `Sidebar`: Composed desktop container.

2. **Open-Closed Principle (OCP):**
   - Navigation links are NEVER hardcoded in UI components.
   - All items come from the configuration object in `src/config/navigation.ts`.
   - To add a new menu link, update `navigationConfig.mainNav` without modifying component render logic.

3. **Interface Segregation (ISP):**
   - Navigation contracts are cleanly typed in `src/types/navigation.ts` (`NavItem`, `BrandConfig`).

---

## 4. Responsive & User-Friendly Design

- **Mobile First & Responsive:**
  - On screens `< lg` (mobile/tablet), show `MobileSidebar` with sticky topbar, logo, and sliding drawer.
  - On screens `>= lg` (desktop), show fixed/sticky `Sidebar` (`w-64`).
  - **Nothing wider than the phone:** a list with more than ~3 columns shows a stacked `<ul className="md:hidden">`
    on phones and its `<table className="hidden md:table">` from `md` up (see the Patients page). A search box in a
    `<FilterForm>` wraps in `relative min-w-0 flex-1 sm:flex-none sm:w-80`, so it shrinks to make room for Search
    and Reset. A button alone in a header that stacks on phones gets `self-start` (e.g. `<DeleteButton className="self-start">`),
    or the column stretches it to full width. Date and time inputs are kept inside their card by a base rule in
    `globals.css` (iOS Safari gives them a fixed native width).
- **Interactive Feedback:**
  - Active links must indicate current page using `usePathname()` with bold text, subtle highlight, and `aria-current="page"`.
  - Buttons and interactive items must provide distinct hover and active states (`transition-all duration-150`).
  - Accessible touch targets (minimum 44x44px for buttons on mobile).
- **Motion (cheap by design):**
  - Animate only `opacity`, `translate`, `scale`, `rotate`: never width, height, top/left, margins or shadows.
  - **Tailwind v4 gotcha:** `translate-x-*`, `scale-*`, `rotate-*` set the CSS `translate` / `scale` / `rotate`
    properties, not `transform`. Transition those names (`transition-[translate]`), or nothing animates.
  - Shared animations live in the Motion block of `src/app/globals.css`: `page-enter` (every page fades up, via
    `app/(dashboard)/template.tsx` and `app/(platform)/template.tsx`), `menu-pop` (small menus opened in place),
    and the mobile drawer's staggered links. All are off under `prefers-reduced-motion`.
  - Keyframes use `backwards` fill, so nothing stays applied after they finish: a leftover transform on a page
    would make it the container of its `position: fixed` children.
  - Never animate a blurred surface (`glass-bar`, `glass-pop`) or the ambient layer. Keep durations short
    (150–420 ms) and play them once, not in loops.
  - The mobile drawer slides with `translate`, closes on a left swipe (inline styles through refs, no React
    re-render while dragging), and moves focus in and back out.
- **Pointer Cursor:**
  - Tailwind v4 resets buttons to `cursor: default`. A base rule in `src/app/globals.css` gives every clickable element (buttons, links, selects, labels, radios, checkboxes) `cursor: pointer`, and disabled ones `cursor: not-allowed`.
  - Do not add `cursor-pointer` to each button; keep that base rule. A custom clickable element must be a `<button>`, `<a>`, or have `role="button"` so it is covered.
- **Icons — always `react-icons` (STRICT):**
  - Every icon comes from the `react-icons` package. Never paste inline `<svg>` icons and never add another icon library.
  - Import from the set's subpath so only the icons you use are bundled: `import { HiOutlineTrash } from "react-icons/hi2";` (never `import * as Icons` or the package root).
  - Default set is **Heroicons v2 (`react-icons/hi2`)**: `HiOutline*` for actions inside text and buttons, `Hi*` (solid) for small filled glyphs such as chevrons. Use another set only when Heroicons has no match.
  - Size and color with Tailwind classes (`className="h-4 w-4"`, the color comes from `currentColor`), and mark decorative icons `aria-hidden="true"`; the button or link carries the text or `aria-label`.
  - Never use text characters as icons (`&larr;`, `←`, `→`, `▾`, `×`); use the matching react-icon instead.
  - Icon registry (reuse these so the same action always has the same icon; add new ones here):

    | Use | Icon |
    |---|---|
    | Pagination previous / next | `HiChevronLeft` / `HiChevronRight` |
    | Back link | `HiArrowLeft` (via `<BackLink>`) |
    | Dropdown arrow | `HiChevronUpDown` (via `<Select>`) |
    | Reset / clear a filter | `HiXMark` |
    | Edit | `HiOutlinePencilSquare` |
    | Delete | `HiOutlineTrash` |
    | User access / permissions | `HiOutlineKey` |
    | Grant all / Revoke all | `HiOutlineCheckCircle` / `HiOutlineNoSymbol` |
    | Search input | `HiOutlineMagnifyingGlass` |
    | Warning / confirm destructive | `HiOutlineExclamationTriangle` |
    | Add inside a card (e.g. Add document) | `HiOutlinePlus` |
    | External link (opens in a new tab) | `HiOutlineArrowTopRightOnSquare` |
    | Sidebar links | `NAV_ICONS` in `src/components/icons/nav-icons.tsx` (add a name to `NavIconName`, then map it) |
    | Open / close the mobile menu | `HiBars3` / `HiXMark` |
    | Log out | `HiOutlineArrowRightOnRectangle` |
    | Print / receipt | `HiOutlinePrinter` |
    | Loading spinner (Heroicons has none) | `CgSpinner` from `react-icons/cg`, with `animate-spin` |
    | File storage (sidebar, storage tiles) | `HiOutlineCircleStack` |
    | Open a patient's file (from an appointment) | `HiOutlineUser` |
    | Dental chart | `HiOutlineSquares2X2` |
    | Page not found (404) | `HiOutlineQuestionMarkCircle` |
    | Go home (404 / error screens) | `HiOutlineHome` |
    | Try again (error screens) | `HiOutlineArrowPath` |
    | New treatment "paid today" choice: Pay later / Part now / Paid in full | `HiOutlineCalendarDays` / `HiOutlineChartPie` / `HiOutlineBanknotes` |
    | Selected option card (a choice made with radio cards) | `HiCheckCircle` |
    | Landing call-to-action arrow (round button beside a pill) | `HiArrowUpRight` |
    | Landing FAQ open / close | `HiPlus` (turns 45° when open) |
    | Landing "Back to top" | `HiArrowUp` |
    | WhatsApp (receipts, landing pictures) | `FaWhatsapp` from `react-icons/fa6` |
- **404 and error screens:** every `not-found.tsx` renders `<NotFoundScreen>` and every `error.tsx` /
  `global-error.tsx` renders `<ErrorScreen>` (`src/components/shared/`), both built on `<StatusScreen>`.
  Under a shell (`(dashboard)`, `(platform)`) use `variant="inset"` (a glass card, the menu stays); elsewhere the
  default `"page"` (the signed-out canvas with the logo). Never show `error.message` to the user; show the digest.
- **Record links stay apart from actions:** on a detail page, links to related records (Patient file,
  Dental chart) sit in the header beside the name they belong to; the page's own actions (status
  changes, Delete) sit in their own card, the main one filled, Delete pushed to the far end.
- **People's names are capitalized:** show them through `personName` / `capitalizeName`
  (`src/lib/person-name.ts`, also `patientName`), never `${first_name} ${last_name}`.
- **Subscription status — `<SubscriptionBadge>`** (`src/components/platform/subscription-badge.tsx`): Trial (blue),
  Paid (green), Expired (red), Not set (gray); ending within a week is the amber tag "… · ends in 3 days".
- **Statuses — `<Badge>`, kept quiet (STRICT):**
  - A status (appointment, treatment) is `<Badge tone=…>` from `src/components/ui/badge.tsx`: a 6px coloured dot beside a label in the normal text colour. No pill, no ring, no tinted block: those read as generated UI.
  - `variant="tag"` (pale tint, dark text of the same hue, 4px corners) only for the one thing on a screen that needs attention, e.g. "Owes $450.00".
  - Roles and types are not statuses: show them as plain secondary text (`text-sm text-slate-500`), never coloured.
  - Tones carry meaning: red = owed/unpaid, amber = partial/no-show, green = paid/completed, blue = scheduled, gray = canceled/neutral. Appointment tones come from `STATUS_STYLE[status].tone`, treatments from `<InvoiceStatusBadge>`.
  - Emphasis markers ("Next", "Today") are `text-xs font-semibold text-primary`, not filled blocks.

- **Placeholders and examples stay neutral (STRICT):**
  - The same screens serve every tenant type (Dentistry, Therapy, and future ones) and every country. Never put a specialty, a condition, a drug, a person's name, a phone format or a brand in a placeholder or hint ("tooth pain", "Smile Dental Center", "Sara", "+961 ...", "Metformin").
  - Describe what goes in the field instead: "First name", "name@example.com", "Phone number", "Why is the patient coming?", "Any known allergies", "Document name".
  - Wording that only fits one clinic type belongs in that type's own config, not in shared components.
- **Lists from `Intl` are built on the server (STRICT):**
  - Time zones, currencies and their names come from the JavaScript runtime, and Node and the browser can differ.
    Build picker options on the server (`timeZoneOptions` / `currencyOptions` in `src/lib/clinic-options.ts`) and
    pass them to the client form; building them in a client component breaks hydration.
  - The saved value is always one of the options, so a picker never shows (and saves) a different one.
- **Dropdowns — always `<Select>` (STRICT):**
  - Never style a raw `<select>`. Use `<Select>` from `src/components/ui/select.tsx`: it keeps the native element (works in Server Components, forms and phone pickers) but hides the browser arrow (`appearance-none`) and draws a `HiChevronUpDown` that turns `text-primary` on hover/focus.
  - `size="md"` (default) matches form inputs; `size="sm"` (h-9) matches toolbar buttons and filters. Pass `invalid` for validation errors (red border/ring, `aria-invalid`), and widths through `wrapperClassName`.
- **Back links — always `<BackLink>`:**
  - The "Back to …" link at the top of form and detail pages is `<BackLink href={PATHS...}>Back to users</BackLink>` from `src/components/ui/back-link.tsx`: `HiArrowLeft` that nudges left on hover, a soft hover background, and a `focus-visible` ring. Don't hand-roll it with an arrow character.
- **Row Actions Look Like Buttons:**
  - Table row actions (Edit, Delete, ...) are bordered buttons with an icon + label, never bare text links:
    - Edit: `border border-slate-200 bg-white text-slate-700 hover:border-primary/40 hover:bg-primary/5 hover:text-primary`
    - Delete (destructive): `border border-rose-200 text-rose-600 hover:bg-rose-600 hover:text-white`
  - Each has `focus-visible:ring-4` and an `aria-label` that names the row (e.g. "Delete Amira Hassan").
  - Destructive actions always ask for confirmation first with `<ConfirmDialog>` (`src/components/ui/confirm-dialog.tsx`).
- **Modals Must Work on Phones:**
  - Always a **centered popup** (not a bottom sheet), on every screen size.
  - Rendered through a portal on `<body>` and mounted only while open (`<ConfirmDialog>` does this). A `<dialog>` inside a table cell or scroll container causes overflow.
  - Sized to the viewport: `w-[calc(100vw-2rem)] max-w-md max-h-[calc(100dvh-2rem)]`, `overflow-x-hidden overflow-y-auto`; long titles use `break-words`.
  - On phones the buttons stack full width with the primary action on top (`flex-col-reverse` then `sm:flex-row`), at least 44px tall.
  - Esc and backdrop click close it (not while the action is running). The page behind does not scroll (`html:has(dialog[open]:modal)`), and `scrollbar-gutter: stable` on `html` stops the layout from jumping.

---

## 5. Public landing page (`/` when signed out)

- `src/app/page.tsx` shows `<LandingPage>` to visitors and sends signed-in users to their role's home
  (`redirectIfAuthenticated`). Sections live in `src/components/landing/`, one component each; all copy in
  `src/config/landing.ts`. Every claim must be true of the product: no invented clinics, quotes or usage figures.
- Its own look, scoped to `.landing` in `src/styles/landing.css` (Outfit headings + DM Sans text from
  `src/config/fonts.ts`, `--l-*` colour variables, light only). The dashboard rules above (`app-ambient`, glass)
  do not apply there, and landing styles never leak into the app.
- **Motion is GSAP (ScrollTrigger + SplitText), and only in `landing-motion.tsx`.** Sections stay Server
  Components and mark what moves with data attributes (`data-reveal`, `data-split`, `data-parallax`,
  `data-stack-card`, `data-count`, ...; the list is at the top of that file). Never import GSAP anywhere else.
  Everything is still under `prefers-reduced-motion`; hero parts marked `data-hero-hide` wait hidden for the
  intro and appear on their own after 3 s if the script never runs.
- Product pictures are drawn in HTML (`product-mocks.tsx`, made-up data in `sample-clinic.ts`), `aria-hidden`,
  never screenshots. Section anchors come from `LANDING_SECTION` and links use `PATHS.homeSection(id)` through
  Next.js `<Link>`, never a plain `<a>`: the router ignores history entries a plain hash link makes, so Back
  from another page (e.g. sign in) to `/#modules` would change the address but leave the old page on screen;
  mail links use `EXTERNAL_URLS.email(SUPPORT_EMAIL, subject)`.
- **Search engines and AI crawlers:** `app/robots.ts` lets every crawler read public pages and closes
  `PRIVATE_PATH_PREFIXES` (`src/config/path.ts`: a new signed-in area goes there); `app/sitemap.ts` lists the public
  pages (a new public page goes there, with `alternates: { canonical }` in its metadata). Absolute addresses come from
  `absoluteUrl` (`src/lib/site-url.ts`, from `NEXT_PUBLIC_APP_URL`). The landing page's title, description and
  JSON-LD (`landing-structured-data.tsx`) read `LANDING_SEO` in `src/config/landing.ts`: only facts shown on the page,
  never ratings or reviews we do not have.
