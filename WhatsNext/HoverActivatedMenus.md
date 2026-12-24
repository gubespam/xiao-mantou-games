# Hover-Activated Outline Menus

Add hover, click, and keyboard-focus activated controls to the indented outline editor in TDocs. These controls apply only to Outline Lines and Insertion Gaps, not to Files rows or other TDocs screens.

## Activation

- A mouse pointer over the left gutter/bullet area of an Outline Line shows that line's controls.
- A mouse pointer over an Insertion Gap shows the gap controls.
- A mouse pointer over the text area itself does not show controls.
- Clicking or keyboard-focusing a line or gap reveals the same controls.
- Controls remain visible while the activation area has hover or focus.
- Controls return to their hidden state when the activation area loses both hover and focus.
- Controls remain keyboard-accessible. Revealing controls must not interrupt normal text editing.

## Line Controls

When an Outline Line is activated, replace its bullet in the left gutter with:

- A copy icon.
- A red trash icon.

Generate the icons as SVG assets.

### Copy

Copy only the activated line's text:

- Do not copy its indentation.
- Do not copy descendants.
- Do not show a toast or other visible success message.

### Trash

Clicking the trash icon does not delete the line immediately.

1. Replace both line icons in the gutter with one red DELETE button.
2. The DELETE button remains visible only while the line or confirmation controls retain hover or focus.
3. Clicking outside, pressing Escape, or moving away cancels the confirmation.
4. Clicking DELETE deletes only the activated line.

Deleting a line preserves and repositions its descendants:

- A direct child moves to the deleted line's indentation.
- A deeper descendant retains its hierarchy relative to the direct child.
- The descendants replace the deleted line in its original position.
- A root line's children become root lines.
- A following sibling remains at its original position and indentation.

For example, deleting `B` in `A > B > C > D` replaces `B` with `C`, while `D` remains a descendant of `C` and `A` becomes `C`'s parent. Deleting a root line promotes its direct children to root lines.

## Gap Controls

Inserting a new line uses an Insertion Gap between, before, or after Outline Lines.

An activated gap shows:

- A plus icon.
- A paste icon.
- A disabled, grayed-out globe icon labeled "insert link (coming soon)".

Generate the icons as SVG assets.

### Paste

Hide the paste icon unless readable text is available from the clipboard.

If clipboard access is denied or unavailable, hide the paste icon and fail silently.

Pasted text is inserted as one or more new sibling lines:

- Split the text at newline characters, creating one new line per resulting segment.
- Preserve each line's pasted text.
- Convert leading tab characters to indentation.
- Add the pasted indentation to the gap indentation.
- If the gap follows a parent but precedes a deeper line, insertion behavior is determined by the gap's indentation rather than creating a parent/child relationship implicitly.
- Pasted text with no tabs is inserted at the gap indentation.

### Plus

Insert a new blank sibling line at the gap:

- Before the first line, use the first line's indentation.
- After the last line, use the preceding line's indentation.
- Between lines, use the preceding line's indentation.

## Globe Placeholder

The globe icon is always visible in the gap menu but disabled and grayed out.

- Label: "insert link (coming soon)"
- It must not perform an action.
