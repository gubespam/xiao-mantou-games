# Goal
Implement the Folder Investigation feature in the Files directory-navigation view.

# Current State
The Files tab currently supports browsing, creating, renaming, moving, deleting, exploding, and trashing items. It has no investigation view or recursive folder-collapse operation.

# Next Step
Add a three-dot "Investigate" folder action, a temporary flat descendant-item view with back navigation, and a confirmed recursive flatten/collapse control.

# Milestones
- √ Add flat descendant discovery and recursive collapse helpers to the file-system service.
- √ Add the Folder Investigation view and state to FilesPage.
- √ Add the folder action menu entry and collapse confirmation.
- √ Add focused helper tests and update Files documentation.
- √ Run targeted tests and the production build.

# New Learnings
- Collapse numbering reserves existing direct file and web-link names before
  numbering descendant duplicates; matching is case-insensitive.
