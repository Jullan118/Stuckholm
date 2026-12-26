// Turns Julia's crown from Rhino (.glb, any amount of detail) into the two
// files the site uses:
//   npm run build:crown -- path/to/crown.glb NAME
//   -> public/models/crown-NAME.glb        the detailed crown (home page)
//   -> public/models/crown-small-NAME.glb  the light crown (header, and shown
//                                          first on the home page)
// Points are removed only where the surface is smooth; engravings keep theirs.
// Use a new NAME for every new crown, since browsers keep old files.
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { dequantize, meshopt, prune, weld } from "@gltf-transform/functions";
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from "meshoptimizer";
import { statSync } from "node:fs";

// The file's own textures (the "weathered" look) are left out: Julia chose the
// clean crown on 10 Dec, and the site gives it its pewter. Add --textures to
// keep them.
const args = process.argv.slice(2).filter((a) => !a.startsWith("--"));
const keepTextures = process.argv.includes("--textures");
const [source, name, detail = "1000000", small = "180000"] = args;
if (!source || !name) throw new Error("Usage: npm run build:crown -- crown.glb NAME");
await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready, MeshoptSimplifier.ready]);
const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ "meshopt.decoder": MeshoptDecoder, "meshopt.encoder": MeshoptEncoder });

async function build(target, out, weight) {
  const doc = await io.read(source);
  if (!keepTextures) {
    for (const mesh of doc.getRoot().listMeshes())
      for (const p of mesh.listPrimitives()) p.setAttribute("TEXCOORD_0", null);
    for (const m of doc.getRoot().listMaterials())
      m.setBaseColorTexture(null).setMetallicRoughnessTexture(null).setNormalTexture(null).setOcclusionTexture(null);
  }
  await doc.transform(dequantize(), weld());
  const prims = doc.getRoot().listMeshes().flatMap((m) => m.listPrimitives());
  const total = prims.reduce((n, p) => n + p.getIndices().getCount() / 3, 0);
  for (const p of prims) {
    const pos = new Float32Array(p.getAttribute("POSITION").getArray());
    const nor = new Float32Array(p.getAttribute("NORMAL").getArray());
    const idx = new Uint32Array(p.getIndices().getArray());
    const want = Math.min(idx.length, Math.max(3000, Math.floor((idx.length / 3 / total) * target)) * 3);
    const [kept, error] = MeshoptSimplifier.simplifyWithAttributes(
      idx, pos, 3, nor, 3, [weight, weight, weight], null, want, 0.02, []
    );
    const [remap, count] = MeshoptSimplifier.compactMesh(kept);
    for (const semantic of p.listSemantics()) {
      const attr = p.getAttribute(semantic);
      const size = attr.getElementSize();
      const from = attr.getArray();
      const to = new from.constructor(count * size);
      remap.forEach((r, i) => {
        if (r !== 0xffffffff) for (let k = 0; k < size; k++) to[r * size + k] = from[i * size + k];
      });
      p.setAttribute(semantic, attr.clone().setArray(to));
    }
    p.setIndices(p.getIndices().clone().setArray(kept));
    console.log(`  ${idx.length / 3} -> ${kept.length / 3} triangles, shape off by ${(error * 100).toFixed(3)} %`);
  }
  await doc.transform(
    prune(),
    meshopt({ encoder: MeshoptEncoder, level: "high", quantizePosition: 14, quantizeNormal: 8 })
  );
  await io.write(out, doc);
  console.log(`${out}: ${(statSync(out).size / 1e6).toFixed(1)} MB`);
}

// The last number is how much the shading counts next to the shape: high for
// the light crown, so its few triangles go to the engravings.
await build(Number(detail), `public/models/crown-${name}.glb`, 0.5);
await build(Number(small), `public/models/crown-small-${name}.glb`, 2);
