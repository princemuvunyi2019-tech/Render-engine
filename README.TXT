WebGL FINAL PROJECT - basic components
Introduction to Computer Graphics - Fall 2026 - Final Project
======================================================================

GROUP MEMBERS
-------------
  - [Name 1]
  - [Name 2]
  - [Name 3]


WHAT IT IS
----------
A small, self-contained WebGL 2 application written in TypeScript (no
external libraries, nothing loaded from the Internet). The scene has a
ground plane with a grid and coordinate axes, an animated robot arm, and
an orbit system: a spinning cube with a planet orbiting it and a moon
orbiting the planet, inside a ring of colored points. One point light
lights the scene; the light's position is shown by the yellow dot.

The short report (description + screenshots) is docs/Final_Project_Report.pdf.


HOW TO RUN
----------
Double-click index.html (or open it in Chrome, Edge or Firefox).
No web server, installation or internet connection is needed.
The browser must support WebGL 2 (all current desktop browsers do).

The source code is TypeScript (src/*.ts). Browsers cannot run TypeScript
directly, so index.html loads the compiled JavaScript in dist/, which is
already built and included.


BUILDING FROM SOURCE (only needed after changing src/*.ts)
----------------------------------------------------------
Requires Node.js. In this folder run:
    npm install        (once; installs the TypeScript compiler)
    npm run build      (compiles src/*.ts into dist/*.js)
or  npm run watch      (recompiles on every save)
Then reload index.html in the browser. If TypeScript is installed
globally, running "tsc" in this folder does the same as npm run build.
Do not edit dist/ by hand; it is overwritten by every build.


CONTROLS
--------
  Left mouse drag   rotate the camera (virtual trackball)
  Mouse wheel       zoom in / out
  Space             pause / resume the animation
  R                 reset the camera


BASIC COMPONENTS AND WHERE THEY ARE IMPLEMENTED
-----------------------------------------------
1. Indexed drawing with points, lines and triangles
   src/geometry.ts builds indexed geometry: every vertex is stored once and
                   referenced from an index list.
                     TRIANGLES: box, UV sphere, cylinder, ground plane
                     LINES:     grid (lattice points shared by up to four
                                segments), X/Y/Z axes, orbit circles
                     POINTS:    the ring of colored points, the light marker
   src/mesh.ts     uploads positions / normals / colors to vertex buffers and
                   the indices to an ELEMENT_ARRAY_BUFFER (one VAO per mesh),
                   then draws with gl.drawElements(mode, ...) where mode is
                   gl.TRIANGLES, gl.LINES or gl.POINTS.

2. Lighting and shading
   src/shaders.ts  LIT_VS / LIT_FS: Phong reflection model with ambient +
                   diffuse + specular terms for one point light. It is
                   evaluated per fragment (Phong shading) with the normal
                   interpolated across the triangle. Normals are transformed
                   with the normal matrix (inverse-transpose of the model
                   matrix, Mat4.normalMatrix in src/math.ts), so non-uniformly
                   scaled parts are lit correctly.
                   Lines and points use the unlit COLOR_VS / COLOR_FS shader.

3. Hierarchical transformations (scene graph + matrix stack)
   src/scenegraph.ts
                   SceneNode: translation, rotation (Euler angles) and scale
                   relative to the parent; local matrix M = T * Ry * Rx * Rz * S.
                   MatrixStack: push / multiply / pop.
                   drawSceneGraph(): depth-first traversal: push, multiply
                   by the node's local matrix, draw, visit the children, pop.
   src/main.ts     buildScene() builds the graph:
                     root
                      |- ground, grid, axes, light marker
                      |- arm -> base -> shoulder -> elbow -> wrist -> palm, fingers
                      '- orbit-system -> hub -> cube, orbit circle, point ring,
                                              planet-pivot -> planet -> moon-pivot -> moon
                   Joint nodes hold the rotations; the visible parts are leaf
                   nodes that hold the scale, so a part's scale is not
                   inherited by its children.

4. Kinematic animation
   Each animated node has an update(node, t) function (see buildScene() in
   src/main.ts) that sets its rotation or translation from the time t.
   updateSceneGraph() (src/scenegraph.ts) runs them every frame before
   drawing. Because the transforms are hierarchical, the motion adds up
   down the chain:
     - arm: base turns, shoulder swings, elbow bends, wrist twists,
       fingers open and close (translation)
     - cube spins; planet orbits the cube; moon orbits the planet;
       point ring turns

5. Dynamic camera (virtual trackball)
   src/camera.ts   TrackballCamera orbits a target point. A mouse drag maps
                   its start and end points onto a virtual sphere; the
                   rotation axis is p0 x p1 and the angle is acos(p0 . p1).
                   The camera orientation is kept as a quaternion. The view
                   matrix is the inverse of the camera transform. The mouse
                   wheel changes the distance to the target.


FILES
-----
  index.html            page, canvas and help overlay; loads dist/*.js
  src/math.ts           Vec3 / Quat / Mat4 types and functions, normal matrix
  src/webgl-utils.ts    shader compile / program link helpers
  src/shaders.ts        GLSL ES 3.00 shader sources and their uniform names
  src/geometry.ts       indexed geometry generators
  src/mesh.ts           VAO / vertex buffers / index buffer, drawElements
  src/scenegraph.ts     SceneNode, MatrixStack, traversal, animation update
  src/camera.ts         trackball camera
  src/main.ts           WebGL setup, scene graph, input, render loop
  dist/                 compiled JavaScript (generated by the build)
  tsconfig.json         TypeScript compiler settings (strict type checking)
  package.json          build scripts (npm run build / npm run watch)
  docs/                 report PDF and screenshots
