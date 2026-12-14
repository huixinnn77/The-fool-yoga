import { useEffect, useRef } from 'react';

export default function BreathAnimation({ phase, elapsed = 0, paused = false, label }) {
  const canvasRef = useRef(null);
  const sample = useRef({ phase, elapsed, paused });
  useEffect(() => { sample.current = { phase, elapsed, paused, at: performance.now() }; }, [phase, elapsed, paused]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const g = canvas.getContext('2d');
    if (!g) return;
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    const start = performance.now();
    const color = getComputedStyle(canvas).color;
    let frame;

    function draw(now) {
      const { phase, elapsed, paused, at } = sample.current;
      const delta = paused ? 0 : Math.min(Math.max(0, (now - at) / 1000), 0.12);
      const time = phase ? elapsed + delta : (now - start) / 1000;
      const inhale = phase?.inhale ?? Math.floor(time / 5) % 2 === 0;
      const progress = phase ? Math.min(1, phase.progress + delta / phase.beat) : (time % 5) / 5;
      const eased = (1 - Math.cos(Math.PI * progress)) / 2;
      const breath = motion.matches ? 0.5 : inhale ? eased : 1 - eased;
      const spin = motion.matches ? 0 : time * 0.18;
      paint(canvas, g, breath, spin, color);
      if (!motion.matches && !paused) frame = requestAnimationFrame(draw);
    }

    const redraw = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(draw);
    };
    const resize = new ResizeObserver(redraw);
    resize.observe(canvas);
    motion.addEventListener('change', redraw);
    redraw();
    return () => {
      resize.disconnect();
      motion.removeEventListener('change', redraw);
      cancelAnimationFrame(frame);
    };
  }, [paused]);

  return <div className="breath-visual">
    <canvas ref={canvasRef} aria-hidden="true" />
    {label && <strong aria-live="polite">{label}</strong>}
  </div>;
}

function paint(canvas, context, breath, spin, color) {
  const size = canvas.clientWidth;
  if (!size) return;
  const dpr = window.devicePixelRatio || 1;
  const pixels = Math.round(size * dpr);
  if (canvas.width !== pixels || canvas.height !== pixels) {
    canvas.width = pixels;
    canvas.height = pixels;
  }
  context.setTransform(dpr, 0, 0, dpr, 0, 0);
  context.clearRect(0, 0, size, size);
  context.strokeStyle = color;
  context.lineWidth = 1.35;

  // The torus and perspective projection come from breath-3d.html.
  const radius = size * (0.2 + 0.1 * breath);
  const tube = radius * (0.3 + 0.15 * breath);
  const cosSpin = Math.cos(spin);
  const sinSpin = Math.sin(spin);
  const cosTilt = Math.cos(0.5);
  const sinTilt = Math.sin(0.5);
  for (let strand = 0; strand < 30; strand++) {
    const u = strand / 30 * Math.PI * 2;
    let previous;
    for (let point = 0; point <= 48; point++) {
      const v = point / 48 * Math.PI * 2;
      const wave = 1 + 0.09 * Math.sin(3 * u + v + spin * 2);
      const distance = (radius + tube * Math.cos(v)) * wave;
      const angle = u + v * 0.35;
      const x = distance * Math.cos(angle);
      const y = distance * Math.sin(angle);
      const z = tube * Math.sin(v) * 1.4;
      const rotatedX = x * cosSpin + z * sinSpin;
      const rotatedZ = z * cosSpin - x * sinSpin;
      const projectedY = y * cosTilt - rotatedZ * sinTilt;
      const depth = y * sinTilt + rotatedZ * cosTilt;
      const perspective = size * 2 / (size * 2 - depth);
      const screenX = size / 2 + rotatedX * perspective;
      const screenY = size / 2 + projectedY * perspective;
      if (previous) {
        context.globalAlpha = Math.max(0.15, Math.min(0.85, 0.45 + depth / size));
        context.beginPath();
        context.moveTo(previous[0], previous[1]);
        context.lineTo(screenX, screenY);
        context.stroke();
      }
      previous = [screenX, screenY];
    }
  }
}
