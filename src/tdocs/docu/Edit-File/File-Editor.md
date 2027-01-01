# File Editor

## Open a file

Select a regular file or macro in Files to open it in the Edit File tab. The
tab keeps the same path header and close button for both editor types. The tab
can also be opened without a selected file; in that case it prompts you to
choose one from Files. Closing the editor clears the selection and shows that
prompt. Selecting another item opens it in the appropriate editor.

## Edit and play a macro

A macro opens in the macro editor instead of the text outline editor. Change
the macro name, add inputs, and arrange its actions there; edits are saved to
the macro file in the file tree. The file name follows the macro name, and a
name already used in the same folder prevents the rename. Use **Play** in the
editor or the macro's Files action menu. If the macro has inputs, enter their
values before it runs. While it plays, the app is locked except for the
floating **Stop** control.

If a macro file's contents are invalid, TDocs preserves them and displays an
error instead of opening the text editor. Choose **Convert to text file** to
permanently change its type; the original contents are kept exactly and can
then be edited as a regular file.

## Edit the outline

File content is displayed as one editable line per item. Leading tab characters
in the saved text set the item's nesting level; each line's text is edited in
its own text field. The editor preserves this tab-indented text format when it
writes changes back to the file.

- **Enter** splits the current line at the cursor. The new line keeps the
	current line's indentation.
- **Backspace** at the start of a line joins its text to the previous line,
	retaining the previous line's indentation.
- **Delete** at the end of a line joins the next line's text to it, retaining
	the current line's indentation.
- **Tab** indents the current line, but not beyond one level deeper than the
	previous line. The first line cannot be indented.
- **Shift+Tab** outdents the current line, stopping at the root level.

Text edits and these keyboard operations are written back to the file as they
happen. The file is stored with the rest of TDocs' data in the current
browser's local storage.

## Outline controls

Move the pointer over a line's left gutter or click or focus the line to show
its copy and trash controls. Copy inserts only that line's text onto the
clipboard. Trash asks for confirmation before deleting the line. Click
**DELETE** to confirm, or click outside, press **Escape**, or move away to
cancel. Descendants move up to preserve the outline hierarchy: direct children
take the deleted line's indentation, while deeper descendants keep their
relative nesting.

Move the pointer over the space between outline lines, or click or focus that
gap, to show insertion controls. Use the plus button to insert a blank line at
the gap's indentation. When clipboard text is available, use the paste button
to insert one line per pasted line; leading tabs add to the gap's indentation.
The editor preserves pasted text, including blank lines. Clipboard access may
be restricted by the browser, in which case the paste button is hidden. The
Use the globe button in an insertion gap to add a link bullet. Enter a URL and
name, then choose OK. HTTP(S) links can use automatic naming; other protocol
links require a title you enter manually. JavaScript, data, and VBScript links
are not allowed.

When a line contains only one Markdown link, the editor shows the link name
instead of the Markdown and opens the URL in a new tab. HTTPS links are blue,
HTTP links are yellow, and links using another safe protocol are gray. The
line's bullet marker uses the same color. Lines with a link plus surrounding
text remain ordinary text.

Move the pointer over a standalone link line or click or focus it to show
controls, including a pencil button. Use the pencil to edit the link's name
and URL without changing its position. Cancel leaves the link unchanged.

Use **F6** from a line's text field to focus the following insertion gap, and
**Shift+F6** to return to that line's controls. **Tab** and **Shift+Tab** in a
text field continue to indent and outdent the line.