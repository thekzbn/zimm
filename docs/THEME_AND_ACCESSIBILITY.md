# Theme, Typography, and Accessibility Guide

## 1. The `numb` Brand Palette

The palette name is **`numb`** (all lowercase). Its core brand colors are:

| Name | Hex Code | Role |
| :--- | :---: | :--- |
| **Brown Derby** | `#4a1815` | Dark accent, active borders, secondary text |
| **Falu Red** | `#821917` | Primary brand accent, button backgrounds |
| **Tamarillo** | `#a61b19` | Hover states, focus rings, status indicators |
| **Zeus** | `#211914` | Primary dark text, deep backgrounds |

---

## 2. Documented Neutral Colors

In addition to the supplied brand colors, the following neutral tokens are formally documented:

### Light Mode Neutrals
- **Background Primary (`#fbf8f7`):** Warm off-white page background.
- **Background Secondary (`#f3ece8`):** Subtle tinted container background.
- **Background Elevated (`#ffffff`):** Pure white for modals and 9x9 cells.
- **Selection Highlight (`#fadcdb`):** Selected cell highlight tint.
- **Muted Text (`#5e423e`):** Secondary labels, subtitles, and timers (verified >= 4.5:1 on light surfaces).
- **Border Subtle (`#dfd2cd`):** Soft cell separators and flat 1px section dividers.

### Dark Mode Neutrals
- **Background Primary (`#140f0d`):** Deep warm obsidian canvas.
- **Background Secondary (`#211914`):** Container background (Zeus).
- **Background Elevated (`#2a201b`):** Elevated card surfaces.
- **Text Primary (`#fbf8f7`):** High contrast white-warm text.
- **Muted Text (`#af9994`):** Subtitle text and status metrics.
- **Border Subtle (`#3d2e29`):** Dark grid cell dividers.

---

## 3. Typography Setup

Inter is loaded via the official stylesheet in the document head:
```html
<link rel="preconnect" href="https://rsms.me/">
<link rel="stylesheet" href="https://rsms.me/inter/inter.css">
```

Applied in CSS:
```css
:root {
  font-family: Inter, sans-serif;
  font-feature-settings: 'liga' 1, 'calt' 1;
}

@supports (font-variation-settings: normal) {
  :root {
    font-family: InterVariable, sans-serif;
  }
}
```

---

## 4. Accessibility and WCAG AA Compliance

- **Contrast Verification:** Verified by automated tests in [`tests/theme/themeContrast.test.ts`](../tests/theme/themeContrast.test.ts#L1-L55). Primary text, muted text, error alerts, given digits, and action buttons exceed the WCAG AA requirement of **4.5:1** contrast against their respective backgrounds in both light and dark modes.
- **Constrained Type Scale:** Four prose sizes (`0.75rem`, `0.875rem`, `1rem`, `1.25rem`) plus two board-functional digit sizes (`1.5rem` cell digit, `0.625rem` pencil note).
- **Keyboard Navigation & Focus Trapping:** Full Arrow, `WASD`, and `HJKL` grid navigation (with direct `tabIndex={0}` grid entry), numerical keys `1-9`, `Shift+1-9` for direct candidate note entry, `Space` or `N` for toggling notes mode, `Delete`/`Backspace` for clearing active or selected cells, `U` or `Ctrl+Z`/`Cmd+Z` for undo, `H` for requesting staged hints, and `Escape` for clearing multi-selection, exiting paint mode, or closing modal dialogs with focus trapping.
- **Multi-Selection & Keypad Indicators:** Multi-selected cells use a flat `1px` `borderAccent` outline with `bgHighlight` tint (zero box shadows or glassmorphism). Keypad buttons display `tabular-nums` `--text-xs` remaining-digit counters and dim when all 9 valid instances are placed; active paint-mode brushes invert to `brandPrimary`.
- **Solo Score & Personal Records States:** `SoloResultModal` renders the focal score in `tabular-nums` with a flat `1px`-bordered breakdown and a subtle personal-best reveal (`zimm-solo-reveal`) using `--ease-snap` (`cubic-bezier(0.57, -0.01, 0.21, 0.89)`), which collapses under `prefers-reduced-motion: reduce`. The Solo records panel uses flat `1px` borders, highlights the active difficulty tier with `bgHighlight` and a `2px` `brandPrimary` left border, and preserves explicit empty (`recordsEmpty`) and storage-error (`role="status"`) states.
- **Reduced Motion:** `prefers-reduced-motion: reduce` collapses transition durations globally in `src/index.css`.
- **Focus Visibility:** All interactive controls apply `:focus-visible` high-contrast outlines (`2px solid #a61b19`) via `src/index.css`.
- **Responsive Play Area:** Uses a `chess.com`-inspired persistent left sidebar on viewports `>= 860px` (collapsing to a compact top bar on mobile) and a two-column workspace (`zimm-workspace`) on viewports `>= 820px` with a 3x3 digit pad so touch targets remain >= 44px even on narrow viewports.
- **ARIA Grid Semantics:** The 9x9 grid implements `role="grid"` with individual buttons as `role="gridcell"`, `aria-selected`, and descriptive screen-reader coordinates including active pencil notes.
