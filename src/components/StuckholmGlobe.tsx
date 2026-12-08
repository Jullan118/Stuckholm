import * as React from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import { EffectComposer, Bloom } from "@react-three/postprocessing";
import { makeOutlineMaterial } from "@/lib/inkMaterial";
import { applyHoloMaterial } from "@/lib/holoMaterial";
import { bakeToneMap, makeWovenMaterial } from "@/lib/wovenMaterial";
import GravityGrid, { type Funnel, type Well } from "./GravityGrid";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";

// The blob is a Rhino/Grasshopper export (blobben.glb). It is re-centred and
// re-scaled in code, so the file's own units don't matter.
export const BLOB_MODEL_URL: string =
  (import.meta.env.VITE_BLOB_MODEL_URL as string | undefined) || "/models/globe-letters.glb";
// The crown (Julia's model) replaces the globe body on the home page. The
// letter ring still comes from the globe file above, so it orbits the crown
// exactly as it orbited the globe.
export const CROWN_MODEL_URL: string =
  (import.meta.env.VITE_CROWN_MODEL_URL as string | undefined) || "/models/crown.glb";
// Crown width compared with the globe's (1 = as wide as the globe was; 1.38 = 20 % and then 15 % larger).
const CROWN_SIZE = 1.38;
// How opaque the crown is at the top of the page (0.9 = 10 % transparent).
const CROWN_OPACITY = 0.9;
// Crown material on the home page (the small crown in the shop header stays
// silver): "holo" = holographic glass artefact (see holoMaterial.ts),
// "matte" = the earlier matt grey. Switch back by changing this one word.
// "metal" = hard, polished silver (after Julia's reference), "holo" = the
// holographic glass, "matte" = the earlier matt grey.
const CROWN_MATERIAL: "metal" | "holo" | "matte" = "matte";
// The see-through grey (as the globe on aquam3ss.com/no1): colour and how
// opaque (0.65 = 35 % see-through).
const MATTE_COLOR = "#a9adb3";
const MATTE_OPACITY = 0.65;
// Polished silver: colour, how rough (0 = mirror, 1 = matt) and how strong
// the reflections of the studio lights are.
const SILVER_COLOR = "#d6d9de";
const SILVER_ROUGHNESS = 0.22;
const SILVER_REFLECTION = 1.0;
// How opaque the silver crown is (0.92 = 8 % see-through).
const SILVER_OPACITY = 0.92;
// Sideways lean (radians). 0 = upright; the globe leaned -Math.PI / 6 (30 degrees).
const CROWN_LEAN = -THREE.MathUtils.degToRad(15); // 15 degrees to the right
// Lifts the crown (with its letter ring) above the grid, in world units
// (2.75 = about 20 px on a 1400 x 850 window; 5.5 = 40 px).
const CROWN_LIFT = 5.5;
// Height of the text ring's bottom above the crown's bottom edge, in crown
// heights (0 = same line as the crown's base).
const CROWN_TEXT_LIFT = 0;
// Light and air, after Julia's reference picture:
// Faint white fill in the orbiting letters (0 = outlines only).
const LETTER_FILL = 0; // 0 = outlines only, as on the globe
const LETTER_COLOR = "#e6e6e6";
// Letters behind the crown are dimmed to this (0.2 = 20 % as bright), so you
// can tell back from front. LETTER_DIM_RANGE: depth over which it changes
// (world units; the crown is ~65 across).
const LETTER_BEHIND = 0.2;
const LETTER_DIM_RANGE = 60; // just under the glow threshold: no halo
// Soft glow (bloom) round bright things: the crown's light lines, the letters,
// the grid where it gathers at the crown's foot. Only things brighter than
// BLOOM_THRESHOLD glow; keep intensity low so it doesn't turn neon.
const BLOOM_INTENSITY = 0.25;
const BLOOM_THRESHOLD = 0.9;
const BLOOM_RADIUS = 0.35;
// Mist further away on the grid: lines fade into a dark grey haze between
// these distances from the camera (the crown is about 185 away).
const MIST_COLOR = "#141517";
const MIST_NEAR = 260;
const MIST_FAR = 820;
// A soft band of haze along the horizon (0 = none).
const HORIZON_HAZE = 0; // off: kept the sky as it was (pure black)

// UFO hover: the crown bobs up and down and rocks gently, like a saucer
// hanging in the air, with a faint beam of light shining down from it.
const UFO_BOB = 0; // was 0.35; 0 = no up-and-down, only spin // how far up and down (in globe radii, ~1.8 = globe radius)
const UFO_BOB_SPEED = 0.9; // radians per second (one bob in about 7 s)
const UFO_ROCK = 0; // was 0.05; 0 = no rocking // how far it rocks (radians, ~3 degrees)
const UFO_ROCK_SPEED = 0.6;
const UFO_BEAM = false; // false = no light beam
const UFO_BEAM_OPACITY = 0.22; // brightest part of the beam, right under the crown
const UFO_BEAM_LENGTH = 0.9; // in crown heights

// Glitch: for the length of the glitch, S:t Erik's head from Stockholm's
// coat of arms appears under the crown, so he is wearing it. The timing
// follows the CSS glitch in index.css (20 s loop, glitch at 5.2 %-7.8 %, 0.6 s).
// The glitch is paused for now (Julia works on the crown and the grid
// first). true = glitch back on, with S:t Erik and the stars; nothing else
// needs changing.
const GLITCH_ON = false;
const GLITCH_CYCLE_MS = 20000;
const GLITCH_FROM = 0.052;
const GLITCH_TO = 0.078;
// Head width compared with the crown's width (his hair is wider than the crown).
const ERIK_WIDTH = 0.78;
// During the glitch, the crown and S:t Erik shrink together and move up so
// all of him fits on screen (1 = no change).
// How the crown sits on S:t Erik's head during the glitch: tilted back
// (radians; 0.25 = about 14 degrees) and moved up (in crown heights).
const CROWN_WEAR_TILT = 0.12;
const CROWN_WEAR_LIFT = 0;
// Crown and S:t Erik move up together during the glitch (in crown heights),
// so more of his face shows; the crown keeps its size.
const GLITCH_RAISE = 0.42;
const GLITCH_SCALE = 1; // 1 = the crown keeps its size and place in the glitch
// How much of the way the glitch moves them up to centre (1 = fully centred
// in 3D; lower = they sit lower on screen, since the camera looks down).
const GLITCH_LIFT = 0.55;
// Julia's 3D model of S:t Erik (st-erik.glb). Its size in its own units
// (metres): hair width and height from neck base to top of head, and the
// height where the crown sits (forehead, just above the eyebrows).
export const ERIK_MODEL_URL: string =
  (import.meta.env.VITE_ERIK_MODEL_URL as string | undefined) || "/models/st-erik.glb";
const ERIK_MODEL_WIDTH = 0.14;
const ERIK_MODEL_HEIGHT = 0.197;
const ERIK_CROWN_AT = 0.172;
// Outline thickness around him, in model metres.
const ERIK_OUTLINE = 0.0012;
// Same look as the globe had: light grey, matt, no shine, and see-through
// enough that the grid shows behind it. Roughness 0 = mirror, 1 = fully matt.
const CROWN_ROUGHNESS = 0.8;
const CROWN_METALNESS = 0.2;
// Metal look: the crown reflects a soft, built-in studio room (no download),
// so it reads as metal instead of clay. Colour of the metal, and how strong
// the reflections are (0 = none, 1 = full; too high makes it glow).
const CROWN_METAL_COLOR = "#e4e7ea"; // same grey as before (GLOBE_GREY)
const CROWN_REFLECTION = 0; // 0 = matt, as before; see the metal variants (A, B, C)
// Home page light. Lower ambient = deeper shadows in the engravings.
// Soft, diffuse grey light, as on the aquam3ss.com/no1 globe page: a quiet
// ambient light for volume, soft sky/ground light, and two weak directional
// lights, so the shape shows with gentle highlights and soft shadows and low
// contrast; no hard light sources.
const CROWN_AMBIENT = 0.55;
const CROWN_KEY_LIGHT = 0.9;
const CROWN_FILL_LIGHT = 0.35;
const CROWN_SKY_LIGHT = 0.6; // soft light from above (grey) and below (dark)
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
// The crown grows out of a wide, soft bowl in the landscape, like a shallow
// crater: flat (and hidden) under the crown, then curving smoothly up and out
// until it meets the rolling landscape. Measured from the crown itself
// (world units): its base sits at y = -13.5 with radius about 62, centred at
// z = 3.8; the grid's own plane is at y = 1.27 * SCENE_SIZE.
const CROWN_FOOT_Y = -13.5;
// Crown on the home page: size (1 = as before; 0.8 = 20 % smaller) and
// sideways place (world units; + = right). Its foot stays on the ground and
// the hollow in the grid follows it.
const CROWN_DISPLAY = 0.8;
const CROWN_X = 9;
const CROWN_FOOT_RADIUS = 62 * CROWN_DISPLAY;
// Crown centre height at full size (its foot is at CROWN_FOOT_Y).
const CROWN_CENTRE_Y = 14 + CROWN_LIFT;
// Bowl: how far below the crown's foot its floor lies (so the net never cuts
// through the crown or the text), how far out the floor stays flat, and
// where the bowl has risen all the way back to the landscape.
const BOWL_BELOW_FOOT = 3;
const BOWL_FLAT_RADIUS = CROWN_FOOT_RADIUS * 1.6;
const BOWL_OUTER_RADIUS = CROWN_FOOT_RADIUS * 4.2;
// false = the wide smooth bowl above; true = the earlier funnel/hollow.
const USE_FUNNEL = false;
// Flat grid on the home page (no waves, no bowl): one level plane at the
// crown's foot. false = the bowl and waves.
const FLAT_GRID = true;
// Ways to bring out the crown's detail (combine as wanted):
// CROWN_EDGES: thin light lines on its sharp edges and ornaments (0 = off,
//   else line opacity); CROWN_CAVITY: darkens creases and engravings
//   (0 = off); CROWN_SOLID: opacity of the grey (overrides MATTE_OPACITY).
const CROWN_EDGES = Number(new URLSearchParams(typeof location !== "undefined" ? location.search : "").get("edges") ?? 0);
const CROWN_CAVITY = Number(new URLSearchParams(typeof location !== "undefined" ? location.search : "").get("cavity") ?? 1); // on (option C)
const CROWN_EDGE_ANGLE = Number(new URLSearchParams(typeof location !== "undefined" ? location.search : "").get("angle") ?? 35);
const CROWN_SOLID = Number(new URLSearchParams(typeof location !== "undefined" ? location.search : "").get("solid") ?? 0.92); // 8 % see-through (option C)

// Bowl centre, in the grid's own x/z (under the crown).
const BOWL_CENTER: [number, number] = [CROWN_X, 3.8 + 1.9 * SCENE_SIZE];
const FLAT_WELLS: Well[] = [
  {
    center: BOWL_CENTER,
    depth: -(CROWN_FOOT_Y - 0.5 - 1.27 * SCENE_SIZE),
    falloff: 0,
    bowl: { flat: 1e6, outer: 1e6 + 1 },
  },
];
const CROWN_WELLS: Well[] = [
  {
    center: BOWL_CENTER,
    depth: -(CROWN_FOOT_Y - BOWL_BELOW_FOOT - 1.27 * SCENE_SIZE),
    falloff: 0,
    bowl: { flat: BOWL_FLAT_RADIUS, outer: BOWL_OUTER_RADIUS },
  },
];
// The ground round the crown (after Julia's reference picture): every grid
// line near the crown is pulled in towards its foot, so the lines gather
// tightly round the base, and the ground rises in a soft concave curve up to
// the foot. Heights in the grid's own units (the grid sits at GRID_Y).
const GRID_Y = 1.27 * SCENE_SIZE;
// How far the landscape lies below the crown's foot (the rise up to it).
const FUNNEL_RISE = 22;
// How far out the rise reaches, in crown radii (larger = softer slope).
const FUNNEL_WIDTH = 0.9;
// The hollow the crown stands in: where its rim is (crown radii from the
// centre, just outside the text) and how far the rim lies above the crown's
// foot (grid units; the crown is about 66 tall).
const HOLLOW_RIM_AT = 1.45;
const HOLLOW_DEPTH = 13;
const CROWN_FUNNEL: Funnel = {
  center: BOWL_CENTER,
  footRadius: CROWN_FOOT_RADIUS * 1.02,
  footHeight: CROWN_FOOT_Y - GRID_Y + 0.5,
  landHeight: CROWN_FOOT_Y - GRID_Y + 0.5 + HOLLOW_DEPTH * 0.45,
  width: CROWN_FOOT_RADIUS * FUNNEL_WIDTH,
  // After Julia's drawing: the crown stands at the bottom of a hollow; the
  // ground curves up round it to a light rim just outside the text, then
  // eases out to the rolling landscape.
  // Lines fade out close to the foot (inside the text), instead of
  // crowding into straight strokes there.
  footFade: CROWN_FOOT_RADIUS * 0.6,
  hollow: {
    radius: CROWN_FOOT_RADIUS * HOLLOW_RIM_AT,
    height: HOLLOW_DEPTH,
    fall: CROWN_FOOT_RADIUS * 1.4,
    rimGlow: 0.75,
    rimWidth: CROWN_FOOT_RADIUS * 0.07,
  },
};
// Soft waves over the whole landscape (after Julia's reference picture):
// height, and distance between crests, in units of WAVE_UNIT (world units).
const WAVE_UNIT = 26.6;
const GRID_WAVE_HEIGHT = 0.38;
const GRID_WAVE_LENGTH = 7.5;
// Made once, here, not inside the render: a new object on every render made
// the grid rebuild its 58,000 line pieces all the time, which Apple's
// graphics refused to draw (the grid vanished on Macs).
const HOME_WAVES = {
  amplitude: WAVE_UNIT * GRID_WAVE_HEIGHT,
  wavelength: WAVE_UNIT * GRID_WAVE_LENGTH,
  // Waves roll right up to the crown's hollow, as in the drawing.
  calm: {
    center: BOWL_CENTER,
    inner: CROWN_FOOT_RADIUS * 1.5,
    outer: CROWN_FOOT_RADIUS * 2.4,
  },
};
const BACKDROP_WELLS: Well[] = [MAIN_WELL];
// Camera: low and level, with the horizon visible behind the globe (the version the user preferred).
const CAM_X = 0;
// Camera height. Raised (was 26.4) so you look down into the crown's hollow,
// as in Julia's drawing; set back to 26.4 for the earlier, lower view.
const CAM_Y = 14;
const CAM_Z = 189; // 10 % further back than before (172 -> 189)
const CAM_TARGET: [number, number, number] = [0, -0.6, 0];
// Light grey for the globe body.
const GLOBE_GREY = "#e4e7ea";
const CRACK_GREY = "#9aa1a6"; // lighter grey for cracks and scratches

// Night-sky navy at the top of the page, fading to white as you scroll.
const SKY_DARK = new THREE.Color("#000000"); // helsvart
const SKY_WHITE = new THREE.Color("#ffffff");
// Stars are white so they stay visible on the dark background.
// Just below the glow threshold (BLOOM_THRESHOLD), so the stars look as they
// did before the glow was added: crisp, without a halo.
const STAR = "#e0e0e0";


useGLTF.preload(BLOB_MODEL_URL);
useGLTF.preload(CROWN_MODEL_URL);
// S:t Erik only appears in the glitch, which is off: don't download him then.
if (GLITCH_ON) useGLTF.preload(ERIK_MODEL_URL);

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

// Home page: the crown in the globe's place, with the globe's letter ring.
// The crown is centred where the globe was and scaled so it is as wide as
// the globe, so the ring keeps the same distance around it.
export function createCrownWithLetters(
  globeScene: THREE.Object3D,
  crownScene: THREE.Object3D,
  material: "metal" | "holo" | "matte" = CROWN_MATERIAL
) {
  const { blob: globe, letters } = createBlobFromModel(globeScene);

  // The cross of hand-drawn capitals ("Handskiss versal") sat on top of the
  // globe; it doesn't belong on the crown, so only the orbiting band is kept.
  letters.children
    .filter((child) => child.name.replace(/ /g, "_").startsWith("Handskiss_versal"))
    .forEach((child) => letters.remove(child));

  // Globe width in the scene, after createBlobFromModel's scaling.
  globe.updateMatrixWorld(true);
  const globeBox = new THREE.Box3().setFromObject(globe);
  const globeSize = globeBox.getSize(new THREE.Vector3());
  const globeWidth = Math.max(globeSize.x, globeSize.z);

  const crown = crownScene.clone(true);
  crown.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(crown);
  const size = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());
  const scale = (globeWidth * CROWN_SIZE) / Math.max(size.x, size.z);
  crown.scale.setScalar(scale);
  crown.position.copy(center).multiplyScalar(-scale);

  // Each mesh gets its own copy of the silver material, so it can fade out
  // on scroll without changing the cached file.
  crown.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (!mesh.isMesh) return;
    const mat = (mesh.material as THREE.MeshPhysicalMaterial).clone();
    const metal = material === "metal";
    mat.color = new THREE.Color(metal ? SILVER_COLOR : CROWN_METAL_COLOR);
    mat.roughness = metal ? SILVER_ROUGHNESS : CROWN_ROUGHNESS;
    mat.metalness = metal ? 1 : CROWN_METALNESS;
    mat.envMapIntensity = metal ? SILVER_REFLECTION : CROWN_REFLECTION;
    if (mat.isMeshPhysicalMaterial) {
      mat.clearcoat = 0;
      mat.transmission = 0;
      mat.specularIntensity = 0.3;
    }
    // Drawn after S:t Erik's head (glitch) and after the letters (1), so the
    // see-through crown covers the text behind it, dimming it, while text in
    // front (which writes depth) stays on top.
    mesh.renderOrder = 3;
    mat.transparent = true;
    mat.opacity = metal ? SILVER_OPACITY : CROWN_OPACITY;
    // Always transparent, so the crown can fade out on scroll (at opacity 1
    // it still looks solid).
    mat.transparent = true;
    mat.depthWrite = true;
    if (!metal && material === "matte") {
      // Like the globe on aquam3ss.com/no1: mid grey, see-through enough to
      // show the crown's far side and the grid behind it, both sides drawn,
      // so it reads as a light, glassy model rather than clay.
      mat.color = new THREE.Color(MATTE_COLOR);
      mat.opacity = CROWN_SOLID || MATTE_OPACITY;
      mat.side = THREE.DoubleSide;
      mat.depthWrite = false;
    }
    if (CROWN_CAVITY > 0) {
      // Darken where the surface bends sharply (creases, engravings).
      mat.onBeforeCompile = (shader) => {
        shader.fragmentShader = shader.fragmentShader.replace(
          "#include <dithering_fragment>",
          `#include <dithering_fragment>
          float cav = length(fwidth(normal)) * ${(CROWN_CAVITY * 3).toFixed(2)};
          gl_FragColor.rgb *= 1.0 - clamp(cav, 0.0, 0.7);`
        );
      };
    }
    if (CROWN_EDGES > 0) {
      const edges = new THREE.LineSegments(
        new THREE.EdgesGeometry(mesh.geometry, CROWN_EDGE_ANGLE),
        new THREE.LineBasicMaterial({ color: "#f2f2f2", transparent: true, opacity: CROWN_EDGES, depthWrite: false })
      );
      edges.renderOrder = 4;
      mesh.add(edges);
    }
    mesh.material = mat;
  });

  // Lower the letter ring so the bottom of the text lines up with the bottom
  // edge of the crown. CROWN_TEXT_LIFT moves it up from there (in crown
  // heights; 0 = text bottom on the crown's bottom edge).
  crown.updateMatrixWorld(true);
  letters.updateMatrixWorld(true);
  const crownBottom = new THREE.Box3().setFromObject(crown).min.y;
  const crownHeight = size.y * scale;
  const lettersBottom = new THREE.Box3().setFromObject(letters).min.y;
  letters.position.y += crownBottom - lettersBottom + crownHeight * CROWN_TEXT_LIFT;

  letters.traverse((child) => {
    child.renderOrder = 1; // before the crown (3), see above
    // The letters get a faint white fill (they were outlines only), so they
    // read as frosted light like in Julia's reference; their edge lines
    // glow through the bloom.
    const mesh = child as THREE.Mesh;
    if (mesh.isMesh) {
      mesh.material = new THREE.MeshBasicMaterial({
        color: "#ffffff",
        transparent: true,
        opacity: LETTER_FILL,
        depthWrite: false,
        fog: false,
      });
    }
    const line = child as THREE.LineSegments;
    if (line.isLineSegments) {
      // Own material per letter, so each can be dimmed on its own when it
      // passes behind the crown.
      line.material = (line.material as THREE.LineBasicMaterial).clone();
      const m = line.material as THREE.LineBasicMaterial;
      m.fog = false;
      // Just under the glow threshold, so the letters are plain thin white
      // outlines (as on the globe), without a halo.
      m.color.set(LETTER_COLOR);
    }
  });

  if (material === "holo") {
    const holoMaterials = applyHoloMaterial(crown);
    // Each frame the holo materials need the crown's own units (see below).
    crown.userData.holoMaterials = holoMaterials;
  }

  const holder = new THREE.Group();
  holder.add(crown);
  holder.userData.crown = crown;
  const crownRadius = (Math.max(size.x, size.z) * scale) / 2;
  return { blob: holder, letters, crownBottom, crownHeight, crownRadius };
}


// The UFO's light beam: an open cone under the crown, brightest at the top
// and fading to nothing at the bottom. Added on top (additive), so it only
// ever brightens what is behind it.
function UfoBeam({ top, radius, length, fadeRef, glitchRef }: {
  top: number;
  radius: number;
  length: number;
  fadeRef: React.MutableRefObject<number>;
  glitchRef: React.RefObject<HTMLDivElement>;
}) {
  const material = React.useMemo(
    () =>
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        uniforms: { uOpacity: { value: UFO_BEAM_OPACITY }, uTime: { value: 0 } },
        vertexShader: `
          varying float vH;
          varying vec3 vNormal;
          varying vec3 vView;
          void main() {
            vH = uv.y; // 1 at the top (crown), 0 at the bottom
            vec4 mv = modelViewMatrix * vec4(position, 1.0);
            vNormal = normalize(normalMatrix * normal);
            vView = normalize(-mv.xyz);
            gl_Position = projectionMatrix * mv;
          }`,
        fragmentShader: `
          uniform float uOpacity;
          uniform float uTime;
          varying float vH;
          varying vec3 vNormal;
          varying vec3 vView;
          void main() {
            float flicker = 0.85 + 0.15 * sin(uTime * 2.3 + vH * 6.0);
            // Soft sides: strongest where the cone faces the camera, fading
            // to nothing at its outline, so it reads as light, not a surface.
            float facing = pow(abs(dot(normalize(vNormal), normalize(vView))), 2.0);
            float fall = vH * vH * vH;
            gl_FragColor = vec4(vec3(1.0), uOpacity * fall * facing * flicker);
          }`,
      }),
    []
  );
  useFrame((state) => {
    material.uniforms.uTime.value = state.clock.elapsedTime;
    // Off during the glitch, so it doesn't light up S:t Erik's forehead.
    const off = isGlitching(glitchRef.current);
    material.uniforms.uOpacity.value = off ? 0 : UFO_BEAM_OPACITY * fadeRef.current;
  });
  return (
    <mesh position={[0, top - length / 2, 0]} material={material}>
      <cylinderGeometry args={[radius * 0.7, radius * 1.1, length, 64, 1, true]} />
    </mesh>
  );
}

// True while the CSS glitch runs (read from its clock, so the 3D scene
// changes exactly when the glitch shows).
function isGlitching(el: HTMLElement | null) {
  const anim = el
    ?.getAnimations()
    .find((a) => (a as CSSAnimation).animationName === "stuck-glitch");
  if (!anim || anim.currentTime == null) return false;
  const t = (Number(anim.currentTime) % GLITCH_CYCLE_MS) / GLITCH_CYCLE_MS;
  return t >= GLITCH_FROM && t < GLITCH_TO;
}

// Hides what's inside it while the glitch runs (used for the grid).
function HideInGlitch({ glitchRef, children }: {
  glitchRef: React.RefObject<HTMLDivElement>;
  children: React.ReactNode;
}) {
  const ref = React.useRef<THREE.Group>(null);
  useFrame(() => {
    if (ref.current) ref.current.visible = !isGlitching(glitchRef.current);
  });
  return <group ref={ref}>{children}</group>;
}

// S:t Erik's head, shown only while the glitch runs. It always faces the
// camera and sits inside the crown, so the crown's front edge covers the top
// of his hair like a real crown on a head.
function StErik({
  crownBase,
  width,
  glitchRef,
  fadeRef,
}: {
  crownBase: number;
  width: number;
  glitchRef: React.RefObject<HTMLDivElement>;
  fadeRef: React.MutableRefObject<number>;
}) {
  const gltf = useGLTF(ERIK_MODEL_URL);
  const rootRef = React.useRef<THREE.Group>(null);
  const scale = width / ERIK_MODEL_WIDTH;

  // Julia's 3D head covered in small shiny woven tiles; the shade of each
  // tile draws his face in the ink look (see wovenMaterial.ts), plus a thin
  // black outline around him.
  const { gl } = useThree();
  const { model, material, toneMap } = React.useMemo(() => {
    const model = gltf.scene.clone(true);
    const toneMap = bakeToneMap(gl, gltf.scene);
    const material = makeWovenMaterial(toneMap.texture);
    const meshes: THREE.Mesh[] = [];
    model.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) meshes.push(child as THREE.Mesh);
    });
    meshes.forEach((mesh) => {
      mesh.material = material;
      mesh.add(new THREE.Mesh(mesh.geometry, makeOutlineMaterial(ERIK_OUTLINE)));
    });
    return { model, material, toneMap };
  }, [gltf.scene, gl]);
  React.useEffect(() => () => toneMap.dispose(), [toneMap]);

  useFrame((state) => {
    const root = rootRef.current;
    if (!root) return;
    root.visible = isGlitching(glitchRef.current) && fadeRef.current > 0.4;
    if (!root.visible) return;
    // Stands straight and faces forward (towards the viewer), like the coat
    // of arms. (Turning him to look at the camera tipped his head back, since
    // he turns around his neck.)
    root.updateMatrixWorld(true);
    // The tiles are laid out in the model's own units (see wovenMaterial.ts).
    material.uniforms.uRootInv.value.copy(model.matrixWorld).invert();
  });

  return (
    // The model's height ERIK_CROWN_AT (forehead, above the eyebrows) sits at
    // the crown's base, so he wears the crown. He is solid, so the crown's
    // front edge (drawn after him) covers his hair, and its back is hidden.
    <group ref={rootRef} position={[0, crownBase - ERIK_CROWN_AT * scale, 0]} visible={false}>
      <primitive object={model} scale={scale} />
    </group>
  );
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

// Sideways drag spins the globe around its vertical axis (no limit). Vertical
// drag tilts it, but never past this angle, so it can't end up upside down.
const PITCH_LIMIT = 0.9; // radians, about 50 degrees
// Resting tilt: the globe's top leans towards the viewer (about 23 degrees),
// on top of the sideways lean.
const GLOBE_BASE_PITCH = -THREE.MathUtils.degToRad(5); // radians; positive = top leans forward. -5 degrees: the crown leans 5 degrees back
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
  glitchRef,
}: {
  scrollProgress: number;
  dragRef: React.MutableRefObject<DragState>;
  interactRef: React.MutableRefObject<InteractState>;
  glitchRef: React.RefObject<HTMLDivElement>;
}) {
  const groupRef = React.useRef<THREE.Group>(null);
  const ringRef = React.useRef<THREE.Group>(null);
  const progressRef = React.useRef(0);
  const yawRef = React.useRef(0);
  const pitchRef = React.useRef(0);
  const gltf = useGLTF(BLOB_MODEL_URL);
  const crownGltf = useGLTF(CROWN_MODEL_URL);
  const { blob, letters, crownBottom, crownHeight, crownRadius } = React.useMemo(
    () => createCrownWithLetters(gltf.scene, crownGltf.scene),
    [gltf.scene, crownGltf.scene]
  );
  // Reflections for the crown only (S:t Erik and the rest are not affected).
  const { gl } = useThree();
  React.useEffect(() => {
    const pmrem = new THREE.PMREMGenerator(gl);
    const env = pmrem.fromScene(
      CROWN_MATERIAL === "metal" ? studioScene() : new RoomEnvironment(),
      0.02
    ).texture;
    blob.traverse((child) => {
      const mesh = child as THREE.Mesh;
      if (!mesh.isMesh) return;
      const mat = mesh.material as THREE.MeshStandardMaterial;
      mat.envMap = env;
      mat.needsUpdate = true;
    });
    return () => {
      env.dispose();
      pmrem.dispose();
    };
  }, [gl, blob]);
  const crownCentre = React.useMemo(() => new THREE.Vector3(), []);
  const letterPos = React.useMemo(() => new THREE.Vector3(), []);
  const hoverRef = React.useRef<THREE.Group>(null);
  const wearRef = React.useRef<THREE.Group>(null);
  // Middle of crown + S:t Erik together (top of crown to his chin), in
  // hover-group units; the glitch centres this where the crown was.
  const glitchMid = React.useMemo(() => {
    const crownTop = (crownBottom + crownHeight) * 1.08;
    const erikScale = (crownRadius * 2 * 1.08 * ERIK_WIDTH) / ERIK_MODEL_WIDTH;
    const headBottom = crownBottom * 1.08 - ERIK_CROWN_AT * erikScale;
    return (crownTop + headBottom) / 2;
  }, [crownBottom, crownHeight, crownRadius]);
  const fadeRef = React.useRef(1);

  React.useEffect(() => {
    progressRef.current = scrollProgress;
  }, [scrollProgress]);

  // Every material on the globe body, collected once so the glitch can recolour them.
  const bodyMaterials = React.useMemo(() => {
    const list: THREE.MeshStandardMaterial[] = [];
    blob.traverse((child) => {
      const mesh = child as THREE.Mesh;
      if (mesh.isMesh) list.push(mesh.material as THREE.MeshStandardMaterial);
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
  const tmp = React.useMemo(
    () => ({ centre: new THREE.Vector3(), edge: new THREE.Vector3(), scale: new THREE.Vector3(), right: new THREE.Vector3() }),
    []
  );

  useFrame((state, delta) => {
    const group = groupRef.current;
    if (!group) return;

    // Fade the globe out as the page scrolls down to the white part, so it
    // is gone by the time the background is white.
    const fade = 1 - THREE.MathUtils.smoothstep(progressRef.current, 0.2, 0.9);
    fadeRef.current = fade;

    // UFO hover: bob up and down and rock gently. During the glitch the whole
    // thing (crown + S:t Erik) shrinks and is centred on where the crown was,
    // so all of S:t Erik fits on screen.
    const hover = hoverRef.current;
    if (hover) {
      const t = state.clock.elapsedTime;
      const glitch = isGlitching(glitchRef.current);
      const g = glitch ? GLITCH_SCALE : 1;
      hover.scale.setScalar(g);
      const lift = glitch
        ? GLITCH_SCALE !== 1
          ? -glitchMid * g * GLITCH_LIFT
          : crownHeight * 1.08 * GLITCH_RAISE
        : 0;
      hover.position.y = lift + Math.sin(t * UFO_BOB_SPEED) * UFO_BOB;
      hover.rotation.x = Math.sin(t * UFO_ROCK_SPEED) * UFO_ROCK;
      hover.rotation.z = Math.cos(t * UFO_ROCK_SPEED * 0.8) * UFO_ROCK;
    }
    const wear = wearRef.current;
    if (wear) {
      const glitch = isGlitching(glitchRef.current);
      wear.rotation.x = glitch ? -CROWN_WEAR_TILT : 0;
      wear.position.y = crownBottom * 1.08 + (glitch ? crownHeight * 1.08 * CROWN_WEAR_LIFT : 0);
    }
    // The orbiting text fades out with the crown, and each letter dims while
    // it is behind the crown (further from the camera than the crown's
    // centre), so it reads clearly as behind.
    const camPos = state.camera.position;
    blob.getWorldPosition(crownCentre);
    const centreDist = camPos.distanceTo(crownCentre);
    letters.traverse((child) => {
      const m = (child as THREE.Mesh).material as THREE.Material & { opacity: number; userData: any } | undefined;
      if (!m) return;
      if (m.userData.baseOpacity === undefined) m.userData.baseOpacity = m.opacity;
      m.transparent = true;
      let depthDim = 1;
      if ((child as THREE.LineSegments).isLineSegments) {
        const geo = (child as THREE.LineSegments).geometry;
        if (!geo.boundingSphere) geo.computeBoundingSphere();
        letterPos.copy(geo.boundingSphere!.center).applyMatrix4(child.matrixWorld);
        const behind = (camPos.distanceTo(letterPos) - centreDist) / LETTER_DIM_RANGE;
        depthDim = 1 - (1 - LETTER_BEHIND) * THREE.MathUtils.smoothstep(behind, -0.15, 0.35);
      }
      m.opacity = m.userData.baseOpacity * fade * depthDim;
    });
    bodyMaterials.forEach((mat) => {
      const shader = mat as unknown as THREE.ShaderMaterial;
      if (shader.uniforms?.uOpacity) shader.uniforms.uOpacity.value = fade;
      else {
        mat.opacity =
          (CROWN_MATERIAL === "metal" ? SILVER_OPACITY : CROWN_MATERIAL === "matte" ? MATTE_OPACITY : CROWN_OPACITY) * fade;
      }
    });
    // Holographic crown: grid and frost follow the crown as it spins.
    const crownObj = blob.userData.crown as THREE.Object3D | undefined;
    const holo = crownObj?.userData.holoMaterials as THREE.ShaderMaterial[] | undefined;
    if (crownObj && holo) {
      crownObj.updateMatrixWorld();
      const inv = holo[0].uniforms.uCrownInv.value as THREE.Matrix4;
      inv.copy(crownObj.matrixWorld).invert();
    }

    const drag = dragRef.current;
    if (drag.dragging) {
      yawRef.current += drag.deltaX * DRAG_SPEED;
      // Only turning round (left/right). Tipping the crown up/down by
      // dragging (around the X axis) is switched off.
      drag.deltaX = 0;
      drag.deltaY = 0;
    } else {
      // Idle spin around the globe's own (possibly tilted) vertical axis.
      const spinSpeed = 0.07 + progressRef.current * 0.18;
      yawRef.current -= delta * spinSpeed;
    }
    // The letter ring has no spin of its own: it turns with the globe, in the
    // same direction (medsols, seen from above) and at the same speed.
    // Spin around the globe's own axis (its Y, which runs bottom to cross). Order XYZ
    // keeps that axis tilted but fixed while it turns, so the globe never wobbles.
    group.rotation.set(GLOBE_BASE_PITCH + pitchRef.current, yawRef.current, 0, "XYZ");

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
    it.active = fade > 0.4;
    if (it.pointer && it.active) {
      const px = ((it.pointer.x + 1) / 2) * size.width;
      const py = ((1 - it.pointer.y) / 2) * size.height;
      it.hovering = Math.hypot(px - it.globeX, py - it.globeY) < it.globeR * HOVER_RADIUS;
    } else {
      it.hovering = false;
    }
  });

  return (
    // Outer group: the lean (30 degrees to the right) and 10 % larger size.
    // The inner group keeps the drag and spin.
    <group
      position={[CROWN_X, CROWN_FOOT_Y + (CROWN_CENTRE_Y - CROWN_FOOT_Y) * CROWN_DISPLAY, 3.8]}
      rotation={[0, 0, CROWN_LEAN]}
      scale={2.17 * SCENE_SIZE * GLOBE_SIZE * CROWN_DISPLAY}
    >
      {/* Hover group: the UFO bob and rock. The spin and drag sit inside it. */}
      <group ref={hoverRef}>
        {UFO_BEAM && (
          <UfoBeam
            top={crownBottom * 1.08}
            radius={crownRadius * 1.08}
            length={crownHeight * 1.08 * UFO_BEAM_LENGTH}
            fadeRef={fadeRef}
            glitchRef={glitchRef}
          />
        )}
        {GLITCH_ON && (
        <React.Suspense fallback={null}>
          <StErik
            crownBase={crownBottom * 1.08}
            width={crownRadius * 2 * 1.08 * ERIK_WIDTH}
            glitchRef={glitchRef}
            fadeRef={fadeRef}
          />
        </React.Suspense>
        )}
        {/* Worn-crown pose for the glitch: tilts back around the middle of
            its base and moves up a little, so it sits on S:t Erik's head. */}
        <group ref={wearRef} position={[0, crownBottom * 1.08, 0]}>
          <group position={[0, -crownBottom * 1.08, 0]}>
            <group ref={groupRef} scale={1.08}>
              <primitive object={blob} />
              <group ref={ringRef}>
                <primitive object={letters} />
              </group>
            </group>
          </group>
        </group>
      </group>
    </group>
  );
}

// Outline of an eight-point compass sparkle: long spikes on the main axes,
// shorter ones on the diagonals, and concave sides between them.
// Fades the background from night-sky navy to white as scroll progresses.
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

// A soft haze of light round the crown (after Julia's drawing): a glow
// behind and around the crown, and a pool of light on the ground at its foot.
// Added on top (additive) and faint, so it reads as lit mist, not neon.
const CROWN_HAZE = 0; // glow round the crown (0 = none; off: near-black backdrop)
const GROUND_LIGHT = 0; // light pool on the ground at the foot (0 = none)

function radialGlowTexture() {
  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, "rgba(255,255,255,1)");
  g.addColorStop(0.35, "rgba(255,255,255,0.45)");
  g.addColorStop(0.7, "rgba(255,255,255,0.1)");
  g.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function CrownHaze({ progress }: { progress: number }) {
  const tex = React.useMemo(() => radialGlowTexture(), []);
  const fade = 1 - THREE.MathUtils.clamp(progress, 0, 1);
  // Crown centre and foot (world units, measured from the crown).
  const footY = CROWN_FOOT_Y;
  const r = CROWN_FOOT_RADIUS;
  return (
    <group position={[0, 0, 3.8]}>
      {/* Glow round the crown, always facing the viewer. */}
      <sprite position={[0, footY + r * 0.45, -r * 0.2]} scale={[r * 3.2, r * 2.2, 1]} renderOrder={0}>
        <spriteMaterial
          map={tex}
          transparent
          depthWrite={false}
          depthTest={false}
          blending={THREE.AdditiveBlending}
          opacity={CROWN_HAZE * fade}
          fog={false}
        />
      </sprite>
      {/* Light pool on the ground round the foot. */}
      <mesh position={[0, footY + 0.6, 0]} rotation={[-Math.PI / 2, 0, 0]} renderOrder={0}>
        <planeGeometry args={[r * 4.4, r * 4.4]} />
        <meshBasicMaterial
          map={tex}
          transparent
          depthWrite={false}
          blending={THREE.AdditiveBlending}
          opacity={GROUND_LIGHT * fade}
          fog={false}
        />
      </mesh>
    </group>
  );
}

// A soft band of grey haze along the horizon, far behind the grid, so the
// landscape seems to disappear into mist. Fades out with the dark sky.
function HorizonHaze({ progress }: { progress: number }) {
  const material = React.useMemo(
    () =>
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        fog: false,
        uniforms: {
          uColor: { value: new THREE.Color("#9aa0a8") },
          uStrength: { value: HORIZON_HAZE },
        },
        vertexShader: `
          varying vec2 vUv;
          void main() {
            vUv = uv;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }`,
        fragmentShader: `
          uniform vec3 uColor;
          uniform float uStrength;
          varying vec2 vUv;
          void main() {
            // Strongest a little below the middle (the horizon), soft above
            // and below; soft at the far left and right too.
            float y = (vUv.y - 0.45) / 0.22;
            float band = exp(-y * y);
            float x = abs(vUv.x - 0.5) * 2.0;
            band *= 1.0 - smoothstep(0.7, 1.0, x);
            gl_FragColor = vec4(uColor, band * uStrength);
            #include <colorspace_fragment>
          }`,
      }),
    []
  );
  React.useEffect(() => {
    material.uniforms.uStrength.value = HORIZON_HAZE * (1 - THREE.MathUtils.clamp(progress, 0, 1));
  }, [progress, material]);
  // Just beyond the far edge of the grid, facing the camera.
  return (
    <mesh position={[0, -10, -620]} material={material} renderOrder={-1}>
      <planeGeometry args={[3200, 420]} />
    </mesh>
  );
}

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
            fog: false, // stars stay clear above the mist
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
        fog: false,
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
function FitCamera() {
  const size = useThree((state) => state.size);
  const camera = useThree((state) => state.camera);

  React.useEffect(() => {
    const aspect = size.width / size.height;
    const halfTan = Math.tan(THREE.MathUtils.degToRad(45 / 2));
    // 75 = half-width (world units) the view must hold: the letter ring and the sun/Earth.
    const fit = 75 / (halfTan * aspect);
    camera.position.set(CAM_X, CAM_Y, Math.max(CAM_Z, fit));
    // Titta ner så att nätet fyller hela bilden ända ut till kanten.
    camera.lookAt(CAM_TARGET[0], CAM_TARGET[1], CAM_TARGET[2]);
  }, [size, camera]);

  return null;
}

// The far sky. Everything sits at SKY_DISTANCE, above the grid's horizon, so
// nothing lands on the net. Stars are tiny fixed-size dots and sparkles.
const SKY_DISTANCE = 1500;
const SKY_FAR = 5000; // camera far plane, so the sky isn't clipped
const SKY_STAR_COUNT = 480;
const SKY_SPARKLE_COUNT = 80;
// Height range of the sky stars (radians above the scene centre), spread
// evenly from just above the grid's horizon to the top of the view.
const SKY_EL_MIN = 0.0;
const SKY_EL_MAX = 0.51;

// Direction from the scene centre. -Z is into the scene, where the camera looks.
function skyPoint(az: number, el: number) {
  return new THREE.Vector3(
    Math.sin(az) * Math.cos(el),
    Math.sin(el),
    -Math.cos(az) * Math.cos(el)
  ).multiplyScalar(SKY_DISTANCE);
}

// Stars below the horizon, where the grid usually is. Only shown during the
// glitch, when the grid disappears, so the whole black surface is full of
// stars. Down to this elevation (radians below the horizon).
const GLITCH_SKY_EL_MIN = -0.75;

function SkyField({
  progress,
  elMin = SKY_EL_MIN,
  elMax = SKY_EL_MAX,
  onlyInGlitch,
}: {
  progress: number;
  elMin?: number;
  elMax?: number;
  // When given, the stars show only while the glitch runs.
  onlyInGlitch?: React.RefObject<HTMLDivElement>;
}) {
  // Same density of stars as the normal sky, whatever the height of the band.
  const density = (elMax - elMin) / (SKY_EL_MAX - SKY_EL_MIN);
  const starCount = Math.round(SKY_STAR_COUNT * density);
  const sparkleCount = Math.round(SKY_SPARKLE_COUNT * density);
  const groupRef = React.useRef<THREE.Group>(null);
  const { camera } = useThree();
  const progressRef = React.useRef(progress);

  React.useEffect(() => {
    progressRef.current = progress;
  }, [progress]);

  const dotGeometry = React.useMemo(() => {
    const arr = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      const p = skyPoint((Math.random() * 2 - 1) * 1.3, elMin + Math.random() * (elMax - elMin));
      arr.set([p.x, p.y, p.z], i * 3);
    }
    return new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(arr, 3));
  }, [starCount, elMin, elMax]);

  const sparkles = React.useMemo(
    () =>
      Array.from({ length: sparkleCount }, (_, i) => ({
        pos: skyPoint((Math.random() * 2 - 1) * 1.3, elMin + Math.random() * (elMax - elMin)),
        size: i < sparkleCount * 0.6 ? 10 + Math.random() * 8 : 6 + Math.random() * 5,
      })),
    [sparkleCount, elMin, elMax]
  );
  const sparkleGeometry = React.useMemo(
    () => new THREE.BufferGeometry().setFromPoints(sparkleOutline(1)),
    []
  );

  const materials = React.useMemo(
    () => ({
      dots: new THREE.PointsMaterial({
        fog: false,
        color: STAR,
        size: 1.8,
        sizeAttenuation: false,
        transparent: true,
        depthWrite: false,
      }),
      line: new THREE.LineBasicMaterial({ color: STAR, transparent: true, fog: false }),
    }),
    []
  );


  useFrame(() => {
    const fade = 1 - THREE.MathUtils.clamp(progressRef.current, 0, 1);
    materials.dots.opacity = fade;
    materials.line.opacity = fade;
    if (onlyInGlitch && groupRef.current) {
      groupRef.current.visible = isGlitching(onlyInGlitch.current);
    }
    // Turn the discs to face the camera.
  });

  return (
    <group ref={groupRef} visible={!onlyInGlitch}>
      <points geometry={dotGeometry} material={materials.dots} />
      {sparkles.map((s, i) => (
        <lineLoop
          key={i}
          geometry={sparkleGeometry}
          material={materials.line}
          position={s.pos}
          scale={s.size}
        />
      ))}
    </group>
  );
}

export function StuckholmGlobe({
  scrollProgress = 0,
  backgroundOnly = false,
  onEnter,
}: {
  scrollProgress?: number;
  // Only the sky, stars and line grid, without the globe. Used as the faint
  // background on the other pages (see SpaceBackdrop).
  backgroundOnly?: boolean;
  // Called when the visitor clicks (or taps) the globe. When set, the mouse
  // becomes an arrow pointing at the globe out in space, and turns into
  // "Enter" over the globe.
  onEnter?: () => void;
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
      className={`relative w-full h-full${GLITCH_ON ? " stuck-glitch" : ""}`}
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
        <GlobeCursor containerRef={containerRef} interactRef={interactRef} />
      )}
      {/* No tone mapping: it would grey out the pure white and darken the ink. */}
      <Canvas
        dpr={[1, 1.5]}
        camera={{ position: [CAM_X, CAM_Y, CAM_Z], fov: 45, far: SKY_FAR }}
        gl={{ toneMapping: THREE.NoToneMapping }}
      >
        <ambientLight intensity={CROWN_AMBIENT} />
        <hemisphereLight args={["#c8ccd2", "#16171a", CROWN_SKY_LIGHT]} />
        <directionalLight position={[-6, 9, 7]} intensity={CROWN_KEY_LIGHT} />
        <directionalLight position={[8, 3, 5]} intensity={CROWN_FILL_LIGHT} />
        <SceneBackground progress={scrollProgress} />
        {!backgroundOnly && <fog attach="fog" args={[MIST_COLOR, MIST_NEAR, MIST_FAR]} />}
        {!backgroundOnly && HORIZON_HAZE > 0 && <HorizonHaze progress={scrollProgress} />}
        {!backgroundOnly && (CROWN_HAZE > 0 || GROUND_LIGHT > 0) && <CrownHaze progress={scrollProgress} />}
        <SkyField progress={scrollProgress} />
        {!backgroundOnly && (
          <SkyField progress={scrollProgress} elMin={GLITCH_SKY_EL_MIN} elMax={SKY_EL_MIN} onlyInGlitch={containerRef} />
        )}
        <FitCamera />
        {!backgroundOnly && (
          <ModelErrorBoundary>
            {/* Own loading boundary: the sky and the grid show at once, and
                the crown appears as soon as its file has loaded (before, the
                whole scene stayed black until then). */}
            <React.Suspense fallback={null}>
            <DriftingGlobe scrollProgress={scrollProgress} dragRef={dragRef} interactRef={interactRef} glitchRef={containerRef} />
            </React.Suspense>
          </ModelErrorBoundary>
        )}
        {/* Linjenätet under globen. Tonas bort när bakgrunden blir vit,
            och försvinner helt under glitchen. */}
        <HideInGlitch glitchRef={containerRef}>
        <GravityGrid
          wells={backgroundOnly ? BACKDROP_WELLS : FLAT_GRID ? FLAT_WELLS : CROWN_WELLS}
          // The funnel (lines pulled in to the crown's foot) looked tangled
          // from the low camera; a wide, smooth bowl reads cleanly instead.
          funnel={backgroundOnly || !USE_FUNNEL ? undefined : CROWN_FUNNEL}
          fog={!backgroundOnly}
          waves={backgroundOnly || FLAT_GRID ? undefined : HOME_WAVES}
          size={303.6 * SCENE_SIZE}
          divisions={backgroundOnly ? 88 : 110}
          // Lines glow where the net sinks; measured against the deepest
          // point, so the glow stays even though the crown's dip is shallower.
          depth={
            backgroundOnly
              ? 10.12 * SCENE_SIZE * DIP_DEPTH_SCALE
              : CROWN_WELLS[0].depth
          }
          falloff={11.4 * SCENE_SIZE * DIP_SCALE}
          position={GRID_POS}
          rotation={[0, 0, 0]}
          clearRadius={0}
          clearCenter={WELL_CENTER}
          wellCenter={WELL_CENTER}
          clearFade={0}
          opacity={0.45 * (1 - scrollProgress)}
        />
        </HideInGlitch>
        {!backgroundOnly && (
          <EffectComposer multisampling={0} frameBufferType={THREE.UnsignedByteType}>
            <Bloom
              mipmapBlur
              intensity={BLOOM_INTENSITY * (1 - THREE.MathUtils.smoothstep(scrollProgress, 0.2, 0.9))}
              luminanceThreshold={BLOOM_THRESHOLD}
              luminanceSmoothing={0.08}
              radius={BLOOM_RADIUS}
            />
          </EffectComposer>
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
}: {
  containerRef: React.RefObject<HTMLDivElement>;
  interactRef: React.MutableRefObject<InteractState>;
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
      const visible = !!it.pointer && it.active;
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
      if (it.hovering !== lastHover) {
        lastHover = it.hovering;
        arrow.style.opacity = it.hovering ? "0" : "1";
        enter.style.opacity = it.hovering ? "1" : "0";
        enter.style.transform = it.hovering ? ENTER_SHOWN : ENTER_HIDDEN;
      }
    };
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      if (containerRef.current) containerRef.current.style.cursor = "";
    };
  }, [containerRef, interactRef]);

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

// If a 3D model can't load (a missing file, a network error), leave it out
// instead of letting the error take down the whole page (a blank site).
class ModelErrorBoundary extends React.Component<{ children: React.ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(error: unknown) {
    console.error("3D model failed to load; showing the page without it.", error);
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

// The tower crown's forward tip (radians): tilted so you see into it a little.
const TOWER_GLOBE_PITCH = 0.35;

// The small crown on the house's left tower (the shop header, see
// HouseHeader). Same crown and letter ring as the home page, polished silver,
// slowly spinning, on a transparent background.
function TowerGlobeModel() {
  const gltf = useGLTF(BLOB_MODEL_URL);
  const crownGltf = useGLTF(CROWN_MODEL_URL);
  const { gl } = useThree();
  const { blob, letters } = React.useMemo(() => {
    const parts = createCrownWithLetters(gltf.scene, crownGltf.scene, "metal");
    // The letters are white for the dark sky on the home page; on the white
    // shop pages they get the ink colour and no fill.
    parts.letters.traverse((child) => {
      const line = child as THREE.LineSegments;
      if (line.isLineSegments) (line.material as THREE.LineBasicMaterial).color.set(INK);
      const mesh = child as THREE.Mesh;
      if (mesh.isMesh) (mesh.material as THREE.MeshBasicMaterial).opacity = 0;
    });
    return parts;
  }, [gltf.scene, crownGltf.scene]);
  // Studio reflections for the silver, as on the home page.
  React.useEffect(() => {
    const pmrem = new THREE.PMREMGenerator(gl);
    const env = pmrem.fromScene(studioScene(), 0.02).texture;
    blob.traverse((child) => {
      const mesh = child as THREE.Mesh;
      if (!mesh.isMesh) return;
      const mat = mesh.material as THREE.MeshStandardMaterial;
      mat.envMap = env;
      mat.needsUpdate = true;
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
    // Upright, floating in the sky above the house; tipped a little forward.
    <group rotation={[TOWER_GLOBE_PITCH, 0, 0]}>
      <group ref={spinRef}>
        <primitive object={blob} />
        <primitive object={letters} />
      </group>
    </group>
  );
}

export function TowerGlobe() {
  return (
    <Canvas
      dpr={[1, 1.5]}
      camera={{ position: [0, 0, 16], fov: 40 }}
      gl={{ toneMapping: THREE.NoToneMapping, alpha: true }}
      style={{ background: "transparent" }}
    >
      <ambientLight intensity={1.4} />
      <directionalLight position={[-8, 6, 6]} intensity={2.2} />
      <React.Suspense fallback={null}>
        <ModelErrorBoundary>
          <TowerGlobeModel />
        </ModelErrorBoundary>
      </React.Suspense>
    </Canvas>
  );
}
