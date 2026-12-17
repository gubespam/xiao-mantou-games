import React, { useState } from "react";
import {
  addUserToStorage,
  deleteUserFromStorage,
  loadUsersFromStorage,
  renameUserInStorage,
  setCurrentUserInStorage,
} from "./storageNamespace.js";
import newFeatures from "./newFeatures.json";
import ConfirmationDialog from "./ConfirmationDialog.jsx";
import {
  saveTabPreferences,
} from "./tabPreferences.js";
import {
  getVisibleFeatures,
  initializeDismissedFeatureKeys,
  loadDismissedFeatureKeys,
  saveDismissedFeatureKeys,
} from "./featureNotifications.js";
import "./SettingsTab.css";

function SettingsSection({ title, children }) {
  return (
    <section className="tdocs-settings-section">
      <h2>{title}</h2>
      {children}
    </section>
  );
}

function SettingsTab({
  currentUser,
  canonicalTabs,
  availableTabs,
  tabPreferences,
  onTabPreferencesChange,
}) {
  const [users, setUsers] = useState(() => loadUsersFromStorage(window.localStorage));
  const [dismissedFeatureKeys, setDismissedFeatureKeys] = useState(
    () => loadDismissedFeatureKeys(window.localStorage, currentUser),
  );
  const [nameDrafts, setNameDrafts] = useState({});
  const [userError, setUserError] = useState("");
  const [switchTarget, setSwitchTarget] = useState(null);
  const [featureError, setFeatureError] = useState("");
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleteConfirmation, setDeleteConfirmation] = useState("");
  const visibleFeatures = getVisibleFeatures(newFeatures, dismissedFeatureKeys);
  const [draggedTabId, setDraggedTabId] = useState(null);
  const [tabError, setTabError] = useState("");

  function setTabPreference(nextPreferences) {
    if (!saveTabPreferences(window.localStorage, currentUser, nextPreferences)) {
      setTabError("Could not save tab preferences. Please try again.");
      return;
    }
    setTabError("");
    onTabPreferencesChange(nextPreferences);
  }

  function reorderTab(sourceId, targetId) {
    if (!sourceId || sourceId === targetId) {
      return;
    }
    const nextOrder = [...tabPreferences.order];
    const sourceIndex = nextOrder.indexOf(sourceId);
    const targetIndex = nextOrder.indexOf(targetId);
    if (sourceIndex < 0 || targetIndex < 0) {
      return;
    }
    nextOrder.splice(sourceIndex, 1);
    nextOrder.splice(targetIndex, 0, sourceId);
    setTabPreference({ ...tabPreferences, order: nextOrder });
  }

  function dismissFeatures(keys) {
    const nextKeys = [...new Set([...dismissedFeatureKeys, ...keys])];
    if (!saveDismissedFeatureKeys(window.localStorage, currentUser, nextKeys)) {
      setFeatureError("Could not save dismissed notifications. Please try again.");
      return;
    }

    setDismissedFeatureKeys(nextKeys);
    setFeatureError("");
  }

  function addUser() {
    const username = window.prompt("Enter a username");
    if (username === null) {
      return;
    }

    const result = addUserToStorage(window.localStorage, username.trim());
    if (!result.success) {
      setUserError(result.reason === "duplicate-username"
        ? "That username already exists."
        : "Enter a username without leading or trailing spaces.");
      return;
    }

    if (!initializeDismissedFeatureKeys(window.localStorage, username.trim(), newFeatures)) {
      const rollback = deleteUserFromStorage(window.localStorage, username.trim());
      setUsers(rollback.success ? rollback.users : result.users);
      setUserError(rollback.success
        ? "Could not initialize feature notifications; the user was not added."
        : "The user was created, but feature notifications could not be initialized.");
      return;
    }

    setUsers(result.users);
    setUserError("");
  }

  function commitRename(username) {
    const draft = nameDrafts[username];
    if (draft === undefined || draft === username) {
      return;
    }

    const result = renameUserInStorage(window.localStorage, username, draft.trim());
    if (!result.success) {
      setUserError(result.reason === "duplicate-username"
        ? "That username already exists."
        : result.reason === "storage-conflict"
          ? "Data already exists for that username, so it was not overwritten."
          : "Enter a username without leading or trailing spaces.");
      setNameDrafts((drafts) => {
        const nextDrafts = { ...drafts };
        delete nextDrafts[username];
        return nextDrafts;
      });
      return;
    }

    setUsers(result.users);
    setNameDrafts((drafts) => {
      const nextDrafts = { ...drafts };
      delete nextDrafts[username];
      return nextDrafts;
    });
    setUserError("");
    if (result.currentUser !== currentUser) {
      window.location.reload();
    }
  }

  function switchUser(username) {
    if (username === currentUser) {
      return;
    }

    setSwitchTarget(username);
  }

  function confirmSwitchUser() {
    if (setCurrentUserInStorage(window.localStorage, switchTarget)) {
      window.location.reload();
    }
    setSwitchTarget(null);
  }

  function confirmDelete() {
    const result = deleteUserFromStorage(window.localStorage, deleteTarget);
    if (!result.success) {
      setUserError(result.reason === "last-user"
        ? "The last user cannot be deleted."
        : "This user could not be deleted.");
      setDeleteTarget(null);
      setDeleteConfirmation("");
      return;
    }

    setUsers(result.users);
    setDeleteTarget(null);
    setDeleteConfirmation("");
    setUserError("");
    if (result.currentUser !== currentUser) {
      window.location.reload();
    }
  }

  const sortedUsers = [...users].sort((a, b) => a.localeCompare(b));

  return (
    <div className="tdocs-settings-screen">
      <h1>Settings</h1>

      <SettingsSection title="New Feature Notifications">
        {featureError ? (
          <p className="tdocs-settings-error" role="alert">{featureError}</p>
        ) : null}
        <ul className="tdocs-settings-feature-list">
          {visibleFeatures.map((feature) => (
            <li className="tdocs-settings-feature-row" key={feature.key}>
              <span>{feature.name}</span>
              <button
                type="button"
                onClick={() => dismissFeatures([feature.key])}
              >
                Dismiss
              </button>
            </li>
          ))}
        </ul>
        <button
          type="button"
          className="tdocs-settings-dismiss-all"
          disabled={visibleFeatures.length === 0}
          onClick={() => dismissFeatures(visibleFeatures.map((feature) => feature.key))}
        >
          Dismiss All
        </button>
      </SettingsSection>

      <SettingsSection title="Tabs">
        {tabError ? <p className="tdocs-settings-error" role="alert">{tabError}</p> : null}
        <div className="tdocs-settings-tab-list" role="list">
          {tabPreferences.order
            .map((tabId) => canonicalTabs.find((tab) => tab.id === tabId))
            .filter((tab) => tab && availableTabs.some((available) => available.id === tab.id))
            .map((tab) => (
              <div
                className="tdocs-settings-tab-row"
                role="listitem"
                key={tab.id}
                draggable
                onDragStart={(event) => {
                  setDraggedTabId(tab.id);
                  event.dataTransfer.effectAllowed = "move";
                }}
                onDragOver={(event) => event.preventDefault()}
                onDrop={(event) => {
                  event.preventDefault();
                  reorderTab(draggedTabId, tab.id);
                  setDraggedTabId(null);
                }}
              >
                <span
                  className="tdocs-settings-tab-drag"
                  aria-label={`Drag ${tab.label}`}
                  title="Drag to reorder"
                >
                  ⋮⋮
                </span>
                <span className="tdocs-settings-tab-name">{tab.label}</span>
                <input
                  aria-label={`Default tab: ${tab.label}`}
                  type="radio"
                  name="tdocs-default-tab"
                  checked={tabPreferences.defaultTab === tab.id}
                  onChange={() => setTabPreference({
                    ...tabPreferences,
                    defaultTab: tab.id,
                  })}
                />
              </div>
            ))}
        </div>
      </SettingsSection>

      <SettingsSection title="Users">
        <div className="tdocs-settings-user-list">
          {sortedUsers.map((username) => (
            <div className="tdocs-settings-user-row" key={username}>
              <input
                aria-label={`Current user: ${username}`}
                type="radio"
                name="tdocs-current-user"
                checked={username === currentUser}
                onChange={() => switchUser(username)}
              />
              <input
                aria-label={`Username: ${username}`}
                className="tdocs-settings-username"
                type="text"
                value={nameDrafts[username] ?? username}
                onChange={(event) => setNameDrafts((drafts) => ({
                  ...drafts,
                  [username]: event.target.value,
                }))}
                onBlur={() => commitRename(username)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    event.currentTarget.blur();
                  }
                }}
              />
              {users.length > 1 ? (
                <button
                  type="button"
                  className="tdocs-settings-delete-button"
                  onClick={() => {
                    setDeleteTarget(username);
                    setDeleteConfirmation("");
                  }}
                >
                  Delete
                </button>
              ) : null}
            </div>
          ))}
        </div>
        <button
          type="button"
          className="tdocs-settings-add-user"
          aria-label="Add user"
          onClick={addUser}
        >
          +
        </button>
        {userError ? <p className="tdocs-settings-error" role="alert">{userError}</p> : null}
      </SettingsSection>

      {deleteTarget ? (
        <div className="tdocs-settings-overlay" role="presentation">
          <section
            className="tdocs-settings-delete-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="tdocs-settings-delete-title"
          >
            <h2 id="tdocs-settings-delete-title">Delete user</h2>
            <p>
              {`Are you sure you want to delete user ${deleteTarget}? All files, settings and data for this user will be permanently deleted.`}
            </p>
            <label>
              Type <strong>delete</strong> to confirm
              <input
                type="text"
                value={deleteConfirmation}
                onChange={(event) => setDeleteConfirmation(event.target.value)}
                autoFocus
              />
            </label>
            <div className="tdocs-settings-dialog-actions">
              <button type="button" onClick={() => {
                setDeleteTarget(null);
                setDeleteConfirmation("");
              }}>
                Cancel
              </button>
              <button
                type="button"
                className="tdocs-settings-confirm-delete"
                disabled={deleteConfirmation !== "delete"}
                onClick={confirmDelete}
              >
                Confirm Delete
              </button>
            </div>
          </section>
        </div>
      ) : null}
      {switchTarget ? (
        <ConfirmationDialog
          title="Switch user"
          message={`Are you sure you want to switch to the user ${switchTarget}?`}
          confirmLabel="Switch user"
          onCancel={() => setSwitchTarget(null)}
          onConfirm={confirmSwitchUser}
        />
      ) : null}
    </div>
  );
}

export default SettingsTab;
