import assert from "node:assert/strict";
import test from "node:test";
import newFeatures from "./newFeatures.json" with { type: "json" };
import {
  getVisibleFeatures,
  initializeDismissedFeatureKeys,
  loadDismissedFeatureKeys,
  saveDismissedFeatureKeys,
} from "./featureNotifications.js";
import {
  addUserToStorage,
  deleteUserFromStorage,
  getUserStorageKey,
  initializeTDocsStorage,
  renameUserInStorage,
  TDocsStorageSuffixes,
} from "./storageNamespace.js";

function createStorage() {
  const values = new Map();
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

const catalogue = [
  { key: "settings", name: "TDocs Settings" },
  { key: "multiple-users", name: "Multiple Users" },
];

test("dismissed feature keys persist separately for each user", () => {
  const storage = createStorage();
  initializeTDocsStorage(storage);
  addUserToStorage(storage, "Riley");

  assert.equal(saveDismissedFeatureKeys(storage, "Default User", ["settings"]), true);
  assert.equal(saveDismissedFeatureKeys(storage, "Riley", ["multiple-users"]), true);
  assert.deepEqual(loadDismissedFeatureKeys(storage, "Default User"), ["settings"]);
  assert.deepEqual(loadDismissedFeatureKeys(storage, "Riley"), ["multiple-users"]);
  assert.equal(
    storage.getItem(getUserStorageKey("Default User", TDocsStorageSuffixes.dismissedFeatures)),
    '["settings"]',
  );
});

test("new users start with every feature in the current catalogue dismissed", () => {
  const storage = createStorage();
  initializeTDocsStorage(storage);
  addUserToStorage(storage, "Riley");

  assert.equal(
    initializeDismissedFeatureKeys(storage, "Riley", newFeatures),
    true,
  );
  const dismissedKeys = newFeatures.map((feature) => feature.key);
  assert.deepEqual(loadDismissedFeatureKeys(storage, "Riley"), dismissedKeys);
  assert.deepEqual(getVisibleFeatures(newFeatures, dismissedKeys), []);
});

test("dismissal storage follows user rename and is removed when a user is deleted", () => {
  const storage = createStorage();
  initializeTDocsStorage(storage);
  addUserToStorage(storage, "Riley");
  saveDismissedFeatureKeys(storage, "Riley", ["settings"]);

  assert.equal(renameUserInStorage(storage, "Riley", "Sam").success, true);
  assert.deepEqual(loadDismissedFeatureKeys(storage, "Sam"), ["settings"]);
  assert.equal(loadDismissedFeatureKeys(storage, "Riley").length, 0);
  assert.equal(deleteUserFromStorage(storage, "Sam").success, true);
  assert.equal(
    storage.getItem(getUserStorageKey("Sam", TDocsStorageSuffixes.dismissedFeatures)),
    null,
  );
});

test("malformed dismissal data and stale keys do not break visible-feature filtering", () => {
  const storage = createStorage();
  const key = getUserStorageKey("Riley", TDocsStorageSuffixes.dismissedFeatures);
  storage.setItem(key, "{bad json");
  assert.deepEqual(loadDismissedFeatureKeys(storage, "Riley"), []);

  storage.setItem(key, JSON.stringify(["removed-feature", 42, null, "settings"]));
  const dismissed = loadDismissedFeatureKeys(storage, "Riley");
  assert.deepEqual(dismissed, ["removed-feature", "settings"]);
  assert.deepEqual(getVisibleFeatures(catalogue, dismissed), [
    { key: "multiple-users", name: "Multiple Users" },
  ]);
});

test("saving dismissed keys reports storage write failures", () => {
  const storage = {
    getItem() {
      return null;
    },
    setItem() {
      throw new Error("storage unavailable");
    },
  };

  assert.equal(saveDismissedFeatureKeys(storage, "Riley", ["settings"]), false);
  assert.deepEqual(getVisibleFeatures(catalogue, []), catalogue);
});

test("only valid catalogue entries and string dismissal keys are considered", () => {
  assert.deepEqual(
    getVisibleFeatures([
      ...catalogue,
      null,
      { key: "", name: "No key" },
      { key: "no-name" },
    ], [42, null]),
    catalogue,
  );
  assert.deepEqual(getVisibleFeatures("invalid catalogue", []), []);
});

test("tab preferences are included in the static feature catalogue", () => {
  assert.ok(newFeatures.some((feature) =>
    feature.key === "tab-preferences" &&
    feature.name === "Tab Preferences"
  ));
});

test("multi-select is included in the static feature catalogue", () => {
  assert.ok(newFeatures.some((feature) =>
    feature.key === "multi-select" &&
    feature.name === "Multi-Select"
  ));
});

test("folder investigation is included in the static feature catalogue", () => {
  assert.ok(newFeatures.some((feature) =>
    feature.key === "folder-investigation" &&
    feature.name === "Folder Investigation"
  ));
});
