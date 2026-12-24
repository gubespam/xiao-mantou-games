export function parseText(text) {
  return text.split("\n").map((line, index) => {
    const indentLevel = index === 0 ? 0 : line.match(/^\t*/)[0].length;
    return { indentLevel, text: line.slice(indentLevel) };
  });
}

export function compileText(lines) {
  return lines
    .map((line) => "\t".repeat(line.indentLevel) + line.text)
    .join("\n");
}

export function getGapIndentLevel(lines, gapIndex) {
  if (lines.length === 0) {
    return 0;
  }
  if (gapIndex <= 0) {
    return lines[0].indentLevel;
  }
  return lines[Math.min(gapIndex, lines.length) - 1].indentLevel;
}

export function parsePastedLines(text, gapIndentLevel) {
  return text.split(/\r\n|\n|\r/).map((line) => {
    const pastedIndent = line.match(/^\t*/)[0].length;
    return {
      indentLevel: gapIndentLevel + pastedIndent,
      text: line.slice(pastedIndent),
    };
  });
}

export function insertPastedLines(lines, gapIndex, text, gapIndentLevel) {
  const insertedLines = parsePastedLines(text, gapIndentLevel);
  return [
    ...lines.slice(0, gapIndex),
    ...insertedLines,
    ...lines.slice(gapIndex),
  ];
}

export function deleteLineAndPromoteDescendants(lines, lineIndex) {
  if (lineIndex < 0 || lineIndex >= lines.length) {
    return lines;
  }

  const deletedLine = lines[lineIndex];
  const descendants = [];
  const ancestors = [
    {
      indentLevel: deletedLine.indentLevel,
      shift: 0,
      deleted: true,
    },
  ];
  let endIndex = lineIndex + 1;

  while (
    endIndex < lines.length &&
    lines[endIndex].indentLevel > deletedLine.indentLevel
  ) {
    const line = lines[endIndex];
    while (
      ancestors[ancestors.length - 1].indentLevel >= line.indentLevel
    ) {
      ancestors.pop();
    }

    const parent = ancestors[ancestors.length - 1];
    const shift = parent.deleted
      ? deletedLine.indentLevel - line.indentLevel
      : parent.shift;
    descendants.push({ ...line, indentLevel: line.indentLevel + shift });
    ancestors.push({ indentLevel: line.indentLevel, shift, deleted: false });
    endIndex += 1;
  }

  return [...lines.slice(0, lineIndex), ...descendants, ...lines.slice(endIndex)];
}
