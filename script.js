const scene = new THREE.Scene();
scene.background = new THREE.Color(0x5c5872);
scene.fog = new THREE.Fog(0x7a6074, 60, 170);
const camera = new THREE.PerspectiveCamera(60, 1, 0.1, 900);
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
document.body.appendChild(renderer.domElement);

scene.add(new THREE.HemisphereLight(0xaaa6cc, 0x4a3a2c, 0.85));
const sun = new THREE.DirectionalLight(0xffb985, 0.55);
sun.position.set(-40, 30, 20);
scene.add(sun);

// ---------- painted textures ----------
function texture(base, draw, rx = 1, ry = 1) {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = base;
  g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2500; i++) {
    g.fillStyle = Math.random() < 0.5 ? '#00000018' : '#ffffff12';
    g.fillRect(Math.random() * 256, Math.random() * 256, 3, 3);
  }
  if (draw) draw(g);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(rx, ry);
  return t;
}
const mat = (o) => new THREE.MeshLambertMaterial(o);

const walls = ['#b5a084', '#a99478', '#c0ab8c', '#948773'].map(c => mat({ map: texture(c) }));
const roof = mat({ map: texture('#8c4534', g => {
  for (let x = 0; x < 256; x += 20) { g.fillStyle = '#00000045'; g.fillRect(x, 0, 5, 256); }
  for (let y = 0; y < 256; y += 28) { g.fillStyle = '#00000035'; g.fillRect(0, y, 256, 4); }
}, 4, 2) });
const stone = mat({ map: texture('#716b62', g => {
  g.strokeStyle = '#3d3933';
  for (let y = 0; y < 256; y += 64)
    for (let x = -64; x < 256; x += 85) g.strokeRect(x + (y % 128) / 2, y, 85, 64);
}, 3, 1) });
const wood = mat({ color: 0x4a3224 });
const darkGlass = mat({ color: 0x25232b });
const litGlass = new THREE.MeshBasicMaterial({ color: 0xffc46b });

function box(w, h, d, m, x, y, z, parent = scene) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
}

// ---------- ground and town ----------
const flat = (w, d, m, x, y, z) => {
  const p = new THREE.Mesh(new THREE.PlaneGeometry(w, d), m);
  p.rotation.x = -Math.PI / 2;
  p.position.set(x, y, z);
  scene.add(p);
};
flat(1200, 1200, mat({ map: texture('#48444a', null, 190, 190) }), 0, 0, 0);

const solids = [];
const pavement = mat({ map: texture('#8a7f70', null, 5, 5) });
const roofGeo = new THREE.ConeGeometry(Math.SQRT1_2, 1, 4);
roofGeo.rotateY(Math.PI / 4);
const unit = new THREE.BoxGeometry(1, 1, 1);
const tankGeo = new THREE.CylinderGeometry(0.5, 0.5, 1, 10);

// repeated pieces are batched so the big map stays fast on phones
const batches = new Map(), chunks = new Map(), dummy = new THREE.Object3D();
function part(geo, m, w, h, d, x, y, z) {
  const cx = Math.floor((x + 180) / 60), cz = Math.floor((z + 180) / 60);
  const key = geo.uuid + m.uuid + ':' + cx + ':' + cz;
  if (!batches.has(key)) batches.set(key, { geo, m, list: [], cx, cz });
  dummy.position.set(x, y, z);
  dummy.scale.set(w, h, d);
  dummy.updateMatrix();
  batches.get(key).list.push(dummy.matrix.clone());
}
const block = (w, h, d, m, x, y, z) => part(unit, m, w, h, d, x, y, z);
const shutters = [0x4f6b66, 0x6e4030, 0x55607a].map(c => mat({ color: c }));
const cloth = [0xa3483e, 0xd8c8a8, 0x4d7068].map(c => mat({ color: c }));
const pick = a => a[Math.random() * a.length | 0];

// a window on one face; ax = true for the side walls
function pane(x, y, z, ax, side, shut) {
  const b = (w, h, d, m, along, up, out) =>
    block(ax ? d : w, h, ax ? w : d, m, x + (ax ? side * out : along), y + up, z + (ax ? along : side * out));
  b(1.15, 1.4, 0.1, wood, 0, 0, 0);
  b(0.9, 1.15, 0.14, Math.random() < 0.22 ? litGlass : darkGlass, 0, 0, 0);
  b(0.07, 1.15, 0.18, wood, 0, 0, 0);
  b(1.4, 0.13, 0.3, stone, 0, -0.77, 0.08);
  for (const s of [-1, 1]) b(0.35, 1.35, 0.12, shut, s * 0.77, 0, 0.03);
}

function roofTop(x, y, z, w, d) {
  if (Math.random() < 0.7) {
    part(roofGeo, roof, w + 0.9, 1.7, d + 0.9, x, y + 0.85, z);
    block(0.5, 1.4, 0.5, stone, x + w / 4, y + 1.1, z + d / 5);
  } else {
    block(w + 0.3, 0.2, d + 0.3, stone, x, y + 0.1, z);
    for (const s of [-1, 1]) {
      block(w, 0.6, 0.25, stone, x, y + 0.5, z + s * d / 2);
      block(0.25, 0.6, d, stone, x + s * w / 2, y + 0.5, z);
    }
    part(tankGeo, pick(cloth), 1.3, 1.4, 1.3, x + 1, y + 0.9, z - 0.8);
  }
}

const leaf = mat({ color: 0x3f5a34 });
const leafGeo = new THREE.IcosahedronGeometry(1, 0);
function house(x, z) {
  const w = 6 + Math.random(), d = 6 + Math.random();
  const h = 3.8 + Math.random() * 1.2;
  const wall = pick(walls), shut = pick(shutters), awn = pick(cloth);
  block(w, h, d, wall, x, h / 2, z);
  block(w + 0.15, 1, d + 0.15, stone, x, 0.5, z);
  block(w + 0.3, 0.22, d + 0.3, stone, x, h, z);
  for (const side of [-1, 1]) {
    for (const off of [-2, 2]) {
      pane(x + off, 2.5, z + side * d / 2, false, side, shut);
      pane(x + side * w / 2, 2.5, z + off, true, side, shut);
    }
    block(1.3, 2.2, 0.16, wood, x, 1.1, z + side * d / 2);
    block(2.2, 0.12, 0.9, awn, x, 2.55, z + side * (d / 2 + 0.4));
  }
  for (const a of [-1, 1]) {
    for (const b of [-1, 1]) for (let y = 1.2; y < h - 0.2; y += 0.5)
      block(y % 1 > 0.5 ? 0.5 : 0.35, 0.3, 0.3, stone, x + a * (w / 2 - 0.12), y, z + b * (d / 2 - 0.05));
    for (let k = -w / 2 + 0.3; k < w / 2; k += 0.6) block(0.18, 0.18, 0.2, stone, x + k, h - 0.2, z + a * (d / 2 + 0.08));
    const f = z + a * (d / 2 + 0.1);
    for (const e of [-0.75, 0.75]) block(0.16, 2.35, 0.14, stone, x + e, 1.17, f);
    block(1.7, 0.18, 0.18, stone, x, 2.35, f);
    block(1.8, 0.2, 0.6, stone, x, 0.1, z + a * (d / 2 + 0.3));
    block(0.1, 0.1, 0.1, litGlass, x + 0.4, 1.15, f + a * 0.05);
    for (const off of [-2, 2]) {
      block(1.45, 0.16, 0.24, stone, x + off, 3.3, z + a * (d / 2 + 0.04));
      block(1.1, 0.22, 0.3, shutters[1], x + off, 1.65, z + a * (d / 2 + 0.2));
      for (const q of [-0.35, 0, 0.35]) part(leafGeo, leaf, 0.2, 0.2, 0.2, x + off + q, 1.85, z + a * (d / 2 + 0.2));
    }
    block(0.14, h, 0.14, wood, x + a * (w / 2 + 0.1), h / 2, z + a * (d / 2 - 0.6));
  }
  block(0.5, 0.55, 0.9, cloth[1], x + w / 2 + 0.25, 1.5, z);
  part(tankGeo, wood, 0.8, 1.1, 0.8, x - w / 2 - 0.45, 0.55, z + d / 2 - 0.6);
  block(0.8, 0.7, 0.8, shutters[1], x + w / 2 + 0.4, 0.35, z - d / 2 + 0.7);
  if (Math.random() < 0.65) {
    const uw = w * 0.78, ud = d * 0.78, uh = 2.8;
    block(uw, uh, ud, pick(walls), x, h + uh / 2, z);
    for (const side of [-1, 1]) {
      pane(x, h + 1.5, z + side * ud / 2, false, side, shut);
      pane(x + side * uw / 2, h + 1.5, z, true, side, shut);
      // balcony with railing
      const bz = z + side * (ud / 2 + 0.5);
      block(2.6, 0.15, 1, stone, x, h + 0.2, bz);
      block(2.6, 0.08, 0.08, wood, x, h + 1.1, bz + side * 0.45);
      for (let i = -1.25; i <= 1.3; i += 0.5) block(0.07, 0.9, 0.07, wood, x + i, h + 0.65, bz + side * 0.45);
    }
    roofTop(x, h + uh, z, uw, ud);
  } else {
    roofTop(x, h, z, w, d);
  }
}

for (let bx = -165; bx <= 165; bx += 30) {
  for (let bz = -165; bz <= 165; bz += 30) {
    block(20, 0.16, 20, pavement, bx, 0.08, bz);
    if (bx === 15 && bz === 45) continue;
    for (const dx of [-4.6, 4.6])
      for (const dz of [-4.6, 4.6]) house(bx + dx, bz + dz);
    block(0.35, 2.4, 0.35, wood, bx, 1.2, bz + 9);
    part(leafGeo, leaf, 1.4, 1.7, 1.4, bx, 3.2, bz + 9);
    solids.push({ x: bx, z: bz, hx: 8.6, hz: 8.6 });
  }
}
// mosque and minaret
const cyl = (rt, rb, h, m, x, y, z) => {
  const c = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, 12), m);
  c.position.set(x, y, z);
  scene.add(c);
  return c;
};
box(9, 5, 9, walls[2], 13, 2.5, 45);
const dome = new THREE.Mesh(new THREE.SphereGeometry(3.6, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), mat({ color: 0x66737a }));
dome.position.set(13, 5, 45);
scene.add(dome);
cyl(0.8, 1, 18, walls[2], 21, 9, 45);
cyl(1.4, 1.1, 0.8, stone, 21, 14, 45);
cyl(0, 1, 4, darkGlass, 21, 20, 45);
solids.push({ x: 15, z: 45, hx: 8, hz: 5 });

// water tower
for (const dx of [-2, 2]) for (const dz of [-2, 2]) box(0.3, 12, 0.3, wood, -195 + dx, 6, 30 + dz);
cyl(3, 3, 5, mat({ color: 0x6b5445 }), -195, 14.5, 30);
cyl(0, 3.2, 1.5, darkGlass, -195, 17.7, 30);


// 3D mountain range around the town
const ring = new THREE.RingGeometry(270, 520, 140, 12);
ring.rotateX(-Math.PI / 2);
const pos = ring.attributes.position, colors = [], col = new THREE.Color();
for (let i = 0; i < pos.count; i++) {
  const x = pos.getX(i), z = pos.getZ(i);
  const a = Math.atan2(z, x), t = (Math.hypot(x, z) - 270) / 250;
  const n = 0.6 + 0.22 * Math.sin(a * 7 + t * 3) + 0.14 * Math.sin(a * 17 - t * 9) + 0.08 * Math.sin(a * 41 + t * 23);
  const y = Math.sin(Math.PI * t) * n * 70;
  pos.setY(i, y - 0.2);
  col.set(y > 45 ? 0xc9c3d6 : y > 22 ? 0x615a70 : 0x4a4c48);
  colors.push(col.r, col.g, col.b);
}
ring.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
ring.computeVertexNormals();
scene.add(new THREE.Mesh(ring, new THREE.MeshPhongMaterial({ vertexColors: true, flatShading: true, shininess: 0 })));

// sunset sky with drifting clouds, sun and stars
const sky = new THREE.Mesh(new THREE.SphereGeometry(600, 32, 16), new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, fog: false,
  uniforms: { time: { value: 0 } },
  vertexShader: 'varying vec3 v; void main(){ v = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
  fragmentShader: `
    uniform float time; varying vec3 v;
    float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233))) * 43758.5453); }
    float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
      return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+1.),f.x), f.y); }
    void main(){
      vec3 d = normalize(v);
      float y = max(d.y, 0.);
      vec3 c = mix(vec3(.95,.58,.42), vec3(.45,.36,.55), smoothstep(0.,.25,y));
      c = mix(c, vec3(.08,.10,.23), smoothstep(.2,.8,y));
      float s = max(dot(d, normalize(vec3(-.8,.2,.5))), 0.);
      c += vec3(1.,.65,.35) * (pow(s,900.) + pow(s,12.)*.35);
      vec2 p = d.xz / (y + .15) * 2.5 + time * .01;
      float cl = n(p)*.55 + n(p*2.3)*.3 + n(p*5.1)*.15;
      c = mix(c, mix(vec3(.32,.25,.38), vec3(1.,.62,.5), pow(s,3.)), smoothstep(.48,.75,cl) * smoothstep(.02,.15,y) * .85);
      c += step(.997, h(floor(d.xz*260.))) * smoothstep(.35,.7,y) * (1.-smoothstep(.4,.6,cl));
      gl_FragColor = vec4(c, 1.);
    }`
}));
sky.frustumCulled = false;
sky.renderOrder = -1;
scene.add(sky);

// street lamps with a warm pool of light
const glow = new THREE.MeshBasicMaterial({ color: 0xffb35c, transparent: true, opacity: 0.16, depthWrite: false });
const poolGeo = new THREE.CircleGeometry(3.5, 20);
poolGeo.rotateX(-Math.PI / 2);
for (let x = -150; x <= 150; x += 30) {
  for (let z = -150; z <= 150; z += 30) {
    const px = x + 5.6, pz = z + 5.6;
    block(0.25, 6, 0.25, wood, px, 3, pz);
    block(0.7, 0.3, 0.7, litGlass, px - 0.3, 6, pz - 0.3);
    part(poolGeo, glow, 1, 1, 1, px - 1.5, 0.2, pz - 1.5);
    solids.push({ x: px, z: pz, hx: 0.2, hz: 0.2 });
  }
}
batches.forEach(b => {
  const key = b.cx + ':' + b.cz;
  if (!chunks.has(key)) {
    const group = new THREE.Group();
    scene.add(group);
    chunks.set(key, { group, x: b.cx * 60 - 150, z: b.cz * 60 - 150 });
  }
  const mesh = new THREE.InstancedMesh(b.geo, b.m, b.list.length);
  b.list.forEach((mx, i) => mesh.setMatrixAt(i, mx));
  mesh.frustumCulled = false;
  chunks.get(key).group.add(mesh);
});
function updateChunks() {
  chunks.forEach(c => {
    const dist = Math.hypot(c.x - car.position.x, c.z - car.position.z);
    c.group.visible = dist < 215;
    const near = dist < 80;
    c.group.children.forEach(m => m.castShadow = near && !m.material.transparent);
  });
}

// ---------- the rusty sedan ----------
const car = new THREE.Group();
scene.add(car);
const paint = new THREE.MeshPhongMaterial({ shininess: 50, specular: 0x666058, map: texture('#b4ada0', g => {
  for (let i = 0; i < 260; i++) {
    g.fillStyle = ['#7a442499', '#93603a77', '#4d342655'][i % 3];
    g.beginPath();
    g.arc(Math.random() * 256, Math.random() * 256, Math.random() * 3.5, 0, 7);
    g.fill();
  }
}, 0.4, 0.8) });
const black = mat({ color: 0x151414 });
const rust = mat({ color: 0x5a3a28 });
const amber = mat({ color: 0xd47a1f });

function profile(points, width, m) {
  const s = new THREE.Shape(points.map(p => new THREE.Vector2(p[0], p[1])));
  const geo = new THREE.ExtrudeGeometry(s, { depth: width, bevelEnabled: false });
  geo.rotateY(-Math.PI / 2);
  geo.translate(width / 2, 0, 0);
  const mesh = new THREE.Mesh(geo, m);
  car.add(mesh);
  return mesh;
}
// body: [length, height], front is positive
profile([[-2.2, 0.45], [2.2, 0.45], [2.25, 1], [0.8, 1.15], [-1.4, 1.17], [-2.2, 1.1]], 1.8, paint);
// windows, then roof and pillars
profile([[-1.45, 1.15], [0.85, 1.14], [0.3, 1.75], [-1, 1.75]], 1.62, new THREE.MeshPhongMaterial({ color: 0x6d8494, transparent: true, opacity: 0.28, shininess: 100, depthWrite: false }));
profile([[-1.08, 1.72], [0.36, 1.72], [0.25, 1.83], [-0.95, 1.83]], 1.7, paint);
for (const x of [-0.82, 0.82]) box(0.07, 0.65, 0.1, paint, x, 1.45, -0.3, car);

box(1.25, 0.34, 0.08, black, 0, 0.8, 2.25, car);          // grille
for (const x of [-0.7, 0.7]) {
  box(0.34, 0.28, 0.1, mat({ color: 0xe8dcb5, emissive: 0x776640 }), x, 0.8, 2.25, car);
  box(0.35, 0.2, 0.08, new THREE.MeshBasicMaterial({ color: 0xa32018 }), x, 0.85, -2.22, car);
  box(0.25, 0.1, 0.08, amber, x, 0.55, 2.34, car);
}
box(1.95, 0.22, 0.25, rust, 0, 0.55, 2.2, car);           // bumpers
box(1.95, 0.22, 0.25, rust, 0, 0.55, -2.2, car);
for (const x of [-1, 1]) {
  box(0.22, 0.16, 0.12, black, x, 1.25, 0.75, car);       // mirrors
  for (const z of [0.15, -0.85]) box(0.03, 0.07, 0.22, black, x * 0.91, 1, z, car);
}

const tyreGeo = new THREE.CylinderGeometry(0.43, 0.43, 0.3, 18);
tyreGeo.rotateZ(Math.PI / 2);
const hubGeo = new THREE.CylinderGeometry(0.25, 0.25, 0.32, 8);
hubGeo.rotateZ(Math.PI / 2);
const wheels = [], steerers = [];
for (const x of [-0.88, 0.88]) {
  for (const z of [1.4, -1.35]) {
    const pivot = new THREE.Group();
    pivot.position.set(x, 0.43, z);
    const wheel = new THREE.Group();
    wheel.add(new THREE.Mesh(tyreGeo, black), new THREE.Mesh(hubGeo, rust));
    pivot.add(wheel);
    car.add(pivot);
    wheels.push(wheel);
    if (z > 0) steerers.push(pivot);
  }
}
const beam = new THREE.SpotLight(0xffe0a8, 1.1, 30, 0.55, 0.6);
beam.position.set(0, 1, 2.2);
beam.target.position.set(0, 0, 12);
car.add(beam, beam.target);

// extra car detail
const chrome = new THREE.MeshPhongMaterial({ color: 0x9a958c, shininess: 90, specular: 0xffffff });
const archGeo = new THREE.TorusGeometry(0.5, 0.07, 6, 16, Math.PI);
archGeo.rotateY(Math.PI / 2);
for (const x of [-0.92, 0.92]) {
  for (const z of [1.4, -1.35]) {
    const arch = new THREE.Mesh(archGeo, rust);
    arch.position.set(x, 0.43, z);
    car.add(arch);
  }
  box(0.04, 0.09, 1.75, black, x, 0.72, 0, car);                 // side strip
  box(0.06, 0.14, 1.75, rust, x * 0.98, 0.48, 0, car);           // sill
  for (const z of [0.75, -0.3, -1.05]) box(0.02, 0.6, 0.025, black, x * 0.99, 0.82, z, car); // door gaps
  box(0.05, 0.05, 2.2, chrome, x * 0.92, 1.18, -0.3, car);       // window trim
  box(0.08, 0.06, 1.25, black, x * 0.75, 1.91, -0.35, car);      // roof rack
  box(0.14, 0.34, 0.14, black, x * 0.6, 0.55, 2.36, car);        // bumper guards
}
for (const z of [-0.8, -0.35, 0.1]) box(1.55, 0.05, 0.07, black, 0, 1.94, z, car);
box(0.8, 0.3, 0.55, mat({ color: 0x6b4a2e }), -0.25, 2.11, -0.55, car);  // luggage
box(0.5, 0.22, 0.45, mat({ color: 0x3f5560 }), 0.42, 2.07, -0.15, car);
for (const y of [0.7, 0.78, 0.86, 0.94]) box(1.18, 0.025, 0.04, chrome, 0, y, 2.3, car);
for (const z of [2.36, -2.36]) box(0.65, 0.18, 0.03, mat({ color: 0xe6e2d6 }), 0, 0.55, z, car); // plates
for (const x of [-0.4, 0.35]) box(0.55, 0.03, 0.03, black, x, 1.23, 0.82, car).rotation.z = 0.12; // wipers
box(0.02, 0.9, 0.02, chrome, 0.75, 1.55, -1.7, car);             // antenna
box(0.14, 0.14, 0.4, chrome, -0.55, 0.38, -2.3, car);            // exhaust
box(1.6, 0.07, 0.22, paint, 0, 1.17, -2.12, car);                // boot lip
wheels.forEach(w => {
  for (let i = 0; i < 5; i++) box(0.34, 0.05, 0.46, chrome, 0, 0, 0, w).rotation.x = i * Math.PI / 5;
});
const brakeMat = new THREE.MeshBasicMaterial({ color: 0x551410 });
box(1.0, 0.08, 0.04, brakeMat, 0, 0.98, -2.25, car);

// ---------- the driver (he stays in the car) ----------
const skin = mat({ color: 0xb98266 }), hair = mat({ color: 0x1c1412 }), coat = mat({ color: 0x30262a });
const vest = mat({ color: 0x1f1a1c }), shirt = mat({ color: 0xd9d2c2 }), capMat = mat({ color: 0x3a3032 });
const lips = mat({ color: 0x8c5048 }), eyeWhite = mat({ color: 0xd8d0c8 });
const driver = new THREE.Group(), head = new THREE.Group();
driver.position.set(0.4, 0, -0.3);
car.add(driver);
const ballGeo = new THREE.SphereGeometry(1, 16, 12);
function ball(m, sx, sy, sz, x, y, z, parent) {
  const b = new THREE.Mesh(ballGeo, m);
  b.scale.set(sx, sy, sz);
  b.position.set(x, y, z);
  parent.add(b);
  return b;
}
function limb(m, r1, r2, a, b) {
  const from = new THREE.Vector3(...a), to = new THREE.Vector3(...b), dir = to.clone().sub(from);
  const c = new THREE.Mesh(new THREE.CylinderGeometry(r2, r1, dir.length(), 10), m);
  c.position.copy(from).add(to).multiplyScalar(0.5);
  c.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  driver.add(c);
  return c;
}
// long coat, waistcoat, shirt and collar
limb(coat, 0.2, 0.24, [0, 0.9, 0], [0, 1.3, 0]);
ball(coat, 0.27, 0.1, 0.16, 0, 1.28, 0, driver);
box(0.17, 0.34, 0.04, vest, 0, 1.13, 0.21, driver);
box(0.09, 0.14, 0.04, shirt, 0, 1.27, 0.215, driver);
for (const x of [-1, 1]) {
  box(0.06, 0.2, 0.03, coat, x * 0.09, 1.23, 0.235, driver).rotation.z = -x * 0.35;   // lapels
  box(0.07, 0.05, 0.05, shirt, x * 0.055, 1.34, 0.14, driver).rotation.z = x * 0.5;   // collar
  limb(coat, 0.08, 0.065, [x * 0.25, 1.28, 0], [x * 0.27, 1.07, 0.3]);
}
for (const y of [1.0, 1.08, 1.16]) ball(capMat, 0.012, 0.012, 0.012, 0, y, 0.235, driver);
limb(skin, 0.06, 0.055, [0, 1.3, 0], [0, 1.42, 0.01]);
// face
head.position.set(0, 1.5, 0.02);
driver.add(head);
ball(skin, 0.11, 0.135, 0.115, 0, 0, 0, head);
ball(skin, 0.085, 0.055, 0.085, 0, -0.075, 0.025, head);                               // strong jaw
box(0.025, 0.055, 0.035, skin, 0, -0.01, 0.115, head);
box(0.055, 0.014, 0.012, lips, 0, -0.062, 0.108, head);
for (const x of [-1, 1]) {
  ball(eyeWhite, 0.018, 0.01, 0.008, x * 0.042, 0.012, 0.108, head);
  ball(hair, 0.008, 0.008, 0.005, x * 0.042, 0.012, 0.116, head);
  box(0.052, 0.014, 0.016, hair, x * 0.043, 0.036, 0.11, head).rotation.z = x * 0.12;  // thick brows
  ball(skin, 0.018, 0.03, 0.018, x * 0.112, -0.005, 0, head);                          // ears
}
// curly black hair
for (let i = 0; i < 46; i++) {
  const a = 0.95 + i / 45 * (Math.PI * 2 - 1.9), y = 0.065 - (i % 3) * 0.04;
  ball(hair, 0.03, 0.033, 0.03, Math.sin(a) * 0.108, y, Math.cos(a) * 0.108, head);
}
for (const x of [-0.06, -0.025, 0.07]) ball(hair, 0.025, 0.022, 0.025, x, 0.072, 0.095, head);
// flat newsboy cap
ball(capMat, 0.15, 0.06, 0.155, 0, 0.115, -0.005, head);
box(0.17, 0.018, 0.07, capMat, 0, 0.09, 0.14, head).rotation.x = 0.15;
ball(vest, 0.018, 0.012, 0.018, 0, 0.175, 0, head);

// inside of the car, seen in first person
box(1.6, 0.02, 2.2, black, 0, 1.175, -0.33, car);
box(1.55, 0.1, 0.28, vest, 0, 1.19, 0.68, car);
for (const x of [-0.79, 0.79]) box(0.07, 0.82, 0.07, paint, x, 1.45, 0.575, car).rotation.x = -0.74;
box(0.2, 0.07, 0.04, black, 0, 1.67, 0.3, car);                  // mirror
const wheelMount = new THREE.Group(), steering = new THREE.Group();
wheelMount.position.set(0.4, 1.27, 0.37);
wheelMount.rotation.x = -0.3;
wheelMount.add(steering);
car.add(wheelMount);
steering.add(new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.022, 8, 28), black));
box(0.32, 0.03, 0.02, black, 0, 0, 0, steering);
box(0.03, 0.17, 0.02, black, 0, -0.08, 0, steering);

const arms = [-1, 1].map(side => {
  const hand = ball(skin, 0.042, 0.048, 0.04, side * 0.17, 0, -0.02, steering);
  ball(skin, 0.016, 0.035, 0.016, -side * 0.035, 0.02, 0, hand).scale.set(0.35, 0.7, 0.35);
  const fore = limb(coat, 0.065, 0.045, [side * 0.27, 1.07, 0.3], [side * 0.17, 1.27, 0.66]);
  return { side, fore, length: fore.geometry.parameters.height };
});
const up = new THREE.Vector3(0, 1, 0), elbow = new THREE.Vector3(), grip = new THREE.Vector3();
function moveArms(angle) {
  steering.rotation.z = angle;
  arms.forEach(({ side, fore, length }) => {
    const y = side * 0.17 * Math.sin(angle);
    elbow.set(side * 0.27, 1.07, 0.3);
    grip.set(side * 0.17 * Math.cos(angle), 1.27 + y * 0.955, 0.66 - y * 0.296);
    fore.position.copy(elbow).add(grip).multiplyScalar(0.5);
    grip.sub(elbow);
    fore.scale.y = grip.length() / length;
    fore.quaternion.setFromUnitVectors(up, grip.normalize());
  });
}

let firstPerson = false;
const eye = new THREE.Vector3(), ahead = new THREE.Vector3();
function toggleView() {
  firstPerson = !firstPerson;
  head.visible = !firstPerson;
}
document.getElementById('view').onclick = toggleView;
addEventListener('keydown', e => { if (e.key === 'c' || e.key === 'C') toggleView(); });

// ---------- traffic ----------
const npcGlass = mat({ color: 0x27323b });
const npcPaints = [0x9d3b32, 0x2f5d8a, 0xd1a63c, 0x4f7356, 0xc9c4ba, 0x44424c].map(c => mat({ color: c }));
const npcHead = new THREE.BoxGeometry(2, 0.14, 0.08);
const npcTail = new THREE.MeshBasicMaterial({ color: 0x8a1c14 });
const right = d => [-d[1], d[0]];
const nodeKey = n => n[0] + ',' + n[1];
const taken = new Map();
function plan(n) {
  // pick straight, left or right, never a U-turn, and stay on the map
  const d = n.dir, r = right(d), at = n.node;
  const options = [d, d, r, [-r[0], -r[1]]].filter(o => Math.abs(at[0] + o[0] * 30) <= 150 && Math.abs(at[1] + o[1] * 30) <= 150);
  n.next = options[Math.random() * options.length | 0];
}
function path(n, turning) {
  const d = n.dir, r = right(d), [x, z] = n.node;
  const lane = (k, v, side) => [x + v[0] * k + side[0] * 2.3, z + v[1] * k + side[1] * 2.3];
  if (!turning) return [lane(-23, d, r), lane(-15, d, r), lane(-7, d, r)];
  const r2 = right(n.next), straight = d[0] === n.next[0] && d[1] === n.next[1];
  const mid = straight ? [x + r[0] * 2.3, z + r[1] * 2.3] : [x + (r[0] + r2[0]) * 2.3, z + (r[1] + r2[1]) * 2.3];
  return [lane(-7, d, r), mid, lane(7, n.next, r2)];
}
const npcs = [], dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const used = new Set();
while (npcs.length < 34) {
  const dir = dirs[npcs.length % 4];
  const line = () => (Math.floor(Math.random() * 9) - 4) * 30;
  const node = npcs.length < 8 ? [(npcs.length % 3 - 1) * 30, (npcs.length % 2) * 60 - 30] : [line(), line()];
  const id = nodeKey(node) + nodeKey(dir);
  if (used.has(id)) continue;
  used.add(id);
  const g = new THREE.Group(), body = npcPaints[npcs.length % 6];
  box(1.8, 0.6, 4.2, body, 0, 0.75, 0, g);
  box(1.6, 0.6, 2, npcGlass, 0, 1.35, -0.3, g);
  box(1.7, 0.12, 1.7, body, 0, 1.7, -0.35, g);
  for (const x of [-0.8, 0.8]) for (const z of [-1.25, 0.55]) box(0.08, 0.6, 0.1, body, x, 1.35, z, g);
  for (const x of [-0.88, 0.88]) for (const z of [-1.35, 1.35]) {
    const w = new THREE.Mesh(tyreGeo, black);
    w.position.set(x, 0.43, z);
    g.add(w);
  }
  for (const [z, m] of [[2.12, litGlass], [-2.12, npcTail]]) {
    const lamp = new THREE.Mesh(npcHead, m);
    lamp.scale.x = 0.7;
    lamp.position.set(0, 0.85, z);
    g.add(lamp);
  }
  scene.add(g);
  const n = { g, node: node.slice(), dir, turning: false, t: Math.random() * 0.8, v: 0, cruise: 6 + Math.random() * 4, x: 0, z: 0, fx: dir[0], fz: dir[1], wait: 0, stuck: 0 };
  plan(n);
  const p = path(n, false);
  n.x = p[0][0] + (p[2][0] - p[0][0]) * n.t;
  n.z = p[0][1] + (p[2][1] - p[0][1]) * n.t;
  npcs.push(n);
}
function updateTraffic(dt) {
  npcs.forEach(n => {
    let p = path(n, n.turning);
    const turnAhead = n.next[0] !== n.dir[0] || n.next[1] !== n.dir[1];
    let target = turnAhead && (n.turning || n.t > 0.4) ? 4.5 : n.cruise;
    // look ahead: slow down, then stop behind whatever is in the lane
    let playerBlocks = false;
    const see = (ox, oz, isPlayer) => {
      const dx = ox - n.x, dz = oz - n.z;
      const ahead = dx * n.fx + dz * n.fz, side = Math.abs(dx * n.fz - dz * n.fx);
      if (ahead > 0 && ahead < 14 && side < 2.3) {
        const limit = Math.max(0, (ahead - 5.5) * 1.1);
        if (limit < target) { target = limit; playerBlocks = isPlayer; }
      }
    };
    see(car.position.x, car.position.z, true);
    if (cop.active) see(cop.x, cop.z, false);
    if (n.stuck < 7) npcs.forEach(o => { if (o !== n) see(o.x, o.z, false); });
    // only one car inside a junction at a time
    const key = nodeKey(n.node);
    if (!n.turning && n.t > 0.55) {
      const owner = taken.get(key);
      if (!owner) taken.set(key, n);
      else if (owner !== n) target = Math.min(target, Math.max(0, (1 - n.t) * 16 - 0.8) * 2);
    }
    n.v += Math.max(-16 * dt, Math.min(4 * dt, target - n.v));
    n.stuck = n.v < 0.3 ? (n.stuck > 9 ? 0 : n.stuck + dt) : 0;
    n.wait = playerBlocks && n.v < 0.5 ? n.wait + dt : 0;
    if (n.wait > 2.5) { beep(Math.hypot(n.x - car.position.x, n.z - car.position.z)); n.wait = -2; }
    const len = Math.max(1, Math.hypot(p[1][0] - p[0][0], p[1][1] - p[0][1]) + Math.hypot(p[2][0] - p[1][0], p[2][1] - p[1][1]));
    n.t += n.v * dt / len;
    if (n.t >= 1 && !n.turning && taken.get(key) !== n) n.t = 1;
    else if (n.t >= 1) {
      n.t = 0;
      if (n.turning) {
        if (taken.get(key) === n) taken.delete(key);
        n.dir = n.next;
        n.node = [n.node[0] + n.dir[0] * 30, n.node[1] + n.dir[1] * 30];
        plan(n);
      }
      n.turning = !n.turning;
      p = path(n, n.turning);
    }
    const t = n.t, u = 1 - t;
    const at = i => u * u * p[0][i] + 2 * u * t * p[1][i] + t * t * p[2][i];
    const slope = i => u * (p[1][i] - p[0][i]) + t * (p[2][i] - p[1][i]);
    n.x = at(0);
    n.z = at(1);
    const sx = slope(0), sz = slope(1), m = Math.hypot(sx, sz);
    if (m > 0.01) { n.fx = sx / m; n.fz = sz / m; }
    n.g.position.set(n.x, 0, n.z);
    n.g.rotation.y = Math.atan2(n.fx, n.fz);
    n.g.visible = Math.hypot(n.x - car.position.x, n.z - car.position.z) < 170;
  });
}

// ---------- highway ----------
const HW = 2000; // far from the town, so the two never touch
let highway = false;
const junctionGap = z => z - Math.round(z / 600) * 600; // distance to the closest side street
const nearJunction = z => Math.abs(junctionGap(z)) < 9;
{
  const asphalt = mat({ color: 0x343238 }), sand = mat({ map: texture('#8d7354', null, 150, 320) });
  const paintW = mat({ color: 0xe6e1d4 }), paintY = mat({ color: 0xe0a82e });
  const concrete = mat({ color: 0x9b958a }), metal = mat({ color: 0x8a9098 }), rock = mat({ color: 0x6b4f40 });
  flat(1200, 2600, sand, HW, -0.02, 0);
  flat(29, 2600, asphalt, HW, 0.02, 0);
  for (const s of [-1, 1]) {
    flat(0.25, 2600, paintY, HW + s * 1.5, 0.04, 0);
    flat(0.25, 2600, paintW, HW + s * 13.6, 0.04, 0);
  }
  // barriers stop at every junction so you can turn left or right
  for (let jz = -1800; jz <= 600; jz += 600) {
    box(0.7, 0.9, 586, concrete, HW, 0.45, jz + 300);
    for (const s of [-1, 1]) box(0.15, 0.35, 586, metal, HW + s * 14.3, 0.75, jz + 300);
  }
  for (let jz = -1200; jz <= 1200; jz += 600) {
    flat(200, 13, asphalt, HW, 0.03, jz);
    for (const s of [-1, 1]) {
      flat(86, 0.25, paintY, HW + s * 57, 0.05, jz);
      for (const e of [-6.2, 6.2]) flat(86, 0.2, paintW, HW + s * 57, 0.05, jz + e);
      box(1, 1.2, 13, concrete, HW + s * 101, 0.6, jz);
    }
  }
  // repeated pieces drawn in one go each, so phones stay fast
  const many = (geo, m, list) => {
    const mesh = new THREE.InstancedMesh(geo, m, list.length), d = new THREE.Object3D();
    list.forEach(([x, y, z, sx = 1, sy = 1, sz = 1], i) => {
      d.position.set(x, y, z); d.scale.set(sx, sy, sz); d.updateMatrix(); mesh.setMatrixAt(i, d.matrix);
    });
    mesh.frustumCulled = false;
    scene.add(mesh);
  };
  const dashes = [], posts = [], poles = [], lamps = [], hills = [];
  for (let z = -1200; z < 1200; z += 10) {
    for (const x of [-9.5, -5.5, 5.5, 9.5]) dashes.push([HW + x, 0.04, z, 0.18, 0.02, 4]);
    if (!nearJunction(z)) for (const s of [-1, 1]) posts.push([HW + s * 14.3, 0.4, z, 0.2, 0.8, 0.2]);
  }
  for (let z = -1170; z < 1200; z += 45) if (!nearJunction(z)) for (const s of [-1, 1]) {
    poles.push([HW + s * 15.2, 3.5, z, 0.25, 7, 0.25], [HW + s * 13.9, 7, z, 2.8, 0.15, 0.15]);
    lamps.push([HW + s * 12.6, 6.85, z, 0.8, 0.2, 0.4]);
  }
  for (let z = -1200; z < 1200; z += 24) if (Math.abs(junctionGap(z)) > 18) for (const s of [-1, 1]) {
    const k = Math.abs(Math.sin((((z + 1800) % 1800) + s * 7) * 12.9898)); // same pattern every 1800 m
    hills.push([HW + s * (28 + k * 45), 0, z, 4 + k * 9, 2 + k * 11, 4 + k * 8]);
  }
  many(unit, paintW, dashes);
  many(unit, metal, posts);
  many(unit, metal, poles);
  many(unit, litGlass, lamps);
  many(leafGeo, rock, hills);
  const green = new THREE.MeshBasicMaterial({ map: texture('#1f6b45', g => {
    g.fillStyle = '#fff'; g.textAlign = 'center'; g.font = 'bold 44px system-ui';
    g.fillText('دهۆک  ↑', 128, 100); g.fillText('Duhok', 128, 175);
    g.strokeStyle = '#fff'; g.lineWidth = 8; g.strokeRect(8, 8, 240, 240);
  }) });
  for (let z = -1050; z < 1200; z += 300) {
    for (const s of [-1, 1]) box(0.4, 7, 0.4, metal, HW + s * 14.8, 3.5, z);
    box(30, 0.3, 0.3, metal, HW, 7, z);
    for (const s of [-1, 1]) box(7, 2.6, 0.2, green, HW + s * 7.5, 6, z);
  }
}
const hwCars = [];
for (let i = 0; i < 18; i++) {
  const g = new THREE.Group(), body = npcPaints[i % 6];
  const truck = i % 6 === 5;
  box(truck ? 2.2 : 1.8, 0.6, 4.2, body, 0, 0.75, 0, g);
  if (truck) { box(2.2, 1.9, 2.8, npcPaints[4], 0, 2, -0.7, g); box(2.1, 1.2, 1.1, body, 0, 1.65, 1.45, g); }
  else { box(1.6, 0.6, 2, npcGlass, 0, 1.35, -0.3, g); box(1.7, 0.12, 1.7, body, 0, 1.7, -0.35, g); }
  for (const x of [-0.88, 0.88]) for (const z of [-1.35, 1.35]) {
    const w = new THREE.Mesh(tyreGeo, black); w.position.set(x, 0.43, z); g.add(w);
  }
  for (const x of [-0.6, 0.6]) { box(0.35, 0.18, 0.08, litGlass, x, 0.85, 2.12, g); box(0.35, 0.18, 0.08, npcTail, x, 0.85, -2.12, g); }
  scene.add(g);
  const side = i % 2 ? 1 : -1, x = HW + side * (3.5 + (i % 3) * 4), dir = -side;
  const n = { g, x, z: -190 + i * 21, dir, v: 0, cruise: truck ? 5 : 6 + Math.random() * 3 };
  g.position.set(n.x, 0, n.z);
  g.rotation.y = dir > 0 ? 0 : Math.PI;
  hwCars.push(n);
}
function updateHighway(dt) {
  // the road loops without the player seeing it
  if (Math.abs(car.position.z) > 900) {
    const jump = -Math.sign(car.position.z) * 1800;
    car.position.z += jump; camera.position.z += jump; cop.z += jump;
    hwCars.forEach(n => n.z += jump);
  }
  hwCars.forEach(n => {
    let target = n.cruise;
    const see = (x, z) => {
      const ahead = (z - n.z) * n.dir;
      if (ahead > 0 && ahead < 18 && Math.abs(x - n.x) < 2.3) target = Math.min(target, Math.max(0, ahead - 6));
    };
    see(car.position.x, car.position.z);
    if (cop.active) see(cop.x, cop.z);
    hwCars.forEach(o => { if (o !== n) see(o.x, o.z); });
    n.v += Math.max(-16 * dt, Math.min(4 * dt, target - n.v));
    n.z += n.dir * n.v * dt;
    if (n.z - car.position.z > 200) n.z -= 390;
    if (car.position.z - n.z > 200) n.z += 390;
    n.g.position.set(n.x, 0, n.z);
  });
}
// a random safe place on the road, in the city or on the highway
function spawnPoint() {
  const others = highway ? hwCars : npcs;
  let p;
  for (let tries = 0; tries < 40; tries++) {
    if (highway) p = { x: HW - (3.5 + Math.floor(Math.random() * 3) * 4), z: Math.random() * 1400 - 700, h: 0 };
    else {
      const line = (Math.floor(Math.random() * 9) - 4) * 30, along = (Math.floor(Math.random() * 9) - 5) * 30 + 15;
      const s = Math.random() < 0.5 ? 1 : -1;
      p = Math.random() < 0.5 ? { x: line - s * 2.5, z: along, h: s > 0 ? 0 : Math.PI }
        : { x: along, z: line + s * 2.5, h: s * Math.PI / 2 };
    }
    if (others.every(n => Math.hypot(n.x - p.x, n.z - p.z) > 10)) break;
  }
  return p;
}

// ---------- police ----------
const LIMIT = 70; // km/h: reaching this starts a chase
const ESCAPE_DISTANCE = 90, ESCAPE_TIME = 4, POLICE_SPEED = 18;

const police = new THREE.Group();
const policeWhite = mat({ color: 0xe8e8e8 }), policeDark = mat({ color: 0x17233d });
box(1.8, 0.6, 4.2, policeDark, 0, 0.75, 0, police);
box(1.84, 0.42, 1.7, policeWhite, 0, 0.78, -0.2, police);
box(1.6, 0.6, 2, npcGlass, 0, 1.35, -0.3, police);
box(1.7, 0.12, 1.7, policeWhite, 0, 1.7, -0.35, police);
for (const x of [-0.8, 0.8]) for (const z of [-1.25, 0.55]) box(0.08, 0.6, 0.1, policeWhite, x, 1.35, z, police);
for (const x of [-0.88, 0.88]) for (const z of [-1.35, 1.35]) {
  const w = new THREE.Mesh(tyreGeo, black);
  w.position.set(x, 0.43, z);
  police.add(w);
}
for (const x of [-0.6, 0.6]) box(0.34, 0.2, 0.08, litGlass, x, 0.85, 2.12, police);
const redLamp = new THREE.MeshBasicMaterial({ color: 0xff2020 }), blueLamp = new THREE.MeshBasicMaterial({ color: 0x2050ff });
box(0.55, 0.22, 0.4, redLamp, -0.35, 1.87, -0.35, police);
box(0.55, 0.22, 0.4, blueLamp, 0.35, 1.87, -0.35, police);
police.visible = false;
scene.add(police);

const cop = { active: false, x: 0, z: 0, tx: 0, tz: 0, fx: 0, fz: 1, far: 0, caught: 0 };
let policeOn = false, bustedTime = 0; // police are off by default
let armed = true, message = '', messageTime = 0, flashTime = 0, chaseTime = 0;
const clampRoad = v => Math.max(-150, Math.min(150, v));
const snap = v => clampRoad(Math.round(v / 30) * 30);

function startChase() {
  // appear at a junction some way behind the player
  let best = null, bestScore = Infinity;
  for (let x = -150; x <= 150; x += 30) {
    for (let z = -150; z <= 150; z += 30) {
      const dx = x - car.position.x, dz = z - car.position.z;
      const behind = dx * Math.sin(travel) + dz * Math.cos(travel) < 0;
      const score = Math.abs(Math.hypot(dx, dz) - 50) + (behind ? 0 : 60);
      if (score < bestScore) { bestScore = score; best = [x, z]; }
    }
  }
  if (highway) best = [car.position.x, car.position.z - (Math.cos(travel) < 0 ? -50 : 50)];
  [cop.x, cop.z] = best;
  cop.tx = cop.x;
  cop.tz = cop.z;
  cop.active = true;
  cop.far = cop.caught = chaseTime = 0;
  armed = false;
  police.visible = true;
  police.position.set(cop.x, 0, cop.z);
}
function endChase(result) {
  cop.active = false;
  bustedTime = 0;
  el('busted').hidden = true;
  police.visible = false;
  message = result || '';
  messageTime = result ? 3 : 0;
}

// pick where the police car drives next; it always stays on the roads
function aim() {
  const px = car.position.x, pz = car.position.z;
  const onX = cop.z % 30 === 0, onZ = cop.x % 30 === 0; // on an east-west / north-south road
  // left the road to reach the player: drive back to the closest one
  if (!onX && !onZ) {
    if (Math.abs(cop.x - snap(cop.x)) < Math.abs(cop.z - snap(cop.z))) { cop.tx = snap(cop.x); cop.tz = cop.z; }
    else { cop.tz = snap(cop.z); cop.tx = cop.x; }
    return;
  }
  // same road as the player: drive straight at him
  if (onZ && Math.abs(px - cop.x) < 5) { cop.tx = cop.x; cop.tz = clampRoad(pz); return; }
  if (onX && Math.abs(pz - cop.z) < 5) { cop.tz = cop.z; cop.tx = clampRoad(px); return; }
  if (onX && onZ) {
    // at a junction: take the road that gets closest
    const options = [[30, 0], [-30, 0], [0, 30], [0, -30]]
      .map(([dx, dz]) => [cop.x + dx, cop.z + dz])
      .filter(([x, z]) => Math.abs(x) <= 150 && Math.abs(z) <= 150);
    const cost = ([x, z]) => Math.hypot(x - px, z - pz);
    options.sort((a, b) => cost(a) - cost(b));
    [cop.tx, cop.tz] = options[0];
  } else if (onZ) {
    cop.tx = cop.x;
    cop.tz = clampRoad((pz > cop.z ? Math.ceil(cop.z / 30) : Math.floor(cop.z / 30)) * 30);
  } else {
    cop.tz = cop.z;
    cop.tx = clampRoad((px > cop.x ? Math.ceil(cop.x / 30) : Math.floor(cop.x / 30)) * 30);
  }
}

// true when the two cars' bodies touch (nose, middle and tail)
function touching() {
  const ends = [-1.5, 0, 1.5];
  return ends.some(a => ends.some(b => Math.hypot(
    cop.x + cop.fx * a - car.position.x - Math.sin(heading) * b,
    cop.z + cop.fz * a - car.position.z - Math.cos(heading) * b) < 2.3));
}
// when close and nothing is in the way, the police drive straight into you
function clearPath() {
  return [0.25, 0.5, 0.75, 1].every(t => {
    const x = cop.x + (car.position.x - cop.x) * t, z = cop.z + (car.position.z - cop.z) * t;
    return !solids.some(s => Math.abs(x - s.x) < s.hx + 0.9 && Math.abs(z - s.z) < s.hz + 0.9);
  });
}
function bust() {
  bustedTime = 3;
  speed = 0;
  for (const k in keys) keys[k] = false;
  el('bustedText').textContent = text[lang].busted;
  el('busted').hidden = false;
  if (navigator.vibrate) navigator.vibrate([200, 80, 200, 80, 400]);
}
function flashLamps() {
  const blink = Math.floor(flashTime * 6) % 2;
  redLamp.color.setHex(blink ? 0xff2020 : 0x400808);
  blueLamp.color.setHex(blink ? 0x08103c : 0x2050ff);
}
function showPoliceButton() {
  const b = el('policebtn');
  b.classList.toggle('on', policeOn);
  b.classList.toggle('locked', cop.active);
  b.setAttribute('aria-pressed', policeOn);
  b.textContent = cop.active ? '🔒' : '🚓';
}

function updatePolice(dt) {
  flashTime += dt;
  messageTime = Math.max(0, messageTime - dt);
  const kmh = Math.round(Math.abs(speed) * 3.6);
  el('limit').classList.toggle('over', kmh >= LIMIT);
  showPoliceButton();
  if (bustedTime > 0) {
    flashLamps();
    bustedTime -= dt;
    if (bustedTime <= 0) reset();
    showAlert();
    return;
  }
  if (!cop.active) {
    if (!policeOn) { showAlert(); return; }
    if (kmh < LIMIT - 10) armed = true; // slow down before a new chase can start
    if (armed && kmh >= LIMIT) startChase();
    showAlert();
    return;
  }
  const gap = () => Math.hypot(cop.x - car.position.x, cop.z - car.position.z);
  chaseTime += dt;
  let step = touching() ? 0 : POLICE_SPEED * dt;
  if (step && (highway || (gap() < 9 && clearPath()))) {
    let tx = car.position.x, tz = car.position.z;
    if (highway) {
      const side = v => Math.abs(v - HW) > 13;
      if (side(cop.x) && Math.abs(cop.z - tz) > 3) { tx = HW + Math.sign(cop.x - HW) * 9; tz = cop.z; }
      else if (side(tx) && Math.abs(cop.z - tz) > 3) tx = cop.x;
    }
    const dx = tx - cop.x, dz = tz - cop.z, d = Math.hypot(dx, dz) || 1;
    cop.fx = dx / d;
    cop.fz = dz / d;
    cop.x += cop.fx * Math.min(step, d);
    cop.z += cop.fz * Math.min(step, d);
    step = 0;
  }
  for (let i = 0; i < 3 && step > 0.001; i++) {
    aim();
    const dx = cop.tx - cop.x, dz = cop.tz - cop.z, d = Math.abs(dx) + Math.abs(dz);
    if (d < 0.001) break;
    const move = Math.min(step, d);
    cop.fx = Math.sign(dx);
    cop.fz = Math.sign(dz);
    if (move === d) { cop.x = cop.tx; cop.z = cop.tz; }
    else { cop.x += cop.fx * move; cop.z += cop.fz * move; }
    step -= move;
  }
  police.position.set(cop.x, 0, cop.z);
  police.rotation.y = Math.atan2(cop.fx, cop.fz);
  flashLamps();

  cop.far = gap() > ESCAPE_DISTANCE ? cop.far + dt : 0;
  cop.caught = gap() < 7 && Math.abs(speed) < 1.5 ? cop.caught + dt : 0;
  if (cop.far >= ESCAPE_TIME) endChase('escaped');
  else if (touching() || cop.caught >= 3) bust();
  showAlert();
}

const alertBox = document.getElementById('alert');
function showAlert() {
  let s = '';
  if (bustedTime > 0) s = '';
  else if (cop.active) s = cop.far > 0 ? '🙈 ' + num(Math.ceil(ESCAPE_TIME - cop.far)) : chaseTime < 2.5 ? text[lang].chase : '🚓';
  else if (messageTime > 0) s = text[lang][message];
  alertBox.hidden = !s;
  if (alertBox.textContent !== s) alertBox.textContent = s;
  alertBox.classList.toggle('good', !cop.active && message === 'escaped');
}

document.getElementById('policebtn').onclick = () => {
  if (cop.active) return; // no switching off during a chase
  policeOn = !policeOn;
  armed = Math.abs(speed) * 3.6 < LIMIT - 10;
  message = '';
  messageTime = 0;
  showPoliceButton();
};

// ---------- signals, hazard and headlights ----------
const sigLeftMat = new THREE.MeshBasicMaterial({ color: 0x5a3608 }), sigRightMat = sigLeftMat.clone();
// the car faces +z, so its left side is +x
for (const [side, m] of [[1, sigLeftMat], [-1, sigRightMat]]) {
  box(0.16, 0.2, 0.1, m, side * 0.93, 0.8, 2.27, car);
  box(0.16, 0.2, 0.1, m, side * 0.93, 0.85, -2.23, car);
  box(0.08, 0.08, 0.14, m, side * 1.13, 1.25, 0.75, car);
}
let signal = null, lightsOn = true, blinkTime = 0, blinkLit = false; // signal: 'left', 'right', 'hazard'
const el = id => document.getElementById(id);
function setSignal(s) {
  signal = signal === s ? null : s;
  blinkTime = 0;
  el('sigL').classList.toggle('on', signal === 'left');
  el('sigR').classList.toggle('on', signal === 'right');
  el('hazard').classList.toggle('on', signal === 'hazard');
}
function toggleLights() {
  lightsOn = !lightsOn;
  beam.intensity = lightsOn ? 1.1 : 0;
  el('lights').classList.toggle('on', lightsOn);
}
el('lights').classList.add('on');
function tick(high) {
  if (!audio || !soundOn) return;
  const { ctx, master } = audio, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = 'square';
  o.frequency.value = high ? 1500 : 1100;
  g.gain.value = 0.08;
  o.connect(g); g.connect(master);
  o.start(); o.stop(ctx.currentTime + 0.025);
}
function updateSignals(dt) {
  blinkTime += dt;
  const lit = !!signal && blinkTime % 0.7 < 0.35;
  if (signal && lit !== blinkLit) tick(lit);
  blinkLit = lit;
  const left = lit && signal !== 'right', right = lit && signal !== 'left';
  sigLeftMat.color.setHex(left ? 0xffc21a : 0x5a3608);
  sigRightMat.color.setHex(right ? 0xffc21a : 0x5a3608);
  el('sigL').classList.toggle('flash', left);
  el('sigR').classList.toggle('flash', right);
  el('carbtn').classList.toggle('flash', lit);
}
const tap = (id, fn) => { el(id).onclick = e => { fn(); e.currentTarget.blur(); }; };
tap('carbtn', () => { el('carmenu').hidden = !el('carmenu').hidden; });
tap('sigL', () => setSignal('left'));
tap('sigR', () => setSignal('right'));
tap('hazard', () => setSignal('hazard'));
tap('lights', toggleLights);

// ---------- map ----------
const mapCanvas = el('map'), mapDraw = mapCanvas.getContext('2d');
// north (+z) is up; +x is to the left, the same way the camera sees it at the start
const mx = x => (185 - x) * 360 / 370, mz = z => (185 - z) * 360 / 370;
const mapBase = document.createElement('canvas');
mapBase.width = mapBase.height = 360;
{
  const g = mapBase.getContext('2d');
  const rect = (x, z, hx, hz, c) => { g.fillStyle = c; g.fillRect(mx(x + hx), mz(z + hz), mx(x - hx) - mx(x + hx), mz(z - hz) - mz(z + hz)); };
  g.fillStyle = '#48444a';
  g.fillRect(0, 0, 360, 360);
  for (let x = -165; x <= 165; x += 30)
    for (let z = -165; z <= 165; z += 30) rect(x, z, 10, 10, '#b5a084');
  rect(15, 45, 10, 10, '#7d776c');
  rect(13, 45, 4.5, 4.5, '#66b5c4'); // mosque
  rect(21, 45, 2, 2, '#e8f6ff');
}
function dot(x, z, r, c) {
  mapDraw.fillStyle = c;
  mapDraw.beginPath();
  mapDraw.arc(mx(x), mz(z), r, 0, 7);
  mapDraw.fill();
}
function drawMap() {
  if (highway) {
    // the map follows you along the road
    const at = (x, z) => [180 - (x - HW) * 5, 180 - (z - car.position.z) * 1.6];
    const spot = (x, z, r, c) => { mapDraw.fillStyle = c; mapDraw.beginPath(); mapDraw.arc(...at(x, z), r, 0, 7); mapDraw.fill(); };
    mapDraw.fillStyle = '#8d7354'; mapDraw.fillRect(0, 0, 360, 360);
    mapDraw.fillStyle = '#343238'; mapDraw.fillRect(108, 0, 144, 360);
    mapDraw.fillStyle = '#e0a82e'; mapDraw.fillRect(177, 0, 6, 360);
    mapDraw.fillStyle = '#343238';
    for (let jz = -1200; jz <= 1200; jz += 600) mapDraw.fillRect(0, at(HW, jz)[1] - 10, 360, 20);
    hwCars.forEach(n => spot(n.x, n.z, 6, '#4aa3ff'));
    if (cop.active) spot(cop.x, cop.z, 11, Math.floor(flashTime * 6) % 2 ? '#ff2020' : '#2050ff');
    mapDraw.save();
    mapDraw.translate(...at(car.position.x, car.position.z));
    mapDraw.rotate(-heading);
    mapDraw.fillStyle = '#ff8a2a'; mapDraw.beginPath();
    mapDraw.moveTo(0, -22); mapDraw.lineTo(15, 17); mapDraw.lineTo(-15, 17); mapDraw.fill();
    mapDraw.restore();
    return;
  }
  mapDraw.drawImage(mapBase, 0, 0);
  const k = mapCanvas.classList.contains('big') ? 1 : 2; // bigger markers on the small map
  npcs.forEach(n => dot(n.x, n.z, 2.5 * k, '#4aa3ff'));
  if (cop.active) dot(cop.x, cop.z, 7 * k, Math.floor(flashTime * 6) % 2 ? '#ff2020' : '#2050ff');
  mapDraw.save();
  mapDraw.translate(mx(car.position.x), mz(car.position.z));
  mapDraw.rotate(-heading);
  mapDraw.scale(k, k);
  mapDraw.fillStyle = '#ff8a2a';
  mapDraw.strokeStyle = '#fff';
  mapDraw.lineWidth = 2;
  mapDraw.beginPath();
  mapDraw.moveTo(0, -13); mapDraw.lineTo(9, 10); mapDraw.lineTo(0, 5); mapDraw.lineTo(-9, 10);
  mapDraw.closePath();
  mapDraw.fill();
  mapDraw.stroke();
  mapDraw.restore();
}
function toggleMap() { mapCanvas.classList.toggle('big'); }
mapCanvas.onclick = toggleMap;
addEventListener('keydown', e => {
  if (e.repeat) return;
  const k = e.key.toLowerCase();
  if (k === 'q') setSignal('left');
  if (k === 'e') setSignal('right');
  if (k === 'x') setSignal('hazard');
  if (k === 'l') toggleLights();
  if (k === 'm') toggleMap();
});

// ---------- better light and shadows ----------
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.3;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
sun.intensity = 0.95;
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
Object.assign(sun.shadow.camera, { left: -35, right: 35, top: 35, bottom: -35, far: 120 });
sun.shadow.bias = -0.002;
scene.add(sun.target);
scene.traverse(o => {
  if (o.isMesh && (o.material.isMeshLambertMaterial || o.material.isMeshPhongMaterial)) {
    o.receiveShadow = true;
    o.castShadow = o.geometry.type !== 'PlaneGeometry' && o.geometry.type !== 'RingGeometry';
  }
});

// ---------- tyre smoke and skid marks ----------
const markGeo = new THREE.PlaneGeometry(0.28, 0.7);
markGeo.rotateX(-Math.PI / 2);
const marks = new THREE.InstancedMesh(markGeo, new THREE.MeshBasicMaterial({ color: 0x0c0b0d, transparent: true, opacity: 0.55, depthWrite: false }), 600);
marks.frustumCulled = false;
marks.count = 0;
scene.add(marks);
let markNext = 0;
const puffCanvas = document.createElement('canvas');
puffCanvas.width = puffCanvas.height = 64;
const pg = puffCanvas.getContext('2d'), fade = pg.createRadialGradient(32, 32, 2, 32, 32, 32);
fade.addColorStop(0, 'rgba(225,215,210,0.9)');
fade.addColorStop(1, 'rgba(225,215,210,0)');
pg.fillStyle = fade;
pg.fillRect(0, 0, 64, 64);
const puffTex = new THREE.CanvasTexture(puffCanvas);
const puffs = [];
for (let i = 0; i < 40; i++) {
  const p = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffTex, transparent: true, depthWrite: false, opacity: 0 }));
  scene.add(p);
  puffs.push(p);
}
let puffNext = 0;
function smoke() {
  for (const x of [-0.88, 0.88]) {
    const s = Math.sin(heading), c = Math.cos(heading);
    const px = car.position.x + x * c - 1.35 * s, pz = car.position.z - x * s - 1.35 * c;
    dummy.position.set(px, 0.025 + Math.random() * 0.005, pz);
    dummy.rotation.set(0, travel, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    marks.setMatrixAt(markNext, dummy.matrix);
    markNext = (markNext + 1) % 600;
    marks.count = Math.min(600, marks.count + 1);
    const p = puffs[puffNext++ % 40];
    p.position.set(px, 0.3, pz);
    p.scale.set(0.8, 0.8, 1);
    p.material.opacity = 0.55;
  }
  marks.instanceMatrix.needsUpdate = true;
}

// ---------- engine sound (made in the browser) ----------
let audio = null, soundOn = true;
function startAudio() {
  const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
  if (!AC) return;
  if (audio) { if (audio.ctx.state !== 'running') audio.ctx.resume(); return; }
  const ctx = new AC();
  const master = ctx.createGain(), comp = ctx.createDynamicsCompressor();
  master.connect(comp);
  comp.connect(ctx.destination);
  const drive = ctx.createWaveShaper(), curve = new Float32Array(256);
  for (let i = 0; i < 256; i++) curve[i] = Math.tanh((i / 128 - 1) * 3);
  drive.curve = curve;
  const low = ctx.createBiquadFilter(), engine = ctx.createGain(), pulse = ctx.createGain();
  low.type = 'lowpass';
  low.Q.value = 3;
  drive.connect(low); low.connect(pulse); pulse.connect(engine); engine.connect(master);
  // [pitch multiple, wave, loudness]
  const voices = [[0.5, 'sawtooth', 0.5], [1, 'sawtooth', 0.4], [1.01, 'square', 0.2], [2, 'triangle', 0.25]].map(([mult, type, vol]) => {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type;
    g.gain.value = vol;
    o.connect(g); g.connect(drive); o.start();
    return { o, mult };
  });
  const lope = ctx.createOscillator(), depth = ctx.createGain();
  depth.gain.value = 0.25;
  lope.connect(depth); depth.connect(pulse.gain); lope.start();
  const buf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), data = buf.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  const noise = ctx.createBufferSource();
  noise.buffer = buf;
  noise.loop = true;
  const band = (freq, q) => {
    const f = ctx.createBiquadFilter(), g = ctx.createGain();
    f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q; g.gain.value = 0;
    noise.connect(f); f.connect(g); g.connect(master);
    return g;
  };
  const horn = ctx.createGain(), hornTone = ctx.createBiquadFilter();
  horn.gain.value = 0;
  hornTone.type = 'lowpass';
  hornTone.frequency.value = 2200;
  hornTone.connect(horn); horn.connect(master);
  for (const freq of [405, 510]) {
    const o = ctx.createOscillator();
    o.type = 'square';
    o.frequency.value = freq;
    o.connect(hornTone); o.start();
  }
  const siren = ctx.createGain(), wail = ctx.createOscillator(), sweep = ctx.createOscillator(), range = ctx.createGain();
  siren.gain.value = 0;
  wail.type = 'triangle';
  wail.frequency.value = 800;
  sweep.frequency.value = 0.7;
  range.gain.value = 250;
  sweep.connect(range); range.connect(wail.frequency);
  wail.connect(siren); siren.connect(master);
  wail.start(); sweep.start();
  audio = { siren, horn, ctx, master, low, engine, voices, lope, skid: band(1100, 6), air: band(500, 0.6) };
  noise.start();
}
addEventListener('pointerdown', startAudio);
addEventListener('touchend', startAudio);
addEventListener('keydown', startAudio);
// short toot from a waiting driver, quieter when far away
function beep(dist) {
  if (!audio || !soundOn || dist > 40) return;
  const { ctx, master } = audio, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = 'square';
  o.frequency.value = 350;
  g.gain.value = 0.12 * (1 - dist / 40);
  o.connect(g); g.connect(master);
  o.start(); o.stop(ctx.currentTime + 0.35);
}
let rpm = 900;
function sound(dt, sliding) {
  // five gears: revs climb, then fall at each shift
  const v = Math.abs(speed), tops = [5, 9, 13, 17.5, 23];
  let g = tops.findIndex(t => v < t);
  if (g < 0) g = 4;
  const low = g ? tops[g - 1] : 0;
  let target = 900 + (v - low) / (tops[g] - low) * 3800 + (g ? 1400 : 0) + (keys.gas ? 500 : 0);
  if (keys.gas && (v < 1 || keys.drift)) target = 4800;
  rpm += (target - rpm) * Math.min(1, dt * 9);
  if (!audio) return;
  const t = audio.ctx.currentTime, set = (param, val) => param.setTargetAtTime(val, t, 0.04);
  const f = rpm / 30;
  audio.voices.forEach(x => set(x.o.frequency, f * x.mult));
  set(audio.lope.frequency, f / 4);
  set(audio.low.frequency, 250 + rpm * 0.3 + (keys.gas ? 900 : 0));
  set(audio.engine.gain, keys.gas ? 0.32 : 0.17);
  set(audio.horn.gain, keys.horn ? 0.3 : 0);
  set(audio.siren.gain, cop.active ? 0.22 * Math.max(0.15, 1 - Math.hypot(cop.x - car.position.x, cop.z - car.position.z) / 100) : 0);
  set(audio.skid.gain, sliding ? 0.5 : 0);
  set(audio.air.gain, v * 0.006);
  set(audio.master.gain, soundOn && !document.hidden ? 0.8 : 0);
}
document.getElementById('sound').onclick = e => {
  soundOn = !soundOn;
  e.target.textContent = soundOn ? '🔊' : '🔇';
};

// ---------- no zoom on phones ----------
['gesturestart', 'gesturechange', 'dblclick'].forEach(n => document.addEventListener(n, e => e.preventDefault(), { passive: false }));
// cancel the browser's tap (which can zoom) and click the button ourselves
document.addEventListener('touchend', e => {
  if (!e.cancelable) return;
  e.preventDefault();
  const t = e.changedTouches[0], hit = document.elementFromPoint(t.clientX, t.clientY);
  if (hit && (hit === e.target || e.target.contains(hit))) e.target.click();
}, { passive: false });

// ---------- controls ----------
const keys = { left: false, right: false, gas: false, back: false, drift: false, horn: false };
document.querySelectorAll('[data-key]').forEach(btn => {
  const set = (v) => { keys[btn.dataset.key] = v; btn.classList.toggle('on', v); };
  btn.addEventListener('pointerdown', e => { e.preventDefault(); btn.setPointerCapture(e.pointerId); set(true); });
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(n => btn.addEventListener(n, () => set(false)));
  btn.addEventListener('contextmenu', e => e.preventDefault());
});
const keyMap = { ArrowLeft: 'left', a: 'left', ArrowRight: 'right', d: 'right', ArrowUp: 'gas', w: 'gas', ArrowDown: 'back', s: 'back', p: 'drift', P: 'drift', ' ': 'drift', h: 'horn', H: 'horn' };
addEventListener('keydown', e => { if (keyMap[e.key]) keys[keyMap[e.key]] = true; });
addEventListener('keyup', e => { if (keyMap[e.key]) keys[keyMap[e.key]] = false; });
addEventListener('blur', () => { for (const k in keys) keys[k] = false; });

let speed = 0, heading = 0, travel = 0, steer = 0;
function reset() {
  const p = spawnPoint();
  car.position.set(p.x, 0, p.z);
  speed = steer = 0;
  heading = travel = p.h;
  endChase();
  armed = true;
  camera.position.set(p.x - Math.sin(p.h) * 9, 4.8, p.z - Math.cos(p.h) * 9);
}
document.getElementById('reset').onclick = reset;
reset();

function resize() {
  renderer.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight;
  camera.fov = camera.aspect < 1 ? 75 : 60;
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize);
resize();

function hits(x, z) {
  if (!highway && (Math.abs(x) > 182 || Math.abs(z) > 182)) return true;
  // check the nose, middle and tail of the car
  return [-1.5, 0, 1.5].some(o => {
    const px = x + Math.sin(heading) * o, pz = z + Math.cos(heading) * o;
    if (highway) {
      const off = Math.abs(px - HW);
      if (Math.abs(junctionGap(pz)) < 5.8 ? off > 99 : off > 13.3 || off < 1.5) return true;
    }
    if ((highway ? hwCars : npcs).some(n => { const now = Math.hypot(car.position.x + Math.sin(heading) * o - n.x, car.position.z + Math.cos(heading) * o - n.z), next = Math.hypot(px - n.x, pz - n.z); return next < 2 && next < now; })) return true;
    if (cop.active) {
      const now = Math.hypot(car.position.x + Math.sin(heading) * o - cop.x, car.position.z + Math.cos(heading) * o - cop.z), next = Math.hypot(px - cop.x, pz - cop.z);
      if (next < 2 && next < now) return true;
    }
    return solids.some(s => Math.abs(px - s.x) < s.hx + 0.9 && Math.abs(pz - s.z) < s.hz + 0.9);
  });
}

const clock = new THREE.Clock();
const dial = document.getElementById('speed').getContext('2d');
let lang = 'ku';
const text = {
  en: { unit: 'km/h', reset: 'Reset car', other: 'کوردی بادینی', chase: '🚓 Police! Get far away and hide!', hiding: 'Hiding… stay away', escaped: 'You escaped!', busted: 'The police caught you!', limit: 'Speed limit' },
  ku: { unit: 'کم/دەمژمێر', reset: 'ترومبێلێ ڤەگەڕینە', other: 'English', chase: '🚓 پۆلیس! دوور بکەڤە و خۆ ڤەشێرە!', hiding: 'خۆ ڤەشارتن… دوور بمینە', escaped: 'تو ڕزگار بووی!', busted: 'پۆلیسی تو گرتی!', limit: 'سنوورێ لەزێ' }
};
const num = v => lang === 'ku' ? String(v).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[d]) : v;
function setLang() {
  document.getElementById('reset').textContent = text[lang].reset;
  document.getElementById('limitNum').textContent = num(LIMIT);
  document.getElementById('limitText').textContent = text[lang].limit;
}
setLang();
function gauge(kmh) {
  const at = v => Math.PI * (0.75 + 1.5 * v / 100);
  const line = (a, r1, r2, c, w) => {
    dial.strokeStyle = c; dial.lineWidth = w; dial.beginPath();
    dial.moveTo(150 + Math.cos(a) * r1, 150 + Math.sin(a) * r1);
    dial.lineTo(150 + Math.cos(a) * r2, 150 + Math.sin(a) * r2);
    dial.stroke();
  };
  dial.clearRect(0, 0, 300, 300);
  dial.fillStyle = '#1d1a26cc'; dial.beginPath(); dial.arc(150, 150, 146, 0, 7); dial.fill();
  dial.fillStyle = '#ffe2b8'; dial.textAlign = 'center'; dial.textBaseline = 'middle';
  dial.font = '600 22px system-ui';
  for (let v = 0; v <= 100; v += 10) {
    line(at(v), 120, 138, v >= LIMIT ? '#ff6a4d' : '#ffe2b8', 4);
    if (v % 20 === 0) dial.fillText(num(v), 150 + Math.cos(at(v)) * 98, 150 + Math.sin(at(v)) * 98);
  }
  line(at(Math.min(kmh, 100)), -15, 112, '#ff8a2a', 7);
  dial.font = '700 44px system-ui'; dial.fillText(num(kmh), 150, 215);
  dial.font = '600 20px system-ui'; dial.fillText(text[lang].unit, 150, 254);
}

// ---------- start screen, settings and language ----------
Object.assign(text.en, { by: 'Made by Mhamad', where: 'Where do you want to go?', city: '🏙️ City', hw: '🛣️ Highway', settings: 'Settings', place: 'Place', close: 'Close', locked: 'You can’t change place during a chase' });
Object.assign(text.ku, { by: 'چێکرنا Mhamad', where: 'تە دڤێت بچییە کیڤە؟', city: '🏙️ باژێڕ', hw: '🛣️ ڕێکا خێرا', settings: 'ڕێکخستن', place: 'جه', close: 'داخستن', locked: 'د دەمێ ڕاڤەکرنێ دا نەشێی جهی بگوهۆڕی' });
function translate() {
  document.querySelectorAll('[data-t]').forEach(e => e.textContent = text[lang][e.dataset.t]);
}
function changeLang() { lang = lang === 'en' ? 'ku' : 'en'; setLang(); translate(); }
function showMenu() {
  el('menuCity').disabled = el('menuHighway').disabled = cop.active;
  el('lockNote').hidden = !cop.active;
  el('menuCity').classList.toggle('on', !highway);
  el('menuHighway').classList.toggle('on', highway);
}
el('menubtn').onclick = () => {
  for (const k in keys) keys[k] = false;
  showMenu();
  el('menu').hidden = false;
};
el('menuClose').onclick = () => el('menu').hidden = true;
el('startLang').onclick = el('menuLang').onclick = changeLang;
for (const [id, toHighway] of [['menuCity', false], ['menuHighway', true]]) el(id).onclick = () => {
  if (cop.active) return showMenu();
  if (toHighway !== highway) go(toHighway);
  el('menu').hidden = true;
};
translate();

// ---------- start screen ----------
setTimeout(() => el('start').classList.add('ready'), 2500);
function go(toHighway) {
  highway = toHighway;
  reset();
  el('start').hidden = true;
}
el('goCity').onclick = () => go(false);
el('goHighway').onclick = () => go(true);

const want = new THREE.Vector3();
function loop() {
  requestAnimationFrame(loop);
  const dt = Math.min(clock.getDelta(), 0.05);

  if (bustedTime > 0) { speed = 0; for (const k in keys) keys[k] = false; }
  if (keys.gas) speed += 11 * dt;
  if (keys.back) speed -= (speed > 0 ? 22 : 7) * dt;
  if (!keys.gas && !keys.back) speed *= Math.pow(0.45, dt);
  speed = Math.max(-7, Math.min(22, speed));

  steer += (((keys.left ? 1 : 0) - (keys.right ? 1 : 0)) * 0.5 - steer) * Math.min(1, 8 * dt);
  const drifting = keys.drift && Math.abs(speed) > 4;
  if (keys.drift) speed *= Math.pow(0.8, dt);
  const oldHeading = heading;
  heading += steer * speed * dt * 0.45 / (1 + Math.abs(speed) * 0.04) * (drifting ? 1.7 : 1);
  // the car points one way but can slide another: low grip while drifting
  const slip = Math.atan2(Math.sin(heading - travel), Math.cos(heading - travel));
  travel += slip * Math.min(1, (drifting ? 1.3 : 9) * dt);
  const x = car.position.x + Math.sin(travel) * speed * dt;
  const z = car.position.z + Math.cos(travel) * speed * dt;
  if (hits(x, z)) {
    heading = oldHeading;
    travel = heading;
    speed *= -0.25; // bump
  } else {
    car.position.set(x, 0, z);
  }
  const sliding = Math.abs(speed) > 4 && (drifting || Math.abs(slip) > 0.18);
  if (sliding) smoke();
  puffs.forEach(p => {
    p.material.opacity = Math.max(0, p.material.opacity - dt * 0.7);
    p.scale.x = p.scale.y += dt * 2.5;
  });
  brakeMat.color.setHex(keys.back || keys.drift ? 0xff2a18 : 0x551410);
  sound(dt, sliding);
  sun.position.set(car.position.x - 30, 35, car.position.z + 18);
  sun.target.position.copy(car.position);
  car.rotation.y = heading;
  steerers.forEach(p => p.rotation.y = steer);
  wheels.forEach(w => w.rotation.x += speed * dt / 0.43);

  want.set(car.position.x - Math.sin(heading) * 9, 4.8, car.position.z - Math.cos(heading) * 9);
  moveArms(-steer * 2.4);
  if (highway) updateHighway(dt);
  else updateTraffic(dt);
  updateChunks();
  updatePolice(dt);
  updateSignals(dt);
  drawMap();
  if (bustedTime > 0) {
    // slow circle around the two cars, shaking at the moment of the catch
    const a = heading + 2.4 + (3 - bustedTime) * 0.6, shake = Math.max(0, bustedTime - 2.4);
    camera.position.set(car.position.x + Math.sin(a) * 9 + (Math.random() - 0.5) * shake, 4 + (Math.random() - 0.5) * shake, car.position.z + Math.cos(a) * 9);
    camera.lookAt(car.position.x, 1, car.position.z);
  } else if (firstPerson) {
    car.updateMatrixWorld();
    camera.position.copy(car.localToWorld(eye.set(0.4, 1.55, -0.22)));
    camera.lookAt(car.localToWorld(ahead.set(0.3, 0.9, 8)));
  } else {
    camera.position.lerp(want, 1 - Math.pow(0.02, dt));
    camera.lookAt(car.position.x, 1.4, car.position.z);
  }

  gauge(Math.round(Math.abs(speed) * 3.6));
  sky.position.copy(camera.position);
  sky.material.uniforms.time.value += dt;
  renderer.render(scene, camera);
}
loop();
