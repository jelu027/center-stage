// Boxes and flat surfaces with texture coordinates scaled to real-world metres.
import * as THREE from 'three';

// Box faces are +x, -x, +y, -y, +z, -z with 4 vertices each.
function scaleBoxUV(geo, w, h, d, tile) {
  const uv = geo.attributes.uv;
  const faces = [
    [d, h],
    [d, h],
    [w, d],
    [w, d],
    [w, h],
    [w, h],
  ];
  for (let f = 0; f < 6; f++) {
    for (let i = 0; i < 4; i++) {
      const k = f * 4 + i;
      uv.setXY(k, (uv.getX(k) * faces[f][0]) / tile, (uv.getY(k) * faces[f][1]) / tile);
    }
  }
}

// uvScale: metres per texture tile (0 = stretch the texture over each face)
export function box(
  parent,
  w,
  h,
  d,
  material,
  x,
  y,
  z,
  { cast = true, receive = true, ry = 0, uvScale = 0 } = {},
) {
  const geo = new THREE.BoxGeometry(w, h, d);
  if (uvScale) scaleBoxUV(geo, w, h, d, uvScale);
  const mesh = new THREE.Mesh(geo, material);
  mesh.position.set(x, y, z);
  mesh.rotation.y = ry;
  mesh.castShadow = cast;
  mesh.receiveShadow = receive;
  parent.add(mesh);
  return mesh;
}

// A flat w×h surface at `position`, turned by `[rx, ry]`, with texture tiles of `tile` metres.
export function surface(parent, w, h, material, position, [rx, ry], tile = 2) {
  const geo = new THREE.PlaneGeometry(w, h);
  const uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) * w) / tile, (uv.getY(i) * h) / tile);
  const mesh = new THREE.Mesh(geo, material);
  mesh.position.set(...position);
  mesh.rotation.set(rx, ry, 0);
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}
