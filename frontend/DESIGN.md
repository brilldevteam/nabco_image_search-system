# NABCO design system

One light app surface, a dark sticky header, an ink primary button, and lime used only as a highlight.
Font is Inter (JetBrains Mono for SKUs and codes). All tokens and shared classes live in
`src/styles/globals.css`. Page-specific layout goes in a CSS Module next to the page.

## Rules

1. Colors come from tokens. Never hard-code hex values for surfaces, text, borders or status colors.
2. One primary action per view, as `ui-btn ui-btn-primary` (ink, not lime). Everything else is
   `ui-btn` (secondary) or `ui-btn ui-btn-ghost`.
3. Lime (`--accent`) is a highlight: the header's active underline, selected states, small marks.
   Never use it as text on white. Use `--brand` for brand-colored text and links.
4. Every screen uses `<Page>` (`src/components/Page.tsx`) for width, padding and the title row.
5. Icons are Material Symbols: `<span className="material-symbols-outlined" aria-hidden="true">add</span>`.
   No emoji in the UI.
6. Copy is sentence case, plain, with no exclamation marks. Errors say what failed and what to do.
7. Every list or table has a loading skeleton (`ui-skeleton`), an empty state (`ui-empty`) and an
   error state (`ui-alert ui-alert-danger`).
8. Numbers use tabular figures (`ui-num` in tables). Money is `QAR 1,234.50`.
9. Interactive elements show hover, focus (global `:focus-visible` ring) and pressed feedback.
   Honor `prefers-reduced-motion`.
10. Layouts work from 360px wide. Tables scroll inside `ui-table-wrap`.

## Tokens

| Group    | Tokens |
| -------- | ------ |
| Surfaces | `--bg` page, `--surface` cards, `--surface-2` subtle, `--surface-3` inset/hover |
| Lines    | `--line`, `--line-strong` |
| Text     | `--text`, `--text-2`, `--muted`, `--faint` |
| Action   | `--ink`, `--ink-hover`, `--on-ink` |
| Brand    | `--brand` (text), `--brand-soft`, `--brand-line`, `--accent` (fill), `--accent-ink` |
| Status   | `--success`, `--warning`, `--danger`, `--info`, each with `-bg` and `-line` |
| Shape    | `--r-sm` 8, `--r-md` 10, `--r-lg` 14, `--r-xl` 18; `--shadow-sm/md/lg`; `--ring` |
| Layout   | `--header-h` 60px, `--page-max` 1320px, `--page-pad` |

The header (`Navigation.module.css`) re-declares the surface and text tokens as dark values for
itself only.

## Primitives (global classes)

- Layout: `ui-page`, `ui-container`, `ui-container-narrow`, `ui-page-header`, `ui-title`,
  `ui-subtitle`, `ui-eyebrow`, `ui-actions`, `ui-section-title`
- Surfaces: `ui-card`, `ui-card-pad`, `ui-card-hover`, `ui-stat` (`ui-stat-label`, `ui-stat-value`, `ui-stat-note`)
- Buttons: `ui-btn` + `ui-btn-primary | ui-btn-accent | ui-btn-ghost | ui-btn-danger`, sizes `ui-btn-sm`,
  `ui-btn-icon`; text links `ui-link`
- Forms: `ui-field`, `ui-label`, `ui-hint`, `ui-error`, `ui-input`, `ui-select`, `ui-textarea`,
  `ui-check`, `ui-input-wrap` (leading icon)
- Feedback: `ui-badge` (+ `-success | -warning | -danger | -info | -brand`), `ui-alert` (+ same
  variants), `ui-empty`, `ui-skeleton`, `ui-kbd`
- Data: `ui-table-wrap` > `ui-table`, `ui-num`, `ui-mono`, `ui-tabs` > `ui-tab`, `ui-chip`
- Utility: `ui-sr-only`

## Shared components

- `Page` for the page frame and header
- `Modal` for dialogs (focus trap, Escape, scroll lock)
- `Navigation` for the global header
