/**
 * webgl-utils.ts - shader compilation / program linking helpers.
 */

/** A linked shader program and the locations of its uniforms. */
interface ShaderProgram<U extends string> {
  readonly program: WebGLProgram;
  readonly uniforms: Readonly<Record<U, WebGLUniformLocation | null>>;
}

function compileShader(gl: WebGL2RenderingContext, type: GLenum, source: string): WebGLShader {
  const shader = gl.createShader(type);
  if (!shader) throw new Error('gl.createShader failed');
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    const log = gl.getShaderInfoLog(shader);
    gl.deleteShader(shader);
    throw new Error('Shader compile error:\n' + log);
  }
  return shader;
}

/**
 * Compiles + links a program and looks up the listed uniforms. The names become the
 * keys of `uniforms`, so using a uniform that is not in the list is a compile-time error.
 */
function createProgram<const U extends string>(
  gl: WebGL2RenderingContext, vsSource: string, fsSource: string, uniformNames: readonly U[],
): ShaderProgram<U> {
  const program = gl.createProgram();
  if (!program) throw new Error('gl.createProgram failed');
  gl.attachShader(program, compileShader(gl, gl.VERTEX_SHADER, vsSource));
  gl.attachShader(program, compileShader(gl, gl.FRAGMENT_SHADER, fsSource));
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    throw new Error('Program link error:\n' + gl.getProgramInfoLog(program));
  }
  const uniforms = {} as Record<U, WebGLUniformLocation | null>;
  for (const name of uniformNames) {
    uniforms[name] = gl.getUniformLocation(program, name);
    if (uniforms[name] === null) console.warn(`Uniform ${name} not found (misspelled or unused in the shader)`);
  }
  return { program, uniforms };
}
