import React, { useEffect, useMemo, useRef, useState } from 'react';
import ConfirmationDialog from '../ConfirmationDialog.jsx';
import FileNameWindow from './FileNameWindow';
import MoveToWindow from './MoveToWindow';
import WebLinkWindow from './WebLinkWindow';
import './FilesPage.css';
import {
  addItem,
  addWebLink,
  collapseDescendantFolders,
  deleteItem,
  explodeFolder,
  findDirectoryByPath,
  getDescendantItems,
  getDirectoryItems,
  getDisplayPath,
  navigateToDirectory,
  goToParentDirectory,
  moveItem,
  renameItem,
  saveTreeToStorage,
  updateWebLink,
} from './fileSystemService';

function FileNodeIcon({ item }) {
  if (item.type === 'dir') return '📁';
  if (item.type === 'web') return '🌐';
  if (item.type !== 'macro') return '📄';

  return (
    <svg
      className="tdocs-files-macro-icon"
      viewBox="0 0 24 24"
      width="20"
      height="20"
      aria-hidden="true"
      focusable="false"
    >
      <circle cx="12" cy="12" r="9" />
      <path d="M10 8.5 16 12l-6 3.5z" />
    </svg>
  );
}

function FilesPage({
  tree,
  username,
  onTreeChange,
  onOpenFile,
  onCreateMacro,
  onStartMacroRecording,
  onPlayMacro,
  playbackActive = false,
  trashCans = [],
  onTrashCansChange = () => {},
}) {
  const [directoryTree, setDirectoryTree] = useState(tree);
  const [currentPath, setCurrentPath] = useState([]);
  const [menuOpen, setMenuOpen] = useState(false);
  const [macroSubmenuOpen, setMacroSubmenuOpen] = useState(false);
  const [activeMenuItemKey, setActiveMenuItemKey] = useState(null);
  const [deleteMenuItemKey, setDeleteMenuItemKey] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [explodeTarget, setExplodeTarget] = useState(null);
  const [trashTarget, setTrashTarget] = useState(null);
  const [moveTarget, setMoveTarget] = useState(null);
  const [selectedTrashCanId, setSelectedTrashCanId] = useState('');
  const [promptKind, setPromptKind] = useState(null);
  const [promptTarget, setPromptTarget] = useState(null);
  const [newName, setNewName] = useState('');
  const [webLinkTarget, setWebLinkTarget] = useState(null);
  const [statusMessage, setStatusMessage] = useState('');
  const [selectMode, setSelectMode] = useState(false);
  const [selectedItemKeys, setSelectedItemKeys] = useState(() => new Set());
  const [batchMenuOpen, setBatchMenuOpen] = useState(false);
  const [batchDeleteMenuOpen, setBatchDeleteMenuOpen] = useState(false);
  const [batchMoveTarget, setBatchMoveTarget] = useState(null);
  const [batchTrashTarget, setBatchTrashTarget] = useState(null);
  const [batchDeleteTarget, setBatchDeleteTarget] = useState(null);
  const [investigationTarget, setInvestigationTarget] = useState(null);
  const [collapseInvestigationOpen, setCollapseInvestigationOpen] = useState(false);
  const nameInputRef = useRef(null);

  useEffect(() => {
    setDirectoryTree(tree);
  }, [tree]);

  useEffect(() => {
    saveTreeToStorage(directoryTree, window.localStorage, username);
    onTreeChange?.(directoryTree);
  }, [directoryTree, onTreeChange, username]);

  useEffect(() => {
    if (promptKind) {
      nameInputRef.current?.focus();
    }
  }, [promptKind]);

  useEffect(() => {
    setStatusMessage('');
  }, [currentPath]);

  const currentDirectory = useMemo(
    () => findDirectoryByPath(directoryTree, currentPath),
    [directoryTree, currentPath],
  );

  const directoryItems = useMemo(() => {
    const items = getDirectoryItems(directoryTree, currentPath);
    return [...items].sort((left, right) => left.name.localeCompare(right.name));
  }, [directoryTree, currentPath]);

  const displayPath = getDisplayPath(currentPath);
  const investigationItems = useMemo(() => {
    if (!investigationTarget) {
      return [];
    }

    return getDescendantItems(directoryTree, investigationTarget.folderPath)
      .map((entry, traversalIndex) => ({ ...entry, traversalIndex }))
      .sort((left, right) =>
        left.item.name.localeCompare(right.item.name)
        || left.traversalIndex - right.traversalIndex,
      );
  }, [directoryTree, investigationTarget]);

  function getItemKey(item, index) {
    return `${item.type}-${item.name}-${index}`;
  }

  const selectedItems = useMemo(
    () => directoryItems.filter((item, index) => selectedItemKeys.has(getItemKey(item, index))),
    [directoryItems, selectedItemKeys],
  );
  const selectedTypes = useMemo(
    () => new Set(selectedItems.map((item) => item.type)),
    [selectedItems],
  );
  const onlyFilesSelected = selectedItems.length > 0
    && selectedItems.every((item) => item.type === 'file' || item.type === 'macro');
  const onlyFoldersSelected = selectedItems.length > 0
    && selectedTypes.size === 1
    && selectedTypes.has('dir');

  function enterSelectMode() {
    setSelectMode(true);
    setSelectedItemKeys(new Set());
    setMenuOpen(false);
    setActiveMenuItemKey(null);
    setDeleteMenuItemKey(null);
  }

  function exitSelectMode() {
    setSelectMode(false);
    setSelectedItemKeys(new Set());
    setBatchMenuOpen(false);
    setBatchDeleteMenuOpen(false);
  }

  function toggleSelectedItem(itemKey) {
    setSelectedItemKeys((currentKeys) => {
      const nextKeys = new Set(currentKeys);
      if (nextKeys.has(itemKey)) {
        nextKeys.delete(itemKey);
      } else {
        nextKeys.add(itemKey);
      }
      return nextKeys;
    });
  }

  function handleOpenDirectory(nextDirectoryName) {
    setCurrentPath((previousPath) => navigateToDirectory(previousPath, nextDirectoryName));
    setMenuOpen(false);
    setActiveMenuItemKey(null);
    setDeleteMenuItemKey(null);
    if (selectMode) {
      setSelectedItemKeys(new Set());
      setBatchMenuOpen(false);
    }
  }

  function handleInvestigateFolder(item) {
    setInvestigationTarget({
      folderName: item.name,
      folderPath: [...currentPath, item.name],
      previousPath: [...currentPath],
    });
    setActiveMenuItemKey(null);
    setDeleteMenuItemKey(null);
    setMenuOpen(false);
  }

  function handleLeaveInvestigation() {
    if (
      investigationTarget
      && (
        currentPath.length !== investigationTarget.previousPath.length
        || currentPath.some((segment, index) => segment !== investigationTarget.previousPath[index])
      )
    ) {
      setCurrentPath([...investigationTarget.previousPath]);
    }
    setInvestigationTarget(null);
    setCollapseInvestigationOpen(false);
  }

  function handleCollapseInvestigation() {
    if (!investigationTarget) {
      return;
    }

    const nextTree = collapseDescendantFolders(
      directoryTree,
      investigationTarget.folderPath,
    );

    if (nextTree !== directoryTree) {
      setDirectoryTree(nextTree);
    }
    setCollapseInvestigationOpen(false);
  }

  function handleGoBack() {
    setCurrentPath((previousPath) => goToParentDirectory(previousPath));
    setMenuOpen(false);
    setActiveMenuItemKey(null);
    setDeleteMenuItemKey(null);
    if (selectMode) {
      setSelectedItemKeys(new Set());
      setBatchMenuOpen(false);
    }
  }

  function handleAddItem(kind) {
    setPromptKind(kind);
    setPromptTarget(null);
    setNewName('');
    setMenuOpen(false);
    setMacroSubmenuOpen(false);
    setActiveMenuItemKey(null);
    setDeleteMenuItemKey(null);
  }

  function handleAddWebLink() {
    setWebLinkTarget({ mode: 'create', item: null });
    setMenuOpen(false);
  }

  function handleEditWebLink(index, item) {
    setWebLinkTarget({ mode: 'edit', index, item });
    setActiveMenuItemKey(null);
  }

  function handleConfirmWebLink({ url, title, automaticName, titleRequest }) {
    const targetItem = webLinkTarget?.item;
    const itemId = targetItem?.id ?? `web-${Date.now()}-${Math.random().toString(36).slice(2)}`;
    const nextTree = webLinkTarget?.mode === 'edit'
      ? updateWebLink(directoryTree, currentPath, itemId, url, title)
      : addWebLink(directoryTree, currentPath, url, title, itemId);

    if (nextTree === directoryTree) {
      return;
    }

    setDirectoryTree(nextTree);
    setWebLinkTarget(null);

    if (automaticName && titleRequest) {
      titleRequest.then((pageTitle) => {
        if (pageTitle) {
          setDirectoryTree((currentTree) =>
            updateWebLink(currentTree, currentPath, itemId, url, pageTitle),
          );
        }
      });
    }
  }

  function toggleItemMenu(itemKey) {
    setActiveMenuItemKey((currentKey) => (currentKey === itemKey ? null : itemKey));
    setDeleteMenuItemKey(null);
    setMenuOpen(false);
  }

  function handleRenameItem(index, item) {
    if (item.type === 'macro') {
      try {
        JSON.parse(item.content);
      } catch {
        setStatusMessage('Convert this invalid macro to a text file before renaming it.');
        setActiveMenuItemKey(null);
        return;
      }
    }
    setPromptKind('rename');
    setPromptTarget({ index, item });
    setNewName(item.name);
    setActiveMenuItemKey(null);
    setDeleteMenuItemKey(null);
    setMenuOpen(false);
  }

  function handleOpenDeleteMenu(itemKey) {
    setDeleteMenuItemKey(itemKey);
  }

  function handleDeleteForevermore() {
    if (batchDeleteTarget) {
      let nextTree = directoryTree;
      const names = batchDeleteTarget.items.map((item) => item.name);

      for (const name of names) {
        const currentItems = getDirectoryItems(nextTree, currentPath);
        const itemIndex = currentItems.findIndex((item) => item.name === name);
        if (itemIndex >= 0) {
          nextTree = deleteItem(nextTree, currentPath, itemIndex);
        }
      }

      if (nextTree !== directoryTree) {
        setDirectoryTree(nextTree);
        setStatusMessage(`${names.length} item${names.length === 1 ? '' : 's'} deleted.`);
      }
      setBatchDeleteTarget(null);
      setBatchDeleteMenuOpen(false);
      setBatchMenuOpen(false);
      setSelectedItemKeys(new Set());
      return;
    }

    if (!deleteTarget) {
      return;
    }

    handleDeleteItem(deleteTarget.index, deleteTarget.item);
    setDeleteTarget(null);
    setDeleteMenuItemKey(null);
  }

  function handleOpenTrashPrompt(index, item) {
    setTrashTarget({ index, item });
    setSelectedTrashCanId(trashCans[0]?.id ?? '');
    setDeleteMenuItemKey(null);
    setActiveMenuItemKey(null);
  }

  function handleMoveToTrash() {
    if (!selectedTrashCanId) {
      return;
    }

    const targets = batchTrashTarget?.items ?? (trashTarget ? [trashTarget.item] : []);
    if (targets.length === 0) {
      setTrashTarget(null);
      setBatchTrashTarget(null);
      setSelectedTrashCanId('');
      return;
    }

    let nextTree = directoryTree;
    const trashItems = [];
    const timestamp = Date.now();

    for (const targetItem of targets) {
      const currentItems = getDirectoryItems(nextTree, currentPath);
      const itemIndex = currentItems.findIndex((item) => item.name === targetItem.name);
      if (itemIndex < 0) {
        continue;
      }

      const removedTree = deleteItem(nextTree, currentPath, itemIndex);
      if (removedTree !== nextTree) {
        nextTree = removedTree;
        trashItems.push({
          id: `${selectedTrashCanId}-${timestamp}-${trashItems.length}`,
          originalFolderPath: displayPath,
          originalFilename: targetItem.name,
          deletedAt: new Date().toISOString(),
          item: targetItem,
        });
      }
    }

    if (trashItems.length === 0) {
      setTrashTarget(null);
      setBatchTrashTarget(null);
      setSelectedTrashCanId('');
      return;
    }

    onTrashCansChange((currentTrashCans) =>
      (currentTrashCans ?? []).map((trashCan) =>
        trashCan.id === selectedTrashCanId
          ? { ...trashCan, items: [...(trashCan.items ?? []), ...trashItems] }
          : trashCan,
      ),
    );
    onTreeChange?.(nextTree);
    setDirectoryTree(nextTree);
    setTrashTarget(null);
    setBatchTrashTarget(null);
    setSelectedTrashCanId('');
    setSelectedItemKeys(new Set());
    setBatchMenuOpen(false);
    setStatusMessage(`${trashItems.length} item${trashItems.length === 1 ? '' : 's'} moved to trash.`);
  }

  function handleDeleteItem(index, item = null) {
    const currentItems = getDirectoryItems(directoryTree, currentPath);
    const itemIndex = item ? currentItems.findIndex((child) => child === item) : index;
    const targetItem = currentItems[itemIndex];
    const nextTree = deleteItem(directoryTree, currentPath, itemIndex);

    if (nextTree === directoryTree) {
      return;
    }

    setDirectoryTree(nextTree);
    setActiveMenuItemKey(null);
    setDeleteMenuItemKey(null);
    setStatusMessage(`${targetItem.name} deleted.`);
  }

  function handleExplodeFolder() {
    if (!explodeTarget) {
      return;
    }

    const nextTree = explodeFolder(directoryTree, currentPath, explodeTarget.index);

    if (nextTree === directoryTree) {
      return;
    }

    setDirectoryTree(nextTree);
    setExplodeTarget(null);
    setActiveMenuItemKey(null);
    setStatusMessage(`${explodeTarget.item.name} exploded.`);
  }

  function handleMoveItem(index, item) {
    const sourceIndex = currentDirectory?.children?.findIndex((child) => child === item) ?? -1;
    setMoveTarget({ index: sourceIndex, item, sourcePath: currentPath });
    setActiveMenuItemKey(null);
    setDeleteMenuItemKey(null);
  }

  function handleConfirmMove(targetPath) {
    if (batchMoveTarget) {
      let nextTree = directoryTree;
      let movedCount = 0;

      for (const targetItem of batchMoveTarget.items) {
        const sourceDirectory = findDirectoryByPath(nextTree, currentPath);
        const itemIndex = sourceDirectory?.children?.findIndex(
          (item) => item.name === targetItem.name,
        ) ?? -1;

        if (itemIndex >= 0) {
          const movedTree = moveItem(nextTree, currentPath, itemIndex, targetPath);
          if (movedTree !== nextTree) {
            nextTree = movedTree;
            movedCount += 1;
          }
        }
      }

      if (movedCount > 0) {
        setDirectoryTree(nextTree);
        setStatusMessage(`${movedCount} item${movedCount === 1 ? '' : 's'} moved to ${getDisplayPath(targetPath)}.`);
      } else {
        setStatusMessage('The selected items are already in that directory.');
      }
      setBatchMoveTarget(null);
      setSelectedItemKeys(new Set());
      setBatchMenuOpen(false);
      return;
    }

    if (!moveTarget) {
      return;
    }

    const nextTree = moveItem(directoryTree, moveTarget.sourcePath, moveTarget.index, targetPath);

    if (nextTree === directoryTree) {
      setStatusMessage(`${moveTarget.item.name} is already in that directory.`);
      setMoveTarget(null);
      return;
    }

    setDirectoryTree(nextTree);
    setMoveTarget(null);
    setStatusMessage(`${moveTarget.item.name} moved to ${getDisplayPath(targetPath)}.`);
  }

  function handleDownloadItem(item) {
    if (item.type !== 'file' && item.type !== 'macro') {
      return;
    }

    const blob = new Blob([item.content ?? ''], { type: 'text/plain;charset=utf-8' });
    const objectUrl = window.URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = objectUrl;
    anchor.download = item.name;
    anchor.click();
    window.URL.revokeObjectURL(objectUrl);
    setActiveMenuItemKey(null);
    setDeleteMenuItemKey(null);
  }

  function validateNewName(trimmedName) {
    if (!trimmedName) {
      return 'Please enter a name.';
    }

    if (promptKind === 'rename' && promptTarget) {
      const currentItem = currentDirectory?.children?.[promptTarget.index];
      if (currentItem && currentItem.name === trimmedName) {
        return 'Please choose a different name.';
      }
    }

    const nameExists = currentDirectory?.children?.some((child, index) => {
      const isSameTarget = promptKind === 'rename' && promptTarget && index === promptTarget.index;
      return !isSameTarget && child.name.toLowerCase() === trimmedName.toLowerCase();
    });

    if (nameExists) {
      return 'That name already exists in this directory.';
    }

    return '';
  }

  function handleConfirmNewItem(trimmedName) {
    let nextTree = directoryTree;

    if (promptKind === 'rename' && promptTarget) {
      nextTree = renameItem(directoryTree, currentPath, promptTarget.index, trimmedName);
    } else if (promptKind === 'file' || promptKind === 'folder') {
      nextTree = addItem(directoryTree, currentPath, promptKind, trimmedName);
    } else if (promptKind === 'macro') {
      const error = onCreateMacro?.(trimmedName, currentPath);
      if (error) {
        setStatusMessage(error);
        setPromptKind(null);
        setNewName('');
        return;
      }
    } else if (promptKind === 'record-macro') {
      onStartMacroRecording?.(trimmedName, currentPath);
    }

    if (
      promptKind !== 'macro'
      && promptKind !== 'record-macro'
      && nextTree === directoryTree
    ) {
      return;
    }

    if (promptKind !== 'macro' && promptKind !== 'record-macro') {
      setDirectoryTree(nextTree);
    }
    setPromptKind(null);
    setPromptTarget(null);
    setNewName('');
  }

  function handleCancelNewItem() {
    setPromptKind(null);
    setPromptTarget(null);
    setNewName('');
  }

  if (investigationTarget) {
    return (
      <section className="tdocs-tab-screen tdocs-files-screen tdocs-files-investigation">
        <div className="tdocs-files-topbar">
          <button
            type="button"
            className="tdocs-files-back-button"
            onClick={handleLeaveInvestigation}
            aria-label="Return to Files"
          >
            ←
          </button>
          <div className="tdocs-files-path-label tdocs-files-investigation-path">
            {`Investigation of ${getDisplayPath(investigationTarget.folderPath)}`}
          </div>
        </div>

        <div className="tdocs-files-list tdocs-files-investigation-list">
          {investigationItems.length > 0 ? (
            investigationItems.map(({ item, path }, index) => (
              <div
                className="tdocs-files-item tdocs-files-investigation-item"
                key={`${item.type}-${item.name}-${path.join('/')}-${index}`}
              >
                <div className="tdocs-files-item-left">
                  <span className="tdocs-files-item-icon" aria-hidden="true">
                    <FileNodeIcon item={item} />
                  </span>
                  <button
                    type="button"
                    className="tdocs-files-item-name tdocs-files-link"
                    onClick={() => item.type === 'web'
                      ? window.open(item.url, '_blank', 'noopener,noreferrer')
                      : onOpenFile?.({
                        type: item.type,
                        name: item.name,
                        content: item.content ?? '',
                        path,
                      })}
                  >
                    {item.name}
                  </button>
                </div>
              </div>
            ))
          ) : (
            <div className="tdocs-files-investigation-empty">
              No diamonds to mine.
            </div>
          )}
        </div>

        <div className="tdocs-files-add-row tdocs-files-investigation-collapse-row">
          <button
            type="button"
            className="tdocs-files-investigation-collapse-button"
            onClick={() => setCollapseInvestigationOpen(true)}
            aria-label="Collapse all descendant folders"
            title="Collapse all descendant folders"
          >
            <svg
              viewBox="0 0 32 32"
              width="24"
              height="24"
              aria-hidden="true"
              focusable="false"
            >
              <path d="M4 16h24M10 5v9m-4-4 4 4 4-4M22 27v-9m-4 4 4-4 4 4" />
            </svg>
          </button>
        </div>

        {collapseInvestigationOpen ? (
          <ConfirmationDialog
            title={`Explode all descendant folders in "${investigationTarget.folderName}"?`}
            message="All contents will move into this folder, and every descendant folder will be permanently deleted."
            confirmLabel="Collapse"
            cancelLabel="Cancel"
            destructive
            onConfirm={handleCollapseInvestigation}
            onCancel={() => setCollapseInvestigationOpen(false)}
          />
        ) : null}
      </section>
    );
  }

  return (
    <section className="tdocs-tab-screen tdocs-files-screen">
      <div className="tdocs-files-topbar">
        <button
          type="button"
          className="tdocs-files-back-button"
          onClick={handleGoBack}
          disabled={currentPath.length === 0}
          aria-label="Go to parent directory"
        >
          ←
        </button>
        <div className="tdocs-files-path-label">{displayPath}</div>
        <div className="tdocs-files-select-controls">
          {!selectMode ? (
            <button type="button" onClick={enterSelectMode}>
              Select
            </button>
          ) : (
            <button type="button" onClick={exitSelectMode}>
              Done
            </button>
          )}
          {selectMode && selectedItems.length > 0 ? (
            <div className="tdocs-files-batch-menu-container">
              <button
                type="button"
                className="tdocs-files-batch-menu-button"
                aria-label="Selected item actions"
                aria-haspopup="menu"
                aria-expanded={batchMenuOpen}
                onClick={() => setBatchMenuOpen((open) => !open)}
              >
                ⋯
              </button>
              {batchMenuOpen ? (
                <div className="tdocs-files-menu tdocs-files-batch-menu" role="menu">
                  <button type="button" onClick={() => {
                    setBatchMoveTarget({ items: selectedItems, sourcePath: currentPath });
                    setBatchMenuOpen(false);
                  }}>
                    Move to...
                  </button>
                  {onlyFilesSelected ? (
                    <div className="tdocs-files-submenu-container">
                      <button
                        type="button"
                        className="tdocs-files-delete-option"
                        aria-haspopup="menu"
                        aria-expanded={batchDeleteMenuOpen}
                        onMouseOver={() => setBatchDeleteMenuOpen(true)}
                        onClick={() => setBatchDeleteMenuOpen((open) => !open)}
                      >
                        Delete
                      </button>
                      <div
                        className="tdocs-files-submenu tdocs-files-menu"
                        role="menu"
                        hidden={!batchDeleteMenuOpen}
                        onMouseEnter={() => setBatchDeleteMenuOpen(true)}
                      >
                        <button type="button" onClick={() => {
                          setBatchTrashTarget({ items: selectedItems });
                          setSelectedTrashCanId(trashCans[0]?.id ?? '');
                          setBatchDeleteMenuOpen(false);
                          setBatchMenuOpen(false);
                        }}>
                          To Trash...
                        </button>
                        <button type="button" onClick={() => {
                          setBatchDeleteTarget({ items: selectedItems });
                          setBatchDeleteMenuOpen(false);
                          setBatchMenuOpen(false);
                        }}>
                          Forevermore
                        </button>
                      </div>
                    </div>
                  ) : null}
                </div>
              ) : null}
            </div>
          ) : null}
        </div>
      </div>

      <div className="tdocs-files-list">
        {directoryItems.map((item, index) => {
          const itemKey = getItemKey(item, index);
          const isMenuOpen = activeMenuItemKey === itemKey;
          const isSelected = selectedItemKeys.has(itemKey);

          return (
            <div className="tdocs-files-item" key={itemKey}>
              <div className="tdocs-files-item-left">
                <span className="tdocs-files-item-icon" aria-hidden="true">
                  <FileNodeIcon item={item} />
                </span>
                {item.type === 'dir' ? (
                  <button
                    type="button"
                    className="tdocs-files-item-name tdocs-files-link"
                    onClick={() => handleOpenDirectory(item.name)}
                  >
                    {item.name}
                  </button>
                ) : (
                  <button
                    type="button"
                    className="tdocs-files-item-name tdocs-files-link"
                    onClick={() => item.type === 'web'
                      ? window.open(item.url, '_blank', 'noopener,noreferrer')
                      : onOpenFile?.({
                        type: item.type,
                        name: item.name,
                        content: item.content ?? '',
                        path: [...currentPath, item.name],
                      })}
                  >
                    {item.name}
                  </button>
                )}
              </div>

              <div className="tdocs-files-item-actions">
                {selectMode ? (
                  <input
                    type="checkbox"
                    className="tdocs-files-item-checkbox"
                    checked={isSelected}
                    onChange={() => toggleSelectedItem(itemKey)}
                    aria-label={`Select ${item.name}`}
                  />
                ) : (
                  <button
                    type="button"
                    className="tdocs-files-item-action-button"
                    onClick={() => toggleItemMenu(itemKey)}
                    aria-label={`More actions for ${item.name}`}
                  >
                    ⋯
                  </button>
                )}

                {!selectMode && isMenuOpen ? (
                  <div className="tdocs-files-menu">
                    {item.type === 'web' ? (
                      <button type="button" onClick={() => handleEditWebLink(index, item)}>
                        Edit
                      </button>
                    ) : (
                      <button type="button" onClick={() => handleRenameItem(index, item)}>
                        Rename
                      </button>
                    )}
                    {item.type === 'web' ? (
                      <button type="button" onClick={() => {
                        setDeleteTarget({ index, item });
                        setActiveMenuItemKey(null);
                      }}>
                        Delete Forevermore
                      </button>
                    ) : null}
                    {item.type === 'file' || item.type === 'macro' ? (
                      <div className="tdocs-files-submenu-container">
                        <button
                          type="button"
                          className="tdocs-files-delete-option"
                          aria-haspopup="menu"
                          aria-expanded={deleteMenuItemKey === itemKey}
                          onMouseOver={() => handleOpenDeleteMenu(itemKey)}
                          onClick={() => handleOpenDeleteMenu(itemKey)}
                        >
                          Delete
                        </button>
                        <div
                          className="tdocs-files-submenu tdocs-files-menu"
                          role="menu"
                          hidden={deleteMenuItemKey !== itemKey}
                          onMouseEnter={() => handleOpenDeleteMenu(itemKey)}
                        >
                          <button
                            type="button"
                            disabled={playbackActive}
                            onClick={() => {
                              setDeleteTarget({ index, item });
                              setActiveMenuItemKey(null);
                            }}
                          >
                            Delete Forevermore
                          </button>
                          <button
                            type="button"
                            onClick={() => handleOpenTrashPrompt(index, item)}
                          >
                            To Trash...
                          </button>
                        </div>
                      </div>
                    ) : null}
                    {item.type === 'dir' ? (
                      <>
                        <button type="button" onClick={() => handleInvestigateFolder(item)}>
                          Investigate
                        </button>
                        <button type="button" onClick={() => {
                          const sourceIndex = currentDirectory?.children?.findIndex((child) => child === item) ?? -1;
                          setExplodeTarget({ index: sourceIndex, item });
                          setActiveMenuItemKey(null);
                        }}>
                          Explode
                        </button>
                      </>
                    ) : null}
                    <button type="button" onClick={() => handleMoveItem(index, item)}>
                      Move to...
                    </button>
                    {item.type === 'file' || item.type === 'macro' ? (
                      <button type="button" onClick={() => handleDownloadItem(item)}>
                        Download
                      </button>
                    ) : null}
                    {item.type === 'macro' ? (
                      <button
                        type="button"
                        onClick={() => {
                          onPlayMacro?.(item);
                          setActiveMenuItemKey(null);
                        }}
                      >
                        Play
                      </button>
                    ) : null}
                  </div>
                ) : null}
              </div>
            </div>
          );
        })}

        <div className="tdocs-files-add-row">
          <button
            type="button"
            className="tdocs-files-add-button"
            onClick={() => {
              setMenuOpen((open) => !open);
              setMacroSubmenuOpen(false);
            }}
            aria-label="Create a new file or folder"
          >
            +
          </button>

          {menuOpen ? (
            <div className="tdocs-files-menu">
              <button type="button" onClick={() => handleAddItem('file')}>
                File
              </button>
              <button type="button" onClick={() => handleAddItem('folder')}>
                Folder
              </button>
              <button type="button" onClick={handleAddWebLink}>
                Web
              </button>
              <div className="tdocs-files-submenu-container tdocs-files-create-submenu-container">
                <button
                  type="button"
                  aria-haspopup="menu"
                  aria-expanded={macroSubmenuOpen}
                  onClick={() => setMacroSubmenuOpen((open) => !open)}
                >
                  Macro…
                </button>
                <div
                  className="tdocs-files-submenu tdocs-files-menu"
                  role="menu"
                  hidden={!macroSubmenuOpen}
                >
                  <button type="button" onClick={() => handleAddItem('macro')}>
                    Create empty
                  </button>
                  <button type="button" onClick={() => handleAddItem('record-macro')}>
                    Record
                  </button>
                </div>
              </div>
            </div>
          ) : null}
        </div>
      </div>

      {statusMessage ? <div className="tdocs-files-status">{statusMessage}</div> : null}

      {promptKind ? (
        <FileNameWindow
          title={promptKind === 'rename'
            ? 'Rename item'
            : promptKind === 'macro'
              ? 'New macro'
              : promptKind === 'record-macro'
                ? 'Record a macro'
                : `New ${promptKind === 'file' ? 'file' : 'folder'}`}
          isFolder={promptKind === 'folder'}
          isMacro={promptKind === 'macro'
            || promptKind === 'record-macro'
            || (promptKind === 'rename' && promptTarget?.item.type === 'macro')}
          value={newName}
          onChange={setNewName}
          onConfirm={handleConfirmNewItem}
          onCancel={handleCancelNewItem}
          validateName={validateNewName}
          inputRef={nameInputRef}
        />
      ) : null}

      {webLinkTarget ? (
        <WebLinkWindow
          key={webLinkTarget.item?.id ?? 'new-web-link'}
          initialLink={webLinkTarget.item}
          onConfirm={handleConfirmWebLink}
          onCancel={() => setWebLinkTarget(null)}
          validateName={(name) => {
            const nameExists = currentDirectory?.children?.some(
              (child) => child.name.toLowerCase() === name.toLowerCase()
                && child.id !== webLinkTarget.item?.id,
            );
            return nameExists ? 'That name already exists in this directory.' : '';
          }}
        />
      ) : null}

      {deleteTarget ? (
        <div className="tdocs-files-prompt-overlay">
          <div className="tdocs-files-prompt-card" role="alertdialog" aria-modal="true">
            <div className="tdocs-files-prompt-title">
              Are you sure you want to delete &quot;{deleteTarget.item.name}&quot; forevermore?
            </div>
            <div className="tdocs-files-prompt-actions">
              <button type="button" className="tdocs-files-danger-button" onClick={handleDeleteForevermore}>
                Delete
              </button>
              <button type="button" onClick={() => setDeleteTarget(null)}>
                Cancel
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {explodeTarget ? (
        <div className="tdocs-files-prompt-overlay">
          <div className="tdocs-files-prompt-card" role="alertdialog" aria-modal="true">
            <div className="tdocs-files-prompt-title">
              Explode &quot;{explodeTarget.item.name}&quot;?
            </div>
            <div>
              All items inside this folder will move here, and the folder will be permanently deleted.
            </div>
            <div className="tdocs-files-prompt-actions">
              <button type="button" className="tdocs-files-danger-button" onClick={handleExplodeFolder}>
                Explode
              </button>
              <button type="button" onClick={() => setExplodeTarget(null)}>
                Cancel
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {batchDeleteTarget ? (
        <div className="tdocs-files-prompt-overlay">
          <div className="tdocs-files-prompt-card" role="alertdialog" aria-modal="true">
            <div className="tdocs-files-prompt-title">
              Delete {batchDeleteTarget.items.length} selected item{batchDeleteTarget.items.length === 1 ? '' : 's'} forevermore?
            </div>
            <div className="tdocs-files-prompt-actions">
              <button type="button" className="tdocs-files-danger-button" onClick={handleDeleteForevermore}>
                Delete
              </button>
              <button type="button" onClick={() => setBatchDeleteTarget(null)}>
                Cancel
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {trashTarget || batchTrashTarget ? (
        <div className="tdocs-files-prompt-overlay">
          <div className="tdocs-files-prompt-card" role="dialog" aria-modal="true" aria-labelledby="trash-prompt-title">
            <div id="trash-prompt-title" className="tdocs-files-prompt-title">
              {batchTrashTarget
                ? `Move ${batchTrashTarget.items.length} selected item${batchTrashTarget.items.length === 1 ? '' : 's'} to trash`
                : `Move "${trashTarget.item.name}" to trash`}
            </div>
            {trashCans.length > 0 ? (
              <label className="tdocs-files-prompt-label">
                <span>Trash can</span>
                <select value={selectedTrashCanId} onChange={(event) => setSelectedTrashCanId(event.target.value)}>
                  {trashCans.map((trashCan) => (
                    <option key={trashCan.id} value={trashCan.id}>
                      {trashCan.name}
                    </option>
                  ))}
                </select>
              </label>
            ) : (
              <div className="tdocs-files-prompt-error">There are no trash cans. You must create one before you can move items to it.</div>
            )}
            <div className="tdocs-files-prompt-actions">
              <button
                type="button"
                onClick={trashCans.length > 0 ? handleMoveToTrash : () => {
                  setTrashTarget(null);
                  setBatchTrashTarget(null);
                  setSelectedTrashCanId('');
                }}
                disabled={trashCans.length > 0 && !selectedTrashCanId}
              >
                OK
              </button>
              {trashCans.length > 0 ? (
                <button
                  type="button"
                  onClick={() => {
                    setTrashTarget(null);
                    setBatchTrashTarget(null);
                    setSelectedTrashCanId('');
                  }}
                >
                  Cancel
                </button>
              ) : null}
            </div>
          </div>
        </div>
      ) : null}

      {moveTarget || batchMoveTarget ? (
        <MoveToWindow
          tree={directoryTree}
          sourcePath={moveTarget?.sourcePath ?? batchMoveTarget?.sourcePath}
          sourceItem={moveTarget?.item}
          sourceItems={batchMoveTarget?.items}
          onConfirm={handleConfirmMove}
          onCancel={() => {
            setMoveTarget(null);
            setBatchMoveTarget(null);
          }}
        />
      ) : null}
    </section>
  );
}

export default FilesPage;
