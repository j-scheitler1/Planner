import { DurableObject } from 'cloudflare:workers';
import type { CursorEvent, LiveMessage, Person, PlannerEvent } from '../shared/planner.ts';
import { createApi } from './api.ts';
import { restoreBackup, saveBackup } from './backup.ts';
import { prepareDatabase } from './database.ts';
import { readCursorPosition } from './cursors.ts';
import type { Environment } from './environment.ts';
import type { Session } from './sessions.ts';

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

  /** Passes a pointer movement on to the other person. Nothing is stored. */
  override webSocketMessage(socket: WebSocket, message: string | ArrayBuffer): void {
    const position = readCursorPosition(message);
    if (position !== undefined) this.#shareCursor(socket, position);
  }

  override webSocketClose(socket: WebSocket): void {
    this.#shareCursor(socket, null);
  }

  #shareCursor(from: WebSocket, position: CursorEvent['position']): void {
    const person = personOf(from);
    const event: CursorEvent = { type: 'cursor', person, position };
    const others = this.ctx.getWebSockets().filter((socket) => personOf(socket) !== person);
    sendToAll(others, event);
  }

  #openChangeFeed({ hash, person }: Session): Response {
    const { 0: browserSide, 1: serverSide } = new WebSocketPair();
    this.ctx.acceptWebSocket(serverSide, [hash]);
    // Kept with the connection, because this object may sleep and forget everything else.
    serverSide.serializeAttachment(person);
    return new Response(null, { status: 101, webSocket: browserSide });
  }

  #closeChangeFeeds(sessionHash: string): void {
    for (const socket of this.ctx.getWebSockets(sessionHash)) socket.close(1000, 'Signed out');
  }

  #publish(event: PlannerEvent): void {
    sendToAll(this.ctx.getWebSockets(), event);
  }
}

function personOf(socket: WebSocket): Person {
  return socket.deserializeAttachment() as Person;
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
