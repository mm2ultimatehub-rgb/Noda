import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AudioLines, Captions, Check, ChevronDown, ChevronLeft, Disc3, Heart, Home, Library,
  ListMusic, LoaderCircle, Music2, Pause, Pencil, Play, Plus, Save, Trash2,
  Repeat, Search, Shuffle, SkipBack, SkipForward, Sparkles, Volume2, VolumeX, X,
} from 'lucide-react';
import { formatDuration, formatSize, getTracks, removeTrack, saveTracks, updateTrack, type MusicTrack } from './lib/library';
import { findActiveLyric, parseLrc } from './lib/lyrics';
import { loadPlayerState, savePlayerState } from './lib/playerState';
import { getNextTrackId, type RepeatMode } from './lib/playback';

type Page = 'home' | 'discover' | 'library';

export default function App() {
  const [tracks, setTracks] = useState<MusicTrack[]>([]);
  const [page, setPage] = useState<Page>('home');
  const [query, setQuery] = useState('');
  const [savedPlayerState] = useState(loadPlayerState);
  const [currentId, setCurrentId] = useState<string | null>(savedPlayerState.currentTrackId);
  const [playing, setPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(savedPlayerState.currentTime);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(savedPlayerState.volume);
  const [muted, setMuted] = useState(savedPlayerState.muted);
  const [loading, setLoading] = useState(true);
  const [importing, setImporting] = useState(false);
  const [notice, setNotice] = useState('');
  const [queue, setQueue] = useState<string[]>(savedPlayerState.queueIds);
  const [queueOpen, setQueueOpen] = useState(false);
  const [shuffle, setShuffle] = useState(savedPlayerState.shuffle);
  const [repeatMode, setRepeatMode] = useState<RepeatMode>(savedPlayerState.repeatMode);
  const [sortMode, setSortMode] = useState<'newest' | 'oldest' | 'title' | 'artist'>('newest');
  const [lyricsOpen, setLyricsOpen] = useState(false);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const [editingTrackId, setEditingTrackId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState({ title: '', artist: '', album: '' });
  const audioRef = useRef<HTMLAudioElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const lyricsInputRef = useRef<HTMLInputElement>(null);
  const restoreTimeRef = useRef(savedPlayerState.currentTime);
  const lastSavedSecondRef = useRef(-1);
  const lyricsPanelRef = useRef<HTMLDivElement>(null);

  const currentTrack = tracks.find((track) => track.id === currentId) ?? null;
  const editingTrack = tracks.find((track) => track.id === editingTrackId) ?? null;
  const [sourceUrl, setSourceUrl] = useState('');
  const parsedLyrics = useMemo(() => currentTrack?.lyricsText ? parseLrc(currentTrack.lyricsText) : null, [currentTrack?.id, currentTrack?.lyricsText]);
  const activeLyricIndex = parsedLyrics && currentTrack ? findActiveLyric(parsedLyrics.lines, currentTime, currentTrack.lyricsOffsetMs ?? parsedLyrics.offsetMs) : -1;

  const refresh = useCallback(async () => {
    try {
      const loaded = await getTracks();
      setTracks(loaded);
      setCurrentId((id) => id && loaded.some((track) => track.id === id) ? id : null);
      setQueue((ids) => ids.filter((id) => loaded.some((track) => track.id === id)));
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'Kitaplık yüklenemedi.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void refresh(); }, [refresh]);
  useEffect(() => {
    if (!currentTrack) { setSourceUrl(''); return; }
    const url = URL.createObjectURL(currentTrack.audio);
    setSourceUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [currentTrack?.id, currentTrack?.audio]);
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.volume = muted ? 0 : volume;
  }, [muted, volume]);
  useEffect(() => {
    savePlayerState({ currentTrackId: currentId, queueIds: queue, volume, muted, currentTime, shuffle, repeatMode });
  }, [currentId, queue, volume, muted, shuffle, repeatMode]);
  useEffect(() => {
    if (!notice) return;
    const timeout = window.setTimeout(() => setNotice(''), 3400);
    return () => window.clearTimeout(timeout);
  }, [notice]);
  useEffect(() => {
    if (currentTrack && audioRef.current) {
      audioRef.current.load();
      if (playing) void audioRef.current.play().catch(() => setPlaying(false));
    }
  }, [currentId, sourceUrl]);
  useEffect(() => {
    const mediaSession = navigator.mediaSession;
    if (!mediaSession || !currentTrack || typeof MediaMetadata === 'undefined') return;
    mediaSession.metadata = new MediaMetadata({ title: currentTrack.title, artist: currentTrack.artist, album: currentTrack.album });
    const actions: Array<[MediaSessionAction, MediaSessionActionHandler]> = [
      ['play', () => { void audioRef.current?.play().catch(() => setNotice('Oynatma başlatılamadı.')); }],
      ['pause', () => audioRef.current?.pause()],
      ['previoustrack', () => stepTrack(-1)],
      ['nexttrack', () => stepTrack(1)],
      ['seekbackward', (details) => { if (audioRef.current) audioRef.current.currentTime = Math.max(0, audioRef.current.currentTime - (details.seekOffset ?? 10)); }],
      ['seekforward', (details) => { if (audioRef.current) audioRef.current.currentTime = Math.min(audioRef.current.duration || Infinity, audioRef.current.currentTime + (details.seekOffset ?? 10)); }],
    ];
    actions.forEach(([action, handler]) => { try { mediaSession.setActionHandler(action, handler); } catch { /* Unsupported action on this device. */ } });
    return () => actions.forEach(([action]) => { try { mediaSession.setActionHandler(action, null); } catch { /* Ignore unsupported actions. */ } });
  }, [currentTrack?.id, queue, tracks, shuffle, repeatMode]);
  useEffect(() => {
    if (activeLyricIndex < 0 || !lyricsOpen) return;
    const active = lyricsPanelRef.current?.querySelector('[data-active="true"]');
    active?.scrollIntoView({ block: 'center', behavior: 'smooth' });
  }, [activeLyricIndex, lyricsOpen]);

  const visibleTracks = useMemo(() => {
    const normalized = query.trim().toLocaleLowerCase('tr');
    const base = page === 'library' ? tracks : page === 'discover' ? tracks.filter((track) => track.favorite) : tracks;
    const filtered = normalized ? base.filter((track) => `${track.title} ${track.artist} ${track.album}`.toLocaleLowerCase('tr').includes(normalized)) : base;
    return [...filtered].sort((a, b) => {
      if (sortMode === 'oldest') return a.addedAt - b.addedAt;
      if (sortMode === 'title') return a.title.localeCompare(b.title, 'tr');
      if (sortMode === 'artist') return a.artist.localeCompare(b.artist, 'tr') || a.title.localeCompare(b.title, 'tr');
      return b.addedAt - a.addedAt;
    });
  }, [tracks, page, query, sortMode]);

  const playTrack = useCallback((id: string, list = tracks.map((track) => track.id)) => {
    setQueue(list);
    setCurrentId(id);
    setPlaying(true);
    setCurrentTime(0);
    restoreTimeRef.current = 0;
    lastSavedSecondRef.current = 0;
    savePlayerState({ currentTrackId: id, queueIds: list, volume, muted, currentTime: 0, shuffle, repeatMode });
  }, [tracks, volume, muted, shuffle, repeatMode]);

  const togglePlayback = () => {
    const audio = audioRef.current;
    if (!audio || !currentTrack) {
      if (tracks[0]) playTrack(tracks[0].id);
      else fileInputRef.current?.click();
      return;
    }
    if (audio.paused) void audio.play().then(() => setPlaying(true)).catch(() => setNotice('Bu dosya çalınamadı.'));
    else { audio.pause(); setPlaying(false); }
  };

  const stepTrack = (direction: -1 | 1, completed = false) => {
    const list = (queue.length ? queue : tracks.map((track) => track.id)).filter((id) => tracks.some((track) => track.id === id));
    const nextId = getNextTrackId(list, currentId, direction, { shuffle, repeatMode }, Math.random, completed);
    if (!nextId) { setPlaying(false); return; }
    if (nextId === currentId && completed && audioRef.current) {
      audioRef.current.currentTime = 0;
      void audioRef.current.play().catch(() => setPlaying(false));
      return;
    }
    playTrack(nextId, list);
  };

  const cycleRepeatMode = () => setRepeatMode((mode) => mode === 'off' ? 'all' : mode === 'all' ? 'one' : 'off');

  const importFiles = async (fileList: FileList | File[] | null) => {
    if (!fileList?.length) return;
    const files = Array.from(fileList).filter((file) => file.type.startsWith('audio/') || /\.(mp3|m4a|aac|wav|ogg|flac|opus)$/i.test(file.name));
    if (!files.length) { setNotice('Desteklenen ses dosyası bulunamadı.'); return; }
    setImporting(true);
    try {
      const added = await saveTracks(files);
      await refresh();
      setPage('library');
      setNotice(`${added.length} parça kitaplığa eklendi.`);
      if (!currentId && added[0]) setCurrentId(added[0].id);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'İçe aktarma başarısız.');
    } finally {
      setImporting(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const attachLyrics = async (file: File) => {
    if (!currentTrack) { setNotice('Önce söz bağlayacağın parçayı seç.'); return; }
    try {
      const text = await file.text();
      const parsed = parseLrc(text);
      if (!parsed.lines.length) { setNotice('Bu dosyada geçerli zamanlı LRC satırı bulunamadı.'); return; }
      const updated = { ...currentTrack, lyricsText: text, lyricsOffsetMs: parsed.offsetMs };
      await updateTrack(updated);
      setTracks((items) => items.map((item) => item.id === updated.id ? updated : item));
      setLyricsOpen(true);
      setNotice(`${parsed.lines.length} söz satırı parçaya bağlandı.`);
    } catch { setNotice('Söz dosyası okunamadı.'); }
    finally { if (lyricsInputRef.current) lyricsInputRef.current.value = ''; }
  };

  const adjustLyrics = async (delta: number) => {
    if (!currentTrack || !parsedLyrics) return;
    const baseOffset = currentTrack.lyricsOffsetMs ?? parsedLyrics.offsetMs;
    const updated = { ...currentTrack, lyricsOffsetMs: baseOffset + delta };
    setTracks((items) => items.map((item) => item.id === updated.id ? updated : item));
    try { await updateTrack(updated); } catch { setNotice('Söz zamanlaması kaydedilemedi.'); }
  };

  const toggleFavorite = async (track: MusicTrack) => {
    const updated = { ...track, favorite: !track.favorite };
    setTracks((items) => items.map((item) => item.id === track.id ? updated : item));
    try { await updateTrack(updated); } catch { setNotice('Favori kaydedilemedi.'); }
  };

  const deleteSong = async (track: MusicTrack) => {
    if (!window.confirm(`“${track.title}” kitaplıktan silinsin mi?`)) return;
    try {
      await removeTrack(track.id);
      setQueue((ids) => ids.filter((id) => id !== track.id));
      if (currentId === track.id) { audioRef.current?.pause(); setCurrentId(null); setPlaying(false); setCurrentTime(0); setDuration(0); }
      setTracks((items) => items.filter((item) => item.id !== track.id));
      setNotice('Parça kitaplıktan kaldırıldı.');
    } catch { setNotice('Parça silinemedi.'); }
  };

  const beginEdit = (track: MusicTrack) => {
    setEditDraft({ title: track.title, artist: track.artist, album: track.album });
    setEditingTrackId(track.id);
  };

  const saveTrackEdit = async () => {
    if (!editingTrack) return;
    const title = editDraft.title.trim();
    if (!title) { setNotice('Parça adı boş bırakılamaz.'); return; }
    const updated = { ...editingTrack, title, artist: editDraft.artist.trim() || 'Bilinmeyen sanatçı', album: editDraft.album.trim() || 'Tekli' };
    try {
      await updateTrack(updated);
      setTracks((items) => items.map((item) => item.id === updated.id ? updated : item));
      setEditingTrackId(null);
      setNotice('Parça bilgileri kaydedildi.');
    } catch { setNotice('Parça bilgileri kaydedilemedi.'); }
  };

  const navItems = [
    { id: 'home' as const, label: 'Ana ekran', icon: Home },
    { id: 'discover' as const, label: 'Favoriler', icon: Heart },
    { id: 'library' as const, label: 'Kitaplığım', icon: Library },
  ];

  return (
    <div className={`app-shell ${dragActive ? 'drag-active' : ''}`} onDragOver={(event) => { event.preventDefault(); setDragActive(true); }} onDragLeave={(event) => { if (event.currentTarget === event.target) setDragActive(false); }} onDrop={(event) => { event.preventDefault(); setDragActive(false); void importFiles(Array.from(event.dataTransfer.files)); }}>
      <aside className="sidebar">
        <a className="brand" href="#home" onClick={() => setPage('home')} aria-label="NODA ana ekran">
          <span className="brand-mark">N</span><span className="brand-name">NODA<span className="brand-dot">.</span></span>
        </a>
        <div className="sidebar-label">MENÜ</div>
        <nav className="side-nav">
          {navItems.map(({ id, label, icon: Icon }) => (
            <button key={id} className={`nav-link ${page === id ? 'active' : ''}`} onClick={() => setPage(id)}>
              <Icon size={18} strokeWidth={1.8} /><span>{label}</span>{id === 'library' && <span className="nav-count">{tracks.length}</span>}
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="storage-card">
            <div className="storage-icon"><Disc3 size={17} /></div>
            <div><strong>Senin alanın</strong><span>{tracks.length} parça · cihazında</span></div>
            <span className="storage-live" />
          </div>
          <div className="sidebar-note">Müziğin sende kalır.<br /><span>NODA · 0.3.0</span></div>
        </div>
      </aside>

      <main className="main-content">
        <header className="topbar">
          <div className="mobile-brand"><span className="brand-mark">N</span><span>NODA<span className="brand-dot">.</span></span></div>
          <div className="breadcrumbs"><span>Dinle</span><ChevronDown size={14} /><strong>{navItems.find((item) => item.id === page)?.label}</strong></div>
          <div className={`search-box ${mobileSearchOpen ? 'search-open' : ''}`}>
            <Search size={17} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Kitaplığında ara..." aria-label="Müzik ara" />
            {query && <button className="icon-button search-clear" onClick={() => setQuery('')} aria-label="Aramayı temizle"><X size={15} /></button>}
          </div>
          <button className="icon-button mobile-search-trigger" onClick={() => setMobileSearchOpen((open) => !open)} aria-label="Arama"><Search size={19} /></button>
          <button className="import-button" onClick={() => fileInputRef.current?.click()} disabled={importing}>
            {importing ? <LoaderCircle className="spin" size={17} /> : <Plus size={17} />}<span>Müzik ekle</span>
          </button>
          <input ref={fileInputRef} className="visually-hidden" type="file" accept="audio/*,.flac,.opus" multiple onChange={(event) => void importFiles(event.target.files)} />
        </header>

        <div className="page-scroll">
          {page === 'home' && <>
            <section className="welcome-row">
              <div><div className="eyebrow"><span className="eyebrow-line" /> KENDİ MÜZİK EVRENİN</div><h1>Sesin sana<br /><span>ait olduğu yer.</span></h1><p>NODA, müziğini tek bir sakin ve kişisel alanda toplar.</p></div>
              <div className="hero-orbit" aria-hidden="true"><div className="orbit-ring ring-one" /><div className="orbit-ring ring-two" /><div className="orbit-core"><AudioLines size={40} strokeWidth={1.3} /></div><span className="orbit-dot dot-one" /><span className="orbit-dot dot-two" /></div>
            </section>
            <section className="feature-strip">
              <div className="feature-icon"><Disc3 size={20} /></div><div className="feature-copy"><strong>Dinlemeye kendi koleksiyonundan başla</strong><span>Ses dosyaların cihazında saklanır; hesabına yüklenmez.</span></div>
              <button className="text-action" onClick={() => fileInputRef.current?.click()}>Dosya ekle <ChevronLeft className="chevron-right" size={16} /></button>
            </section>
            <section className="section-block">
              <div className="section-heading"><div><div className="eyebrow">KÜTÜPHANEN</div><h2>Son eklenenler</h2></div><button className="subtle-link" onClick={() => setPage('library')}>Tümünü gör <ChevronLeft className="chevron-right" size={15} /></button></div>
              <TrackList tracks={tracks.slice(0, 5)} currentId={currentId} playing={playing} onPlay={(id) => playTrack(id)} onFavorite={toggleFavorite} onEdit={beginEdit} onDelete={deleteSong} loading={loading} emptyAction={() => fileInputRef.current?.click()} />
            </section>
            <section className="lower-grid"><div className="mini-panel"><div className="mini-panel-icon"><Heart size={18} /></div><div><span>SEÇTİKLERİN</span><strong>{tracks.filter((track) => track.favorite).length} favori parça</strong><button onClick={() => setPage('discover')}>Favorilere git <ChevronLeft className="chevron-right" size={14} /></button></div></div><div className="mini-panel"><div className="mini-panel-icon"><Sparkles size={18} /></div><div><span>NODA NOTU</span><strong>Her şey kendi ritminde.</strong><small>Yeni özellikler adım adım burada.</small></div></div></section>
          </>}

          {page === 'discover' && <section className="library-page"><div className="eyebrow"><span className="eyebrow-line" /> SENİN SEÇİMLERİN</div><div className="section-heading page-heading"><div><h1>Favorilerin<span className="brand-dot">.</span></h1><p>Kalbine yakın parçalar, tek yerde.</p></div><div className="heading-count">{tracks.filter((track) => track.favorite).length} PARÇA</div></div><TrackList tracks={visibleTracks.filter((track) => track.favorite)} currentId={currentId} playing={playing} onPlay={(id) => playTrack(id, visibleTracks.map((track) => track.id))} onFavorite={toggleFavorite} onEdit={beginEdit} onDelete={deleteSong} loading={loading} emptyAction={() => setPage('library')} emptyLabel="Kitaplığı aç" /></section>}

          {page === 'library' && <section className="library-page"><div className="eyebrow"><span className="eyebrow-line" /> KOLEKSİYONUN</div><div className="section-heading page-heading"><div><h1>Kitaplığım<span className="brand-dot">.</span></h1><p>Eklediğin tüm sesler, çevrimdışı da elinin altında.</p></div><button className="import-button" onClick={() => fileInputRef.current?.click()}><Plus size={17} /><span>İçe aktar</span></button></div><div className="library-summary"><div><strong>{tracks.length.toString().padStart(2, '0')}</strong><span>TOPLAM PARÇA</span></div><div><strong>{tracks.filter((track) => track.favorite).length.toString().padStart(2, '0')}</strong><span>FAVORİ</span></div><div><strong>{formatSize(tracks.reduce((sum, track) => sum + track.size, 0))}</strong><span>SAKLANAN</span></div></div><div className="library-tools"><label>Şuna göre sırala<select value={sortMode} onChange={(event) => setSortMode(event.target.value as typeof sortMode)}><option value="newest">En yeni eklenen</option><option value="oldest">En eski eklenen</option><option value="title">Parça adı</option><option value="artist">Sanatçı</option></select></label><button className="subtle-link shuffle-library" onClick={() => { const ids = visibleTracks.map((track) => track.id); if (!ids.length) return; setShuffle(true); playTrack(ids[Math.floor(Math.random() * ids.length)], ids); }}> <Shuffle size={15} /> Karışık çal</button></div><TrackList tracks={visibleTracks} currentId={currentId} playing={playing} onPlay={(id) => playTrack(id, visibleTracks.map((track) => track.id))} onFavorite={toggleFavorite} onEdit={beginEdit} onDelete={deleteSong} loading={loading} emptyAction={() => fileInputRef.current?.click()} /></section>}
        </div>
      </main>

      <nav className="mobile-nav" aria-label="Ana gezinme">{navItems.map(({ id, label, icon: Icon }) => <button key={id} className={page === id ? 'active' : ''} onClick={() => setPage(id)}><Icon size={17} /><span>{label}</span></button>)}</nav>

      <footer className="player-bar">
        <div className="now-playing">
          <div className={`track-art ${playing ? 'art-playing' : ''}`}><AudioLines size={23} /></div>
          <div className="now-meta"><strong>{currentTrack?.title ?? 'Henüz bir parça seçilmedi'}</strong><span>{currentTrack?.artist ?? 'Müziğini içe aktar ve başla'}</span></div>
          {currentTrack && <button className={`icon-button favorite-player ${currentTrack.favorite ? 'is-favorite' : ''}`} onClick={() => void toggleFavorite(currentTrack)} aria-label="Favorilere ekle"><Heart size={17} fill={currentTrack.favorite ? 'currentColor' : 'none'} /></button>}
        </div>
        <div className="player-center">
          <div className="play-controls"><button className="control-button secondary" onClick={() => stepTrack(-1)} aria-label="Önceki parça"><SkipBack size={17} fill="currentColor" /></button><button className="play-main" onClick={togglePlayback} aria-label={playing ? 'Duraklat' : 'Oynat'}>{playing ? <Pause size={19} fill="currentColor" /> : <Play size={19} fill="currentColor" />}</button><button className="control-button secondary" onClick={() => stepTrack(1)} aria-label="Sonraki parça"><SkipForward size={17} fill="currentColor" /></button></div>
          <div className="timeline"><span>{formatDuration(currentTime)}</span><input type="range" min="0" max={duration || 1} step="0.1" value={Math.min(currentTime, duration || 0)} onChange={(event) => { if (audioRef.current) audioRef.current.currentTime = Number(event.target.value); }} aria-label="Parça konumu" /><span>{formatDuration(duration)}</span></div>
        </div>
        <div className="player-extra"><button className={`control-button ${shuffle ? 'selected' : ''}`} onClick={() => setShuffle((value) => !value)} aria-label="Karışık çalma" aria-pressed={shuffle} title={shuffle ? 'Karışık çalma açık' : 'Karışık çalma kapalı'}><Shuffle size={17} /></button><button className={`control-button ${repeatMode !== 'off' ? 'selected' : ''}`} onClick={cycleRepeatMode} aria-label={`Tekrar: ${repeatMode === 'off' ? 'kapalı' : repeatMode === 'all' ? 'tümü' : 'tek parça'}`} aria-pressed={repeatMode !== 'off'} title={`Tekrar: ${repeatMode === 'off' ? 'kapalı' : repeatMode === 'all' ? 'tümü' : 'tek parça'}`}><Repeat size={17} />{repeatMode === 'one' && <span className="repeat-one-badge">1</span>}</button><button className={`control-button ${lyricsOpen ? 'selected' : ''}`} onClick={() => setLyricsOpen((open) => !open)} aria-label="Şarkı sözleri"><Captions size={18} /></button><button className={`control-button ${queueOpen ? 'selected' : ''}`} onClick={() => setQueueOpen((open) => !open)} aria-label="Sıra"><ListMusic size={18} /></button><div className="volume-control"><button className="control-button" onClick={() => setMuted((value) => !value)} aria-label="Ses">{muted ? <VolumeX size={18} /> : <Volume2 size={18} />}</button><input type="range" min="0" max="1" step="0.01" value={muted ? 0 : volume} onChange={(event) => { setVolume(Number(event.target.value)); setMuted(false); }} aria-label="Ses seviyesi" /></div></div>
      </footer>

      {queueOpen && <aside className="queue-panel"><div className="queue-head"><div><span>ŞİMDİ SIRADA</span><strong>{queue.length} parça</strong></div><button className="icon-button" onClick={() => setQueueOpen(false)} aria-label="Kapat"><X size={18} /></button></div>{queue.map((id, index) => { const track = tracks.find((item) => item.id === id); return track ? <button className={`queue-item ${id === currentId ? 'active' : ''}`} key={`${id}-${index}`} onClick={() => playTrack(id, queue)}><span>{id === currentId && playing ? <AudioLines size={16} /> : (index + 1).toString().padStart(2, '0')}</span><div><strong>{track.title}</strong><small>{track.artist}</small></div><Play size={14} /></button> : null; })}{!queue.length && <p className="queue-empty">Bir parça çaldığında sıra burada görünür.</p>}</aside>}

      {dragActive && <div className="drop-overlay"><div><Plus size={25} /><strong>Müziklerini NODA'ya bırak</strong><span>Ses dosyaları kitaplığına eklenecek.</span></div></div>}
      {notice && <div className="toast"><Check size={16} />{notice}<button onClick={() => setNotice('')} aria-label="Bildirimi kapat"><X size={14} /></button></div>}
      {editingTrack && <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setEditingTrackId(null); }}><form className="edit-modal" onSubmit={(event) => { event.preventDefault(); void saveTrackEdit(); }}><header><div><span>PARÇA BİLGİLERİ</span><strong>Düzenle</strong></div><button className="icon-button" type="button" onClick={() => setEditingTrackId(null)} aria-label="Kapat"><X size={18} /></button></header><label>Parça adı<input autoFocus value={editDraft.title} onChange={(event) => setEditDraft((draft) => ({ ...draft, title: event.target.value }))} maxLength={120} /></label><label>Sanatçı<input value={editDraft.artist} onChange={(event) => setEditDraft((draft) => ({ ...draft, artist: event.target.value }))} maxLength={100} /></label><label>Albüm<input value={editDraft.album} onChange={(event) => setEditDraft((draft) => ({ ...draft, album: event.target.value }))} maxLength={100} /></label><div className="modal-actions"><button type="button" className="cancel-button" onClick={() => setEditingTrackId(null)}>Vazgeç</button><button type="submit" className="import-button"><Save size={16} /> Kaydet</button></div></form></div>}
      {lyricsOpen && <aside className="lyrics-panel"><div className="lyrics-head"><div><span>ŞARKI SÖZLERİ</span><strong>{currentTrack?.title ?? 'Parça seçilmedi'}</strong></div><div className="lyrics-head-actions"><button className="text-action" onClick={() => lyricsInputRef.current?.click()}><Plus size={15} /> LRC ekle</button><button className="icon-button" onClick={() => setLyricsOpen(false)} aria-label="Sözleri kapat"><X size={18} /></button></div></div><input ref={lyricsInputRef} className="visually-hidden" type="file" accept=".lrc,text/plain" onChange={(event) => { const file = event.target.files?.[0]; if (file) void attachLyrics(file); }} /><div className="lyrics-timing"><span>Zamanlama</span><button onClick={() => void adjustLyrics(-250)}>-0.25s</button><button onClick={() => void adjustLyrics(250)}>+0.25s</button></div><div className="lyrics-lines" ref={lyricsPanelRef}>{parsedLyrics?.lines.length ? parsedLyrics.lines.map((line, index) => <button key={`${line.time}-${index}`} className={`lyric-line ${index === activeLyricIndex ? 'active' : ''}`} data-active={index === activeLyricIndex} onClick={() => { if (audioRef.current) audioRef.current.currentTime = Math.max(0, line.time + (currentTrack?.lyricsOffsetMs ?? 0) / 1000); }}><span>{line.text}</span></button>) : <div className="lyrics-empty"><Captions size={30} /><strong>Bu parça için senkronize söz yok.</strong><span>.lrc dosyanı ekle; aktif satırlar müzikle birlikte vurgulansın.</span><button className="empty-action" onClick={() => lyricsInputRef.current?.click()}><Plus size={16} /> LRC dosyası seç</button></div>}</div></aside>}
      <audio ref={audioRef} src={sourceUrl || undefined} onTimeUpdate={(event) => { const time = event.currentTarget.currentTime; setCurrentTime(time); const second = Math.floor(time / 5); if (second !== lastSavedSecondRef.current) { lastSavedSecondRef.current = second; savePlayerState({ currentTrackId: currentId, queueIds: queue, volume, muted, currentTime: time, shuffle, repeatMode }); } }} onLoadedMetadata={(event) => { const audio = event.currentTarget; setDuration(Number.isFinite(audio.duration) ? audio.duration : 0); if (restoreTimeRef.current > 0) { audio.currentTime = Math.min(restoreTimeRef.current, Math.max(0, audio.duration - 0.25)); setCurrentTime(audio.currentTime); restoreTimeRef.current = 0; } }} onPlay={() => { setPlaying(true); if (navigator.mediaSession) navigator.mediaSession.playbackState = 'playing'; }} onPause={(event) => { setPlaying(false); if (navigator.mediaSession) navigator.mediaSession.playbackState = 'paused'; savePlayerState({ currentTrackId: currentId, queueIds: queue, volume, muted, currentTime: event.currentTarget.currentTime, shuffle, repeatMode }); }} onEnded={() => stepTrack(1, true)} preload="metadata" />
    </div>
  );
}

function TrackList({ tracks, currentId, playing, onPlay, onFavorite, onEdit, onDelete, loading, emptyAction, emptyLabel = 'Müzik ekle' }: {
  tracks: MusicTrack[]; currentId: string | null; playing: boolean; onPlay: (id: string) => void;
  onFavorite: (track: MusicTrack) => void; onEdit: (track: MusicTrack) => void; onDelete: (track: MusicTrack) => void; loading: boolean;
  emptyAction: () => void; emptyLabel?: string;
}) {
  if (loading) return <div className="empty-state"><LoaderCircle className="spin" size={23} /><span>Kitaplığın hazırlanıyor...</span></div>;
  if (!tracks.length) return <div className="empty-state"><div className="empty-icon"><Music2 size={25} /></div><strong>Burada henüz bir şey yok.</strong><span>Ses dosyalarını ekle; NODA kitaplığını senin için düzenlesin.</span><button className="empty-action" onClick={emptyAction}><Plus size={16} />{emptyLabel}</button></div>;
  return <div className="track-list">{tracks.map((track, index) => {
    const active = track.id === currentId;
    return <div className={`track-row ${active ? 'active' : ''}`} key={track.id}>
      <button className="track-index" onClick={() => onPlay(track.id)} aria-label={`${track.title} çal`}>{active && playing ? <AudioLines size={17} /> : <><span className="index-number">{(index + 1).toString().padStart(2, '0')}</span><Play className="index-play" size={15} fill="currentColor" /></>}</button>
      <button className="track-info" onClick={() => onPlay(track.id)}><span className="track-title">{track.title}</span><span className="track-artist">{track.artist}</span></button>
      <span className="track-album">{track.album}</span><span className="track-size">{formatSize(track.size)}</span>
      <div className="track-actions"><button className="icon-button edit-track" onClick={() => onEdit(track)} aria-label="Parça bilgilerini düzenle" title="Düzenle"><Pencil size={15} /></button><button className={`icon-button ${track.favorite ? 'is-favorite' : ''}`} onClick={() => void onFavorite(track)} aria-label="Favori" title="Favori"><Heart size={16} fill={track.favorite ? 'currentColor' : 'none'} /></button><button className="icon-button delete-track" onClick={() => void onDelete(track)} aria-label="Sil" title="Kitaplıktan sil"><Trash2 size={16} /></button></div>
    </div>;
  })}</div>;
}
