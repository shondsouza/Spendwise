# Liquid Glass Dashboard Redesign — Plan

Bring the whole dashboard (every page, dialog, menu and control) to the same Apple-style
**Liquid Glass** look as the sign-in screen: translucent frosted surfaces with a bright
specular edge, floating over a soft colour wallpaper, in both light and dark mode.

---

## 1. Design rules (the "recipe")

Everything must be built from these shared pieces. **Never hardcode a solid card background
(`bg-white`, `bg-[var(--bg-secondary)]`, `zinc-*`) on a surface again.**

| Piece | Where it lives | Use it for |
| --- | --- | --- |
| Wallpaper | `.dashboard-app-shell::before` in `globals.css` | The single colourful backdrop behind the app |
| `--lg-fill`, `--lg-edge`, `--lg-blur`, `--lg-shadow`, `--lg-shadow-hover` | `:root` / `.dark` in `globals.css` | Any card-like surface |
| `.apple-card` / `<Card>` / `.glass-surface` | `globals.css`, `components/ui/card.tsx` | Cards, panels, stat tiles |
| `--lg-control`, `--lg-control-edge`, `.lg-btn-glass` | `globals.css` | Pills, secondary buttons, small chips |
| `.lg-btn-primary` | `globals.css` | The one main action on a screen (blue gradient) |
| `.lg-field` | `globals.css` | Inputs, selects, text areas, search boxes |
| `.glass-menu` | `globals.css` | Dropdowns, popovers, chart tooltips, toasts (denser for readability) |
| `.dialog` | `globals.css` | Modals and sheets |
| `.lg-sidebar` | `globals.css` | Desktop sidebar and mobile drawer |

Visual rules:
- **Radius:** cards 22–28px, controls 12–16px, pills fully round.
- **Text on glass:** only `--text-primary` / `--text-secondary`; avoid `--text-tertiary` for
  anything people need to read (contrast drops on glass).
- **Colour accents:** tint *inside* the glass (e.g. `linear-gradient(rgba(0,122,255,.1), transparent), var(--lg-fill)`),
  never replace the glass with a solid colour.
- **Selected state:** a raised "drop of glass" (brighter fill + white inset highlight) plus blue text,
  not a solid blue block.
- **One primary button per view.** Everything else is glass.

---

## 2. Done ✅

- [x] Glass tokens (`--lg-*`) for light and dark in `globals.css`
- [x] Wallpaper behind the dashboard (sign-in palette, softened); shell made `isolation: isolate`
- [x] `.apple-card`, `.stat-card`, `.settings-group`, `.settings-hero`, `.dashboard-hero`,
      mobile balance/stat/glass cards → glass recipe
- [x] Desktop sidebar + mobile drawer → `.lg-sidebar`; active nav item is a glass pill
- [x] Mobile header and bottom dock → frosted glass
- [x] `.dialog` (all modals) and the SpendWise tour → glass
- [x] Primitives: `Button` (default / outline / secondary), `Input`, `Textarea`, `SelectTrigger`,
      `SelectContent`, `Popover`, `Tabs`
- [x] Hardcoded solid surfaces replaced in: `summary-cards`, `period-totals`, `dashboard-hero`,
      overview `loading.tsx`, `dashboard-chat` input, row menus in `expense-table` and `mobile-ledger-page`
- [x] Visual check of the shell + cards in light and dark mode (desktop)

---

## 3. Remaining work

_Phases 1–4 and the reduced-transparency / high-contrast / reduced-motion rules are implemented. Unchecked items need a person on real devices or are optional polish._


### Phase 1 — Leftover UI primitives
- [x] `components/ui/alert.tsx` — replace `zinc` / `bg-white` default variant with glass tokens
- [x] `components/ui/calendar.tsx` — replace `zinc-*` colours: today = blue tint, selected = `lg-btn-primary`,
      outside/disabled days = `--text-secondary` at reduced opacity
- [x] `components/ui/checkbox.tsx` — `zinc` border → `--lg-control-edge`; checked = blue gradient
- [x] `components/shared/theme-toggle.tsx` — inline `background: "white"` thumb → glass thumb
      (match the sign-in theme toggle)
- [x] Global `input:focus, textarea:focus, select:focus` rule in `globals.css` (~line 1665) sets a solid
      `--bg-secondary` — change to keep the glass field and only add the blue ring

### Phase 2 — Floating layers
- [x] **Chart tooltips:** `spending-chart`, `expense-category-chart`, `analytics-chart`, `loan-analytics`,
      `loan-simulator` all inline `background: var(--glass-bg)` — move to one shared
      `glassTooltipStyle` (blur, edge, shadow, radius 14) in `lib/` and reuse it
- [x] **Toasts:** style the `sonner` `<Toaster>` in `app/providers.tsx` with `toastOptions.className`
      using `.glass-menu`
- [x] `loan-detail-sheet.tsx` — make the sheet use `.dialog` styling
- [x] PWA install banner (`shared/pwa-install-banner.tsx`) — glass card

### Phase 3 — Page-by-page pass
For each page: replace remaining `border border-[var(--separator)]` solid panels with `<Card>` /
`.glass-surface`, check segmented controls and tables, check empty states.

- [x] Overview (`/dashboard`) — `recent-transactions` segmented control (active segment → glass pill)
- [x] Expenses — table header/rows on glass (`.tx-card` separators readable), filters bar
- [x] Income
- [x] Lent / Borrowed — `mobile-ledger-page`: `.mobile-ledger-range button.active` (~line 2005) solid
      `--bg-secondary` → glass pill
- [x] Loans — `loan-card`, `loan-summary-strip`, `moratorium-dashboard`, `amortization-table`,
      `debt-freedom-widget`, tabs list (`bg-[rgba(120,120,128,0.08)]` → glass track)
- [x] Analytics — chart cards
- [x] Budgets — `budgets/page.tsx`, `create-budget-dialog.tsx` (solid bordered panels)
- [x] Categories — `categories/page.tsx`, `categories/[id]/page.tsx`
- [x] Settings — `settings-ui.tsx` segmented control (`bg-[var(--bg-secondary)]` / `#636366` active)
      → glass pill; switch thumb fine as is
- [x] Guide — `guide/page.tsx` bordered panels
- [x] Shared: `empty-state.tsx`, `page-header.tsx` (gradient icon tiles can stay; frame them in glass)
- [x] All `loading.tsx` skeletons — skeleton blocks on glass cards so loading matches the loaded page

### Phase 4 — Outside the dashboard
- [x] `app/not-found.tsx` — reuse the wallpaper + a glass card
- [x] `public/offline.html` — static copy of wallpaper + glass card (inline CSS, no Tailwind)
- [x] Welcome / onboarding screen already uses the sign-in glass shell (no work)

### Phase 5 — Accessibility & performance
- [x] `@media (prefers-reduced-transparency: reduce)` — swap `--lg-fill` for a near-opaque fill and drop blur
- [x] `@media (prefers-contrast: more)` — stronger edges (`--lg-edge`) and darker secondary text
- [ ] Contrast check (WCAG AA 4.5:1) for body text on cards in both themes over the brightest
      wallpaper areas (top-left blue, bottom-right peach)
- [ ] Performance: 36 `backdrop-filter` rules — on long lists (expenses, transactions) make sure only
      the *container* card blurs, not every row; test scroll on a mid-range Android phone
- [ ] Safari/iOS: every `backdrop-filter` has the `-webkit-` prefix (audit `globals.css` + inline styles)
- [x] Reduced motion still respected (hover lift on `.apple-card` disabled under `data-reduce-motion`)

### Phase 6 — Cleanup
- [ ] Remove now-unused CSS (`.scroll-fade-x::after`, old `--bg-card`, duplicate dark overrides)
- [ ] Remove inline `style={{ background: ... }}` surfaces in favour of classes
- [ ] Add a short "Liquid Glass" section to `README.md` pointing to the tokens in §1

---

## 4. Test checklist (per page, before marking a phase done)

- [ ] Light mode and dark mode
- [ ] Desktop (≥1280px), tablet (768px), phone (390px and 360px)
- [ ] Sidebar expanded and collapsed
- [ ] Dialog open over the page (glass over glass stays readable)
- [ ] Dropdown / date picker / chart tooltip open
- [ ] Empty state and loading state
- [ ] Installed PWA on iOS Safari and Android Chrome
- [ ] `npm run type-check` and `npm run lint` pass

## 5. Definition of done

No solid white/grey/zinc surfaces left in the dashboard
(`grep -rn "zinc-\|bg-white\b\|bg-\[var(--bg-secondary)\]" src` returns only intentional cases),
every page passes the checklist above, and text contrast meets WCAG AA in both themes.
