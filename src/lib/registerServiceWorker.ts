export function registerServiceWorker(): void {
  if (!('serviceWorker' in navigator) || import.meta.env.DEV) return;
  window.addEventListener('load', () => {
    const workerUrl = new URL(`${import.meta.env.BASE_URL}sw.js`, window.location.href);
    void navigator.serviceWorker.register(workerUrl, { scope: import.meta.env.BASE_URL }).catch((error: unknown) => {
      console.warn('NODA offline shell could not be registered.', error);
    });
  });
}
