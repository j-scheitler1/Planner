import type { StickerName } from '../../../shared/planner.ts';

interface Drawing {
  fill: string;
  /** The filled outline. */
  shape: string;
  /** Pencil lines on top of it. */
  lines?: string;
}

const DRAWINGS: Record<StickerName, Drawing> = {
  heart: {
    fill: '#ff8fa3',
    shape: 'M12 20C5 15 3 11.5 3 8.5A4.5 4.5 0 0 1 12 7a4.5 4.5 0 0 1 9 1.5C21 11.5 19 15 12 20Z',
  },
  star: {
    fill: '#ffd84d',
    shape: 'm12 3 2.6 5.8 6.2.6-4.7 4.2 1.4 6.2-5.5-3.2-5.6 3.2 1.5-6.2-4.7-4.2 6.2-.6Z',
  },
  sun: {
    fill: '#ffc233',
    shape: 'M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10Z',
    lines:
      'M12 1.5v2.7M12 19.8v2.7M1.5 12h2.7M19.8 12h2.7M4.6 4.6l1.9 1.9M17.5 17.5l1.9 1.9M4.6 19.4l1.9-1.9M17.5 6.5l1.9-1.9',
  },
  flower: {
    fill: '#d9b8ff',
    shape:
      'M12 3a3.6 3.6 0 1 0 0 7.2A3.6 3.6 0 0 0 12 3ZM12 13.8a3.6 3.6 0 1 0 0 7.2 3.6 3.6 0 0 0 0-7.2ZM6.6 8.4a3.6 3.6 0 1 0 0 7.2 3.6 3.6 0 0 0 0-7.2ZM17.4 8.4a3.6 3.6 0 1 0 0 7.2 3.6 3.6 0 0 0 0-7.2Z',
    lines: 'M12 9.8a2.2 2.2 0 1 0 0 4.4 2.2 2.2 0 0 0 0-4.4Z',
  },
  smiley: {
    fill: '#ffe066',
    shape: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Z',
    lines: 'M9 9v1.5M15 9v1.5M8 14c2 3 6 3 8 0',
  },
  plane: {
    fill: '#a5d8ff',
    shape: 'm21.5 3-19 7.5 6.5 3 3 7Z',
    lines: 'M21.5 3 9 13.5',
  },
  tent: {
    fill: '#a9e2b4',
    shape: 'M12 4 2.5 20h19Z',
    lines: 'm12 11-4 9M12 11l4 9',
  },
  camera: {
    fill: '#cfd6de',
    shape: 'M3 7.5h4.5L9 5h6l1.5 2.5H21V19H3Z',
    lines: 'M12 9.5a3.6 3.6 0 1 0 0 7.2 3.6 3.6 0 0 0 0-7.2Z',
  },
  coffee: {
    fill: '#e8c39e',
    shape: 'M4 9h13v7a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4Z',
    lines: 'M17 11h1.5a2.5 2.5 0 0 1 0 5H17M8 3.5c-1 1.3 1 2 0 3.3M12.5 3.5c-1 1.3 1 2 0 3.3',
  },
  cake: {
    fill: '#ffc9de',
    shape: 'M4 20v-7h16v7Z',
    lines:
      'M4 16c2 1.6 3.3 1.6 5.3 0 2 1.6 3.4 1.6 5.4 0 2 1.6 3.3 1.6 5.3 0M12 13V8M12 3.5c1.6 1.8 1.4 3 0 3.2-1.4-.2-1.6-1.4 0-3.2Z',
  },
};

export function Doodle({ name }: { name: StickerName }) {
  const { fill, shape, lines } = DRAWINGS[name];
  return (
    <svg className="doodle" viewBox="0 0 24 24" aria-hidden="true">
      <path d={shape} fill={fill} />
      {lines && <path d={lines} fill="none" />}
    </svg>
  );
}
