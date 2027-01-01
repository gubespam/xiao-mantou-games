import React, { useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import "./TDocs.css";
import ConfirmationDialog from "./ConfirmationDialog.jsx";
import TabsBar from "./TabsBar.jsx";
import SettingsTab from "./SettingsTab.jsx";
import TrashesPage from "./trashes/TrashesPage.jsx";
import FilesPage from "./files/FilesPage.jsx";
import SmartFoldersPage from "./smartfolders/SmartFoldersPage.jsx";
import MacroEditorTab from "./macros/MacroEditorTab.jsx";
import commandLibrary from "./macros/command-list.json" with { type: "json" };
import {
  appendRecordedMacroEvent,
  createMacroDraft,
} from "./macros/macroRecording.js";
import { playMacro } from "./macros/macroPlayback.js";
import { allCommandAdapters } from "./macros/allCommandAdapters.js";
import DocumentationPage from "./DocumentationPage.jsx";
import FileEditText from "./files/FileEditText.jsx";
import {
  buildInitialTree,
  loadTreeFromStorage,
  saveTreeToStorage,
  addMacroNode,
  convertMacroNodeToTextFile,
  updateMacroNode,
  updateFileContent,
} from "./files/fileSystemService";
import { migrateLegacyMacros } from "./macros/macroStorageMigration.js";
import {
  runTrashCanAutomation,
  TRASH_CANS_AUTOMATION_INTERVAL_MS,
} from "./trashes/trashCanAutomation.js";
import {
  initializeTDocsStorage,
  loadCurrentUserFromStorage,
} from "./storageNamespace.js";
import {
  loadTabPreferences,
  normalizeTabPreferences,
  resolveActiveTab,
} from "./tabPreferences.js";
import {
  loadSmartFoldersFromStorage,
  loadTrashCansFromStorage,
  saveSmartFoldersToStorage,
  saveTrashCansToStorage,
} from "./userDataStorage.js";

function getPathFromSearchParams(searchParams) {
  const path = searchParams.get("path");
  return path ? path.split("/").filter(Boolean) : [];
}

function findMacroById(directory, macroId, path = []) {
  for (const child of directory?.children ?? []) {
    if (child.type === "macro") {
      try {
        if (JSON.parse(child.content).id === macroId) {
          return { node: child, path: [...path, child.name] };
        }
      } catch {
        continue;
      }
    } else if (child.type === "dir") {
      const match = findMacroById(child, macroId, [...path, child.name]);
      if (match) return match;
    }
  }
  return null;
}

const CANONICAL_TABS = [
  { id: "trashes", label: "Trashes" },
  { id: "files", label: "Files" },
  { id: "edit", label: "Edit File" },
  { id: "smartfolders", label: "Smart Folders" },
  { id: "documentation", label: "Documentation" },
  { id: "settings", label: "Settings" },
];

function EditFilePage({
  selectedFile,
  onClose,
  onContentChange,
  onMacroChange,
  onMacroNameChange,
  onPlayMacro,
  playbackActive,
  onConvertMacroToText,
}) {
  const [confirmConversion, setConfirmConversion] = useState(false);
  if (!selectedFile) {
    return (
      <section className="tdocs-tab-screen tdocs-file-editor-empty">
        To edit a file, first select one on the Files tab.
      </section>
    );
  }

  let macro = null;
  let macroParseError = "";
  if (selectedFile.type === "macro") {
    try {
      macro = JSON.parse(selectedFile.content);
      if (
        !macro
        || typeof macro !== "object"
        || Array.isArray(macro)
        || macro.version !== 1
        || !macro.id
        || typeof macro.name !== "string"
        || !Array.isArray(macro.inputs)
        || !Array.isArray(macro.actions)
      ) {
        throw new Error("The macro data is not valid.");
      }
    } catch (error) {
      macroParseError = error instanceof Error ? error.message : "The macro data is invalid.";
    }
  }

  return (
    <section className="tdocs-file-editor-screen">
      <div className="tdocs-file-editor-header">
        <span>{`/${selectedFile.path.join("/")}`}</span>
        <button
          type="button"
          className="tdocs-file-editor-close"
          onClick={onClose}
          aria-label="Close file editor"
        >
          X
        </button>
      </div>
      {selectedFile.type === "macro" && macro ? (
        <MacroEditorTab
          fileMode
          macro={macro}
          onMacroChange={onMacroChange}
          onMacroNameChange={onMacroNameChange}
          onPlayMacro={onPlayMacro}
          playbackActive={playbackActive}
        />
      ) : (
        macroParseError ? (
          <div className="tdocs-invalid-macro-notice" role="alert">
            <p>This macro file is invalid and has been preserved as-is. {macroParseError}</p>
            <button type="button" onClick={() => setConfirmConversion(true)}>
              Convert to text file
            </button>
          </div>
        ) : (
          <FileEditText
            fileContent={selectedFile.content}
            filePath={selectedFile.path.join("/")}
            onChange={onContentChange}
          />
        )
      )}
      {confirmConversion ? (
        <ConfirmationDialog
          title="Convert this macro to a text file?"
          message="This permanently removes the macro type. The original text will be kept exactly as it is."
          confirmLabel="Convert"
          destructive
          onConfirm={() => {
            onConvertMacroToText?.();
            setConfirmConversion(false);
          }}
          onCancel={() => setConfirmConversion(false)}
        />
      ) : null}
    </section>
  );
}

function TrashesTabScreen(props) {
  return <TrashesPage {...props} />;
}

function FilesTabScreen(props) {
  return <FilesPage {...props} />;
}

function SmartFoldersTabScreen(props) {
  return <SmartFoldersPage {...props} />;
}

function TDocs() {
  useEffect(() => {
    const favicon = document.querySelector('link[rel="icon"]');
    if (!favicon) {
      throw new Error("The page is missing its favicon link.");
    }

    const previousHref = favicon.getAttribute("href");
    const previousSizes = favicon.getAttribute("sizes");
    favicon.setAttribute(
      "href",
      `${import.meta.env.BASE_URL}tdocs-file-icon.svg?v=1`,
    );
    favicon.setAttribute("sizes", "any");

    return () => {
      if (previousHref === null) {
        favicon.removeAttribute("href");
      } else {
        favicon.setAttribute("href", previousHref);
      }
      if (previousSizes === null) {
        favicon.removeAttribute("sizes");
      } else {
        favicon.setAttribute("sizes", previousSizes);
      }
    };
  }, []);

  const initializedUsers = initializeTDocsStorage(window.localStorage);
  const username = loadCurrentUserFromStorage(window.localStorage, initializedUsers);
  const [searchParams, setSearchParams] = useSearchParams();
  const filesPath = getPathFromSearchParams(searchParams);
  const selectedTrashCanId = searchParams.get("trash") || null;
  const selectedSmartFolderId = searchParams.get("smartFolder") || null;
  const [initialTreeResult] = useState(() => {
    try {
      const tree = loadTreeFromStorage(window.localStorage, username);
      return migrateLegacyMacros(tree, window.localStorage, username);
    } catch (error) {
      return {
        tree: buildInitialTree(),
        error: `Could not load filesystem data: ${error.message}`,
      };
    }
  });
  const [directoryTree, setDirectoryTree] = useState(initialTreeResult.tree);
  const [migrationError] = useState(initialTreeResult.error);
  const [storageError, setStorageError] = useState("");
  const [selectedFile, setSelectedFile] = useState(null);
  const [trashCans, setTrashCans] = useState(() =>
    loadTrashCansFromStorage(window.localStorage, username),
  );
  const [smartFolders, setSmartFolders] = useState(() =>
    loadSmartFoldersFromStorage(window.localStorage, username),
  );
  const [recording, setRecording] = useState(null);
  const [tabPreferences, setTabPreferences] = useState(() =>
    loadTabPreferences(
      window.localStorage,
      username,
      CANONICAL_TABS,
      CANONICAL_TABS,
    ),
  );
  const [macroDialogIntent, setMacroDialogIntent] = useState(null);
  const [playback, setPlayback] = useState(null);
  const [pendingMacroPlay, setPendingMacroPlay] = useState(null);
  const [macroPlayInputs, setMacroPlayInputs] = useState({});
  const [fileNotice, setFileNotice] = useState("");
  const recordingRef = useRef(null);
  const directoryTreeRef = useRef(directoryTree);
  const selectedFileRef = useRef(selectedFile);
  const trashCansRef = useRef(trashCans);
  const smartFoldersRef = useRef(smartFolders);
  const playbackControllerRef = useRef(null);
  const automationTimerRef = useRef(null);

  function updateLocation(updates) {
    setSearchParams(
      (currentParams) => {
        const nextParams = new URLSearchParams(currentParams);
        updates(nextParams);
        return nextParams;
      },
      { replace: true },
    );
  }

  useEffect(() => {
    if (searchParams.get("tab") !== "macros" && !searchParams.has("macro")) return;
    updateLocation((params) => {
      if (params.get("tab") === "macros") params.set("tab", "files");
      params.delete("macro");
    });
  }, [searchParams]);

  function setRecordingState(nextRecording) {
    recordingRef.current = nextRecording;
    setRecording(nextRecording);
  }

  function beginMacroRecording(name, targetPath = filesPath) {
    setRecordingState({
      phase: "ready",
      macro: createMacroDraft(name),
      bindings: new Map(),
      error: "",
      targetPath: [...targetPath],
    });
    updateLocation((params) => {
      params.set("tab", "files");
      if (targetPath.length > 0) params.set("path", targetPath.join("/"));
      else params.delete("path");
      params.delete("macro");
    });
  }

  function startMacroRecording() {
    const current = recordingRef.current;
    if (current?.phase === "ready") {
      setRecordingState({ ...current, phase: "recording", error: "" });
    }
  }

  function handleMacroEvent(event) {
    const current = recordingRef.current;
    if (current?.phase !== "recording") {
      return;
    }

    const result = appendRecordedMacroEvent(
      current.macro,
      event,
      current.bindings,
      commandLibrary,
    );
    if (!result.accepted) {
      if (result.error) {
        setRecordingState({ ...current, error: result.error });
      }
      return;
    }

    setRecordingState({
      ...current,
      macro: result.macro,
      bindings: result.bindings,
      error: "",
    });
  }

  function discardMacroRecording() {
    const targetPath = recordingRef.current?.targetPath ?? [];
    setRecordingState(null);
    updateLocation((params) => {
      params.set("tab", "files");
      if (targetPath.length > 0) params.set("path", targetPath.join("/"));
      else params.delete("path");
      params.delete("macro");
    });
  }

  function saveMacroRecording() {
    const current = recordingRef.current;
    if (current?.phase !== "recording") {
      return;
    }

    const result = addMacroNode(directoryTreeRef.current, current.targetPath ?? [], current.macro);
    if (result.error) {
      setRecordingState({ ...current, error: result.error });
      return;
    }
    directoryTreeRef.current = result.tree;
    setDirectoryTree(result.tree);
    setRecordingState(null);
    const savedMacro = current.macro;
    setCurrentFile({
      type: "macro",
      name: savedMacro.name,
      content: JSON.stringify(savedMacro),
      path: [...(current.targetPath ?? []), savedMacro.name],
    });
    updateLocation((params) => {
      params.set("tab", "edit");
      params.delete("macro");
    });
  }

  async function handlePlayMacro(macro, inputs) {
    if (playbackControllerRef.current || recordingRef.current) return;

    const controller = new AbortController();
    playbackControllerRef.current = controller;
    setPlayback({
      status: "playing",
      macroName: macro.name,
      completed: 0,
      total: macro.actions.length,
    });

    const context = {
      getDirectoryTree: () => directoryTreeRef.current,
      setDirectoryTree: (nextTree) => {
        directoryTreeRef.current = nextTree;
        setDirectoryTree(nextTree);
      },
      getTrashCans: () => trashCansRef.current,
      setTrashCans: (nextTrashCans) => {
        trashCansRef.current = nextTrashCans;
        setTrashCans(nextTrashCans);
      },
      getSmartFolders: () => smartFoldersRef.current,
      setSmartFolders: (nextFolders) => {
        smartFoldersRef.current = nextFolders;
        setSmartFolders(nextFolders);
      },
      createSmartFolderId: () =>
        `smart-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
      openSmartFolder: (folderId) => {
        setMacroDialogIntent(null);
        updateLocation((params) => {
          params.set("tab", "smartfolders");
          params.set("smartFolder", folderId);
        });
      },
      clearSelectedSmartFolder: (folderId) =>
        updateLocation((params) => {
          if (params.get("smartFolder") === folderId) {
            params.delete("smartFolder");
          }
        }),
      openCreateSmartFolder: (intent) => {
        setMacroDialogIntent(intent);
        updateLocation((params) => {
          params.set("tab", "smartfolders");
          params.delete("smartFolder");
        });
      },
      closeSmartFolderDialog: () => setMacroDialogIntent(null),
      openFolder: (pathSegments) => {
        updateLocation((params) => {
          params.set("tab", "files");
          if (pathSegments.length > 0) {
            params.set("path", pathSegments.join("/"));
          } else {
            params.delete("path");
          }
        });
      },
      openFile: (file) => {
        setCurrentFile(file);
        updateLocation((params) => {
          params.set("tab", "edit");
        });
      },
      setSelectedFile: setCurrentFile,
      openFileEditor: (file) => {
        setCurrentFile(file);
        updateLocation((params) => {
          params.set("tab", "edit");
        });
      },
      openDocumentationPage: (documentId, fragment) => {
        updateLocation((params) => {
          params.set("tab", "documentation");
          params.set("doc", documentId);
          if (fragment) {
            params.set("fragment", fragment);
          } else {
            params.delete("fragment");
          }
        });
      },
      openTrashCan: (trashCanId) => {
        updateLocation((params) => {
          params.set("tab", "trashes");
          params.set("trash", trashCanId);
        });
      },
      openCreateItemWindow: ({ path, kind, defaultName }) => {
        updateLocation((params) => {
          params.set("tab", "files");
          if (path.length > 0) {
            params.set("path", path.join("/"));
          } else {
            params.delete("path");
          }
        });
      },
      downloadFile: (file) => {
        if (file.type !== "file") {
          return;
        }
        const blob = new Blob([file.content ?? ""], { type: "text/plain;charset=utf-8" });
        const objectUrl = window.URL.createObjectURL(blob);
        const anchor = document.createElement("a");
        anchor.href = objectUrl;
        anchor.download = file.name;
        anchor.click();
        window.URL.revokeObjectURL(objectUrl);
      },
    };

    try {
      const result = await playMacro({
        macro,
        inputs,
        commandLibrary,
        adapters: allCommandAdapters,
        context,
        signal: controller.signal,
        onProgress: (completedActionIds) => {
          if (playbackControllerRef.current !== controller) return;
          setPlayback((current) =>
            current?.status === "playing"
              ? { ...current, completed: completedActionIds.length }
              : current,
          );
        },
      });
      if (playbackControllerRef.current !== controller) return;
      setPlayback({
        ...result,
        status: result.status,
        macroName: macro.name,
        completed: result.completedActionIds.length,
        total: macro.actions.length,
      });
    } catch (error) {
      if (playbackControllerRef.current !== controller) return;
      setPlayback({
        status: "failed",
        macroName: macro.name,
        completed: 0,
        total: macro.actions.length,
        error: error instanceof Error ? error.message : String(error),
      });
    } finally {
      if (playbackControllerRef.current === controller) {
        playbackControllerRef.current = null;
      }
    }
  }

  function requestMacroPlay(macro) {
    if (playbackControllerRef.current || recordingRef.current) return;
    if (
      !macro
      || macro.version !== 1
      || !Array.isArray(macro.actions)
      || !Array.isArray(macro.inputs)
    ) {
      setFileNotice("This macro is invalid and cannot be played.");
      return;
    }
    setFileNotice("");
    if (macro.inputs.length === 0) {
      handlePlayMacro(macro, {});
      return;
    }
    setMacroPlayInputs(Object.fromEntries(
      macro.inputs.map((input) => [
        input.id,
        input.defaultValue
          ?? (input.type === "boolean" ? false : input.type === "number" ? 0 : ""),
      ]),
    ));
    setPendingMacroPlay(macro);
  }

  function requestMacroPlayFromFile(file) {
    try {
      requestMacroPlay(JSON.parse(file.content));
    } catch {
      setFileNotice(`Could not play "${file.name}" because its macro data is invalid.`);
    }
  }

  function submitPendingMacroPlay(event) {
    event.preventDefault();
    if (!pendingMacroPlay) return;
    handlePlayMacro(pendingMacroPlay, macroPlayInputs);
    setPendingMacroPlay(null);
    setMacroPlayInputs({});
  }

  function stopMacroPlayback() {
    playbackControllerRef.current?.abort();
  }

  useEffect(() => {
    directoryTreeRef.current = directoryTree;
  }, [directoryTree]);

  useEffect(() => {
    selectedFileRef.current = selectedFile;
  }, [selectedFile]);

  useEffect(() => {
    trashCansRef.current = trashCans;
  }, [trashCans]);

  useEffect(() => {
    smartFoldersRef.current = smartFolders;
  }, [smartFolders]);

  useEffect(() => {
    try {
      saveTreeToStorage(directoryTree, window.localStorage, username);
      setStorageError("");
    } catch (error) {
      setStorageError(`Could not save files: ${error instanceof Error ? error.message : String(error)}`);
    }
  }, [directoryTree, username]);

  const handleTreeChange = useCallback((nextTree) => {
    directoryTreeRef.current = nextTree;
    setDirectoryTree(nextTree);

    const currentFile = selectedFileRef.current;
    if (currentFile?.type !== "macro") return;
    try {
      const macroId = JSON.parse(currentFile.content).id;
      const match = findMacroById(nextTree, macroId);
      if (match) {
        const nextFile = { ...match.node, path: match.path };
        selectedFileRef.current = nextFile;
        setSelectedFile(nextFile);
      }
    } catch {
      return;
    }
  }, []);

  function setCurrentFile(file) {
    selectedFileRef.current = file;
    setSelectedFile(file);
  }

  function handleOpenFile(file) {
    setFileNotice("");
    setCurrentFile(file);
    updateLocation((params) => params.set("tab", "edit"));
  }

  function handleOpenFolder(path) {
    updateLocation((params) => {
      params.set("tab", "files");
      if (path.length > 0) {
        params.set("path", path.join("/"));
      } else {
        params.delete("path");
      }
    });
  }

  function handleFileContentChange(content) {
    const currentFile = selectedFileRef.current;
    if (!currentFile || currentFile.type !== "file") return;

    const nextTree = updateFileContent(
      directoryTreeRef.current,
      currentFile.path.slice(0, -1),
      currentFile.name,
      content,
    );
    if (nextTree === directoryTreeRef.current) return;
    directoryTreeRef.current = nextTree;
    setDirectoryTree(nextTree);
    setCurrentFile({ ...currentFile, content });
  }

  function handleCreateMacro(name, path) {
    const macro = createMacroDraft(name);
    const result = addMacroNode(directoryTreeRef.current, path, macro);
    if (result.error) return result.error;

    directoryTreeRef.current = result.tree;
    setDirectoryTree(result.tree);
    setCurrentFile({
      type: "macro",
      name: macro.name,
      content: JSON.stringify(macro),
      path: [...path, macro.name],
    });
    updateLocation((params) => {
      params.set("tab", "edit");
      params.delete("macro");
    });
    return "";
  }

  function handleMacroChange(macro) {
    const currentFile = selectedFileRef.current;
    if (!currentFile || currentFile.type !== "macro") return;
    const result = updateMacroNode(
      directoryTreeRef.current,
      currentFile.path.slice(0, -1),
      macro.id,
      macro,
    );
    if (result.error) {
      setFileNotice(result.error);
      return;
    }
    directoryTreeRef.current = result.tree;
    setDirectoryTree(result.tree);
    setFileNotice("");
    setCurrentFile({
      ...currentFile,
      name: macro.name,
      path: [...currentFile.path.slice(0, -1), macro.name],
      content: JSON.stringify(macro),
    });
  }

  function handleMacroNameChange(name) {
    const currentFile = selectedFileRef.current;
    if (!currentFile || currentFile.type !== "macro") {
      return "This macro could not be found.";
    }
    let macro;
    try {
      macro = JSON.parse(currentFile.content);
    } catch {
      return "This macro is invalid and cannot be renamed.";
    }
    const result = updateMacroNode(
      directoryTreeRef.current,
      currentFile.path.slice(0, -1),
      macro.id,
      { ...macro, name },
    );
    if (result.error) return result.error;

    directoryTreeRef.current = result.tree;
    setDirectoryTree(result.tree);
    const updatedFile = {
      ...currentFile,
      name: name.trim(),
      path: [...currentFile.path.slice(0, -1), name.trim()],
      content: JSON.stringify({ ...macro, name: name.trim() }),
    };
    setCurrentFile(updatedFile);
    return "";
  }

  function handleConvertMacroToText() {
    const currentFile = selectedFileRef.current;
    if (!currentFile || currentFile.type !== "macro") return;
    const nextTree = convertMacroNodeToTextFile(
      directoryTreeRef.current,
      currentFile.path.slice(0, -1),
      currentFile.name,
    );
    if (nextTree === directoryTreeRef.current) return;
    directoryTreeRef.current = nextTree;
    setDirectoryTree(nextTree);
    setCurrentFile({ ...currentFile, type: "file" });
  }

  useEffect(() => {
    saveTrashCansToStorage(trashCans, window.localStorage, username);
  }, [trashCans, username]);

  useEffect(() => {
    saveSmartFoldersToStorage(smartFolders, window.localStorage, username);
  }, [smartFolders, username]);

  const runTrashCanAutomationCycle = useCallback(() => {
    // Run the scheduled trash-can cleanup pass against the latest tree and trash
    // can state, then persist the last automation timestamp to local storage.
    const { nextTree, nextTrashCans, nextRunInMs } = runTrashCanAutomation({
      tree: directoryTreeRef.current,
      trashCans: trashCansRef.current,
      storage: window.localStorage,
      username,
      now: Date.now(),
    });

    // Only update React state if the automation actually changed the filesystem or
    // the trash-can records, so the page stays stable and avoids unnecessary renders.
    if (nextTree !== directoryTreeRef.current) {
      setDirectoryTree(nextTree);
      directoryTreeRef.current = nextTree;
    }

    if (nextTrashCans !== trashCansRef.current) {
      setTrashCans(nextTrashCans);
      trashCansRef.current = nextTrashCans;
    }

    // Clear the previously scheduled timer before setting the next one so there is
    // never more than one pending hourly automation check in flight.
    if (automationTimerRef.current) {
      window.clearTimeout(automationTimerRef.current);
    }

    automationTimerRef.current = window.setTimeout(
      runTrashCanAutomationCycle,
      Math.max(nextRunInMs ?? TRASH_CANS_AUTOMATION_INTERVAL_MS, 0),
    );
  }, [username]);

  useEffect(() => {
    runTrashCanAutomationCycle();

    return () => {
      if (automationTimerRef.current) {
        window.clearTimeout(automationTimerRef.current);
      }
    };
  }, [runTrashCanAutomationCycle]);

  const tabs = [
    {
      id: "trashes",
      label: "Trashes",
      component: TrashesTabScreen,
      props: {
        tree: directoryTree,
        onTreeChange: handleTreeChange,
        trashCans,
        onTrashCansChange: setTrashCans,
        initialSelectedTrashCanId: selectedTrashCanId,
        onSelectedTrashCanChange: (trashCanId) =>
          updateLocation((params) => {
            if (trashCanId) {
              params.set("trash", trashCanId);
            } else {
              params.delete("trash");
            }
          }),
      },
    },
    {
      id: "files",
      label: "Files",
      component: FilesTabScreen,
      props: {
        tree: directoryTree,
        username,
        onTreeChange: handleTreeChange,
        onOpenFile: handleOpenFile,
        onCreateMacro: handleCreateMacro,
        onStartMacroRecording: beginMacroRecording,
        onPlayMacro: requestMacroPlayFromFile,
        playbackActive: playback?.status === "playing" || Boolean(recording),
        initialPath: filesPath,
        onPathChange: (path) =>
          updateLocation((params) => {
            if (path.length > 0) {
              params.set("path", path.join("/"));
            } else {
              params.delete("path");
            }
          }),
        trashCans,
        onTrashCansChange: setTrashCans,
      },
    },
    { id: "edit", label: "Edit File", component: EditFilePage, props: {} },
    {
      id: "smartfolders",
      label: "Smart Folders",
      component: SmartFoldersTabScreen,
      props: {
        tree: directoryTree,
        smartFolders,
        onSmartFoldersChange: setSmartFolders,
        onMacroEvent: handleMacroEvent,
        selectedSmartFolderId,
        onSelectedSmartFolderIdChange: (folderId) =>
          updateLocation((params) => {
            if (folderId) {
              params.set("smartFolder", folderId);
            } else {
              params.delete("smartFolder");
            }
          }),
        macroDialogIntent,
        onMacroDialogIntentChange: setMacroDialogIntent,
        onOpenFolder: handleOpenFolder,
        onOpenFile: handleOpenFile,
      },
    },
    {
      id: "documentation",
      label: "Documentation",
      component: DocumentationPage,
      props: {},
    },
    {
      id: "settings",
      label: "Settings",
      component: SettingsTab,
      props: {},
    },
  ];

  const availableTabs = tabs.filter((tab) => !tab.disabled);
  const normalizedTabPreferences = normalizeTabPreferences(
    tabPreferences,
    CANONICAL_TABS,
    availableTabs,
  );
  const tabsById = new Map(tabs.map((tab) => [tab.id, tab]));
  const orderedTabs = normalizedTabPreferences.order
    .map((tabId) => tabsById.get(tabId))
    .filter(Boolean);
  for (const tab of tabs) {
    if (!orderedTabs.includes(tab)) {
      orderedTabs.push(tab);
    }
  }

  const activeTab = resolveActiveTab(
    searchParams.get("tab") === "macros" ? "files" : searchParams.get("tab"),
    normalizedTabPreferences,
    CANONICAL_TABS,
    availableTabs,
  );
  const activeTabEntry = orderedTabs.find((tab) => tab.id === activeTab);
  const ActiveScreen = activeTabEntry?.component ?? FileEditText;
  const visibleNotices = [migrationError, storageError, fileNotice].filter(Boolean);

  return (
    <div className="tdocs-base">
      <TabsBar
        tabs={orderedTabs}
        activeTab={activeTab}
        inert={playback?.status === "playing" ? "" : undefined}
        onSelect={(tabId) => {
          if (playback?.status === "playing") {
            return;
          }
          updateLocation((params) => params.set("tab", tabId));
        }}
      />
      <main
        className="tdocs-main-content"
        inert={playback?.status === "playing" ? "" : undefined}
      >
        {
          <ActiveScreen
            {...(activeTabEntry?.props ?? {})}
            {...(activeTab === "settings" ? {
              currentUser: username,
              canonicalTabs: CANONICAL_TABS,
              availableTabs,
              tabPreferences: normalizedTabPreferences,
              onTabPreferencesChange: setTabPreferences,
            } : {})}
            selectedFile={selectedFile}
            onClose={() => setCurrentFile(null)}
            onContentChange={handleFileContentChange}
            onMacroChange={handleMacroChange}
            onMacroNameChange={handleMacroNameChange}
            onPlayMacro={
              activeTab === "edit"
                ? handlePlayMacro
                : activeTabEntry?.props?.onPlayMacro
            }
            playbackActive={playback?.status === "playing" || Boolean(recording)}
            onConvertMacroToText={handleConvertMacroToText}
          />
        }
      </main>
      {visibleNotices.length > 0 ? (
        <div className="tdocs-file-operation-notice" role="alert">
          {visibleNotices.map((notice) => <div key={notice}>{notice}</div>)}
        </div>
      ) : null}
      {playback ? (
        <div
          className={`tdocs-macro-playback-controls ${
            playback.status === "failed" ? "is-failed" : ""
          }`}
          role="status"
          aria-live="polite"
        >
          <span>
            {playback.status === "playing"
              ? `Playing “${playback.macroName}” · ${playback.completed}/${playback.total}`
              : playback.status === "completed"
                ? `Finished “${playback.macroName}” · ${playback.completed} action${playback.completed === 1 ? "" : "s"}`
                : playback.status === "stopped"
                  ? `Stopped “${playback.macroName}” · ${playback.completed} action${playback.completed === 1 ? "" : "s"} completed`
                  : `Could not finish “${playback.macroName}”: ${playback.error}`}
          </span>
          {playback.status === "playing" ? (
            <button type="button" onClick={stopMacroPlayback}>
              Stop
            </button>
          ) : (
            <button type="button" onClick={() => setPlayback(null)}>
              Dismiss
            </button>
          )}
        </div>
      ) : null}
      {pendingMacroPlay ? (
        <div className="tdocs-macro-dialog-overlay">
          <form
            className="tdocs-macro-dialog-card"
            onSubmit={submitPendingMacroPlay}
            role="dialog"
            aria-modal="true"
            aria-label={`Play ${pendingMacroPlay.name}`}
          >
            <div className="tdocs-macro-dialog-title">Run “{pendingMacroPlay.name}”</div>
            {pendingMacroPlay.inputs.map((input) => (
              <label className="tdocs-macro-recording-label" key={input.id}>
                <span>{input.name}</span>
                {input.type === "boolean" ? (
                  <input
                    type="checkbox"
                    checked={Boolean(macroPlayInputs[input.id])}
                    onChange={(event) => setMacroPlayInputs((current) => ({
                      ...current,
                      [input.id]: event.target.checked,
                    }))}
                  />
                ) : (
                  <input
                    type={input.type === "number" ? "number" : "text"}
                    value={macroPlayInputs[input.id] ?? ""}
                    onChange={(event) => setMacroPlayInputs((current) => ({
                      ...current,
                      [input.id]: input.type === "number"
                        ? event.target.value === "" ? "" : Number(event.target.value)
                        : event.target.value,
                    }))}
                  />
                )}
              </label>
            ))}
            <div className="tdocs-macro-dialog-actions">
              <button type="submit">Play macro</button>
              <button
                type="button"
                onClick={() => {
                  setPendingMacroPlay(null);
                  setMacroPlayInputs({});
                }}
              >
                Cancel
              </button>
            </div>
          </form>
        </div>
      ) : null}
      {recording ? (
        <div className="tdocs-macro-recorder" role="region" aria-label="Macro recorder">
          {recording.phase === "ready" ? (
            <button
              type="button"
              className="tdocs-macro-record-button"
              onClick={startMacroRecording}
              aria-label="Begin recording"
            >
              <span aria-hidden="true">●</span> Record
            </button>
          ) : (
            <>
              <span className="tdocs-macro-recorder-status">
                Recording “{recording.macro.name}” · {recording.macro.actions.length} action
                {recording.macro.actions.length === 1 ? "" : "s"}
              </span>
              <button
                type="button"
                className="tdocs-macro-stop-button"
                onClick={saveMacroRecording}
                aria-label="Stop and save recording"
              >
                ■ Stop and save
              </button>
            </>
          )}
          <button
            type="button"
            className="tdocs-macro-discard-button"
            onClick={discardMacroRecording}
            aria-label="Cancel and discard recording"
          >
            ×
          </button>
          {recording.error ? (
            <div className="tdocs-macro-recorder-error" role="alert">
              {recording.error}
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

export default TDocs;
