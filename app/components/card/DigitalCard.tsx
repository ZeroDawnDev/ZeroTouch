"use client";

import { useEffect, useRef, useState } from "react";
import { motion, useSpring } from "framer-motion";

import { FaLinkedin } from "react-icons/fa";
import { FiGlobe, FiFileText, FiGithub, FiMail } from "react-icons/fi";

const links = [
  { label: "PORTFOLIO", icon: FiGlobe, href: "/", hint: "Explore ZeroTouch", external: false },
  { label: "RESUME", icon: FiFileText, href: "#", hint: "Coming soon", external: false },
  { label: "GITHUB", icon: FiGithub, href: "https://github.com/ZeroDawnDev", hint: "Visit GitHub", external: true },
  { label: "LINKEDIN", icon: FaLinkedin, href: "#", hint: "Coming soon", external: false },
  { label: "CONTACT", icon: FiMail, href: "mailto:hello@zerodawn.dev", hint: "Send an email", external: false },
];

/* Contactless / tap symbol (four arcs) */
function TapIcon() {
  return (
    <svg className="zd-nfc-icon" viewBox="0 0 52 70" aria-hidden="true">
      <g fill="none" strokeWidth="4.2" strokeLinecap="round">
        <path d="M10.7 26A14 14 0 0 1 10.7 44" />
        <path d="M19.9 18.3A26 26 0 0 1 19.9 51.7" />
        <path d="M29.1 10.6A38 38 0 0 1 29.1 59.4" />
        <path d="M38.3 2.9A50 50 0 0 1 38.3 67.1" />
      </g>
    </svg>
  );
}

/* Metallic "A" mark */
function AMark() {
  return (
    <svg className="zd-mark" viewBox="0 0 100 96" aria-hidden="true">
      <defs>
        <linearGradient id="zdMetal" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="0.45" stopColor="#9b9ba4" />
          <stop offset="0.7" stopColor="#f1f1f4" />
          <stop offset="1" stopColor="#6a6b76" />
        </linearGradient>
      </defs>
      <path
        fill="url(#zdMetal)"
        fillRule="evenodd"
        d="M38 0H66L100 96H82L71.4 66H34L24 96H6Z M52.1 11.6L65.7 50H39.3Z"
      />
    </svg>
  );
}

/* Right-hand circuit panel: angled violet edge + traces (full-card overlay) */
function FrontArtwork() {
  const nodes: [number, number][] = [
    [520, 92], [505, 122], [521, 152], [505, 186], [523, 214],
    [520, 262], [510, 300], [520, 352],
    [596, 36], [610, 68], [626, 98], [640, 126], [668, 156],
    [584, 298], [566, 336], [560, 392], [650, 394],
  ];

  return (
    <svg
      className="zd-front-art"
      viewBox="0 0 700 441"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="zdPanel" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#17171d" />
          <stop offset="1" stopColor="#0b0b0f" />
        </linearGradient>
        <filter id="zdGlow" x="-30%" y="-5%" width="160%" height="110%">
          <feGaussianBlur stdDeviation="2.4" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>

      <polygon
        fill="url(#zdPanel)"
        points="500,0 463,48 463,204 491,241 491,422 452,441 700,441 700,0"
      />

      <g className="zd-traces">
        <path d="M520 92H540L596 36H640L676 0" />
        <path d="M505 122H556L610 68H664L700 32" />
        <path d="M521 152H572L626 98H686L700 84" />
        <path d="M505 186H580L640 126H700" />
        <path d="M523 214H610L668 156H700" />
        <path d="M520 262H548L584 298H640L700 358" />
        <path d="M510 300H530L566 336H600L650 386H700" />
        <path d="M520 352L560 392V441" />
        <path d="M586 330L650 394V441" />
      </g>

      <g className="zd-nodes">
        {nodes.map(([cx, cy], i) => (
          <circle key={i} cx={cx} cy={cy} r="3.4" />
        ))}
      </g>

      <polyline
        className="zd-panel-edge"
        points="500,0 463,48 463,204 491,241 491,422 452,441"
        filter="url(#zdGlow)"
      />
    </svg>
  );
}

/* =========================================
   FREE-SPIN PHYSICS (quaternion trackball)
   Drag from any direction -> the card follows your finger/mouse,
   let go -> it keeps drifting and slowly loses speed (zero-gravity feel).
   Tap -> it glides back flat and shows the other side.
========================================= */

type Quat = [number, number, number, number]; // [w, x, y, z]

const FRICTION = 0.55;     // lower = drifts longer (per second)
const MAX_SPIN = 16;       // rad/s speed limit
const DRAG_THRESHOLD = 5;  // px before a press counts as a drag
const SNAP_SPEED = 5;      // how fast it glides to the front / back

const qMul = (a: Quat, b: Quat): Quat => [
  a[0] * b[0] - a[1] * b[1] - a[2] * b[2] - a[3] * b[3],
  a[0] * b[1] + a[1] * b[0] + a[2] * b[3] - a[3] * b[2],
  a[0] * b[2] - a[1] * b[3] + a[2] * b[0] + a[3] * b[1],
  a[0] * b[3] + a[1] * b[2] - a[2] * b[1] + a[3] * b[0],
];

const qNorm = (q: Quat): Quat => {
  const l = Math.hypot(q[0], q[1], q[2], q[3]) || 1;
  return [q[0] / l, q[1] / l, q[2] / l, q[3] / l];
};

const qAxis = (x: number, y: number, z: number, angle: number): Quat => {
  const s = Math.sin(angle / 2);
  return [Math.cos(angle / 2), x * s, y * s, z * s];
};

/* rotate about the SCREEN x axis by ax, then the SCREEN y axis by ay */
const qScreen = (ax: number, ay: number): Quat =>
  qMul(qAxis(1, 0, 0, ax), qAxis(0, 1, 0, ay));

const qSlerp = (a: Quat, b: Quat, t: number): Quat => {
  let dot = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3];
  const bb: Quat = dot < 0 ? [-b[0], -b[1], -b[2], -b[3]] : b;
  dot = Math.abs(dot);
  if (dot > 0.9995) {
    return qNorm([
      a[0] + (bb[0] - a[0]) * t,
      a[1] + (bb[1] - a[1]) * t,
      a[2] + (bb[2] - a[2]) * t,
      a[3] + (bb[3] - a[3]) * t,
    ]);
  }
  const theta = Math.acos(dot);
  const sin = Math.sin(theta);
  const wa = Math.sin((1 - t) * theta) / sin;
  const wb = Math.sin(t * theta) / sin;
  return [
    a[0] * wa + bb[0] * wb,
    a[1] * wa + bb[1] * wb,
    a[2] * wa + bb[2] * wb,
    a[3] * wa + bb[3] * wb,
  ];
};

const FRONT: Quat = [1, 0, 0, 0];
const BACK: Quat = [0, 0, 1, 0]; // 180 degrees around the vertical axis

const qToCss = ([w, x, y, z]: Quat) => {
  const r00 = 1 - 2 * (y * y + z * z);
  const r01 = 2 * (x * y - z * w);
  const r02 = 2 * (x * z + y * w);
  const r10 = 2 * (x * y + z * w);
  const r11 = 1 - 2 * (x * x + z * z);
  const r12 = 2 * (y * z - x * w);
  const r20 = 2 * (x * z - y * w);
  const r21 = 2 * (y * z + x * w);
  const r22 = 1 - 2 * (x * x + y * y);

  return `matrix3d(${r00},${r10},${r20},0,${r01},${r11},${r21},0,${r02},${r12},${r22},0,0,0,0,1)`;
};

/* z-component of the card's front normal: > 0 means the front faces you */
const facing = ([, x, y]: Quat) => 1 - 2 * (x * x + y * y);

export default function DigitalCard({
  embedded = false,
}: {
  embedded?: boolean;
}) {
  const [flipped, setFlipped] = useState(false);

  const stageRef = useRef<HTMLDivElement>(null);
  const rotatorRef = useRef<HTMLDivElement>(null);

  /* physics state lives in refs: no React re-render per frame */
  const q = useRef<Quat>(FRONT);
  const spin = useRef({ x: 0, y: 0 });          // rad/s about screen x / y
  const target = useRef<Quat>(FRONT);
  const mode = useRef<"idle" | "inertia" | "snap">("idle");
  const raf = useRef<number | null>(null);
  const lastFrame = useRef(0);

  const press = useRef({
    down: false,
    moved: false,
    onLink: false,
    startX: 0,
    startY: 0,
    lastX: 0,
    lastY: 0,
    lastT: 0,
    id: -1,
  });

  /* hover tilt (only while idle and not pressing) */
  const tiltSpring = { stiffness: 140, damping: 16, mass: 0.5 };
  const tiltX = useSpring(0, tiltSpring);
  const tiltY = useSpring(0, tiltSpring);

  const render = () => {
    if (rotatorRef.current) {
      rotatorRef.current.style.transform = qToCss(q.current);
    }
  };

  const stopLoop = () => {
    if (raf.current !== null) cancelAnimationFrame(raf.current);
    raf.current = null;
    mode.current = "idle";
  };

  const tick = (now: number) => {
    const dt = Math.min(0.05, (now - lastFrame.current) / 1000 || 0.016);
    lastFrame.current = now;

    if (mode.current === "inertia") {
      const { x, y } = spin.current;
      q.current = qNorm(qMul(qScreen(x * dt, y * dt), q.current));

      const decay = Math.exp(-FRICTION * dt);
      spin.current = { x: x * decay, y: y * decay };

      render();

      if (Math.hypot(spin.current.x, spin.current.y) < 0.04) {
        stopLoop();
        return;
      }
    } else if (mode.current === "snap") {
      const t = 1 - Math.exp(-SNAP_SPEED * dt);
      q.current = qSlerp(q.current, target.current, t);
      render();

      const dot = Math.abs(
        q.current[0] * target.current[0] +
          q.current[1] * target.current[1] +
          q.current[2] * target.current[2] +
          q.current[3] * target.current[3]
      );

      if (dot > 0.99999) {
        q.current = target.current;
        render();
        stopLoop();
        return;
      }
    }

    raf.current = requestAnimationFrame(tick);
  };

  const startLoop = (next: "inertia" | "snap") => {
    mode.current = next;
    lastFrame.current = performance.now();
    if (raf.current === null) raf.current = requestAnimationFrame(tick);
  };

  /* tap / Enter: glide back flat and show the other side */
  const flipCard = () => {
    const showBack = facing(q.current) >= 0;
    target.current = showBack ? BACK : FRONT;
    setFlipped(showBack);
    spin.current = { x: 0, y: 0 };
    startLoop("snap");
  };

  useEffect(
    () => () => {
      if (raf.current !== null) cancelAnimationFrame(raf.current);
    },
    []
  );

  /* ---------- pointer handling ---------- */

  const handlePointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (event.pointerType === "mouse" && event.button !== 0) return;

    stopLoop();
    spin.current = { x: 0, y: 0 };

    const p = press.current;
    p.down = true;
    p.moved = false;
    p.onLink = !!(event.target as HTMLElement).closest("a");
    p.startX = p.lastX = event.clientX;
    p.startY = p.lastY = event.clientY;
    p.lastT = performance.now();
    p.id = event.pointerId;

    tiltX.set(0);
    tiltY.set(0);
  };

  const handlePointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    const p = press.current;
    const el = event.currentTarget;
    const rect = el.getBoundingClientRect();

    /* no button held: subtle hover tilt (mouse only) */
    if (!p.down) {
      if (event.pointerType === "mouse" && mode.current === "idle") {
        const px = (event.clientX - rect.left) / rect.width - 0.5;
        const py = (event.clientY - rect.top) / rect.height - 0.5;
        tiltY.set(px * 14);
        tiltX.set(-py * 14);
      }
      return;
    }

    if (!p.moved) {
      const far = Math.hypot(
        event.clientX - p.startX,
        event.clientY - p.startY
      );
      if (far < DRAG_THRESHOLD) return;

      /* it is a drag now: take over the pointer (links stay clickable for taps) */
      p.moved = true;
      p.lastX = event.clientX;
      p.lastY = event.clientY;
      p.lastT = performance.now();
      el.setPointerCapture(p.id);
      el.classList.add("is-dragging");
      return;
    }

    const now = performance.now();
    const dx = event.clientX - p.lastX;
    const dy = event.clientY - p.lastY;
    const dt = Math.max(1, now - p.lastT) / 1000;

    /* half a turn across the width of the card */
    const k = Math.PI / rect.width;
    const ay = dx * k;
    const ax = -dy * k;

    q.current = qNorm(qMul(qScreen(ax, ay), q.current));
    render();

    /* smoothed angular velocity, used for the throw on release */
    spin.current = {
      x: spin.current.x * 0.55 + (ax / dt) * 0.45,
      y: spin.current.y * 0.55 + (ay / dt) * 0.45,
    };

    p.lastX = event.clientX;
    p.lastY = event.clientY;
    p.lastT = now;
  };

  const endPress = (event: React.PointerEvent<HTMLDivElement>) => {
    const p = press.current;
    if (!p.down) return;
    p.down = false;

    const el = event.currentTarget;
    el.classList.remove("is-dragging");
    if (el.hasPointerCapture?.(p.id)) el.releasePointerCapture(p.id);

    if (p.moved) {
      /* held still before letting go = no throw */
      if (performance.now() - p.lastT > 90) {
        spin.current = { x: 0, y: 0 };
      }

      const s = Math.hypot(spin.current.x, spin.current.y);
      if (s > MAX_SPIN) {
        const f = MAX_SPIN / s;
        spin.current = { x: spin.current.x * f, y: spin.current.y * f };
      }

      if (Math.hypot(spin.current.x, spin.current.y) > 0.15) {
        startLoop("inertia");
      }
      return;
    }

    /* plain tap: flip (a tap on a link just follows the link) */
    if (event.type === "pointerup" && !p.onLink) flipCard();
  };

  const handlePointerLeave = () => {
    if (!press.current.down) {
      tiltX.set(0);
      tiltY.set(0);
    }
  };

  const handleCardKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      flipCard();
    }
  };

  const Root = embedded ? "section" : "main";

  return (
    <Root className={embedded ? "zd-card-embed" : "zd-card-page"}>
      {!embedded && (
        <>
          <div className="zd-card-glow zd-glow-one" />
          <div className="zd-card-glow zd-glow-two" />
        </>
      )}

      <div className="zd-card-shell">
        {!embedded && (
          <div className="zd-card-topline">
            <a href="./" className="zd-back-home">← ZERO TOUCH</a>
            <span className="zd-card-index">ZERO DAWN / DIGITAL IDENTITY</span>
          </div>
        )}

        <div
          ref={stageRef}
          className="zd-card-stage"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={endPress}
          onPointerCancel={endPress}
          onPointerLeave={handlePointerLeave}
          onKeyDown={handleCardKeyDown}
          role="button"
          tabIndex={0}
          aria-label="Drag to spin the business card, tap to flip"
          aria-pressed={flipped}
        >
          <motion.div
            className="zd-card-tilt"
            style={{
              rotateX: tiltX,
              rotateY: tiltY,
              transformStyle: "preserve-3d",
              width: "100%",
              height: "100%",
            }}
          >
            <div ref={rotatorRef} className="zd-card-rotator">
              {/* FRONT */}
              <section className="zd-face zd-front" aria-label="Front of business card">
                <div className="zd-card-grain" />
                <FrontArtwork />

                <AMark />
                <div className="zd-name">ALLEN ADHVAITH</div>
                <div className="zd-role">AI ENGINEER &amp; DEVELOPER</div>

                <div className="zd-brandline">
                  <i />
                  <span>ZERO DAWN DEV</span>
                  <i />
                </div>
              </section>

              {/* BACK */}
              <section className="zd-face zd-back" aria-label="Back of business card">
                <div className="zd-card-grain" />

                <TapIcon />
                <div className="zd-tap-title">TAP TO CONNECT</div>

                <div className="zd-light-line">
                  <span />
                </div>

                <div className="zd-link-row">
                  {links.map(({ label, icon: Icon, href, hint, external }) => (
                    <a
                      key={label}
                      href={href}
                      target={external ? "_blank" : undefined}
                      rel={external ? "noopener noreferrer" : undefined}
                      onClick={(event) => {
                        event.stopPropagation();
                        if (href === "#") event.preventDefault();
                      }}
                      className="zd-link-item"
                      aria-label={`${label}: ${hint}`}
                    >
                      <Icon className="zd-link-icon" />
                      <span>{label}</span>
                    </a>
                  ))}
                </div>

                <div className="zd-domain">zerodawn.dev</div>
              </section>
            </div>
          </motion.div>
        </div>

        {!embedded && (
          <p className="zd-card-note">A DIGITAL IDENTITY BY ZERO DAWN</p>
        )}
      </div>
    </Root>
  );
}
