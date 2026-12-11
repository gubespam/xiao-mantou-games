import React, { useState } from "react";
import {
  addUserToStorage,
  deleteUserFromStorage,
  loadUsersFromStorage,
  renameUserInStorage,
  setCurrentUserInStorage,
} from "./storageNamespace.js";
import newFeatures from "./newFeatures.json";
import {
  getVisibleFeatures,
  loadDismissedFeatureKeys,
  saveDismissedFeatureKeys,
} from "./featureNotifications.js";
import "./SettingsTab.css";

const PLACEHOLDER_MESSAGE = "Settings for this section will be available in a later phase.";

function SettingsSection({ title, children }) {
  return (
    <section className="tdocs-settings-section">
      <h2>{title}</h2>
      {children}
    </section>
  );
}

function SettingsTab({ currentUser }) {
  const [users, setUsers] = useState(() => loadUsersFromStorage(window.localStorage));
  const [dismissedFeatureKeys, setDismissedFeatureKeys] = useState(
    () => loadDismissedFeatureKeys(window.localStorage, currentUser),
  );
  const [nameDrafts, setNameDrafts] = useState({});
  const [userError, setUserError] = useState("");
  const [featureError, setFeatureError] = useState("");
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleteConfirmation, setDeleteConfirmation] = useState("");
  const visibleFeatures = getVisibleFeatures(newFeatures, dismissedFeatureKeys);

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

    if (!window.confirm(`Are you sure you want to switch to the user ${username}?`)) {
      return;
    }

    if (setCurrentUserInStorage(window.localStorage, username)) {
      window.location.reload();
    }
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

      <SettingsSection title="Pinned Files">
        <p>{PLACEHOLDER_MESSAGE}</p>
      </SettingsSection>

      <SettingsSection title="Tabs">
        <p>{PLACEHOLDER_MESSAGE}</p>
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
    </div>
  );
}

export default SettingsTab;
