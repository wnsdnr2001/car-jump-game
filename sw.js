// 인터넷이 되면 늘 서버에서 새 버전을 확인하고, 안 되면 저장해 둔 버전으로 연다.
// 깃허브는 파일을 10분 동안 브라우저에 저장하라고 보내므로(max-age=600), 그 저장본을 건너뛰고 서버에 확인한다.
// 저장소 이름은 다른 게임과 달라야 한다. 주소가 같아서 이름이 겹치면 서로 지운다.
const CACHE = 'car-jump-game';
// 처음에 받아 둘 것: 뼈대, 첫 차, 첫 맵. 다른 차·맵·목소리는 쓸 때 저장된다.
const FILES = ['./', 'index.html', 'main.js', 'rules.js', 'maps.js', 'world.js', 'city.js', 'base.js', 'post.js', 'garage.js', 'things.js', 'cars.js', 'fx.js', 'run.js', 'sound.js',
  'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'credits.html',
  'lib/three.module.js', 'lib/three.core.js', 'lib/rapier.mjs', 'lib/addons/loaders/GLTFLoader.js', 'lib/addons/utils/BufferGeometryUtils.js', 'lib/addons/utils/SkeletonUtils.js', 'lib/addons/libs/meshopt_decoder.module.js',
  'models/hyundai.glb', 'models/hyundai.lo.glb', 'voice/roll3.mp3', 'voice/roll2.mp3', 'voice/roll1.mp3', 'voice/car_hyundai.mp3', ...['fly', 'rocket', 'boing', 'crash', 'record', 'onecloud'].map(f => `voice/${f}.mp3`),
  ...['sky.webp', 'env.hdr', 'sky.json', 'ground.webp', 'mask.webp', 'height.bin', 'map.json', 'trees.bin', 'trees.json', 'trees.webp', 'clouds.webp', 'grass.webp'].map(f => 'assets/meadow/' + f),
  ...['detail', 'water', 'road_d', 'road_n', 'road_r', 'rock_d', 'rock_n', 'concrete_d', 'concrete_n', 'puff'].map(f => `assets/common/${f}.webp`), ...['crate', 'box', 'drum', 'tyre'].map(f => `assets/props/${f}.glb`)];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: f.startsWith('assets/') ? 'default' : 'reload' }))))); // 큰 그림은 방금 받은 것을 그대로 쓴다
  self.skipWaiting();
});
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(
    fetch(e.request, { cache: 'no-cache' })
      .then(r => { if (r.ok) { const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); } return r; })
      .catch(() => caches.open(CACHE).then(c => c.match(e.request, { ignoreSearch: true })))
  );
});
