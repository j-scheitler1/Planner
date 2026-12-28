import { DurableObject } from 'cloudflare:workers';
import type { PlannerEvent } from '../shared/planner.ts';
import { createApi } from './api.ts';
import { restoreBackup, saveBackup } from './backup.ts';
import { prepareDatabase } from './database.ts';
import type { Environment } from './environment.ts';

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
      openChangeFeed: (sessionHash) => this.#openChangeFeed(sessionHash),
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

  #openChangeFeed(sessionHash: string): Response {
    const { 0: browserSide, 1: serverSide } = new WebSocketPair();
    this.ctx.acceptWebSocket(serverSide, [sessionHash]);
    return new Response(null, { status: 101, webSocket: browserSide });
  }

  #closeChangeFeeds(sessionHash: string): void {
    for (const socket of this.ctx.getWebSockets(sessionHash)) socket.close(1000, 'Signed out');
  }

  #publish(event: PlannerEvent): void {
    const message = JSON.stringify(event);
    for (const socket of this.ctx.getWebSockets()) {
      try {
        socket.send(message);
      } catch {
        // The screen went away. It fetches everything again when it reconnects.
      }
    }
  }
}
