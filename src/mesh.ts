/**
 * mesh.ts - uploads indexed geometry to the GPU and draws it with gl.drawElements.
 *
 * A Mesh owns one Vertex Array Object (VAO) holding the vertex buffers
 * (position / normal / color) and the element (index) buffer.
 * `mode` is gl.TRIANGLES, gl.LINES or gl.POINTS.
 */
class Mesh {
  readonly mode: GLenum;
  readonly count: number;
  /** Triangles use the lit shader; lines and points use the color shader. */
  readonly lit: boolean;
  private readonly vao: WebGLVertexArrayObject;

  constructor(gl: WebGL2RenderingContext, geometry: Geometry, mode: GLenum) {
    this.mode = mode;
    this.count = geometry.indices.length;
    this.lit = mode === gl.TRIANGLES;

    const vao = gl.createVertexArray();
    if (!vao) throw new Error('gl.createVertexArray failed');
    this.vao = vao;
    gl.bindVertexArray(vao);
    Mesh.attribute(gl, 0, geometry.positions);
    if (geometry.normals) Mesh.attribute(gl, 1, geometry.normals);
    if (geometry.colors) Mesh.attribute(gl, 2, geometry.colors);

    // the element buffer binding is stored in the VAO
    const ibo = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(geometry.indices), gl.STATIC_DRAW);
    gl.bindVertexArray(null);
  }

  /** Creates a vertex buffer for a vec3 attribute and connects it to `location`. */
  private static attribute(gl: WebGL2RenderingContext, location: number, data: number[]): void {
    const vbo = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(location);
    gl.vertexAttribPointer(location, 3, gl.FLOAT, false, 0, 0);
  }

  draw(gl: WebGL2RenderingContext): void {
    gl.bindVertexArray(this.vao);
    gl.drawElements(this.mode, this.count, gl.UNSIGNED_SHORT, 0);
    gl.bindVertexArray(null);
  }
}
