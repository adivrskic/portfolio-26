import { extend } from '@react-three/fiber'
import {
  Color,
  DirectionalLight,
  Group,
  HemisphereLight,
  IcosahedronGeometry,
  InstancedMesh,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  PointLight,
  RingGeometry,
  ShadowMaterial,
  Sprite,
  SpriteMaterial,
} from 'three'

/**
 * The three.js classes the scene draws as elements (<mesh>, <planeGeometry> and so on), its own and those of drei's
 * Lightformer. Only these are registered, not all of three as R3F's <Canvas> would (see plugins/three.ts), so the
 * build leaves the rest of three out. A new element has to be added here: without it R3F stops with "… is not part
 * of the THREE namespace", in dev as in the build.
 */
extend({
  Color,
  DirectionalLight,
  Group,
  HemisphereLight,
  IcosahedronGeometry,
  InstancedMesh,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  PointLight,
  RingGeometry,
  ShadowMaterial,
  Sprite,
  SpriteMaterial,
})
