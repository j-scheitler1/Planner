const PIECES = 140;
const COLORS = ['#e03131', '#f08c00', '#ffd43b', '#2f9e44', '#1c7ed6', '#9c36b5', '#e64980'];
const LONGEST_MS = 2_600;

/** Throws confetti from the middle of the screen, unless the person prefers less motion. */
export function throwConfetti(): void {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const layer = document.createElement('div');
  layer.className = 'confetti';
  layer.popover = 'manual';
  layer.setAttribute('aria-hidden', 'true');
  document.body.append(layer);
  layer.showPopover();
  const flights = Array.from({ length: PIECES }, () => throwPiece(layer));
  void Promise.allSettled(flights.map(({ finished }) => finished)).then(() => layer.remove());
}

function throwPiece(layer: HTMLElement): Animation {
  const piece = document.createElement('i');
  piece.style.background = COLORS[Math.floor(Math.random() * COLORS.length)]!;
  layer.append(piece);

  const sideways = (Math.random() - 0.5) * window.innerWidth * 0.9;
  const up = -(0.15 + Math.random() * 0.4) * window.innerHeight;
  const spin = (Math.random() - 0.5) * 1_440;
  const fall = window.innerHeight * 0.7;
  return piece.animate(
    [
      { transform: 'none', easing: 'cubic-bezier(0.1, 0.7, 0.4, 1)' },
      {
        transform: `translate(${sideways * 0.8}px, ${up}px) rotate(${spin / 2}deg)`,
        offset: 0.35,
        easing: 'ease-in',
      },
      { transform: `translate(${sideways}px, ${fall}px) rotate(${spin}deg)` },
    ],
    { duration: LONGEST_MS * (0.7 + Math.random() * 0.3), fill: 'forwards' },
  );
}
