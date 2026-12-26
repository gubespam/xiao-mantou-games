# Folder Investigation

## Entry
- Add an "Investigate" option to the existing three-dot menu for folder items in the Files directory-navigation view.
- Selecting "Investigate" temporarily replaces the existing Files navigation view with the investigation view.
- The investigation view must have a back arrow on the left. Selecting it returns to the exact Files navigation view and directory location that preceded the investigation.

## Top Bar
- Show the text `Investigation of {exact path}` next to the back arrow.
- Use the existing absolute display-path format, such as `/Folder/Subfolder`.

## Flat Item List
- Show all non-folder items in the investigated folder and every descendant folder.
- Include files and web links.
- Do not include folders.
- Sort items alphabetically by item name.
- For items with the same name, preserve their directory-tree traversal order.
- Do not show:
  - Three-dot menus
  - Selection checkboxes or select buttons
  - Location citations or folder paths
- Show for each item:
  - Its icon
  - Its file or link name
- Allow users to open items:
  - Files open in the existing file editor.
  - Web links open in a new browser tab.
- If the investigated folder and all descendants contain no files or web links, show `No diamonds to mine.`.

## Collapse Control
- Replace the existing bottom-row "+" button with a separate SVG collapse button.
- Use a horizontal line with a down arrow above it and an up arrow below it.
- Keep the control available in the investigation view, including when no items are found.
- Selecting the collapse control warns the user:
  - Title: `Explode all descendant folders in "{folder}"?`
  - Body: `All contents will move into this folder, and every descendant folder will be permanently deleted.`
- Require confirmation before proceeding.
- Confirming collapse recursively flattens the entire directory tree below the investigated folder:
  - Move all descendant files and web links into the investigated folder.
  - Permanently remove every descendant folder.
  - Keep the investigated folder itself.

## Duplicate Names
- Flattening must prevent sibling-name collisions inside the investigated folder.
- When files duplicate an existing name, preserve the file extension and append a number:
  - `report.pdf`
  - `report (2).pdf`
  - `report (3).pdf`
- Apply the same numbered suffix to duplicate web-link names:
  - `Documentation`
  - `Documentation (2)`
  - `Documentation (3)`