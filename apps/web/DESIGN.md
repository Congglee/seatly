---
name: Seatly
description: "The table order slip: cream paper, ink-black type, and honey-gold accents."
colors:
  background: "hsl(50 30% 96.0784%)"
  foreground: "hsl(0 0% 10.1961%)"
  card: "hsl(0 0% 100%)"
  primary: "hsl(40.2632 38% 60.7843%)"
  primary-foreground: "hsl(0 0% 100%)"
  secondary: "hsl(45 23.5294% 86.6667%)"
  secondary-foreground: "hsl(0 0% 10.1961%)"
  muted: "hsl(45 36.3636% 91.3725%)"
  muted-foreground: "hsl(40.8 13.2275% 37.0588%)"
  border: "hsl(49.5652 28.3951% 84.1176%)"
  input: "hsl(49.5652 28.3951% 84.1176%)"
  ring: "hsl(40.2632 38% 60.7843%)"
  destructive: "hsl(0 65.0794% 50.5882%)"
  dark-background: "hsl(60 5.2632% 7.451%)"
  dark-foreground: "hsl(50 30% 96.0784%)"
  dark-card: "hsl(60 3.4483% 11.3725%)"
  dark-primary: "hsl(40.274 45.9119% 68.8235%)"
  dark-primary-foreground: "hsl(60 5.2632% 7.451%)"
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

- **Honey gold** (`primary`) highlights primary buttons and dish prices. `accent` and `ring` share the hue but serve different purposes: interaction feedback and keyboard focus. In dark mode, the gold becomes lighter and button text turns dark.
- **Cream paper** (`background`) forms the page canvas. `card` and `popover` stand apart from it in white in light mode and warm gray in dark mode.
- **Ink black** (`foreground`) carries the main text in light mode. Use `muted-foreground` for descriptions and placeholders. `secondary` marks the current navigation item, while `muted` backs image frames.
- **Red** (`destructive`) signals a destructive action. An unavailable dish gets a status label rather than a red button.

**The Contrast Rule.** The palette records the current implementation. White text on the light theme’s solid `primary` has a contrast ratio of only 2.30:1. Check text against its actual background before reusing these pairings, especially for prices and button labels.

## Typography

The app loads [Geist](src/app/layout.tsx) for headings and body text. Use weight and spacing to establish hierarchy. The theme reserves `JetBrains Mono` for monospace text.

- On the [guest menu](src/app/guest/menu/guest-menu-view.tsx), `headline` describes the page heading and `title` describes dish names and prices. Keep prices on one line with equal-width digits (`tabular-nums`) for comparison.
- Dish descriptions use regular text (0.75rem) and stop at two lines. A default `Badge` uses the same size at a heavier weight. Button labels use medium weight to distinguish them from dish names.

## Layout

**Guest menu.** Center a single column up to 32rem wide with 1rem of padding on each side. The header sticks to the top. Once a diner selects an item, bottom padding grows from 2rem to 10rem so the last dish can scroll above the order controls.

**Staff workspace.** The top bar is 3.5rem tall. At `md` (48rem) and above, the [sidebar](src/app/manage/_components/sidebar.tsx) stays fixed on the left, expanding to 18rem or collapsing to 90px. Below that breakpoint, the menu button opens a `Sheet` from the left. The active link uses `secondary` and other links use `ghost`.

## Elevation & Depth

Backgrounds and borders group content. Dish cards sit flat, while a standard `Card` casts a light shadow (`shadow-sm`). The sidebar uses `shadow-md`. A `Dialog` sits above an overlay with a stronger shadow (`shadow-lg`) and opens or closes in 200ms. The guest header uses a nearly opaque background and blurs content scrolling behind it.

## Shapes

The base radius is `lg`. Buttons and inputs use slightly tighter `md` corners. Dish cards pair an `xl` outer frame with an `lg` image inside. Fully rounded ends distinguish a short `Badge` from an action button.

## Components

### Buttons and inputs

[Button](src/components/ui/button.tsx) and [Input](src/components/ui/input.tsx) share a default height. Both show a 2px keyboard focus ring with a 2px offset and drop to 50% opacity when disabled.

- The primary button uses `default`. Its background drops to 90% opacity on hover. `secondary` has a quieter fill, `outline` keeps a visible border, and `ghost` gains a background on hover. `link` adds an underline on hover.
- Inputs use the `input` border, page background, and `muted-foreground` placeholder. Entered text is 1rem on small screens and 0.875rem from `md` upward.

### Content cards and dish cards

[Card](src/components/ui/card.tsx) gives the header 1.5rem of padding. The content and footer omit top padding to avoid doubling the gap between sections.

[MenuDishCard](src/app/guest/menu/_components/menu-dish-card.tsx) places a square photo on the left, 0.75rem from the text. The photo fills a 6rem frame that grows to 7rem at `sm` (40rem). Long names truncate before they displace the price. Flat options render as inline toggle chips. Quantity controls sit below the price, with the minus button and count appearing after the dish is selected. Diners add notes directly on each line in the cart sheet, keeping the menu cards uncluttered. An unavailable dish uses a grayscale photo, a dimmed card, and the label “Tạm hết” (temporarily unavailable) over the image.

## Do's and Don'ts

- **Do** check cards with long Vietnamese names, large prices, and unavailable items in both themes.
- **Do** base new variants on Seatly’s customized components in `src/components/ui`.
- **Don't** apply the font or palette from the `components.json` preset over the current theme.
- **Don't** rely on color alone to distinguish unavailable, ready, and served items.
