# TDocs Link Bullets — Implementation Spec

## Goal

Enable the globe control in the TDocs outline editor to insert a clickable
link as a new bullet.

## User flow

1. The globe control is enabled at each active outline insertion gap.
2. Clicking it opens the web link editor with fields for a URL and a name.
3. Cancel closes the editor without changing the outline.
4. OK inserts one new bullet at the active insertion gap.

## Link representation and display

- Store each link bullet using Markdown link syntax: `[name](URL)`.
- A link bullet contains only that one link; do not add other text to the
  bullet.
- Render the link as a clickable link showing only its name. Keep the URL in
  the stored Markdown rather than displaying it in the outline.
- Clicking the link opens it in a new tab.

## Protocols and colors

- Do not restrict links to HTTP or HTTPS. Accept links using any protocol
  scheme.
- Color both the link text and its bullet marker according to its URL:
  - `https://`: blue
  - `http://`: yellow
  - Any other protocol: gray

## Acceptance criteria

- The globe control is enabled and opens the editor from an insertion gap.
- Cancel leaves the outline unchanged.
- Confirming a URL and name inserts exactly one Markdown link bullet at the
  active gap, with no extra text.
- The rendered bullet displays only the name and opens the URL in a new tab.
- HTTPS, HTTP, and other protocol links receive the specified colors.
- Links with non-HTTP(S) protocols are accepted and rendered gray.
