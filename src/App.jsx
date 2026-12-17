import React, { useState, useEffect } from 'react';
import Navbar from './components/Navbar';
import PlaylistCard from './components/PlaylistCard';
import PlaylistDetailView from './components/PlaylistDetailView';
import AddPlaylistModal from './components/AddPlaylistModal';
import DailyTrackerModal from './components/DailyTrackerModal';
import SettingsModal from './components/SettingsModal';
import EditTargetModal from './components/EditTargetModal';
import InstallModal from './components/InstallModal';
import { usePwaInstall } from './hooks/usePwaInstall';

import { 
  getSavedPlaylists, 
  savePlaylists, 
  getActivePlaylistId, 
  setActivePlaylistId, 
  getApiKey, 
  saveApiKey, 
  getStudyLogs, 
  recordStudyActivity,
  getSavedCategories,
  saveCategories
} from './utils/storage';
import { calculateStreak } from './utils/calculator';
import { syncPlaylistWithYouTube } from './utils/youtubeApi';
import { Plus, Search, BookOpen } from 'lucide-react';

export default function App() {
  const [playlists, setPlaylists] = useState([]);
  const [activeId, setActiveId] = useState(null);
  const [apiKey, setApiKeyState] = useState('');
  const [studyLogs, setStudyLogs] = useState({});
  const [customCategories, setCustomCategories] = useState([]);
  const [view, setView] = useState('list'); // 'list' | 'detail'
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');

  // Modals state
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isSettingsModalOpen, setIsSettingsModalOpen] = useState(false);
  const [isAnalyticsModalOpen, setIsAnalyticsModalOpen] = useState(false);
  const [isInstallModalOpen, setIsInstallModalOpen] = useState(false);
  const [editingTargetPlaylist, setEditingTargetPlaylist] = useState(null);

  // PWA Install Hook
  const { isInstallable, isInstalled, isIOS, promptInstall } = usePwaInstall();

  const handleOpenInstall = async () => {
    if (isIOS) {
      setIsInstallModalOpen(true);
      return;
    }
    const res = await promptInstall();
    if (!res.handled) {
      setIsInstallModalOpen(true);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const ensureOldestFirst = (pl) => {
    if (!pl || !pl.videos || pl.videos.length < 2) return pl;
    const vFirst = pl.videos[0];
    const vLast = pl.videos[pl.videos.length - 1];
    if (vFirst.publishedAt && vLast.publishedAt) {
      const tFirst = new Date(vFirst.publishedAt).getTime();
      const tLast = new Date(vLast.publishedAt).getTime();
      if (!isNaN(tFirst) && !isNaN(tLast) && tFirst > tLast) {
        const sorted = [...pl.videos].sort((a, b) => {
          const tA = new Date(a.publishedAt).getTime();
          const tB = new Date(b.publishedAt).getTime();
          return tA - tB;
        });
        sorted.forEach((v, idx) => {
          v.position = idx + 1;
        });
        return { ...pl, videos: sorted };
      }
    }
    return pl;
  };

  const DEMO_IDS = new Set([
    'PLu0W_9lII9agq5TrH9XLIKQvv0iaF2X3w',
    'PLfqMhTWNBTe0b2nM6JHVCnFa64j46Uu03',
    'PL-osiE80TeTt2d9bfVy4422744PEFLgkZ',
  ]);
  const LEGACY_PRESET_CATEGORIES = new Set([
    'Web Development',
    'DSA & Coding',
    'Python & AI',
  ]);

  const loadData = () => {
    const rawPlaylists = getSavedPlaylists();
    const loadedCategories = getSavedCategories();

    let cleanedAny = false;
    const loadedPlaylists = rawPlaylists.map((rawPl) => {
      const pl = ensureOldestFirst(rawPl);
      if (
        DEMO_IDS.has(pl.id) &&
        LEGACY_PRESET_CATEGORIES.has(pl.category) &&
        !loadedCategories.includes(pl.category)
      ) {
        cleanedAny = true;
        return { ...pl, category: '' };
      }
      return pl;
    });

    if (cleanedAny) {
      savePlaylists(loadedPlaylists);
    }

    const loadedActiveId = getActivePlaylistId(loadedPlaylists);
    const loadedApiKey = getApiKey();
    const loadedLogs = getStudyLogs();

    setPlaylists(loadedPlaylists);
    setCustomCategories(loadedCategories);
    setActiveId(loadedActiveId);
    setApiKeyState(loadedApiKey);
    setStudyLogs(loadedLogs);
  };

  const updatePlaylists = (newPlaylists) => {
    setPlaylists(newPlaylists);
    savePlaylists(newPlaylists);
  };

  const handleAddPlaylist = (newPlaylist) => {
    const normalized = ensureOldestFirst(newPlaylist);
    const existsIndex = playlists.findIndex((p) => p.id === normalized.id);
    let updated;
    if (existsIndex >= 0) {
      updated = [...playlists];
      updated[existsIndex] = normalized;
    } else {
      updated = [normalized, ...playlists];
    }

    updatePlaylists(updated);
    setActiveId(normalized.id);
    setActivePlaylistId(normalized.id);
    setView('detail');
  };

  const handleDeletePlaylist = (id) => {
    if (window.confirm('Remove this playlist?')) {
      const remaining = playlists.filter((p) => p.id !== id);
      updatePlaylists(remaining);
      if (activeId === id) {
        const nextId = remaining[0]?.id || null;
        setActiveId(nextId);
        if (nextId) setActivePlaylistId(nextId);
        else setView('list');
      }
    }
  };

  const handleToggleVideo = (playlistId, videoId, durationSeconds, isWatched) => {
    const updated = playlists.map((pl) => {
      if (pl.id !== playlistId) return pl;

      const updatedVideos = pl.videos.map((vid) => {
        if (vid.id === videoId) {
          return {
            ...vid,
            watched: isWatched,
            watchedAt: isWatched ? new Date().toISOString() : null,
          };
        }
        return vid;
      });

      return {
        ...pl,
        videos: updatedVideos,
        updatedAt: new Date().toISOString(),
      };
    });

    updatePlaylists(updated);

    const newLogs = recordStudyActivity(durationSeconds, isWatched);
    setStudyLogs(newLogs);
  };

  const handleMarkAllWatched = (playlistId) => {
    const updated = playlists.map((pl) => {
      if (pl.id !== playlistId) return pl;
      return {
        ...pl,
        videos: pl.videos.map((v) => ({ ...v, watched: true, watchedAt: new Date().toISOString() })),
      };
    });
    updatePlaylists(updated);
  };

  const handleResetProgress = (playlistId) => {
    if (window.confirm('Reset progress for this playlist?')) {
      const updated = playlists.map((pl) => {
        if (pl.id !== playlistId) return pl;
        return {
          ...pl,
          videos: pl.videos.map((v) => ({ ...v, watched: false, watchedAt: null })),
        };
      });
      updatePlaylists(updated);
    }
  };

  const handleSaveNotes = (playlistId, videoId, notes) => {
    const updated = playlists.map((pl) => {
      if (pl.id !== playlistId) return pl;
      const updatedVideos = pl.videos.map((vid) => {
        if (vid.id === videoId) {
          return { ...vid, notes };
        }
        return vid;
      });
      return { ...pl, videos: updatedVideos };
    });
    updatePlaylists(updated);
  };

  const handleSaveTargetDays = (playlistId, newTargetDays, newCategory) => {
    const updated = playlists.map((pl) => {
      if (pl.id === playlistId) {
        return {
          ...pl,
          targetDays: newTargetDays,
          ...(newCategory !== undefined ? { category: newCategory } : {}),
        };
      }
      return pl;
    });
    updatePlaylists(updated);
  };

  const handleCreateCategory = (categoryName) => {
    const trimmed = categoryName.trim();
    if (!trimmed) return;
    if (customCategories.some((c) => c.toLowerCase() === trimmed.toLowerCase())) return;
    const updated = [...customCategories, trimmed];
    setCustomCategories(updated);
    saveCategories(updated);
  };

  const handleDeleteCategory = (categoryName) => {
    const updatedCategories = customCategories.filter((c) => c !== categoryName);
    setCustomCategories(updatedCategories);
    saveCategories(updatedCategories);

    const updatedPlaylists = playlists.map((pl) =>
      pl.category === categoryName ? { ...pl, category: '' } : pl
    );
    updatePlaylists(updatedPlaylists);

    if (selectedCategory === categoryName) {
      setSelectedCategory('All');
    }
  };

  const handleSaveApiKey = (newKey) => {
    saveApiKey(newKey);
    setApiKeyState(newKey);
  };

  const handleSyncPlaylist = async (playlistId) => {
    const pl = playlists.find((p) => p.id === playlistId);
    if (!pl) return { success: false, error: 'Playlist not found.' };

    try {
      const result = await syncPlaylistWithYouTube(pl, apiKey);
      const updated = playlists.map((p) => (p.id === playlistId ? result.updatedPlaylist : p));
      updatePlaylists(updated);
      return {
        success: true,
        newVideosAdded: result.newVideosAdded,
        diffCount: result.diffCount,
        totalVideos: result.totalVideos,
      };
    } catch (err) {
      console.error('Sync failed:', err);
      return {
        success: false,
        error: err.message || 'Could not sync with YouTube.',
      };
    }
  };

  const streakData = calculateStreak(studyLogs);
  const activePlaylist = playlists.find((p) => p.id === activeId) || playlists[0];
  const categories = [
    'All',
    ...new Set([...customCategories, ...playlists.map((p) => p.category).filter(Boolean)]),
  ];

  const filteredPlaylists = playlists.filter((pl) => {
    const matchCat = selectedCategory === 'All' || pl.category === selectedCategory;
    const matchSearch =
      searchQuery.trim() === '' ||
      pl.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      pl.channel.toLowerCase().includes(searchQuery.toLowerCase());
    return matchCat && matchSearch;
  });

  return (
    <div className="min-h-screen bg-[#101216] text-slate-100 flex flex-col font-sans selection:bg-blue-600 selection:text-white">
      
      {/* Navbar */}
      <Navbar
        streak={streakData.currentStreak}
        todayMinutes={streakData.todayMinutes}
        currentView={view}
        setCurrentView={setView}
        onOpenAddModal={() => setIsAddModalOpen(true)}
        onOpenSettings={() => setIsSettingsModalOpen(true)}
        onOpenAnalytics={() => setIsAnalyticsModalOpen(true)}
        onOpenInstall={handleOpenInstall}
        isInstalled={isInstalled}
      />

      {/* Main Container */}
      <main className="flex-1">
        {view === 'detail' && activePlaylist ? (
          <PlaylistDetailView
            playlist={activePlaylist}
            onBack={() => setView('list')}
            onToggleVideo={handleToggleVideo}
            onEditTarget={(pl) => setEditingTargetPlaylist(pl)}
            onMarkAllWatched={handleMarkAllWatched}
            onResetProgress={handleResetProgress}
            onSyncPlaylist={handleSyncPlaylist}
          />
        ) : (
          /* Multi-Playlist Dashboard */
          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 space-y-6 animate-fade-in">
            
            {/* Top Bar: Title & Search */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h1 className="text-xl font-bold text-white tracking-tight">Courses</h1>
                <p className="text-xs text-slate-400">
                  {playlists.length} {playlists.length === 1 ? 'course' : 'courses'} in library
                </p>
              </div>

              <div className="flex items-center space-x-2">
                <div className="relative w-full sm:w-64">
                  <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-2.5" />
                  <input
                    type="text"
                    placeholder="Search courses..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full pl-8 pr-3 py-1.5 bg-[#161821] border border-[#232733] rounded-lg text-xs text-white placeholder-slate-500 focus:outline-none focus:border-blue-500"
                  />
                </div>

                <button
                  onClick={() => setIsAddModalOpen(true)}
                  className="flex items-center space-x-1.5 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-medium text-xs transition shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Course</span>
                </button>
              </div>
            </div>

            {/* Category Filter Tabs */}
            {categories.length > 1 && (
              <div className="flex items-center space-x-1.5 overflow-x-auto pb-1 scrollbar-none">
                {categories.map((cat) => (
                  <button
                    key={cat}
                    onClick={() => setSelectedCategory(cat)}
                    className={`px-3 py-1 rounded-lg text-xs font-medium whitespace-nowrap transition ${
                      selectedCategory === cat
                        ? 'bg-blue-600/20 text-blue-400 border border-blue-500/30'
                        : 'bg-[#161821] border border-[#232733] text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            )}

            {/* Playlists Grid */}
            {filteredPlaylists.length === 0 ? (
              <div className="text-center py-12 bg-[#161821] border border-[#232733] rounded-xl p-6 space-y-3">
                <p className="text-xs text-slate-400">
                  {searchQuery ? 'No courses match your search.' : 'No courses added yet.'}
                </p>
                <button
                  onClick={() => setIsAddModalOpen(true)}
                  className="px-3 py-1.5 bg-blue-600 hover:bg-blue-500 text-white text-xs font-medium rounded-lg transition"
                >
                  Add Playlist
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {filteredPlaylists.map((pl) => (
                  <PlaylistCard
                    key={pl.id}
                    playlist={pl}
                    onSelect={(id) => {
                      setActiveId(id);
                      setActivePlaylistId(id);
                      setView('detail');
                    }}
                    onEditTarget={(playlistToEdit) => setEditingTargetPlaylist(playlistToEdit)}
                    onDelete={handleDeletePlaylist}
                    onSync={handleSyncPlaylist}
                  />
                ))}
              </div>
            )}

          </div>
        )}
      </main>

      {/* Clean Footer */}
      <footer className="border-t border-[#1c1f28] py-4 mt-8 text-center text-xs text-slate-500">
        StudyPlay • LocalStorage mode
      </footer>

      {/* Modals */}
      <AddPlaylistModal
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        onAddPlaylist={handleAddPlaylist}
        apiKey={apiKey}
        onOpenSettings={() => setIsSettingsModalOpen(true)}
        categories={customCategories}
        onCreateCategory={handleCreateCategory}
        onDeleteCategory={handleDeleteCategory}
      />

      <DailyTrackerModal
        isOpen={isAnalyticsModalOpen}
        onClose={() => setIsAnalyticsModalOpen(false)}
        studyLogs={studyLogs}
      />

      <SettingsModal
        isOpen={isSettingsModalOpen}
        onClose={() => setIsSettingsModalOpen(false)}
        apiKey={apiKey}
        onSaveApiKey={handleSaveApiKey}
        onDataReload={loadData}
      />

      <EditTargetModal
        isOpen={Boolean(editingTargetPlaylist)}
        onClose={() => setEditingTargetPlaylist(null)}
        playlist={editingTargetPlaylist}
        onSaveTarget={handleSaveTargetDays}
        categories={customCategories}
        onCreateCategory={handleCreateCategory}
        onDeleteCategory={handleDeleteCategory}
      />

      <InstallModal
        isOpen={isInstallModalOpen}
        onClose={() => setIsInstallModalOpen(false)}
        onInstall={handleOpenInstall}
        isIOS={isIOS}
      />

    </div>
  );
}
