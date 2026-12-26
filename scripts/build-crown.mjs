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

const [source, name, detail = "1000000", small = "180000"] = process.argv.slice(2);
if (!source || !name) throw new Error("Usage: npm run build:crown -- crown.glb NAME");
await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready, MeshoptSimplifier.ready]);
const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ "meshopt.decoder": MeshoptDecoder, "meshopt.encoder": MeshoptEncoder });

async function build(target, out) {
  const doc = await io.read(source);
  await doc.transform(dequantize(), weld());
  const prims = doc.getRoot().listMeshes().flatMap((m) => m.listPrimitives());
  const total = prims.reduce((n, p) => n + p.getIndices().getCount() / 3, 0);
  for (const p of prims) {
    const pos = new Float32Array(p.getAttribute("POSITION").getArray());
    const nor = new Float32Array(p.getAttribute("NORMAL").getArray());
    const idx = new Uint32Array(p.getIndices().getArray());
    const want = Math.min(idx.length, Math.max(3000, Math.floor((idx.length / 3 / total) * target)) * 3);
    const weight = 0.5; // how much the shading counts, next to the shape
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

await build(Number(detail), `public/models/crown-${name}.glb`);
await build(Number(small), `public/models/crown-small-${name}.glb`);
