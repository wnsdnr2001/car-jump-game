// 차고: 지금 고른 맵의 발사대 앞. 빛나는 받침대 위에서 차가 천천히 돈다
import * as THREE from 'three';
import { HILL } from './world.js';
import { makeCar, tint } from './cars.js';

const Z = HILL.len + 120;
export function buildGarage(scene) {
  const room = new THREE.Group(); room.position.z = Z; scene.add(room);
  const add = (geo, mat, y, cast) => { const m = new THREE.Mesh(geo, mat); m.position.y = y; m.receiveShadow = true; m.castShadow = !!cast; room.add(m); return m; };
  add(new THREE.CylinderGeometry(3.15, 3.35, .34, 80), new THREE.MeshStandardMaterial({ color: 0x31363f, metalness: .75, roughness: .3 }), .17, true);
  add(new THREE.CylinderGeometry(2.98, 2.98, .02, 80), new THREE.MeshStandardMaterial({ color: 0x8d949e, metalness: .9, roughness: .22 }), .345);
  const ring = add(new THREE.TorusGeometry(3.08, .05, 10, 120).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 1.9, .35), fog: false }), .35);

  let car = null, want = '', hop = 0, angle = 2.5, look = [], t = 0;
  async function show(file, paint, rim) { // 가벼운 모델을 먼저, 자세한 모델이 오면 바꾼다
    want = file; look = [paint, rim]; let swapped = false, done = false;
    const put = c => { if (want !== file) return; if (car) room.remove(car.root); car = c; tint(c, ...look); room.add(car.root); if (!swapped) { hop = 1; swapped = true; } };
    const best = makeCar(file), quick = makeCar(file, { lo: true });
    quick.then(c => { if (!done) put(c); }).catch(() => {});
    const c = await best; done = true; put(c);
  }
  return {
    show, at: room.position, hop() { hop = 1; }, paint(p, r) { look = [p, r]; if (car) tint(car, p, r); }, visible(on) { room.visible = on; },
    update(dt, camera) {
      t += dt; angle += dt * .45; hop = Math.max(0, hop - dt * 2.4); ring.material.color.setRGB(3, 1.9, .35).multiplyScalar(.8 + Math.sin(t * 3) * .25);
      if (car) { car.root.rotation.y = angle; car.root.position.y = .36 + Math.abs(Math.sin(hop * Math.PI)) * .5; }
      const a = camera.aspect, d = Math.max(1, .56 / a), s = Math.sin(t * .18) * .5; // 세로 화면: 아래 단추들 위로 차와 발사대가 보이게
      camera.fov = a < .75 ? 48 : 38; camera.position.set(s * 2.6, 1.75 * d, Z + 11.4 * d); camera.lookAt(s * .3, a < .75 ? -.35 : .4, Z); camera.updateProjectionMatrix();
    },
  };
}
