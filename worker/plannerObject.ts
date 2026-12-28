import { DurableObject } from 'cloudflare:workers';
import type { LiveMessage, Person, PlannerEvent, PresenceMessage } from '../shared/planner.ts';
import { createApi } from './api.ts';
import { restoreBackup, saveBackup } from './backup.ts';
import { prepareDatabase } from './database.ts';
import { readPresenceMessage } from './presence.ts';
import type { Environment } from './environment.ts';
import type { Session } from './sessions.ts';
import { wrapEvent } from './surprises.ts';

/** Kept with each connection, because the object may sleep and forget everything else. */
interface Screen {
  person: Person;
  /** The tile or goal whose details are open. */
  openId: string | null;
}

/** Holds the planner's data and the connections to every open screen. */
export class PlannerObject extends DurableObject<Environment> {
  readonly #api: ReturnType<typeof createApi>;

  constructor(state: DurableObjectState, env: Environment) {
    super(state, env);
    prepareDatabase(state.storage);
    state.blockConcurrencyWhile(() => restoreBackup(state.storage, env));
    // Answered by Cloudflare itself, so checking the connection doesn't wake the object.
    state.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
    this.#api = createApi({
      db: state.storage,
      env,
      openChangeFeed: (session) => this.#openChangeFeed(session),
      closeChangeFeeds: (sessionHash) => this.#closeChangeFeeds(sessionHash),
      publish: (event) => this.#publish(event),
    });
  }

  override fetch(request: Request): Response | Promise<Response> {
    return this.#api.fetch(request);
  }

  backUp(): Promise<void> {
    return saveBackup(this.ctx.storage, this.env.BACKUPS, new Date());
  }

  /** Passes on what one person is doing to the other person's screens. */
  override webSocketMessage(socket: WebSocket, text: string | ArrayBuffer): void {
    const message = readPresenceMessage(text);
    if (!message) return;
    const screen = readScreen(socket);
    if (message.type === 'open') {
      socket.serializeAttachment({ ...screen, openId: message.id } satisfies Screen);
    }
    this.#tellOthers(screen.person, message);
  }

  override webSocketClose(socket: WebSocket): void {
    const { person } = readScreen(socket);
    // After a lost connection, the person may already be back on a new one.
    const remaining = this.ctx.getWebSockets().filter((other) => other !== socket);
    const current = remaining.map(readScreen).findLast((screen) => screen.person === person);
    this.#tellOthers(person, { type: 'cursor', position: null });
    this.#tellOthers(person, { type: 'open', id: current?.openId ?? null });
  }

  #tellOthers(person: Person, message: PresenceMessage): void {
    const others = this.ctx
      .getWebSockets()
      .filter((socket) => readScreen(socket).person !== person);
    sendToAll(others, { ...message, person });
  }

  #openChangeFeed({ hash, person }: Session): Response {
    const { 0: browserSide, 1: serverSide } = new WebSocketPair();
    const screens = this.ctx.getWebSockets().map(readScreen);
    this.ctx.acceptWebSocket(serverSide, [hash]);
    serverSide.serializeAttachment({ person, openId: null } satisfies Screen);
    const partner = screens.findLast((screen) => screen.person !== person && screen.openId);
    if (partner) {
      sendToAll([serverSide], { type: 'open', id: partner.openId, person: partner.person });
    }
    return new Response(null, { status: 101, webSocket: browserSide });
  }

  #closeChangeFeeds(sessionHash: string): void {
    for (const socket of this.ctx.getWebSockets(sessionHash)) socket.close(1000, 'Signed out');
  }

  #publish(event: PlannerEvent): void {
    for (const socket of this.ctx.getWebSockets()) {
      sendToAll([socket], wrapEvent(event, readScreen(socket).person));
    }
  }
}

function readScreen(socket: WebSocket): Screen {
  return socket.deserializeAttachment() as Screen;
}

function sendToAll(sockets: WebSocket[], message: LiveMessage): void {
  const text = JSON.stringify(message);
  for (const socket of sockets) {
    try {
      socket.send(text);
    } catch {
      // The screen went away. It fetches everything again when it reconnects.
    }
  }
}
