import assert from "node:assert/strict";
import test from "node:test";
import {
  collapseDescendantFolders,
  createDirectoryNode,
  createFileNode,
  createWebLinkNode,
  getDescendantItems,
} from "./files/fileSystemService.js";

test("descendant items follow directory-tree order and include their paths", () => {
  const tree = createDirectoryNode("root", [
    createFileNode("outside.txt"),
    createDirectoryNode("Research", [
      createFileNode("zeta.md"),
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
      ["Reference", ["Research", "Sources", "Reference"]],
      ["alpha.txt", ["Research", "Sources", "alpha.txt"]],
    ],
  );
  assert.deepEqual(getDescendantItems(tree, ["Missing"]), []);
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
