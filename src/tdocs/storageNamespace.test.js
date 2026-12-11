import assert from "node:assert/strict";
import test from "node:test";
import {
  DEFAULT_USER,
  CURRENT_USER_STORAGE_KEY,
  LEGACY_TDOCS_STORAGE_KEYS,
  USERS_STORAGE_KEY,
  USER_STORAGE_MIGRATION_KEY,
  addUserToStorage,
  deleteUserFromStorage,
  getUserStorageKey,
  initializeTDocsStorage,
  loadCurrentUserFromStorage,
  renameUserInStorage,
  setCurrentUserInStorage,
} from "./storageNamespace.js";
import {
  buildInitialTree,
  loadTreeFromStorage,
  saveTreeToStorage,
} from "./files/fileSystemService.js";
import { runTrashCanAutomation } from "./trashes/trashCanAutomation.js";
import {
  loadMacrosFromStorage,
  loadSmartFoldersFromStorage,
  loadTrashCansFromStorage,
  saveMacrosToStorage,
  saveSmartFoldersToStorage,
  saveTrashCansToStorage,
} from "./userDataStorage.js";

function createStorage(initialEntries = []) {
  const values = new Map(initialEntries);
  return {
    getItem(key) {
      return values.has(key) ? values.get(key) : null;
    },
    setItem(key, value) {
      values.set(key, String(value));
    },
    removeItem(key) {
      values.delete(key);
    },
    values,
  };
}

test("user storage keys use the required prefix and concise suffixes", () => {
  assert.equal(getUserStorageKey(DEFAULT_USER, "files"), "todcs-u-Default User-files");
  assert.equal(getUserStorageKey("Alice", "trash-cans"), "todcs-u-Alice-trash-cans");
});

test("initialization creates a global Default User registry", () => {
  const storage = createStorage();

  assert.deepEqual(initializeTDocsStorage(storage), [DEFAULT_USER]);
  assert.equal(storage.getItem(USERS_STORAGE_KEY), JSON.stringify([DEFAULT_USER]));
  assert.equal(storage.getItem(USER_STORAGE_MIGRATION_KEY), "complete");
});

test("initialization adds Default User to an existing global registry", () => {
  const storage = createStorage([[USERS_STORAGE_KEY, '["Morgan"]']]);

  assert.deepEqual(initializeTDocsStorage(storage), [DEFAULT_USER, "Morgan"]);
  assert.equal(
    storage.getItem(USERS_STORAGE_KEY),
    JSON.stringify([DEFAULT_USER, "Morgan"]),
  );
});

test("the current-user pointer is initialized and validated against the registry", () => {
  const storage = createStorage();
  const users = initializeTDocsStorage(storage);

  assert.equal(loadCurrentUserFromStorage(storage, users), DEFAULT_USER);
  assert.equal(storage.getItem(CURRENT_USER_STORAGE_KEY), DEFAULT_USER);
  assert.equal(addUserToStorage(storage, "Riley").success, true);
  assert.equal(setCurrentUserInStorage(storage, "Riley"), true);
  assert.equal(setCurrentUserInStorage(storage, "Missing User"), false);
  assert.equal(loadCurrentUserFromStorage(storage), "Riley");
  storage.setItem(CURRENT_USER_STORAGE_KEY, "Missing User");
  assert.equal(loadCurrentUserFromStorage(storage), DEFAULT_USER);
});

test("user creation rejects blank, padded, and duplicate names", () => {
  const storage = createStorage();
  initializeTDocsStorage(storage);

  assert.equal(addUserToStorage(storage, " ").success, false);
  assert.equal(addUserToStorage(storage, " Riley ").success, false);
  assert.equal(addUserToStorage(storage, "riley").success, true);
  assert.deepEqual(addUserToStorage(storage, "Riley"), {
    success: false,
    reason: "duplicate-username",
  });
});

test("renaming migrates scoped storage and the current-user pointer", () => {
  const storage = createStorage();
  initializeTDocsStorage(storage);
  addUserToStorage(storage, "Riley");
  setCurrentUserInStorage(storage, "Riley");
  storage.setItem(getUserStorageKey("Riley", "files"), '{"tree":true}');
  storage.setItem(getUserStorageKey("Riley", "trash-cans"), '[{"id":"can"}]');

  const result = renameUserInStorage(storage, "Riley", "Sam");

  assert.equal(result.success, true);
  assert.deepEqual(result.users, [DEFAULT_USER, "Sam"]);
  assert.equal(result.currentUser, "Sam");
  assert.equal(storage.getItem(CURRENT_USER_STORAGE_KEY), "Sam");
  assert.equal(storage.getItem(getUserStorageKey("Sam", "files")), '{"tree":true}');
  assert.equal(storage.getItem(getUserStorageKey("Sam", "trash-cans")), '[{"id":"can"}]');
  assert.equal(storage.getItem(getUserStorageKey("Riley", "files")), null);
});

test("rename conflicts and invalid names leave registry and source data intact", () => {
  const storage = createStorage();
  initializeTDocsStorage(storage);
  addUserToStorage(storage, "Riley");
  addUserToStorage(storage, "Sam");
  storage.setItem(getUserStorageKey("Riley", "files"), "source");
  storage.setItem(getUserStorageKey("Sam", "files"), "destination");
  storage.setItem(getUserStorageKey("Taylor", "files"), "orphan");

  assert.equal(renameUserInStorage(storage, "Riley", "Sam").reason, "duplicate-username");
  assert.equal(renameUserInStorage(storage, "Riley", "Taylor").reason, "storage-conflict");
  assert.equal(renameUserInStorage(storage, "Riley", "  ").reason, "invalid-username");
  assert.equal(storage.getItem(getUserStorageKey("Riley", "files")), "source");
  assert.equal(storage.getItem(getUserStorageKey("Taylor", "files")), "orphan");
});

test("renaming Default User does not recreate its old registry entry", () => {
  const storage = createStorage();
  initializeTDocsStorage(storage);

  assert.equal(renameUserInStorage(storage, DEFAULT_USER, "Personal").success, true);
  assert.deepEqual(initializeTDocsStorage(storage), ["Personal"]);
  storage.setItem(CURRENT_USER_STORAGE_KEY, "Missing User");
  assert.equal(loadCurrentUserFromStorage(storage), "Personal");
});

test("deletion removes only the target user's data and never removes the last user", () => {
  const storage = createStorage();
  initializeTDocsStorage(storage);
  addUserToStorage(storage, "Riley");
  setCurrentUserInStorage(storage, "Riley");
  storage.setItem(getUserStorageKey("Riley", "files"), "riley-data");
  storage.setItem(getUserStorageKey(DEFAULT_USER, "files"), "default-data");

  const deleted = deleteUserFromStorage(storage, "Riley");
  assert.equal(deleted.success, true);
  assert.deepEqual(deleted.users, [DEFAULT_USER]);
  assert.equal(deleted.currentUser, DEFAULT_USER);
  assert.equal(storage.getItem(CURRENT_USER_STORAGE_KEY), DEFAULT_USER);
  assert.equal(storage.getItem(getUserStorageKey("Riley", "files")), null);
  assert.equal(storage.getItem(getUserStorageKey(DEFAULT_USER, "files")), "default-data");
  assert.deepEqual(deleteUserFromStorage(storage, DEFAULT_USER), {
    success: false,
    reason: "last-user",
  });
});

test("legacy data migrates once without replacing scoped values or removing legacy data", () => {
  const storage = createStorage([
    [LEGACY_TDOCS_STORAGE_KEYS.files, '{"legacy":"tree"}'],
    [LEGACY_TDOCS_STORAGE_KEYS["trash-cans"], '[{"id":"legacy-trash"}]'],
    [LEGACY_TDOCS_STORAGE_KEYS["smart-folders"], '[{"id":"legacy-folder"}]'],
    [LEGACY_TDOCS_STORAGE_KEYS.macros, '[{"id":"legacy-macro"}]'],
    [LEGACY_TDOCS_STORAGE_KEYS["trash-cans-automation"], "123"],
    [getUserStorageKey(DEFAULT_USER, "files"), '{"scoped":"tree"}'],
  ]);

  initializeTDocsStorage(storage);

  assert.equal(
    storage.getItem(getUserStorageKey(DEFAULT_USER, "files")),
    '{"scoped":"tree"}',
  );
  assert.equal(
    storage.getItem(getUserStorageKey(DEFAULT_USER, "trash-cans")),
    '[{"id":"legacy-trash"}]',
  );
  assert.equal(
    storage.getItem(getUserStorageKey(DEFAULT_USER, "smart-folders")),
    '[{"id":"legacy-folder"}]',
  );
  assert.equal(
    storage.getItem(getUserStorageKey(DEFAULT_USER, "macros")),
    '[{"id":"legacy-macro"}]',
  );
  assert.equal(
    storage.getItem(getUserStorageKey(DEFAULT_USER, "trash-cans-automation")),
    "123",
  );
  assert.equal(storage.getItem(LEGACY_TDOCS_STORAGE_KEYS.files), '{"legacy":"tree"}');

  storage.setItem(LEGACY_TDOCS_STORAGE_KEYS.files, '{"later":"legacy"}');
  initializeTDocsStorage(storage);
  assert.equal(
    storage.getItem(getUserStorageKey(DEFAULT_USER, "files")),
    '{"scoped":"tree"}',
  );
});

test("file tree reads and writes stay isolated by username", () => {
  const storage = createStorage();
  const aliceTree = {
    type: "dir",
    name: "root",
    children: [{ type: "file", name: "alice.txt", content: "Alice" }],
  };

  saveTreeToStorage(aliceTree, storage, "Alice");

  assert.equal(loadTreeFromStorage(storage, "Alice").children[0].name, "alice.txt");
  assert.deepEqual(loadTreeFromStorage(storage, "Bob"), buildInitialTree());
  assert.equal(storage.getItem(getUserStorageKey("Alice", "files")), JSON.stringify(aliceTree));
  assert.notEqual(
    storage.getItem(getUserStorageKey("Alice", "files")),
    storage.getItem(getUserStorageKey("Bob", "files")),
  );
});

test("trash-can automation timestamps are isolated by username", () => {
  const storage = createStorage();
  const tree = buildInitialTree();

  runTrashCanAutomation({ tree, storage, username: "Alice", now: 1000 });
  runTrashCanAutomation({ tree, storage, username: "Bob", now: 2000 });

  assert.equal(
    storage.getItem(getUserStorageKey("Alice", "trash-cans-automation")),
    "1000",
  );
  assert.equal(
    storage.getItem(getUserStorageKey("Bob", "trash-cans-automation")),
    "2000",
  );
  assert.equal(storage.getItem(LEGACY_TDOCS_STORAGE_KEYS["trash-cans-automation"]), null);
});

test("trash cans, Smart Folders, and macros are isolated by username", () => {
  const storage = createStorage();
  const alice = {
    trashCans: [{ id: "alice-trash" }],
    smartFolders: [{ id: "alice-folder" }],
    macros: [{ id: "alice-macro" }],
  };
  const bob = {
    trashCans: [{ id: "bob-trash" }],
    smartFolders: [{ id: "bob-folder" }],
    macros: [{ id: "bob-macro" }],
  };

  saveTrashCansToStorage(alice.trashCans, storage, "Alice");
  saveSmartFoldersToStorage(alice.smartFolders, storage, "Alice");
  saveMacrosToStorage(alice.macros, storage, "Alice");
  saveTrashCansToStorage(bob.trashCans, storage, "Bob");
  saveSmartFoldersToStorage(bob.smartFolders, storage, "Bob");
  saveMacrosToStorage(bob.macros, storage, "Bob");

  assert.deepEqual(loadTrashCansFromStorage(storage, "Alice"), alice.trashCans);
  assert.deepEqual(loadSmartFoldersFromStorage(storage, "Alice"), alice.smartFolders);
  assert.deepEqual(loadMacrosFromStorage(storage, "Alice"), alice.macros);
  assert.deepEqual(loadTrashCansFromStorage(storage, "Bob"), bob.trashCans);
  assert.deepEqual(loadSmartFoldersFromStorage(storage, "Bob"), bob.smartFolders);
  assert.deepEqual(loadMacrosFromStorage(storage, "Bob"), bob.macros);
});
