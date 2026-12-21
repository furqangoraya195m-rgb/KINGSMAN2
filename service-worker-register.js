
if ('serviceWorker' in navigator) {
  window.addEventListener('load', async () => {
    try {
      const registration = await navigator.serviceWorker.register(
        './service-worker.js',
        { updateViaCache: 'none' }
      );

      await registration.update();

      registration.addEventListener('updatefound', () => {
        const worker = registration.installing;

        if (!worker) return;

        worker.addEventListener('statechange', () => {
          if (
            worker.state === 'installed' &&
            navigator.serviceWorker.controller
          ) {
            worker.postMessage({ action: 'SKIP_WAITING' });
          }
        });
      });

      let refreshing = false;

      navigator.serviceWorker.addEventListener('controllerchange', () => {
        if (!refreshing) {
          refreshing = true;
          window.location.reload();
        }
      });

      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') {
          registration.update();
        }
      });

    } catch (error) {
      console.error('Service worker update failed:', error);
    }
  });
}
