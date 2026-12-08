/**
 * main.ts - WebGL setup, scene-graph construction, input handling and the render loop.
 */

interface Light {
  position: Vec3;   // world space
  color: Vec3;
  ambient: number;  // ambient coefficient
}

/** The running application (exposed as window.app for debugging in the browser console). */
interface App {
  gl: WebGL2RenderingContext;
  camera: TrackballCamera;
  root: SceneNode;
  light: Light;
  time: number;     // animation time in seconds
  paused: boolean;
}

interface Window {
  app?: App;
  __appReady?: boolean;   // set after the first frame is drawn (used by automated tests)
  __appError?: string;    // set if start-up or rendering fails
}

// ---------------------------------------------------------------------- meshes
/** All geometry is indexed and drawn with gl.drawElements. */
function createMeshes(gl: WebGL2RenderingContext) {
  return {
    box: new Mesh(gl, createBox(), gl.TRIANGLES),
    sphere: new Mesh(gl, createSphere(32, 20), gl.TRIANGLES),
    cylinder: new Mesh(gl, createCylinder(32), gl.TRIANGLES),
    ground: new Mesh(gl, createPlane(12), gl.TRIANGLES),
    grid: new Mesh(gl, createGrid(12, 24), gl.LINES),
    axes: new Mesh(gl, createAxes(1.5), gl.LINES),
    orbit: new Mesh(gl, createCircle(96, [0.7, 0.7, 0.75]), gl.LINES),
    ring: new Mesh(gl, createPointRing(120), gl.POINTS),
    lightPoint: new Mesh(gl, createPoint([1.0, 0.95, 0.55]), gl.POINTS),
  };
}
type Meshes = ReturnType<typeof createMeshes>;

// ----------------------------------------------------------------- scene graph
function buildScene(meshes: Meshes, light: Light): SceneNode {
  const root = new SceneNode('root');

  root.add(new SceneNode('ground', { mesh: meshes.ground, color: [0.5, 0.5, 0.53], specular: 0.1, shininess: 8 }));
  root.add(new SceneNode('grid', { mesh: meshes.grid, translation: [0, 0.01, 0] }));
  root.add(new SceneNode('axes', { mesh: meshes.axes, translation: [0, 0.02, 0] }));
  root.add(new SceneNode('light-marker', { mesh: meshes.lightPoint, translation: light.position, pointSize: 16 }));

  // --- Robot arm: base -> shoulder -> elbow -> wrist -> fingers.
  // Joint nodes hold the (animated) rotations; the visible parts are leaf nodes that
  // hold the scale, so a link's scale is not inherited by the links below it.
  const arm = root.add(new SceneNode('arm', { translation: [-2.5, 0, 0] }));
  const base = arm.add(new SceneNode('base', {
    update: (n, t) => { n.rotation[1] = 0.5 * t; },                       // turn around Y
  }));
  base.add(new SceneNode('base-geom', { mesh: meshes.cylinder, scale: [0.6, 0.3, 0.6], color: [0.35, 0.4, 0.5] }));

  const shoulder = base.add(new SceneNode('shoulder', {
    translation: [0, 0.3, 0],
    update: (n, t) => { n.rotation[2] = 0.5 * Math.sin(0.9 * t); },        // swing around Z
  }));
  shoulder.add(new SceneNode('shoulder-joint', { mesh: meshes.sphere, scale: [0.22, 0.22, 0.22], color: [0.75, 0.75, 0.78] }));
  shoulder.add(new SceneNode('upper-arm', { mesh: meshes.box, translation: [0, 0.75, 0], scale: [0.25, 1.5, 0.25], color: [0.85, 0.45, 0.2] }));

  const elbow = shoulder.add(new SceneNode('elbow', {
    translation: [0, 1.5, 0],
    update: (n, t) => { n.rotation[2] = 0.7 + 0.5 * Math.sin(1.3 * t); },  // bend around Z
  }));
  elbow.add(new SceneNode('elbow-joint', { mesh: meshes.sphere, scale: [0.18, 0.18, 0.18], color: [0.75, 0.75, 0.78] }));
  elbow.add(new SceneNode('forearm', { mesh: meshes.box, translation: [0, 0.6, 0], scale: [0.2, 1.2, 0.2], color: [0.9, 0.7, 0.2] }));

  const wrist = elbow.add(new SceneNode('wrist', {
    translation: [0, 1.2, 0],
    update: (n, t) => { n.rotation[1] = 1.5 * t; },                       // twist around Y
  }));
  const hand: Vec3 = [0.3, 0.7, 0.4];
  wrist.add(new SceneNode('palm', { mesh: meshes.box, translation: [0, 0.05, 0], scale: [0.45, 0.1, 0.2], color: hand }));
  for (const side of [-1, 1]) {
    wrist.add(new SceneNode(side < 0 ? 'finger-left' : 'finger-right', {
      mesh: meshes.box, translation: [0, 0.25, 0], scale: [0.07, 0.3, 0.14], color: hand,
      update: (n, t) => { n.translation[0] = side * (0.1 + 0.08 * (0.5 + 0.5 * Math.sin(3 * t))); },  // open / close
    }));
  }

  // --- Orbit system: spinning cube, a planet orbiting it, a moon orbiting the planet.
  const orbitSystem = root.add(new SceneNode('orbit-system', { translation: [2.5, 0, 0] }));
  orbitSystem.add(new SceneNode('pedestal', { mesh: meshes.cylinder, scale: [0.25, 0.9, 0.25], color: [0.45, 0.45, 0.5] }));

  const hub = orbitSystem.add(new SceneNode('hub', { translation: [0, 1.5, 0] }));
  hub.add(new SceneNode('cube', {
    mesh: meshes.box, scale: [0.6, 0.6, 0.6], color: [0.8, 0.25, 0.25], shininess: 64,
    update: (n, t) => { n.rotation[1] = 0.8 * t; n.rotation[0] = 0.5 * t; },
  }));
  hub.add(new SceneNode('planet-orbit', { mesh: meshes.orbit, scale: [1.5, 1.5, 1.5] }));
  hub.add(new SceneNode('point-ring', {
    mesh: meshes.ring, scale: [2.1, 1, 2.1], pointSize: 5,
    update: (n, t) => { n.rotation[1] = -0.25 * t; },
  }));

  const planetPivot = hub.add(new SceneNode('planet-pivot', { update: (n, t) => { n.rotation[1] = 0.7 * t; } }));
  const planet = planetPivot.add(new SceneNode('planet', { translation: [1.5, 0, 0] }));
  planet.add(new SceneNode('planet-geom', { mesh: meshes.sphere, scale: [0.28, 0.28, 0.28], color: [0.25, 0.5, 0.9], shininess: 64 }));
  planet.add(new SceneNode('moon-orbit', { mesh: meshes.orbit, scale: [0.55, 0.55, 0.55] }));

  const moonPivot = planet.add(new SceneNode('moon-pivot', { update: (n, t) => { n.rotation[1] = 2.2 * t; } }));
  moonPivot.add(new SceneNode('moon', { mesh: meshes.sphere, translation: [0.55, 0, 0], scale: [0.1, 0.1, 0.1], color: [0.85, 0.85, 0.8] }));

  return root;
}

// ------------------------------------------------------------------------ main
function byId<T extends HTMLElement>(id: string): T {
  const element = document.getElementById(id);
  if (!element) throw new Error(`Element #${id} not found`);
  return element as T;
}

function getWebGL2(canvas: HTMLCanvasElement): WebGL2RenderingContext {
  const gl = canvas.getContext('webgl2', { antialias: true });
  if (!gl) throw new Error('WebGL 2 is not supported by this browser.');
  return gl;
}

function errorMessage(e: unknown): string {
  return e instanceof Error ? e.message : String(e);
}

function showError(message: string): void {
  window.__appError = message;
  const status = document.getElementById('status');
  if (status) status.textContent = 'Error: ' + message;
  console.error(message);
}

function main(): void {
  const canvas = byId<HTMLCanvasElement>('glcanvas');
  const statusLine = byId<HTMLElement>('status');
  const gl = getWebGL2(canvas);

  const lit = createProgram(gl, LIT_VS, LIT_FS, LIT_UNIFORMS);          // triangles: Phong lighting + Phong shading
  const flat = createProgram(gl, COLOR_VS, COLOR_FS, COLOR_UNIFORMS);   // lines and points: per-vertex color

  const light: Light = { position: [3, 5, 4], color: [1, 1, 1], ambient: 0.2 };
  const root = buildScene(createMeshes(gl), light);
  const camera = new TrackballCamera([0, 1.3, 0], 9.5, 25 * DEG, 22 * DEG);
  const stack = new MatrixStack();

  const app: App = { gl, camera, root, light, time: 0, paused: false };
  window.app = app;

  // ------------------------------------------------------------------ rendering
  gl.clearColor(0.12, 0.12, 0.14, 1);
  gl.enable(gl.DEPTH_TEST);

  let dpr = 1;
  function resize(): void {
    dpr = window.devicePixelRatio || 1;
    const w = Math.max(1, Math.round(canvas.clientWidth * dpr));
    const h = Math.max(1, Math.round(canvas.clientHeight * dpr));
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    gl.viewport(0, 0, w, h);
  }

  let current: WebGLProgram | null = null;
  function use(p: { program: WebGLProgram }): void {
    if (current !== p.program) { gl.useProgram(p.program); current = p.program; }
  }

  /** Called by the scene-graph traversal for every node that has a mesh. */
  function drawNode(node: SceneNode, mesh: Mesh, model: Mat4): void {
    if (mesh.lit) {
      use(lit);
      gl.uniformMatrix4fv(lit.uniforms.uModel, false, model);
      gl.uniformMatrix3fv(lit.uniforms.uNormalMatrix, false, Mat4.normalMatrix(model));
      gl.uniform3fv(lit.uniforms.uColor, node.color);
      gl.uniform1f(lit.uniforms.uSpecular, node.specular);
      gl.uniform1f(lit.uniforms.uShininess, node.shininess);
    } else {
      use(flat);
      gl.uniformMatrix4fv(flat.uniforms.uModel, false, model);
      gl.uniform1f(flat.uniforms.uPointSize, node.pointSize * dpr);
      gl.uniform1i(flat.uniforms.uRoundPoints, mesh.mode === gl.POINTS ? 1 : 0);
    }
    mesh.draw(gl);
  }

  function render(): void {
    resize();
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    const view = camera.viewMatrix();
    const projection = camera.projectionMatrix(canvas.width / canvas.height);

    // per-frame uniforms
    use(lit);
    gl.uniformMatrix4fv(lit.uniforms.uView, false, view);
    gl.uniformMatrix4fv(lit.uniforms.uProjection, false, projection);
    gl.uniform3fv(lit.uniforms.uLightPos, light.position);
    gl.uniform3fv(lit.uniforms.uLightColor, light.color);
    gl.uniform1f(lit.uniforms.uAmbient, light.ambient);
    gl.uniform3fv(lit.uniforms.uCameraPos, camera.position);
    use(flat);
    gl.uniformMatrix4fv(flat.uniforms.uView, false, view);
    gl.uniformMatrix4fv(flat.uniforms.uProjection, false, projection);

    drawSceneGraph(root, stack, drawNode);
  }

  // ---------------------------------------------------------------------- input
  function toNdc(e: PointerEvent): [number, number] {
    const r = canvas.getBoundingClientRect();
    return [(2 * (e.clientX - r.left)) / r.width - 1, 1 - (2 * (e.clientY - r.top)) / r.height];
  }

  let dragFrom: [number, number] | null = null;
  canvas.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    dragFrom = toNdc(e);
    try { canvas.setPointerCapture(e.pointerId); } catch { /* synthetic events */ }
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!dragFrom) return;
    const to = toNdc(e);
    camera.trackballRotate(dragFrom[0], dragFrom[1], to[0], to[1]);
    dragFrom = to;
  });
  const endDrag = (): void => { dragFrom = null; };
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);

  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    camera.zoom(e.deltaMode === 1 ? e.deltaY * 33 : e.deltaY);   // deltaMode 1 = lines (Firefox)
  }, { passive: false });

  window.addEventListener('keydown', (e) => {
    if (e.code === 'Space') { app.paused = !app.paused; e.preventDefault(); }
    else if (e.key === 'r' || e.key === 'R') camera.reset();
  });

  // ------------------------------------------------------------------ main loop
  let last = performance.now(), fps = 60;
  const frame = (now: number): void => {
    const dt = Math.min((now - last) / 1000, 0.1);
    last = now;
    if (dt > 0) fps += (1 / dt - fps) * 0.05;
    if (!app.paused) app.time += dt;

    try {
      updateSceneGraph(root, app.time);   // kinematic animation
      render();
    } catch (e) { showError(errorMessage(e)); return; }

    statusLine.textContent = `t = ${app.time.toFixed(1)} s   ${app.paused ? '[paused]' : '[running]'}   ${Math.round(fps)} fps`;
    window.__appReady = true;
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

try {
  main();
} catch (e) {
  showError(errorMessage(e));
}
