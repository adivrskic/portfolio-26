import * as THREE from 'three'

/**
 * Makes an object's shaders ready ahead of its first draw, which would otherwise wait for them: as it will be drawn,
 * into the effects' buffer rather than straight to the screen (which takes shaders of their own).
 */
export function precompile(gl: THREE.WebGLRenderer, object: THREE.Object3D, camera: THREE.Camera, scene: THREE.Scene) {
  const probe = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType })
  const before = gl.getRenderTarget()
  gl.setRenderTarget(probe)
  const ready = gl.compileAsync(object, camera, scene)
  gl.setRenderTarget(before)
  ready.catch(() => {}).finally(() => probe.dispose())
}
