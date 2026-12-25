---
name: Seatly
description: "The table order slip: cream paper, ink-black type, and honey-gold accents."
colors:
  background: "hsl(50 30% 96.0784%)"
  foreground: "hsl(0 0% 10.1961%)"
  card: "hsl(0 0% 100%)"
  primary: "hsl(40.2632 38% 60.7843%)"
  primary-foreground: "hsl(0 0% 10.1961%)"
  primary-ink: "hsl(39 60% 29%)"
  secondary: "hsl(45 23.5294% 86.6667%)"
  secondary-foreground: "hsl(0 0% 10.1961%)"
  muted: "hsl(45 36.3636% 91.3725%)"
  muted-foreground: "hsl(40.8 13.2275% 37.0588%)"
  border: "hsl(49.5652 28.3951% 84.1176%)"
  input: "hsl(49.5652 28.3951% 84.1176%)"
  ring: "hsl(39 60% 29%)"
  destructive: "hsl(0 65.0794% 50.5882%)"
  dark-background: "hsl(60 5.2632% 7.451%)"
  dark-foreground: "hsl(50 30% 96.0784%)"
  dark-card: "hsl(60 3.4483% 11.3725%)"
  dark-primary: "hsl(40.274 45.9119% 68.8235%)"
  dark-primary-foreground: "hsl(60 5.2632% 7.451%)"
  dark-primary-ink: "hsl(40.274 45.9119% 68.8235%)"
  dark-secondary: "hsl(36 5.8824% 16.6667%)"
  dark-secondary-foreground: "hsl(50 30% 96.0784%)"
  dark-muted: "hsl(60 2.8571% 13.7255%)"
  dark-muted-foreground: "hsl(40 7.5377% 60.9804%)"
  dark-border: "hsl(36 5.8824% 16.6667%)"
  dark-input: "hsl(36 5.8824% 16.6667%)"
  dark-ring: "hsl(40.274 45.9119% 68.8235%)"
  dark-destructive: "hsl(0 84.2365% 60.1961%)"
typography:
  headline:
    fontFamily: "Geist, sans-serif"
    fontSize: "1.125rem"
    fontWeight: 600
    letterSpacing: "-0.025em"
  title:
    fontFamily: "Geist, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 600
  body:
    fontFamily: "Geist, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
  button:
    fontFamily: "Geist, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 500
  label:
    fontFamily: "Geist, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 600
rounded:
  sm: "0.3rem"
  md: "0.4rem"
  lg: "0.5rem"
  xl: "0.7rem"
spacing:
  2: "0.5rem"
  3: "0.75rem"
  4: "1rem"
  6: "1.5rem"
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.primary-foreground}"
    typography: "{typography.button}"
    rounded: "{rounded.md}"
    height: "2.5rem"
    padding: "0.5rem 1rem"
  button-secondary:
    backgroundColor: "{colors.secondary}"
    textColor: "{colors.secondary-foreground}"
    typography: "{typography.button}"
    rounded: "{rounded.md}"
    height: "2.5rem"
    padding: "0.5rem 1rem"
  input:
    backgroundColor: "{colors.background}"
    rounded: "{rounded.md}"
    height: "2.5rem"
    padding: "0.5rem 0.75rem"
  card:
    backgroundColor: "{colors.card}"
    rounded: "{rounded.lg}"
  menu-dish:
    backgroundColor: "{colors.card}"
    rounded: "{rounded.xl}"
    padding: "{spacing.3}"
---

# Design System: Seatly

## Overview

**Creative North Star: "The Table Order Slip"**

On a legible order slip, the eye can move from a dish name to its price and down to the quantity without straying into the next item. On a phone, a photo helps diners recognize the dish. In the staff workspace, navigation stays in a predictable place as servers switch tasks.

Cream paper and honey gold give Seatly its warmth. Ink-black type, space between groups, and fine borders make controls easy to spot. Borrow the order slip’s organization without imitating its paper texture.

**Key Characteristics:**

- Dish names and prices share a row, with descriptions below.
- Controls sit beside the item or group they affect.
- Text labels keep important states legible even when a photo loses its color.

## Colors

The values above come from the [application theme](src/styles/globals.css). The `dark-` prefix identifies values from `.dark` in this document. In code, use the same semantic CSS variable in both themes.

- **Honey gold** (`primary`) fills primary buttons. Use `primary-foreground` for text on gold, `primary-ink` for prices and links on cards, and `ring` for keyboard focus. In dark mode, `primary-ink` matches the lighter gold.
- **Cream paper** (`background`) forms the page canvas. `card` and `popover` stand apart from it in white in light mode and warm gray in dark mode.
- **Ink black** (`foreground`) carries the main text in light mode. Use `muted-foreground` for descriptions and placeholders. `secondary` marks the current navigation item, while `muted` backs image frames.
- **Red** (`destructive`) signals a destructive action. An unavailable dish gets a status label rather than a red button.

**The Contrast Rule.** Check normal text against its actual background for at least 4.5:1 contrast. In the light theme, `primary-foreground` on `primary` reaches 7.56:1 and `primary-ink` on `card` reaches 6.66:1.

## Typography

The app loads [Geist](src/app/layout.tsx) for headings and body text. Use weight and spacing to establish hierarchy. The theme reserves `JetBrains Mono` for monospace text.

- On the [guest menu](src/app/guest/menu/guest-menu-view.tsx), `headline` describes the page heading and `title` describes dish names and prices. Keep prices on one line with equal-width digits (`tabular-nums`) for comparison.
- Use `text-xs` (0.75rem) as the minimum for on-screen captions, status labels and dish descriptions. Dish descriptions stop at two lines. Use `text-base` for menu categories and a single `h1` for each workspace page (`text-xl`, rising to `text-2xl` at `sm`).

## Layout

**Guest menu.** Center a single column up to 32rem wide with 1rem of padding on each side. The header sticks to the top. Once a diner selects an item, bottom padding grows from 2rem to 10rem so the last dish can scroll above the order controls.

**Staff workspace.** The top bar is 3.5rem tall. At `md` (48rem) and above, the [sidebar](src/app/manage/_components/sidebar.tsx) stays fixed on the left, expanding to 18rem or collapsing to 90px. Below that breakpoint, the menu button opens a `Sheet` from the left. The active link uses `secondary` and other links use `ghost`.

**Login.** Center a two-panel card up to 67.5rem wide on the cream canvas, split into two equal columns at `lg` (64rem) and above. The left column is a full-bleed, edge-to-edge screen-print illustration of the service flow with no text overlay; below `lg`, only the form panel remains, capped at 35rem. The form column stays at 23.75rem inside the panel.

**Owner dashboard.** Use a single-row period toolbar instead of a card. Stack revenue and live service counts on small screens and split them into a 3:2 card row from `lg`, expanding to 8:4 at `xl`. Stack daily revenue and top dishes charts from one column to 2:1 at `xl`. Chart axes use `muted-foreground` and grid lines use `border` so they follow the theme.

## Elevation & Depth

Backgrounds and borders group content. Dish cards sit flat, while a standard `Card` casts a light shadow (`shadow-sm`). A fine border separates the sidebar from the workspace. A `Dialog` sits above an overlay with a stronger shadow (`shadow-lg`) and opens or closes in 200ms. The guest header uses a nearly opaque background and blurs content scrolling behind it.

## Shapes

The base radius is `lg`. Buttons and inputs use slightly tighter `md` corners. Dish cards pair an `xl` outer frame with an `lg` image inside. Fully rounded ends distinguish a short `Badge` from an action button.

## Components

### Buttons and inputs

[Button](src/components/ui/button.tsx) and [Input](src/components/ui/input.tsx) share a default height. Both show a 2px keyboard focus ring with a 2px offset and drop to 50% opacity when disabled.

- The primary button uses `default`. Its background drops to 90% opacity on hover. `secondary` has a quieter fill, `outline` keeps a visible border, and `ghost` gains a background on hover. `link` adds an underline on hover.
- Inputs use the `input` border, page background, and `muted-foreground` placeholder. Entered text is 1rem on small screens and 0.875rem from `md` upward.

### Content cards and dish cards

[Card](src/components/ui/card.tsx) gives the header 1.5rem of padding. The content and footer omit top padding to avoid doubling the gap between sections.

[MenuDishCard](src/app/guest/menu/_components/menu-dish-card.tsx) places a square photo on the left, 0.75rem from the text. The photo fills a 6rem frame that grows to 7rem at `sm` (40rem). Long names wrap and the price stays intact. Option chips and quantity controls have a minimum 44px touch target. The minus button and count appear after selection. Diners add notes on each cart line. Unavailable dishes keep their text contrast and use a grayscale photo with “Tạm hết” (sold out) or “Tạm khóa” (ordering paused).

### Login and report charts

[LoginCard](src/app/(public)/(auth)/login/_components/login-card.tsx) fills the entire left column with a static illustration (`public/images/login-service-illustration.jpg`) of the service flow, cropped with `object-cover`. The illustration contains no readable text and carries descriptive alt text. The form uses 3rem inputs, a 44px password visibility button, and an inline `role="alert"` error box. Never imply that the illustration contains live data.

[DashboardView](src/app/manage/dashboard/dashboard-view.tsx) labels the revenue total as confirmed payments only and reports abandoned tables separately. Reconciliation cards name the exception (underpaid, overpaid, unpaid) and never count abandoned checks as revenue. [RevenueCharts](src/app/manage/dashboard/_components/revenue-charts.tsx) and [DishRankingCharts](src/app/manage/dashboard/_components/dish-ranking-charts.tsx) use 44px segmented `ToggleGroup` controls with plain Vietnamese labels ("Vùng", "Đường", "Cột", "Tròn") rather than technical chart names. Each chart provides a screen-reader summary, and compact layouts fit the chart width without an inner horizontal scroll.

### Management tables and cashier shifts

CRUD tables in Món ăn, Bàn and Tài khoản use a wrapping toolbar: a search input with a visible icon and `aria-label`, status/role filters, and 44px action buttons. Do not add row checkboxes unless a bulk action consumes the selection. Wide tables scroll horizontally inside the table container on phones; the page itself must not scroll sideways. Hide pagination when there is only one page and keep footer controls at 44px.

Forms and sheets use 44px close buttons and `Alert` for server errors. `Combobox` forwards `id`, `aria-invalid` and `aria-describedby` from `FormControl`, so every label must resolve to the combobox button. Cashier shift metrics and the close-shift dialog use the same focus, error and 44px control rules.

## Do's and Don'ts

- **Do** check cards with long Vietnamese names, large prices, and unavailable items in both themes.
- **Do** base new variants on Seatly’s customized components in `src/components/ui`.
- **Don't** apply the font or palette from the `components.json` preset over the current theme.
- **Don't** rely on color alone to distinguish unavailable, ready, and served items.
