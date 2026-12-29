# TDocs Link Bullets — Implementation Spec

## Goal

Enable the globe control in the TDocs outline editor to insert a clickable
link as a new bullet, and provide a pencil action to edit existing link
bullets.

## User flow

1. The globe control is enabled at each active outline insertion gap.
2. Clicking it opens the web link editor with fields for a URL and a name.
3. Cancel closes the editor without changing the outline.
4. OK inserts one new bullet at the active insertion gap.
5. When the current line is a standalone link bullet, its existing line
   controls include a pencil action using the same hover and focus behavior as
   the other line controls.
6. Clicking the pencil opens the web link editor with the link's name and URL
   prefilled. Automatic naming is off while editing.
7. Cancel closes the editor without changing the link bullet.
8. OK updates the existing bullet in place.

## Link representation and display

- Store each link bullet using Markdown link syntax: `[name](URL)`.
- A link bullet contains only that one link; do not add other text to the
  bullet.
- Treat a line as a link bullet only when the entire line is one Markdown link
  in that form. Show the pencil action only for these standalone link bullets.
- Render the link as a clickable link showing only its name. Keep the URL in
  the stored Markdown rather than displaying it in the outline.
- Clicking the link opens it in a new tab.

## Protocols and colors

- Accept links using any protocol scheme, including schemes other than HTTP
  and HTTPS. For non-HTTP(S) links, require a manually entered name; automatic
  title lookup applies only to HTTP(S) links.
- Reject executable or active-content schemes, including `javascript:`,
  `data:`, and `vbscript:`. Reject these in the link editor. Also refuse to render a link line as a link when it has a forbidden protocol; if it has one of these, just show the line as text instead of a clickable link.
- Color both the link text and its bullet marker according to its URL:
  - `https://`: blue
  - `http://`: yellow
  - Any other accepted protocol: gray

## Acceptance criteria

- The globe control is enabled and opens the editor from an insertion gap.
- Cancel leaves the outline unchanged.
- Confirming a URL and name inserts exactly one Markdown link bullet at the
  active gap, with no extra text.
- The rendered bullet displays only the name and opens the URL in a new tab.
- A standalone link bullet shows a pencil action with the same hover and focus
  behavior as the other line controls.
- The edit dialog is prefilled with the link's name and URL, does not
  automatically replace the name, and updates the same bullet on confirmation.
- Canceling link edits leaves the stored bullet unchanged.
- Lines containing a link alongside other text do not show the pencil action.
- HTTPS, HTTP, and other protocol links receive the specified colors.
- Safe non-HTTP(S) links are accepted and rendered gray; executable or
  active-content schemes are rejected.
