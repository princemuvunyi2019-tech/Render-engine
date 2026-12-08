/**
 * camera.ts - dynamic camera controlled by a virtual trackball.
 *
 * The camera orbits a target point at some distance. Its orientation is a unit
 * quaternion. Dragging the mouse maps the start and end points onto a virtual
 * sphere; the rotation that takes one point to the other (axis = p0 x p1,
 * angle = acos(p0 . p1)) is applied to the scene. Rotating the scene by +angle
 * is the same as rotating the camera by -angle around the target.
 */

/** The view the camera starts in (and returns to on reset). */
interface CameraHome {
  target: Vec3;
  distance: number;
  yaw: number;     // radians, around Y
  pitch: number;   // radians, positive = looking down
}

class TrackballCamera {
  home: CameraHome;
  fovy = 45 * DEG;
  near = 0.1;
  far = 100;
  target: Vec3 = [0, 0, 0];
  distance = 1;
  orientation: Quat = [0, 0, 0, 1];

  constructor(target: Vec3, distance: number, yaw: number, pitch: number) {
    this.home = { target: [...target], distance, yaw, pitch };
    this.reset();
  }

  /** Back to the starting view. */
  reset(): void {
    this.target = [...this.home.target];
    this.distance = this.home.distance;
    this.orientation = Quat.multiply(
      Quat.fromAxisAngle([0, 1, 0], this.home.yaw),
      Quat.fromAxisAngle([1, 0, 0], -this.home.pitch));
  }

  /** Camera position in world space: target + orientation * (0, 0, distance). */
  get position(): Vec3 {
    return Vec3.add(this.target, Quat.rotate(this.orientation, [0, 0, this.distance]));
  }

  /** View matrix = inverse of the camera's world transform = R^T * T(-position). */
  viewMatrix(): Mat4 {
    const p = this.position;
    return Mat4.multiply(Mat4.fromQuat(Quat.conjugate(this.orientation)), Mat4.translation([-p[0], -p[1], -p[2]]));
  }

  projectionMatrix(aspect: number): Mat4 {
    return Mat4.perspective(this.fovy, aspect, this.near, this.far);
  }

  /**
   * Maps a point in normalized device coordinates (-1..1) onto the trackball:
   * a sphere of radius 1 near the center, blended into a hyperbolic sheet
   * further out so dragging outside the sphere still rotates smoothly.
   */
  static projectToSphere(x: number, y: number): Vec3 {
    const d2 = x * x + y * y;
    if (d2 <= 0.5) return [x, y, Math.sqrt(1 - d2)];
    return Vec3.normalize([x, y, 0.5 / Math.sqrt(d2)]);
  }

  /** Rotates for a mouse drag from (x0, y0) to (x1, y1), both in NDC. */
  trackballRotate(x0: number, y0: number, x1: number, y1: number): void {
    const p0 = TrackballCamera.projectToSphere(x0, y0);
    const p1 = TrackballCamera.projectToSphere(x1, y1);
    const axis = Vec3.cross(p0, p1);                 // in camera space
    if (Vec3.length(axis) < 1e-7) return;
    const angle = Math.acos(clamp(Vec3.dot(p0, p1), -1, 1)) * 2.0;   // 2.0 = sensitivity
    // camera-space axis -> post-multiply; negative angle because we move the camera, not the scene
    this.orientation = Quat.normalize(Quat.multiply(this.orientation, Quat.fromAxisAngle(axis, -angle)));
  }

  /** Mouse-wheel zoom: moves the camera toward / away from the target. */
  zoom(wheelDelta: number): void {
    this.distance = clamp(this.distance * Math.exp(wheelDelta * 0.001), 2, 40);
  }
}
