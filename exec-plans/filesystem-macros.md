# Goal
Remove the Macros tab and make macros typed items in the file tree, with safe legacy migration and integrated creation, recording, editing, and playback.

# Current State
The implementation is complete. Macro nodes, one-time migration, Files/Edit integration, focused tests, and user-facing documentation are in place. Test suite, production build, browser smoke checks, and diff whitespace checks passed. Existing unrelated `WhatsNext/` changes remain untouched.

# Next Step
No implementation steps remain.

# Milestones
- √ Read repository guidance and inspect existing filesystem, macro editor, and storage behavior
- √ Add typed macro node operations and safe, idempotent legacy migration
- √ Replace the Macros tab with Files and Edit File macro workflows
- √ Update related user documentation and the new-feature catalogue
- √ Run tests and production build; inspect the final diff

# New Learnings
- Existing project test command only discovers top-level `src/tdocs/*.test.js`; keep new migration tests in that directory.
- Macro node renames from both the file list and editor must update the JSON `name` field as well as the node name.
- Macro name conflicts must be checked by the filesystem update operation as well as by the editor UI.
- Keep the pre-existing `WhatsNext/` changes untouched.
