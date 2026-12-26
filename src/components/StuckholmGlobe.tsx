import * as React from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Billboard, Float, useGLTF } from "@react-three/drei";
import type { CrownTop } from "./EnterSign";
import GravityGrid, { type Well } from "./GravityGrid";
import * as THREE from "three";
import { preloadModel, useModelUrl, type ModelSource } from "@/lib/models";
import sterikFaceSvg from "@/assets/sterik-face.svg?raw";

// Julia's crown of 26 Dec ( "Stuck in Stockholm" engraved
// on its band), on the home page in detail. Both files are made by
// scripts/build-crown.mjs from Julia's Rhino export (5.2 million triangles
// brought down to 1 million, where no difference shows on screen). The header's small crown (CROWN_MODEL_URL) is the same
// crown, simplified, since it is shown tiny.
export const CROWN_DETAIL_MODEL_URL: string =
  (import.meta.env.VITE_CROWN_DETAIL_MODEL_URL as string | undefined) || "/models/crown-26dec-v2.glb";
export const CROWN_MODEL_URL: string =
  (import.meta.env.VITE_CROWN_MODEL_URL as string | undefined) || "/models/crown-small-26dec-v2.glb";
const CROWN_DETAIL: ModelSource = { name: "crown", url: CROWN_DETAIL_MODEL_URL };
const CROWN_SMALL: ModelSource = { name: "crown-small", url: CROWN_MODEL_URL };
// Crown width compared with the globe's (1 = as wide as the globe was).
const CROWN_SIZE = 1.15;
// Crown look: the globe's grey and see-through, plus darkened creases so the
// engravings show (option C).
const CROWN_CAVITY = 0; // off: the darkened creases looked blotchy
const CROWN_GREY = "#9fa3a9";
const BLOB_RADIUS = 3.2; // 20 % mindre än 4.0
// Scales the letter ring around the globe. 1 = as placed in blobben.glb.
const LETTER_SCALE = 1;

// Fragmentation: gap between parts, and how broken the band looks.
const PART_GAP = 0; // fraction of the globe's half-size
const BAND_HEIGHT = 0.25; // parts this close to the equator count as band
const BAND_EVERY = 2; // every third band part is broken
const BAND_BREAK = 0; // how far a broken band part is shifted sideways
const BAND_TWIST = 0; // radians a broken band part is turned

// Line-drawing look: white fill, anthracite grey (RAL 7016) for all details.
const INK = "#383e42";
const PAPER = "#ffffff";
// How opaque the globe is at the top of the page (1 = solid).
const GLOBE_START_OPACITY = 0.9; // 10 % transparent
// One number for the size of the globe AND the grid, so they change together.
// 1 = the size before the last +10 % step.
// Extra size for the globe and its letter ring only (2.86875 = 1.5x the previous 1.9125).
const GLOBE_SIZE = 2.86875;
// The dip under the globe: wider (2.25x the previous width) and shallower (1.6x the previous depth).
const DIP_SCALE = 2.25;
const DIP_DEPTH_SCALE = 1.6;
const SCENE_SIZE = 3.564; // 2x the previous 1.782, globe, grid and well all scale with it
// Open ring between the grid and the globe, in world units.
const GLOBE_WORLD_RADIUS = 3.2 * 1.08 * 2.17 * SCENE_SIZE; // blob radius after the group scales
const WELL_CENTER: [number, number] = [0, 3.8 * SCENE_SIZE]; // under the globe, in grid space
const GRID_GAP = -1; // negative: the grid stops just inside the globe's edge

// The grid sits here. The globe's dip is the main well; the sun and Earth each
// have their own smaller well, far back in the same net.
const GRID_POS: [number, number, number] = [0, 1.27 * SCENE_SIZE, -1.9 * SCENE_SIZE];
const MAIN_WELL: Well = {
  center: WELL_CENTER,
  depth: 10.12 * SCENE_SIZE * DIP_DEPTH_SCALE,
  falloff: 11.4 * SCENE_SIZE * DIP_SCALE,
};
// Camera: low and level, with the horizon visible behind the globe (the version the user preferred).
const CAM_X = 0;
const CAM_Y = 26.4; // 10 % higher than before (24 -> 26.4)
const CAM_Z = 189; // 10 % further back than before (172 -> 189)
const CAM_TARGET: [number, number, number] = [0, -0.6, 0];
// Light grey for the globe body.
const GLOBE_GREY = "#e4e7ea";
const CRACK_GREY = "#9aa1a6"; // lighter grey for cracks and scratches

// Night-sky navy at the top of the page, fading to white as you scroll.
const SKY_DARK = new THREE.Color("#000000"); // helsvart
const SKY_WHITE = new THREE.Color("#ffffff");
// Stars are white so they stay visible on the dark background.
const STAR = "#ffffff";


// Start fetching the right crown at once: the detailed one if the visitor lands
// on the home page (nothing else competes with it), otherwise the small one in
// the shop header. In the Shopify theme layout/theme.liquid starts the detailed
// one even earlier, before this script has loaded.
const LANDED_ON_HOME =
  window.location.pathname === "/" && ["", "#", "#/"].includes(window.location.hash);
preloadModel(LANDED_ON_HOME ? CROWN_DETAIL : CROWN_SMALL);

// The 16 "Raven" meshes are the letters; everything else is the blob.
// three.js turns spaces into underscores, so match on the prefix.
function isLetter(name: string) {
  // three.js replaces spaces with underscores in node names.
  const clean = name.replace(/ /g, "_");
  return clean.startsWith("Raven") || clean.startsWith("SVG_bandtext") || clean.startsWith("Skissbokstav") || clean.startsWith("Stuck_in") || clean.startsWith("Handskiss_versal");
}

// Splits the GLB into the blob (sits at the origin) and the letter ring
// (returned separately so it can orbit on its own).
export function createBlobFromModel(scene: THREE.Object3D, fillColor: string = GLOBE_GREY) {
  const root = scene.clone(true);

  // Size and centre come from the blob parts only, so the letters don't
  // change how big the globe is.
  const box = new THREE.Box3();
  root.children.forEach((child) => {
    if (!isLetter(child.name)) box.expandByObject(child);
  });
  const center = box.getCenter(new THREE.Vector3());
  const halfDiagonal = box.getSize(new THREE.Vector3()).length() / 2;
  const scale = BLOB_RADIUS / halfDiagonal;
  root.position.copy(center).multiplyScalar(-scale);
  root.scale.setScalar(scale);

  // The letters use the same placement as the globe, so the ring keeps the
  // proportions set in blobben.glb.
  const letters = new THREE.Group();
  letters.position.copy(root.position).multiplyScalar(LETTER_SCALE);
  letters.scale.setScalar(scale * LETTER_SCALE);


  const letterMeshes: THREE.Mesh[] = [];
  const blobMeshes: THREE.Mesh[] = [];
  root.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (!mesh.isMesh) return;
    // Geometry is shared with the cached GLTF, so work on a copy.
    // Materials are left exactly as they are in the GLB file.
    mesh.geometry = mesh.geometry.clone();
    if (isLetter(mesh.name)) {
      letterMeshes.push(mesh);
    } else {
      blobMeshes.push(mesh);
    }
  });

  // Letters are outlines: no solid fill, only a white edge line.
  letterMeshes.forEach((mesh) => {
    const edges = new THREE.EdgesGeometry(mesh.geometry, 20);
    const line = new THREE.LineSegments(
      edges,
      new THREE.LineBasicMaterial({ color: PAPER })
    );
    mesh.add(line);
    mesh.material = new THREE.MeshBasicMaterial({
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
  });

  // Move the letters out of the blob after the walk, so the tree isn't
  // changing while it is being traversed.
  letterMeshes.forEach((mesh) => {
    root.remove(mesh);
    letters.add(mesh);
  });

  // Fragmentation: every blob part is pushed a little away from the globe's
  // centre, which opens the seams between parts into gaps. Parts near the
  // band (the equator) are also shifted sideways and turned, so the band
  // looks broken. Values are fractions of the globe's half-size.
  const halfSize = halfDiagonal;
  blobMeshes.forEach((mesh, index) => {
    mesh.geometry.computeBoundingBox();
    const local = mesh.geometry.boundingBox!.getCenter(new THREE.Vector3());
    mesh.updateMatrix();
    const inRoot = local.applyMatrix4(mesh.matrix);
    const dir = inRoot.clone().sub(center);
    if (dir.lengthSq() === 0) return;
    dir.normalize();
    mesh.position.addScaledVector(dir, halfSize * PART_GAP);

    const nearBand = Math.abs(inRoot.y - center.y) < halfSize * BAND_HEIGHT;
    if (nearBand && index % BAND_EVERY === 0) {
      const tangent = new THREE.Vector3(-dir.z, 0, dir.x).normalize();
      mesh.position.addScaledVector(tangent, halfSize * BAND_BREAK);
      mesh.rotation.y += BAND_TWIST;
    }
    mesh.updateMatrix();
  });


  // Globe and band: solid grey, 95 % opaque (5 % see-through). Each mesh gets
  // its own material copy so the cached GLB materials are not changed.
  blobMeshes.forEach((mesh) => {
    const original = mesh.material as THREE.MeshStandardMaterial;
    const mat = original.clone();
    // Cracks and scratches come in as the near-black material. Keep them as
    // their own, lighter grey so they still show against the globe.
    const isCrack = original.color.r < 0.3 && original.color.g < 0.3 && original.color.b < 0.3;
    mat.color = new THREE.Color(isCrack ? CRACK_GREY : GLOBE_GREY);
    mat.userData.baseColor = mat.color.clone();
    mat.transparent = true;
    mat.opacity = GLOBE_START_OPACITY;
    mat.depthWrite = true;
    mesh.material = mat;
  });

  return { blob: root, letters };
}

// The old globe is never shown any more: it only gave the crown its size and
// place. This empty box has exactly the globe body's measurements, so the
// crown stays as it was without fetching the globe's 1.4 MB file.
function globeStandIn() {
  const box = new THREE.Box3(new THREE.Vector3(-0.113897, 0.010032, -0.113900), new THREE.Vector3(0.113235, 0.299809, 0.113900));
  const size = box.getSize(new THREE.Vector3());
  const geometry = new THREE.BoxGeometry(size.x, size.y, size.z).translate(
    ...(box.getCenter(new THREE.Vector3()).toArray() as [number, number, number])
  );
  const root = new THREE.Group();
  root.add(new THREE.Mesh(geometry, new THREE.MeshStandardMaterial()));
  return root;
}

// The globe's parts with the crown in place of the globe body: the body is
// hidden (it only gives the size and centre), the crown is centred where the
// globe was and scaled to its width, and the letter cross on top is dropped.
export function createCrownScene(
  globeScene: THREE.Object3D,
  crownScene: THREE.Object3D,
  metal = false,
  ownText = false, // the crown file brings its own text: drop the old letter ring
  dropLetters = ownText // drop the old letter ring (also without own text)
) {
  const parts = createBlobFromModel(globeScene);
  const { blob, letters } = parts;
  blob.updateMatrixWorld(true);
  const globeBox = new THREE.Box3().setFromObject(blob);
  const globeSize = globeBox.getSize(new THREE.Vector3());
  const globeCentre = globeBox.getCenter(new THREE.Vector3());
  blob.children.forEach((child) => (child.visible = false));
  // Where the old letter ring sat (the one on aquam3ss.com/no1), so a crown
  // with its own text can put that text in the same place and size.
  letters.updateMatrixWorld(true);
  const oldRing = new THREE.Box3().setFromObject(letters);
  letters.children
    .filter((child) => dropLetters || child.name.replace(/ /g, "_").startsWith("Handskiss_versal"))
    .forEach((child) => letters.remove(child));

  const crown = crownScene.clone(true);
  crown.updateMatrixWorld(true);
  // Each part's place in the crown file's own units (the compressed file
  // stores its points scaled; this undoes that), for the wear (addWear).
  const crownInverse = crown.matrixWorld.clone().invert();
  crown.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) {
      child.userData.wearMatrix = crownInverse.clone().multiply(child.matrixWorld);
    }
  });
  const box = new THREE.Box3().setFromObject(crown);
  const size = box.getSize(new THREE.Vector3());
  const centre = box.getCenter(new THREE.Vector3());
  // Size in the blob's own units (the blob is scaled), so divide by its scale.
  // With its own text ring the box is wider than the crown itself (ring
  // 0.0792 vs crown 0.0643 in the file), so it is scaled up to keep the crown
  // as big as before.
  const sizeFactor = ownText ? 0.0792 / 0.0643 : 1;
  const scale =
    (Math.max(globeSize.x, globeSize.z) * CROWN_SIZE * sizeFactor) / Math.max(size.x, size.z) / blob.scale.x;
  crown.scale.setScalar(scale);
  const localCentre = blob.worldToLocal(globeCentre.clone());
  crown.position.copy(localCentre).sub(centre.multiplyScalar(scale));

  crown.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (!mesh.isMesh) return;
    const mat = (mesh.material as THREE.MeshPhysicalMaterial).clone();
    // The crown's spikes are thin sheets with no thickness: draw both sides,
    // or a sheet seen from behind vanishes and you see through the crown.
    mat.side = THREE.DoubleSide;
    if (mat.isMeshPhysicalMaterial) {
      mat.clearcoat = 0;
      mat.transmission = 0;
    }
    if (metal) {
      mat.color = new THREE.Color("#d6d9de");
      mat.metalness = 1;
      mat.roughness = 0.22;
    } else {
      // Like the globe on aquam3ss.com/no1 (its grey through its texture came
      // out mid grey): mid grey, matt, 10 % see-through.
      mat.color = new THREE.Color(CROWN_GREY);
      mat.metalness = 0;
      mat.roughness = 0.72;
      mat.userData.baseColor = mat.color.clone();
      mat.transparent = true;
      mat.opacity = GLOBE_START_OPACITY;
      mat.depthWrite = true;
      if (CROWN_CAVITY > 0) {
        mat.onBeforeCompile = (shader) => {
          shader.fragmentShader = shader.fragmentShader.replace(
            "#include <dithering_fragment>",
            `#include <dithering_fragment>
            float cav = length(fwidth(normal)) * ${(CROWN_CAVITY * 3).toFixed(2)};
            gl_FragColor.rgb *= 1.0 - clamp(cav, 0.0, 0.7);`
          );
        };
      }
    }
    mesh.material = mat;
  });
  blob.add(crown);
  return { ...parts, oldRing };
}

// The crown comes up out of the dark when it has loaded (seconds).
const APPEAR_SECONDS = 1.4;

// Metal highlights: tones up to HIGHLIGHT_KNEE are left as they are, brighter
// ones are rolled off softly instead of clipping to a flat white, so the
// surface stays visible also where the light hits hardest.
const HIGHLIGHT_KNEE = 0.3;
function softHighlights(mat: THREE.Material, appear: { value: number }) {
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uAppear = appear;
    const k = HIGHLIGHT_KNEE.toFixed(3);
    shader.fragmentShader = `uniform float uAppear;\n${shader.fragmentShader}`.replace(
      "#include <colorspace_fragment>",
      `gl_FragColor.rgb *= uAppear;
      {
        float peak = max(gl_FragColor.r, max(gl_FragColor.g, gl_FragColor.b));
        if (peak > ${k}) {
          float rolled = 1.0 - (1.0 - ${k}) * (1.0 - ${k}) / (peak + 1.0 - 2.0 * ${k});
          gl_FragColor.rgb *= rolled / peak;
        }
      }
      #include <colorspace_fragment>`
    );
  };
  mat.customProgramCacheKey = () => "soft-highlights";
}

type DragState = { dragging: boolean; deltaX: number; deltaY: number };

// Shared between the 3D scene and the custom cursor drawn on top of it.
// The scene writes where the globe is on screen and whether the mouse is over
// it; the cursor reads that every frame.
type InteractState = {
  // Mouse position in the canvas, -1..1 (null when the mouse is outside).
  pointer: THREE.Vector2 | null;
  // Globe centre and radius on screen, in pixels from the canvas top left.
  globeX: number;
  globeY: number;
  globeR: number;
  // True while the mouse is over the globe (and the globe is still visible).
  hovering: boolean;
  // False once the globe has faded out on scroll.
  active: boolean;
};

// How much of the globe's outline counts as "over the globe" (1 = its full
// bounding circle; a bit less, since the blob is not perfectly round).
const HOVER_RADIUS = 0.85;

// The crown stands straight up (no lean) and keeps spinning on its own.
// Sideways drag spins it faster or backwards; it never tips over.
const LEAN_START = 0;
// How far above the screen's centre the crown sits (world units; about
// 8 % of the screen height).
// The home crown (with its text): 30 % bigger, then 10 % smaller (1.3 x 0.9).
const HOME_CROWN_SCALE = 1.17;
const CROWN_LIFT = 9; // 1.5 units = about 1 % of the screen height (was 16.5, then 5 % lower)
// The text that circles the crown: white outlines like on aquam3ss.com/no1.
// Turned off (9 Dec): the crown now has "Stuck in Stockholm" engraved on its
// band. Set to true to bring the ring back as it was.
const SHOW_TEXT_RING = false;

// The glitch on the home page ("myrornas krig", 10 Dec): every 20 s the sky
// turns to black and white TV static for a moment. The crown stays where it
// is, on top, and S:t Erik's face (Julia's drawing) shows under it, as if he
// wears the crown. Times in seconds.
// Which glitch the home page uses: "blue" (blue wash, red and blue edges,
// sideways jerks, in index.css) or "static" (TV static). S:t Erik's face
// shows under the crown in both. Julia chose "blue" with the face on 10 Dec.
const GLITCH_STYLE: "blue" | "static" = "blue";
// Times in seconds. The blue glitch's strong part is 0.3 s (its scan lines
// fade out over 0.4 s more, see index.css); the face shows for that 0.3 s.
// Blue: every 8 s for 0.4 s, the first one 4 s after the page opens (Julia, 10 Dec), with the blue signal-fault picture behind the crown (Julia's
// reference of 10 Dec: blocky blue pixel faults, scan lines, a bright cyan
// band across the middle) and the CSS blue wash and jerks on top.
const GLITCH = GLITCH_STYLE === "blue" ? { every: 8, start: 4, duration: 0.4 } : { every: 20, start: 1, duration: 0.8 };
// The face's size and place: width compared with the crown's, and how far
// (as a share of the crown's height) its top reaches up behind the band.
const FACE = { widthOfCrown: 0.82, tuckUnderBand: 0.06 };
// How far into the glitch we are (0-1), or -1 when there is no glitch.
// Seconds since the latest glitch started (-1 before the first one).
function glitchPhaseRaw(t: number) {
  return t < GLITCH.start ? -1 : (t - GLITCH.start) % GLITCH.every;
}
function glitchPhase(t: number) {
  const p = (t - GLITCH.start) % GLITCH.every;
  return p >= 0 && p < GLITCH.duration ? p / GLITCH.duration : -1;
}
// A broken signal flickers: the static (and the face) drop out for a frame
// or two now and then while the glitch lasts.
function glitchFlicker(t: number) {
  const step = Math.floor(t * 30);
  const h = Math.sin(step * 91.7) * 43758.5453;
  return h - Math.floor(h) > 0.12 ? 1 : 0;
}
// scale 1 = as big as the text is in Julia's crown file.
// Moves every letter of a ring of text outward by `amount` of its distance
// from the ring's centre (0.15 = 15 % further out), without resizing it.
function spreadLetters(source: THREE.BufferGeometry, amount: number) {
  const geo = source.clone();
  const src = geo.getAttribute("position");
  const pos = new THREE.BufferAttribute(new Float32Array(src.count * 3), 3);
  for (let i = 0; i < src.count; i++) pos.setXYZ(i, src.getX(i), src.getY(i), src.getZ(i));
  geo.setAttribute("position", pos);
  // Group the vertices into connected pieces (union-find over the triangles).
  const parent = new Int32Array(pos.count).map((_, i) => i);
  const find = (i: number): number => {
    while (parent[i] !== i) i = parent[i] = parent[parent[i]];
    return i;
  };
  const index = geo.getIndex();
  if (index) {
    for (let t = 0; t < index.count; t += 3) {
      const a = find(index.getX(t));
      parent[find(index.getX(t + 1))] = a;
      parent[find(index.getX(t + 2))] = a;
    }
  }
  geo.computeBoundingBox();
  const centre = geo.boundingBox!.getCenter(new THREE.Vector3());
  const sum = new Map<number, [number, number, number]>();
  for (let i = 0; i < pos.count; i++) {
    const r = find(i);
    const s = sum.get(r) ?? [0, 0, 0];
    s[0] += pos.getX(i);
    s[1] += pos.getZ(i);
    s[2] += 1;
    sum.set(r, s);
  }
  const shift = new Map<number, [number, number]>();
  sum.forEach(([x, z, n], r) => {
    shift.set(r, [(x / n - centre.x) * amount, (z / n - centre.z) * amount]);
  });
  for (let i = 0; i < pos.count; i++) {
    const [dx, dz] = shift.get(find(i))!;
    pos.setX(i, pos.getX(i) + dx);
    pos.setZ(i, pos.getZ(i) + dz);
  }
  geo.computeBoundingBox();
  geo.computeBoundingSphere();
  return geo;
}

// heightOnCrown: where the ring's middle sits, 0 = crown's bottom, 1 = top.
// opacity 0.9 = 10 % see-through; heightOnCrown 0.171 = about 8 px above 0.15 on a laptop screen.
const TEXT_RING = { scale: 0.765, heightOnCrown: 0.171, opacity: 0.9, spread: 0.15, color: "#ffffff" }; // white on the black sky // scale 0.765 = 10 % smaller than 0.85
// The home crown's material: pewter (tenn).
// Home page lights (only the home crown; the header crown is unchanged).
const HOME_LIGHT = { ambient: 0.55, key: 1.2, raking: 2.6, rim: 1.1 };
// Wear and tear on the pewter crowns (both the home crown and the header's
// small one): a crown that has been around a while, but not much yet.
// - oxide: tarnish in a few larger areas (not spread everywhere), black-grey
//   rather than brown (like a black and white photo of oxidised metal),
//   strongest in the creases of those areas, where it is never polished off;
// - gouges: a few scrapes where it has rubbed against something (GOUGES);
// - dents: a couple of spots where it has been knocked (DENTS);
// - scratches: faint fine hairlines here and there.
// Gouges and dents tilt the surface in the lighting, so they read as real
// marks in the metal. Everything is in the crown's own space, so the marks
// stay put as it spins. The crown file is about 0.13 units across, 0.076
// high; the band runs round its lower part.
// Off (10 Dec): Julia preferred the crown clean, as before the wear.
const SHOW_WEAR = false;
const WEAR = {
  oxide: 0.55, // how dark the tarnish gets at most (0-1)
  oxideAreas: 0.3, // how much of the crown has tarnished areas (0-1)
  oxideInCreases: 0.5, // extra tarnish in creases, inside those areas (0-1)
  scratches: 0.14, // how visible the fine scratches are (0-1)
  gouges: 1, // how strong the scrapes and dents are (0-1)
};
// Scrapes on the band's outside: from [angle, height] to [angle, height]
// (angle in radians round the crown, height in file units).
const GOUGES: [number, number, number, number][] = [
  [0.55, 0.011, 0.95, 0.019],
  [2.62, 0.024, 2.74, 0.007],
  [4.35, 0.016, 4.95, 0.0145],
];
// Knocks: [angle, height, radius].
const DENTS: [number, number, number][] = [
  [1.85, 0.024, 0.004],
  [5.55, 0.008, 0.0035],
];

function addWear(mat: THREE.MeshStandardMaterial, wearMatrix: THREE.Matrix4 = new THREE.Matrix4()) {
  mat.customProgramCacheKey = () => "crown-wear-3";
  const n = (v: number) => v.toFixed(5);
  const gougeCode = GOUGES.map(
    ([a1, y1, a2, y2]) => `wGouge(sp, vec2(${n(a1)}, ${n(y1)}), vec2(${n(a2)}, ${n(y2)}), hG, fresh);`
  ).join("\n");
  const dentCode = DENTS.map(([a, y, r]) => `wDent(sp, vec2(${n(a)}, ${n(y)}), ${n(r)}, hG, dark, fresh);`).join("\n");
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.wearMatrix = { value: wearMatrix };
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nuniform mat4 wearMatrix;\nvarying vec3 vWearPos;\nvarying vec3 vWearNrm;")
      .replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nvWearPos = (wearMatrix * vec4(position, 1.0)).xyz;\nvWearNrm = normalize(mat3(wearMatrix) * normal);"
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
        varying vec3 vWearPos;
        varying vec3 vWearNrm;
        float wHash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
        float wNoise(vec3 x) {
          vec3 i = floor(x); vec3 f = fract(x); f = f * f * (3.0 - 2.0 * f);
          return mix(mix(mix(wHash(i), wHash(i + vec3(1,0,0)), f.x), mix(wHash(i + vec3(0,1,0)), wHash(i + vec3(1,1,0)), f.x), f.y),
                     mix(mix(wHash(i + vec3(0,0,1)), wHash(i + vec3(1,0,1)), f.x), mix(wHash(i + vec3(0,1,1)), wHash(i + vec3(1,1,1)), f.x), f.y), f.z);
        }
        float wFbm(vec3 p) { float a = 0.5, s = 0.0; for (int k = 0; k < 4; k++) { s += a * wNoise(p); p = p * 2.03 + 11.7; a *= 0.5; } return s; }
        float wScratch(vec3 p, vec3 stretch) { float v = wNoise(p * stretch); return 1.0 - smoothstep(0.0, 0.03, abs(v - 0.5)); }
        // Point on the band's surface: (distance round the crown, height).
        const float W_R = 0.06;
        float wAngDiff(float a, float b) { return mod(a - b + 3.14159265, 6.2831853) - 3.14159265; }
        // A scrape: a groove (height hG goes down) with freshly bared metal in it.
        void wGouge(vec2 sp, vec2 a, vec2 b, inout float hG, inout float fresh) {
          vec2 pa = vec2(wAngDiff(sp.x, a.x) * W_R, sp.y - a.y);
          vec2 ba = vec2(wAngDiff(b.x, a.x) * W_R, b.y - a.y);
          float t = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
          float d = length(pa - ba * t);
          // Thinner and shallower towards the ends, a little uneven along it.
          float taper = sin(t * 3.14159265) * (0.75 + 0.25 * wNoise(vec3(t * 40.0, a.x, 1.0)));
          float w = 0.0007 * (0.4 + taper);
          float g = exp(-(d * d) / (w * w)) * taper;
          hG -= g * 0.0005;
          fresh = max(fresh, g);
        }
        // A knock: a shallow dent with a slightly raised edge, scuffed bright
        // in the middle, with dirt gathered in its rim.
        void wDent(vec2 sp, vec2 c, float r, inout float hG, inout float dark, inout float fresh) {
          vec2 q = vec2(wAngDiff(sp.x, c.x) * W_R, sp.y - c.y);
          float d = length(q) / r;
          d *= 1.0 + 0.18 * (wNoise(vec3(q * 3000.0, c.x)) - 0.5);
          float pit = 1.0 - smoothstep(0.0, 1.0, d);
          float lip = exp(-pow((d - 1.05) / 0.18, 2.0));
          hG += (-pit * pit * 0.0008 + lip * 0.00012);
          dark = max(dark, lip * 0.8);
          fresh = max(fresh, pit * 0.6 * wNoise(vec3(q * 9000.0, 2.0)));
        }
        float wOxide; float wScr; float wFresh; float wHeight;`
      )
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
        {
          vec3 wp = vWearPos;
          float crease = clamp(length(fwidth(vNormal)) * 2.5, 0.0, 1.0);
          // A few larger tarnished areas: slow noise, high threshold, soft edges.
          float big = 0.7 * wNoise(wp * 22.0 + 3.0) + 0.3 * wNoise(wp * 45.0 + 9.0);
          float area = smoothstep(${(0.6 - WEAR.oxideAreas * 0.4).toFixed(3)}, ${(0.6 - WEAR.oxideAreas * 0.4 + 0.14).toFixed(3)}, big);
          // Inside an area the tarnish varies gently (no speckles).
          float inner = 0.55 + 0.45 * wFbm(wp * 160.0);
          wOxide = clamp(area * (inner + crease * ${WEAR.oxideInCreases.toFixed(3)}), 0.0, 1.0);
          // Faint fine scratches, only here and there.
          float s1 = wScratch(wp + 3.1, vec3(900.0, 40.0, 40.0));
          float s2 = wScratch(wp + 7.7, vec3(40.0, 30.0, 900.0));
          float sMask = smoothstep(0.6, 0.85, wNoise(wp * 25.0));
          wScr = clamp((s1 + s2) * sMask, 0.0, 1.0);
          // Scrapes and knocks, on the outside of the crown only.
          vec2 sp = vec2(atan(wp.z, wp.x), wp.y);
          float outside = smoothstep(0.1, 0.5, dot(normalize(vWearNrm.xz + 1e-6), normalize(wp.xz + 1e-6)));
          float hG = 0.0; float fresh = 0.0; float dark = 0.0;
          ${gougeCode}
          ${dentCode}
          wHeight = hG * outside * ${WEAR.gouges.toFixed(3)};
          wFresh = fresh * outside * ${WEAR.gouges.toFixed(3)};
          dark *= outside * ${WEAR.gouges.toFixed(3)};
          // Grey-black tarnish (no colour shift), faint bright scratches,
          // bright bared metal in scrapes, dark dirt in dent rims.
          float grey = dot(diffuseColor.rgb, vec3(0.333));
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(grey * 0.25), wOxide * ${WEAR.oxide.toFixed(3)});
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.0), wScr * ${WEAR.scratches.toFixed(3)});
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(min(grey * 1.35, 1.0)), wFresh * 0.7);
          diffuseColor.rgb *= 1.0 - dark * 0.45;
        }`
      )
      .replace(
        "#include <roughnessmap_fragment>",
        `#include <roughnessmap_fragment>
        roughnessFactor = clamp(roughnessFactor + wOxide * 0.35 - wScr * 0.12 - wFresh * 0.2, 0.04, 1.0);`
      )
      .replace(
        "#include <metalnessmap_fragment>",
        `#include <metalnessmap_fragment>
        metalnessFactor = clamp(metalnessFactor - wOxide * 0.3 + wFresh * 0.15, 0.0, 1.0);`
      )
      .replace(
        "#include <normal_fragment_maps>",
        `#include <normal_fragment_maps>
        {
          // Tilt the surface by the scrapes' and dents' depth (bump mapping
          // from screen-space slopes). Depth is in the crown file's units,
          // turned into view units by comparing how both change per pixel.
          vec3 pos = -vViewPosition;
          vec3 dpx = dFdx(pos); vec3 dpy = dFdy(pos);
          float k = length(dpx) / max(length(dFdx(vWearPos)), 1e-9);
          float h = wHeight * k;
          float dhx = dFdx(h); float dhy = dFdy(h);
          vec3 r1 = cross(dpy, normal); vec3 r2 = cross(normal, dpx);
          float det = dot(dpx, r1);
          vec3 grad = sign(det) * (dhx * r1 + dhy * r2);
          if (abs(det) > 1e-12) normal = normalize(abs(det) * normal - grad);
        }`
      );
  };
}

const PEWTER = {
  color: "#a3a5a7", // soft, slightly warm grey
  metalness: 0.8,
  roughness: 0.36, // a little shinier (was 0.5): highlights follow the engraved edges
  envIntensity: 0.85, // less even reflection = more contrast (was 1.15)
  opacity: 1, // solid metal (was 10 % see-through)
};
// Resting tilt, on top of the sideways lean.
const MAX_DRAG_PITCH = THREE.MathUtils.degToRad(15);
const GLOBE_BASE_PITCH = -THREE.MathUtils.degToRad(8); // leans 8 degrees back (negative = back, as Julia sees it)
const DRAG_SPEED = 0.0032; // radians per pixel of mouse travel

// The globe and its letter ring share one drag group, so the ring turns with
// the globe. Its own orbit spin is layered on top.
//
// At rest the globe slowly spins; the spin picks up pace as you scroll. Drag
// with the mouse to rotate it freely. As scroll progresses, everything fades
// out in place (opacity -> 0) rather than flying away.
function DriftingGlobe({
  scrollProgress,
  dragRef,
  interactRef,
  glitchBoxRef,
  crownTopRef,
  model = CROWN_DETAIL,
}: {
  model?: ModelSource;
  scrollProgress: number;
  dragRef: React.MutableRefObject<DragState>;
  interactRef: React.MutableRefObject<InteractState>;
  glitchBoxRef?: React.RefObject<HTMLDivElement>;
  crownTopRef?: React.MutableRefObject<CrownTop | null>;
}) {
  const groupRef = React.useRef<THREE.Group>(null);
  const ringRef = React.useRef<THREE.Group>(null);
  const progressRef = React.useRef(0);
  const yawRef = React.useRef(0);
  // Up/down drag tips the crown towards or away from us, at most 15 degrees
  // each way (Julia, 14 Dec); it stays where it is left.
  const pitchRef = React.useRef(0);
  const leanRef = React.useRef(LEAN_START); // positive = leans right
  const leanGroupRef = React.useRef<THREE.Group>(null);
  // Only the detailed crown is shown (Julia, 26 Dec: no simpler version first).
  const crownScene = useGLTF(useModelUrl(model)).scene;
  // Brightness while it comes up: 0 = black, 1 = fully lit.
  const appearRef = React.useRef({ value: 0 });
  const appearTimeRef = React.useRef(0);
  const { blob, letters, oldRing } = React.useMemo(
    () => createCrownScene(globeStandIn(), crownScene, false, false, true),
    [crownScene]
  );

  // Pewter (tenn): soft mid grey, satin rather than shiny, so it reads as
  // handmade and sculptural. Needs soft reflections to look like metal.
  // The text ring in the crown file: the widest of its parts (the ring sits
  // outside the crown). Made a little smaller and white; the crown is untouched.
  // The text in the crown file (the widest part: it rings the crown), drawn
  // like the letters on aquam3ss.com/no1: white outlines only, no fill, at the
  // old ring's size and place around the crown. Kept level (not tilted).
  const textRing = React.useMemo(() => {
    // The crown of 10 Dec has its text engraved on the band (no ring around
    // it), so nothing is lifted out unless a ring is to be shown.
    if (!SHOW_TEXT_RING) {
      return { holder: new THREE.Group(), lineMat: new THREE.LineBasicMaterial({ transparent: true }), mesh: null };
    }
    blob.updateMatrixWorld(true);
    let text: THREE.Mesh | null = null;
    let widestR = 0;
    // Only parts that are shown (the old globe's hidden body is skipped).
    blob.traverseVisible((child) => {
      const mesh = child as THREE.Mesh;
      if (!mesh.isMesh) return;
      const b = new THREE.Box3().setFromObject(mesh);
      const r = Math.max(b.max.x - b.min.x, b.max.z - b.min.z);
      if (r > widestR) {
        widestR = r;
        text = mesh;
      }
    });
    const holder = new THREE.Group();
    const lineMat = new THREE.LineBasicMaterial({ color: TEXT_RING.color, transparent: true });
    const mesh = text as THREE.Mesh | null;
    if (!mesh) return { holder, lineMat, mesh: null };
    // Out of the crown, keeping where it is.
    holder.attach(mesh);
    const box = new THREE.Box3().setFromObject(mesh);
    const centre = box.getCenter(new THREE.Vector3());
    const size = box.getSize(new THREE.Vector3());
    const oldCentre = oldRing.getCenter(new THREE.Vector3());
    const oldSize = oldRing.getSize(new THREE.Vector3());
    // Same size as the text had just before (85 % of its size in the file).
    const k = TEXT_RING.scale;
    holder.scale.setScalar(k);
    // Level ring through the crown's middle, like the old ring went round the
    // middle of the globe (the old ring was tilted, so only its width is used).
    const crownBox = new THREE.Box3();
    blob.traverseVisible((c) => {
      if ((c as THREE.Mesh).isMesh) crownBox.expandByObject(c);
    });
    // Centred on the crown's lower band: a little up from the crown's bottom.
    const ringY = crownBox.min.y + (crownBox.max.y - crownBox.min.y) * TEXT_RING.heightOnCrown;
    holder.position.set(oldCentre.x, ringY, oldCentre.z).sub(centre.multiplyScalar(k));
    // More space between the letters: each letter (a connected piece of the
    // mesh) moves straight out from the ring's centre, keeping its own size.
    mesh.geometry = spreadLetters(mesh.geometry, TEXT_RING.spread);
    // Outline only.
    mesh.add(new THREE.LineSegments(new THREE.EdgesGeometry(mesh.geometry, 20), lineMat));
    mesh.material = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false });
    return { holder, lineMat, mesh };
  }, [blob, oldRing]);
  const textMesh = textRing.mesh;

  const { gl } = useThree();
  React.useEffect(() => {
    const pmrem = new THREE.PMREMGenerator(gl);
    const env = pmrem.fromScene(studioScene(), 0.04).texture;
    blob.traverse((child) => {
      const mesh = child as THREE.Mesh;
      if (!mesh.isMesh || !mesh.visible || mesh === textMesh) return;
      const mat = mesh.material as THREE.MeshStandardMaterial;
      // Julia's weathered crown (10 Dec) brings its own colour, shine and
      // relief as textures: let them show as made, otherwise pewter.
      mat.color.set(mat.map ? "#ffffff" : PEWTER.color);
      mat.userData.baseColor = mat.color.clone();
      mat.metalness = mat.metalnessMap ? 1 : PEWTER.metalness;
      mat.roughness = mat.roughnessMap ? 1 : PEWTER.roughness;
      mat.envMap = env;
      mat.envMapIntensity = PEWTER.envIntensity;
      if (SHOW_WEAR) addWear(mat, mesh.userData.wearMatrix);
      else softHighlights(mat, appearRef.current);
      // Drawn after the glitch's static (renderOrder 1) and the face (2), so
      // the crown always stays on top.
      mat.transparent = true;
      mesh.renderOrder = 3;
      mat.needsUpdate = true;
    });
    return () => {
      env.dispose();
      pmrem.dispose();
    };
  }, [gl, blob, textMesh]);

  React.useEffect(() => {
    progressRef.current = scrollProgress;
  }, [scrollProgress]);

  // Every material on the globe body, collected once so the glitch can recolour them.
  const bodyMaterials = React.useMemo(() => {
    const list: THREE.MeshStandardMaterial[] = [];
    blob.traverse((child) => {
      const mesh = child as THREE.Mesh;
      if (mesh.isMesh && mesh.visible) list.push(mesh.material as THREE.MeshStandardMaterial);
    });
    return list;
  }, [blob]);

  // The globe's bounding sphere in its own space, measured once. Used for the
  // hover check (a circle on screen is cheap and forgiving, unlike testing
  // every triangle of the model).
  const localSphere = React.useMemo(() => {
    // Measured in world space, then moved back into the blob's own space so
    // its own scale isn't counted twice later.
    blob.updateMatrixWorld(true);
    const sphere = new THREE.Sphere();
    new THREE.Box3().setFromObject(blob).getBoundingSphere(sphere);
    return sphere.applyMatrix4(blob.matrixWorld.clone().invert());
  }, [blob]);
  // Height of the crown's middle in its own space, so it can be lifted or
  // lowered to sit exactly on the screen's centre (spinning is unaffected).
  const crownMidY = React.useMemo(() => {
    blob.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(blob);
    return (box.min.y + box.max.y) / 2;
  }, [blob]);
  // Points round the crown's top rim, in the blob's own space: the highest of
  // them on screen is where the word "Enter" stands (see EnterSign). Only what
  // is visible counts (the old globe body is hidden inside the blob).
  const crownRim = React.useMemo(() => {
    blob.updateMatrixWorld(true);
    const box = new THREE.Box3();
    blob.children.forEach((child) => {
      if (child.visible) box.expandByObject(child);
    });
    box.applyMatrix4(blob.matrixWorld.clone().invert());
    const c = box.getCenter(new THREE.Vector3());
    const rad = (box.max.x - box.min.x) / 2;
    return Array.from({ length: 12 }, (_, i) => {
      const a = (i / 12) * Math.PI * 2;
      return new THREE.Vector3(c.x + Math.cos(a) * rad, box.max.y, c.z + Math.sin(a) * rad);
    });
  }, [blob]);
  const tmp = React.useMemo(
    () => ({ centre: new THREE.Vector3(), edge: new THREE.Vector3(), scale: new THREE.Vector3(), right: new THREE.Vector3() }),
    []
  );

  // S:t Erik's face for the glitch, under the crown as if he wears it (from
  // Julia's sketch of 10 Dec): the drawing is about 0.82 times as wide as
  // the crown, its top just tucked in behind the crown's band, and it runs
  // on down past the bottom of the screen. Drawn from her SVG onto a canvas.
  const faceRef = React.useRef<THREE.Group>(null);
  const face = React.useMemo(() => {
    blob.updateMatrixWorld(true);
    const box = new THREE.Box3();
    blob.traverseVisible((c) => {
      if ((c as THREE.Mesh).isMesh) box.expandByObject(c);
    });
    const crownW = box.max.x - box.min.x;
    const w = crownW * FACE.widthOfCrown;
    const h = w * (653.58 / 581.15);
    const canvas = document.createElement("canvas");
    canvas.width = 1162;
    canvas.height = 1307;
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    const img = new Image();
    img.onload = () => {
      canvas.getContext("2d")?.drawImage(img, 0, 0, canvas.width, canvas.height);
      texture.needsUpdate = true;
    };
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(sterikFaceSvg)}`;
    // Baked into the blue glitch: drawn in the glitch's own blues (white
    // becomes pale cyan, black deep navy), with scan lines and grain, rows
    // that jump sideways, red and blue split edges, and blocky pixel faults
    // that break him up, all changing about 16 times a second like the
    // signal fault behind him. ("static" glitch: plain black and white.)
    const material = new THREE.ShaderMaterial({
      uniforms: {
        map: { value: texture },
        opacity: { value: 0 },
        uTime: { value: 0 },
        uBlue: { value: GLITCH_STYLE === "blue" ? 1 : 0 },
        uPhase: { value: 0 },
        uRes: { value: new THREE.Vector2(1, 1) },
      },
      vertexShader: `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `
        uniform sampler2D map; uniform float opacity; uniform float uTime; uniform float uBlue;
        uniform float uPhase; uniform vec2 uRes;
        varying vec2 vUv;
        ${GLITCH_GLSL}
        float h(vec2 p) { return gh(p); }
        void main() {
          if (opacity <= 0.0) discard;
          vec2 uv = vUv;
          float f = floor(uTime * 16.0);
          if (uBlue > 0.5) {
            // Some rows (bands of the face) jump sideways.
            float row = floor(uv.y * 34.0);
            if (h(vec2(row, f)) > 0.78) uv.x += (h(vec2(row, f + 1.0)) - 0.5) * 0.09;
          }
          vec4 tex = texture2D(map, uv);
          if (tex.a < 0.5) discard;
          float lum = tex.r;
          if (uBlue < 0.5) { gl_FragColor = vec4(vec3(lum), 1.0); return; }
          vec2 px = gl_FragCoord.xy;
          float st = gState(uPhase);
          float k = gStepT(uPhase);
          // Coming in, and torn: he shows only inside the torn pieces.
          if (st < 0.5 && gTorn(px, uRes, f, 0.3 + 1.6 * k) < 0.5) discard;
          if (st > 2.5 && gTorn(px, uRes, f, 1.0) < 0.5) discard;
          // Pixel-fault blocks: a few dropped out, a few dark, a few bright.
          float rowH = 6.0 + 12.0 * h(vec2(floor(px.y / 18.0), f));
          float brow = floor(px.y / rowH);
          float cellW = 20.0 + 70.0 * h(vec2(brow, f + 5.0));
          float r = h(vec2(floor(px.x / cellW), brow) + f * 7.0);
          if (r > 0.965) discard;
          // Bright look: pale cyan and navy. Grid look: dimmer, greyer blues
          // with the same fine grid as the band behind him.
          bool grid = st > 1.5 && st < 2.5;
          vec3 navy = grid ? vec3(0.02, 0.05, 0.12) : vec3(0.04, 0.1, 0.3);
          vec3 pale = grid ? vec3(0.5, 0.64, 0.86) : vec3(0.68, 0.9, 1.0);
          vec3 c = mix(navy, pale, lum);
          // Red and blue split edges where the drawing changes from light to dark.
          float lumR = texture2D(map, uv + vec2(0.008, 0.0)).r;
          float lumB = texture2D(map, uv - vec2(0.008, 0.0)).r;
          c.r += (lum - lumR) * 0.5;
          c.b += (lum - lumB) * 0.6;
          if (r > 0.92) c *= 0.45;
          else if (r < 0.05) c = mix(c, vec3(0.75, 1.0, 1.0), 0.6);
          // Grain and scan lines, like the rest of the picture.
          c *= 0.85 + 0.3 * h(floor(px / vec2(4.0, 2.0)) + f * 13.0);
          c *= mod(px.y, 3.0) < 1.0 ? 0.72 : 1.0;
          if (grid && (mod(px.x, 5.0) < 1.0 || mod(px.y, 5.0) < 1.0)) c *= 0.62;
          if (st < 0.5 || st > 2.5) c *= 0.8;
          gl_FragColor = vec4(c, 1.0);
        }`,
      side: THREE.DoubleSide,
      toneMapped: false,
      // In the transparent pass, so it is drawn after the signal fault
      // behind it (renderOrder 1) and before the crown (3).
      transparent: true,
    });
    const crownH = box.max.y - box.min.y;
    return {
      material,
      w,
      h,
      x: (box.min.x + box.max.x) / 2,
      // Top of the drawing a little up behind the band.
      y: box.min.y + crownH * FACE.tuckUnderBand - h / 2,
      z: (box.min.z + box.max.z) / 2,
    };
  }, [blob]);

  useFrame((state, delta) => {
    const group = groupRef.current;
    if (!group) return;

    // Capped steps, so a slow first frame doesn't skip the fade.
    appearTimeRef.current += Math.min(delta, 0.05);
    appearRef.current.value = THREE.MathUtils.smoothstep(appearTimeRef.current, 0, APPEAR_SECONDS);

    // Fade the globe out as the page scrolls down to the white part, so it
    // is gone by the time the background is white.
    const fade = 1 - THREE.MathUtils.smoothstep(progressRef.current, 0.2, 0.9);
    bodyMaterials.forEach((mat) => {
      mat.opacity = PEWTER.opacity * fade;
    });
    textRing.lineMat.opacity = TEXT_RING.opacity * fade;

    const drag = dragRef.current;
    if (drag.dragging) {
      // Sideways drag turns the crown around its upright axis.
      yawRef.current += drag.deltaX * DRAG_SPEED;
      pitchRef.current = THREE.MathUtils.clamp(
        pitchRef.current + drag.deltaY * DRAG_SPEED,
        -MAX_DRAG_PITCH,
        MAX_DRAG_PITCH
      );
      drag.deltaX = 0;
      drag.deltaY = 0;
    }
    if (leanGroupRef.current) leanGroupRef.current.rotation.z = -leanRef.current;
    // Spin around the crown's own (leaning) vertical axis, also while dragging.
    const spinSpeed = 0.07 + progressRef.current * 0.18;
    yawRef.current -= delta * spinSpeed;
    // The letter ring has no spin of its own: it turns with the globe, in the
    // same direction (medsols, seen from above) and at the same speed.
    // Spin around the globe's own axis (its Y, which runs bottom to cross). Order XYZ
    // keeps that axis tilted but fixed while it turns, so the globe never wobbles.
    group.rotation.set(GLOBE_BASE_PITCH + pitchRef.current, yawRef.current, 0, "XYZ");
    // The face doesn't turn with the crown: it always looks out at us.
    if (faceRef.current) faceRef.current.quaternion.copy(group.quaternion).invert();
    // The face shows only during the glitch (and flickers with it).
    const gp = glitchPhase(state.clock.elapsedTime);
    face.material.uniforms.uTime.value = state.clock.elapsedTime;
    face.material.uniforms.uPhase.value = Math.max(glitchPhase(state.clock.elapsedTime), 0);
    face.material.uniforms.uRes.value.set(state.gl.domElement.width, state.gl.domElement.height);
    face.material.uniforms.opacity.value =
      fade > 0.4 && (GLITCH_STYLE === "blue" ? gp >= 0 : gp >= 0.08 && glitchFlicker(state.clock.elapsedTime) > 0) ? 1 : 0;
    // The blue glitch (CSS on the page around the scene) starts on the same
    // clock, so the face and the blue come together.
    const box = glitchBoxRef?.current;
    if (box && GLITCH_STYLE === "blue") {
      const on = gp >= 0 && fade > 0.4;
      if (on && !box.classList.contains("is-glitching")) box.classList.add("is-glitching");
      // Taken off well after its 0.93 s, so it can start again next time.
      if (!on && box.classList.contains("is-glitching") && glitchPhaseRaw(state.clock.elapsedTime) > 1.3) {
        box.classList.remove("is-glitching");
      }
    }

    // The letter ring has no spin of its own: it turns with the globe, in the
    // same direction and speed, and follows drag too.

    // Where the globe is on screen, and whether the mouse is over it.
    const it = interactRef.current;
    const { camera, size } = state;
    blob.updateWorldMatrix(true, false);
    tmp.centre.copy(localSphere.center).applyMatrix4(blob.matrixWorld);
    blob.getWorldScale(tmp.scale);
    const worldR = localSphere.radius * tmp.scale.x;
    tmp.right.setFromMatrixColumn(camera.matrixWorld, 0);
    tmp.edge.copy(tmp.centre).addScaledVector(tmp.right, worldR).project(camera);
    tmp.centre.project(camera);
    it.globeX = ((tmp.centre.x + 1) / 2) * size.width;
    it.globeY = ((1 - tmp.centre.y) / 2) * size.height;
    const edgeX = ((tmp.edge.x + 1) / 2) * size.width;
    it.globeR = Math.abs(edgeX - it.globeX);
    if (crownTopRef) {
      let top = -Infinity;
      for (const p of crownRim) {
        top = Math.max(top, tmp.edge.copy(p).applyMatrix4(blob.matrixWorld).project(camera).y);
      }
      crownTopRef.current = { x: it.globeX, top: ((1 - top) / 2) * size.height };
    }
    it.active = fade > 0.4;
    if (it.pointer && it.active) {
      const px = ((it.pointer.x + 1) / 2) * size.width;
      const py = ((1 - it.pointer.y) / 2) * size.height;
      it.hovering = Math.hypot(px - it.globeX, py - it.globeY) < it.globeR * HOVER_RADIUS;
    } else {
      it.hovering = false;
    }
  });

  // rotationIntensity 0 stops Float's small wobble, which tilted the globe
  // around the z axis. Float still bobs the whole thing up and down.
  return (
    // Outer group: the lean (15 degrees to the right; was 30) and 10 % larger size.
    // The inner group keeps the drag and spin.
    // Placed on the point the camera looks at (CAM_TARGET), so the crown sits in
    // the middle of the screen on every screen size.
    <group ref={leanGroupRef} position={[CAM_TARGET[0], CAM_TARGET[1] + CROWN_LIFT, CAM_TARGET[2]]} rotation={[0, 0, -LEAN_START]} scale={2.17 * SCENE_SIZE * GLOBE_SIZE * HOME_CROWN_SCALE}>
      <group ref={groupRef} scale={1.08}>
        <Float speed={1.5} rotationIntensity={0} floatIntensity={0.4}>
          <group position={[0, -crownMidY, 0]}>
            <primitive object={blob} />
            <group ref={faceRef} position={[face.x, face.y, face.z]}>
              <mesh material={face.material} renderOrder={2}>
                <planeGeometry args={[face.w, face.h]} />
              </mesh>
            </group>
            <group ref={ringRef}>
              <primitive object={letters} />
              {SHOW_TEXT_RING && <primitive object={textRing.holder} />}
            </group>
          </group>
        </Float>
      </group>
    </group>
  );
}

// Outline of an eight-point compass sparkle: long spikes on the main axes,
// shorter ones on the diagonals, and concave sides between them.
// Fades the background from night-sky navy to white as scroll progresses.
function SceneBackground({ progress }: { progress: number }) {
  const { scene } = useThree();
  const colorRef = React.useRef(new THREE.Color().copy(SKY_DARK));
  const progressRef = React.useRef(progress);

  React.useEffect(() => {
    progressRef.current = progress;
  }, [progress]);

  React.useEffect(() => {
    scene.background = colorRef.current;
  }, [scene]);

  useFrame(() => {
    colorRef.current.lerpColors(
      SKY_DARK,
      SKY_WHITE,
      THREE.MathUtils.clamp(progressRef.current, 0, 1)
    );
  });

  return null;
}

// How many stars there are in the sky. About 1 in 10 is a small dot instead
// of an outlined sparkle.
const SPARKLE_COUNT = 350;
const DOT_COUNT = Math.round(SPARKLE_COUNT * 0.1);
const OUTLINE_COUNT = SPARKLE_COUNT - DOT_COUNT;

function sparkleOutline(size: number, pinch = 0.12, segments = 10) {
  const TIPS = 8;
  const tips: THREE.Vector2[] = [];
  for (let i = 0; i < TIPS; i++) {
    const angle = (i / TIPS) * Math.PI * 2 + Math.PI / 2;
    const length = size * (i % 2 === 0 ? 1 : 0.45);
    tips.push(
      new THREE.Vector2(Math.cos(angle) * length, Math.sin(angle) * length)
    );
  }
  const points: THREE.Vector3[] = [];
  for (let i = 0; i < TIPS; i++) {
    const a = tips[i];
    const b = tips[(i + 1) % TIPS];
    const control = a.clone().add(b).multiplyScalar(0.5 * pinch);
    const curve = new THREE.QuadraticBezierCurve(a, control, b);
    for (const p of curve.getPoints(segments)) {
      points.push(new THREE.Vector3(p.x, p.y, 0));
    }
  }
  return points;
}

type StarLayer = {
  geometry: THREE.BufferGeometry;
  colors: THREE.BufferAttribute;
  base: Float32Array;
  phases: Float32Array;
  speeds: Float32Array;
};

function makeStarLayer(count: number, bright: boolean): StarLayer {
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const base = new Float32Array(count);
  const phases = new Float32Array(count);
  const speeds = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    // Depth: most stars are far away, a few are closer.
    const depth = 18 + Math.pow(Math.random(), 1.6) * 140;
    positions[i * 3] = (Math.random() * 2 - 1) * depth * 1.1;
    positions[i * 3 + 1] = (Math.random() * 2 - 1) * depth * 0.64;
    positions[i * 3 + 2] = -depth;
    base[i] = bright
      ? 0.8 + Math.random() * 0.2
      : 0.25 + Math.pow(Math.random(), 2) * 0.45;
    phases[i] = Math.random() * Math.PI * 2;
    speeds[i] = 0.6 + Math.random() * 1.2;
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  const colorAttr = new THREE.BufferAttribute(colors, 3);
  geometry.setAttribute("color", colorAttr);
  return { geometry, colors: colorAttr, base, phases, speeds };
}

function twinkle(layer: StarLayer, t: number) {
  const arr = layer.colors.array as Float32Array;
  for (let i = 0; i < layer.base.length; i++) {
    // Stays between 70% and 100% of its brightness.
    const v =
      layer.base[i] * (0.85 + 0.15 * Math.sin(t * layer.speeds[i] + layer.phases[i]));
    arr[i * 3] = v;
    arr[i * 3 + 1] = v;
    arr[i * 3 + 2] = v;
  }
  layer.colors.needsUpdate = true;
}


// Thin-outline sparkles spread through depth, like a night sky. Far stars are
// scaled up so they stay visible, and every star keeps a minimum brightness.
// They twinkle, drift slowly, and fade out only as scroll progresses.
function Starfield({ progress }: { progress: number }) {
  const groupRef = React.useRef<THREE.Group>(null);
  const lineRefs = React.useRef<(THREE.LineLoop | null)[]>([]);
  const progressRef = React.useRef(progress);

  React.useEffect(() => {
    progressRef.current = progress;
  }, [progress]);

  const geometry = React.useMemo(
    () => new THREE.BufferGeometry().setFromPoints(sparkleOutline(1)),
    []
  );

  const stars = React.useMemo(
    () =>
      Array.from({ length: OUTLINE_COUNT }, () => {
        // Depth: most stars are far away, a few are closer.
        const depth = 18 + Math.pow(Math.random(), 1.6) * 140;
        // Brightness: most stars are fairly bright, a few shine the brightest.
        const brightness = 0.45 + Math.pow(Math.random(), 2) * 0.55;
        return {
          x: (Math.random() * 2 - 1) * depth * 1.1,
          y: (Math.random() * 2 - 1) * depth * 0.64,
          z: -depth,
          // Size grows with distance, so far stars are still big enough to see.
          size: (0.12 + Math.random() * 0.1) * (depth / 25),
          brightness,
          phase: Math.random() * Math.PI * 2,
          speed: 0.6 + Math.random() * 1.2,
        };
      }),
    []
  );

  // One material per star, so each star can have its own brightness.
  const materials = React.useMemo(
    () =>
      stars.map(
        (s) =>
          new THREE.LineBasicMaterial({
            color: STAR,
            transparent: true,
            depthWrite: false,
            opacity: s.brightness,
          })
      ),
    [stars]
  );

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    const fade = 1 - THREE.MathUtils.clamp(progressRef.current, 0, 1);

    if (groupRef.current) {
      // Sway back and forth instead of spinning forever.
      groupRef.current.rotation.y = Math.sin(t * 0.05) * 0.06;
    }

    dotMaterial.opacity = fade;
    twinkle(dots, t);

    stars.forEach((s, i) => {
      // Gentle twinkle: stays between 70% and 100% of its brightness.
      const twinkle = 0.85 + 0.15 * Math.sin(t * s.speed + s.phase);
      materials[i].opacity = s.brightness * twinkle * fade;

      const line = lineRefs.current[i];
      if (line) {
        line.scale.setScalar(s.size * (0.95 + 0.05 * Math.sin(t * s.speed + s.phase)));
      }
    });
  });

  const dots = React.useMemo(() => makeStarLayer(DOT_COUNT, false), []);
  const dotMaterial = React.useMemo(
    () =>
      new THREE.PointsMaterial({
        color: STAR,
        size: 2.2,
        sizeAttenuation: false,
        vertexColors: true,
        transparent: true,
        depthWrite: false,
      }),
    []
  );

  return (
    <group ref={groupRef}>
      <points geometry={dots.geometry} material={dotMaterial} />
      {stars.map((s, i) => (
        <lineLoop
          key={i}
          ref={(el: THREE.LineLoop | null) => {
            lineRefs.current[i] = el;
          }}
          geometry={geometry}
          material={materials[i]}
          position={[s.x, s.y, s.z]}
        />
      ))}
    </group>
  );
}


// Moves the camera back on narrow screens (phones), so the whole globe and its
// letter ring fit the width instead of being cut off at the sides. Wide
// screens keep the normal distance of 8.
// How far the zoom slider can take the camera: at the top ("zoom in") the
// camera is this many times closer, at the bottom ("zoom out") this many
// times further away. The middle is the normal view.
const ZOOM_IN_MAX = 2.0;
const ZOOM_OUT_MAX = 2.4;

function FitCamera({ zoomRef }: { zoomRef?: React.MutableRefObject<number> }) {
  const size = useThree((state) => state.size);
  const camera = useThree((state) => state.camera);
  // The normal camera distance for this screen size, and the zoom shown now
  // (eases towards the slider's value, so the camera glides).
  const baseZRef = React.useRef(CAM_Z);
  const shownRef = React.useRef(zoomRef?.current ?? 0);

  React.useEffect(() => {
    const aspect = size.width / size.height;
    const halfTan = Math.tan(THREE.MathUtils.degToRad(45 / 2));
    // 75 = half-width (world units) the view must hold: the letter ring and the sun/Earth.
    const fit = 75 / (halfTan * aspect);
    baseZRef.current = Math.max(CAM_Z, fit);
  }, [size]);

  useFrame((_, delta) => {
    const target = THREE.MathUtils.clamp(zoomRef?.current ?? 0, -1, 1);
    shownRef.current += (target - shownRef.current) * Math.min(1, delta * 6);
    const z = shownRef.current;
    // z = 1: zoomed in, z = -1: zoomed out, 0: normal.
    const factor = z >= 0 ? Math.pow(ZOOM_IN_MAX, -z) : Math.pow(ZOOM_OUT_MAX, -z);
    const [tx, ty, tz] = CAM_TARGET;
    camera.position.set(
      tx + (CAM_X - tx) * factor,
      ty + (CAM_Y - ty) * factor,
      tz + (baseZRef.current - tz) * factor
    );
    camera.lookAt(tx, ty, tz);
  });

  return null;
}

// The far sky. Everything sits at SKY_DISTANCE, above the grid's horizon, so
// nothing lands on the net. Stars are tiny fixed-size dots and sparkles.
const SKY_DISTANCE = 1500;
const SKY_FAR = 5000; // camera far plane, so the sky isn't clipped
// Stars: simple thin crosses, like the stars in the shop header drawing.
// 150 = 70 % fewer than the 498 dots and sparkles before (10 Dec).
const SKY_CROSS_COUNT = 150;
// Height range of the sky stars (radians above the scene centre), spread
// evenly from just above the grid's horizon to the top of the view.
// No grid any more: the stars fill the whole view, also below the old horizon.
const SKY_EL_MIN = -0.9;
const SKY_EL_MAX = 0.51;

// Direction from the scene centre. -Z is into the scene, where the camera looks.
function skyPoint(az: number, el: number) {
  return new THREE.Vector3(
    Math.sin(az) * Math.cos(el),
    Math.sin(el),
    -Math.cos(az) * Math.cos(el)
  ).multiplyScalar(SKY_DISTANCE);
}

// A simple cross, like the stars in Julia's drawing: the upright a little
// longer than the crossbar. Two line segments, one unit high.
function crossGeometry() {
  return new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(0, -0.5, 0),
    new THREE.Vector3(0, 0.5, 0),
    new THREE.Vector3(-0.36, 0, 0),
    new THREE.Vector3(0.36, 0, 0),
  ]);
}

// The glitch's TV static: black and white grain over the whole screen,
// fresh every frame, with a few brighter bands rolling down, like an old TV
// with no signal. Drawn over the sky but under the crown and the face.
// The blue glitch's picture, shared by the background (TvStatic) and S:t
// Erik's face, so they always change together (Julia's references of 10 Dec).
// It comes in from the side, then flicks fast between three looks:
//   0 "enter": black, with torn blue signal pieces streaming in from the
//     right edge (growing as it comes in);
//   1 "bright": bright blue blocky fault with a cyan band across the middle;
//   2 "grid": dark navy with a pale blue band of fine pixel grid in the
//     middle, broken by dark blocks;
//   3 "torn": black with torn pieces along the right side.
// GLITCH_SEQUENCE is the order, each step an equal share of the glitch.
const GLITCH_SEQUENCE = [0, 1, 2, 1, 3, 2, 1];
const GLITCH_GLSL = `
  float gh(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
  float gvn(vec2 p) {
    vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(gh(i), gh(i + vec2(1, 0)), f.x), mix(gh(i + vec2(0, 1)), gh(i + vec2(1, 1)), f.x), f.y);
  }
  const float G_STEPS = ${GLITCH_SEQUENCE.length.toFixed(1)};
  float gState(float phase) {
    float i = floor(clamp(phase, 0.0, 0.9999) * G_STEPS);
    ${GLITCH_SEQUENCE.map((v, i) => `if (i < ${(i + 0.5).toFixed(1)}) return ${v.toFixed(1)};`).join(" ")}
    return 1.0;
  }
  // How far into its own step the glitch is (0-1).
  float gStepT(float phase) { return fract(clamp(phase, 0.0, 0.9999) * G_STEPS); }
  // Torn signal pieces from the right edge: 1 where a piece is.
  float gTorn(vec2 px, vec2 res, float f, float grow) {
    float rowH = 4.0 + 10.0 * gh(vec2(floor(px.y / 16.0), f + 2.0));
    float row = floor(px.y / rowH);
    if (gh(vec2(row, f + 9.0)) > 0.45) return 0.0;
    float len = (0.06 + 0.55 * pow(gh(vec2(row, f + 4.0)), 2.0)) * grow;
    float x = 1.0 - px.x / res.x;
    // Pieces start a little in from the edge sometimes, and have gaps.
    float start = 0.03 * gh(vec2(row, f + 6.0));
    float gap = step(0.25, gh(vec2(floor(px.x / 23.0), row + f)));
    return step(start, x) * step(x, start + len) * gap;
  }
  vec3 gBright(vec2 px, vec2 res, float f, float t) {
    vec2 uv = px / res;
    float cloud = gvn(px / 220.0 + vec2(f * 0.37, f * 0.11)) * 0.6 + gvn(px / 90.0 - f * 0.23) * 0.4;
    float grain = gh(floor(px / vec2(4.0, 2.0)) + f * 13.0);
    vec3 dark = vec3(0.06, 0.14, 0.36);
    vec3 base = vec3(0.24, 0.45, 0.88);
    vec3 light = vec3(0.62, 0.86, 1.0);
    vec3 cyan = vec3(0.65, 1.0, 1.0);
    vec3 c = mix(dark, base, smoothstep(0.15, 0.75, cloud));
    c = mix(c, light, grain * 0.35 * cloud);
    float by = 0.5 + 0.05 * sin(t * 3.1) + 0.02 * (gh(vec2(f, 3.0)) - 0.5);
    float band = exp(-pow((uv.y - by) / 0.1, 2.0)) * (0.55 + 0.45 * gvn(vec2(px.x / 260.0 + f, 1.0)));
    c = mix(c, cyan, band * (0.55 + 0.35 * grain));
    float rowH = 8.0 + 14.0 * gh(vec2(floor(px.y / 22.0), f));
    float row = floor(px.y / rowH);
    float cellW = 30.0 + 110.0 * gh(vec2(row, f + 5.0));
    float r = gh(vec2(floor((px.x + 57.0 * gh(vec2(row, f))) / cellW), row) + f * 7.0);
    if (r > 0.93) c = mix(c, dark * 0.5, 0.8);
    else if (r < 0.04) c = mix(c, light, 0.7);
    else if (r < 0.08) c = mix(c, base * 1.15, 0.6);
    c *= mod(px.y, 3.0) < 1.0 ? 0.72 : 1.0;
    c *= 1.0 - 0.35 * smoothstep(0.55, 1.0, uv.x) - 0.25 * pow(abs(uv.y - 0.5) * 2.0, 3.0);
    return c;
  }
  vec3 gGrid(vec2 px, vec2 res, float f) {
    vec2 uv = px / res;
    vec3 navy = vec3(0.02, 0.05, 0.11);
    vec3 pale = vec3(0.3, 0.45, 0.7);
    // A soft band through the middle, a little ragged at its edges.
    float edge = 0.04 * (gvn(vec2(px.x / 60.0, f)) - 0.5);
    float band = smoothstep(0.26 + edge, 0.36 + edge, uv.y) * (1.0 - smoothstep(0.66 - edge, 0.78 - edge, uv.y));
    vec3 c = mix(navy, pale * (0.75 + 0.35 * gvn(px / 140.0 + f)), band);
    // Fine pixel grid: dark lines every 5 px each way.
    if (mod(px.x, 5.0) < 1.0 || mod(px.y, 5.0) < 1.0) c *= 0.62;
    // Dark blocks breaking the band.
    float rowH = 10.0 + 18.0 * gh(vec2(floor(px.y / 28.0), f + 1.0));
    float row = floor(px.y / rowH);
    float cellW = 40.0 + 140.0 * gh(vec2(row, f + 8.0));
    float r = gh(vec2(floor((px.x + 31.0 * gh(vec2(row, f))) / cellW), row) + f * 5.0);
    if (r > 0.82) c = mix(c, navy * 1.6, 0.85);
    else if (r < 0.05) c *= 1.35;
    c *= 0.85 + 0.25 * gh(floor(px / vec2(3.0, 1.0)) + f * 3.0);
    c *= mod(px.y, 2.0) < 1.0 ? 0.8 : 1.0;
    return c;
  }
  vec3 gTornColor(vec2 px, vec2 res, float f, float t) {
    return gBright(px, res, f, t) * 0.75;
  }
`;

function TvStatic({ progress, look }: { progress: number; look: "blue" | "static" }) {
  const progressRef = React.useRef(progress);
  React.useEffect(() => {
    progressRef.current = progress;
  }, [progress]);
  const material = React.useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: { uTime: { value: 0 }, uOpacity: { value: 0 }, uRes: { value: new THREE.Vector2(1, 1) }, uPhase: { value: 0 } },
        vertexShader: `void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }`,
        fragmentShader: `
          uniform float uTime; uniform float uOpacity; uniform vec2 uRes;
          float h(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
          float vn(vec2 p) {
            vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
            return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y);
          }
          uniform float uPhase;
          ${GLITCH_GLSL}
          vec3 blueFault() {
            vec2 px = gl_FragCoord.xy;
            float f = floor(uTime * 16.0);
            float st = gState(uPhase);
            float k = gStepT(uPhase);
            if (st < 0.5) {
              // Coming in from the side: the pieces grow in from the right.
              return gTorn(px, uRes, f, 0.3 + 1.6 * k) > 0.5 ? gTornColor(px, uRes, f, uTime) : vec3(0.0);
            }
            if (st < 1.5) return gBright(px, uRes, f, uTime);
            if (st < 2.5) return gGrid(px, uRes, f);
            return gTorn(px, uRes, f, 1.0) > 0.5 ? gTornColor(px, uRes, f, uTime) : vec3(0.0);
          }
          void main() {
            if (${look === "blue" ? "true" : "false"}) { gl_FragColor = vec4(blueFault(), uOpacity); return; }
            // Grains about 2 px big, new every frame.
            vec2 cell = floor(gl_FragCoord.xy / 2.0);
            float f = floor(uTime * 30.0);
            float n = h(cell + vec2(f * 17.0, f * 31.0));
            // Grain contrast: mostly near black or near white.
            n = smoothstep(0.25, 0.75, n);
            float y = gl_FragCoord.y / uRes.y;
            // Brighter bands rolling down, and a slight darkening between them.
            float band = smoothstep(0.92, 1.0, sin((y + uTime * 1.7) * 9.0) * 0.5 + 0.5);
            float v = mix(n * 0.9, 1.0, band * 0.35);
            gl_FragColor = vec4(vec3(v), uOpacity);
          }`,
        transparent: true,
        depthTest: false,
        depthWrite: false,
      }),
    [look]
  );
  useFrame((state) => {
    const t = state.clock.elapsedTime;
    const gp = glitchPhase(t);
    const fade = 1 - THREE.MathUtils.clamp(progressRef.current, 0, 1);
    material.uniforms.uTime.value = t;
    material.uniforms.uPhase.value = Math.max(gp, 0);
    material.uniforms.uOpacity.value = gp >= 0 && fade > 0.4 ? (look === "blue" ? 1 : glitchFlicker(t)) : 0;
    material.uniforms.uRes.value.set(state.gl.domElement.width, state.gl.domElement.height);
  });
  return (
    <mesh material={material} renderOrder={1} frustumCulled={false}>
      <planeGeometry args={[2, 2]} />
    </mesh>
  );
}

function SkyField({ progress }: { progress: number }) {
  const progressRef = React.useRef(progress);

  React.useEffect(() => {
    progressRef.current = progress;
  }, [progress]);

  // Mostly small crosses, some medium, a few big ones (sizes in sky units;
  // about 1.4 units per screen pixel on a laptop).
  const crosses = React.useMemo(
    () =>
      Array.from({ length: SKY_CROSS_COUNT }, () => {
        const r = Math.random();
        const size = r < 0.7 ? 7 + Math.random() * 6 : r < 0.95 ? 14 + Math.random() * 8 : 24 + Math.random() * 8;
        return {
          pos: skyPoint((Math.random() * 2 - 1) * 1.3, SKY_EL_MIN + Math.random() * (SKY_EL_MAX - SKY_EL_MIN)),
          size,
        };
      }),
    []
  );
  const geometry = React.useMemo(crossGeometry, []);
  const material = React.useMemo(
    () => new THREE.LineBasicMaterial({ color: "#ffffff", transparent: true }),
    []
  );

  useFrame(() => {
    material.opacity = 1 - THREE.MathUtils.clamp(progressRef.current, 0, 1);
  });

  return (
    <group>
      {crosses.map((c, i) => (
        // Each cross faces the camera, so it stays an upright cross.
        <Billboard key={i} position={c.pos}>
          <lineSegments geometry={geometry} material={material} scale={c.size} />
        </Billboard>
      ))}
    </group>
  );
}

// Shooting stars on the home page: about 5-6 a minute, at random times and
// random places. Each is a thin white streak that slides a short way down
// across the sky and fades. Drawn as page elements on top of the 3D scene.
const SHOOTING_PER_MINUTE = 5.5;
function ShootingStars({ progress }: { progress: number }) {
  const rootRef = React.useRef<HTMLDivElement>(null);
  const progressRef = React.useRef(progress);
  React.useEffect(() => {
    progressRef.current = progress;
  }, [progress]);

  React.useEffect(() => {
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    let timer = 0;
    const meanGap = 60000 / SHOOTING_PER_MINUTE;
    // Random gaps (like raindrops: sometimes two close together, sometimes a
    // long wait), never closer than 1.5 s.
    const nextGap = () => Math.max(1500, -Math.log(1 - Math.random()) * meanGap);
    const launch = () => {
      const root = rootRef.current;
      if (root && progressRef.current < 0.5 && document.visibilityState === "visible") {
        const w = root.clientWidth;
        const h = root.clientHeight;
        const len = 110 + Math.random() * 120; // streak length, px
        const travel = 220 + Math.random() * 260; // how far it slides, px
        // Down to the left or down to the right, 18-40 degrees below level.
        const dir = Math.random() < 0.5 ? -1 : 1;
        const angle = ((18 + Math.random() * 22) * Math.PI) / 180;
        const x = w * (0.08 + Math.random() * 0.84);
        const y = h * (0.04 + Math.random() * 0.5);
        const deg = dir > 0 ? (angle * 180) / Math.PI : 180 - (angle * 180) / Math.PI;
        const dx = Math.cos(angle) * travel * dir;
        const dy = Math.sin(angle) * travel;
        const el = document.createElement("div");
        el.style.cssText = `position:absolute;left:${x}px;top:${y}px;width:${len}px;height:1px;transform-origin:100% 50%;pointer-events:none;background:linear-gradient(to right, rgba(255,255,255,0), rgba(255,255,255,0.95));`;
        root.appendChild(el);
        const duration = 650 + Math.random() * 550;
        const base = `translate(${-len}px, 0) `;
        const anim = el.animate(
          [
            { transform: `translate(0px, 0px) ${base}rotate(${deg}deg) scaleX(0.2)`, opacity: 0 },
            { opacity: 1, offset: 0.2 },
            { transform: `translate(${dx}px, ${dy}px) ${base}rotate(${deg}deg) scaleX(1)`, opacity: 0 },
          ],
          { duration, easing: "ease-in" }
        );
        anim.onfinish = () => el.remove();
      }
      timer = window.setTimeout(launch, nextGap());
    };
    timer = window.setTimeout(launch, nextGap());
    return () => window.clearTimeout(timer);
  }, []);

  return <div ref={rootRef} aria-hidden="true" className="absolute inset-0 pointer-events-none overflow-hidden z-[1]" />;
}

export function StuckholmGlobe({
  scrollProgress = 0,
  backgroundOnly = false,
  onEnter,
  transparentSky = false,
  zoomRef,
  extraHoverRef,
  crownTopRef,
}: {
  scrollProgress?: number;
  // Only the sky, stars and line grid, without the globe. Used as the faint
  // background on the other pages (see SpaceBackdrop).
  backgroundOnly?: boolean;
  // Called when the visitor clicks (or taps) the globe. When set, the mouse
  // becomes an arrow pointing at the globe out in space, and turns into
  // "Enter" over the globe.
  onEnter?: () => void;
  // Leave the sky colour out of the canvas, so things placed behind it
  // show through, behind the crown. The page
  // behind must then have the dark sky colour itself.
  transparentSky?: boolean;
  // The zoom slider's value, -1 (zoomed out) to 1 (zoomed in), 0 = normal.
  zoomRef?: React.MutableRefObject<number>;
  // See GlobeCursor: something else on the page that also shows the hand.
  extraHoverRef?: React.MutableRefObject<((clientX: number, clientY: number) => boolean) | null>;
  // Filled in with where the crown's top is on screen (see EnterSign).
  crownTopRef?: React.MutableRefObject<CrownTop | null>;
}) {
  const dragRef = React.useRef<DragState>({
    dragging: false,
    deltaX: 0,
    deltaY: 0,
  });
  const interactRef = React.useRef<InteractState>({
    pointer: null,
    globeX: 0,
    globeY: 0,
    globeR: 0,
    hovering: false,
    active: false,
  });
  const containerRef = React.useRef<HTMLDivElement>(null);
  // Where the press started, to tell a click from a drag.
  const downRef = React.useRef<{ x: number; y: number } | null>(null);
  const [isDragging, setIsDragging] = React.useState(false);
  // Browsers sometimes drop a page's 3D drawing (a phone tab in the
  // background, many tabs open). Then the scene is built up again.
  const [canvasKey, setCanvasKey] = React.useState(0);
  const watchContext = React.useCallback(({ gl }: { gl: THREE.WebGLRenderer }) => {
    const canvas = gl.domElement;
    canvas.addEventListener("webglcontextlost", () => {
      const rebuild = () => {
        // Taken off the page already: leaving the page, nothing to restore.
        if (!canvas.isConnected) return;
        if (document.visibilityState !== "visible") {
          document.addEventListener("visibilitychange", rebuild, { once: true });
          return;
        }
        setCanvasKey((k) => k + 1);
      };
      window.setTimeout(rebuild, 300);
    });
  }, []);
  const interactive = !!onEnter && !backgroundOnly;

  const setPointer = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    const y = -(((e.clientY - rect.top) / rect.height) * 2 - 1);
    const it = interactRef.current;
    if (it.pointer) it.pointer.set(x, y);
    else it.pointer = new THREE.Vector2(x, y);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    setPointer(e);
    downRef.current = { x: e.clientX, y: e.clientY };
    dragRef.current.dragging = true;
    dragRef.current.deltaX = 0;
    dragRef.current.deltaY = 0;
    e.currentTarget.setPointerCapture(e.pointerId);
    setIsDragging(true);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    setPointer(e);
    if (!dragRef.current.dragging) return;
    dragRef.current.deltaX += e.movementX;
    dragRef.current.deltaY += e.movementY;
  };

  const endDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    dragRef.current.dragging = false;
    setIsDragging(false);
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  };

  // A press and release on the globe without moving more than a few pixels
  // counts as a click: go in to the shop. A longer move is a drag (rotate).
  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const down = downRef.current;
    downRef.current = null;
    endDrag(e);
    if (!interactive || !down) return;
    const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y);
    if (moved < 6) {
      // Check the globe at the release point (taps have no hover first).
      setPointer(e);
      const it = interactRef.current;
      const rect = e.currentTarget.getBoundingClientRect();
      const px = e.clientX - rect.left;
      const py = e.clientY - rect.top;
      if (it.active && Math.hypot(px - it.globeX, py - it.globeY) < it.globeR * HOVER_RADIUS) {
        onEnter?.();
      }
    }
  };

  const handlePointerLeave = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === "mouse") interactRef.current.pointer = null;
    endDrag(e);
  };

  return (
    <div
      ref={containerRef}
      className={`relative w-full h-full ${GLITCH_STYLE === "blue" && !backgroundOnly ? "stuck-glitch" : ""}`}
      style={{
        cursor: interactive ? undefined : isDragging ? "grabbing" : "grab",
        // "pan-y" keeps vertical swipes for page scrolling on touch screens,
        // while horizontal swipes still drive the globe.
        touchAction: "pan-y",
      }}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerLeave={handlePointerLeave}
      onPointerCancel={endDrag}
    >
      {interactive && (
        <GlobeCursor containerRef={containerRef} interactRef={interactRef} extraHoverRef={extraHoverRef} />
      )}
      {!backgroundOnly && <ShootingStars progress={scrollProgress} />}
      {/* No tone mapping: it would grey out the pure white and darken the ink. */}
      <Canvas
        key={canvasKey}
        onCreated={watchContext}
        dpr={[1, 2]} // full sharpness on retina screens (was 1.5)
        camera={{ position: [CAM_X, CAM_Y, CAM_Z], fov: 45, far: SKY_FAR }}
        gl={{ toneMapping: THREE.NoToneMapping }}
      >
        {/* Less even fill light, so the engravings get more contrast. */}
        <ambientLight intensity={HOME_LIGHT.ambient} />
        <directionalLight position={[-8, 6, 6]} intensity={HOME_LIGHT.key} />
        {/* Raking light: low, from the side, almost along the crown's surface,
            so every edge of the engravings casts a little shadow. As the crown
            turns, the light sweeps across the details. */}
        <directionalLight position={[-200, 22, 70]} intensity={HOME_LIGHT.raking} />
        {/* A weaker one from the other side, behind, to trace the edges. */}
        <directionalLight position={[180, 12, -90]} intensity={HOME_LIGHT.rim} />
        {!transparentSky && <SceneBackground progress={scrollProgress} />}
        <SkyField progress={scrollProgress} />
        {!backgroundOnly && <TvStatic progress={scrollProgress} look={GLITCH_STYLE} />}
        <FitCamera zoomRef={zoomRef} />
        {!backgroundOnly && (
          // Only if the detailed crown can't be fetched at all does the small
          // one stand in for it.
          <ModelErrorBoundary
            fallback={
              <ModelErrorBoundary>
              <React.Suspense fallback={null}>
                <DriftingGlobe model={CROWN_SMALL} scrollProgress={scrollProgress} dragRef={dragRef} interactRef={interactRef} glitchBoxRef={containerRef} crownTopRef={crownTopRef} />
              </React.Suspense>
              </ModelErrorBoundary>
            }
          >
            {/* Own loading boundary: sky and grid show at once, the crown
                appears when its file has loaded. */}
            <React.Suspense fallback={null}>
              <DriftingGlobe scrollProgress={scrollProgress} dragRef={dragRef} interactRef={interactRef} glitchBoxRef={containerRef} crownTopRef={crownTopRef} />
            </React.Suspense>
          </ModelErrorBoundary>
        )}
      </Canvas>
    </div>
  );
}

// The arrow out in space (Julia's drawing). Its width in pixels, and the
// direction it points in the drawing itself (from tail to tip, down and to
// the right), which is subtracted so the tip ends up aimed at the globe.
const ARROW_W = 28;
// Line look for the arrow and the hand: same thin line as the letters that
// orbit the globe (1 px), and a bit see-through.
const SYMBOL_LINE = 1;
const SYMBOL_OPACITY = 0.7;
const ARROW_ANGLE = Math.atan2(223.83 - 12.2, 151.7 - 31.5);

// The hand is white, like the arrow. Size of the pointing hand,
// in pixels wide. The fingertip sits at about 37 % across and 21 % down the
// drawing, so that point is moved onto the mouse.
const HAND_W = 35;
const HAND_RATIO = 642.67 / 547.07;
const HAND_TIP_X = HAND_W * 0.37;
const HAND_TIP_Y = HAND_W * HAND_RATIO * 0.21;
const ENTER_SHOWN = `translate(${-HAND_TIP_X}px, ${-HAND_TIP_Y}px) scale(1)`;
const ENTER_HIDDEN = `translate(${-HAND_TIP_X}px, ${-HAND_TIP_Y}px) scale(0.85)`;

// The mouse on the home page. Out in space it is an arrow that always points
// at the globe; over the globe it turns into a pointing hand. It is drawn
// as a normal page element following the mouse (the real cursor is hidden
// while it shows). On touch screens nothing is drawn: tapping the globe
// enters directly.
function GlobeCursor({
  containerRef,
  interactRef,
  extraHoverRef,
}: {
  containerRef: React.RefObject<HTMLDivElement>;
  interactRef: React.MutableRefObject<InteractState>;
  // Something else that also enters when clicked (the word "Enter" on the
  // home page): given the pointer's place on screen, says whether it's over it.
  extraHoverRef?: React.MutableRefObject<((clientX: number, clientY: number) => boolean) | null>;
}) {
  const rootRef = React.useRef<HTMLDivElement>(null);
  const arrowRef = React.useRef<HTMLDivElement>(null);
  const enterRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    let frame = 0;
    let lastHover: boolean | null = null;
    let lastVisible: boolean | null = null;
    const tick = () => {
      frame = requestAnimationFrame(tick);
      const root = rootRef.current;
      const container = containerRef.current;
      const arrow = arrowRef.current;
      const enter = enterRef.current;
      if (!root || !container || !arrow || !enter) return;
      const it = interactRef.current;
      // Over the crown, or over the word "Enter" above it (her wish 14 Dec).
      let hovering = it.hovering;
      if (!hovering && it.pointer && extraHoverRef?.current) {
        const r = container.getBoundingClientRect();
        hovering = extraHoverRef.current(
          r.left + ((it.pointer.x + 1) / 2) * r.width,
          r.top + ((1 - it.pointer.y) / 2) * r.height
        );
        // The hand is white and so is the box round "Enter": invert it there.
        root.style.mixBlendMode = hovering ? "difference" : "normal";
      } else {
        root.style.mixBlendMode = "normal";
      }
      // Out in space the ordinary mouse pointer shows (no arrow, her wish
      // 14 Dec); only over the crown or the word does it turn into the hand + "Enter".
      const visible = !!it.pointer && it.active && hovering;
      if (visible !== lastVisible) {
        lastVisible = visible;
        root.style.opacity = visible ? "1" : "0";
        container.style.cursor = visible ? "none" : "auto";
      }
      if (!it.pointer) return;
      const w = container.clientWidth;
      const h = container.clientHeight;
      const x = ((it.pointer.x + 1) / 2) * w;
      const y = ((1 - it.pointer.y) / 2) * h;
      root.style.transform = `translate3d(${x}px, ${y}px, 0)`;
      const angle = Math.atan2(it.globeY - y, it.globeX - x);
      arrow.style.transform = `translate(-50%, -50%) rotate(${angle - ARROW_ANGLE}rad)`;
      if (hovering !== lastHover) {
        lastHover = hovering;
        arrow.style.opacity = "0";
        enter.style.opacity = hovering ? "1" : "0";
        enter.style.transform = hovering ? ENTER_SHOWN : ENTER_HIDDEN;
      }
    };
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      if (containerRef.current) containerRef.current.style.cursor = "";
    };
  }, [containerRef, interactRef, extraHoverRef]);

  return (
    <div
      ref={rootRef}
      aria-hidden
      className="pointer-events-none absolute top-0 left-0 z-10 text-white transition-opacity duration-200"
      style={{ opacity: 0 }}
    >
      {/* The arrow; rotated each frame so its tip aims at the globe. */}
      <div
        ref={arrowRef}
        className="absolute top-0 left-0 transition-opacity duration-200"
        style={{ transform: "translate(-50%, -50%)" }}
      >
        {/* Julia's own arrow drawing (muen.svg), drawn twice slightly offset. */}
        <svg
          width={ARROW_W}
          height={ARROW_W * (254.85 / 192.41)}
          viewBox="0 0 192.41 254.85"
          fill="none"
          stroke="currentColor"
          strokeWidth={SYMBOL_LINE}
          strokeOpacity={SYMBOL_OPACITY}
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <polyline vectorEffect="non-scaling-stroke" points="30.28 15.87 149.78 223.83 159.09 154.98" />
          <line vectorEffect="non-scaling-stroke" x1="80.65" y1="202.99" x2="152.8" y2="224.96" />
          <polyline vectorEffect="non-scaling-stroke" points="32.81 8.57 153.7 223.83 163.11 152.56" />
          <line vectorEffect="non-scaling-stroke" x1="74.91" y1="194.52" x2="150.21" y2="220.1" />
        </svg>
      </div>
      {/* Over the globe: a pointing hand with click rays. The fingertip sits
          exactly on the mouse position. */}
      <div
        ref={enterRef}
        className="absolute top-0 left-0 flex flex-col items-start text-white transition-[opacity,transform] duration-200"
        style={{
          opacity: 0,
          transform: ENTER_HIDDEN,
          transformOrigin: `${HAND_TIP_X}px ${HAND_TIP_Y}px`,
        }}
      >
        {/* Julia's own hand drawing (cklick.svg), drawn twice slightly offset. */}
        <svg
          width={HAND_W}
          height={HAND_W * HAND_RATIO}
          viewBox="0 0 547.07 642.67"
          fill="none"
          stroke="currentColor"
          strokeWidth={SYMBOL_LINE}
          strokeOpacity={SYMBOL_OPACITY}
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path vectorEffect="non-scaling-stroke" d="Layer_1" />
          <path vectorEffect="non-scaling-stroke" d="M383.29,291.55c3.82-2.31,6.93-5.78,9.91-9.49,8.1-10.08,18.02-12.28,28.5-8.83,11.03,3.64,17.84,13.18,20.67,27.3,6.15,30.65,12.46,61.26,18.56,91.93,3.9,19.62,8.79,38.99,11.42,58.95,4.04,30.79-.72,59.87-13.01,86.86-10.56,23.16-25.78,40.21-44.75,51.96-9.35,5.79-19.44,9.1-29.35,12.88-10.68,4.07-21.3,8.4-32.07,12.12-8.05,2.79-16.17,4.32-24.57,4.62-12.21.43-24.06-1.35-35.68-6.1-7.48-3.05-14.5-7.3-21.4-12-36.25-24.67-72.72-48.79-109.02-73.33-19.48-13.16-38.94-26.37-58.62-39.05-14.2-9.14-16.22-30.42-5.59-44.53,5.68-7.53,12.04-12.89,20.25-15.03,7.26-1.9,14.18-.92,21.01,2.12,26.12,11.61,52.33,22.93,78.5,34.36,4.29,1.87,8.89,2.26,13.45,1.08" />
          <path vectorEffect="non-scaling-stroke" d="M276.68,363.98h-3.86c-4.2-17.87-8.72-35.57-12.78-53.45-2.52-11.07-6.26-21.7-6.85-33.46-.18-3.5-.23-7.01-.22-10.49,0-2.13-.49-3.68-1.66-4.99-6.42-7.18-7.45-17.56-9.82-27.01-4.13-16.42-7.59-33.12-12.07-49.38-4.26-15.5-13.66-24.1-26.46-24.82-17.7-1-30.15,16.55-30.61,35.76-.2,8.18,1.89,15.52,3.74,22.96q8.6,34.68,16.88,69.49c9.52,39.62,19.31,79.14,28.65,118.83,3.1,13.18,6.23,26.36,9.62,39.41,1.49,5.74,2.07,11.39,1.27,17-.46,3.17.4,4.69,1.76,6.54,1.45,1.98,4.01,2.95,3.77,6.49" />
          <path vectorEffect="non-scaling-stroke" d="M386.06,321.02c-2.71-8.34-3.29-17.08-3.18-25.97.02-1.9.06-3.47-1.48-5.13-2.9-3.13-4.64-7.56-6.47-11.83-10.16-23.74-33.7-26.44-47.53-9.03-2.69,3.38-5.61,6.45-9.11,8.5" />
          <path vectorEffect="non-scaling-stroke" d="M329.39,347.49c.28-3.46-.34-6.74-1.19-9.99q-4.7-18.1-8.71-36.46c-1.42-6.54-1.72-13.23-1.61-19.98.04-1.9.17-3.55-1.5-5.11-3.01-2.84-4.6-7.3-6.39-11.39-6.48-14.8-16.42-21.7-29.74-20.39-6.75.66-12.6,4.43-17.42,10.45-2.86,3.56-5.9,6.73-9.53,8.96" />
          <path vectorEffect="non-scaling-stroke" d="M137.58,224.62c.27,2.07-.2,3.34-1.98,4.03-20.9,8.21-41.42,17.87-62.2,26.53-1.5.62-2.89.86-4.39.91" />
          <path vectorEffect="non-scaling-stroke" d="M158.58,32.81c6.82,25.89,13.94,51.65,21,77.43.89,3.23,1.48,6.53,1.19,9.98" />
          <path vectorEffect="non-scaling-stroke" d="M342.07,141.45c-9.9.31-18.6,6.04-27.73,9.79-14.45,5.95-28.74,12.52-43.19,18.51-1.74.72-3.42.88-5.17.92" />
          <path vectorEffect="non-scaling-stroke" d="M265.19,37.81c.09,1.75-.16,3.38-.78,5-9.54,25.04-19.86,49.6-29.03,74.87-.62,1.71-1.14,3.22-1.1,5.04" />
          <path vectorEffect="non-scaling-stroke" d="M78.13,118.73c-.15,1.97.28,3.07,1.95,4.08q29.59,18.05,59.06,36.42c2.25,1.4,4.5.71,6.76.95" />
          <path vectorEffect="non-scaling-stroke" d="M377.11,286.21c3.82-2.31,6.94-5.79,9.91-9.49,8.11-10.09,18.02-12.28,28.5-8.83,11.04,3.64,17.84,13.18,20.67,27.3,6.16,30.65,12.47,61.26,18.56,91.93,3.9,19.62,8.8,38.99,11.42,58.95,4.04,30.78-.72,59.87-13.01,86.85-10.55,23.17-25.77,40.21-44.74,51.97-9.36,5.79-19.45,9.1-29.35,12.88-10.68,4.07-21.31,8.4-32.07,12.12-8.05,2.78-16.18,4.32-24.57,4.62-12.22.43-24.07-1.36-35.68-6.1-7.49-3.05-14.51-7.31-21.4-12-36.25-24.67-72.73-48.8-109.03-73.33-19.47-13.17-38.94-26.37-58.62-39.05-14.2-9.15-16.21-30.42-5.58-44.53,5.67-7.53,12.04-12.89,20.24-15.04,7.26-1.89,14.19-.91,21.02,2.13,26.12,11.61,52.32,22.93,78.49,34.36,4.29,1.87,8.89,2.26,13.46,1.08" />
          <path vectorEffect="non-scaling-stroke" d="M270.51,358.63h-3.86c-4.21-17.86-8.72-35.57-12.79-53.44-2.52-11.07-6.25-21.71-6.85-33.46-.17-3.51-.22-7.01-.22-10.5.01-2.12-.48-3.68-1.65-4.99-6.43-7.17-7.45-17.55-9.83-27.01-4.13-16.41-7.58-33.11-12.06-49.37-4.27-15.51-13.67-24.1-26.47-24.82-17.69-1-30.15,16.55-30.61,35.76-.2,8.18,1.9,15.52,3.74,22.95q8.6,34.69,16.89,69.49c9.51,39.63,19.31,79.15,28.64,118.84,3.1,13.18,6.24,26.36,9.63,39.41,1.49,5.74,2.06,11.39,1.26,17-.45,3.17.41,4.68,1.77,6.54,1.45,1.98,4,2.95,3.76,6.49" />
          <path vectorEffect="non-scaling-stroke" d="M379.89,315.68c-2.72-8.34-3.29-17.09-3.18-25.98.02-1.9.05-3.47-1.49-5.13-2.9-3.13-4.64-7.55-6.47-11.82-10.16-23.74-33.7-26.44-47.53-9.04-2.69,3.39-5.61,6.46-9.1,8.51" />
          <path vectorEffect="non-scaling-stroke" d="M323.21,342.15c.29-3.46-.34-6.74-1.18-9.99q-4.7-18.1-8.72-36.46c-1.41-6.55-1.71-13.24-1.6-19.98.03-1.9.16-3.55-1.5-5.12-3.02-2.83-4.6-7.29-6.39-11.38-6.49-14.8-16.43-21.7-29.74-20.39-6.76.66-12.61,4.43-17.42,10.44-2.86,3.57-5.91,6.74-9.54,8.97" />
          <path vectorEffect="non-scaling-stroke" d="M131.4,219.28c.27,2.06-.2,3.33-1.97,4.03-20.91,8.21-41.42,17.87-62.21,26.52-1.49.63-2.89.87-4.38.91" />
          <path vectorEffect="non-scaling-stroke" d="M152.4,27.47c6.82,25.89,13.94,51.64,21,77.42.89,3.23,1.48,6.53,1.2,9.99" />
          <path vectorEffect="non-scaling-stroke" d="M335.9,136.11c-9.9.3-18.61,6.04-27.73,9.79-14.46,5.95-28.75,12.52-43.19,18.51-1.75.72-3.42.88-5.18.92" />
          <path vectorEffect="non-scaling-stroke" d="M259.01,32.47c.1,1.75-.16,3.38-.77,5-9.55,25.04-19.86,49.6-29.03,74.87-.62,1.7-1.14,3.21-1.11,5.04" />
          <path vectorEffect="non-scaling-stroke" d="M71.95,113.38c-.15,1.97.28,3.07,1.95,4.09q29.6,18.04,59.07,36.42c2.24,1.4,4.5.71,6.75.95" />
        </svg>
      </div>
    </div>
  );
}

// The small crown's tip (radians): the same angle as the big home crown is
// seen at. The home crown leans GLOBE_BASE_PITCH back and its camera looks
// down on it from above; the small crown's camera looks straight at it, so
// that downward look is added here as a forward tip.
const HOME_CAM_LOOK_DOWN = Math.atan2(CAM_Y - CAM_TARGET[1], CAM_Z - CAM_TARGET[2]);
const TOWER_GLOBE_PITCH = GLOBE_BASE_PITCH + HOME_CAM_LOOK_DOWN;
// How solid the small crown is: 0.6 = shows at 60 %, 40 % see-through (was 50 %).
const TOWER_CROWN_OPACITY = 0.7; // 70 % (Julia, 14 Dec)

// The small globe on the house's left tower (the shop header, see
// HouseHeader). Same model as the big one on the home page, leaning to the
// side and slowly spinning, on a transparent background.
function TowerGlobeModel() {
  const crownGltf = useGLTF(useModelUrl(CROWN_SMALL));
  const { gl } = useThree();
  const { blob, letters } = React.useMemo(() => {
    // No letter ring (like the home page), and pewter like the home crown.
    const parts = createCrownScene(globeStandIn(), crownGltf.scene, true, false, true);
    parts.blob.traverse((child) => {
      const mesh = child as THREE.Mesh;
      if (!mesh.isMesh) return;
      const mat = mesh.material as THREE.MeshStandardMaterial;
      // Julia's weathered crown (10 Dec) brings its own colour, shine and
      // relief as textures: let them show as made, otherwise pewter.
      mat.color.set(mat.map ? "#ffffff" : PEWTER.color);
      mat.metalness = mat.metalnessMap ? 1 : PEWTER.metalness;
      mat.roughness = mat.roughnessMap ? 1 : PEWTER.roughness;
      mat.envMapIntensity = PEWTER.envIntensity;
      if (SHOW_WEAR) addWear(mat, mesh.userData.wearMatrix);
      mat.transparent = false;
      mat.opacity = 1;
    });
    return parts;
  }, [crownGltf.scene]);
  // Studio reflections for the silver crown.
  React.useEffect(() => {
    const pmrem = new THREE.PMREMGenerator(gl);
    const env = pmrem.fromScene(studioScene(), 0.02).texture;
    blob.traverse((child) => {
      const mesh = child as THREE.Mesh;
      if (mesh.isMesh) {
        (mesh.material as THREE.MeshStandardMaterial).envMap = env;
        (mesh.material as THREE.MeshStandardMaterial).needsUpdate = true;
      }
    });
    return () => {
      env.dispose();
      pmrem.dispose();
    };
  }, [gl, blob]);
  const spinRef = React.useRef<THREE.Group>(null);
  useFrame((_, delta) => {
    if (spinRef.current) spinRef.current.rotation.y -= delta * 0.06; // super slow: one turn in about 1 minute 45 s
  });
  return (
    <group rotation={[TOWER_GLOBE_PITCH, 0, 0]}>
      <group ref={spinRef}>
        <primitive object={blob} />
        <primitive object={letters} />
      </group>
    </group>
  );
}

// A dark photo studio for the silver crown to reflect: black all round with
// a few long light strips and soft boxes, so the metal gets crisp, high-
// contrast highlights and deep dark reflections (like chrome), not an even
// grey glow.
function studioScene() {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color("#050506");
  const light = (w: number, h: number, pos: [number, number, number], rot: [number, number, number], v: number) => {
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(v, v, v), side: THREE.DoubleSide })
    );
    m.position.set(...pos);
    m.rotation.set(...rot);
    scene.add(m);
  };
  // Big soft box above, a bit to the front.
  light(6, 3, [0, 5, 1.5], [Math.PI / 2, 0, 0], 2.2);
  // Tall strips left and right (long vertical highlights on the spikes).
  light(0.5, 6, [-5, 1, 1], [0, Math.PI / 2.4, 0], 3);
  light(0.5, 6, [5, 1, 0.5], [0, -Math.PI / 2.4, 0], 2.4);
  // Front-low strip (bright edge along the band).
  light(8, 0.35, [0, -0.6, 5], [0, 0, 0], 1.6);
  // Dim back panel so the back isn't pure black.
  light(10, 4, [0, 1, -6], [0, 0, 0], 0.25);
  return scene;
}

// If a 3D model can't load (a missing file, a network error), leave it out
// instead of letting the error take down the whole page (a blank site).
class ModelErrorBoundary extends React.Component<{ children: React.ReactNode; fallback?: React.ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(error: unknown) {
    console.error("3D model failed to load; showing the page without it.", error);
  }
  render() {
    return this.state.failed ? this.props.fallback ?? null : this.props.children;
  }
}

export function TowerGlobe() {
  return (
    <Canvas
      dpr={[1, 1.5]}
      camera={{ position: [0, 0, 8], fov: 40 }} // 8 (was 16): the small crown twice as big
      gl={{ toneMapping: THREE.NoToneMapping, alpha: true }}
      // Always 50 % see-through (the whole picture, so the crown's inside
      // doesn't show through its front).
      style={{ background: "transparent", opacity: TOWER_CROWN_OPACITY }}
    >
      <ambientLight intensity={1.4} />
      <directionalLight position={[-8, 6, 6]} intensity={2.2} />
      <ModelErrorBoundary>
        <React.Suspense fallback={null}>
          <TowerGlobeModel />
        </React.Suspense>
      </ModelErrorBoundary>
    </Canvas>
  );
}
