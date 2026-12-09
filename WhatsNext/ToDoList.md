# Settings Tab
Create a new tab that allows the user to change the following settings.
This is only a list. Details about each settings are included in later sections of this document.
- "New Feature Notifications"
- "Pinned Files"
- "Tabs"
- "Users" <<<< TODO add details for this
  - list of users
    - if empty show "set up tDocs"
  - "add user" button
- "Your Tabs" (do not implement yet) <<<< TODO add details for this
  - list of your tabs
    - if empty show some gray text saying "no items"
  - "add tab" button

## View
The visual layout of the settings tab is one section per item above.

# New Feature Notifications
There is a hidden list of "new" features that is static to the application. That list should be defined in a separate JSON file.

This settings section only lists the subset of those "new" features that the user has not yet dismissed. Each item in this list has the name of the feature and a "Dismiss" button. When the user clicks this button, this item disappears and the feature is marked as dismissed.

At the bottom, there is a button to "Dismiss All".

## Data Model
Store the list of dismissed items in local storage. Each feature has a string feature key in the JSON file and the local storage dismiss list.

# Tabs
Allows the user to reorder the tabs of the application.
Show a list of the tab names, allowing the user to reorder them by dragging and dropping items.
Allows the user to choose which tab is the "default", meaning that the application switches to this tab on each fresh reload of the page.
One row per item. Each row has the following, left to right:
- a draggable area
- name of the tab
- radio button to mark default tab

# Users
This section shows a list of named users.
Each item has
- Name of user, which is an editable text box
- Radio button showing which user is the current one
- "Delete" button to remove the user; this is missing when there is only one user

List users alphabetically.

There should be a plus icon button to add a new user. Prompt for the username.

When the radio button selection is changed, the user is prompted with "Are you sure you want to switch to the user {username}?"

By default, there is a single default user called "Default User".

When "Delete" is clicked, user is prompted "Are you sure you want to delete user {username}? All files, settings and data for this user will be permanently deleted." User must type the full, exact word "delete" in a text box before the "Confirm Delete" button is enabled. Include a Cancel button.

For each user, there is a separate root local storage key prefix for all data related to TDocs. The key prefix is "todcs-u-{username}". You'll need to refactor the existing local storage of TDocs to accomodate this. Eliminate any duplicate or redundant "tdocs" piece in the local storage keys when doing the refactor.

Note that the list of users itself is global and not subject to the above per-user tdocs.

# pinned <<<< TODO add details for this
- have a system to pin/unpin any files
- pinned tab 
  - has shortcuts to pinned items and includes unpin button
  - only shown when at least 1 pinned item exists
- when a pinned item is deleted or moved to trash, it is removed from the pinned list