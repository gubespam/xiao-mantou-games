import test from "node:test";
import assert from "node:assert/strict";
import {
  deleteLineAndPromoteDescendants,
  getOutlineLinkColor,
  getGapIndentLevel,
  insertPastedLines,
  isForbiddenLinkProtocol,
  parseStandaloneLinkLine,
} from "./files/FileEditTextUtils.js";

test("deleting an outline line promotes children and retains deeper hierarchy", () => {
  const lines = [
    { indentLevel: 0, text: "A" },
    { indentLevel: 1, text: "B" },
    { indentLevel: 2, text: "C" },
    { indentLevel: 3, text: "D" },
    { indentLevel: 1, text: "E" },
    { indentLevel: 0, text: "F" },
  ];

  assert.deepEqual(deleteLineAndPromoteDescendants(lines, 1), [
    { indentLevel: 0, text: "A" },
    { indentLevel: 1, text: "C" },
    { indentLevel: 2, text: "D" },
    { indentLevel: 1, text: "E" },
    { indentLevel: 0, text: "F" },
  ]);
});

test("deleting a root promotes its children to roots without moving following siblings", () => {
  const lines = [
    { indentLevel: 0, text: "A" },
    { indentLevel: 1, text: "B" },
    { indentLevel: 2, text: "C" },
    { indentLevel: 1, text: "D" },
    { indentLevel: 0, text: "E" },
  ];

  assert.deepEqual(deleteLineAndPromoteDescendants(lines, 0), [
    { indentLevel: 0, text: "B" },
    { indentLevel: 1, text: "C" },
    { indentLevel: 0, text: "D" },
    { indentLevel: 0, text: "E" },
  ]);
});

test("pasted lines inherit gap indentation plus leading tabs", () => {
  const lines = [
    { indentLevel: 0, text: "parent" },
    { indentLevel: 2, text: "existing child" },
  ];
  const gapIndent = getGapIndentLevel(lines, 1);
  assert.equal(gapIndent, 0);
  assert.deepEqual(
    insertPastedLines(lines, 1, "plain\n\tindented\n\t\tdeeper\n", gapIndent),
    [
      { indentLevel: 0, text: "parent" },
      { indentLevel: 0, text: "plain" },
      { indentLevel: 1, text: "indented" },
      { indentLevel: 2, text: "deeper" },
      { indentLevel: 0, text: "" },
      { indentLevel: 2, text: "existing child" },
    ],
  );
});

test("recognizes only standalone Markdown link lines", () => {
  assert.deepEqual(parseStandaloneLinkLine("[Example](https://example.com)"), {
    title: "Example",
    url: "https://example.com",
  });
  assert.equal(parseStandaloneLinkLine("See [Example](https://example.com)"), null);
  assert.equal(parseStandaloneLinkLine("[Example](https://example.com) extra"), null);
});

test("forbids active link protocols and classifies safe link colors", () => {
  assert.equal(isForbiddenLinkProtocol("javascript:alert(1)"), true);
  assert.equal(isForbiddenLinkProtocol("DATA:text/html,test"), true);
  assert.equal(isForbiddenLinkProtocol("vbscript:msgbox(1)"), true);
  assert.equal(isForbiddenLinkProtocol("mailto:test@example.com"), false);
  assert.equal(getOutlineLinkColor("https://example.com"), "https");
  assert.equal(getOutlineLinkColor("http://example.com"), "http");
  assert.equal(getOutlineLinkColor("mailto:test@example.com"), "other");
});
