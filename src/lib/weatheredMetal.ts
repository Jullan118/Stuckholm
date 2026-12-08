import * as THREE from "three";

// A matt, weathered metal for the home crown, after Julia's welded steel plate
// reference: brushed/marbled grey metal, warm rust-brown oxidised patches, and
// darker metal in the creases around the ornaments.
//
// The creases come from ambient occlusion baked into the model's vertex
// colours (COLOR_0: 1 = open surface, 0 = deep in a crease). The marbling and
// the oxidised patches are 3D noise in the crown's own space, so they stay put
// on the crown while it spins.

const NOISE = /* glsl */ `
vec3 wmHash(vec3 p) {
  p = vec3(dot(p, vec3(127.1, 311.7, 74.7)), dot(p, vec3(269.5, 183.3, 246.1)), dot(p, vec3(113.5, 271.9, 124.6)));
  return -1.0 + 2.0 * fract(sin(p) * 43758.5453123);
}
float wmNoise(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  vec3 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(dot(wmHash(i + vec3(0,0,0)), f - vec3(0,0,0)), dot(wmHash(i + vec3(1,0,0)), f - vec3(1,0,0)), u.x),
                 mix(dot(wmHash(i + vec3(0,1,0)), f - vec3(0,1,0)), dot(wmHash(i + vec3(1,1,0)), f - vec3(1,1,0)), u.x), u.y),
             mix(mix(dot(wmHash(i + vec3(0,0,1)), f - vec3(0,0,1)), dot(wmHash(i + vec3(1,0,1)), f - vec3(1,0,1)), u.x),
                 mix(dot(wmHash(i + vec3(0,1,1)), f - vec3(0,1,1)), dot(wmHash(i + vec3(1,1,1)), f - vec3(1,1,1)), u.x), u.y), u.z);
}
float wmFbm(vec3 p) {
  float s = 0.0, a = 0.5;
  for (int k = 0; k < 5; k++) { s += a * wmNoise(p); p = p * 2.03 + 17.1; a *= 0.5; }
  return s;
}
`;

export type WeatheredMetalOptions = {
  /** Size of the crown in its own units, so the noise has the same scale whatever the model units are. */
  size: number;
};

export function applyWeatheredMetal(mat: THREE.MeshStandardMaterial, { size }: WeatheredMetalOptions) {
  mat.color = new THREE.Color("#ffffff");
  mat.vertexColors = true;
  mat.metalness = 0.55;
  mat.roughness = 0.62;
  const freq = (1 / size).toFixed(4);
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vWmPos;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvWmPos = position;");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vWmPos;\n" + NOISE)
      .replace(
        "#include <color_fragment>",
        /* glsl */ `
        vec3 wp = vWmPos * ${freq};
        float ao = 1.0;
        #if defined( USE_COLOR ) || defined( USE_COLOR_ALPHA )
          ao = vColor.r;
        #endif
        // Marbling: soft, stretched swirls of lighter and darker grey.
        vec3 q = wp * vec3(3.0, 7.0, 3.0);
        float warp = wmFbm(q * 0.7);
        float marble = wmFbm(q + 2.4 * vec3(warp, warp * 0.6, -warp));
        vec3 steel = mix(vec3(0.40, 0.38, 0.35), vec3(0.70, 0.66, 0.60), smoothstep(-0.35, 0.4, marble));
        // Fine speckle, like a sanded surface.
        steel *= 0.93 + 0.14 * wmNoise(wp * 90.0);
        // Oxidised patches: large blotches, gathering in the creases.
        float blotch = wmFbm(wp * 4.5 + 3.7) + 0.5 * wmFbm(wp * 14.0 - 1.3) * 0.5;
        float crease = 1.0 - smoothstep(0.35, 0.95, ao);
        float rust = smoothstep(0.02, 0.32, blotch + crease * 0.4);
        vec3 rustCol = mix(vec3(0.36, 0.22, 0.14), vec3(0.55, 0.37, 0.25), smoothstep(-0.3, 0.4, wmNoise(wp * 22.0)));
        vec3 base = mix(steel, rustCol, rust * 0.85);
        // Darker metal in the creases around the ornaments.
        base *= mix(0.28, 1.0, smoothstep(0.15, 0.95, ao));
        diffuseColor.rgb *= base;
        float wmRust = rust;
        float wmMarble = marble;
        `
      )
      .replace(
        "#include <roughnessmap_fragment>",
        "float roughnessFactor = clamp(roughness + 0.25 * wmRust - 0.12 * wmMarble, 0.3, 0.95);"
      )
      .replace(
        "#include <metalnessmap_fragment>",
        "float metalnessFactor = metalness * (1.0 - 0.75 * wmRust);"
      );
  };
  mat.customProgramCacheKey = () => "weathered-metal";
  mat.needsUpdate = true;
}
