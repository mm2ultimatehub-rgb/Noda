import React from 'react';

interface AppErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class AppErrorBoundary extends React.Component<
  { children: React.ReactNode },
  AppErrorBoundaryState
> {
  state: AppErrorBoundaryState = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): AppErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'Beklenmeyen bir uygulama hatası oluştu.',
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('NODA render error:', error, info.componentStack);
  }

  private repairOfflineShell = async (): Promise<void> => {
    try {
      const appScope = new URL(import.meta.env.BASE_URL, window.location.href).pathname;

      if ('serviceWorker' in navigator) {
        const registrations = await navigator.serviceWorker.getRegistrations();
        await Promise.all(
          registrations
            .filter((registration) => new URL(registration.scope).pathname === appScope)
            .map((registration) => registration.unregister()),
        );
      }

      if ('caches' in window) {
        const cacheKeys = await caches.keys();
        await Promise.all(
          cacheKeys
            .filter((key) => key.startsWith('noda-'))
            .map((key) => caches.delete(key)),
        );
      }
    } catch (error) {
      console.warn('NODA offline cache repair could not finish:', error);
    }

    // Keep IndexedDB and localStorage intact: imported music and preferences are not deleted.
    window.location.reload();
  };

  render(): React.ReactNode {
    if (!this.state.hasError) return this.props.children;

    return (
      <main
        role="alert"
        style={{
          minHeight: '100dvh',
          display: 'grid',
          placeItems: 'center',
          padding: 24,
          background: '#091315',
          color: '#e8f3f1',
          fontFamily: "'DM Sans', system-ui, sans-serif",
        }}
      >
        <section
          style={{
            width: 'min(100%, 460px)',
            padding: 28,
            border: '1px solid #294344',
            borderRadius: 18,
            background: '#102022',
          }}
        >
          <div
            aria-hidden="true"
            style={{
              width: 42,
              height: 42,
              display: 'grid',
              placeItems: 'center',
              marginBottom: 20,
              borderRadius: 12,
              background: '#a3f0e5',
              color: '#09201f',
              fontSize: 21,
              fontWeight: 900,
            }}
          >
            N
          </div>
          <p style={{ margin: '0 0 8px', color: '#a3f0e5', fontSize: 11, fontWeight: 800, letterSpacing: '.18em' }}>
            NODA · AÇILIŞ HATASI
          </p>
          <h1 style={{ margin: '0 0 10px', fontSize: 23, lineHeight: 1.25 }}>
            Uygulama başlatılamadı
          </h1>
          <p style={{ margin: '0 0 18px', color: '#a9bfbb', fontSize: 13, lineHeight: 1.65 }}>
            NODA açılırken beklenmeyen bir hata oluştu. Önce sayfayı yenileyebilirsin.
            Sorun önbellekten kaynaklanıyorsa uygulama dosyalarını onarabilirsin.
          </p>
          <details style={{ marginBottom: 20, color: '#91a8a5', fontSize: 12 }}>
            <summary style={{ cursor: 'pointer', color: '#c5d8d4' }}>Hata ayrıntısı</summary>
            <code style={{ display: 'block', marginTop: 10, overflowWrap: 'anywhere', whiteSpace: 'pre-wrap' }}>
              {this.state.message || 'Hata ayrıntısı alınamadı.'}
            </code>
          </details>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
            <button
              type="button"
              onClick={() => window.location.reload()}
              style={{
                minHeight: 42,
                padding: '0 16px',
                border: 0,
                borderRadius: 9,
                background: '#a3f0e5',
                color: '#09201f',
                fontWeight: 800,
                cursor: 'pointer',
              }}
            >
              Sayfayı yenile
            </button>
            <button
              type="button"
              onClick={() => void this.repairOfflineShell()}
              style={{
                minHeight: 42,
                padding: '0 16px',
                border: '1px solid #315051',
                borderRadius: 9,
                background: 'transparent',
                color: '#e8f3f1',
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              Önbelleği onar
            </button>
          </div>
          <p style={{ margin: '18px 0 0', color: '#718a86', fontSize: 11, lineHeight: 1.6 }}>
            Önbellek onarımı indirilen müziklerini ve kitaplığını silmez.
          </p>
        </section>
      </main>
    );
  }
}
