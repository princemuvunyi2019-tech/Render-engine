"use strict";
/**
 * math.ts - small linear-algebra helpers (vectors, quaternions, 4x4 matrices).
 *
 * Conventions (same as OpenGL / WebGL):
 *   - vectors are tuples [x, y, z]
 *   - quaternions are tuples [x, y, z, w]
 *   - 4x4 matrices are Float32Array(16) in COLUMN-MAJOR order: m[col * 4 + row]
 *   - right-handed coordinates, the camera looks down -Z, Y is up
 *
 * Each type has a companion object with the same name that holds its functions,
 * e.g. the type Vec3 and the functions Vec3.add, Vec3.cross, ...
 */
const DEG = Math.PI / 180;
function clamp(x, lo, hi) {
    return x < lo ? lo : (x > hi ? hi : x);
}
const Vec3 = {
    add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]],
    sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
    scale: (a, s) => [a[0] * s, a[1] * s, a[2] * s],
    dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
    cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
    length: (a) => Math.hypot(a[0], a[1], a[2]),
    normalize(a) {
        const l = Math.hypot(a[0], a[1], a[2]);
        return l > 1e-12 ? [a[0] / l, a[1] / l, a[2] / l] : [0, 0, 0];
    },
};
const Quat = {
    fromAxisAngle(axis, angle) {
        const n = Vec3.normalize(axis);
        const s = Math.sin(angle / 2);
        return [n[0] * s, n[1] * s, n[2] * s, Math.cos(angle / 2)];
    },
    /** Hamilton product a * b (rotation b is applied first, then a). */
    multiply(a, b) {
        const [ax, ay, az, aw] = a;
        const [bx, by, bz, bw] = b;
        return [
            aw * bx + ax * bw + ay * bz - az * by,
            aw * by - ax * bz + ay * bw + az * bx,
            aw * bz + ax * by - ay * bx + az * bw,
            aw * bw - ax * bx - ay * by - az * bz,
        ];
    },
    normalize(q) {
        const l = Math.hypot(q[0], q[1], q[2], q[3]) || 1;
        return [q[0] / l, q[1] / l, q[2] / l, q[3] / l];
    },
    conjugate: (q) => [-q[0], -q[1], -q[2], q[3]],
    /** Rotate vector v by unit quaternion q. */
    rotate(q, v) {
        const u = [q[0], q[1], q[2]];
        const t = Vec3.scale(Vec3.cross(u, v), 2);
        return Vec3.add(Vec3.add(v, Vec3.scale(t, q[3])), Vec3.cross(u, t));
    },
};
const Mat4 = {
    identity() {
        const m = new Float32Array(16);
        m[0] = m[5] = m[10] = m[15] = 1;
        return m;
    },
    clone: (m) => new Float32Array(m),
    /** Returns a * b. */
    multiply(a, b) {
        const out = new Float32Array(16);
        for (let c = 0; c < 4; c++) {
            const b0 = b[c * 4], b1 = b[c * 4 + 1], b2 = b[c * 4 + 2], b3 = b[c * 4 + 3];
            out[c * 4 + 0] = a[0] * b0 + a[4] * b1 + a[8] * b2 + a[12] * b3;
            out[c * 4 + 1] = a[1] * b0 + a[5] * b1 + a[9] * b2 + a[13] * b3;
            out[c * 4 + 2] = a[2] * b0 + a[6] * b1 + a[10] * b2 + a[14] * b3;
            out[c * 4 + 3] = a[3] * b0 + a[7] * b1 + a[11] * b2 + a[15] * b3;
        }
        return out;
    },
    translation(v) {
        const m = Mat4.identity();
        m[12] = v[0];
        m[13] = v[1];
        m[14] = v[2];
        return m;
    },
    scaling(v) {
        const m = Mat4.identity();
        m[0] = v[0];
        m[5] = v[1];
        m[10] = v[2];
        return m;
    },
    rotationX(a) {
        const m = Mat4.identity(), c = Math.cos(a), s = Math.sin(a);
        m[5] = c;
        m[6] = s;
        m[9] = -s;
        m[10] = c;
        return m;
    },
    rotationY(a) {
        const m = Mat4.identity(), c = Math.cos(a), s = Math.sin(a);
        m[0] = c;
        m[2] = -s;
        m[8] = s;
        m[10] = c;
        return m;
    },
    rotationZ(a) {
        const m = Mat4.identity(), c = Math.cos(a), s = Math.sin(a);
        m[0] = c;
        m[1] = s;
        m[4] = -s;
        m[5] = c;
        return m;
    },
    /** Rotation matrix of a unit quaternion. */
    fromQuat(q) {
        const [x, y, z, w] = q;
        const m = Mat4.identity();
        m[0] = 1 - 2 * (y * y + z * z);
        m[1] = 2 * (x * y + w * z);
        m[2] = 2 * (x * z - w * y);
        m[4] = 2 * (x * y - w * z);
        m[5] = 1 - 2 * (x * x + z * z);
        m[6] = 2 * (y * z + w * x);
        m[8] = 2 * (x * z + w * y);
        m[9] = 2 * (y * z - w * x);
        m[10] = 1 - 2 * (x * x + y * y);
        return m;
    },
    perspective(fovy, aspect, near, far) {
        const f = 1 / Math.tan(fovy / 2);
        const m = new Float32Array(16);
        m[0] = f / aspect;
        m[5] = f;
        m[10] = (far + near) / (near - far);
        m[11] = -1;
        m[14] = (2 * far * near) / (near - far);
        return m;
    },
    /** Inverse-transpose of the upper-left 3x3 (used to transform normals). */
    normalMatrix(m) {
        const a00 = m[0], a01 = m[1], a02 = m[2];
        const a10 = m[4], a11 = m[5], a12 = m[6];
        const a20 = m[8], a21 = m[9], a22 = m[10];
        const b01 = a22 * a11 - a12 * a21;
        const b11 = -a22 * a10 + a12 * a20;
        const b21 = a21 * a10 - a11 * a20;
        let det = a00 * b01 + a01 * b11 + a02 * b21;
        const out = new Float32Array(9);
        if (!det) {
            out[0] = out[4] = out[8] = 1;
            return out;
        }
        det = 1 / det;
        // inverse (column-major) ...
        const i00 = b01 * det, i01 = (-a22 * a01 + a02 * a21) * det, i02 = (a12 * a01 - a02 * a11) * det;
        const i10 = b11 * det, i11 = (a22 * a00 - a02 * a20) * det, i12 = (-a12 * a00 + a02 * a10) * det;
        const i20 = b21 * det, i21 = (-a21 * a00 + a01 * a20) * det, i22 = (a11 * a00 - a01 * a10) * det;
        // ... transposed
        out[0] = i00;
        out[1] = i10;
        out[2] = i20;
        out[3] = i01;
        out[4] = i11;
        out[5] = i21;
        out[6] = i02;
        out[7] = i12;
        out[8] = i22;
        return out;
    },
};
//# sourceMappingURL=math.js.map