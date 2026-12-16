// 달 기지: 둥근 집, 이어 주는 통로, 태양판, 접시 안테나, 세워 둔 로켓
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const rnd = (() => { let s = 7; return (a, b) => { s = (s * 16807) % 2147483647; return a + s / 2147483647 * (b - a); }; })(); // 늘 같은 자리
export function buildBase({ add, group, heightAt, canvasTex }) {
  const t = canvasTex(1024, 512, (x, w, h) => { // 집 겉면: 이어 붙인 흰 판과 불 켜진 창
    x.fillStyle = '#e4e7ea'; x.fillRect(0, 0, w, h); for (let j = 0; j < 8; j++) for (let i = 0; i < 24; i++) { x.fillStyle = `rgba(90,100,112,${rnd(0, .14)})`; x.fillRect(i * w / 24, j * 64, w / 24, 64); } x.strokeStyle = 'rgba(60,68,80,.55)'; x.lineWidth = 2; for (let i = 0; i <= 24; i++) { x.beginPath(); x.moveTo(i * w / 24, 0); x.lineTo(i * w / 24, h); x.stroke(); } for (let j = 0; j <= 8; j++) { x.beginPath(); x.moveTo(0, j * 64); x.lineTo(w, j * 64); x.stroke(); }
    x.fillStyle = '#d9541e'; x.fillRect(0, 300, w, 16); });
  const glow = canvasTex(1024, 512, (x, w, h) => { x.fillStyle = '#000'; x.fillRect(0, 0, w, h); for (let i = 0; i < 24; i++) if (i % 3) { x.fillStyle = i % 4 ? '#ffc46b' : '#8fd8ff'; x.beginPath(); x.roundRect(i * w / 24 + 8, 392, 27, 34, 8); x.fill(); } });
  const white = new THREE.MeshStandardMaterial({ map: t, emissiveMap: glow, emissive: 0xffffff, emissiveIntensity: 2.2, roughness: .55 }), plain = new THREE.MeshStandardMaterial({ color: 0xdfe3e7, roughness: .5 }), dark = new THREE.MeshStandardMaterial({ color: 0x3a414b, roughness: .5, metalness: .5 }), red = new THREE.MeshStandardMaterial({ color: 0xd8401c, roughness: .45 }), panel = new THREE.MeshStandardMaterial({ color: 0x12306e, roughness: .18, metalness: .6, side: THREE.DoubleSide }), lamp = new THREE.MeshBasicMaterial({ color: new THREE.Color(5, .7, .4) });
  const bag = new Map(), put = (mat, g) => { if (!bag.has(mat)) bag.set(mat, []); bag.get(mat).push(g.index ? g.toNonIndexed() : g); }, ground = (x, z) => heightAt(x, z) - .4;
  const dome = (x, z, r) => { const y = ground(x, z); put(white, new THREE.SphereGeometry(r, 40, 14, 0, 6.2832, 0, 1.5708).translate(x, y + r * .12, z)); put(dark, new THREE.CylinderGeometry(r * 1.04, r * 1.1, r * .3, 40).translate(x, y, z)); put(lamp, new THREE.SphereGeometry(.35, 10, 8).translate(x, y + r * 1.14, z)); };
  const tube = (x0, z0, x1, z1, r) => { const l = Math.hypot(x1 - x0, z1 - z0), y = Math.max(ground(x0, z0), ground(x1, z1)) + r * .8; put(plain, new THREE.CylinderGeometry(r, r, l, 14).rotateX(Math.PI / 2).rotateY(Math.atan2(x1 - x0, z1 - z0)).translate((x0 + x1) / 2, y, (z0 + z1) / 2)); };
  for (const [s, z0] of [[-1, 420], [1, 250], [1, -330], [-1, -640], [1, -1250], [-1, -1900], [1, -2500], [-1, -3150]]) {
    const r = rnd(13, 20), x = s * rnd(82, 104), q = rnd(7, 11), z1 = z0 + rnd(26, 38), x1 = x + s * rnd(4, 18); dome(x, z0, r); dome(x1, z1, q); tube(x, z0, x1, z1, 2.4); const x2 = x + s * rnd(30, 42), z2 = z0 - rnd(4, 22); dome(x2, z2, q * .9); tube(x, z0, x2, z2, 2.4);
    for (let i = 0; i < 4; i++) { const a = s * rnd(60, 68), z = z0 - 34 - i * 13, y = ground(a, z); put(dark, new THREE.CylinderGeometry(.18, .18, 4.4, 8).translate(a, y + 2, z)); put(panel, new THREE.BoxGeometry(7.6, .16, 5).rotateZ(.72).translate(a, y + 4.4, z)); put(plain, new THREE.BoxGeometry(7.8, .08, 5.2).rotateZ(.72).translate(a + .07, y + 4.3, z)); } // 해는 왼쪽에 있다
    const a = x - s * 4, z = z0 - r - 12, y = ground(a, z); put(dark, new THREE.CylinderGeometry(.5, .9, 8, 12).translate(a, y + 4, z)); const d = []; for (let i = 0; i <= 10; i++) d.push(new THREE.Vector2(i * .62, i * i * .052)); put(plain, new THREE.LatheGeometry(d, 30).rotateX(.8).translate(a, y + 8.4, z)); put(dark, new THREE.CylinderGeometry(.08, .08, 4.6, 6).translate(0, 2.3, 0).rotateX(.8).translate(a, y + 8.4, z));
  }
  for (const [x, z, k] of [[-74, 150, 1], [88, -900, 1.3], [-96, -1500, 1.15], [92, -3600, 1.3]]) { // 로켓
    const y = ground(x, z), body = [[0, 0], [2.6, 0], [3.4, 3], [3.7, 10], [3.6, 18], [3, 24], [2, 29], [.9, 32.4], [0, 33.6]], at = g => g.scale(k, k, k).translate(x, y + 6 * k, z); put(plain, at(new THREE.LatheGeometry(body.slice(0, 6).map(p => new THREE.Vector2(...p)), 36))); put(red, at(new THREE.LatheGeometry(body.slice(5).map(p => new THREE.Vector2(...p)), 36)));
    put(red, at(new THREE.CylinderGeometry(3.74, 3.74, 1.6, 36, 1, true).translate(0, 8, 0))); put(dark, at(new THREE.TorusGeometry(1.15, .24, 8, 26).translate(0, 18.5, 3.55))); put(lamp, at(new THREE.SphereGeometry(.34, 10, 8).translate(0, 33.8, 0))); put(dark, at(new THREE.CylinderGeometry(1.2, 2.2, 2.4, 22, 1, true).translate(0, -1.2, 0)));
    for (let i = 0; i < 4; i++) { const f = new THREE.Shape([[0, 9], [0, 1], [4.6, -6], [5.2, -6], [4.4, 2]].map(p => new THREE.Vector2(...p))); put(red, at(new THREE.ExtrudeGeometry(f, { depth: .5, bevelEnabled: false }).translate(3, 0, -.25).rotateY(i * Math.PI / 2 + .785))); }
    put(dark, new THREE.CylinderGeometry(9 * k, 10 * k, 1, 40).translate(x, y + .5, z));
  }
  for (const [mat, list] of bag) { const m = add(mergeGeometries(list), mat); m.castShadow = false; }
  return { t };
}
