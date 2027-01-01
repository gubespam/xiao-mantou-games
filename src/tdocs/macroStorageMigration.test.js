import assert from "node:assert/strict";
import test from "node:test";
import { createDirectoryNode, createFileNode } from "./files/fileSystemService.js";
import { getUserStorageKey, TDocsStorageSuffixes } from "./storageNamespace.js";
import { migrateLegacyMacros } from "./macros/macroStorageMigration.js";

function createStorage(initial = {}) {
  const values = new Map(Object.entries(initial));
  return {
    getItem(key) {
      return values.has(key) ? values.get(key) : null;
    },
    setItem(key, value) {
      values.set(key, value);
    },
    removeItem(key) {
      values.delete(key);
    },
    values,
  };
}

function legacyKey(username = "Alice") {
  return getUserStorageKey(username, TDocsStorageSuffixes.macros);
}

test("migrates macros into a root folder, suffixes collisions in both names, and retries by ID", () => {
  const macros = [
    { id: "imported-1", version: 1, name: "Report", inputs: [], actions: [] },
    { id: "imported-2", version: 1, name: "Report", inputs: [], actions: [] },
  ];
  const storage = createStorage({
    [legacyKey()]: JSON.stringify(macros),
    [getUserStorageKey("Alice", TDocsStorageSuffixes.files)]: JSON.stringify(
      createDirectoryNode("root", [
        createDirectoryNode("macros", [
          createFileNode("Report", "existing"),
        ]),
      ]),
    ),
  });
  const initialTree = JSON.parse(
    storage.getItem(getUserStorageKey("Alice", TDocsStorageSuffixes.files)),
  );

  const result = migrateLegacyMacros(initialTree, storage, "Alice");
  const folder = result.tree.children[0];

  assert.equal(result.error, "");
  assert.deepEqual(
    folder.children.map((item) => item.name),
    ["Report", "Report (2)", "Report (3)"],
  );
  assert.deepEqual(
    folder.children.slice(1).map((item) => [item.type, JSON.parse(item.content).name]),
    [
      ["macro", "Report (2)"],
      ["macro", "Report (3)"],
    ],
  );
  assert.equal(storage.getItem(legacyKey()), null);

  const retried = migrateLegacyMacros(result.tree, storage, "Alice");
  assert.equal(retried.error, "");
  assert.equal(retried.tree.children[0].children.length, 3);
});

test("does not overwrite a non-folder root macros item or remove legacy data", () => {
  const storage = createStorage({
    [legacyKey()]: JSON.stringify([
      { id: "legacy-1", version: 1, name: "Plan", inputs: [], actions: [] },
    ]),
  });
  const tree = createDirectoryNode("root", [createFileNode("macros", "keep")]);

  const result = migrateLegacyMacros(tree, storage, "Alice");

  assert.equal(result.tree, tree);
  assert.match(result.error, /non-folder item/);
  assert.equal(storage.getItem(legacyKey()) !== null, true);
  assert.equal(tree.children[0].content, "keep");
});

test("does not create the macros folder for an empty legacy list", () => {
  const storage = createStorage({ [legacyKey()]: "[]" });
  const tree = createDirectoryNode("root");

  const result = migrateLegacyMacros(tree, storage, "Alice");

  assert.equal(result.error, "");
  assert.equal(result.tree, tree);
  assert.deepEqual(tree.children, []);
  assert.equal(storage.getItem(legacyKey()), null);
});

test("keeps legacy data when writing the migrated tree fails", () => {
  const storage = createStorage({
    [legacyKey()]: JSON.stringify([
      { id: "legacy-1", version: 1, name: "Plan", inputs: [], actions: [] },
    ]),
  });
  storage.setItem = () => {
    throw new Error("quota exceeded");
  };
  const tree = createDirectoryNode("root");

  const result = migrateLegacyMacros(tree, storage, "Alice");

  assert.equal(result.tree, tree);
  assert.match(result.error, /quota exceeded/);
  assert.notEqual(storage.getItem(legacyKey()), null);
});

test("a failed legacy-key removal can retry without duplicating migrated macros", () => {
  const storage = createStorage({
    [legacyKey()]: JSON.stringify([
      { id: "legacy-1", version: 1, name: "Plan", inputs: [], actions: [] },
    ]),
  });
  storage.removeItem = () => {
    throw new Error("storage unavailable");
  };
  const tree = createDirectoryNode("root");

  const firstAttempt = migrateLegacyMacros(tree, storage, "Alice");
  assert.match(firstAttempt.error, /could not be cleared/);
  assert.equal(firstAttempt.tree.children[0].children.length, 1);

  storage.removeItem = (key) => storage.values.delete(key);
  const retry = migrateLegacyMacros(firstAttempt.tree, storage, "Alice");
  assert.equal(retry.error, "");
  assert.equal(retry.tree.children[0].children.length, 1);
  assert.equal(storage.getItem(legacyKey()), null);
});
