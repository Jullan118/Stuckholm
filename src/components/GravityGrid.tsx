import { useEffect, useMemo, useRef } from 'react';
import { Line } from '@react-three/drei';

/** One dip in the grid. Several can sit side by side, each pulling the net down. */
export type Well = {
  /** Centre of the dip, in the grid's own x/z */
  center: [number, number];
  /** How far the centre sinks below the plane */
  depth: number;
  /** Width of the dip. Smaller = steeper */
  falloff: number;
  /** Ring-shaped mass (like a crown): the dip is deepest along a circle of
   *  this radius around the centre, and the net rises again inside it.
   *  Leave out for a round mass (deepest in the middle). */
  ringRadius?: number;
  /** Bowl / shallow crater: flat floor out to `flat`, then a smooth curve
   *  up to the plane at `outer` (falloff is not used). */
  bowl?: { flat: number; outer: number };
};

/** Total height of the grid at (x, z) for a list of wells (0 = flat). */
export function dipAt(x: number, z: number, wells: Well[]): number {
  let h = 0;
  for (const w of wells) {
    const dx = x - w.center[0];
    const dz = z - w.center[1];
    let r2 = dx * dx + dz * dz;
    if (w.bowl) {
      const r = Math.sqrt(r2);
      const t = Math.min(1, Math.max(0, (r - w.bowl.flat) / (w.bowl.outer - w.bowl.flat)));
      // Soft curve: flat at the floor, steepest halfway, flat again at the rim.
      h -= w.depth * 0.5 * (1 + Math.cos(Math.PI * t));
      continue;
    }
    if (w.ringRadius) {
      // Distance to the ring instead of to the centre.
      const d = Math.sqrt(r2) - w.ringRadius;
      r2 = d * d;
    }
    h -= w.depth / Math.pow(1 + r2 / (w.falloff * w.falloff), 1.5);
  }
  return h;
}

type GravityGridProps = {
  /** Width and depth of the grid plane (world units) */
  size?: number;
  /** Number of cells per side. Higher = finer grid */
  divisions?: number;
  /** How far the centre of the grid dips below the plane */
  depth?: number;
  /** Width of the well. Smaller = steeper, narrower funnel */
  falloff?: number;
  color?: string;
  /** Overall opacity (used for the scroll fade) */
  opacity?: number;
  /** Line thickness in pixels */
  lineWidth?: number;
  /** How dim the far side of the grid is (0 = invisible, 1 = as bright as near) */
  farBrightness?: number;
  /** Leaves an open ring around the centre (world units). Gives a gap between grid and globe */
  clearRadius?: number;
  /** Centre of the open ring, in the grid's own x/z (default: the grid centre) */
  clearCenter?: [number, number];
  /** Centre of the well (the dip), in the grid's own x/z. Default: the grid centre */
  wellCenter?: [number, number];
  /** Several dips at once. When given, these replace the single well above */
  wells?: Well[];
  /** Width (world units) of a soft fade just outside the open ring. 0 = hard edge */
  clearFade?: number;
  /** Leaves out lines that lie fully inside a square of this half-width (for a coarse outer grid) */
  clearHalf?: number;
  position?: [number, number, number];
  rotation?: [number, number, number];
  /** Soft waves over the whole net, like gentle hills or a swell at sea.
   *  amplitude: height of the waves (world units); wavelength: distance from
   *  one crest to the next. */
  /** Local crater around a crown-like object: the net dips into a soft bowl
   *  and then curves up to meet the object's foot. Close to the object the
   *  lines turn into circles and spokes that follow the bowl; further out
   *  they blend back into the square grid. All in the grid's own units. */
  crater?: Crater;
  funnel?: Funnel;
  /** Let the scene's fog (mist) fade the lines with distance. */
  fog?: boolean;
  waves?: {
    amplitude: number;
    wavelength: number;
    /** Calm area: no waves inside `inner`, full waves from `outer` outwards
     *  (distances from `center`, in the grid's own x/z). */
    calm?: { center: [number, number]; inner: number; outer: number };
  };
};

/** Crown-style funnel (after Julia's reference): every grid line near the
 *  object is pulled in towards its foot, so the lines gather tightly round
 *  the base, and the ground rises in a soft concave curve up to the foot.
 *  The grid's points are moved, so it stays one square grid. */
export type Funnel = {
  center: [number, number];
  footRadius: number;
  /** Height of the ground at the foot, and far away (grid units). */
  footHeight: number;
  landHeight: number;
  /** How far out the rise reaches (larger = wider, softer slope). */
  width: number;
  /** A soft dip (sänka) round the crown, just outside its foot: centre
   *  radius, width and depth. The crown then stands raised in a hollow. */
  dip?: { radius: number; width: number; depth: number };
  /** The ground nearest the viewer rises: from grid z `from` to `to` it
   *  climbs by `height` (positive z = towards the camera). */
  front?: { from: number; to: number; height: number };
  /** Plateau (after Julia's vector drawing): the ground stays at the foot's
   *  height out to `radius`, then rounds off downwards (a convex shoulder)
   *  to the landscape over `fall`. The plateau's edge gets a light rim.
   *  Replaces the concave rise when given. */
  plateau?: { radius: number; fall: number; rimGlow: number; rimWidth: number };
  /** Hollow (after Julia's drawing): the crown stands at the bottom; the
   *  ground curves up from its foot to a rim `height` above the foot at
   *  `radius`, then eases over `fall` to the landscape. The rim gets a light
   *  line (rimGlow, rimWidth). */
  hollow?: { radius: number; height: number; fall: number; rimGlow: number; rimWidth: number };
  /** Lines fade out towards the foot over this distance (so the lines that
   *  crowd together right at the foot don't show as straight strokes). */
  footFade?: number;
};

/** Moves a grid point (x, z) for a funnel: pulled in towards the foot, and
 *  lifted onto the slope. Returns [x, height, z]. */
export function funnelPoint(x: number, z: number, f: Funnel): [number, number, number] {
  const dx = x - f.center[0];
  const dz = z - f.center[1];
  const r = Math.hypot(dx, dz);
  // Every distance r becomes sqrt(r^2 + R^2): nothing is left inside the
  // foot, and lines close to the crown crowd round its base.
  const r2 = Math.sqrt(r * r + f.footRadius * f.footRadius);
  const k = r > 1e-6 ? r2 / r : 0;
  const nx = f.center[0] + dx * k;
  const nz = f.center[1] + dz * k;
  if (f.hollow) {
    const o = f.hollow;
    const rimH = f.footHeight + o.height;
    let h: number;
    if (r2 <= o.radius) {
      // Up the inside of the hollow: flat at the bottom, steepening to the rim.
      const t = (r2 - f.footRadius) / (o.radius - f.footRadius);
      h = f.footHeight + o.height * (0.5 - 0.5 * Math.cos(Math.PI * Math.min(1, Math.max(0, t))));
    } else {
      // Over the rim and gently out to the landscape.
      const t = Math.min(1, (r2 - o.radius) / o.fall);
      h = f.landHeight + (rimH - f.landHeight) * (0.5 + 0.5 * Math.cos(Math.PI * t));
    }
    return [nx, h, nz];
  }
  let rise: number;
  if (f.plateau) {
    const t = Math.min(1, Math.max(0, (r2 - f.plateau.radius) / f.plateau.fall));
    // Rounded shoulder: flat on top, falls off, eases into the landscape.
    rise = 0.5 * (1 + Math.cos(Math.PI * t));
  } else {
    rise = Math.exp(-(r2 - f.footRadius) / f.width);
  }
  let h = f.landHeight + (f.footHeight - f.landHeight) * rise;
  if (f.dip) {
    const d = (r2 - f.dip.radius) / f.dip.width;
    h -= f.dip.depth * Math.exp(-d * d);
  }
  if (f.front) {
    const t = Math.min(1, Math.max(0, (nz - f.front.from) / (f.front.to - f.front.from)));
    h += f.front.height * t * t * (3 - 2 * t);
  }
  return [nx, h, nz];
}

export type Crater = {
  center: [number, number];
  /** Radius of the object's foot, and the net's height there (meets the foot). */
  footRadius: number;
  footHeight: number;
  /** Lowest point of the bowl: its radius and height. */
  troughRadius: number;
  troughHeight: number;
  /** Where the bowl has risen back to the landscape (height 0). */
  outerRadius: number;
  /** Circle lines and spokes in the crater. */
  rings: number;
  spokes: number;
  /** The square grid fades out between these radii (fully gone inside
   *  `blendIn`), while the circles fade out between the same radii outwards. */
  blendIn: number;
  blendOut: number;
};

const smooth = (t: number) => {
  const c = Math.min(1, Math.max(0, t));
  return c * c * (3 - 2 * c);
};

/** Height of a crater at distance r from its centre (0 outside it). */
export function craterHeight(r: number, c: Crater): number {
  if (r <= c.footRadius) return c.footHeight;
  if (r <= c.troughRadius) {
    // Up from the trough to the foot: concave, curving up towards the object.
    const t = (r - c.footRadius) / (c.troughRadius - c.footRadius);
    return c.troughHeight + (c.footHeight - c.troughHeight) * (1 - t) * (1 - t);
  }
  if (r <= c.outerRadius) {
    // Back out of the bowl to the landscape, in one soft curve.
    const t = (r - c.troughRadius) / (c.outerRadius - c.troughRadius);
    return c.troughHeight * 0.5 * (1 + Math.cos(Math.PI * t));
  }
  return 0;
}

/** Height of the soft waves at (x, z): a few overlapping swells. */
export function waveAt(x: number, z: number, amplitude: number, wavelength: number): number {
  const k = (Math.PI * 2) / wavelength;
  return (
    amplitude *
    (0.55 * Math.sin(x * k * 0.8 + 1.3) * Math.cos(z * k * 0.6 + 0.4) +
      0.35 * Math.sin((x * 0.7 - z * 0.5) * k + 0.7) +
      0.2 * Math.sin((x * 0.3 + z * 0.9) * k * 1.7 + 2.1))
  );
}

/**
 * A wireframe grid that dips in the middle, like the spacetime images.
 * Lines near the camera (+z) are bright, lines far away fade out.
 */
export default function GravityGrid({
  size = 36,
  divisions = 60,
  depth = 3.5,
  falloff = 3,
  color = '#ffffff',
  opacity = 1,
  lineWidth = 1.5,
  farBrightness = 0.15,
  clearRadius = 0,
  clearCenter = [0, 0],
  wellCenter = [0, 0],
  wells,
  clearFade = 0,
  clearHalf = 0,
  position = [0, 0.4, 0],
  rotation = [0, 0, 0],
  waves,
  crater,
  funnel,
  fog = false,
}: GravityGridProps) {
  const { points, colors } = useMemo(() => {
    const step = size / divisions;
    const half = size / 2;
    const n = divisions + 1;

    const craterR = (x: number, z: number) =>
      crater ? Math.hypot(x - crater.center[0], z - crater.center[1]) : Infinity;
    const heightAt = (x: number, z: number) => {
      if (crater) return craterHeight(craterR(x, z), crater);
      if (wells) return dipAt(x, z, wells);
      const dx = x - wellCenter[0];
      const dz = z - wellCenter[1];
      const r2 = dx * dx + dz * dz;
      return -depth / Math.pow(1 + r2 / (falloff * falloff), 1.5);
    };
    const vertex = (i: number, j: number) => {
      const x = -half + i * step;
      const z = -half + j * step;
      let wave = waves ? waveAt(x, z, waves.amplitude, waves.wavelength) : 0;
      if (waves?.calm) {
        const c = waves.calm;
        const d = Math.hypot(x - c.center[0], z - c.center[1]);
        const t = Math.min(1, Math.max(0, (d - c.inner) / (c.outer - c.inner)));
        wave *= t * t * (3 - 2 * t);
      }
      if (funnel) {
        const p = funnelPoint(x, z, funnel);
        // Waves calm down near the crown (calm zone measured on the moved point).
        let w2 = waves ? waveAt(p[0], p[2], waves.amplitude, waves.wavelength) : 0;
        if (waves?.calm) {
          const c = waves.calm;
          const d = Math.hypot(p[0] - c.center[0], p[2] - c.center[1]);
          const t = Math.min(1, Math.max(0, (d - c.inner) / (c.outer - c.inner)));
          w2 *= t * t * (3 - 2 * t);
        }
        return [p[0], p[1] + w2, p[2]] as [number, number, number];
      }
      return [x, heightAt(x, z) + wave, z] as [number, number, number];
    };
    // Brightness 0..1. Lines are lit near the globe (the mass) and near the
    // camera, and fade into the dark further away, like the reference image.
    const shade = (x: number, z: number) => {
      const t = (z + half) / size;
      const depthT = Math.pow(t, 1.4);
      // How far the grid has sunk here: 0 at the rim, 1 at the bottom of the well.
      const sink = funnel
        ? (() => {
            const r = Math.hypot(x - funnel.center[0], z - funnel.center[1]);
            let v = Math.exp(-(r - funnel.footRadius) / (funnel.width * 0.8));
            if (funnel.hollow) {
              const d = (r - funnel.hollow.radius) / funnel.hollow.rimWidth;
              v = 0.55 * v + funnel.hollow.rimGlow * Math.exp(-d * d);
            }
            if (funnel.plateau) {
              const d = (r - funnel.plateau.radius) / funnel.plateau.rimWidth;
              v += funnel.plateau.rimGlow * Math.exp(-d * d);
            }
            return v;
          })()
        : crater
        ? 1 - smooth((craterR(x, z) - crater.footRadius) / (crater.outerRadius - crater.footRadius))
        : Math.min(1, Math.max(0, -heightAt(x, z) / depth));
      const v = 0.85 * sink + 0.25 * depthT;
      return farBrightness + (1 - farBrightness) * Math.min(1, v);
    };

    const pts: [number, number, number][] = [];
    const cols: [number, number, number][] = [];
    const inside = (p: [number, number, number]) =>
      (p[0] - clearCenter[0]) ** 2 + (p[2] - clearCenter[1]) ** 2 < clearRadius * clearRadius;
    const inBox = (p: [number, number, number]) =>
      Math.abs(p[0]) < clearHalf && Math.abs(p[2]) < clearHalf;
    // 0 right at the open ring, rising smoothly to 1 at clearFade beyond it.
    const fadeAt = (p: [number, number, number]) => {
      if (clearRadius <= 0 || clearFade <= 0) return 1;
      const d = Math.hypot(p[0] - clearCenter[0], p[2] - clearCenter[1]);
      const t = Math.min(1, Math.max(0, (d - clearRadius) / clearFade));
      return t * t * (3 - 2 * t);
    };
    const pushSeg = (a: [number, number, number], b: [number, number, number]) => {
      if (clearRadius > 0 && inside(a) && inside(b)) return;
      if (clearHalf > 0 && inBox(a) && inBox(b)) return;
      pts.push(a, b);
      const squareFade = (p: [number, number, number]) =>
        crater ? smooth((craterR(p[0], p[2]) - crater.blendIn) / (crater.blendOut - crater.blendIn)) : 1;
      if (crater && squareFade(a) === 0 && squareFade(b) === 0) return;
      // Funnel: fade lines out close to the foot.
      const footFadeAt = (p: [number, number, number]) => {
        if (!funnel?.footFade) return 1;
        const r = Math.hypot(p[0] - funnel.center[0], p[2] - funnel.center[1]);
        const t = smooth((r - funnel.footRadius) / funnel.footFade);
        return t * t;
      };
      const fa = footFadeAt(a);
      const fb = footFadeAt(b);
      if (fa <= 0.001 && fb <= 0.001) return;
      const sa = shade(a[0], a[2]) * fadeAt(a) * squareFade(a) * fa;
      const sb = shade(b[0], b[2]) * fadeAt(b) * squareFade(b) * fb;
      cols.push([sa, sa, sa], [sb, sb, sb]);
    };

    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n; j++) {
        const v = vertex(i, j);
        if (i < n - 1) pushSeg(v, vertex(i + 1, j));
        if (j < n - 1) pushSeg(v, vertex(i, j + 1));
      }
    }
    // Crater: circles and spokes that follow the bowl, bright near the
    // object, fading out where the square grid takes over.
    if (crater) {
      const c = crater;
      const polarPoint = (r: number, a: number): [number, number, number] => {
        const x = c.center[0] + Math.cos(a) * r;
        const z = c.center[1] + Math.sin(a) * r;
        return [x, craterHeight(r, c), z];
      };
      const polarShade = (r: number, p: [number, number, number]) =>
        shade(p[0], p[2]) * (1 - smooth((r - c.blendIn) / (c.blendOut - c.blendIn)));
      const pushPolar = (ra: number, aa: number, rb: number, ab: number) => {
        const pa = polarPoint(ra, aa);
        const pb = polarPoint(rb, ab);
        const sa = polarShade(ra, pa);
        const sb = polarShade(rb, pb);
        if (sa <= 0.001 && sb <= 0.001) return;
        pts.push(pa, pb);
        cols.push([sa, sa, sa], [sb, sb, sb]);
      };
      const segs = 160;
      // Circles: closer together near the foot, where the bowl curves most.
      for (let k = 0; k < c.rings; k++) {
        const f = (k + 0.5) / c.rings;
        const r = c.footRadius + (c.blendOut - c.footRadius) * Math.pow(f, 1.35);
        for (let i = 0; i < segs; i++) {
          const a0 = (i / segs) * Math.PI * 2;
          const a1 = ((i + 1) / segs) * Math.PI * 2;
          pushPolar(r, a0, r, a1);
        }
      }
      // Spokes, from the foot outwards.
      const steps = 40;
      for (let k = 0; k < c.spokes; k++) {
        const a = (k / c.spokes) * Math.PI * 2;
        for (let i = 0; i < steps; i++) {
          const r0 = c.footRadius + ((c.blendOut - c.footRadius) * i) / steps;
          const r1 = c.footRadius + ((c.blendOut - c.footRadius) * (i + 1)) / steps;
          pushPolar(r0, a, r1, a);
        }
      }
    }
    return { points: pts, colors: cols };
  }, [crater, funnel, size, divisions, depth, falloff, farBrightness, clearRadius, clearCenter, clearFade, clearHalf, wellCenter, wells, waves]);

  // The grid is drawn in several smaller pieces: one huge instanced line
  // object (58,000 pieces) failed on Apple's Metal graphics.
  const CHUNK = 12000;
  const chunks = useMemo(() => {
    const list: { pts: [number, number, number][]; cols: [number, number, number][] }[] = [];
    for (let i = 0; i < points.length; i += CHUNK * 2) {
      list.push({ pts: points.slice(i, i + CHUNK * 2), cols: colors.slice(i, i + CHUNK * 2) });
    }
    return list;
  }, [points, colors]);

  // drei's Line material ignores the scene's fog unless told to use it.
  const groupRef = useRef<any>(null);
  useEffect(() => {
    groupRef.current?.traverse((child: any) => {
      if (child.material) {
        child.material.fog = fog;
        child.material.needsUpdate = true;
      }
    });
  }, [fog, chunks]);

  return (
    <group ref={groupRef} position={position} rotation={rotation}>
      {chunks.map((c, i) => (
        <Line
          key={i}
          points={c.pts}
          segments
          color={color}
          vertexColors={c.cols}
          lineWidth={lineWidth}
          transparent
          opacity={opacity}
        />
      ))}
    </group>
  );
}
