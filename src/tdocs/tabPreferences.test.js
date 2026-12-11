import assert from "node:assert/strict";
import test from "node:test";
import {
  DEFAULT_USER,
  TDocsStorageSuffixes,
  addUserToStorage,
  deleteUserFromStorage,
  getUserStorageKey,
  initializeTDocsStorage,
  renameUserInStorage,
} from "./storageNamespace.js";
import {
  loadTabPreferences,
  normalizeTabPreferences,
  resolveActiveTab,
  saveTabPreferences,
} from "./tabPreferences.js";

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
  };
}

const canonicalTabs = [
  { id: "trashes", label: "Trashes" },
  { id: "files", label: "Files" },
  { id: "settings", label: "Settings" },
  { id: "removed", label: "Removed" },
];

test("tab preferences normalize stale IDs, duplicates, and invalid defaults", () => {
  const normalized = normalizeTabPreferences(
    { order: ["settings", "missing", "settings", "files"], defaultTab: "removed" },
    canonicalTabs,
    canonicalTabs.filter((tab) => tab.id !== "removed"),
  );

  assert.deepEqual(normalized, {
    order: ["settings", "files", "trashes", "removed"],
    defaultTab: "trashes",
  });
});

test("reordered and default tab preferences persist and remain isolated by user", () => {
  const storage = createStorage();
  initializeTDocsStorage(storage);
  addUserToStorage(storage, "Riley");

  assert.equal(saveTabPreferences(storage, "Riley", {
    order: ["settings", "files", "trashes"],
    defaultTab: "settings",
  }), true);
  assert.equal(saveTabPreferences(storage, "Default User", {
    order: ["files", "trashes", "settings"],
    defaultTab: "files",
  }), true);

  assert.deepEqual(
    loadTabPreferences(
      storage,
      "Riley",
      canonicalTabs,
      canonicalTabs.filter((tab) => tab.id !== "removed"),
    ),
    {
      order: ["settings", "files", "trashes", "removed"],
      defaultTab: "settings",
    },
  );
  assert.deepEqual(
    loadTabPreferences(
      storage,
      DEFAULT_USER,
      canonicalTabs,
      canonicalTabs.filter((tab) => tab.id !== "removed"),
    ),
    {
      order: ["files", "trashes", "settings", "removed"],
      defaultTab: "files",
    },
  );
});

test("explicit valid tab links win while absent or invalid tab IDs use the default", () => {
  const available = canonicalTabs.filter((tab) => tab.id !== "removed");
  const preferences = { order: ["settings", "files", "trashes", "removed"], defaultTab: "settings" };

  assert.equal(resolveActiveTab("files", preferences, canonicalTabs, available), "files");
  assert.equal(resolveActiveTab(null, preferences, canonicalTabs, available), "settings");
  assert.equal(resolveActiveTab("missing", preferences, canonicalTabs, available), "settings");
  assert.equal(
    resolveActiveTab("removed", preferences, canonicalTabs, available),
    "settings",
  );
});

test("malformed and stale tab preference storage falls back safely", () => {
  const storage = createStorage([
    [getUserStorageKey("Riley", TDocsStorageSuffixes.tabPreferences), "{bad json"],
  ]);
  const available = canonicalTabs.filter((tab) => tab.id !== "removed");

  assert.deepEqual(
    loadTabPreferences(storage, "Riley", canonicalTabs, available),
    { order: ["trashes", "files", "settings", "removed"], defaultTab: "trashes" },
  );
});

test("rename carries tab preferences and delete removes them", () => {
  const storage = createStorage();
  initializeTDocsStorage(storage);
  addUserToStorage(storage, "Riley");
  saveTabPreferences(storage, "Riley", {
    order: ["settings", "trashes", "files"],
    defaultTab: "settings",
  });

  assert.equal(renameUserInStorage(storage, "Riley", "Sam").success, true);
  assert.equal(
    storage.getItem(getUserStorageKey("Riley", TDocsStorageSuffixes.tabPreferences)),
    null,
  );
  assert.notEqual(
    storage.getItem(getUserStorageKey("Sam", TDocsStorageSuffixes.tabPreferences)),
    null,
  );
  assert.equal(deleteUserFromStorage(storage, "Sam").success, true);
  assert.equal(
    storage.getItem(getUserStorageKey("Sam", TDocsStorageSuffixes.tabPreferences)),
    null,
  );
});
