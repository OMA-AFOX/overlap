// A globe made of dots, lit by where the sun really is at the chosen moment.
import { AdditiveBlending, BackSide, BufferGeometry, CatmullRomCurve3, Color, Float32BufferAttribute, Group, Line, Mesh, MeshBasicMaterial, PerspectiveCamera, Points, Quaternion, Scene, ShaderMaterial, SphereGeometry, Vector3, WebGLRenderer } from './vendor/three.js';
import { DOTS, LAND } from './places.js';

const RAD = Math.PI / 180, COLOUR = { work: '#ffd34d', edge: '#ff9f80', night: '#8b92ff' };
export const onGlobe = (lat, lng, r = 1) => new Vector3(Math.cos(lat * RAD) * Math.sin(lng * RAD), Math.sin(lat * RAD), Math.cos(lat * RAD) * Math.cos(lng * RAD)).multiplyScalar(r);

export function makeGlobe(canvas, tags) {
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true }), scene = new Scene(), camera = new PerspectiveCamera(30, 1, 0.1, 20), world = new Group(), light = { value: new Vector3(0, 0, 1) }, size = { value: 3 };
  camera.position.z = 4.55; scene.add(world);

  const bits = Uint8Array.from(atob(LAND), (c) => c.charCodeAt(0)), at = [];
  for (let i = 0; i < DOTS; i++) if (bits[i >> 3] & (1 << (i & 7))) { const y = 1 - (2 * (i + 0.5)) / DOTS, v = onGlobe(Math.asin(y) / RAD, ((i * 2.399963229728653) % (2 * Math.PI)) / RAD - 180, 1.003); at.push(v.x, v.y, v.z); }
  const dots = new BufferGeometry(); dots.setAttribute('position', new Float32BufferAttribute(at, 3));
  world.add(new Points(dots, new ShaderMaterial({
    transparent: true, uniforms: { light, size },
    vertexShader: 'uniform vec3 light; uniform float size; varying float day, edge; void main(){ day = smoothstep(-.12, .2, dot(normalize(position), light)); vec4 v = modelViewMatrix * vec4(position, 1.); edge = smoothstep(.02, .35, dot(normalize(normalMatrix * normalize(position)), normalize(-v.xyz))); gl_PointSize = size * (.8 + .35 * day) / -v.z; gl_Position = projectionMatrix * v; }',
    fragmentShader: 'varying float day, edge; void main(){ float d = length(gl_PointCoord - .5); if (d > .5) discard; vec3 c = mix(vec3(.33, .38, .82), vec3(1., .96, .82), day); gl_FragColor = vec4(c, edge * mix(.62, 1., day) * smoothstep(.5, .38, d)); }',
  })));
  world.add(new Mesh(new SphereGeometry(1, 64, 48), new ShaderMaterial({
    uniforms: { light }, vertexShader: 'varying vec3 p, n; void main(){ p = normalize(position); n = normalize(normalMatrix * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: 'uniform vec3 light; varying vec3 p, n; void main(){ float s = dot(p, light), day = smoothstep(-.12, .22, s), dusk = exp(-pow((s - .02) * 9., 2.)); vec3 c = mix(vec3(.055, .065, .2), vec3(.2, .42, .86), day) + dusk * vec3(.5, .2, .12); c += pow(1. - max(0., n.z), 3.) * vec3(.2, .3, .7) * (.4 + day); gl_FragColor = vec4(c, 1.); }',
  })));
  scene.add(new Mesh(new SphereGeometry(1.16, 48, 32), new ShaderMaterial({
    side: BackSide, transparent: true, depthWrite: false, blending: AdditiveBlending,
    vertexShader: 'varying vec3 n; void main(){ n = normalize(normalMatrix * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: 'varying vec3 n; void main(){ float k = pow(max(0., -n.z * 1.45), 4.); gl_FragColor = vec4(.35, .5, 1., k * .7); }',
  })));

  let cities = [], extras = new Group(), aim = new Quaternion(), held = false, idle = 0; world.add(extras);
  const face = (v) => { // turn so that v is in front, with north still up
    const lng = Math.atan2(v.x, v.z), lat = Math.asin(v.y / v.length()); return new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), lat * 0.8).multiply(new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), -lng));
  };

  function setCities(list) {
    world.remove(extras); extras.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); }); extras = new Group(); world.add(extras); tags.replaceChildren();
    cities = list.map(({ name, lat, lng }) => {
      const p = onGlobe(lat, lng, 1.01), dot = new Mesh(new SphereGeometry(0.021, 16, 12), new MeshBasicMaterial()), halo = new Mesh(new SphereGeometry(0.042, 16, 12), new MeshBasicMaterial({ transparent: true, opacity: 0.35, depthWrite: false })), tag = document.createElement('span');
      dot.position.copy(p); halo.position.copy(p); extras.add(dot, halo); tags.append(tag); return { name, p, dot, halo, tag };
    });
    for (let i = 1; i < cities.length; i++) {
      const a = cities[0].p, b = cities[i].p, far = a.angleTo(b), path = Array.from({ length: 41 }, (_, k) => { const t = k / 40, s = Math.sin(far) || 1; return a.clone().multiplyScalar(Math.sin((1 - t) * far) / s).addScaledVector(b, Math.sin(t * far) / s).normalize().multiplyScalar(1.01 + Math.sin(t * Math.PI) * far * 0.14); });
      extras.add(new Line(new BufferGeometry().setFromPoints(new CatmullRomCurve3(path).getPoints(80)), new MeshLine()));
    }
    const mid = cities.reduce((t, c) => t.add(c.p), new Vector3()); if (mid.length() < 0.25) mid.copy(cities[0].p); mid.y = Math.max(-0.6 * mid.length(), Math.min(0.6 * mid.length(), mid.y)); aim = face(mid);
  }
  function MeshLine() { return new MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.55 }); }

  function setTime({ lat, lng }, kinds, clocks) {
    light.value.copy(onGlobe(lat, lng)); cities.forEach((c, i) => { const colour = new Color(COLOUR[kinds[i]]); c.dot.material.color.copy(colour); c.halo.material.color.copy(colour); c.tag.className = kinds[i]; c.tag.textContent = `${c.name} ${clocks[i]}`; });
  }

  let w = 1, h = 1;
  function resize() { const r = canvas.getBoundingClientRect(); if (!r.width) return; w = r.width; h = r.height; renderer.setPixelRatio(Math.min(2, devicePixelRatio || 1)); renderer.setSize(w, h, false); camera.aspect = w / h; camera.fov = w < h ? (2 * Math.atan(Math.tan(15 * RAD) * (h / w)) * 180) / Math.PI : 30; camera.updateProjectionMatrix(); size.value = Math.min(w, h) * renderer.getPixelRatio() * 0.036; }
  new ResizeObserver(resize).observe(canvas); resize();

  let from = null;
  canvas.addEventListener('pointerdown', (e) => { from = { x: e.clientX, y: e.clientY }; held = true; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', (e) => { if (!from) return; const k = 3.2 / Math.min(w, h), turn = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), (e.clientX - from.x) * k).multiply(new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), (e.clientY - from.y) * k)); world.quaternion.premultiply(turn); from = { x: e.clientX, y: e.clientY }; });
  for (const t of ['pointerup', 'pointercancel']) canvas.addEventListener(t, () => { from = null; held = false; idle = 3; });

  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, sway = new Quaternion(), up = new Vector3(0, 1, 0); let last = 0, first = true;
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000 || 0); last = now; idle -= dt;
    if (!held && idle <= 0) { sway.setFromAxisAngle(up, calm ? 0 : Math.sin(now / 4200) * 0.09); world.quaternion.slerp(sway.multiply(aim), first ? 1 : 1 - Math.exp(-2.6 * dt)); first = false; }
    renderer.render(scene, camera);
    const placed = [];
    for (const c of cities) {
      const v = c.p.clone().applyQuaternion(world.quaternion), show = v.z > 0.12, q = v.clone().project(camera), x = ((q.x + 1) / 2) * w, left = q.x > 0.35; let y = ((1 - q.y) / 2) * h;
      for (const o of placed) if (Math.abs(o.x - x) < 150 && Math.abs(o.y - y) < 27) y = o.y + (y >= o.y ? 27 : -27); if (show) placed.push({ x, y });
      c.tag.style.opacity = show ? 1 : 0; c.tag.style.transform = `translate(${x}px, ${y}px) translate(${left ? 'calc(-100% - 14px)' : '14px'}, -50%)`; c.halo.scale.setScalar(1 + (calm ? 0 : Math.sin(now / 500 + x) * 0.2));
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  return { setCities, setTime };
}
