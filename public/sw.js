const CACHE_NAME = 'too-pwa-v12';
const ICON_VER = '20261229';
const APP_SHELL = [
  '/',
  '/index.html',
  '/manifest.webmanifest',
  `/favicon.svg?v=${ICON_VER}`,
  `/icons/icon-192.png?v=${ICON_VER}`,
  `/icons/icon-512.png?v=${ICON_VER}`,
  `/icons/icon-maskable-192.png?v=${ICON_VER}`,
  `/icons/icon-maskable-512.png?v=${ICON_VER}`,
  `/icons/apple-touch-icon.png?v=${ICON_VER}`,
  `/icons/badge-monochrome-96.png?v=${ICON_VER}`,
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) =>
        Promise.allSettled(
          APP_SHELL.map((asset) =>
            fetch(asset, { cache: 'reload' })
              .then((res) => {
                if (res && res.ok) return cache.put(asset, res);
              })
              .catch(() => {})
          )
        )
      )
      .catch(() => {})
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

// Background VAPID Web Push listener (works when app/tab is closed or backgrounded)
self.addEventListener('push', (event) => {
  let data = {
    title: 'Turgut Özal Ortaokulu',
    body: 'Yeni bir okul bildiriminiz var.',
    url: '/',
    urgent: false,
    channelId: '',
  };
  try {
    if (event.data) {
      data = { ...data, ...event.data.json() };
    }
  } catch {
    if (event.data) data.body = event.data.text();
  }

  const isMessage = typeof data.url === 'string' && data.url.startsWith('/messages');
  const tag = data.urgent
    ? `too-urgent-${Date.now()}`
    : isMessage
    ? `too-msg-${data.channelId || data.url}`
    : `too-general-${Date.now()}`;

  event.waitUntil(
    self.clients
      .matchAll({ type: 'window', includeUncontrolled: true })
      .then((clients) => {
        // Suppress redundant OS push banner ONLY if user is actively looking at that exact chat channel
        if (isMessage && !data.urgent && data.channelId) {
          const viewingSameChannel = clients.some((c) => {
            if (c.visibilityState !== 'visible' || !c.focused) return false;
            try {
              const parsed = new URL(c.url);
              return (
                parsed.origin === self.location.origin &&
                parsed.pathname === '/messages' &&
                parsed.searchParams.get('channel') === data.channelId
              );
            } catch {
              return false;
            }
          });
          if (viewingSameChannel) return;
        }

        return self.registration.showNotification(data.title, {
          body: data.body,
          icon: `/icons/icon-192.png?v=${ICON_VER}`,
          badge: `/icons/badge-monochrome-96.png?v=${ICON_VER}`,
          tag,
          renotify: true,
          silent: false,
          requireInteraction: Boolean(data.urgent),
          vibrate: data.urgent
            ? [260, 100, 260, 100, 400]
            : isMessage
            ? [90, 50, 90]
            : [140, 70, 140],
          data: { url: data.url || '/' },
        });
      })
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const rawUrl = (event.notification.data && event.notification.data.url) || '/';
  const targetUrl =
    typeof rawUrl === 'string' && rawUrl.startsWith('/') ? rawUrl : '/';

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
      const appClient = clients.find((c) => {
        try {
          const parsed = new URL(c.url);
          return parsed.origin === self.location.origin && !parsed.pathname.startsWith('/p/');
        } catch {
          return false;
        }
      });

      if (appClient) {
        if ('navigate' in appClient) {
          return appClient
            .navigate(targetUrl)
            .then((navigated) => (navigated || appClient).focus())
            .catch(() => appClient.focus());
        }
        return appClient.focus();
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
    })
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (
    url.pathname.startsWith('/api/') ||
    url.pathname.startsWith('/src/') ||
    url.pathname.startsWith('/@') ||
    url.pathname.startsWith('/node_modules/')
  ) {
    return;
  }

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response && response.ok) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy)).catch(() => {});
          }
          return response;
        })
        .catch(async () => {
          const cached = (await caches.match(request)) || (await caches.match('/index.html'));
          return (
            cached ||
            new Response('Çevrimdışı — lütfen internet bağlantınızı kontrol edin.', {
              status: 503,
              headers: { 'Content-Type': 'text/plain; charset=utf-8' },
            })
          );
        })
    );
    return;
  }

  event.respondWith(
    caches.match(request).then((cached) => {
      const networkFetch = fetch(request)
        .then((response) => {
          if (response && response.status === 200) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy)).catch(() => {});
          }
          return response;
        })
        .catch(
          () =>
            cached ||
            new Response('', {
              status: 504,
              statusText: 'Offline',
            })
        );

      return cached || networkFetch;
    })
  );
});
