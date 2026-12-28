/** Phones send the click a moment after the finger lifts. */
const CLICK_DELAY_MS = 100;

/** Letting go after a drag also clicks what is underneath, which would open or press it. */
export function ignoreNextClick(): void {
  const waiting = new AbortController();
  const options = { capture: true, signal: waiting.signal };
  const ignore = (event: Event) => {
    event.stopPropagation();
    event.preventDefault();
    waiting.abort();
  };
  window.addEventListener('click', ignore, options);
  // A new press is deliberate, so its click counts.
  window.addEventListener('pointerdown', () => waiting.abort(), options);
  setTimeout(() => waiting.abort(), CLICK_DELAY_MS);
}
