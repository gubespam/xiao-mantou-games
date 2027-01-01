import React, { useEffect, useMemo, useState } from "react";
import { getDisplayPath } from "../files/fileSystemService";
import ConfirmationDialog from "../ConfirmationDialog.jsx";

function collectItems(node, path = []) {
  const items = [];
  (node.children ?? []).forEach((item) => {
    const itemPath = [...path, item.name];
    items.push({ item, path, itemPath });
    if (item.type === "dir") {
      items.push(...collectItems(item, itemPath));
    }
  });
  return items;
}

function defaultFolder() {
  return { id: "", name: "", type: "any", location: "/", nameQuery: "" };
}

function SmartFolderForm({ value, onChange, onSubmit, onCancel, locations }) {
  const [error, setError] = useState("");
  const update = (key, nextValue) => onChange({ ...value, [key]: nextValue });

  function submit(event) {
    event.preventDefault();
    if (!value.name.trim()) {
      setError("Please enter a smart folder name.");
      return;
    }
    onSubmit({
      ...value,
      name: value.name.trim(),
      nameQuery: value.nameQuery.trim(),
    });
  }

  return (
    <div className="tdocs-files-prompt-overlay">
      <form
        className="tdocs-files-prompt-card tdocs-smart-folder-form"
        onSubmit={submit}
      >
        <div className="tdocs-files-prompt-title">
          {value.id ? "Edit smart folder" : "New smart folder"}
        </div>
        <label className="tdocs-files-prompt-label">
          <span>Smart folder name</span>
          <input
            autoFocus
            value={value.name}
            onChange={(event) => update("name", event.target.value)}
            placeholder="Recently edited"
          />
        </label>
        <label className="tdocs-files-prompt-label">
          <span>Item type</span>
          <select
            value={value.type}
            onChange={(event) => update("type", event.target.value)}
          >
            <option value="any">Files and folders</option>
            <option value="file">Files only</option>
            <option value="dir">Folders only</option>
          </select>
        </label>
        <label className="tdocs-files-prompt-label">
          <span>Location</span>
          <select
            value={value.location}
            onChange={(event) => update("location", event.target.value)}
          >
            {locations.map((location) => (
              <option key={location} value={location}>
                {location}
              </option>
            ))}
          </select>
        </label>
        <label className="tdocs-files-prompt-label">
          <span>Name contains</span>
          <input
            value={value.nameQuery}
            onChange={(event) => update("nameQuery", event.target.value)}
            placeholder="Optional"
          />
        </label>
        {error ? <div className="tdocs-files-prompt-error">{error}</div> : null}
        <div className="tdocs-files-prompt-actions">
          <button type="submit">Save</button>
          <button type="button" onClick={onCancel}>
            Cancel
          </button>
        </div>
      </form>
    </div>
  );
}

function SmartFoldersPage({
  tree,
  smartFolders = [],
  onSmartFoldersChange = () => {},
  onMacroEvent = () => {},
  selectedSmartFolderId = null,
  onSelectedSmartFolderIdChange = () => {},
  macroDialogIntent = null,
  onMacroDialogIntentChange = () => {},
  onOpenFolder = () => {},
  onOpenFile = () => {},
}) {
  const [selectedId, setSelectedId] = useState(selectedSmartFolderId);
  const [formValue, setFormValue] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [selectedDeleteConfirmation, setSelectedDeleteConfirmation] =
    useState(null);
  const [selectMode, setSelectMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState(() => new Set());
  const allItems = useMemo(() => collectItems(tree), [tree]);
  const locations = useMemo(
    () => [
      "/",
      ...allItems
        .filter(({ item }) => item.type === "dir")
        .map(({ itemPath }) => getDisplayPath(itemPath)),
    ],
    [allItems],
  );
  const selectedFolder = smartFolders.find(
    (folder) => folder.id === selectedId,
  );

  useEffect(() => {
    setSelectedId(selectedSmartFolderId);
  }, [selectedSmartFolderId]);

  useEffect(() => {
    if (macroDialogIntent) {
      setFormValue({
        ...defaultFolder(),
        location: macroDialogIntent.location ?? "/",
        type: macroDialogIntent.type ?? "any",
      });
    } else {
      setFormValue(null);
    }
  }, [macroDialogIntent]);
  const matches = useMemo(() => {
    if (!selectedFolder) return [];
    return allItems
      .filter(({ item, itemPath }) => {
        const locationPath =
          selectedFolder.location === "/"
            ? []
            : selectedFolder.location.split("/").filter(Boolean);
        const activePath = locationPath;
        const insideLocation =
          itemPath.length > activePath.length &&
          activePath.every((part, index) => itemPath[index] === part);
        const typeMatches =
          selectedFolder.type === "any" || item.type === selectedFolder.type;
        const nameMatches =
          !selectedFolder.nameQuery ||
          item.name
            .toLowerCase()
            .includes(selectedFolder.nameQuery.toLowerCase());
        return insideLocation && typeMatches && nameMatches;
      })
      .sort((left, right) => left.item.name.localeCompare(right.item.name));
  }, [allItems, selectedFolder]);

  function saveFolder(folder) {
    const isEdit = Boolean(folder.id);
    const existingFolder = isEdit
      ? smartFolders.find((entry) => entry.id === folder.id)
      : null;
    if (isEdit && !existingFolder) {
      setFormValue(null);
      return;
    }

    const nextFolder = { ...folder, id: folder.id || `smart-${Date.now()}` };
    const changed = isEdit
      ? ["name", "type", "location", "nameQuery"].some(
          (key) => existingFolder[key] !== nextFolder[key],
        )
      : true;

    if (changed) {
      const nextSmartFolders = isEdit
        ? smartFolders.map((entry) =>
            entry.id === folder.id ? nextFolder : entry,
          )
        : [...smartFolders, nextFolder];
      onSmartFoldersChange(nextSmartFolders);
      onMacroEvent({
        commandId: isEdit
          ? "smart-folders/edit-smart-folder"
          : "smart-folders/create-smart-folder",
        params: {
          ...(isEdit ? { "smart-folder-id": nextFolder.id } : {}),
          label: nextFolder.name,
          type: nextFolder.type,
          location: nextFolder.location,
          "name-query": nextFolder.nameQuery,
        },
        outputs: isEdit
          ? { "smart-folder-id": nextFolder.id }
          : {
              "smart-folder-id": nextFolder.id,
              name: nextFolder.name,
            },
        source: "user",
        changed: true,
      });
    }

    setSelectedId(nextFolder.id);
    onSelectedSmartFolderIdChange(nextFolder.id);
    setFormValue(null);
    onMacroDialogIntentChange(null);
  }

  function openCreateForm() {
    const folder = defaultFolder();
    setFormValue(folder);
    onMacroEvent({
      commandId: "smart-folders/open-create-smart-folder-window",
      params: { location: folder.location, type: folder.type },
      outputs: { opened: true },
      source: "user",
      changed: true,
    });
  }

  function toggleSmartFolderSelection(folderId) {
    setSelectedIds((currentIds) => {
      const nextIds = new Set(currentIds);
      if (nextIds.has(folderId)) {
        nextIds.delete(folderId);
      } else {
        nextIds.add(folderId);
      }
      return nextIds;
    });
  }

  function exitSelectMode() {
    setSelectMode(false);
    setSelectedIds(new Set());
  }

  function deleteSelectedSmartFolders() {
    if (selectedIds.size === 0) {
      return;
    }

    const selectedNames = smartFolders
      .filter((folder) => selectedIds.has(folder.id))
      .map((folder) => folder.name)
      .join(", ");

    const idsToDelete = new Set(selectedIds);
    setSelectedDeleteConfirmation({
      message: `Delete the selected smart folders (${selectedNames})?`,
      onConfirm: () => {
        onSmartFoldersChange(
          smartFolders.filter((folder) => !idsToDelete.has(folder.id)),
        );
        exitSelectMode();
      },
    });
  }

  function openFolder(folder) {
    setSelectedId(folder.id);
    onSelectedSmartFolderIdChange(folder.id);
    onMacroEvent({
      commandId: "smart-folders/open-smart-folder",
      params: { "smart-folder-id": folder.id },
      outputs: { "smart-folder-id": folder.id },
      source: "user",
      changed: true,
    });
  }

  if (!selectedFolder) {
    return (
      <section className="tdocs-tab-screen tdocs-smart-folders-screen">
        <div className="tdocs-smart-folders-header">
          <div>
            <h2>Smart Folders</h2>
            <p>Saved views that update as your files change.</p>
          </div>
          <div className="tdocs-smart-folders-header-actions">
            {!selectMode ? (
              <button
                type="button"
                className="tdocs-files-selection-button"
                onClick={() => setSelectMode(true)}
              >
                Select
              </button>
            ) : (
              <button
                type="button"
                className="tdocs-files-selection-button"
                onClick={exitSelectMode}
              >
                Done
              </button>
            )}
            {selectMode && selectedIds.size > 0 ? (
              <button
                type="button"
                className="tdocs-files-selection-button tdocs-files-danger-button"
                onClick={deleteSelectedSmartFolders}
              >
                Delete
              </button>
            ) : null}
            <button
              type="button"
              className="tdocs-files-add-button"
              onClick={openCreateForm}
              aria-label="Create a smart folder"
            >
              +
            </button>
          </div>
        </div>
        <div className="tdocs-smart-folders-list">
          {smartFolders.map((folder) => (
            <div className="tdocs-smart-folder-row" key={folder.id}>
              {selectMode ? (
                <input
                  type="checkbox"
                  checked={selectedIds.has(folder.id)}
                  onChange={() => toggleSmartFolderSelection(folder.id)}
                  aria-label={`Select ${folder.name}`}
                />
              ) : null}
              <button
                type="button"
                className="tdocs-smart-folder-open"
                onClick={() => openFolder(folder)}
              >
                <span aria-hidden="true">⚙</span>
                <span>
                  <strong>{folder.name}</strong>
                  <small>
                    {folder.type === "any"
                      ? "Files and folders"
                      : `${folder.type === "file" ? "Files" : "Folders"} matching “${folder.nameQuery || "any name"}”`}
                  </small>
                </span>
              </button>
              {!selectMode ? (
                <div className="tdocs-files-item-actions">
                  <button
                    type="button"
                    className="tdocs-files-item-action-button"
                    onClick={() => setFormValue(folder)}
                    aria-label={`Edit ${folder.name}`}
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    className="tdocs-files-item-action-button tdocs-files-danger-button"
                    onClick={() => setDeleteTarget(folder)}
                  >
                    Delete
                  </button>
                </div>
              ) : null}
            </div>
          ))}
          {smartFolders.length === 0 ? (
            <div className="tdocs-smart-folders-empty">
              No smart folders yet.
            </div>
          ) : null}
        </div>
        {formValue ? (
          <SmartFolderForm
            value={formValue}
            onChange={setFormValue}
            onSubmit={saveFolder}
            onCancel={() => {
              setFormValue(null);
              onMacroDialogIntentChange(null);
            }}
            locations={locations}
          />
        ) : null}
        {deleteTarget ? (
          <div className="tdocs-files-prompt-overlay">
            <div className="tdocs-files-prompt-card">
              <div className="tdocs-files-prompt-title">
                Delete “{deleteTarget.name}” ?
              </div>
              <p>This will permanly delete the smart folder and will not affect the files within this Smart Folder.</p>
              <div className="tdocs-files-prompt-actions">
                <button
                  type="button"
                  className="tdocs-files-danger-button"
                  onClick={() => {
                    const exists = smartFolders.some(
                      (folder) => folder.id === deleteTarget.id,
                    );
                    if (exists) {
                      onSmartFoldersChange(
                        smartFolders.filter(
                          (folder) => folder.id !== deleteTarget.id,
                        ),
                      );
                      onMacroEvent({
                        commandId: "smart-folders/delete-smart-folder",
                        params: { "smart-folder-id": deleteTarget.id },
                        outputs: { deleted: true },
                        source: "user",
                        changed: true,
                      });
                    }
                    setDeleteTarget(null);
                  }}
                >
                  Delete
                </button>
                <button type="button" onClick={() => setDeleteTarget(null)}>
                  Cancel
                </button>
              </div>
            </div>
          </div>
        ) : null}
        {selectedDeleteConfirmation ? (
          <ConfirmationDialog
            title="Delete smart folders"
            message={selectedDeleteConfirmation.message}
            confirmLabel="Delete"
            destructive
            onCancel={() => setSelectedDeleteConfirmation(null)}
            onConfirm={() => {
              const action = selectedDeleteConfirmation.onConfirm;
              setSelectedDeleteConfirmation(null);
              action();
            }}
          />
        ) : null}
      </section>
    );
  }

  return (
    <section className="tdocs-tab-screen tdocs-files-screen tdocs-smart-folder-detail">
      <div className="tdocs-files-topbar">
        <button
          type="button"
          className="tdocs-files-back-button"
          onClick={() => {
            setSelectedId(null);
            onSelectedSmartFolderIdChange(null);
          }}
          aria-label="Back to smart folders"
        >
          ←
        </button>
        <div className="tdocs-files-path-label">⚙ {selectedFolder.name}</div>
      </div>
      <div className="tdocs-smart-folder-criteria">
        {matches.length} matching item{matches.length === 1 ? "" : "s"} ·{" "}
        {selectedFolder.location} ·{" "}
        {selectedFolder.type === "any"
          ? "Files and folders"
          : selectedFolder.type === "file"
            ? "Files"
            : "Folders"}
      </div>
      <div className="tdocs-files-list">
        {matches.map(({ item, path, itemPath }) => {
          const itemKey = itemPath.join("/");
          const openFolder = () => onOpenFolder(itemPath);
          const openFile = () =>
            onOpenFile({
              type: item.type,
              name: item.name,
              content: item.content ?? "",
              path: itemPath,
            });
          return (
            <div className="tdocs-files-item" key={itemKey}>
              <div className="tdocs-files-item-left">
                <span className="tdocs-files-item-icon" aria-hidden="true">
                  {item.type === "dir" ? "📁" : item.type === "macro" ? (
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
                  ) : "📄"}
                </span>
                <button
                  type="button"
                  className="tdocs-files-item-name tdocs-files-link"
                  onClick={item.type === "dir" ? openFolder : openFile}
                >
                  {item.name}
                  <small className="tdocs-smart-folder-item-path">
                    {getDisplayPath(path)}
                  </small>
                </button>
              </div>
            </div>
          );
        })}
        {matches.length === 0 ? (
          <div className="tdocs-smart-folders-empty">
            Nothing matches this smart folder yet.
          </div>
        ) : null}
      </div>
    </section>
  );
}

export default SmartFoldersPage;
