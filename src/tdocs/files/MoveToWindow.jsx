import React, { useMemo, useState } from "react";
import {
  findDirectoryByPath,
  getDisplayPath,
  goToParentDirectory,
  navigateToDirectory,
} from "./fileSystemService";

function isSamePath(leftPath, rightPath) {
  return (
    leftPath.length === rightPath.length &&
    leftPath.every((segment, index) => segment === rightPath[index])
  );
}

function isPathInside(path, parentPath) {
  return (
    path.length >= parentPath.length &&
    parentPath.every((segment, index) => path[index] === segment)
  );
}

function MoveToWindow({ tree, sourcePath, sourceItem, sourceItems, onConfirm, onCancel }) {
  const [browserPath, setBrowserPath] = useState(sourcePath);
  const [selectedPath, setSelectedPath] = useState(sourcePath);
  const movingItems = sourceItems ?? (sourceItem ? [sourceItem] : []);
  const browserDirectory = findDirectoryByPath(tree, browserPath);
  const directories = useMemo(
    () =>
      (browserDirectory?.children ?? [])
        .filter((item) => item.type === "dir")
        .sort((left, right) => left.name.localeCompare(right.name)),
    [browserDirectory],
  );

  function handleGoBack() {
    setBrowserPath((path) => goToParentDirectory(path));
  }

  function handleMove() {
    onConfirm(selectedPath);
  }

  function isDestinationDisabled(destinationPath) {
    return movingItems.some((item) => {
      if (item.type !== 'dir') {
        return false;
      }
      const itemPath = [...sourcePath, item.name];
      return isPathInside(destinationPath, itemPath);
    });
  }

  const currentDirectoryDisabled = isDestinationDisabled(browserPath);
  const moveTitle = movingItems.length === 1
    ? `Move "${movingItems[0].name}" to...`
    : `Move ${movingItems.length} selected items to...`;

  return (
    <div className="tdocs-files-prompt-overlay">
      <div
        className="tdocs-files-prompt-card tdocs-files-move-card"
        role="dialog"
        aria-modal="true"
        aria-labelledby="move-prompt-title"
      >
        <div id="move-prompt-title" className="tdocs-files-prompt-title">
          {moveTitle}
        </div>
        <div className="tdocs-files-move-browser">
          <div className="tdocs-files-move-toolbar">
            <button
              type="button"
              className="tdocs-files-back-button"
              onClick={handleGoBack}
              disabled={browserPath.length === 0}
              aria-label="Go to parent directory"
            >
              ←
            </button>
            <span>{getDisplayPath(browserPath)}</span>
            <button
              type="button"
              className="tdocs-files-move-current-button"
              onClick={() => setSelectedPath(browserPath)}
              disabled={currentDirectoryDisabled}
            >
              Select this directory
            </button>
          </div>
          <div className="tdocs-files-move-list">
            {directories.map((directory) => {
              const directoryPath = navigateToDirectory(
                browserPath,
                directory.name,
              );
              const isDisabled = isDestinationDisabled(directoryPath);
              const isSelected = isSamePath(selectedPath, directoryPath);

              return (
                <div
                  className={`tdocs-files-move-item${isSelected ? " is-selected" : ""}`}
                  key={directory.name}
                >
                  <button
                    type="button"
                    className="tdocs-files-link tdocs-files-move-name"
                    onClick={() => setBrowserPath(directoryPath)}
                    disabled={isDisabled}
                  >
                    <span aria-hidden="true">📁</span>
                    {directory.name}
                  </button>
                  <button
                    type="button"
                    className="tdocs-files-move-select"
                    onClick={() => setSelectedPath(directoryPath)}
                    disabled={isDisabled}
                    aria-pressed={isSelected}
                  >
                    {isSelected ? "Selected" : "Select"}
                  </button>
                </div>
              );
            })}
            {directories.length === 0 ? (
              <div className="tdocs-files-move-empty">No subdirectories</div>
            ) : null}
          </div>
        </div>
        <div className="tdocs-files-move-selected">
          Destination: {getDisplayPath(selectedPath)}
        </div>
        <div className="tdocs-files-prompt-actions">
          <button
            type="button"
            onClick={handleMove}
            disabled={isDestinationDisabled(selectedPath)}
          >
            Move
          </button>
          <button type="button" onClick={onCancel}>
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}

export default MoveToWindow;
