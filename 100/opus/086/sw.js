// "У Лёши" на экране телефона: страница живёт в кэше, поэтому открывается в метро, в подвале, в лифте.
// Заказ уходит обычным SMS, мобильного интернета для него не нужно.
var C = 'u-leshi-v1', CORE = ['./', './index.html', './manifest.webmanifest', './icon.svg'];

self.addEventListener('install', function(e){
  e.waitUntil(caches.open(C).then(function(c){
    return Promise.all(CORE.map(function(u){ return c.add(u).catch(function(){}); }));
  }).then(function(){ return self.skipWaiting(); }));
});

self.addEventListener('activate', function(e){
  e.waitUntil(caches.keys().then(function(ks){
    return Promise.all(ks.filter(function(k){ return k !== C; }).map(function(k){ return caches.delete(k); }));
  }).then(function(){ return self.clients.claim(); }));
});

// «Пора выходить»: тап по уведомлению возвращает на вкладку с талоном (или открывает её заново)
self.addEventListener('notificationclick', function(e){
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function(list){
    for (var i = 0; i < list.length; i++) if ('focus' in list[i]) return list[i].focus();
    if (self.clients.openWindow) return self.clients.openWindow('./#order');
  }));
});

function cachedPage(){
  return caches.match('./index.html').then(function(m){ return m || caches.match('./'); });
}

self.addEventListener('fetch', function(e){
  var r = e.request;
  if (r.method !== 'GET' || new URL(r.url).origin !== self.location.origin) return;

  if (r.mode === 'navigate') {
    // свежая версия, если сеть отвечает быстро; иначе через 2,5 с отдаём сохранённую
    e.respondWith(new Promise(function(resolve){
      var done = false;
      function give(res){ if (!done && res) { done = true; resolve(res); } }
      var t = setTimeout(function(){ cachedPage().then(give); }, 2500);
      fetch(r).then(function(n){
        clearTimeout(t);
        if (n.ok) { var copy = n.clone(); caches.open(C).then(function(c){ c.put('./index.html', copy); }); }
        give(n);
      }).catch(function(){
        clearTimeout(t);
        cachedPage().then(function(m){ give(m || Response.error()); });
      });
    }));
    return;
  }

  // иконка и манифест: из кэша сразу, в фоне обновляем
  e.respondWith(caches.match(r).then(function(m){
    var net = fetch(r).then(function(n){
      if (n.ok) { var copy = n.clone(); caches.open(C).then(function(c){ c.put(r, copy); }); }
      return n;
    });
    if (m) { net.catch(function(){}); return m; }
    return net;
  }));
});
