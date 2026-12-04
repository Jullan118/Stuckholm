import * as THREE from "three";
import { INK, makeInkMaterial } from "./inkMaterial";

// "Woven tiles" look for S:t Erik (after Julia's reference photo of a head
// covered in small glazed tiles woven in a basket pattern): the head is
// covered in small shiny tiles, and the shade of each tile draws the face,
// like pixels.
//
// How: first the head is drawn once, in the ink look, from the front into a
// small hidden picture (the "tone map"). Then each tile on the head takes
// one shade from that picture at its own spot, so eyes, nose, mouth and
// shadows become darker tiles.
export const WOVEN = {
  // Tile grid in the model's own units (metres in st-erik.glb). Each tile is
  // two cells long; tiles lie in 2 x 2 blocks, alternating lying and standing.
  cell: new THREE.Vector2(0.0042, 0.0036),
  gap: 0.12, // width of the dark seam between tiles (part of a cell)
  // Glaze colours, from the lightest tile to the darkest (greys, to match
  // the crown).
  shades: ["#dfe2e5", "#b9bdc2", "#8d9197", "#5b5f65", "#2a2c30"],
  seam: "#141518",
  variation: 0.07, // random brightness difference between tiles
  gloss: 0.9, // strength of the shiny highlight on each tile
  bulge: 0.7, // how rounded each tile is
  lightDir: new THREE.Vector3(-0.45, 0.55, 0.7).normalize(),
};

// Area of the model drawn into the tone map (model units), and its size.
const BAKE_MIN = new THREE.Vector2(-0.1, -0.003);
const BAKE_SIZE = 0.2;
const BAKE_RES = 512;

// Draws the head once, front on, in the ink look, into a hidden picture.
export function bakeToneMap(renderer: THREE.WebGLRenderer, source: THREE.Object3D) {
  const target = new THREE.WebGLRenderTarget(BAKE_RES, BAKE_RES, {
    generateMipmaps: true,
    minFilter: THREE.LinearMipmapLinearFilter,
    magFilter: THREE.LinearFilter,
  });
  const scene = new THREE.Scene();
  scene.background = new THREE.Color("#ffffff");
  const model = source.clone(true);
  const ink = makeInkMaterial();
  model.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (mesh.isMesh) mesh.material = ink;
  });
  // Drop any outline meshes the clone carried along.
  const outlines: THREE.Object3D[] = [];
  model.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (mesh.isMesh && (mesh.material as THREE.Material).side === THREE.BackSide) outlines.push(mesh);
  });
  outlines.forEach((o) => o.parent?.remove(o));
  model.position.set(0, 0, 0);
  model.rotation.set(0, 0, 0);
  model.scale.set(1, 1, 1);
  scene.add(model);
  model.updateMatrixWorld(true);
  ink.uniforms.uRootInv.value.copy(model.matrixWorld).invert();

  const cam = new THREE.OrthographicCamera(
    BAKE_MIN.x,
    BAKE_MIN.x + BAKE_SIZE,
    BAKE_MIN.y + BAKE_SIZE,
    BAKE_MIN.y,
    0.01,
    20
  );
  cam.position.set(0, 0, 5);
  cam.lookAt(0, 0, 0);
  // Ortho camera: point the ink's "towards the viewer" straight at +z.
  cam.position.set(0, 0, 5);

  const prev = renderer.getRenderTarget();
  renderer.setRenderTarget(target);
  renderer.render(scene, cam);
  renderer.setRenderTarget(prev);
  ink.dispose();
  return target;
}

export function makeWovenMaterial(toneMap: THREE.Texture) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTone: { value: toneMap },
      uBakeMin: { value: BAKE_MIN },
      uBakeSize: { value: BAKE_SIZE },
      // Averages the tone map over about half a tile, so thin lines still
      // darken the tiles they cross.
      uToneLod: { value: Math.log2((WOVEN.cell.x * 0.75 * BAKE_RES) / BAKE_SIZE) },
      // Tone of the plain grey face in the tone map (linear), = lightest tile.
      uFillTone: {
        value: (() => {
          const c = new THREE.Color(INK.fill);
          return (c.r + c.g + c.b) / 3;
        })(),
      },
      uCell: { value: WOVEN.cell },
      uGap: { value: WOVEN.gap },
      uShades: { value: WOVEN.shades.map((c) => new THREE.Color(c)) },
      uSeam: { value: new THREE.Color(WOVEN.seam) },
      uVar: { value: WOVEN.variation },
      uGloss: { value: WOVEN.gloss },
      uBulge: { value: WOVEN.bulge },
      uLight: { value: WOVEN.lightDir },
      uRootInv: { value: new THREE.Matrix4() },
    },
    vertexShader: `
      uniform mat4 uRootInv;
      varying vec3 vP;
      varying vec3 vN;
      varying vec3 vV;
      void main() {
        vP = (uRootInv * modelMatrix * vec4(position, 1.0)).xyz;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vN = normalize(normalMatrix * normal);
        vV = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      uniform sampler2D uTone;
      uniform vec2 uBakeMin;
      uniform float uBakeSize;
      uniform float uToneLod;
      uniform float uFillTone;
      uniform vec2 uCell;
      uniform float uGap;
      uniform vec3 uShades[5];
      uniform vec3 uSeam;
      uniform float uVar;
      uniform float uGloss;
      uniform float uBulge;
      uniform vec3 uLight;
      varying vec3 vP;
      varying vec3 vN;
      varying vec3 vV;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
      }

      void main() {
        // Which tile: 2 x 2 blocks; in every other block the two tiles lie
        // flat (stacked), in the others they stand (side by side).
        vec2 c = vP.xy / uCell;
        vec2 block = floor(c / 2.0);
        vec2 q = c - block * 2.0;
        bool isFlat = mod(block.x + block.y, 2.0) < 0.5;
        vec2 uv;          // position inside the tile, 0..1 both ways
        vec2 centre;      // tile centre, in cells
        float idx;
        if (isFlat) {
          idx = floor(q.y);
          uv = vec2(q.x / 2.0, fract(q.y));
          centre = block * 2.0 + vec2(1.0, idx + 0.5);
        } else {
          idx = floor(q.x);
          uv = vec2(fract(q.x), q.y / 2.0);
          centre = block * 2.0 + vec2(idx + 0.5, 1.0);
        }
        float rnd = hash(block * 2.0 + vec2(idx, isFlat ? 7.0 : 3.0));

        // Shade of this tile, from the tone map at the tile's centre.
        vec2 cp = centre * uCell;
        vec2 tuv = (cp - uBakeMin) / uBakeSize;
        float tone = dot(textureLod(uTone, tuv, uToneLod).rgb, vec3(0.333));
        // How dark this spot is: 0 = plain face, 1 = black ink.
        float k = clamp((uFillTone - tone) / uFillTone, 0.0, 1.0);
        k = pow(k, 0.6);
        // 0 = lightest glaze, 4 = darkest; a little randomness so plain
        // areas get a mix of the two lightest glazes, like the photo.
        float level = clamp(floor(k * 5.0 + (rnd - 0.35) * 0.7), 0.0, 4.0);
        vec3 col = uShades[0];
        for (int i = 1; i < 5; i++) {
          if (float(i) <= level) col = uShades[i];
        }
        col *= 1.0 + (rnd - 0.5) * 2.0 * uVar;

        // Seams: a rounded rectangle per tile; the long side of the tile
        // runs along x for isFlat tiles and along y for standing ones.
        vec2 halfSize = isFlat ? vec2(1.0, 0.5) : vec2(0.5, 1.0);
        vec2 p = (uv - 0.5) * halfSize * 2.0;           // in cells
        vec2 d = abs(p) - (halfSize - uGap * 0.5);
        float r = 0.18;
        float dist = length(max(d + r, 0.0)) - r;
        float seam = smoothstep(-0.02, 0.03, dist);

        // Each tile bulges across its short side, so it catches a highlight
        // like the glazed tiles in the photo.
        float t = isFlat ? (uv.y - 0.5) * 2.0 : (uv.x - 0.5) * 2.0;
        vec3 across = isFlat ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
        vec3 n = normalize(normalize(vN) + across * t * uBulge);
        vec3 v = normalize(vV);
        float diff = 0.65 + 0.35 * max(dot(n, uLight), 0.0);
        vec3 h = normalize(uLight + v);
        float spec = pow(max(dot(n, h), 0.0), 60.0) * uGloss;
        float rim = pow(1.0 - max(dot(n, v), 0.0), 3.0) * 0.25 * uGloss;
        // Ends of each tile dip under its neighbour (over-under weave).
        float along = isFlat ? abs(uv.x - 0.5) * 2.0 : abs(uv.y - 0.5) * 2.0;
        float dip = 1.0 - 0.18 * smoothstep(0.6, 1.0, along);

        vec3 tile = col * diff * dip + vec3(spec + rim);
        gl_FragColor = vec4(mix(tile, uSeam, seam), 1.0);
        #include <colorspace_fragment>
      }`,
  });
}
