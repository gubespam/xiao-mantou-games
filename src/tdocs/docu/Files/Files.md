# Files

## Browse

The Files tab shows the current directory path and its items, sorted by name.
Select a folder to open it. Use the back arrow to go to its parent; it is
disabled at the root (`/`). Select a regular file or a macro to open it in
[Edit File](../Edit-File/File-Editor.md). Macro files use a circle-and-play
icon and are stored as typed items in the file tree.

## Create and rename

Use the plus button to choose **File** or **Folder**, then enter a name. Choose
**Macro…** to open the **Create empty** and **Record** options. Both ask for a
macro name and create the macro in the current directory. An empty macro opens
in Edit File immediately. A recording is saved as a macro file in that
directory when you stop and save; canceling recording creates no file.

Names must not be blank and must be unique within the current directory,
ignoring letter case. The same validation applies when renaming. A macro's
file name stays synchronized with its name in the macro editor. A conflict
prevents the rename. These checks apply within one directory; they do not
prevent the same name from appearing elsewhere in the tree.

Existing macros are migrated into a root `/macros` folder the first time TDocs
loads them. If an imported name conflicts, TDocs preserves both items by
numbering the imported macro name. If a non-folder item already uses the root
name `macros`, TDocs reports the conflict and keeps the old macro data so it can
be migrated after the conflict is resolved.

## Item actions

Open an item's action menu for the actions available to that type:

- **Move to...** opens a directory picker. Select a destination and confirm.
	Moving to the item's current directory makes no change. A folder cannot be
	moved into itself or one of its descendants.
- **Explode** is available for folders. After confirmation, it moves the
	folder's immediate children into the current directory and permanently
	removes the folder.
- **Investigate** temporarily opens a flat view of every file and web link in
	the folder and its descendants, sorted by name. Use the back arrow to return
	to the exact directory where you started. Open a file to edit it or a web
	link to open it in a new tab. If there are no files or links, the view says
	`No diamonds to mine.`
- In an investigation, use the bottom collapse control to move all descendant
	files and web links into the investigated folder and permanently delete all
	descendant folders. The investigated folder remains. Duplicate names are
	numbered (for example, `report (2).pdf` and `Documentation (2)`).
- **Download** is available for files and downloads their text content as a
	plain-text file.
- **Play** is available for macro files. Macros can also be played from their
	editor in Edit File.
- **Delete** is available for files. **Delete Forevermore** permanently
	removes the file after confirmation. **To Trash...** instead moves it to a
	selected trash can and records its original folder and deletion time. At
	least one trash can must exist to complete this action; create one from the
	[Trashes](../Trashes/Trash-Cans.md) tab first.

After actions such as moving, deleting, or exploding, the current directory
shows a status message describing the result. Navigating to another directory
clears that message.