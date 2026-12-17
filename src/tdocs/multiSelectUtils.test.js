import test from "node:test";
import assert from "node:assert/strict";
import {
  getFileSelectionKind,
  selectedTrashCansAreNonEmpty,
  toggleSelection,
} from "./multiSelectUtils.js";

test("toggleSelection adds and removes item keys", () => {
  const initial = new Set(["folder-a"]);
  assert.deepEqual([...toggleSelection(initial, "folder-b")], ["folder-a", "folder-b"]);
  assert.deepEqual([...toggleSelection(initial, "folder-a")], []);
});

test("getFileSelectionKind distinguishes files folders and mixed selections", () => {
  assert.equal(getFileSelectionKind([{ type: "file" }, { type: "file" }]), "files");
  assert.equal(getFileSelectionKind([{ type: "dir" }, { type: "dir" }]), "folders");
  assert.equal(getFileSelectionKind([{ type: "file" }, { type: "dir" }]), "mixed");
  assert.equal(getFileSelectionKind([]), "none");
});

test("selectedTrashCansAreNonEmpty checks only selected trash cans", () => {
  const trashCans = [
    { id: "a", items: [{ id: "item" }] },
    { id: "b", items: [] },
  ];
  assert.equal(selectedTrashCansAreNonEmpty(trashCans, new Set(["a"])), true);
  assert.equal(selectedTrashCansAreNonEmpty(trashCans, new Set(["b"])), false);
});
