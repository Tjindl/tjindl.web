import { useEffect } from 'react';
import { motion, useMotionValue, useSpring, useTransform, useMotionTemplate } from 'framer-motion';
import './EmptyRoom.css';

// A CSS-3D gallery room for the 404 page: the missing page is exhibited as an empty set on a plinth.
// The room's open front sits flush with the frame, so instead of rotating the room the cursor moves
// the viewer's eye (perspective-origin): you peer into the box as if through a window, and the frame
// itself never shifts.

const BLOCK_FACES = ['front', 'back', 'left', 'right', 'top', 'bottom'];

// A plain helper rather than a component, so it needs no prop validation.
function renderBlock(className) {
  return (
    <div className={`er-block ${className}`}>
      {BLOCK_FACES.map((face) => (
        <div key={face} className={`er-block-face er-block-${face}`} />
      ))}
    </div>
  );
}

// Room coordinates in cqw (container width = 100): x ±50, y ±31.25, z from -22.5 (back) to 22.5 (front).
const CUBES = [
  { size: 6, x: -30, y: -12, z: -10, spin: 26, bob: 7, delay: -4, solid: false },
  { size: 4, x: 32, y: -16, z: 0, spin: 20, bob: 6, delay: -11, solid: true },
  { size: 3, x: -22, y: 10, z: 8, spin: 18, bob: 5, delay: -2, solid: true },
  { size: 5, x: 38, y: 12, z: 6, spin: 30, bob: 8, delay: -7, solid: false },
  { size: 2.5, x: 12, y: -22, z: -16, spin: 16, bob: 6, delay: -9, solid: false },
];

// Dust caught in the spotlight. Each axis steps by a different irrational fraction, which scatters
// the motes evenly without a grid (steps that sum to 1, like 0.618 and 0.382, line them up).
// Each x is kept inside the cone, which widens from the lamp down to the plinth.
const MOTES = Array.from({ length: 12 }, (_, i) => {
  const y = -26 + ((i * 0.618) % 1) * 40;
  const halfWidth = 1.5 + ((y + 31.25) / 47.5) * 11.5;
  return {
    x: ((((i * 0.7549 + 0.13) % 1) - 0.5) * 1.7 * halfWidth).toFixed(2),
    y: y.toFixed(2),
    z: (-9 + (((i * 0.5698 + 0.41) % 1) - 0.5) * 8).toFixed(2),
    dur: 7 + (i % 5) * 1.6,
    delay: -i * 1.3,
  };
});

// Stacked copies a fraction apart give the flat glyph some thickness as it turns.
const SIGN_LAYERS = 8;

// After this long without input, the eye starts to wander on its own, easing into its path over BLEND_MS.
const IDLE_MS = 2500;
const BLEND_MS = 1500;

// Critically damped (damping = 2 * sqrt(stiffness * mass)): the quickest spring that still never
// overshoots, so the view keeps up with the cursor (half-way in ~0.1s) without wobbling.
const EYE_SPRING = { stiffness: 320, damping: 36, mass: 1 };

const smoothstep = (w) => w * w * (3 - 2 * w);

function EmptyRoom() {
  const eyeX = useMotionValue(0);
  const eyeY = useMotionValue(0);
  const springX = useSpring(eyeX, EYE_SPRING);
  const springY = useSpring(eyeY, EYE_SPRING);
  // The eye follows the cursor, like moving your head in front of a window: the far wall drifts
  // with it and the opposite side wall comes into view.
  const originX = useTransform(springX, (v) => 50 + v * 70);
  const originY = useTransform(springY, (v) => 36 + v * 44);
  const perspectiveOrigin = useMotionTemplate`${originX}% ${originY}%`;

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    let lastMove = -Infinity;
    let pointerX = 0;
    let pointerY = 0;
    let frame;

    // Pointer events cover the mouse and also a finger dragged across the stage (see touch-action
    // in the CSS), so phones can steer too.
    const handleMove = (e) => {
      lastMove = performance.now();
      pointerX = e.clientX / window.innerWidth - 0.5;
      pointerY = e.clientY / window.innerHeight - 0.5;
      eyeX.set(pointerX);
      eyeY.set(pointerY);
    };

    // With no input the eye wanders, so the parallax shows before the first move and on touch
    // screens. Its target eases from where the pointer left it onto the wandering path rather than
    // jumping there, which a stiff spring would turn into a visible lurch.
    const drift = (now) => {
      const idle = now - lastMove - IDLE_MS;
      if (idle > 0) {
        const t = now / 1000;
        const w = smoothstep(Math.min(idle / BLEND_MS, 1));
        eyeX.set(pointerX + (0.3 * Math.sin(t * 0.5) - pointerX) * w);
        eyeY.set(pointerY + (0.18 * Math.sin(t * 0.33 + 0.8) - pointerY) * w);
      }
      frame = requestAnimationFrame(drift);
    };

    window.addEventListener('pointermove', handleMove);
    frame = requestAnimationFrame(drift);
    return () => {
      window.removeEventListener('pointermove', handleMove);
      cancelAnimationFrame(frame);
    };
  }, [eyeX, eyeY]);

  return (
    <div className="empty-room" aria-hidden="true">
      <motion.div className="er-stage" style={{ perspectiveOrigin }}>
        <div className="er-room">
          <div className="er-wall er-back">
            <p className="er-room-title">Room 404</p>
            <div className="er-placard">
              <span className="er-placard-title">Untitled (404)</span>
              <span>Tushar Jindal</span>
              <span>Empty set on plinth.</span>
              <span>Dimensions variable.</span>
            </div>
          </div>
          <div className="er-wall er-floor" />
          <div className="er-wall er-ceiling" />
          <div className="er-wall er-left">
            <div className="er-ghost" />
          </div>
          <div className="er-wall er-right">
            <div className="er-ghost" />
          </div>

          {renderBlock('er-lamp')}
          <div className="er-beam" />
          {MOTES.map((mote, i) => (
            <span
              key={i}
              className="er-mote"
              style={{
                '--x': `${mote.x}cqw`,
                '--y': `${mote.y}cqw`,
                '--z': `${mote.z}cqw`,
                '--dur': `${mote.dur}s`,
                '--delay': `${mote.delay}s`,
              }}
            />
          ))}

          {renderBlock('er-plinth')}

          <div className="er-sign">
            <div className="er-sign-sway">
              {Array.from({ length: SIGN_LAYERS }, (_, i) => (
                <span key={i} className="er-sign-layer" style={{ '--i': i }}>∅</span>
              ))}
            </div>
          </div>

          <div className="er-bench">
            {renderBlock('er-bench-seat')}
            {renderBlock('er-bench-leg er-bench-leg-l')}
            {renderBlock('er-bench-leg er-bench-leg-r')}
          </div>

          {CUBES.map((cube, i) => (
            <div
              key={i}
              className="er-float"
              style={{
                '--x': `${cube.x}cqw`,
                '--y': `${cube.y}cqw`,
                '--z': `${cube.z}cqw`,
                '--s': `${cube.size}cqw`,
                '--spin': `${cube.spin}s`,
                '--bob': `${cube.bob}s`,
                '--delay': `${cube.delay}s`,
              }}
            >
              {renderBlock(`er-cube${cube.solid ? ' is-solid' : ''}`)}
            </div>
          ))}
        </div>
      </motion.div>
    </div>
  );
}

export default EmptyRoom;
