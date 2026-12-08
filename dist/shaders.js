"use strict";
/**
 * shaders.ts - GLSL ES 3.00 shader sources and the uniforms each program uses.
 *
 * Attribute locations are fixed so every mesh (VAO) works with every program:
 *   0 = position, 1 = normal, 2 = color
 */
// ---------------------------------------------------------------------------
// Lit shader: Phong reflection model (ambient + diffuse + specular) evaluated
// per fragment (Phong shading) for a single point light.
// ---------------------------------------------------------------------------
const LIT_VS = `#version 300 es
layout(location = 0) in vec3 aPosition;
layout(location = 1) in vec3 aNormal;

uniform mat4 uModel;
uniform mat4 uView;
uniform mat4 uProjection;
uniform mat3 uNormalMatrix;   // inverse-transpose of the model matrix (3x3)

out vec3 vWorldPos;
out vec3 vNormal;

void main() {
  vec4 world = uModel * vec4(aPosition, 1.0);
  vWorldPos = world.xyz;
  vNormal = uNormalMatrix * aNormal;
  gl_Position = uProjection * uView * world;
}`;
const LIT_FS = `#version 300 es
precision highp float;

in vec3 vWorldPos;
in vec3 vNormal;

uniform vec3 uLightPos;       // world space
uniform vec3 uLightColor;
uniform vec3 uCameraPos;      // world space
uniform vec3 uColor;          // material color (ambient + diffuse)
uniform float uAmbient;       // ambient coefficient
uniform float uSpecular;      // specular coefficient
uniform float uShininess;     // Phong exponent

out vec4 fragColor;

void main() {
  vec3 N = normalize(vNormal);
  if (!gl_FrontFacing) N = -N;                 // two-sided lighting (ground plane seen from below)
  vec3 L = normalize(uLightPos - vWorldPos);   // to light
  vec3 V = normalize(uCameraPos - vWorldPos);  // to eye
  vec3 R = reflect(-L, N);                     // mirror direction

  float diffuse = max(dot(N, L), 0.0);
  float specular = diffuse > 0.0 ? pow(max(dot(R, V), 0.0), uShininess) : 0.0;

  vec3 color = uAmbient * uColor                       // ambient
             + diffuse * uLightColor * uColor          // diffuse (Lambert)
             + uSpecular * specular * uLightColor;     // specular (Phong)
  fragColor = vec4(color, 1.0);
}`;
const LIT_UNIFORMS = [
    'uModel', 'uView', 'uProjection', 'uNormalMatrix',
    'uLightPos', 'uLightColor', 'uCameraPos', 'uColor', 'uAmbient', 'uSpecular', 'uShininess',
];
// ---------------------------------------------------------------------------
// Color shader: unlit, per-vertex color. Used for LINES and POINTS.
// ---------------------------------------------------------------------------
const COLOR_VS = `#version 300 es
layout(location = 0) in vec3 aPosition;
layout(location = 2) in vec3 aColor;

uniform mat4 uModel;
uniform mat4 uView;
uniform mat4 uProjection;
uniform float uPointSize;

out vec3 vColor;

void main() {
  vColor = aColor;
  gl_Position = uProjection * uView * uModel * vec4(aPosition, 1.0);
  gl_PointSize = uPointSize;
}`;
const COLOR_FS = `#version 300 es
precision highp float;

in vec3 vColor;
uniform bool uRoundPoints;    // true when drawing gl.POINTS: cut the square sprite into a disc

out vec4 fragColor;

void main() {
  if (uRoundPoints && length(gl_PointCoord - vec2(0.5)) > 0.5) discard;
  fragColor = vec4(vColor, 1.0);
}`;
const COLOR_UNIFORMS = ['uModel', 'uView', 'uProjection', 'uPointSize', 'uRoundPoints'];
//# sourceMappingURL=shaders.js.map