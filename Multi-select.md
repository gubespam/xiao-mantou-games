Enable the user to do multi-select of items that are in lists on the smart folders and files tabs.
Scope: tabs named: Trashes, Files, Smart Folders

Multi-select allows user to select and then perform operations on multiple items at once.

When select mode is turned on:
- Trashes and Files
  - replace the 3-dot menu button on each item with a checkbox
- Smart Folders
  - replace the Edit and Delete buttons on each item with a checkbox

# Trashes tab
- Add these buttons to the right of the "Trash cans" title
  - Select
    - Switch to select mode when clicked
    - Hidden when in select mode
  - Done
    - Initially hidden; shown when in select mode
    - Exits select mode
  - Delete
    - Initially hidden; shown when at least one item selected
    - When clicked
      - If any of the selected trash cans is not empty, alert user that not all trash cans are empty
      - Otherwise, prompts user to confirm, then delete selected trash cans on confirmation
  - Empty
    - Initially hidden; shown when at least one item selected is not empty
    - When clicked, confirm with user, then empty selected trash cans on confirmation

# Files tab
- Add these buttons to the right of the current path bar
  - Select
    - Switch to select mode when clicked
    - Hidden when in select mode
  - Done
    - Initially hidden; shown when in select mode
    - Exits select mode
  - A 3-dot menu
    - Only shown when at least one item is selected
    - The items in the menu depend on what is selected:
      - when only files are selected, show:
        - move to...
        - delete
          - to trash...
          - forevermore
      - when only folders are selected, show:
        - move to...
      - in all other cases
        - move to...

# Smart folders tab
- Add these buttons to the left of the + button
  - Select
    - Switch to select mode when clicked
    - Hidden when in select mode
  - Done
    - Initially hidden; shown when in select mode
    - Exits select mode
  - Delete
    - Only shown when at least one item is selected
    - warns the user and then deletes all the selected smart folders

# Your workflow
- Use subagents
- Don't add new actions to the macros system
- Include new unit tests and verify they run successfully
- Confirm functionality with Playwright tests
- Don't update documentation, because this is a small feature
- Do add a "new feature" alert item
