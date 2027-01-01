import {
  DEFAULT_USER,
  getUserStorageKey,
  TDocsStorageSuffixes,
} from "../storageNamespace.js";

export function createDirectoryNode(name, children = []) {
  return {
    type: 'dir',
    name,
    children,
  };
}

export function createFileNode(name, content = '') {
  return {
    type: 'file',
    name,
    content,
  };
}

export function createMacroNode(macro, name = macro?.name) {
  return {
    type: 'macro',
    name,
    content: JSON.stringify({ ...macro, name }),
  };
}

export function createWebLinkNode(url, title, id) {
  return {
    type: 'web',
    id,
    name: title,
    url,
    title,
  };
}

export function buildInitialTree() {
  return createDirectoryNode('root', []);
}

export function cloneTree(tree) {
  return JSON.parse(JSON.stringify(tree));
}

export function loadTreeFromStorage(storage, username = DEFAULT_USER) {
  if (!storage) {
    return buildInitialTree();
  }

  const storageKey = getUserStorageKey(username, TDocsStorageSuffixes.files);
  const rawTree = storage.getItem(storageKey);

  if (!rawTree) {
    const initialTree = buildInitialTree();
    storage.setItem(storageKey, JSON.stringify(initialTree));
    return initialTree;
  }

  try {
    const parsedTree = JSON.parse(rawTree);

    if (parsedTree && parsedTree.type === 'dir' && Array.isArray(parsedTree.children)) {
      return parsedTree;
    }
  } catch {
    // Fall through to the default tree if parsing fails.
  }

  const fallbackTree = buildInitialTree();
  storage.setItem(storageKey, JSON.stringify(fallbackTree));
  return fallbackTree;
}

export function saveTreeToStorage(tree, storage, username = DEFAULT_USER) {
  if (storage) {
    storage.setItem(
      getUserStorageKey(username, TDocsStorageSuffixes.files),
      JSON.stringify(tree),
    );
  }
}

export function findDirectoryByPath(root, pathSegments) {
  let currentNode = root;

  for (const segment of pathSegments) {
    if (!currentNode || currentNode.type !== 'dir') {
      return null;
    }

    const nextNode = currentNode.children.find(
      (child) => child.type === 'dir' && child.name === segment,
    );

    if (!nextNode) {
      return null;
    }

    currentNode = nextNode;
  }

  return currentNode;
}

export function getDisplayPath(pathSegments) {
  if (pathSegments.length === 0) {
    return '/';
  }

  return `/${pathSegments.join('/')}`;
}

export function getDirectoryItems(tree, pathSegments) {
  const currentDirectory = findDirectoryByPath(tree, pathSegments);
  return currentDirectory?.children ?? [];
}

export function getDescendantItems(tree, folderPath) {
  const folder = findDirectoryByPath(tree, folderPath);

  if (!folder) {
    return [];
  }

  const items = [];

  function visit(directory, path) {
    for (const child of directory.children ?? []) {
      const childPath = [...path, child.name];

      if (child.type === 'dir') {
        visit(child, childPath);
      } else if (child.type === 'file' || child.type === 'macro' || child.type === 'web') {
        items.push({ item: child, path: childPath });
      }
    }
  }

  visit(folder, folderPath);
  return items;
}

export function navigateToDirectory(pathSegments, nextDirectoryName) {
  return [...pathSegments, nextDirectoryName];
}

export function goToParentDirectory(pathSegments) {
  return pathSegments.slice(0, -1);
}

export function addItem(tree, pathSegments, kind, name) {
  const nextTree = cloneTree(tree);
  const currentDirectory = findDirectoryByPath(nextTree, pathSegments);

  if (!currentDirectory) {
    return tree;
  }

  currentDirectory.children = currentDirectory.children ?? [];
  currentDirectory.children.push(
    kind === 'folder' ? createDirectoryNode(name) : createFileNode(name, ''),
  );

  return nextTree;
}

export function addMacroNode(tree, pathSegments, macro) {
  const nextTree = cloneTree(tree);
  const currentDirectory = findDirectoryByPath(nextTree, pathSegments);
  const name = String(macro?.name ?? '').trim();

  if (!currentDirectory) {
    return { tree, error: 'The destination folder no longer exists.' };
  }
  if (!name) {
    return { tree, error: 'Please enter a macro name.' };
  }
  if (currentDirectory.children?.some(
    (child) => child.name?.toLowerCase() === name.toLowerCase(),
  )) {
    return { tree, error: 'That name already exists in this directory.' };
  }

  currentDirectory.children ??= [];
  currentDirectory.children.push(createMacroNode(macro, name));
  return { tree: nextTree, error: '' };
}

export function updateMacroNode(tree, pathSegments, macroId, macro) {
  const nextTree = cloneTree(tree);
  const currentDirectory = findDirectoryByPath(nextTree, pathSegments);
  const node = currentDirectory?.children?.find((child) => {
    if (child.type !== 'macro') return false;
    try {
      return JSON.parse(child.content).id === macroId;
    } catch {
      return false;
    }
  });
  const name = String(macro?.name ?? '').trim();

  if (!node) {
    return { tree, error: 'This macro could not be found.' };
  }
  if (!name) {
    return { tree, error: 'Please enter a macro name.' };
  }
  if (currentDirectory.children.some(
    (child) => child !== node && child.name?.toLowerCase() === name.toLowerCase(),
  )) {
    return { tree, error: 'That name already exists in this directory.' };
  }

  node.name = name;
  node.content = JSON.stringify({ ...macro, name });
  return { tree: nextTree, error: '' };
}

export function convertMacroNodeToTextFile(tree, pathSegments, nodeName) {
  const nextTree = cloneTree(tree);
  const currentDirectory = findDirectoryByPath(nextTree, pathSegments);
  const node = currentDirectory?.children?.find(
    (child) => child.type === 'macro' && child.name === nodeName,
  );

  if (!node) return tree;
  node.type = 'file';
  return nextTree;
}

export function addWebLink(tree, pathSegments, url, title, id) {
  const nextTree = cloneTree(tree);
  const currentDirectory = findDirectoryByPath(nextTree, pathSegments);

  if (!currentDirectory) {
    return tree;
  }

  currentDirectory.children = currentDirectory.children ?? [];
  currentDirectory.children.push(createWebLinkNode(url, title, id));
  return nextTree;
}

export function updateWebLink(tree, pathSegments, id, url, title) {
  const nextTree = cloneTree(tree);
  const currentDirectory = findDirectoryByPath(nextTree, pathSegments);
  const webLink = currentDirectory?.children?.find(
    (child) => child.type === 'web' && child.id === id,
  );

  if (!webLink) {
    return tree;
  }

  webLink.url = url;
  webLink.title = title;
  webLink.name = title;
  return nextTree;
}

export function renameItem(tree, pathSegments, index, name) {
  const nextTree = cloneTree(tree);
  const currentDirectory = findDirectoryByPath(nextTree, pathSegments);

  if (!currentDirectory?.children?.[index]) {
    return tree;
  }

  const item = currentDirectory.children[index];
  if (item.type === 'macro') {
    try {
      item.content = JSON.stringify({ ...JSON.parse(item.content), name });
    } catch {
      return tree;
    }
  }
  item.name = name;
  return nextTree;
}

export function updateFileContent(tree, pathSegments, fileName, content) {
  const nextTree = cloneTree(tree);
  const currentDirectory = findDirectoryByPath(nextTree, pathSegments);
  const file = currentDirectory?.children?.find(
    (child) => (child.type === 'file' || child.type === 'macro') && child.name === fileName,
  );

  if (!file) {
    return tree;
  }

  file.content = content;
  return nextTree;
}

export function deleteItem(tree, pathSegments, index) {
  const nextTree = cloneTree(tree);
  const currentDirectory = findDirectoryByPath(nextTree, pathSegments);

  if (!currentDirectory?.children || index < 0 || index >= currentDirectory.children.length) {
    return tree;
  }

  const [removedItem] = currentDirectory.children.splice(index, 1);
  return removedItem ? nextTree : tree;
}

export function explodeFolder(tree, pathSegments, index) {
  const nextTree = cloneTree(tree);
  const currentDirectory = findDirectoryByPath(nextTree, pathSegments);

  if (!currentDirectory?.children || index < 0 || index >= currentDirectory.children.length) {
    return tree;
  }

  const folder = currentDirectory.children[index];

  if (folder.type !== 'dir') {
    return tree;
  }

  currentDirectory.children.splice(index, 1, ...(folder.children ?? []));
  return nextTree;
}

function getUniqueFlattenedName(item, usedNames) {
  const originalName = item.name || 'item';
  const normalizedName = originalName.toLowerCase();

  if (!usedNames.has(normalizedName)) {
    usedNames.add(normalizedName);
    return originalName;
  }

  let stem = originalName;
  let extension = '';

  if (item.type === 'file') {
    const dotIndex = originalName.lastIndexOf('.');

    if (dotIndex > 0 && dotIndex < originalName.length - 1) {
      stem = originalName.slice(0, dotIndex);
      extension = originalName.slice(dotIndex);
    }
  }

  const numberedName = stem.match(/^(.*) \((\d+)\)$/);
  let suffix = 2;

  if (numberedName) {
    stem = numberedName[1];
    suffix = Number(numberedName[2]) + 1;
  }

  let candidateName = '';

  do {
    candidateName = `${stem} (${suffix})${extension}`;
    suffix += 1;
  } while (usedNames.has(candidateName.toLowerCase()));

  usedNames.add(candidateName.toLowerCase());
  return candidateName;
}

export function collapseDescendantFolders(tree, folderPath) {
  const nextTree = cloneTree(tree);
  const folder = findDirectoryByPath(nextTree, folderPath);

  if (!folder) {
    return tree;
  }

  const flattenedItems = (folder.children ?? []).filter(
    (child) => child.type === 'file' || child.type === 'macro' || child.type === 'web',
  );
  const usedNames = new Set(
    flattenedItems.map((item) => item.name.toLowerCase()),
  );

  function collectDescendants(directory) {
    for (const child of directory.children ?? []) {
      if (child.type === 'dir') {
        collectDescendants(child);
      } else if (child.type === 'file' || child.type === 'macro' || child.type === 'web') {
        flattenedItems.push(child);
      }
    }
  }

  for (const child of folder.children ?? []) {
    if (child.type === 'dir') {
      collectDescendants(child);
    }
  }

  for (let index = 0; index < flattenedItems.length; index += 1) {
    const item = flattenedItems[index];
    if (index < (folder.children ?? []).filter(
      (child) => child.type === 'file' || child.type === 'macro' || child.type === 'web',
    ).length) {
      continue;
    }
    item.name = getUniqueFlattenedName(item, usedNames);
    if (item.type === 'web') {
      item.title = item.name;
    } else if (item.type === 'macro') {
      try {
        item.content = JSON.stringify({ ...JSON.parse(item.content), name: item.name });
      } catch {
        // Preserve malformed macro content for the editor's recovery flow.
      }
    }
  }

  folder.children = flattenedItems;
  return nextTree;
}

export function moveItem(tree, sourcePath, index, targetPath) {
  if (sourcePath.length === targetPath.length && sourcePath.every((segment, pathIndex) => segment === targetPath[pathIndex])) {
    return tree;
  }

  const nextTree = cloneTree(tree);
  const sourceDirectory = findDirectoryByPath(nextTree, sourcePath);
  const targetDirectory = findDirectoryByPath(nextTree, targetPath);

  if (!sourceDirectory?.children || !targetDirectory || index < 0 || index >= sourceDirectory.children.length) {
    return tree;
  }

  const item = sourceDirectory.children[index];
  const itemPath = [...sourcePath, item.name];
  const targetIsInsideItem = item.type === 'dir'
    && targetPath.length >= itemPath.length
    && itemPath.every((segment, pathIndex) => targetPath[pathIndex] === segment);

  if (targetIsInsideItem) {
    return tree;
  }

  const [removedItem] = sourceDirectory.children.splice(index, 1);
  targetDirectory.children = targetDirectory.children ?? [];
  targetDirectory.children.push(removedItem);
  return nextTree;
}

function getUniqueRestoredName(existingChildren, preferredName) {
  let candidateName = preferredName || 'item';
  let attempt = 0;

  while (
    existingChildren.some(
      (child) => child && child.name && child.name === candidateName,
    )
  ) {
    const dotIndex = candidateName.lastIndexOf('.');

    if (dotIndex > 0 && dotIndex < candidateName.length - 1) {
      candidateName = `${candidateName.slice(0, dotIndex)} - recovered${candidateName.slice(dotIndex)}`;
    } else {
      candidateName = `${candidateName} - recovered`;
    }

    attempt += 1;

    if (attempt > 20) {
      return `${candidateName}-${Date.now()}`;
    }
  }

  return candidateName;
}

export function restoreItem(tree, item, originalPath = []) {
  if (!item || !Array.isArray(originalPath)) {
    return tree;
  }

  const nextTree = cloneTree(tree);
  const normalizedPath = originalPath.filter((segment) => segment !== '');
  const itemToRestore = cloneTree(item.item ?? item);
  const itemName = itemToRestore?.name ?? item?.originalFilename ?? 'item';

  if (normalizedPath.length === 0) {
    nextTree.children = nextTree.children ?? [];
    const restoredName = getUniqueRestoredName(nextTree.children, itemName);
    itemToRestore.name = restoredName;
    nextTree.children.push(itemToRestore);
    return nextTree;
  }

  let targetDirectory = nextTree;

  for (const segment of normalizedPath) {
    if (!targetDirectory || targetDirectory.type !== 'dir') {
      return tree;
    }

    targetDirectory.children = targetDirectory.children ?? [];
    let nextDirectory = targetDirectory.children.find(
      (child) => child.type === 'dir' && child.name === segment,
    );

    if (!nextDirectory) {
      nextDirectory = createDirectoryNode(segment);
      targetDirectory.children.push(nextDirectory);
    }

    targetDirectory = nextDirectory;
  }

  targetDirectory.children = targetDirectory.children ?? [];
  const restoredName = getUniqueRestoredName(targetDirectory.children, itemName);
  itemToRestore.name = restoredName;
  targetDirectory.children.push(itemToRestore);
  return nextTree;
}
