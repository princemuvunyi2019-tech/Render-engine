/**
 * scenegraph.ts - hierarchical transformations.
 *
 *  SceneNode   : a node in the scene graph with its own translation / rotation / scale
 *                (relative to its parent), an optional mesh, and an optional
 *                update(node, t) function used for kinematic animation.
 *  MatrixStack : the classic matrix stack. Rendering traverses the graph depth-first:
 *                push -> multiply by the node's local matrix -> draw -> visit children -> pop.
 */

/** Animates a node: sets its rotation / translation / scale from the time t (seconds). */
type UpdateFn = (node: SceneNode, t: number) => void;

interface SceneNodeOptions {
  mesh?: Mesh | null;        // geometry drawn at this node (null = pure transform / joint node)
  color?: Vec3;              // material color for lit meshes
  shininess?: number;        // Phong exponent
  specular?: number;         // specular coefficient
  pointSize?: number;        // size in pixels when the mesh is drawn as POINTS
  translation?: Vec3;
  rotation?: Vec3;           // Euler angles in radians [x, y, z]
  scale?: Vec3;
  update?: UpdateFn;
}

class SceneNode {
  readonly name: string;
  mesh: Mesh | null;
  color: Vec3;
  shininess: number;
  specular: number;
  pointSize: number;
  translation: Vec3;
  rotation: Vec3;
  scale: Vec3;
  update: UpdateFn | null;
  readonly children: SceneNode[] = [];

  constructor(name: string, o: SceneNodeOptions = {}) {
    this.name = name;
    this.mesh = o.mesh ?? null;
    this.color = o.color ?? [0.8, 0.8, 0.8];
    this.shininess = o.shininess ?? 32;
    this.specular = o.specular ?? 0.5;
    this.pointSize = o.pointSize ?? 6;
    this.translation = o.translation ? [...o.translation] : [0, 0, 0];
    this.rotation = o.rotation ? [...o.rotation] : [0, 0, 0];
    this.scale = o.scale ? [...o.scale] : [1, 1, 1];
    this.update = o.update ?? null;
  }

  /** Adds a child and returns it, so hierarchies can be built in a chain. */
  add(child: SceneNode): SceneNode {
    this.children.push(child);
    return child;
  }

  /** Local transform relative to the parent: M = T * Ry * Rx * Rz * S. */
  localMatrix(): Mat4 {
    let m = Mat4.translation(this.translation);
    m = Mat4.multiply(m, Mat4.rotationY(this.rotation[1]));
    m = Mat4.multiply(m, Mat4.rotationX(this.rotation[0]));
    m = Mat4.multiply(m, Mat4.rotationZ(this.rotation[2]));
    m = Mat4.multiply(m, Mat4.scaling(this.scale));
    return m;
  }
}

class MatrixStack {
  private readonly stack: Mat4[] = [Mat4.identity()];

  top(): Mat4 {
    return this.stack[this.stack.length - 1];
  }

  /** Saves the current matrix (duplicates the top). */
  push(): void {
    this.stack.push(Mat4.clone(this.top()));
  }

  /** Restores the previously saved matrix. */
  pop(): void {
    if (this.stack.length === 1) throw new Error('MatrixStack underflow');
    this.stack.pop();
  }

  /** top = top * m  (m is applied in the current local coordinate system). */
  multiply(m: Mat4): void {
    this.stack[this.stack.length - 1] = Mat4.multiply(this.top(), m);
  }
}

/** Kinematic animation: runs every node's update(node, t) before drawing. */
function updateSceneGraph(node: SceneNode, t: number): void {
  if (node.update) node.update(node, t);
  for (const child of node.children) updateSceneGraph(child, t);
}

/**
 * Depth-first traversal with the matrix stack. drawNode(node, mesh, modelMatrix) is
 * called for every node that has a mesh; modelMatrix = product of all local
 * matrices from the root down to this node.
 */
function drawSceneGraph(
  node: SceneNode, stack: MatrixStack, drawNode: (node: SceneNode, mesh: Mesh, model: Mat4) => void,
): void {
  stack.push();
  stack.multiply(node.localMatrix());
  if (node.mesh) drawNode(node, node.mesh, stack.top());
  for (const child of node.children) drawSceneGraph(child, stack, drawNode);
  stack.pop();
}
