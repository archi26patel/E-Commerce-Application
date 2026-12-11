# QUICKORA — Complete Page-by-Page Wireframe & UX Specification

**Document ID:** WF-QUICKORA-001  
**Version:** 1.0.0  
**Phase:** Phase 2 (`P2-T01` .. `P2-T08`)  

---

## 1. Portal Wireframe Index (`P2-T01` .. `P2-T06`)

All 6 QUICKORA application interfaces are specified page-by-page with purpose, navigation, layouts, tables, forms, filters, buttons, modals, validation, loading/empty/error/success states, responsive rules, and permissions:

1. **Customer Website (`P2-T01`):** [WIREFRAME_CUSTOMER.md](./docs/design/WIREFRAME_CUSTOMER.md)
2. **Seller Dashboard (`P2-T02`):** [WIREFRAME_SELLER.md](./docs/design/WIREFRAME_SELLER.md)
3. **Super Admin Dashboard (`P2-T03`):** [WIREFRAME_ADMIN.md](./docs/design/WIREFRAME_ADMIN.md)
4. **Delivery Partner Dashboard (`P2-T04`):** [WIREFRAME_DELIVERY.md](./docs/design/WIREFRAME_DELIVERY.md)
5. **Warehouse / Dark Store Dashboard (`P2-T05`):** [WIREFRAME_WAREHOUSE.md](./docs/design/WIREFRAME_WAREHOUSE.md)
6. **Customer Support Dashboard (`P2-T06`):** [WIREFRAME_SUPPORT.md](./docs/design/WIREFRAME_SUPPORT.md)

---

## 2. Responsive Layout Specification (`P2-T07`)

### 2.1 Breakpoints & Grid Rules
| Breakpoint | Width | Customer Storefront | Dashboard Portals |
|---|---|---|---|
| **Mobile (`default`)** | `< 768px` | `2-col` product grid; Sticky bottom Cart bar when items > 0; Location pill + Search icon in compact topbar; Filter Bottom Sheet; Single-col checkout | Hamburger menu -> Slide-over Sidebar Drawer (`288px`); `1-col` KPI stack; Horizontally scrollable `Table` wrapper (`overflow-x-auto`) or card-row fallback |
| **Tablet (`md`)** | `768px – 1023px` | `3-col` product grid; Visible search bar in header; Slide-over filter sheet; `2-col` account summary | Slide-over Sidebar Drawer; `2-col` KPI cards; Full tables with sticky first column |
| **Laptop (`lg`)** | `1024px – 1279px` | `4-col` product grid; Persistent `240px` left filter sidebar on `/products` & `/search`; `2-col` cart & checkout (`7/5` split) | Persistent Collapsible Left Sidebar (`256px` expanded / `76px` collapsed); `3–4 col` KPI cards; Split detail panes |
| **Desktop (`xl` / `2xl`)** | `>= 1280px` | `5-col` homepage rails / `4-col` filtered catalog (`max-w-7xl` centered `1400px` container); Persistent location & instant search overlay | Expanded Left Sidebar (`256px`); `4–6 col` KPI rows; Multi-pane workspaces (e.g., Support Chat + 360° Order Context) |

### 2.2 Touch & Accessibility Constraints
- Minimum interactive target size on mobile & Delivery Partner views: `40px–44px`.
- Dialogs constrain max width (`max-w-lg`) and stay centered with `1rem` viewport margin (`w-[calc(100%-2rem)]`) and vertical overflow scrolling on short screens.

---

## 3. Navigation & Interaction Specification (`P2-T08`)

### 3.1 Global Interaction Patterns
1. **Zero-Navigation Add-to-Cart:** Clicking `+ ADD` on any `ProductCard` dispatches `POST /api/cart/items`, transforms the button immediately into an inline `- qty +` stepper, updates the Header Cart Badge and Slide-Over Cart Drawer via TanStack Query invalidation, and displays a non-blocking Toast on error (e.g., stock limit reached).
2. **Location-Driven Hydration:** Changing delivery location in `LocationSelectorModal` updates Zustand (`selectedLocation`), persists a location cookie, and triggers `queryClient.invalidateQueries({ queryKey: ['catalog'] })` so homepage, category, search, and PDP availability refresh automatically.
3. **Form Validation Pattern:** All forms bind `react-hook-form` with `zodResolver` importing shared schemas from `src/schemas/*`. Errors appear inline below inputs (`aria-invalid="true"`), submit buttons show `<Loader2>` spinner (`isLoading`), and destructive actions require `<ConfirmDialog>`.
4. **Universal State Feedback:**
   - **Loading:** Domain-matched `<Skeleton>` shapes (never blank white screens).
   - **Empty:** `<EmptyState>` with icon, explanation, and primary corrective CTA.
   - **Error:** Inline alert banner with `Retry` button + sanitized server error message (never raw stack trace).
   - **Success:** Auto-dismissing `<ToastViewport>` notification (4s) or dedicated confirmation screen (`/checkout/success/[orderId]`).
5. **Cross-Portal Role Routing:** Every login page checks session roles via `/api/auth/me`; users accessing a portal without its assigned role receive an explicit Access Denied view or clean redirect to their authorized portal rather than dead links.
