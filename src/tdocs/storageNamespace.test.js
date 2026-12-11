import assert from "node:assert/strict";
import test from "node:test";
import {
  DEFAULT_USER,
  LEGACY_TDOCS_STORAGE_KEYS,
  USERS_STORAGE_KEY,
  USER_STORAGE_MIGRATION_KEY,
  getUserStorageKey,
  initializeTDocsStorage,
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
