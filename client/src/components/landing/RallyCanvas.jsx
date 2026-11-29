import { useEffect, useRef } from 'react';
import { startRally } from './rallyEngine.js';

// Decorative paddle + balls. Fills its positioned parent, which also
// receives the pointer/touch input.
export default function RallyCanvas({ onFirstHit }) {
  const canvasRef = useRef(null);
  const onFirstHitRef = useRef(onFirstHit);

  useEffect(() => {
    onFirstHitRef.current = onFirstHit;
  });

  useEffect(() => startRally(canvasRef.current, { onFirstHit: () => onFirstHitRef.current?.() }), []);

  return <canvas ref={canvasRef} className="lp-canvas" aria-hidden="true" />;
}
