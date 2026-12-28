const MIN_ZOOM = 0.1;
const MAX_ZOOM = 3;
/** Below this, a first look at a wide board would be too small to read. */
const MIN_OPENING_ZOOM = 0.7;
/** Room around the board, leaving space for the floating toolbars. */
const MARGIN = { x: 40, top: 84, bottom: 76 };

export interface Point {
  x: number;
  y: number;
}

interface Size {
  width: number;
  height: number;
}

type Box = Point & Size;

interface ViewportState extends Point {
  zoom: number;
}

/**
 * Where a canvas is scrolled and zoomed to. It moves the board element directly instead of
 * rendering, which keeps panning smooth however many tiles there are.
 */
export class Viewport {
  #state: ViewportState = { x: MARGIN.x, y: MARGIN.top, zoom: 1 };
  #board: HTMLElement | null = null;
  #hasOpened = false;
  readonly #listeners = new Set<() => void>();

  readonly subscribe = (listener: () => void): (() => void) => {
    this.#listeners.add(listener);
    return () => this.#listeners.delete(listener);
  };

  readonly getZoom = (): number => this.#state.zoom;

  /** Connects the element to move. The first time, it also picks a comfortable zoom. */
  attach(board: HTMLElement): void {
    this.#board = board;
    if (!this.#hasOpened) {
      this.#hasOpened = true;
      this.#set(this.#state);
      const content = this.#measureContent();
      const zoom = Math.max(MIN_OPENING_ZOOM, this.#fittingZoom(content));
      this.#state = {
        x: MARGIN.x - content.x * zoom,
        y: MARGIN.top - content.y * zoom,
        zoom,
      };
    }
    this.#set(this.#state);
  }

  panBy(deltaX: number, deltaY: number): void {
    const { x, y, zoom } = this.#state;
    this.#set({ x: x + deltaX, y: y + deltaY, zoom });
  }

  /** Zooms while keeping the given screen point still. */
  zoomBy(factor: number, center: Point = this.#screenCenter()): void {
    const { x, y, zoom } = this.#state;
    const newZoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, zoom * factor));
    const scale = newZoom / zoom;
    this.#set({
      x: center.x - (center.x - x) * scale,
      y: center.y - (center.y - y) * scale,
      zoom: newZoom,
    });
  }

  fit(): void {
    const content = this.#measureContent();
    const zoom = this.#fittingZoom(content);
    const spareWidth = this.#screenSize().width - content.width * zoom;
    this.#set({
      x: spareWidth / 2 - content.x * zoom,
      y: MARGIN.top - content.y * zoom,
      zoom,
    });
  }

  /** Converts a point on the screen to one on the board. */
  toBoard(point: Point): Point {
    const { x, y, zoom } = this.#state;
    return { x: (point.x - x) / zoom, y: (point.y - y) / zoom };
  }

  /** Pans just enough to bring an element into view. */
  reveal(element: Element): void {
    const box = element.getBoundingClientRect();
    const screen = this.#screenSize();
    const shift = (start: number, end: number, min: number, max: number) =>
      start < min ? min - start : end > max ? Math.max(max - end, min - start) : 0;
    this.panBy(
      shift(box.left, box.right, MARGIN.x, screen.width - MARGIN.x),
      shift(box.top, box.bottom, MARGIN.top, screen.height - MARGIN.bottom),
    );
  }

  #fittingZoom(content: Size): number {
    const screen = this.#screenSize();
    const zoom = Math.min(
      (screen.width - 2 * MARGIN.x) / content.width,
      (screen.height - MARGIN.top - MARGIN.bottom) / content.height,
    );
    return Math.min(1, Math.max(MIN_ZOOM, zoom));
  }

  /** The area the columns cover, in board coordinates, wherever they were moved to. */
  #measureContent(): Box {
    const items = [...this.#board!.querySelectorAll('[data-canvas-item]')];
    const boxes = items.map((item) => item.getBoundingClientRect());
    const start = this.toBoard({
      x: Math.min(...boxes.map(({ left }) => left)),
      y: Math.min(...boxes.map(({ top }) => top)),
    });
    const end = this.toBoard({
      x: Math.max(...boxes.map(({ right }) => right)),
      y: Math.max(...boxes.map(({ bottom }) => bottom)),
    });
    return { ...start, width: end.x - start.x, height: end.y - start.y };
  }

  #screenSize(): Size {
    return { width: window.innerWidth, height: window.innerHeight };
  }

  #screenCenter(): Point {
    const { width, height } = this.#screenSize();
    return { x: width / 2, y: height / 2 };
  }

  #set(state: ViewportState): void {
    this.#state = state;
    const { x, y, zoom } = state;
    this.#board!.style.transform = `translate(${x}px, ${y}px) scale(${zoom})`;
    for (const listener of this.#listeners) listener();
  }
}
