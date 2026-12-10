import * as React from "react";
import * as THREE from "three";
import { type Exhibition, type Wall, exhibitionImage } from "@/lib/exhibitions";

// The virtual exhibition room (moved from aquam3ss.com/theredforest): a
// 10 × 10 m room, one work per wall (left, back, right), each with its own
// ceiling spotlight and a small white wall label beside it. Drag to look
// around; arrow keys or WASD walk. All the show's own settings come from
// the Exhibition passed in (src/lib/exhibitions.ts).

const ROOM_W = 10;
const ROOM_D = 10;
const ROOM_H = 4;
// Stuckholm's fonts (10 Dec): the show's title in CL Antique No 55, all
// other text (labels on the wall, hint, captions, the show's text) in
// Cormorant Garamond. Both are loaded by the site itself.
const LABEL_FONT = '"Cormorant Garamond", Georgia, serif';
const TITLE_FONT = '"CL Antique No 55", "UnifrakturMaguntia", serif';

function wallPlacement(wall: Wall, y: number) {
  if (wall === "back") {
    return {
      workPos: new THREE.Vector3(0, y, -ROOM_D / 2 + 0.03),
      framePos: new THREE.Vector3(0, y, -ROOM_D / 2 + 0.02),
      rotationY: 0,
      lightPos: new THREE.Vector3(0, ROOM_H - 0.3, -ROOM_D / 2 + 2.4),
      sideVec: new THREE.Vector3(1, 0, 0),
    };
  }
  if (wall === "left") {
    return {
      workPos: new THREE.Vector3(-ROOM_W / 2 + 0.03, y, 0),
      framePos: new THREE.Vector3(-ROOM_W / 2 + 0.02, y, 0),
      rotationY: Math.PI / 2,
      lightPos: new THREE.Vector3(-ROOM_W / 2 + 2.4, ROOM_H - 0.3, 0),
      sideVec: new THREE.Vector3(0, 0, 1),
    };
  }
  return {
    workPos: new THREE.Vector3(ROOM_W / 2 - 0.03, y, 0),
    framePos: new THREE.Vector3(ROOM_W / 2 - 0.02, y, 0),
    rotationY: -Math.PI / 2,
    lightPos: new THREE.Vector3(ROOM_W / 2 - 2.4, ROOM_H - 0.3, 0),
    sideVec: new THREE.Vector3(0, 0, -1),
  };
}

// The white wall label: title / artist / technique, year / size.
function labelTexture(title: string, artist: string, size: string, technique: string, year: string) {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 340;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.fillStyle = "#111111";
  ctx.textBaseline = "top";
  let titleSize = 38;
  ctx.font = `600 ${titleSize}px ${LABEL_FONT}`;
  while (ctx.measureText(title).width > c.width - 60 && titleSize > 16) {
    titleSize -= 2;
    ctx.font = `600 ${titleSize}px ${LABEL_FONT}`;
  }
  ctx.fillText(title, 30, 30);
  ctx.fillStyle = "#555555";
  ctx.font = `30px ${LABEL_FONT}`;
  ctx.fillText(artist, 30, 96);
  ctx.fillText(`${technique}, ${year}`, 30, 138);
  ctx.fillText(size, 30, 180);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function ExhibitionRoom({ show }: { show: Exhibition }) {
  const wrapRef = React.useRef<HTMLDivElement>(null);
  const canvasRef = React.useRef<HTMLCanvasElement>(null);
  const [moved, setMoved] = React.useState(false); // title steps aside once you look or walk
  const [hintGone, setHintGone] = React.useState(false);

  React.useEffect(() => {
    const canvas = canvasRef.current;
    const wrap = wrapRef.current;
    if (!canvas || !wrap) return;
    const look = show.room;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(look.background);
    const camera = new THREE.PerspectiveCamera(65, 1, 0.1, 100);
    camera.rotation.order = "YXZ"; // yaw then pitch
    camera.position.set(0, 1.6, 2.0);

    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;

    const disposables: { dispose: () => void }[] = [];
    const mat = (color: string, roughness: number) => {
      const m = new THREE.MeshStandardMaterial({ color, roughness, metalness: 0 });
      disposables.push(m);
      return m;
    };
    const plane = (w: number, h: number) => {
      const g = new THREE.PlaneGeometry(w, h);
      disposables.push(g);
      return g;
    };
    const wallMat = mat(look.wall, 0.95);
    const floor = new THREE.Mesh(plane(ROOM_W, ROOM_D), mat(look.floor, 0.85));
    floor.rotation.x = -Math.PI / 2;
    scene.add(floor);
    const ceiling = new THREE.Mesh(plane(ROOM_W, ROOM_D), mat(look.ceiling, 1));
    ceiling.rotation.x = Math.PI / 2;
    ceiling.position.y = ROOM_H;
    scene.add(ceiling);
    const back = new THREE.Mesh(plane(ROOM_W, ROOM_H), wallMat);
    back.position.set(0, ROOM_H / 2, -ROOM_D / 2);
    scene.add(back);
    const front = new THREE.Mesh(plane(ROOM_W, ROOM_H), wallMat);
    front.position.set(0, ROOM_H / 2, ROOM_D / 2);
    front.rotation.y = Math.PI;
    scene.add(front);
    const left = new THREE.Mesh(plane(ROOM_D, ROOM_H), wallMat);
    left.position.set(-ROOM_W / 2, ROOM_H / 2, 0);
    left.rotation.y = Math.PI / 2;
    scene.add(left);
    const right = new THREE.Mesh(plane(ROOM_D, ROOM_H), wallMat);
    right.position.set(ROOM_W / 2, ROOM_H / 2, 0);
    right.rotation.y = -Math.PI / 2;
    scene.add(right);

    scene.add(new THREE.AmbientLight(0xffffff, look.ambient));
    const fill = new THREE.DirectionalLight(look.fill.color, look.fill.intensity);
    fill.position.set(-2, ROOM_H - 0.5, 2);
    scene.add(fill);

    const frameMat = mat(look.frame, 0.6);
    const loader = new THREE.TextureLoader();
    loader.setCrossOrigin("anonymous");
    let cancelled = false;

    // The labels wait for the font, so they never show in a fallback font.
    (async () => {
      try {
        await Promise.all([
          document.fonts.load(`600 38px "Cormorant Garamond"`),
          document.fonts.load(`30px "Cormorant Garamond"`),
        ]);
      } catch {
        /* fall back to the system font */
      }
      if (cancelled) return;
      show.works.forEach((work) => {
        const place = wallPlacement(work.wall, look.workCentre);
        const h = look.workHeight;
        const w = h * work.aspect;

        const frame = new THREE.Mesh(plane(w + 0.14, h + 0.14), frameMat);
        frame.position.copy(place.framePos);
        frame.rotation.y = place.rotationY;
        scene.add(frame);

        const tex = loader.load(exhibitionImage(show, work.src));
        tex.colorSpace = THREE.SRGBColorSpace;
        disposables.push(tex);
        const workMat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.85 });
        disposables.push(workMat);
        const piece = new THREE.Mesh(plane(w, h), workMat);
        piece.position.copy(place.workPos);
        piece.rotation.y = place.rotationY;
        scene.add(piece);

        const s = look.spot;
        const spot = new THREE.SpotLight(s.color, s.intensity, s.distance, s.angle, s.penumbra, s.decay);
        spot.position.copy(place.lightPos);
        spot.target.position.copy(place.workPos);
        scene.add(spot);
        scene.add(spot.target);

        const LABEL_W = 0.22;
        const LABEL_H = 0.22 * (340 / 512);
        const labelTex = labelTexture(work.title, work.artist, work.size, work.technique, work.year);
        disposables.push(labelTex);
        // Lit, so it dims with the room instead of glowing white.
        const labelMat = new THREE.MeshStandardMaterial({ map: labelTex, roughness: 0.9 });
        disposables.push(labelMat);
        const label = new THREE.Mesh(plane(LABEL_W, LABEL_H), labelMat);
        const labelPos = place.workPos.clone().addScaledVector(place.sideVec, w / 2 + 0.18 + LABEL_W / 2);
        labelPos.y = look.workCentre - h / 2 + 0.18;
        label.position.copy(labelPos);
        label.rotation.y = place.rotationY;
        scene.add(label);
      });
    })();

    // Drag looks around (no movement).
    let dragging = false;
    let lastX = 0;
    let lastY = 0;
    let yaw = 0;
    let pitch = 0;
    let dragDistance = 0;
    const ROTATE_SPEED = 0.0035;
    const PITCH_LIMIT = Math.PI / 2 - 0.15;
    // Intro sway (10 Dec): the camera turns slowly left and right for a few
    // seconds when the page opens, so it is clear the room is 3D. Any drag or
    // key stops it, keeping wherever it had turned to.
    const INTRO = { delay: 0.8, length: 4.5, amount: 0.32 };
    let introOn = true;
    let introStart = -1;
    let introOffset = 0;
    const stopIntro = () => {
      if (!introOn) return;
      introOn = false;
      yaw += introOffset;
      introOffset = 0;
    };
    const down = (e: PointerEvent) => {
      stopIntro();
      canvas.setPointerCapture(e.pointerId);
      dragging = true;
      lastX = e.clientX;
      lastY = e.clientY;
      canvas.style.cursor = "grabbing";
    };
    const move = (e: PointerEvent) => {
      if (!dragging) return;
      yaw -= (e.clientX - lastX) * ROTATE_SPEED;
      pitch = Math.max(-PITCH_LIMIT, Math.min(PITCH_LIMIT, pitch - (e.clientY - lastY) * ROTATE_SPEED));
      lastX = e.clientX;
      lastY = e.clientY;
      camera.rotation.y = yaw;
      camera.rotation.x = pitch;
      setMoved(true);
      dragDistance += Math.abs(e.movementX) + Math.abs(e.movementY);
      if (dragDistance > 40) setHintGone(true);
    };
    const up = () => {
      dragging = false;
      canvas.style.cursor = "grab";
    };
    canvas.addEventListener("pointerdown", down);
    canvas.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);

    // Arrow keys / WASD walk, but only while the room is on screen, so the
    // arrow keys still scroll the page further down.
    let onScreen = true;
    const io = new IntersectionObserver(([entry]) => (onScreen = entry.intersectionRatio > 0.5), {
      threshold: [0, 0.5, 1],
    });
    io.observe(wrap);
    const keys = new Set<string>();
    const KEY_MAP: Record<string, string> = {
      KeyW: "forward", ArrowUp: "forward",
      KeyS: "backward", ArrowDown: "backward",
      KeyA: "left", ArrowLeft: "left",
      KeyD: "right", ArrowRight: "right",
    };
    const keyDown = (e: KeyboardEvent) => {
      const action = KEY_MAP[e.code];
      const typing = (e.target as HTMLElement | null)?.closest?.("input, textarea, select");
      if (!action || !onScreen || typing) return;
      stopIntro();
      keys.add(action);
      setMoved(true);
      setHintGone(true);
      e.preventDefault();
    };
    const keyUp = (e: KeyboardEvent) => {
      const action = KEY_MAP[e.code];
      if (action) keys.delete(action);
    };
    window.addEventListener("keydown", keyDown);
    window.addEventListener("keyup", keyUp);
    const hintTimer = window.setTimeout(() => setHintGone(true), 20000);

    const MOVE_SPEED = 2.4;
    const WALL_MARGIN = 0.3;
    const fwd = new THREE.Vector3();
    const side = new THREE.Vector3();
    const step = new THREE.Vector3();
    const walk = (dt: number) => {
      if (keys.size === 0) return;
      fwd.set(-Math.sin(yaw), 0, -Math.cos(yaw));
      side.set(Math.cos(yaw), 0, -Math.sin(yaw));
      step.set(0, 0, 0);
      if (keys.has("forward")) step.add(fwd);
      if (keys.has("backward")) step.sub(fwd);
      if (keys.has("right")) step.add(side);
      if (keys.has("left")) step.sub(side);
      if (step.lengthSq() === 0) return;
      step.normalize().multiplyScalar(MOVE_SPEED * dt);
      camera.position.add(step);
      const hx = ROOM_W / 2 - WALL_MARGIN;
      const hz = ROOM_D / 2 - WALL_MARGIN;
      camera.position.x = Math.max(-hx, Math.min(hx, camera.position.x));
      camera.position.z = Math.max(-hz, Math.min(hz, camera.position.z));
    };

    const resize = () => {
      const w = wrap.clientWidth;
      const h = wrap.clientHeight;
      camera.aspect = w / Math.max(h, 1);
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(wrap);

    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      const dt = Math.min((now - last) / 1000, 0.1);
      last = now;
      if (introOn) {
        if (introStart < 0) introStart = now / 1000;
        const t = now / 1000 - introStart - INTRO.delay;
        if (t > 0) {
          const k = Math.min(t / INTRO.length, 1);
          // left, right, back to the middle, eased in and out
          introOffset = INTRO.amount * Math.sin(k * Math.PI * 2) * Math.sin(k * Math.PI);
          camera.rotation.y = yaw + introOffset;
          if (k >= 1) stopIntro();
        }
      }
      walk(dt);
      renderer.render(scene, camera);
    };
    raf = requestAnimationFrame(tick);

    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
      window.clearTimeout(hintTimer);
      ro.disconnect();
      io.disconnect();
      canvas.removeEventListener("pointerdown", down);
      canvas.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("keydown", keyDown);
      window.removeEventListener("keyup", keyUp);
      disposables.forEach((d) => d.dispose());
      renderer.dispose();
    };
  }, [show]);

  return (
    <div ref={wrapRef} className="relative w-full h-[100vh]" style={{ background: show.room.background }}>
      <canvas ref={canvasRef} className="block w-full h-full outline-none" style={{ cursor: "grab", touchAction: "none" }} />
      <h1
        className="absolute left-8 bottom-10 m-0 pointer-events-none transition-opacity duration-500"
        style={{
          fontFamily: TITLE_FONT,
          fontWeight: 400,
          fontSize: "clamp(22px, 3.5vw, 40px)",
          letterSpacing: 0,
          color: show.titleColor,
          opacity: moved ? 0 : 1,
        }}
      >
        {show.title}
      </h1>
      <div
        className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none transition-opacity duration-700"
        style={{
          fontFamily: LABEL_FONT,
          color: "rgba(255,255,255,0.9)",
          opacity: hintGone ? 0 : 1,
          textShadow: "0 0 12px rgba(0,0,0,0.9)",
        }}
      >
        <div className="exhibit-drag-hint" aria-hidden="true">
          <span className="exhibit-drag-arrow">⟵</span>
          <span className="exhibit-drag-dot" />
          <span className="exhibit-drag-arrow">⟶</span>
        </div>
        <div style={{ fontSize: 20, letterSpacing: "0.08em", marginTop: 14 }}>drag to look around</div>
        <div className="hidden [@media(hover:hover)]:block" style={{ fontSize: 15, letterSpacing: "0.06em", marginTop: 4, opacity: 0.75 }}>
          arrow keys or wasd to walk
        </div>
        <div className="absolute bottom-10 left-1/2 -translate-x-1/2" style={{ fontSize: 15, letterSpacing: "0.14em", opacity: 0.85 }}>
          virtual exhibition
        </div>
      </div>
    </div>
  );
}

// Under the room: the works in a carousel, and the show's text beside it.
export function ExhibitionInfo({ show }: { show: Exhibition }) {
  const [i, setI] = React.useState(0);
  const n = show.works.length;
  const work = show.works[i];
  const color = show.textColor;
  return (
    <section
      className="w-full min-h-[100vh] px-5 sm:pl-[220px] sm:pr-8 pt-[60px] sm:pt-[100px] pb-[80px] sm:pb-[120px]"
      style={{ background: show.pageBackground, fontFamily: LABEL_FONT }}
    >
      <div className="max-w-[1100px] mx-auto flex flex-wrap gap-16 items-start">
        <div className="w-[min(460px,86vw)] sm:w-[460px] shrink-0">
          <img src={exhibitionImage(show, work.src)} alt={work.title} className="block w-full h-auto" />
          <div className="mt-[14px] flex items-center justify-center gap-4">
            <button
              type="button"
              aria-label="previous"
              onClick={() => setI((i - 1 + n) % n)}
              className="bg-transparent border-0 cursor-pointer px-1.5 py-1 text-sm leading-none"
              style={{ color }}
            >
              ‹
            </button>
            <div className="flex gap-2">
              {show.works.map((w, k) => (
                <button
                  key={w.src}
                  type="button"
                  aria-label={w.title}
                  onClick={() => setI(k)}
                  className="block w-1.5 h-1.5 rounded-full border-0 p-0 cursor-pointer"
                  style={{ background: k === i ? color : "#555" }}
                />
              ))}
            </div>
            <button
              type="button"
              aria-label="next"
              onClick={() => setI((i + 1) % n)}
              className="bg-transparent border-0 cursor-pointer px-1.5 py-1 text-sm leading-none"
              style={{ color }}
            >
              ›
            </button>
          </div>
          <div className="mt-2.5 text-center text-[15px] leading-[1.5] tracking-[0.03em]" style={{ color }}>
            <span className="block italic mb-0.5">{work.title}</span>
            <span>{work.year}</span>, {work.technique}
            <br />
            {work.size}
          </div>
        </div>
        <div
          className="flex-[1_1_380px] min-w-[280px] mt-[200px] text-center italic text-[18px] leading-[1.45]"
          style={{ color }}
        >
          {show.text.map((line, k) => (
            <p
              key={k}
              className={`m-0 mb-5 last:mb-0 ${line.punch ? "not-italic font-semibold" : ""}`}
              style={line.punch ? { color: "#ffffff" } : undefined}
            >
              {line.text}
            </p>
          ))}
        </div>
      </div>
    </section>
  );
}
