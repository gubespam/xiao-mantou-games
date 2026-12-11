# Pinned Files
This is a system to pin and unpiin files.
On the Files tab, each file can be pinned or unpinned via a toggle menu item (three dots menu for each file).

## Data Model
The list of pinned files should be maintained in local storage separately from the file system itself.
Don't store the flag on individual files.

## Pinned Tab
A new system UI tab. It lists all of the files that are currently pinned.
Users can unpin one or more files. When they do so, the files disappear from the list.
When there are no pinned files currently, this tab should be hidden.
When a pinned item is deleted or moved to trash, it is removed from the pinned list.
Restoring a file from trash does NOT re-pin it.
