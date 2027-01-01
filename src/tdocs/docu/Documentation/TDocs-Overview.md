# TDocs Overview

TDocs is the file and folder workspace in Xiao Mantou Games. Its tabs provide
file browsing and editing, trash-can recovery, saved Smart Folder searches, and
this navigable documentation. Settings includes user management and the
remaining settings sections. Start at the
[documentation contents](../Main.md).

## Tabs

- [Files](../Files/Files.md) browses the directory tree and provides actions
	for files, macros, and folders.
- [Edit File](../Edit-File/File-Editor.md) edits a file selected from Files or
	from a Smart Folder result.
- [Trashes](../Trashes/Trash-Cans.md) stores items moved from Files and provides
	restore, permanent deletion, and per-can settings.
- [Smart Folders](../Smart-Folders/Smart-Folders.md) saves criteria-based views
	of the current file tree.
- **Documentation** renders the published Markdown guides. Use Contents to
	return to the index; selecting a guide updates the `doc` URL parameter, so
	browser Back and Forward move between documentation pages.
- **Settings** provides New Feature Notifications, tab preferences, and Users.
	“Your Tabs” remains deferred.

## Users and Settings

The Users section lists usernames alphabetically. Add users with the plus
button, edit a name directly, and choose the current user with its radio
control. Switching users asks for confirmation and reloads the current route
with that user's complete TDocs data. Renaming a user migrates their scoped
storage keys; if the renamed user was current, TDocs reloads using the new
name. Deleting a user requires typing the exact lowercase word `delete`.
Deleting the current user selects another remaining user before reloading, and
the final user cannot be deleted.

New Feature Notifications lists newly delivered TDocs features, including
Settings, multiple-user support, and Tab Preferences. Dismiss a feature
individually or dismiss all visible features; dismissed notifications are stored
separately for each user. New users start with all features in the current
catalogue marked as dismissed. The static feature catalogue is maintained in
`newFeatures.json`, as required by the Settings specification.

Select a tab in the tab bar to change views. The active tab is represented by
the `tab` URL query parameter. An explicit valid `tab` link takes precedence.
On a fresh root TDocs load with no explicit tab, TDocs opens the default tab
selected in Settings. In Settings, drag a tab row to change tab order and use
its radio button to choose the default. These preferences are stored separately
for each TDocs user. Invalid, removed, or disabled tab IDs fall back to a valid
available tab.

## URL state

The `path` query parameter stores the current Files folder as slash-separated
folder names. The `trash` parameter stores the selected trash-can ID. These
values make the Files location and selected can part of the page URL. The file
currently open in Edit File is different: it is held in page state, not in the
URL. Reloading the page clears that selection, though saved file contents
remain in the file tree. Older links using `tab=macros` are redirected to Files.

The selected documentation page is stored in the `doc` query parameter as a
path relative to the documentation folder without the `.md` suffix. Without a
valid `doc` value, the Documentation tab shows the contents page. Write guide
links as relative `.md` links from the Markdown file containing the link, and
add new published guides to the contents page and the application registry.
Editorial planning files are not published pages.

## Local data

TDocs reads and writes the file tree, trash cans, Smart Folders, and trash
automation's last-run timestamp in browser `localStorage`. Macro files are
stored in the file tree. Existing per-user macro data is migrated from its
legacy storage key the first time TDocs loads it. The initial **Default User**
receives existing TDocs values through a one-time migration; the global users
registry and current-user pointer remain outside the per-user namespace.
Deleting a user removes their scoped TDocs values. This data belongs to the
current browser profile and site storage. It is not a cloud sync or a backup;
clearing that browser storage can remove it.