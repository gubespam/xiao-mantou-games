# settings
- NEW notifications >
- pinned >
- tabs
  - reorder/select default tab
    - just like in the macro editor, there are reorderable blocks with radio buttons, but no "add" button 
    - items contain:
      - "files"
      - "trashes"
      - "edit" 
      - "settings" 
- users
  - list of users
    - if empty show "set up tDocs"
  - "add user" button
- your settings (do not implement yet)
  - list of your settings
    - if empty show some gray text saying "no items"
  - "add setting" button

# NEW notifications

## onscreen
- list of notifications
  - [dismiss] content
    - when clickig dissmiss add an item to local storage:
`{content}=dismissed
- buttons:
  - reset to seen none of it
  - clear all

## inside
- local storage items saying that certain things have been dismissed

# set up tdocs screen
- page with one button: "set up tdocs" which adds a user

# user creation/deletion
(items are reorderable)
(items are stored in local storage)
- creation
  1. show window 
    - textbox for entering username
    - cancel button
    - add user button
  2. makes the user
- deletion
  1. show window 
    - cancel button
    - delete button
      - red on hovor
  2. deletes the user

# pinned
- have a system to pin/unpin any files
- pinned tab 
  - has shortcuts to pinned items and includes unpin button
  - only shown when at least 1 pinned item exists
- unpin on delete 