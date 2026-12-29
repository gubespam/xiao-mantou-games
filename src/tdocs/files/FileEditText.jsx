import React from "react";
import "./FileEditText.css";
import copyIcon from "./assets/copy.svg";
import trashIcon from "./assets/trash.svg";
import plusIcon from "./assets/plus.svg";
import pasteIcon from "./assets/paste.svg";
import globeIcon from "./assets/globe.svg";
import pencilIcon from "./assets/pencil.svg";
import WebLinkWindow, { getValidWebLinkUrl } from "./WebLinkWindow.jsx";
import {
  compileText,
  deleteLineAndPromoteDescendants,
  getGapIndentLevel,
  insertPastedLines,
  parseText,
  parseStandaloneLinkLine,
  isForbiddenLinkProtocol,
  getOutlineLinkColor,
} from "./FileEditTextUtils.js";

function nestify(lines) {
  const root = { indentLevel: -1, children: [] };
  const stack = [root];

  lines.forEach((line, lineIndex) => {
    const item = { ...line, lineIndex, children: [] };
    while (stack[stack.length - 1].indentLevel >= item.indentLevel) {
      stack.pop();
    }
    stack[stack.length - 1].children.push(item);
    stack.push(item);
  });

  return root.children;
}

function TextLine({ text, indentLevel, onChangeText, onKeyDown, textAreaRef }) {
  const link = parseStandaloneLinkLine(text);
  if (link && !isForbiddenLinkProtocol(link.url)) {
    const color = getOutlineLinkColor(link.url);
    return (
      <a
        className={`outline-link outline-link-${color}`}
        href={link.url}
        target="_blank"
        rel="noreferrer"
        data-indent={indentLevel}
      >
        {link.title}
      </a>
    );
  }

  return (
    <textarea
      className="file-edit-text-area"
      value={text}
      onChange={(event) => onChangeText(event.target.value)}
      onKeyDown={onKeyDown}
      ref={textAreaRef}
      data-indent={indentLevel}
      aria-label="Outline line text"
      rows={1}
    />
  );
}

function FileEditText({
  fileContent = "food\n\tfruit\n\t\tapple\n\t\tbanana\n\tveggie",
  filePath = "",
  onChange = () => {},
}) {
  const [lines, setLines] = React.useState(() => parseText(fileContent));
  const [confirmingLine, setConfirmingLine] = React.useState(null);
  const [activeGapIndex, setActiveGapIndex] = React.useState(null);
  const [clipboardText, setClipboardText] = React.useState(null);
  const [linkEditor, setLinkEditor] = React.useState(null);
  const textAreaRefs = React.useRef([]);
  const lineActivationRefs = React.useRef([]);
  const gapRefs = React.useRef([]);
  const lineRowRefs = React.useRef([]);
  const deleteConfirmButtonRef = React.useRef(null);
  const activeGapRef = React.useRef(null);

  React.useEffect(() => {
    setLines(parseText(fileContent));
    setConfirmingLine(null);
    setLinkEditor(null);
    textAreaRefs.current = [];
  }, [filePath]);

  React.useEffect(() => {
    if (confirmingLine === null) {
      return undefined;
    }

    const cancelIfOutside = (event) => {
      if (!lineRowRefs.current[confirmingLine]?.contains(event.target)) {
        setConfirmingLine(null);
      }
    };
    const cancelOnEscape = (event) => {
      if (event.key === "Escape") {
        setConfirmingLine(null);
      }
    };

    document.addEventListener("pointerdown", cancelIfOutside);
    document.addEventListener("keydown", cancelOnEscape);
    return () => {
      document.removeEventListener("pointerdown", cancelIfOutside);
      document.removeEventListener("keydown", cancelOnEscape);
    };
  }, [confirmingLine]);

  const emitLinesChange = (nextLines) => {
    onChange(compileText(nextLines));
  };

  const applyLineChange = (nextLines, focusIndex, cursorPosition) => {
    setLines(nextLines);
    emitLinesChange(nextLines);
    setConfirmingLine(null);
    setClipboardText(null);
    setActiveGapIndex(null);
    activeGapRef.current = null;
    requestAnimationFrame(() => {
      const textArea = textAreaRefs.current[focusIndex];
      textArea?.focus();
      textArea?.setSelectionRange(cursorPosition, cursorPosition);
    });
  };

  const handleChangeText = (lineIndex, newText) => {
    const nextLines = lines.map((line, index) =>
      index === lineIndex ? { ...line, text: newText } : line,
    );
    setLines(nextLines);
    emitLinesChange(nextLines);
  };

  const handleKeyDown = (lineIndex, event) => {
    if (event.key === "F6") {
      event.preventDefault();
      if (event.shiftKey) {
        lineActivationRefs.current[lineIndex]?.focus();
      } else {
        gapRefs.current[lineIndex + 1]?.focus();
      }
      return;
    }

    const currentLine = lines[lineIndex];
    const cursorStart = event.target.selectionStart;
    const cursorEnd = event.target.selectionEnd;

    if (event.key === "Tab") {
      event.preventDefault();
      if (lineIndex === 0) {
        return;
      }

      const nextIndentLevel = event.shiftKey
        ? Math.max(0, currentLine.indentLevel - 1)
        : Math.min(
            currentLine.indentLevel + 1,
            lines[lineIndex - 1].indentLevel + 1,
          );
      if (nextIndentLevel === currentLine.indentLevel) {
        return;
      }

      const nextLines = lines.map((line, index) =>
        index === lineIndex ? { ...line, indentLevel: nextIndentLevel } : line,
      );
      applyLineChange(nextLines, lineIndex, cursorStart);
      return;
    }

    if (event.key === "Enter") {
      event.preventDefault();
      const beforeText = currentLine.text.slice(0, cursorStart);
      const afterText = currentLine.text.slice(cursorEnd);
      const nextLines = [
        ...lines.slice(0, lineIndex),
        { ...currentLine, text: beforeText },
        { indentLevel: currentLine.indentLevel, text: afterText },
        ...lines.slice(lineIndex + 1),
      ];
      applyLineChange(nextLines, lineIndex + 1, 0);
      return;
    }

    if (
      event.key === "Backspace" &&
      cursorStart === 0 &&
      cursorEnd === 0 &&
      lineIndex > 0
    ) {
      event.preventDefault();
      const previousLine = lines[lineIndex - 1];
      const nextLines = [
        ...lines.slice(0, lineIndex - 1),
        { ...previousLine, text: previousLine.text + currentLine.text },
        ...lines.slice(lineIndex + 1),
      ];
      applyLineChange(nextLines, lineIndex - 1, previousLine.text.length);
      return;
    }

    if (
      event.key === "Delete" &&
      cursorStart === currentLine.text.length &&
      cursorEnd === cursorStart &&
      lineIndex < lines.length - 1
    ) {
      event.preventDefault();
      const nextLine = lines[lineIndex + 1];
      const nextLines = [
        ...lines.slice(0, lineIndex),
        { ...currentLine, text: currentLine.text + nextLine.text },
        ...lines.slice(lineIndex + 2),
      ];
      applyLineChange(nextLines, lineIndex, currentLine.text.length);
    }
  };

  const handleCopy = async (text) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // Clipboard access is optional; copying has no visible success state.
    }
  };

  const readClipboardText = async (gapIndex) => {
    try {
      const text = await navigator.clipboard.readText();
      if (
        activeGapRef.current === gapIndex &&
        typeof text === "string" &&
        text.length > 0
      ) {
        setClipboardText({ gapIndex, text });
      } else if (activeGapRef.current === gapIndex) {
        setClipboardText(null);
      }
    } catch {
      if (activeGapRef.current === gapIndex) {
        setClipboardText(null);
      }
    }
  };

  const activateGap = (gapIndex) => {
    activeGapRef.current = gapIndex;
    setActiveGapIndex(gapIndex);
    readClipboardText(gapIndex);
  };

  const deactivateGap = (gapIndex) => {
    if (activeGapRef.current === gapIndex) {
      activeGapRef.current = null;
      setActiveGapIndex(null);
      setClipboardText(null);
    }
  };

  const handleGapBlur = (gapIndex, event) => {
    if (
      !event.currentTarget.contains(event.relatedTarget) &&
      !event.currentTarget.matches(":hover")
    ) {
      deactivateGap(gapIndex);
    }
  };

  const insertBlankLine = (gapIndex) => {
    const indentLevel = getGapIndentLevel(lines, gapIndex);
    const nextLines = [
      ...lines.slice(0, gapIndex),
      { indentLevel, text: "" },
      ...lines.slice(gapIndex),
    ];
    applyLineChange(nextLines, gapIndex, 0);
  };

  const openLinkEditorForGap = (gapIndex) => {
    setLinkEditor({ mode: "insert", gapIndex, initialLink: null });
  };

  const openLinkEditorForLine = (lineIndex) => {
    const link = parseStandaloneLinkLine(lines[lineIndex].text);
    if (!link || isForbiddenLinkProtocol(link.url)) {
      return;
    }
    setLinkEditor({
      mode: "edit",
      lineIndex,
      initialLink: { url: link.url, title: link.title },
    });
  };

  const handleConfirmLink = ({ url, title }) => {
    if (!linkEditor) {
      return;
    }
    const validUrl = getValidWebLinkUrl(url);
    if (!validUrl) {
      return;
    }

    const nextText = `[${title}](${validUrl.href})`;
    if (linkEditor.mode === "edit") {
      const nextLines = lines.map((line, index) =>
        index === linkEditor.lineIndex ? { ...line, text: nextText } : line,
      );
      applyLineChange(nextLines, linkEditor.lineIndex, nextText.length);
      return;
    }

    const gapIndex = linkEditor.gapIndex;
    const indentLevel = getGapIndentLevel(lines, gapIndex);
    const nextLines = [
      ...lines.slice(0, gapIndex),
      { indentLevel, text: nextText },
      ...lines.slice(gapIndex),
    ];
    applyLineChange(nextLines, gapIndex, nextText.length);
  };

  const pasteAtGap = async (gapIndex) => {
    try {
      const text = await navigator.clipboard.readText();
      if (!text) {
        setClipboardText(null);
        return;
      }
      const indentLevel = getGapIndentLevel(lines, gapIndex);
      const nextLines = insertPastedLines(lines, gapIndex, text, indentLevel);
      applyLineChange(nextLines, gapIndex, 0);
    } catch {
      setClipboardText(null);
    }
  };

  const renderGap = (gapIndex) => {
    const hasClipboardText =
      clipboardText?.gapIndex === gapIndex && clipboardText.text.length > 0;
    return (
      <div
        key={`gap-${gapIndex}`}
        className={`outline-insertion-gap${activeGapIndex === gapIndex ? " is-active" : ""}`}
        role="group"
        aria-label="Insertion gap"
        tabIndex={0}
        ref={(element) => {
          gapRefs.current[gapIndex] = element;
        }}
        onMouseEnter={() => activateGap(gapIndex)}
        onMouseLeave={(event) => {
          if (!event.currentTarget.contains(document.activeElement)) {
            deactivateGap(gapIndex);
          }
        }}
        onFocus={(event) => {
          if (event.target === event.currentTarget) {
            activateGap(gapIndex);
          }
        }}
        onBlur={(event) => handleGapBlur(gapIndex, event)}
        onClick={(event) => {
          if (
            event.target === event.currentTarget &&
            activeGapRef.current !== gapIndex
          ) {
            activateGap(gapIndex);
          }
        }}
      >
        <div className="outline-gap-actions">
          <button
            type="button"
            className="outline-menu-button"
            aria-label="Insert blank line"
            title="Insert blank line"
            onClick={() => insertBlankLine(gapIndex)}
          >
            <img src={plusIcon} alt="" />
          </button>
          {hasClipboardText && (
            <button
              type="button"
              className="outline-menu-button"
              aria-label="Paste lines"
              title="Paste lines"
              onClick={() => pasteAtGap(gapIndex)}
            >
              <img src={pasteIcon} alt="" />
            </button>
          )}
          <button
            type="button"
            className="outline-menu-button outline-link-placeholder"
            aria-label="insert link"
            title="insert link"
            onClick={() => openLinkEditorForGap(gapIndex)}
          >
            <img src={globeIcon} alt="" />
          </button>
        </div>
      </div>
    );
  };

  function listItem(node) {
    const standaloneLink = parseStandaloneLinkLine(node.text);
    const hasEditableLink =
      standaloneLink &&
      !isForbiddenLinkProtocol(standaloneLink.url);
    const linkColor = hasEditableLink
      ? getOutlineLinkColor(standaloneLink.url)
      : null;

    return (
      <li className="outline-line-item" key={node.lineIndex}>
        <div
          className="outline-line-row"
          ref={(element) => {
            lineRowRefs.current[node.lineIndex] = element;
          }}
          onMouseLeave={(event) => {
            if (
              confirmingLine === node.lineIndex &&
              !event.currentTarget.contains(document.activeElement)
            ) {
              setConfirmingLine(null);
            }
          }}
          onBlur={(event) => {
            if (
              confirmingLine === node.lineIndex &&
              !event.currentTarget.contains(event.relatedTarget) &&
              !event.currentTarget.querySelector(".outline-gutter")?.matches(":hover")
            ) {
              setConfirmingLine(null);
            }
          }}
        >
          <div className="outline-gutter">
            <button
              type="button"
              className="outline-line-activate"
              ref={(element) => {
                lineActivationRefs.current[node.lineIndex] = element;
              }}
              aria-label="Show line controls"
              title="Show line controls"
            >
              <span
                aria-hidden="true"
                className={linkColor ? `outline-link-marker outline-link-marker-${linkColor}` : undefined}
              >
                •
              </span>
            </button>
            <div className="outline-line-actions">
              {confirmingLine === node.lineIndex ? (
                <button
                  type="button"
                  className="outline-delete-confirm"
                  ref={deleteConfirmButtonRef}
                  onClick={() => {
                    const nextLines = deleteLineAndPromoteDescendants(
                      lines,
                      node.lineIndex,
                    );
                    const nextFocusIndex = Math.min(
                      node.lineIndex,
                      nextLines.length - 1,
                    );
                    applyLineChange(
                      nextLines,
                      nextFocusIndex,
                      0,
                    );
                  }}
                >
                  DELETE
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    className="outline-menu-button"
                    aria-label="Copy line text"
                    title="Copy line text"
                    onClick={() => handleCopy(node.text)}
                  >
                    <img src={copyIcon} alt="" />
                  </button>
                  {hasEditableLink && (
                    <button
                      type="button"
                      className="outline-menu-button"
                      aria-label="Edit link"
                      title="Edit link"
                      onClick={() => openLinkEditorForLine(node.lineIndex)}
                    >
                      <img src={pencilIcon} alt="" />
                    </button>
                  )}
                  <button
                    type="button"
                    className="outline-menu-button outline-trash-button"
                    aria-label="Delete line"
                    title="Delete line"
                    onClick={() => {
                      setConfirmingLine(node.lineIndex);
                      requestAnimationFrame(() =>
                        deleteConfirmButtonRef.current?.focus(),
                      );
                    }}
                  >
                    <img src={trashIcon} alt="" />
                  </button>
                </>
              )}
            </div>
          </div>
          <TextLine
            text={node.text}
            indentLevel={node.indentLevel}
            onChangeText={(newText) =>
              handleChangeText(node.lineIndex, newText)
            }
            onKeyDown={(event) => handleKeyDown(node.lineIndex, event)}
            textAreaRef={(element) => {
              textAreaRefs.current[node.lineIndex] = element;
            }}
          />
        </div>
        {renderGap(node.lineIndex + 1)}
        {node.children.length > 0 && (
          <ul>{node.children.map((child) => listItem(child))}</ul>
        )}
      </li>
    );
  }

  const nodes = nestify(lines);

  return (
    <div className="file-edit-text">
      {renderGap(0)}
      {nodes.length > 0 && <ul>{nodes.map((node) => listItem(node))}</ul>}
      {linkEditor && (
        <WebLinkWindow
          initialLink={linkEditor.initialLink}
          dialogTitle={linkEditor.mode === "edit" ? "Edit Web Link" : "New Web Link"}
          onConfirm={handleConfirmLink}
          onCancel={() => setLinkEditor(null)}
        />
      )}
    </div>
  );
}

export default FileEditText;
