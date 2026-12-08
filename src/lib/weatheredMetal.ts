import * as THREE from "three";

// A matt, weathered metal for the home crown, after Julia's welded steel plate
// reference: brushed/marbled grey metal, warm rust-brown oxidised patches, and
// darker metal in the creases around the ornaments.
//
// The creases come from ambient occlusion baked into the model's vertex
// colours (COLOR_0: 1 = open surface, 0 = deep in a crease). The marbling and
// the oxidised patches are 3D noise in the crown's own space, so they stay put
// on the crown while it spins.

const STARS = /* glsl */ `
// The four-pointed stars on the leaves, in the leaf mesh's own space:
// centre, and the plane of the leaf around each star (normal, offset).
const vec3 WM_SC[8] = vec3[8](vec3(0.668,-0.252,0.668),vec3(-0.678,-0.251,-0.65),vec3(-0.65,-0.251,0.678),vec3(0.65,-0.251,-0.678),vec3(0,-0.11,0.993),vec3(0.993,-0.11,0),vec3(0,-0.11,-0.993),vec3(-0.979,-0.108,-0.059));
const vec4 WM_SP[8] = vec4[8](vec4(0.7141,-0.0724,0.6963,0.8934),vec4(-0.7397,-0.0961,-0.666,0.9013),vec4(-0.6681,-0.0542,0.7421,0.8891),vec4(0.7109,-0.077,-0.6991,0.8948),vec4(0.086,-0.1507,0.9848,0.9309),vec4(0.9891,-0.1397,0.0457,0.9333),vec4(-0.0181,-0.15,-0.9885,0.932),vec4(-0.9846,-0.174,0.0191,0.9328));
float wmStar(vec3 p) {
  float m = 0.0;
  for (int k = 0; k < 8; k++) {
    float d = distance(p, WM_SC[k]);
    float h = dot(p, WM_SP[k].xyz) - WM_SP[k].w;
    m = max(m, (1.0 - smoothstep(STAR_R - 0.02, STAR_R, d)) * smoothstep(STAR_H, STAR_H + 0.006, h));
  }
  return m;
}
`;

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
  /** Strength of the hammered dents. */
  bump?: number;
  /** True for the leaf mesh, whose four-pointed stars turn black. */
  stars?: boolean;
  /** Size of the crown in its own units, so the noise has the same scale whatever the model units are. */
  size: number;
};

export function applyWeatheredMetal(mat: THREE.MeshStandardMaterial, { size, bump = 0.03, stars = false }: WeatheredMetalOptions) {
  mat.color = new THREE.Color("#ffffff");
  mat.vertexColors = true;
  mat.metalness = 1;
  mat.roughness = 0.4;
  const freq = (1 / size).toFixed(4);
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vWmPos;\nvarying vec3 vWmNormal;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvWmPos = position;\nvWmNormal = objectNormal;");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vWmPos;\nvarying vec3 vWmNormal;\n#define BUMP_AMP " + bump.toFixed(3) + "\n" + NOISE + (stars ? "#define WM_STARS\n#define STAR_R 0.2\n#define STAR_H 0.028\n" + STARS : ""))
      .replace(
        "#include <color_fragment>",
        /* glsl */ `
        vec3 wp = vWmPos * ${freq};
        float ao = 1.0;
        #if defined( USE_COLOR ) || defined( USE_COLOR_ALPHA )
          ao = vColor.r;
        #endif

        float crease = 1.0 - smoothstep(0.25, 0.97, ao);
        // Contemporary, inverted: the metal is a cool, slightly lilac grey
        // with soft marbling, and the details (everything sunk into the
        // surface, the small ornaments) turn pearly white instead of dark.
        vec3 q = wp * vec3(5.0, 11.0, 5.0);
        float warp = wmFbm(q * 0.7);
        float marble = wmFbm(q + 2.4 * vec3(warp, warp * 0.6, -warp));
        vec3 metalCol = mix(vec3(0.62, 0.62, 0.67), vec3(0.70, 0.70, 0.75), smoothstep(-0.4, 0.4, marble));
        float detail = smoothstep(0.12, 0.55, crease) * 0.85;
        // Scattered pearl dots, like the beads on the canvas.
        float dots = 0.0; // pearl dots off: they made the crown look spotty
        float pearl = clamp(detail + dots, 0.0, 1.0);
        // Pearl white with a faint shift between pink and green.
        float sh = wmNoise(wp * 25.0);
        vec3 pearlCol = vec3(0.90, 0.89, 0.88) + vec3(0.03, -0.01, 0.0) * sh + vec3(-0.02, 0.02, 0.01) * wmNoise(wp * 13.0 + 5.0);
        float black = 0.0;
        #ifdef WM_STARS
          black = wmStar(vWmPos);
        #endif
        // The inside of the crown (surfaces facing the crown's axis): an even,
        // smoother dark grey, without marbling, pearls or black.
        float inside = smoothstep(0.05, -0.15, dot(normalize(vWmNormal.xz + 1e-5), normalize(vWmPos.xz + 1e-5)));
        black *= 1.0 - inside;
        pearl *= (1.0 - inside) * (1.0 - black);
        vec3 base = mix(metalCol, pearlCol, pearl);
        base = mix(base, vec3(0.012), black);
        base = mix(base, vec3(0.20, 0.20, 0.21) * (0.96 + 0.04 * marble), inside);
        // A little depth in the very deepest creases only.
        base *= mix(0.7, 1.0, smoothstep(0.05, 0.5, ao));
        diffuseColor.rgb *= base;
        float wmTarnish = pearl;
        float wmBlack = black;
        float wmInside = inside;
        float wmPolish = smoothstep(-0.15, 0.25, wmFbm(wp * 6.0 + 11.0));
        `
      )
      .replace(
        "#include <roughnessmap_fragment>",
        "float roughnessFactor = mix(mix(mix(clamp(mix(0.4, 0.3, wmPolish), 0.1, 0.95), 0.3, wmTarnish), 0.2, wmBlack), 0.42, wmInside);"
      )
      .replace(
        "#include <metalnessmap_fragment>",
        "float metalnessFactor = metalness * (1.0 - 0.85 * wmTarnish);"
      )
      .replace(
        "#include <normal_fragment_maps>",
        /* glsl */ `
        #include <normal_fragment_maps>
        // Hammered surface: soft dents, like hand-worked silver.
        {
          float hh = wmFbm(wp * 18.0);
          vec3 vpos = -vViewPosition;
          vec3 sx = dFdx(vpos), sy = dFdy(vpos);
          vec3 r1 = cross(sy, normal), r2 = cross(normal, sx);
          float det = dot(sx, r1) * faceDirection;
          vec3 grad = sign(det) * (dFdx(hh) * r1 + dFdy(hh) * r2);
          normal = normalize(abs(det) * normal - grad * BUMP_AMP * (1.0 - wmInside));
        }
        `
      );
  };
  mat.customProgramCacheKey = () => "weathered-metal-8" + (stars ? "-stars" : "");
  mat.needsUpdate = true;
}
