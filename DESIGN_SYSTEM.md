# QUICKORA — Complete Design System Specification (`P2-T09`)

**Document ID:** DS-QUICKORA-001  
**Version:** 1.0.0  
**Implementation Sync:** Matches `tailwind.config.ts`, `src/app/globals.css`, `src/components/ui/*`, `src/components/shared/*`, and `src/components/layouts/*`.  

---

## 1. Brand & Visual Identity
- **Brand Name:** **QUICKORA** ("Minutes Matter")
- **Logo Component:** `src/components/shared/brand-logo.tsx` — Rounded emerald badge (`rounded-xl bg-primary`) with geometric lightning bolt (`Zap`) + `QUICKORA` wordmark and optional portal subtitle (`Seller Portal`, `Super Admin`, `Dark Store Ops`, `Delivery Partner`, `Customer Support`).

## 2. Color Tokens (`src/app/globals.css`)

| Token | Light Mode (HSL / Hex) | Dark Mode (HSL / Hex) | Usage |
|---|---|---|---|
| `--background` | `210 40% 98%` (`#F8FAFC`) | `222 47% 7%` | Page canvas |
| `--foreground` | `222 47% 11%` (`#0F172A`) | `210 40% 98%` | Primary body & headings |
| `--card` / `--popover` | `0 0% 100%` (`#FFFFFF`) | `222 47% 11%` | Elevated cards, drawers, modals |
| `--primary` | `161 94% 30%` (`#059669`) | `160 84% 39%` (`#10B981`) | Primary CTAs, active accents, `+ ADD` buttons |
| `--secondary` | `24 95% 53%` (`#F97316`) | `24 95% 53%` | Promo badges, ETA urgency pills, discount tags |
| `--muted` | `210 40% 94%` | `217 33% 17%` | Subtle fills, table headers, skeletons |
| `--accent` | `160 84% 94%` | `161 50% 16%` | Active sidebar items, brand highlight pills |
| `--destructive` | `0 84% 60%` | `0 63% 31%` | Errors, cancellations, destructive confirms |
| `--border` / `--input` | `214 32% 91%` | `217 33% 20%` | Hairline borders & input outlines |
| `--radius` | `0.75rem` (`12px`) | `0.75rem` | Standardized corner radius |

## 3. Typography & Hierarchy
- **Display Font (`font-display`):** `Plus Jakarta Sans` fallback `system-ui, sans-serif` — Page titles (`text-2xl`–`text-4xl font-bold`), Card titles (`text-lg font-bold`).
- **UI/Body Font (`font-sans`):** `Inter` fallback `system-ui, sans-serif` — Body (`14px`), Labels (`14px font-medium`), Captions (`12px`).
- **Monospace (`font-mono`):** `JetBrains Mono` — SKUs, Order IDs, GSTINs, Invoice numbers.
- **Numeric Rule:** All `₹` currency values, quantities, and KPI numbers apply `.tabular-nums` (`font-variant-numeric: tabular-nums`).

## 4. Component Library Inventory (`src/components/`)

| Category | Component | File | Key Variants / Capabilities |
|---|---|---|---|
| **Buttons** | `Button` | `src/components/ui/button.tsx` | `default`, `secondary`, `destructive`, `outline`, `ghost`, `link`; `sm`, `default`, `lg`, `icon`; `isLoading` spinner; `asChild` |
| **Inputs** | `Input`, `Textarea`, `Label` | `src/components/ui/{input,textarea,label}.tsx` | Focus ring (`ring-ring`), accessible disabled & error borders |
| **Surfaces** | `Card` family | `src/components/ui/card.tsx` | `Card`, `CardHeader`, `CardTitle`, `CardDescription`, `CardContent`, `CardFooter` |
| **Badges** | `Badge`, `StatusBadge` | `src/components/ui/badge.tsx`, `src/components/shared/status-badge.tsx` | Semantic mapping for all 21 order states, KYC states, and payment statuses |
| **Overlays** | `Dialog`, `ConfirmDialog` | `src/components/ui/dialog.tsx`, `src/components/shared/confirm-dialog.tsx` | Radix Dialog with backdrop blur, keyboard Esc close, focus trap |
| **Controls** | `Select`, `Tabs` | `src/components/ui/{select,tabs}.tsx` | Radix Select dropdown & accessible Tab switcher |
| **Data** | `Table` family, `KpiCard` | `src/components/ui/table.tsx`, `src/components/shared/kpi-card.tsx` | Responsive horizontal-scroll table container & KPI stat card |
| **Feedback** | `Skeleton`, `EmptyState`, `ToastViewport` | `src/components/ui/skeleton.tsx`, `src/components/shared/{empty-state,toast}.tsx` | Shimmer loader, structured empty state, global Zustand toast queue |
| **Shells** | `PublicShell`, `DashboardShell`, `ThemeToggle` | `src/components/layouts/{public-shell,dashboard-shell}.tsx` | Customer storefront header/footer & collapsible/drawer portal shell |
