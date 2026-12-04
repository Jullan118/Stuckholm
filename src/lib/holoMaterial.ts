import * as THREE from "three";

// "Holographic artefact" material for the crown (after Julia's reference):
// dark, half-see-through frosted glass made of light, with thin white light
// lines on the edges, spikes and ornaments, faint digital grid lines in some
// areas, and soft silver-white reflections. Black and white only, little glow.
//
// The crown is drawn twice: first its far side (darker, so the inside reads
// as deep glass), then its near side. Switch back to the old material with
// CROWN_MATERIAL in StuckholmGlobe.tsx.
export const HOLO = {
  // Glass body: how see-through it is (0 = invisible, 1 = solid) where it
  // faces the viewer, and at its edges (glass gets more solid at grazing
  // angles).
  bodyAlpha: 0.95, // 5 % see-through
  edgeAlpha: 0.95,
  glass: "#b8bdc4", // tint of the glass (grey; the dark comes from the see-through)
  // Thin light lines along sharp edges and ornaments: strength and how
  // sharp an edge must be before it lights up.
  lineStrength: 0.55,
  lineThreshold: 0.6,
  // Light rim around the outline.
  rimStrength: 0.55,
  // Digital grid: line spacing (model units), and how much of the crown
  // shows it (0 = none, 1 = everywhere). Faint.
  gridSpacing: 0.0042, // crown file units (the crown is about 0.13 wide)
  gridCoverage: 0.45,
  gridStrength: 0, // off: no grid lines on the crown
  // Frost: fine grain in the glass.
  frost: 0.06,
  // Silver-white reflections from soft studio lights.
  reflection: 0.5,
  // Darker far side, for depth.
  backAlpha: 0.12,
};

const vertexShader = /* glsl */ `
  varying vec3 vN;
  varying vec3 vV;
  varying vec3 vP;      // position in the model's own units
  varying vec3 vWN;     // normal in world space
  varying vec3 vWV;     // direction to the camera in world space
  uniform mat4 uCrownInv; // world -> the crown file's own units
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vN = normalize(normalMatrix * normal);
    vV = normalize(-mv.xyz);
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vP = (uCrownInv * wp).xyz;
    vWN = normalize(mat3(modelMatrix) * normal);
    vWV = normalize(cameraPosition - wp.xyz);
    gl_Position = projectionMatrix * mv;
  }
`;

const fragmentShader = /* glsl */ `
  uniform vec3 uGlass;
  uniform float uBodyAlpha;
  uniform float uEdgeAlpha;
  uniform float uLine;
  uniform float uLineThreshold;
  uniform float uRim;
  uniform float uGridSpacing;
  uniform float uGridCoverage;
  uniform float uGridStrength;
  uniform float uFrost;
  uniform float uReflection;
  uniform float uOpacity;
  uniform float uBack;
  uniform float uMaxAlpha;
  varying vec3 vN;
  varying vec3 vV;
  varying vec3 vP;
  varying vec3 vWN;
  varying vec3 vWV;

  float hash(vec3 p) {
    return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453);
  }
  float noise(vec3 p) {
    vec3 i = floor(p);
    vec3 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float n = mix(
      mix(mix(hash(i), hash(i + vec3(1, 0, 0)), f.x),
          mix(hash(i + vec3(0, 1, 0)), hash(i + vec3(1, 1, 0)), f.x), f.y),
      mix(mix(hash(i + vec3(0, 0, 1)), hash(i + vec3(1, 0, 1)), f.x),
          mix(hash(i + vec3(0, 1, 1)), hash(i + vec3(1, 1, 1)), f.x), f.y),
      f.z);
    return n;
  }

  void main() {
    vec3 n = normalize(vN);
    if (!gl_FrontFacing) n = -n;
    vec3 v = normalize(vV);
    float facing = clamp(abs(dot(n, v)), 0.0, 1.0);
    float fres = pow(1.0 - facing, 2.5);

    // Glass body: see-through where it faces you, more solid at the edges.
    float alpha = mix(uBodyAlpha, uEdgeAlpha, fres);
    vec3 col = uGlass * (0.5 + 0.5 * fres);

    // Frost: fine grain, a little lighter and more solid in places.
    float grain = noise(vP * 2500.0);
    col += uFrost * (grain - 0.5);
    alpha += uFrost * 0.6 * grain;

    // Light lines on sharp edges, spikes and ornaments: where the surface
    // turns quickly from one pixel to the next.
    float crease = length(fwidth(vN));
    float line = smoothstep(uLineThreshold, uLineThreshold * 3.0, crease);
    // Rim of light along the outline.
    float rim = pow(1.0 - facing, 5.0) * uRim;

    // Digital grid lines, only in some areas (picked by slow noise).
    vec3 g = abs(fract(vP / uGridSpacing) - 0.5);
    float gl = 1.0 - smoothstep(0.0, 0.06, min(min(g.x, g.y), g.z));
    float area = smoothstep(1.0 - uGridCoverage, 1.0 - uGridCoverage + 0.15,
                            noise(vP * 40.0 + 3.1));
    float grid = gl * area * uGridStrength;

    // Silver-white reflections from soft studio lights (two softboxes and a
    // light from above), on the world-space reflection direction.
    vec3 r = reflect(-normalize(vWV), normalize(gl_FrontFacing ? vWN : -vWN));
    float box1 = smoothstep(0.75, 0.95, dot(r, normalize(vec3(-0.6, 0.5, 0.6))));
    float box2 = smoothstep(0.8, 0.97, dot(r, normalize(vec3(0.7, 0.3, 0.5))));
    float top = smoothstep(0.55, 0.9, r.y);
    float refl = (box1 + 0.6 * box2 + 0.35 * top) * uReflection;

    float light = max(max(line * uLine, rim), 0.0) + grid + refl;
    col = col + vec3(light);
    alpha = clamp(alpha + light * 0.8, 0.0, uMaxAlpha);

    if (uBack > 0.5) {
      // Far side: darker and more see-through, gives the glass depth.
      col *= 0.55;
      alpha *= 0.5;
    }
    gl_FragColor = vec4(min(col, vec3(1.0)), alpha * uOpacity);
    #include <colorspace_fragment>
  }
`;

function makeHolo(back: boolean) {
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uGlass: { value: new THREE.Color(HOLO.glass) },
      uBodyAlpha: { value: back ? HOLO.backAlpha : HOLO.bodyAlpha },
      uEdgeAlpha: { value: HOLO.edgeAlpha },
      uLine: { value: HOLO.lineStrength },
      uLineThreshold: { value: HOLO.lineThreshold },
      uRim: { value: HOLO.rimStrength },
      uGridSpacing: { value: HOLO.gridSpacing },
      uGridCoverage: { value: HOLO.gridCoverage },
      uGridStrength: { value: HOLO.gridStrength },
      uFrost: { value: HOLO.frost },
      uReflection: { value: HOLO.reflection },
      uOpacity: { value: 1 },
      uBack: { value: back ? 1 : 0 },
      uMaxAlpha: { value: HOLO.bodyAlpha },
      uCrownInv: { value: new THREE.Matrix4() },
    },
    vertexShader,
    fragmentShader,
    transparent: true,
    depthWrite: !back,
    side: back ? THREE.BackSide : THREE.FrontSide,
  });
  return mat;
}

/** Puts the holographic material on every mesh of the crown. Returns the
 *  materials, so the scroll fade can set their opacity (uniforms.uOpacity). */
export function applyHoloMaterial(crown: THREE.Object3D) {
  const front = makeHolo(false);
  const back = makeHolo(true);
  // Both sides share one "crown units" matrix, updated each frame.
  back.uniforms.uCrownInv = front.uniforms.uCrownInv;
  const meshes: THREE.Mesh[] = [];
  crown.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (mesh.isMesh) meshes.push(mesh);
  });
  meshes.forEach((mesh) => {
    mesh.material = front;
    mesh.renderOrder = 2.1;
    const far = new THREE.Mesh(mesh.geometry, back);
    far.renderOrder = 2;
    far.raycast = () => {};
    mesh.add(far);
  });
  return [front, back];
}
