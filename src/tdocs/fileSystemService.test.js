import assert from "node:assert/strict";
import test from "node:test";
import {
  addMacroNode,
  collapseDescendantFolders,
  convertMacroNodeToTextFile,
  createDirectoryNode,
  createFileNode,
  createMacroNode,
  createWebLinkNode,
  getDescendantItems,
  renameItem,
  updateMacroNode,
} from "./files/fileSystemService.js";

test("descendant items follow directory-tree order and include their paths", () => {
  const tree = createDirectoryNode("root", [
    createFileNode("outside.txt"),
    createDirectoryNode("Research", [
      createFileNode("zeta.md"),
      createMacroNode({
        id: "macro-1",
        version: 1,
        name: "Report",
        inputs: [],
        actions: [],
      }),
      createDirectoryNode("Sources", [
        createWebLinkNode("https://example.com", "Reference", "reference"),
        createFileNode("alpha.txt"),
      ]),
      createDirectoryNode("Empty"),
    ]),
  ]);

  assert.deepEqual(
    getDescendantItems(tree, ["Research"]).map(({ item, path }) => [item.name, path]),
    [
      ["zeta.md", ["Research", "zeta.md"]],
      ["Report", ["Research", "Report"]],
      ["Reference", ["Research", "Sources", "Reference"]],
      ["alpha.txt", ["Research", "Sources", "alpha.txt"]],
    ],
  );
  assert.deepEqual(getDescendantItems(tree, ["Missing"]), []);
});

test("macro nodes are added, renamed with their JSON name, and converted losslessly", () => {
  const macro = {
    id: "macro-1",
    version: 1,
    name: "Plan",
    inputs: [],
    actions: [],
  };
  const tree = createDirectoryNode("root", [
    createFileNode("notes.txt", "notes"),
  ]);
  const added = addMacroNode(tree, [], macro);

  assert.equal(added.error, "");
  assert.equal(added.tree.children[1].type, "macro");
  assert.deepEqual(JSON.parse(added.tree.children[1].content), macro);
  assert.equal(addMacroNode(added.tree, [], { ...macro, name: "NOTES.txt" }).error,
    "That name already exists in this directory.");

  const renamedFromFiles = renameItem(added.tree, [], 1, "Plan from Files");
  assert.equal(renamedFromFiles.children[1].name, "Plan from Files");
  assert.equal(JSON.parse(renamedFromFiles.children[1].content).name, "Plan from Files");

  const renamed = updateMacroNode(added.tree, [], macro.id, { ...macro, name: "Plan 2" });
  assert.equal(renamed.error, "");
  assert.equal(renamed.tree.children[1].name, "Plan 2");
  assert.equal(JSON.parse(renamed.tree.children[1].content).name, "Plan 2");

  const conflictingRename = updateMacroNode(
    added.tree,
    [],
    macro.id,
    { ...macro, name: "NOTES.txt" },
  );
  assert.equal(conflictingRename.error, "That name already exists in this directory.");
  assert.equal(added.tree.children[1].name, "Plan");

  const originalContent = renamed.tree.children[1].content;
  const converted = convertMacroNodeToTextFile(renamed.tree, [], "Plan 2");
  assert.equal(converted.children[1].type, "file");
  assert.equal(converted.children[1].content, originalContent);
});

test("collapse recursively flattens descendants and numbers duplicate names", () => {
  const tree = createDirectoryNode("root", [
    createDirectoryNode("Research", [
      createFileNode("report.pdf", "first"),
      createWebLinkNode("https://one.example", "Documentation", "one"),
      createDirectoryNode("Round 1", [
        createFileNode("report.pdf", "second"),
        createWebLinkNode("https://two.example", "Documentation", "two"),
        createDirectoryNode("Round 2", [
          createFileNode("report (2).pdf", "third"),
          createFileNode("REPORT.PDF", "fourth"),
        ]),
      ]),
    ]),
    createDirectoryNode("Untouched", [createFileNode("keep.txt")]),
  ]);

  const collapsed = collapseDescendantFolders(tree, ["Research"]);
  const research = collapsed.children[0];

  assert.deepEqual(research.children.map((item) => item.name), [
    "report.pdf",
    "Documentation",
    "report (2).pdf",
    "Documentation (2)",
    "report (3).pdf",
    "REPORT (4).PDF",
  ]);
  assert.deepEqual(research.children.map((item) => item.type), [
    "file",
    "web",
    "file",
    "web",
    "file",
    "file",
  ]);
  assert.equal(research.children[3].title, "Documentation (2)");
  assert.deepEqual(collapsed.children[1].children.map((item) => item.name), ["keep.txt"]);
  assert.equal(tree.children[0].children[2].name, "Round 1");
  assert.equal(tree.children[0].children[2].children[0].name, "report.pdf");
});

test("collapse reserves names already in the investigated folder", () => {
  const tree = createDirectoryNode("root", [
    createDirectoryNode("Research", [
      createFileNode("report.pdf", "existing"),
      createWebLinkNode("https://existing.example", "Documentation", "existing-web"),
      createDirectoryNode("Child", [
        createFileNode("report.pdf", "descendant"),
        createWebLinkNode("https://descendant.example", "Documentation", "descendant-web"),
      ]),
    ]),
  ]);

  const collapsed = collapseDescendantFolders(tree, ["Research"]);
  const research = collapsed.children[0];

  assert.deepEqual(research.children.map((item) => item.name), [
    "report.pdf",
    "Documentation",
    "report (2).pdf",
    "Documentation (2)",
  ]);
  assert.equal(research.children[3].title, "Documentation (2)");
});

test("collapse returns the original tree when the investigated folder is missing", () => {
  const tree = createDirectoryNode("root", []);

  assert.equal(collapseDescendantFolders(tree, ["Missing"]), tree);
});
