import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AudioLines, Check, ChevronDown, ChevronLeft, Disc3, Heart, Home, Library,
  ListMusic, LoaderCircle, MoreHorizontal, Music2, Pause, Play, Plus,
  Search, SkipBack, SkipForward, Sparkles, Volume2, VolumeX, X,
} from 'lucide-react';
import { formatDuration, formatSize, getTracks, removeTrack, saveTracks, updateTrack, type MusicTrack } from './lib/library';

type Page = 'home' | 'discover' | 'library';

export default function App() {
  const [tracks, setTracks] = useState<MusicTrack[]>([]);
  const [page, setPage] = useState<Page>('home');
  const [query, setQuery] = useState('');
  const [currentId, setCurrentId] = useState<string | null>(null);
  const [playing, setPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(0.82);
  const [muted, setMuted] = useState(false);
  const [loading, setLoading] = useState(true);
  const [importing, setImporting] = useState(false);
  const [notice, setNotice] = useState('');
  const [queue, setQueue] = useState<string[]>([]);
  const [queueOpen, setQueueOpen] = useState(false);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const audioRef = useRef<HTMLAudioElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const currentTrack = tracks.find((track) => track.id === currentId) ?? null;
  const sourceUrl = useMemo(() => currentTrack ? URL.createObjectURL(currentTrack.audio) : '', [currentTrack?.id]);

  const refresh = useCallback(async () => {
    try {
      setTracks(await getTracks());
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'Kitaplık yüklenemedi.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void refresh(); }, [refresh]);
  useEffect(() => () => { if (sourceUrl) URL.revokeObjectURL(sourceUrl); }, [sourceUrl]);
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.volume = muted ? 0 : volume;
  }, [muted, volume]);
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
  }, [currentId]);

  const visibleTracks = useMemo(() => {
    const normalized = query.trim().toLocaleLowerCase('tr');
    const base = page === 'library' ? tracks : page === 'discover' ? tracks.filter((track) => track.favorite) : tracks;
    if (!normalized) return base;
    return base.filter((track) => `${track.title} ${track.artist} ${track.album}`.toLocaleLowerCase('tr').includes(normalized));
  }, [tracks, page, query]);

  const playTrack = useCallback((id: string, list = tracks.map((track) => track.id)) => {
    setQueue(list);
    setCurrentId(id);
    setPlaying(true);
    setCurrentTime(0);
  }, [tracks]);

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

  const stepTrack = (direction: -1 | 1) => {
    const list = queue.length ? queue : tracks.map((track) => track.id);
    if (!list.length) return;
    const index = Math.max(0, list.indexOf(currentId ?? ''));
    const next = (index + direction + list.length) % list.length;
    playTrack(list[next], list);
  };

  const importFiles = async (fileList: FileList | null) => {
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

  const toggleFavorite = async (track: MusicTrack) => {
    const updated = { ...track, favorite: !track.favorite };
    setTracks((items) => items.map((item) => item.id === track.id ? updated : item));
    try { await updateTrack(updated); } catch { setNotice('Favori kaydedilemedi.'); }
  };

  const deleteSong = async (track: MusicTrack) => {
    if (!window.confirm(`“${track.title}” kitaplıktan silinsin mi?`)) return;
    try {
      await removeTrack(track.id);
      if (currentId === track.id) { setCurrentId(null); setPlaying(false); }
      setTracks((items) => items.filter((item) => item.id !== track.id));
      setNotice('Parça kitaplıktan kaldırıldı.');
    } catch { setNotice('Parça silinemedi.'); }
  };

  const navItems = [
    { id: 'home' as const, label: 'Ana ekran', icon: Home },
    { id: 'discover' as const, label: 'Favoriler', icon: Heart },
    { id: 'library' as const, label: 'Kitaplığım', icon: Library },
  ];

  return (
    <div className="app-shell">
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
          <div className="sidebar-note">Müziğin sende kalır.<br /><span>NODA · 0.1.0</span></div>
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
              <TrackList tracks={tracks.slice(0, 5)} currentId={currentId} playing={playing} onPlay={(id) => playTrack(id)} onFavorite={toggleFavorite} onDelete={deleteSong} loading={loading} emptyAction={() => fileInputRef.current?.click()} />
            </section>
            <section className="lower-grid"><div className="mini-panel"><div className="mini-panel-icon"><Heart size={18} /></div><div><span>SEÇTİKLERİN</span><strong>{tracks.filter((track) => track.favorite).length} favori parça</strong><button onClick={() => setPage('discover')}>Favorilere git <ChevronLeft className="chevron-right" size={14} /></button></div></div><div className="mini-panel"><div className="mini-panel-icon"><Sparkles size={18} /></div><div><span>NODA NOTU</span><strong>Her şey kendi ritminde.</strong><small>Yeni özellikler adım adım burada.</small></div></div></section>
          </>}

          {page === 'discover' && <section className="library-page"><div className="eyebrow"><span className="eyebrow-line" /> SENİN SEÇİMLERİN</div><div className="section-heading page-heading"><div><h1>Favorilerin<span className="brand-dot">.</span></h1><p>Kalbine yakın parçalar, tek yerde.</p></div><div className="heading-count">{tracks.filter((track) => track.favorite).length} PARÇA</div></div><TrackList tracks={visibleTracks.filter((track) => track.favorite)} currentId={currentId} playing={playing} onPlay={(id) => playTrack(id, visibleTracks.map((track) => track.id))} onFavorite={toggleFavorite} onDelete={deleteSong} loading={loading} emptyAction={() => setPage('library')} emptyLabel="Kitaplığı aç" /></section>}

          {page === 'library' && <section className="library-page"><div className="eyebrow"><span className="eyebrow-line" /> KOLEKSİYONUN</div><div className="section-heading page-heading"><div><h1>Kitaplığım<span className="brand-dot">.</span></h1><p>Eklediğin tüm sesler, çevrimdışı da elinin altında.</p></div><button className="import-button" onClick={() => fileInputRef.current?.click()}><Plus size={17} /><span>İçe aktar</span></button></div><div className="library-summary"><div><strong>{tracks.length.toString().padStart(2, '0')}</strong><span>TOPLAM PARÇA</span></div><div><strong>{tracks.filter((track) => track.favorite).length.toString().padStart(2, '0')}</strong><span>FAVORİ</span></div><div><strong>{formatSize(tracks.reduce((sum, track) => sum + track.size, 0))}</strong><span>SAKLANAN</span></div></div><TrackList tracks={visibleTracks} currentId={currentId} playing={playing} onPlay={(id) => playTrack(id, visibleTracks.map((track) => track.id))} onFavorite={toggleFavorite} onDelete={deleteSong} loading={loading} emptyAction={() => fileInputRef.current?.click()} /></section>}
        </div>
      </main>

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
        <div className="player-extra"><button className={`control-button ${queueOpen ? 'selected' : ''}`} onClick={() => setQueueOpen((open) => !open)} aria-label="Sıra"><ListMusic size={18} /></button><div className="volume-control"><button className="control-button" onClick={() => setMuted((value) => !value)} aria-label="Ses">{muted ? <VolumeX size={18} /> : <Volume2 size={18} />}</button><input type="range" min="0" max="1" step="0.01" value={muted ? 0 : volume} onChange={(event) => { setVolume(Number(event.target.value)); setMuted(false); }} aria-label="Ses seviyesi" /></div></div>
      </footer>

      {queueOpen && <aside className="queue-panel"><div className="queue-head"><div><span>ŞİMDİ SIRADA</span><strong>{queue.length} parça</strong></div><button className="icon-button" onClick={() => setQueueOpen(false)} aria-label="Kapat"><X size={18} /></button></div>{queue.map((id, index) => { const track = tracks.find((item) => item.id === id); return track ? <button className={`queue-item ${id === currentId ? 'active' : ''}`} key={`${id}-${index}`} onClick={() => playTrack(id, queue)}><span>{id === currentId && playing ? <AudioLines size={16} /> : (index + 1).toString().padStart(2, '0')}</span><div><strong>{track.title}</strong><small>{track.artist}</small></div><Play size={14} /></button> : null; })}{!queue.length && <p className="queue-empty">Bir parça çaldığında sıra burada görünür.</p>}</aside>}

      {notice && <div className="toast"><Check size={16} />{notice}<button onClick={() => setNotice('')} aria-label="Bildirimi kapat"><X size={14} /></button></div>}
      <audio ref={audioRef} src={sourceUrl || undefined} onTimeUpdate={(event) => setCurrentTime(event.currentTarget.currentTime)} onLoadedMetadata={(event) => setDuration(Number.isFinite(event.currentTarget.duration) ? event.currentTarget.duration : 0)} onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} onEnded={() => stepTrack(1)} preload="metadata" />
    </div>
  );
}

function TrackList({ tracks, currentId, playing, onPlay, onFavorite, onDelete, loading, emptyAction, emptyLabel = 'Müzik ekle' }: {
  tracks: MusicTrack[]; currentId: string | null; playing: boolean; onPlay: (id: string) => void;
  onFavorite: (track: MusicTrack) => void; onDelete: (track: MusicTrack) => void; loading: boolean;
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
      <div className="track-actions"><button className={`icon-button ${track.favorite ? 'is-favorite' : ''}`} onClick={() => void onFavorite(track)} aria-label="Favori" title="Favori"><Heart size={16} fill={track.favorite ? 'currentColor' : 'none'} /></button><button className="icon-button delete-track" onClick={() => void onDelete(track)} aria-label="Sil" title="Kitaplıktan sil"><MoreHorizontal size={18} /></button></div>
    </div>;
  })}</div>;
}
