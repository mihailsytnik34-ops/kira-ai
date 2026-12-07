import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import {
  ChevronRight,
  HardDrive,
  UploadCloud,
  Trash2,
  FolderPlus,
  Upload,
  Loader2,
  AlertCircle,
  CheckCircle2,
  Lock
} from 'lucide-react';
import { api } from './api';
import { Sidebar } from './components/Sidebar';
import { Topbar } from './components/Topbar';
import { SelectionBar } from './components/SelectionBar';
import { FileGrid } from './components/FileGrid';
import { FileList } from './components/FileList';
import { PhotoGallery } from './components/PhotoGallery';
import { ContextMenu } from './components/ContextMenu';
import { PreviewModal } from './components/PreviewModal';
import { ShareModal } from './components/ShareModal';
import { PublicShareView } from './components/PublicShareView';
import { MoveModal } from './components/MoveModal';
import { CreateModal } from './components/CreateModal';
import { UploadTray } from './components/UploadTray';
import { SettingsModal } from './components/SettingsModal';
import { InfoDrawer } from './components/InfoDrawer';
import { AuthScreen } from './components/AuthScreen';
import { KiraAssistant } from './components/KiraAssistant';
import { AudioPlayerBar } from './components/AudioPlayerBar';
import { VaultGate } from './components/VaultGate';
import { TagsColorModal } from './components/TagsColorModal';
import { MobileBottomNav } from './components/MobileBottomNav';
import { OrganizerView } from './components/OrganizerView';
import { PasswordVault } from './components/PasswordVault';
import { PhotoEditorModal } from './components/PhotoEditorModal';
import { DocScannerModal } from './components/DocScannerModal';
import { SketchModal } from './components/SketchModal';
import { VoiceRecorderModal } from './components/VoiceRecorderModal';
import { QrModal } from './components/QrModal';
import { HomeDashboard } from './components/HomeDashboard';
import { CommandPalette } from './components/CommandPalette';
import { TotpVault } from './components/TotpVault';
import { VoiceTranslatorModal } from './components/VoiceTranslatorModal';
import { ConverterPdfModal } from './components/ConverterPdfModal';
import { VideoRecorderModal } from './components/VideoRecorderModal';
import { KnowledgeGraphModal } from './components/KnowledgeGraphModal';
import { DuplicateFinderModal } from './components/DuplicateFinderModal';
import { consumeKeyFromUrlHash } from './utils/aiProviders';
import { getExpiredFileIds, clearExpiredIds } from './utils/organizerStore';

const VIEW_TITLES = {
  home: 'Главная',
  files: 'Файлы',
  recent: 'Последние',
  photos: 'Фото и видео',
  music: 'Музыка',
  organizer: 'Органайзер и инструменты',
  starred: 'Избранное',
  vault: 'Скрытый Сейф',
  shared: 'Общий доступ',
  trash: 'Корзина'
};

// Recursively read files from DataTransferItem (supports dropping entire folders!)
async function extractDroppedFiles(dataTransfer) {
  const results = [];
  const items = Array.from(dataTransfer.items || []);

  const readEntry = (entry, pathPrefix = '') =>
    new Promise((resolve) => {
      if (entry.isFile) {
        entry.file(
          (file) => {
            results.push({ file, relativePath: pathPrefix ? `${pathPrefix}/${file.name}` : '' });
            resolve();
          },
          () => resolve()
        );
      } else if (entry.isDirectory) {
        const reader = entry.createReader();
        const readAll = () => {
          reader.readEntries(
            async (entries) => {
              if (!entries.length) return resolve();
              for (const child of entries) {
                await readEntry(child, pathPrefix ? `${pathPrefix}/${entry.name}` : entry.name);
              }
              readAll();
            },
            () => resolve()
          );
        };
        readAll();
      } else {
        resolve();
      }
    });

  const hasEntries = items.some((i) => typeof i.webkitGetAsEntry === 'function');
  if (hasEntries) {
    for (const item of items) {
      if (item.kind === 'file') {
        const entry = item.webkitGetAsEntry?.();
        if (entry) await readEntry(entry);
      }
    }
  } else {
    for (const file of Array.from(dataTransfer.files || [])) {
      results.push({ file, relativePath: file.webkitRelativePath || '' });
    }
  }
  return results;
}

export default function App() {
  // Check if visiting a public share link (/s/<token> or /<base>/s/<token>)
  const publicToken = useMemo(() => {
    const match = window.location.pathname.match(/\/s\/([^/]+)/);
    return match ? decodeURIComponent(match[1]) : null;
  }, []);

  if (publicToken) {
    return <PublicShareView token={publicToken} />;
  }

  return <DiskWorkspace />;
}

function DiskWorkspace() {
  // Theme (Obsidian Black & Molten Orange dark mode by default!)
  const [darkMode, setDarkMode] = useState(() => {
    const saved = localStorage.getItem('kira_disk_theme');
    if (saved) return saved === 'dark';
    return true;
  });

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
    localStorage.setItem('kira_disk_theme', darkMode ? 'dark' : 'light');
  }, [darkMode]);

  // Auth state
  const [authChecked, setAuthChecked] = useState(false);
  const [authenticated, setAuthenticated] = useState(true);
  const [settings, setSettings] = useState(null);

  // Navigation & listing state
  const [activeView, setActiveView] = useState('home');
  const [currentFolderId, setCurrentFolderId] = useState(null);
  const [breadcrumbs, setBreadcrumbs] = useState([]);
  const [items, setItems] = useState([]);
  const [recentFilesCache, setRecentFilesCache] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('all');
  const [displayMode, setDisplayMode] = useState(() => localStorage.getItem('kira_disk_view') || 'grid');
  const [sortBy, setSortBy] = useState('name');
  const [sortDir, setSortDir] = useState('asc');
  const [storage, setStorage] = useState(null);

  // Selection & UI overlays
  const [selectedIds, setSelectedIds] = useState(new Set());
  const [lastSelectedId, setLastSelectedId] = useState(null);
  const [contextMenu, setContextMenu] = useState(null);
  const [previewItem, setPreviewItem] = useState(null);
  const [shareItem, setShareItem] = useState(null);
  const [moveItemIds, setMoveItemIds] = useState(null);
  const [createModal, setCreateModal] = useState(null); // { mode: 'folder'|'doc'|'rename', item? }
  const [infoItem, setInfoItem] = useState(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [kiraOpen, setKiraOpen] = useState(false);
  const [kiraInitialPrompt, setKiraInitialPrompt] = useState('');
  const [vaultUnlocked, setVaultUnlocked] = useState(false);
  const [vaultDecoyMode, setVaultDecoyMode] = useState(false);
  const [vaultSubTab, setVaultSubTab] = useState('files'); // files | passwords | totp
  const [photoEditTarget, setPhotoEditTarget] = useState(null); // { item, url }
  const [scannerOpen, setScannerOpen] = useState(false);
  const [sketchOpen, setSketchOpen] = useState(false);
  const [recorderOpen, setRecorderOpen] = useState(false);
  const [translatorOpen, setTranslatorOpen] = useState(false);
  const [converterOpen, setConverterOpen] = useState(false);
  const [videoRecOpen, setVideoRecOpen] = useState(false);
  const [graphOpen, setGraphOpen] = useState(false);
  const [duplicatesOpen, setDuplicatesOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [qrData, setQrData] = useState(null); // { text, title }
  const lastEscTimeRef = useRef(0);
  const [tagsItem, setTagsItem] = useState(null);
  const [activeAudioTrack, setActiveAudioTrack] = useState(null);
  const [audioPlaylist, setAudioPlaylist] = useState([]);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [isDragOverlay, setIsDragOverlay] = useState(false);
  const [toast, setToast] = useState(null);

  // Upload queue
  const [uploadTasks, setUploadTasks] = useState([]);
  const uploadControllers = useRef(new Map());
  const fileInputRef = useRef(null);
  const folderInputRef = useRef(null);
  const dragDepthRef = useRef(0);

  const showToast = useCallback((message, type = 'success') => {
    setToast({ message, type, id: Date.now() });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3200);
    return () => clearTimeout(t);
  }, [toast]);

  // Initial auth check
  const checkAuth = useCallback(async () => {
    try {
      const res = await api.authStatus();
      setSettings(res.settings);
      setAuthenticated(res.authenticated);
      if (res.settings?.diskName) {
        document.title = `${res.settings.diskName} — Личное облачное хранилище`;
      }
    } catch {
      setAuthenticated(false);
    } finally {
      setAuthChecked(true);
    }
  }, []);

  useEffect(() => {
    checkAuth();
  }, [checkAuth]);

  // Fetch files & storage
  const fetchStorage = useCallback(async () => {
    if (!authenticated) return;
    try {
      const st = await api.getStorage();
      setStorage(st);
    } catch {}
  }, [authenticated]);

  const fetchFiles = useCallback(async () => {
    if (!authenticated) return;
    if (activeView === 'organizer') {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      if (activeView === 'home' && !search) {
        const rec = await api.listFiles({ view: 'recent' });
        setRecentFilesCache(rec.items || []);
        setItems(rec.items || []);
        setBreadcrumbs([]);
        setLoading(false);
        return;
      }

      const apiCategory = category.startsWith('smart_') ? 'all' : category;
      const res = await api.listFiles({
        parentId: activeView === 'files' && !search && apiCategory === 'all' ? currentFolderId : '',
        view: activeView === 'home' ? 'files' : activeView,
        search,
        category: apiCategory,
        sortBy,
        sortDir
      });
      let fetched = res.items || [];
      if (category === 'smart_notes') {
        fetched = fetched.filter((f) => f.type === 'file' && (f.editable || /\.(md|txt|csv)$/i.test(f.name)));
      } else if (category === 'smart_large') {
        fetched = fetched.filter((f) => f.type === 'file' && (f.size || 0) >= 10 * 1024 * 1024);
      }
      setItems(fetched);
      setBreadcrumbs(res.breadcrumbs || []);
      if (activeView === 'files' && !search && category === 'all') {
        api.listFiles({ view: 'recent' }).then((r) => setRecentFilesCache(r.items || [])).catch(() => {});
      }
    } catch (err) {
      if (err.status === 401) {
        setAuthenticated(false);
      } else {
        showToast(err.message, 'error');
      }
    } finally {
      setLoading(false);
    }
  }, [authenticated, activeView, currentFolderId, search, category, sortBy, sortDir, showToast]);

  useEffect(() => {
    const saved = consumeKeyFromUrlHash();
    if (saved) {
      setKiraOpen(true);
      showToast('API-ключ Kira AI сохранён локально на этом устройстве!');
    }
  }, [showToast]);

  useEffect(() => {
    if (authChecked && authenticated) {
      // Auto-expire temporary TTL files on boot
      const expired = getExpiredFileIds();
      if (expired.length) {
        api.trashItems(expired).then(() => {
          clearExpiredIds(expired);
          fetchFiles();
          fetchStorage();
        }).catch((err) => showToast(`Не удалось переместить просроченные файлы: ${err.message}`, 'error'));
      }
      fetchFiles();
      fetchStorage();
    }
  }, [authChecked, authenticated, fetchFiles, fetchStorage, showToast]);

  const refreshAll = useCallback(() => {
    fetchFiles();
    fetchStorage();
  }, [fetchFiles, fetchStorage]);

  // Save display mode
  const handleDisplayMode = (mode) => {
    setDisplayMode(mode);
    localStorage.setItem('kira_disk_view', mode);
  };

  // Switch sidebar view
  const handleSelectView = (view) => {
    setActiveView(view);
    if (view !== 'files') setCurrentFolderId(null);
    setSearch('');
    setCategory('all');
    setSelectedIds(new Set());
  };

  // Selection logic (single click, Ctrl/Cmd multi-select, Shift range select)
  const handleSelectItem = (item, e) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (e?.shiftKey && lastSelectedId) {
        const idxA = items.findIndex((i) => i.id === lastSelectedId);
        const idxB = items.findIndex((i) => i.id === item.id);
        if (idxA !== -1 && idxB !== -1) {
          const [start, end] = idxA < idxB ? [idxA, idxB] : [idxB, idxA];
          for (let i = start; i <= end; i++) next.add(items[i].id);
          return next;
        }
      }
      if (e?.ctrlKey || e?.metaKey || e?.forceToggle) {
        if (next.has(item.id)) next.delete(item.id);
        else next.add(item.id);
      } else {
        if (next.size === 1 && next.has(item.id)) {
          next.clear();
        } else {
          next.clear();
          next.add(item.id);
        }
      }
      return next;
    });
    setLastSelectedId(item.id);
  };

  const selectedItems = useMemo(
    () => items.filter((i) => selectedIds.has(i.id)),
    [items, selectedIds]
  );

  // Open folder or preview file
  const handleOpenItem = (item) => {
    if (activeView === 'trash') return;
    if (item.type === 'folder') {
      setActiveView('files');
      setCurrentFolderId(item.id);
      setSearch('');
      setCategory('all');
      setSelectedIds(new Set());
    } else if (item.category === 'audio') {
      const tracks = items.filter((i) => i.type === 'file' && i.category === 'audio');
      setAudioPlaylist(tracks.length ? tracks : [item]);
      setActiveAudioTrack(item);
    } else {
      setPreviewItem(item);
    }
  };

  // Upload queue runner
  const enqueueUploads = useCallback(
    async (fileEntries) => {
      if (!fileEntries.length) return;
      const targetFolder = activeView === 'files' ? currentFolderId : null;
      const uploadingToVault = activeView === 'vault' && vaultUnlocked;

      const prepared = fileEntries.map(({ file, relativePath }) => ({
        id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
        file,
        relativePath: relativePath || '',
        name: file.name,
        total: file.size,
        uploaded: 0,
        percent: 0,
        speed: 0,
        status: 'queued',
        error: ''
      }));

      setUploadTasks((prev) => [...prepared, ...prev].slice(0, 50));

      let uploadedOk = 0;
      for (const task of prepared) {
        const ctrl = new AbortController();
        uploadControllers.current.set(task.id, ctrl);

        setUploadTasks((prev) =>
          prev.map((t) => (t.id === task.id ? { ...t, status: 'uploading' } : t))
        );

        try {
          const uploadedItem = await api.uploadFileChunked(task.file, {
            parentId: targetFolder,
            relativePath: task.relativePath,
            signal: ctrl.signal,
            onProgress: ({ uploaded, total, percent, speed }) => {
              setUploadTasks((prev) =>
                prev.map((t) =>
                  t.id === task.id ? { ...t, uploaded, total, percent, speed } : t
                )
              );
            }
          });
          if (uploadingToVault && uploadedItem?.id) {
            await api.setVaultStatus([uploadedItem.id], true);
          }
          uploadedOk += 1;
          setUploadTasks((prev) =>
            prev.map((t) =>
              t.id === task.id ? { ...t, status: 'done', percent: 100, uploaded: t.total } : t
            )
          );
        } catch (err) {
          const msg = err.name === 'AbortError' ? 'Загрузка отменена' : err.message;
          setUploadTasks((prev) =>
            prev.map((t) => (t.id === task.id ? { ...t, status: 'error', error: msg } : t))
          );
        } finally {
          uploadControllers.current.delete(task.id);
        }
      }

      if (uploadedOk > 0) {
        refreshAll();
        showToast(uploadedOk === 1 ? 'Файл загружен на Диск' : `Загружено файлов: ${uploadedOk}`);
      }
    },
    [activeView, vaultUnlocked, currentFolderId, refreshAll, showToast]
  );

  const handleCancelUpload = (taskId) => {
    const ctrl = uploadControllers.current.get(taskId);
    if (ctrl) ctrl.abort();
  };

  // Drag & Drop external files anywhere
  const handleWindowDragEnter = (e) => {
    if (e.dataTransfer.types.includes('Files')) {
      e.preventDefault();
      dragDepthRef.current += 1;
      setIsDragOverlay(true);
    }
  };
  const handleWindowDragOver = (e) => {
    if (e.dataTransfer.types.includes('Files')) {
      e.preventDefault();
    }
  };
  const handleWindowDragLeave = (e) => {
    if (e.dataTransfer.types.includes('Files')) {
      dragDepthRef.current -= 1;
      if (dragDepthRef.current <= 0) {
        dragDepthRef.current = 0;
        setIsDragOverlay(false);
      }
    }
  };
  const handleWindowDrop = async (e) => {
    if (!e.dataTransfer.types.includes('Files')) return;
    e.preventDefault();
    dragDepthRef.current = 0;
    setIsDragOverlay(false);
    const entries = await extractDroppedFiles(e.dataTransfer);
    enqueueUploads(entries);
  };

  // Mutations
  const handleDownloadItems = async (targetList) => {
    const list = targetList || selectedItems;
    if (!list.length) return;
    if (list.length === 1 && list[0].type === 'file') {
      try {
        await api.triggerFileDownload(list[0]);
      } catch (err) {
        showToast(err.message, 'error');
      }
      return;
    }
    try {
      showToast('Формирование ZIP-архива...');
      const archiveName = list.length === 1 ? list[0].name : 'Kira-Disk-Files';
      await api.downloadZip(
        list.map((i) => i.id),
        archiveName
      );
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleToggleStar = async (item) => {
    try {
      const res = await api.toggleStar(item.id);
      setItems((prev) => prev.map((it) => (it.id === item.id ? { ...it, starred: res.item.starred } : it)));
      if (previewItem?.id === item.id) setPreviewItem((p) => ({ ...p, starred: res.item.starred }));
      if (infoItem?.id === item.id) setInfoItem((p) => ({ ...p, starred: res.item.starred }));
      if (activeView === 'starred' && !res.item.starred) {
        setItems((prev) => prev.filter((it) => it.id !== item.id));
      }
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleTrash = async (ids) => {
    try {
      await api.trashItems(ids);
      setSelectedIds(new Set());
      refreshAll();
      showToast('Перемещено в корзину');
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleRestore = async (ids) => {
    try {
      await api.restoreItems(ids);
      setSelectedIds(new Set());
      refreshAll();
      showToast('Восстановлено из корзины');
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleDeleteForever = async (ids) => {
    if (!window.confirm('Удалить выбранные элементы навсегда? Это действие нельзя отменить.')) return;
    try {
      await api.deletePermanently(ids);
      setSelectedIds(new Set());
      refreshAll();
      showToast('Удалено навсегда');
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleEmptyTrash = async () => {
    if (!window.confirm('Очистить всю корзину? Все файлы в ней будут удалены с диска навсегда.')) return;
    try {
      await api.emptyTrash();
      setSelectedIds(new Set());
      refreshAll();
      showToast('Корзина очищена');
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleCopy = async (item) => {
    try {
      await api.copyItem(item.id, item.parentId);
      refreshAll();
      showToast(`Создана копия «${item.name}»`);
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleMove = async (ids, targetParentId) => {
    await api.moveItems(ids, targetParentId);
    setSelectedIds(new Set());
    refreshAll();
    showToast('Перемещено');
  };

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e) => {
      if (
        e.target.tagName === 'INPUT' ||
        e.target.tagName === 'TEXTAREA' ||
        e.target.tagName === 'SELECT' ||
        previewItem ||
        createModal ||
        settingsOpen ||
        shareItem ||
        moveItemIds
      ) {
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'a') {
        e.preventDefault();
        setSelectedIds(new Set(items.map((i) => i.id)));
      } else if (e.key === 'Escape') {
        setSelectedIds(new Set());
        setContextMenu(null);
      } else if (e.key === 'F2' && selectedItems.length === 1 && activeView !== 'trash') {
        e.preventDefault();
        setCreateModal({ mode: 'rename', item: selectedItems[0] });
      } else if (e.key === 'Delete' && selectedItems.length > 0) {
        e.preventDefault();
        const ids = selectedItems.map((i) => i.id);
        if (activeView === 'trash') handleDeleteForever(ids);
        else handleTrash(ids);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [items, selectedItems, activeView, previewItem, createModal, settingsOpen, shareItem, moveItemIds]);

  const handleToggleVault = async (ids, inVault) => {
    try {
      await api.setVaultStatus(ids, inVault);
      setSelectedIds(new Set());
      refreshAll();
      showToast(inVault ? 'Скрыто в Сейф' : 'Возвращено из Сейфа в Файлы');
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleLogout = useCallback(async () => {
    await api.logout();
    setPreviewItem(null);
    setSettingsOpen(false);
    setKiraOpen(false);
    setVaultUnlocked(false);
    setActiveAudioTrack(null);
    setAuthenticated(false);
  }, []);

  // Global shortcuts: Ctrl+K Command Palette & Double-Esc Panic Lock
  useEffect(() => {
    const onGlobalKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((v) => !v);
        return;
      }
      if (e.key === 'Escape' && settings?.hasPassword) {
        const now = Date.now();
        if (now - lastEscTimeRef.current < 420) {
          lastEscTimeRef.current = 0;
          handleLogout();
        } else {
          lastEscTimeRef.current = now;
        }
      }
    };
    window.addEventListener('keydown', onGlobalKey);
    return () => window.removeEventListener('keydown', onGlobalKey);
  }, [settings?.hasPassword, handleLogout]);

  // Auto-lock timer when idle (if password & autoLockMinutes enabled)
  useEffect(() => {
    const mins = settings?.autoLockMinutes || 0;
    if (!authenticated || !settings?.hasPassword || mins <= 0) return;

    let timer = null;
    const resetTimer = () => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => {
        handleLogout();
      }, mins * 60 * 1000);
    };

    const events = ['pointerdown', 'keydown', 'touchstart', 'scroll'];
    events.forEach((ev) => window.addEventListener(ev, resetTimer, { passive: true }));
    resetTimer();

    return () => {
      if (timer) clearTimeout(timer);
      events.forEach((ev) => window.removeEventListener(ev, resetTimer));
    };
  }, [authenticated, settings?.hasPassword, settings?.autoLockMinutes, handleLogout]);

  if (!authChecked) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-white dark:bg-yd-darkBg text-zinc-500">
        <Loader2 className="w-6 h-6 animate-spin text-amber-500" />
      </div>
    );
  }

  if (!authenticated) {
    return (
      <AuthScreen
        diskName={settings?.diskName}
        encryptionEnabled={settings?.encryptionEnabled}
        onSuccess={() => {
          setAuthenticated(true);
          checkAuth();
        }}
      />
    );
  }

  const isTrashView = activeView === 'trash';
  const isVaultView = activeView === 'vault';

  return (
    <div
      onDragEnter={handleWindowDragEnter}
      onDragOver={handleWindowDragOver}
      onDragLeave={handleWindowDragLeave}
      onDrop={handleWindowDrop}
      className="flex h-screen overflow-hidden bg-white dark:bg-yd-darkBg text-zinc-900 dark:text-zinc-100"
    >
      {/* Hidden native inputs for Upload Files & Upload Folder */}
      <input
        ref={fileInputRef}
        type="file"
        multiple
        className="hidden"
        onChange={(e) => {
          const files = Array.from(e.target.files || []).map((file) => ({ file, relativePath: '' }));
          enqueueUploads(files);
          e.target.value = '';
        }}
      />
      <input
        ref={folderInputRef}
        type="file"
        multiple
        webkitdirectory=""
        directory=""
        className="hidden"
        onChange={(e) => {
          const files = Array.from(e.target.files || []).map((file) => ({
            file,
            relativePath: file.webkitRelativePath || ''
          }));
          enqueueUploads(files);
          e.target.value = '';
        }}
      />

      {/* Sidebar */}
      <Sidebar
        activeView={activeView}
        onSelectView={handleSelectView}
        storage={storage}
        settings={settings}
        onUploadFilesClick={() => fileInputRef.current?.click()}
        onUploadFolderClick={() => folderInputRef.current?.click()}
        onCreateFolderClick={() => setCreateModal({ mode: 'folder' })}
        onCreateDocClick={() => setCreateModal({ mode: 'doc' })}
        onOpenRecorder={() => setRecorderOpen(true)}
        onOpenScanner={() => setScannerOpen(true)}
        onOpenSketch={() => setSketchOpen(true)}
        onOpenSettings={() => setSettingsOpen(true)}
        onOpenKiraAI={() => setKiraOpen(true)}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 h-full overflow-hidden">
        <Topbar
          search={search}
          onSearchChange={setSearch}
          category={category}
          onCategoryChange={setCategory}
          displayMode={displayMode}
          onDisplayModeChange={handleDisplayMode}
          sortBy={sortBy}
          sortDir={sortDir}
          onSortChange={(by, dir) => {
            setSortBy(by);
            setSortDir(dir);
          }}
          darkMode={darkMode}
          onToggleDark={() => setDarkMode((v) => !v)}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          onOpenSettings={() => setSettingsOpen(true)}
          onOpenKiraAI={() => setKiraOpen(true)}
          onOpenCommandPalette={() => setPaletteOpen(true)}
          hasPassword={settings?.hasPassword}
          onLogout={handleLogout}
          activeView={activeView}
        />

        {/* Workspace scrollable area */}
        <main
          onClick={(e) => {
            if (e.target === e.currentTarget) setSelectedIds(new Set());
          }}
          className="flex-1 overflow-y-auto pb-20"
        >
          {/* Breadcrumbs & Section Header */}
          <div className="flex flex-wrap items-center justify-between gap-3 px-4 lg:px-6 pt-4 pb-1">
            <div className="flex items-center flex-wrap gap-1 text-lg font-bold text-zinc-900 dark:text-white">
              {activeView === 'files' && !search && category === 'all' ? (
                <>
                  <button
                    onClick={() => {
                      setCurrentFolderId(null);
                      setSelectedIds(new Set());
                    }}
                    onDragOver={(e) => {
                      if (e.dataTransfer.types.includes('application/x-kira-ids')) e.preventDefault();
                    }}
                    onDrop={(e) => {
                      const raw = e.dataTransfer.getData('application/x-kira-ids');
                      if (raw) {
                        e.preventDefault();
                        try {
                          handleMove(JSON.parse(raw), null);
                        } catch {}
                      }
                    }}
                    className={`flex items-center gap-1.5 px-2 py-1 -ml-2 rounded-xl transition ${
                      currentFolderId
                        ? 'text-zinc-500 hover:text-zinc-900 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-zinc-800'
                        : 'text-zinc-900 dark:text-white'
                    }`}
                  >
                    <HardDrive className="w-5 h-5 text-amber-500" />
                    <span>Файлы</span>
                  </button>
                  {breadcrumbs.map((crumb, idx) => {
                    const isLast = idx === breadcrumbs.length - 1;
                    return (
                      <React.Fragment key={crumb.id}>
                        <ChevronRight className="w-4 h-4 text-zinc-400" />
                        <button
                          onClick={() => {
                            setCurrentFolderId(crumb.id);
                            setSelectedIds(new Set());
                          }}
                          onDragOver={(e) => {
                            if (e.dataTransfer.types.includes('application/x-kira-ids')) e.preventDefault();
                          }}
                          onDrop={(e) => {
                            const raw = e.dataTransfer.getData('application/x-kira-ids');
                            if (raw) {
                              e.preventDefault();
                              try {
                                const ids = JSON.parse(raw);
                                if (!ids.includes(crumb.id)) handleMove(ids, crumb.id);
                              } catch {}
                            }
                          }}
                          className={`px-2 py-1 rounded-xl max-w-[200px] truncate transition ${
                            isLast
                              ? 'text-zinc-900 dark:text-white'
                              : 'text-zinc-500 hover:text-zinc-900 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-zinc-800'
                          }`}
                        >
                          {crumb.name}
                        </button>
                      </React.Fragment>
                    );
                  })}
                </>
              ) : (
                <span>
                  {search
                    ? `Поиск: «${search}»`
                    : VIEW_TITLES[activeView] || 'Файлы'}
                </span>
              )}
            </div>

            {isVaultView && vaultUnlocked && (
              <div className="flex items-center gap-2">
                <div className="flex items-center gap-1 bg-zinc-100 dark:bg-zinc-800 p-1 rounded-xl text-xs">
                  <button
                    onClick={() => setVaultSubTab('files')}
                    className={`px-3 py-1.5 rounded-lg font-semibold transition ${
                      vaultSubTab === 'files' ? 'bg-yd-yellow text-zinc-900' : 'text-zinc-500'
                    }`}
                  >
                    Файлы Сейфа
                  </button>
                  <button
                    onClick={() => setVaultSubTab('passwords')}
                    className={`px-3 py-1.5 rounded-lg font-semibold transition ${
                      vaultSubTab === 'passwords' ? 'bg-yd-yellow text-zinc-950' : 'text-zinc-500'
                    }`}
                  >
                    Пароли
                  </button>
                  <button
                    onClick={() => setVaultSubTab('totp')}
                    className={`px-3 py-1.5 rounded-lg font-semibold transition ${
                      vaultSubTab === 'totp' ? 'bg-yd-yellow text-zinc-950' : 'text-zinc-500'
                    }`}
                  >
                    2FA-коды
                  </button>
                </div>
                <button
                  onClick={() => {
                    setVaultUnlocked(false);
                    setVaultDecoyMode(false);
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-white text-xs font-semibold transition"
                >
                  <Lock className="w-3.5 h-3.5 text-yd-yellow" />
                  Закрыть Сейф
                </button>
              </div>
            )}

            {isTrashView && items.length > 0 && (
              <button
                onClick={handleEmptyTrash}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-red-50 hover:bg-red-100 dark:bg-red-950/50 dark:hover:bg-red-900/50 text-red-600 dark:text-red-400 text-xs font-semibold transition"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Очистить корзину
              </button>
            )}
          </div>

          {/* Floating multi-select action bar */}
          {activeView !== 'home' && activeView !== 'organizer' && (!isVaultView || (vaultUnlocked && vaultSubTab === 'files' && !vaultDecoyMode)) && (
            <SelectionBar
              selectedItems={selectedItems}
              totalCount={items.length}
              isTrashView={isTrashView}
              isVaultView={isVaultView}
              onClear={() => setSelectedIds(new Set())}
              onSelectAll={() => setSelectedIds(new Set(items.map((i) => i.id)))}
              onDownload={() => handleDownloadItems(selectedItems)}
              onShare={(it) => setShareItem(it)}
              onRename={(it) => setCreateModal({ mode: 'rename', item: it })}
              onMove={() => setMoveItemIds(selectedItems.map((i) => i.id))}
              onCopy={handleCopy}
              onToggleStar={handleToggleStar}
              onTagsColor={(it) => setTagsItem(it)}
              onToggleVault={(inVault) => handleToggleVault(selectedItems.map((i) => i.id), inVault)}
              onInfo={(it) => setInfoItem(it)}
              onTrash={() => handleTrash(selectedItems.map((i) => i.id))}
              onRestore={() => handleRestore(selectedItems.map((i) => i.id))}
              onDeleteForever={() => handleDeleteForever(selectedItems.map((i) => i.id))}
            />
          )}

          {/* Main content: Home / Organizer / Vault Gate / Password & 2FA Vault / Files / Photos */}
          {activeView === 'home' && !search ? (
            <div className="p-4 lg:px-6">
              <HomeDashboard
                settings={settings}
                storage={storage}
                recentItems={recentFilesCache}
                onOpenItem={handleOpenItem}
                onSelectView={handleSelectView}
                onOpenKira={(prompt) => {
                  if (prompt) setKiraInitialPrompt(prompt);
                  setKiraOpen(true);
                }}
                onAskKira={(prompt) => { setKiraInitialPrompt(prompt); setKiraOpen(true); }}
                onOpenPalette={() => setPaletteOpen(true)}
                onDailyNote={async () => {
                  try {
                    const now = new Date();
                    const date = [now.getFullYear(), String(now.getMonth() + 1).padStart(2, '0'), String(now.getDate()).padStart(2, '0')].join('-');
                    const name = `Дневник ${date}.md`;
                    const result = await api.listFiles({ search: name });
                    const existing = (result.items || []).find((f) => f.type === 'file' && f.name === name);
                    const item = existing || (await api.createTextFile(name, null, `# ${date}\n\n## Планы\n\n## Заметки\n`)).item;
                    setPreviewItem(item);
                    refreshAll();
                  } catch (err) { showToast(`Не удалось открыть заметку дня: ${err.message}`, 'error'); }
                }}
                onOpenRecorder={() => setRecorderOpen(true)}
                onOpenScanner={() => setScannerOpen(true)}
                onOpenTranslator={() => setTranslatorOpen(true)}
                onOpenConverter={() => setConverterOpen(true)}
                onOpenVideoRecorder={() => setVideoRecOpen(true)}
                onOpenGraph={() => setGraphOpen(true)}
                onCreateNote={() => setCreateModal({ mode: 'doc' })}
              />
            </div>
          ) : activeView === 'organizer' ? (
            <div className="p-4 lg:px-6">
              <OrganizerView
                onOpenRecorder={() => setRecorderOpen(true)}
                onOpenScanner={() => setScannerOpen(true)}
                onOpenSketch={() => setSketchOpen(true)}
                onOpenQr={(text, title) => setQrData({ text, title })}
                onOpenTranslator={() => setTranslatorOpen(true)}
                onOpenConverter={() => setConverterOpen(true)}
                onOpenVideoRecorder={() => setVideoRecOpen(true)}
                onOpenGraph={() => setGraphOpen(true)}
                onOpenDuplicates={() => setDuplicatesOpen(true)}
              />
            </div>
          ) : isVaultView && !vaultUnlocked ? (
            <VaultGate
              hasVaultPin={settings?.hasVaultPin}
              onUnlocked={(opts) => {
                setVaultUnlocked(true);
                setVaultDecoyMode(Boolean(opts?.decoy));
                setVaultSubTab('files');
              }}
              onPinCreated={(newSettings) => {
                setSettings(newSettings);
                showToast('PIN-код Сейфа создан');
              }}
            />
          ) : isVaultView && vaultSubTab === 'passwords' ? (
            <div className="p-4 lg:px-6 max-w-4xl">
              <PasswordVault decoyMode={vaultDecoyMode} />
            </div>
          ) : isVaultView && vaultSubTab === 'totp' ? (
            <div className="p-4 lg:px-6 max-w-4xl">
              <TotpVault decoyMode={vaultDecoyMode} />
            </div>
          ) : loading ? (
            <div className="flex flex-col items-center justify-center py-24 text-zinc-400 gap-3">
              <Loader2 className="w-7 h-7 animate-spin text-amber-500" />
              <span className="text-sm">Загрузка файлов...</span>
            </div>
          ) : (isVaultView && vaultDecoyMode) || items.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-24 px-6 text-center">
              <div className="w-20 h-20 rounded-3xl bg-zinc-100 dark:bg-yd-darkCard flex items-center justify-center mb-4">
                <UploadCloud className="w-10 h-10 text-zinc-400" />
              </div>
              <h3 className="text-base font-bold text-zinc-800 dark:text-zinc-100 mb-1">
                {search
                  ? 'Ничего не найдено'
                  : isTrashView
                  ? 'Корзина пуста'
                  : isVaultView
                  ? 'В Сейфе пока нет файлов'
                  : activeView === 'starred'
                  ? 'В избранном пока пусто'
                  : activeView === 'shared'
                  ? 'Нет файлов с общим доступом'
                  : 'Здесь пока нет файлов'}
              </h3>
              <p className="text-xs text-zinc-500 max-w-sm mb-5">
                {search
                  ? 'Попробуйте изменить запрос или сбросить фильтр по типу файла.'
                  : isTrashView
                  ? 'Удалённые файлы будут храниться здесь, пока вы не очистите корзину.'
                  : 'Перетащите файлы или целую папку прямо в это окно либо нажмите «Загрузить».'}
              </p>
              {!isTrashView && !search && !isVaultView && (
                <div className="flex items-center gap-2.5">
                  <button
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-yd-yellow hover:bg-yd-yellowHover text-zinc-900 font-semibold text-sm transition"
                  >
                    <Upload className="w-4 h-4" />
                    Загрузить файлы
                  </button>
                  {activeView === 'files' && (
                    <button
                      onClick={() => setCreateModal({ mode: 'folder' })}
                      className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-zinc-100 hover:bg-zinc-200 dark:bg-yd-darkCard dark:hover:bg-zinc-800 text-zinc-800 dark:text-zinc-100 font-medium text-sm transition"
                    >
                      <FolderPlus className="w-4 h-4" />
                      Создать папку
                    </button>
                  )}
                </div>
              )}
            </div>
          ) : activeView === 'photos' ? (
            <PhotoGallery
              items={items}
              selectedIds={selectedIds}
              onSelect={handleSelectItem}
              onOpen={handleOpenItem}
              onContextMenu={(e, item) => setContextMenu({ item, x: e.clientX, y: e.clientY })}
              onEditPhoto={(item, url) => setPhotoEditTarget({ item, url })}
            />
          ) : displayMode === 'grid' ? (
            <FileGrid
              items={items}
              selectedIds={selectedIds}
              onSelect={handleSelectItem}
              onOpen={handleOpenItem}
              onContextMenu={(e, item) => setContextMenu({ item, x: e.clientX, y: e.clientY })}
              onDropMove={handleMove}
              onToggleStar={handleToggleStar}
              isTrashView={isTrashView}
            />
          ) : (
            <FileList
              items={items}
              selectedIds={selectedIds}
              onSelect={handleSelectItem}
              onOpen={handleOpenItem}
              onContextMenu={(e, item) => setContextMenu({ item, x: e.clientX, y: e.clientY })}
              onDropMove={handleMove}
              onToggleStar={handleToggleStar}
              onShare={(it) => setShareItem(it)}
              onDownloadItem={(it) => handleDownloadItems([it])}
              isTrashView={isTrashView}
            />
          )}
        </main>

        {/* Native-like mobile bottom navigation */}
        <MobileBottomNav
          activeView={activeView}
          onSelectView={handleSelectView}
          onOpenKiraAI={() => setKiraOpen(true)}
        />
      </div>

      {/* Full-screen Drag & Drop overlay */}
      {isDragOverlay && (
        <div className="fixed inset-0 z-50 bg-amber-400/20 dark:bg-amber-400/15 backdrop-blur-xs border-4 border-dashed border-yd-yellow m-3 rounded-3xl flex flex-col items-center justify-center pointer-events-none">
          <div className="bg-white dark:bg-yd-darkCard px-8 py-6 rounded-3xl shadow-2xl flex flex-col items-center text-center">
            <UploadCloud className="w-12 h-12 text-amber-500 mb-3" />
            <div className="text-lg font-bold">Отпустите файлы для загрузки</div>
            <div className="text-xs text-zinc-500 mt-1">
              Поддерживаются файлы любого размера и целые папки
            </div>
          </div>
        </div>
      )}

      {/* Context Menu */}
      <ContextMenu
        menu={contextMenu}
        isTrashView={isTrashView}
        isVaultView={isVaultView}
        onClose={() => setContextMenu(null)}
        onOpen={handleOpenItem}
        onDownload={(it) => handleDownloadItems([it])}
        onShare={(it) => setShareItem(it)}
        onRename={(it) => setCreateModal({ mode: 'rename', item: it })}
        onMove={(it) => setMoveItemIds([it.id])}
        onCopy={handleCopy}
        onToggleStar={handleToggleStar}
        onTagsColor={(it) => setTagsItem(it)}
        onToggleVault={(it, inVault) => handleToggleVault([it.id], inVault)}
        onInfo={(it) => setInfoItem(it)}
        onTrash={(it) => handleTrash([it.id])}
        onRestore={(it) => handleRestore([it.id])}
        onDeleteForever={(it) => handleDeleteForever([it.id])}
      />

      {/* Preview / Editor Lightbox */}
      {previewItem && (
        <PreviewModal
          item={previewItem}
          filesList={items}
          onClose={() => setPreviewItem(null)}
          onNavigate={(next) => setPreviewItem(next)}
          onShare={(it) => setShareItem(it)}
          onToggleStar={handleToggleStar}
          onFileUpdated={(updated) => {
            setPreviewItem(updated);
            refreshAll();
          }}
          onEditPhoto={(item, url) => {
            setPreviewItem(null);
            setPhotoEditTarget({ item, url });
          }}
          onExtractZip={async (folderName, files) => {
            const parent = activeView === 'files' ? currentFolderId : null;
            const created = await api.createFolder(folderName, parent);
            for (const f of files) {
              await api.uploadFileChunked(f, { parentId: created.item.id });
            }
            refreshAll();
            showToast(`Архив распакован в папку «${folderName}»`);
          }}
          onOpenQr={(text, title) => setQrData({ text, title })}
          onSaveCleanCopy={async (cleanFile) => {
            const parent = activeView === 'files' ? currentFolderId : null;
            await api.uploadFileChunked(cleanFile, { parentId: parent });
            refreshAll();
            showToast(`Сохранено без EXIF/GPS: ${cleanFile.name}`);
          }}
          onOpenWikiLink={async (targetName) => {
            try {
              const name = targetName.trim();
              if (!name) return;
              const rec = await api.listFiles({ search: name.replace(/\.(md|txt)$/i, '') });
              const found = (rec.items || []).find(
                (f) =>
                  f.type === 'file' &&
                  (f.name.toLowerCase() === targetName.toLowerCase() ||
                    f.name.replace(/\.(md|txt)$/i, '').toLowerCase() === targetName.toLowerCase())
              );
              if (found) {
                setPreviewItem(found);
              } else {
                const parent = activeView === 'files' ? currentFolderId : null;
                const fileName = targetName.endsWith('.md') ? targetName : `${targetName}.md`;
                const created = await api.createTextFile(fileName, parent, `# ${targetName}\n\n`);
                refreshAll();
                setPreviewItem(created.item);
                showToast(`Создана связанная заметка «${created.item.name}»`);
              }
            } catch (err) {
              showToast(`Не удалось открыть заметку: ${err.message}`, 'error');
            }
          }}
          onAskKiraPrompt={(prompt) => {
            setKiraInitialPrompt(prompt);
            setKiraOpen(true);
          }}
        />
      )}

      {/* Share Modal */}
      {shareItem && (
        <ShareModal
          item={shareItem}
          onClose={() => setShareItem(null)}
          onUpdated={(updated) => {
            setShareItem(updated);
            refreshAll();
          }}
        />
      )}

      {/* Move Modal */}
      {moveItemIds && (
        <MoveModal
          itemIds={moveItemIds}
          onClose={() => setMoveItemIds(null)}
          onConfirm={(targetParentId) => handleMove(moveItemIds, targetParentId)}
        />
      )}

      {/* Create Folder / Text Doc / Rename Modal */}
      {createModal && (
        <CreateModal
          mode={createModal.mode}
          initialValue={
            createModal.mode === 'rename'
              ? createModal.item?.name || ''
              : createModal.mode === 'folder'
              ? 'Новая папка'
              : 'Заметка.md'
          }
          onClose={() => setCreateModal(null)}
          onSubmit={async (name, content) => {
            const parent = activeView === 'files' ? currentFolderId : null;
            if (createModal.mode === 'folder') {
              await api.createFolder(name, parent);
              showToast(`Папка «${name}» создана`);
            } else if (createModal.mode === 'doc') {
              const res = await api.createTextFile(name, parent, content);
              showToast(`Документ «${res.item.name}» создан`);
            } else if (createModal.mode === 'rename' && createModal.item) {
              await api.renameItem(createModal.item.id, name);
              showToast('Переименовано');
            }
            refreshAll();
          }}
        />
      )}

      {/* Info Drawer */}
      {infoItem && (
        <InfoDrawer
          item={infoItem}
          onClose={() => setInfoItem(null)}
          onShare={(it) => setShareItem(it)}
          onToggleStar={handleToggleStar}
          onDownload={(it) => handleDownloadItems([it])}
        />
      )}

      {/* Settings & Storage Analyzer Modal */}
      {settingsOpen && (
        <SettingsModal
          settings={settings}
          storage={storage}
          onClose={() => setSettingsOpen(false)}
          onSaved={(newSettings) => {
            setSettings(newSettings);
            document.title = `${newSettings.diskName} — Личное облачное хранилище`;
            fetchStorage();
          }}
          onOpenItem={(item) => setPreviewItem(item)}
          onDeleteItem={async (item) => {
            await handleTrash([item.id]);
            fetchStorage();
          }}
          onDataRestored={() => {
            refreshAll();
          }}
        />
      )}

      {/* Folder Colors & Tags Modal */}
      {tagsItem && (
        <TagsColorModal
          item={tagsItem}
          onClose={() => setTagsItem(null)}
          onSaved={() => {
            refreshAll();
            showToast('Метки сохранены');
          }}
        />
      )}

      {/* Kira AI Assistant Panel */}
      <KiraAssistant
        open={kiraOpen}
        onClose={() => setKiraOpen(false)}
        storage={storage}
        items={items}
        currentFolderId={activeView === 'files' ? currentFolderId : null}
        initialPrompt={kiraInitialPrompt}
        onClearInitialPrompt={() => setKiraInitialPrompt('')}
        onOpenItem={(item) => handleOpenItem(item)}
        onCreateNote={async (name, content) => {
          const parent = activeView === 'files' ? currentFolderId : null;
          const res = await api.createTextFile(name, parent, content);
          return res.item;
        }}
        onCreateFolder={async (name) => {
          const parent = activeView === 'files' ? currentFolderId : null;
          const res = await api.createFolder(name, parent);
          return res.item;
        }}
        onRefresh={refreshAll}
      />

      {/* Photo Editor Modal */}
      <PhotoEditorModal
        open={Boolean(photoEditTarget)}
        item={photoEditTarget?.item}
        imageUrl={photoEditTarget?.url}
        onClose={() => setPhotoEditTarget(null)}
        onSaveFile={async (file) => {
          const parent = activeView === 'files' ? currentFolderId : null;
          await api.uploadFileChunked(file, { parentId: parent });
          refreshAll();
          showToast(`Сохранено: ${file.name}`);
        }}
      />

      {/* Document Scanner Modal */}
      <DocScannerModal
        open={scannerOpen}
        onClose={() => setScannerOpen(false)}
        onSaveFile={async (file) => {
          const parent = activeView === 'files' ? currentFolderId : null;
          await api.uploadFileChunked(file, { parentId: parent });
          refreshAll();
          showToast(`Скан сохранён: ${file.name}`);
        }}
      />

      {/* Drawing / Sketch Modal */}
      <SketchModal
        open={sketchOpen}
        onClose={() => setSketchOpen(false)}
        onSaveFile={async (file) => {
          const parent = activeView === 'files' ? currentFolderId : null;
          await api.uploadFileChunked(file, { parentId: parent });
          refreshAll();
          showToast(`Набросок сохранён: ${file.name}`);
        }}
      />

      {/* Whisper Voice Recorder Modal */}
      <VoiceRecorderModal
        open={recorderOpen}
        onClose={() => setRecorderOpen(false)}
        onSaveAudioFile={async (file) => {
          const parent = activeView === 'files' ? currentFolderId : null;
          await api.uploadFileChunked(file, { parentId: parent });
          refreshAll();
          showToast(`Запись сохранена: ${file.name}`);
        }}
        onSaveTranscriptNote={async (name, content) => {
          const parent = activeView === 'files' ? currentFolderId : null;
          await api.createTextFile(name, parent, content);
          refreshAll();
          showToast(`Расшифровка сохранена: ${name}`);
        }}
        onSendToKira={(promptText) => {
          setKiraInitialPrompt(promptText);
          setKiraOpen(true);
        }}
      />

      {/* QR Quick Transfer Modal */}
      <QrModal
        open={Boolean(qrData)}
        initialText={qrData?.text || ''}
        title={qrData?.title || 'Быстрый QR-перенос'}
        onClose={() => setQrData(null)}
      />

      {/* Ctrl+K Command Palette */}
      <CommandPalette
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        allFiles={recentFilesCache.length ? recentFilesCache : items}
        onOpenFile={handleOpenItem}
        onSelectView={handleSelectView}
        onAskKira={(prompt) => { setKiraInitialPrompt(prompt); setKiraOpen(true); }}
        onLaunchTool={(tool) => {
          const actions = {
            recorder: () => setRecorderOpen(true),
            scanner: () => setScannerOpen(true),
            translator: () => setTranslatorOpen(true),
            converter: () => setConverterOpen(true),
            video: () => setVideoRecOpen(true),
            sketch: () => setSketchOpen(true),
            graph: () => setGraphOpen(true),
            qr: () => setQrData({ text: '', title: 'Быстрый QR-перенос' })
          };
          actions[tool]?.();
        }}
      />

      {duplicatesOpen && <DuplicateFinderModal onClose={() => setDuplicatesOpen(false)} onOpenItem={handleOpenItem} />}

      {/* Live Voice Translator Modal */}
      <VoiceTranslatorModal open={translatorOpen} onClose={() => setTranslatorOpen(false)} />

      {/* Local Image Converter + EXIF Strip + Multi-Photo PDF Builder */}
      <ConverterPdfModal
        open={converterOpen}
        onClose={() => setConverterOpen(false)}
        diskImages={(recentFilesCache.length ? recentFilesCache : items).filter((f) => f.category === 'image')}
        onSaveFile={async (file) => {
          const parent = activeView === 'files' ? currentFolderId : null;
          await api.uploadFileChunked(file, { parentId: parent });
          refreshAll();
          showToast(`Сохранено: ${file.name}`);
        }}
      />

      {/* Screen & Camera Video Note Recorder */}
      <VideoRecorderModal
        open={videoRecOpen}
        onClose={() => setVideoRecOpen(false)}
        onSaveFile={async (file) => {
          const parent = activeView === 'files' ? currentFolderId : null;
          await api.uploadFileChunked(file, { parentId: parent });
          refreshAll();
          showToast(`Видео сохранено: ${file.name}`);
        }}
      />

      {/* Interactive [[Wiki Links]] Knowledge Graph */}
      <KnowledgeGraphModal
        open={graphOpen}
        onClose={() => setGraphOpen(false)}
        onOpenItem={(item) => setPreviewItem(item)}
      />

      {/* Persistent Background Audio Player */}
      <AudioPlayerBar
        track={activeAudioTrack}
        playlist={audioPlaylist}
        onSelectTrack={(t) => setActiveAudioTrack(t)}
        onClose={() => setActiveAudioTrack(null)}
      />

      {/* Upload Progress Tray */}
      <UploadTray
        tasks={uploadTasks}
        onCancel={handleCancelUpload}
        onClearFinished={() => setUploadTasks([])}
      />

      {/* Toast Notification */}
      {toast && (
        <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-50 flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 text-xs font-semibold shadow-2xl">
          {toast.type === 'error' ? (
            <AlertCircle className="w-4 h-4 text-red-400 dark:text-red-600" />
          ) : (
            <CheckCircle2 className="w-4 h-4 text-yd-yellow dark:text-emerald-600" />
          )}
          <span>{toast.message}</span>
        </div>
      )}
    </div>
  );
}
