import * as THREE from "three";

// "Ink" look for S:t Erik: flat light grey like the coat of arms, with black
// lines and shadows where the surface turns away (eyebrows, eyes, nose,
// lips, jaw), so the 3D model reads like the 2D drawing.
export const INK = {
  fill: "#c3c6c9", // the grey of the face and hair (close to the lit crown)
  ink: "#000000", // the line colour
  // Surface turning away from the viewer more than this becomes a line
  // (0 = only the outline, higher = thicker lines in the folds).
  edge: 0.52,
  // Light from the upper left front; areas facing away from it more than
  // this go black, like the shadow under the jaw in the coat of arms.
  shadow: -0.25,
  lightDir: new THREE.Vector3(-0.5, 0.6, 0.65).normalize(),
  // Black pupils, like the coat of arms: centre of each eye in the model's
  // own coordinates (metres in st-erik.glb), and the half width/height.
  eyeL: new THREE.Vector2(-0.024, 0.134),
  eyeR: new THREE.Vector2(0.024, 0.134),
  eyeSize: new THREE.Vector2(0.008, 0.0045),
};

export function makeInkMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: {
      uFill: { value: new THREE.Color(INK.fill) },
      uInk: { value: new THREE.Color(INK.ink) },
      uEdge: { value: INK.edge },
      uShadow: { value: INK.shadow },
      uLight: { value: INK.lightDir },
      uEyeL: { value: INK.eyeL },
      uEyeR: { value: INK.eyeR },
      uEyeSize: { value: INK.eyeSize },
      // Inverse of the model root's world matrix, so the eyes are placed in
      // the model's own coordinates however it is moved or scaled.
      uRootInv: { value: new THREE.Matrix4() },
    },
    vertexShader: `
      varying vec3 vN;
      varying vec3 vV;
      varying vec3 vWN;
      uniform mat4 uRootInv;
      varying vec3 vP;
      varying vec3 vON;
      void main() {
        vec4 rootP = uRootInv * modelMatrix * vec4(position, 1.0);
        vP = rootP.xyz;
        vON = normalize(mat3(uRootInv) * mat3(modelMatrix) * normal);
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vN = normalize(normalMatrix * normal);
        vV = normalize(-mv.xyz);
        vWN = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      uniform vec3 uFill;
      uniform vec3 uInk;
      uniform float uEdge;
      uniform float uShadow;
      uniform vec3 uLight;
      uniform vec2 uEyeL;
      uniform vec2 uEyeR;
      uniform vec2 uEyeSize;
      varying vec3 vN;
      varying vec3 vV;
      varying vec3 vWN;
      varying vec3 vP;
      varying vec3 vON;
      float eye(vec2 c) {
        vec2 d = (vP.xy - c) / uEyeSize;
        return (dot(d, d) < 1.0 && vON.z > 0.2 && vP.z > 0.0) ? 1.0 : 0.0;
      }
      void main() {
        vec3 n = normalize(vN);
        float facing = dot(n, normalize(vV));
        float lit = dot(normalize(vWN), uLight);
        float ink = (facing < uEdge || lit < uShadow) ? 1.0 : 0.0;
        ink = max(ink, max(eye(uEyeL), eye(uEyeR)));
        gl_FragColor = vec4(mix(uFill, uInk, ink), 1.0);
        #include <colorspace_fragment>
      }`,
  });
}

// Black outline around the whole figure: the same shape, pushed out a little
// along its normals and drawn from the inside (back faces only).
export function makeOutlineMaterial(thickness: number) {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide,
    uniforms: { uThick: { value: thickness } },
    vertexShader: `
      uniform float uThick;
      void main() {
        vec3 p = position + normal * uThick;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: `void main() { gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0); }`,
  });
}
