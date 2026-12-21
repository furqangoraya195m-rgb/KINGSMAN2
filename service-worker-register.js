
if ('serviceWorker' in navigator) {
  window.addEventListener('load', async () => {
    try {
      const registration = await navigator.serviceWorker.register(
        './service-worker.js',
        {updateViaCache:'none'}
      );

      let refreshing = false;

      navigator.serviceWorker.addEventListener(
        'controllerchange',
        () => {
          if (!refreshing) {
            refreshing = true;
            window.location.reload();
          }
        }
      );

      function watchWorker(worker) {
        if (!worker) return;

        worker.addEventListener('statechange', () => {
          if (
            worker.state === 'installed' &&
            navigator.serviceWorker.controller
          ) {
            worker.postMessage({action:'SKIP_WAITING'});
          }
        });
      }

      registration.addEventListener('updatefound', () => {
        watchWorker(registration.installing);
      });

      // Check immediately whenever the app opens.
      if (registration.installing) {
        watchWorker(registration.installing);
      }

      await registration.update();

      // Check again when the app becomes visible.
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') {
          registration.update().catch(console.warn);
        }
      });

    } catch (error) {
      console.error('Service worker update failed:', error);
    }
  });
}
