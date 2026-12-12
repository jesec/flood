# Torrent client drivers

This document defines the behavior every torrent client implementation under `server/services/<Client>/` is expected to follow. The drivers share the retry and connection-state machinery in [`clientGatewayService.ts`](./clientGatewayService.ts); most historical driver bugs came from a single implementation diverging from the rules below.

## Structure

| Path                      | Responsibility                                                                                                 |
| ------------------------- | -------------------------------------------------------------------------------------------------------------- |
| `clientGatewayService.ts` | Extends `BaseClientGatewayService`, implements `ClientGatewayService`, normalizes client data into Flood types |
| `clientRequestManager.ts` | Transport and protocol: connection handling, authentication, serialization, request/response correlation       |
| `util/`                   | Protocol helpers and property normalizers (pure, unit-testable, no I/O)                                        |
| `types/`                  | Client-specific protocol types                                                                                 |

Drivers are created per user through `XClientGatewayService.create(user)` from [`index.ts`](./index.ts), bootstrapped by `bootstrapServicesForUser` and torn down by `destroyUserServices`.

## Request lifecycle

Every gateway method must return a promise that eventually resolves or rejects. A request must never be left pending forever.

Requests are wrapped with the helpers inherited from `BaseClientGatewayService`:

- `processClientRequestSuccess` — clears the retry timer, resets `errorCount`, and emits `CLIENT_CONNECTION_STATE_CHANGE(true)` when the connection recovers.
- `processClientRequestError` — on the first failure emits `CLIENT_CONNECTION_STATE_CHANGE(false)`, schedules `testGateway()` after `torrentClientPollInterval * errorCount`, then rethrows.

`testGateway()` must re-establish whatever session state the client needs (re-authenticate, re-fetch a session id, reconnect the socket) and **reject when it cannot**. Resolving on failure stops the retry loop.

Errors can be split by class: rTorrent, for example, only reports transport failures as connection errors and lets `RPCError` (a valid reply from the client) pass through.

## Connection state

These rules matter for drivers that keep a connection open between requests. HTTP (qBittorrent, Transmission) and per-request SCGI (rTorrent) cannot violate most of them because a failure is scoped to a single request.

1. **Never store a rejected promise as connection state.** A promise stored on a long-lived object (`this.rpc = somePromise`) may reject only if a handler is attached at the same time. In production an unhandled rejection reaches `process.on('unhandledRejection')` in `server/bin/start.ts` and exits the whole process.
2. **Represent a broken session explicitly.** Clear the cached connection (or resolve it to `undefined`), keep the error for diagnostics, and make subsequent calls fail fast with `cause` set to the original error.
3. **Settle pending requests when the connection dies.** Reject everything waiting for a response; otherwise callers hang until the next reconnect.
4. **Make the failure handler idempotent.** A socket emits both `error` and `close`; the handler must run once.
5. **Ignore events from stale connections.** Tag callbacks with the socket/generation they belong to, so late `data`/`close` from a replaced connection cannot touch the current state. Destroy the old connection when reconnecting.
6. **Release resources in `destroy(drop)`.** Close sockets and stop timers or background loops, then call `super.destroy(drop)`.

## Stream framing

TCP does not preserve message boundaries. A driver that reads from a stream must buffer leftover bytes and emit every complete frame: one `data` chunk can contain several frames, and a frame (or its header) can be split across chunks. Keep the framing code in `util/` and cover it with unit tests for coalesced frames, frames/headers split across chunks, and byte-by-byte delivery.

## Timeouts

There is no per-request timeout. `torrentClientPollInterval` defaults to 2 seconds while users are connected and `torrentClientPollIntervalIdle` to 15 minutes. A socket idle timeout therefore cannot be shorter than the idle poll interval; anything shorter tears down healthy connections when no user is present. A handled timeout must route into the same failure path as socket errors.

## Testing

Server integration tests live in `server/**/*.test.ts` and run under the `qbittorrent`, `rtorrent` and `transmission` Vitest projects, whose setup files spawn real clients. A driver-specific unit test must not require that driver's daemon. Client code is not covered by Vitest; use Storybook interaction tests (`pnpm run test-storybook`).
