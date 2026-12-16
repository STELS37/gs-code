# Native WebSocket components

GS owns the RFC 6455 framing, message assembly, incremental UTF-8 validation,
opening handshake and stateful sender in `src/stdlib/websocket.gs`. The same
source compiles to freestanding Linux x86-64 executables and a WebAssembly
component whose only import is linear memory.

`src/native-machine-linux-websocket.mjs` additionally composes these kernels
with the existing GS HTTP parser and socket entry templates. Its output is a
persistent connected-socket service: one process handles the HTTP upgrade and
multiple WebSocket messages. It executes without Node, libc, an interpreter or
a dynamic linker. The builder itself currently uses the existing Node bootstrap
compiler. Runtime independence and full compiler self-hosting are separate
milestones.

## Reproduce and run

From the repository root:

```sh
node --test --test-concurrency=2 test/native-websocket*.test.mjs
node scripts/build-native-websocket.mjs /srv/artifacts/gs-code/native-websocket
/usr/bin/systemd-socket-activate \
  --listen=127.0.0.1:8080 --accept --inetd \
  /srv/artifacts/gs-code/native-websocket/gs-websocket-service.elf
```

The activation command is an ordinary OS listener, not a GS or JavaScript
application runtime. It passes a connected stream as file descriptor 0. An
existing launcher or socket unit can provide the same interface. The emitted
service performs the protocol and application work itself.

The bundle contains:

| File | Purpose |
| --- | --- |
| `gs-websocket-service.elf` | Native TCP-connected echo service, HTTP upgrade and persistent message loop |
| `gs-websocket-worker.elf` | Persistent region-ABI worker exposing the example's combined endpoint |
| `gs-websocket-accept.elf` | Standalone challenge-to-accept-token utility |
| `gs-websocket.wasm` | Portable protocol functions and combined endpoint |
| `manifest.json` | Source identities, artifact hashes, compilation options and verification receipts |

Every target is compiled and independently reproduced before files are
published. ELF headers are independently decoded. The socket entry receipt
explicitly distinguishes canonical byte reproduction from a proof of whole
machine-code semantic equivalence. The latter is not asserted by this builder.

## Application composition

A service application receives the owned output arena and a borrowed receive
event arena. The runtime delivers complete text and binary messages to this
callback and handles Ping, Pong, Close and protocol failures itself.

```rust
fn echo(output:ints,event:ints)->ints
  ensures ints_len(result)==ints_len(output)
  = ws_send_range(output,event,
      ints_get(event,23,0),ints_get(event,24,0),
      ints_get(event,0,0),1,0,0);
```

Compile application source through the existing bootstrap API:

```js
import {compileNativeLinuxWebSocket} from "./src/native-machine-linux-websocket.mjs";
const {image,manifest}=compileNativeLinuxWebSocket(source,"echo",{
  requestBytes:16384,
  messageBytes:1048576,
  chunkBytes:16384,
  responseBytes:1048656,
  timeoutMs:30000,
  idleTimeoutMs:0,
  drainTimeoutMs:1000
});
```

These are caller-selected physical buffer extents and socket timeouts, not
language-level message rules. `messageBytes` controls assembled receive
capacity; `responseBytes` controls the output arena; `chunkBytes` is a network
read size and can be smaller than a frame or message. The native entry's
address-displacement domain is checked during compilation.

`timeoutMs` configures handshake receive and socket send timeouts.
`idleTimeoutMs` configures receive inactivity after the upgrade, independently
of the handshake. Its default zero leaves an established connection without a
socket-level idle expiry. `drainTimeoutMs` bounds the final receive drain after
the response FIN. Applications can choose their own heartbeat and lifetime
behavior.

An optional `admission` entry receives `(request:ints,wire:ints)->int` after
protocol admission and before the upgrade response. Return zero to accept, or
an HTTP error status to decline. This lets the application use the canonical
method, target and header descriptors for its own routing and access decisions.
No separate host-language header parser is involved.

```rust
fn admit(request:ints,wire:ints)->int =
  http1_target_is(request,wire,ints(47,99,104,97,116)) ? 0 : 404;
```

Pass `{admission:"admit"}` alongside the other build options. The default echo
example does not impose an application access policy.

A callback can return output status 204 with zero output length when it has
nothing to send. Successful output uses the standard `status/start/count`
metadata and is bounds-checked before transmission. Invalid output becomes a
1011 close; capacity failure becomes a 1009 close. The send loop handles partial
writes, interruption and peer disconnects without re-executing the callback.

## Receive arena and streaming

All protocol byte buffers are packed little-endian u32 words. Byte counts are
explicit, so zero padding in the last word is not payload. The receiver uses
64 words of fixed metadata/control storage followed by caller-owned message
storage. A zero-filled arena initializes on its first call.

```rust
ws_receive(state,input,n,role)
```

Role 0 receives client frames at a server and expects masking. Role 1 receives
server frames at a client and expects no masking. The role remains associated
with the initialized arena.

| Word | Meaning |
| --- | --- |
| 0 | Event or error status |
| 1 | Bytes consumed from this invocation's input |
| 12 / 13 | Assembling message opcode / byte count |
| 14 / 15 | Fragmentation / incremental text UTF-8 state |
| 22 | Received close status, when present |
| 23 / 24 | Published payload byte offset / byte count |
| 26 / 31 | Receive role / arena identity |

Event 0 requests more input. Events 1 and 2 publish complete text and binary
messages. Events 8, 9 and 10 publish Close, Ping and Pong payloads. Control data
occupies bytes 128 through 252; message data starts at byte 256. An interleaved
Ping therefore does not overwrite a partly assembled text message.

One invocation stops at its first observable event. The transport retains the
unconsumed suffix and calls again. The next call acknowledges a prior text,
binary, Ping or Pong event. Close and error events remain terminal. `ws_end`
records local abnormal closure as 1006 when the transport ends without a
received close frame; it does not construct a wire close with code 1006.

Errors publish no payload: 1002 is a protocol error, 1007 invalid UTF-8, 1009
insufficient message capacity, 2001 invalid call geometry and 2002 invalid arena
identity or role. Received bytes may remain in private arena storage; only the
published span is an application message.

The incremental UTF-8 state spans both network chunks and continuation frames.
Minimal 16/64-bit length forms, reserved bits, masking direction, continuation
ordering, control lengths, close status and close-reason UTF-8 are checked before
an application event is emitted. Huge announced lengths are rejected against
available storage before payload processing.

## Sending and direct borrowed slices

`ws_frame` is the frame-level encoder. `ws_send` additionally maintains outgoing
fragmentation, UTF-8 and close state. The corresponding `_range` entries accept
an input byte offset and count, so the receive arena can be borrowed directly:

```rust
ws_frame(output,input,n,opcode,fin,masked,key)
ws_frame_range(output,input,from,n,opcode,fin,masked,key)
ws_send(output,input,n,opcode,fin,role,key)
ws_send_range(output,input,from,n,opcode,fin,role,key)
```

Outgoing status is word 0, output byte offset is word 1 and output byte count is
word 2. Status 1 means successful admission. A frame-level arena begins output
at byte 32. A stateful sender uses byte 64 and reserves words 8 through 12 for
its identity, role, current message type, UTF-8 state and close-sent state.

Stateful sending validates UTF-8 across outgoing fragments and preserves that
state through interleaved control frames. It does not retain the whole outgoing
message. A rejected send leaves the persistent context unchanged. Increasing
output capacity and retrying therefore cannot skip a fragment.

Client masking keys are supplied by the transport's entropy source. Server
frames are unmasked. Successful send admission publishes one frame and advances
the send context; the transport finishes or resumes writing those same bytes
before requesting another frame. Backpressure is not a request to execute the
send operation again.

## Opening handshake

```rust
ws_accept(output,input,n)
ws_accept_range(output,input,from,n)
ws_upgrade(output,input,n)
ws_upgrade_range(output,input,from,n)
```

The input is the `Sec-WebSocket-Key` field value, optionally surrounded by HTTP
space/tab whitespace. GS checks the nonce encoding, computes the mandated
SHA-1 over the key plus GUID, and encodes the resulting digest in Base64. This
use of SHA-1 is a protocol challenge calculation, not TLS or application
authentication.

`ws_accept` publishes 28 ASCII bytes at byte 32 and needs 48 workspace words.
`ws_upgrade` publishes a 129-byte HTTP 101 response at byte 256 and needs 97
workspace words. Both use outgoing `status/start/count` metadata. `_range`
variants borrow the original HTTP input buffer without extracting another copy
of the key.

`websocket-http.gs` consumes the existing `http.gs` field descriptors. It checks
GET/HTTP 1.1, Host, Upgrade and Connection tokens, a single nonce field and
version 13. Unsupported versions receive an HTTP 426 response advertising
version 13. This is an adapter over the canonical parser, not another HTTP
parser.

## Native worker and WebAssembly ABI

The standalone u32 region request header contains little-endian 64-bit words:
owned word count, borrowed word count, then scalar arguments in source order.
Owned u32 storage and borrowed u32 storage follow. `zeroOwned` executables omit
the owned input bytes and initialize that arena themselves. The accept utility
uses this form and emits only its ASCII token.

The worker uses the existing resident response-framing ABI, unchanged. Its
`websocket_endpoint` arguments after the two regions are
`n,operation,role,opcode,fin,key`. Operations are 0 upgrade, 1 receive, 2 stateful
send, 3 accept token, 4 frame, 5 transport EOF and 6 example direct echo/control
reply. Receive and send contexts remain separate arenas per connection.

For WebAssembly, each region argument is a pair of word count and byte base;
scalar integer arguments are i64. The module imports only `env.memory`. Runtime
memory admission checks region extents, ownership and overlap before mutation.
The portable module does not open browser or OS sockets: its host supplies
transport bytes and consumes events or encoded frames.

## Evidence and current integration boundary

The tests execute the GS semantic evaluator, WebAssembly, isolated one-shot
ELFs, persistent region workers and the real socket service. They cover all
single split boundaries of representative short/extended frames, interleaved
controls, fragmented Unicode, independent strict UTF-8 and SHA-1 references,
malformed protocol input, exact capacities, 65,536-byte frames, output-boundary
checks, direct borrowed spans and deterministic artifact reproduction.

Real TCP tests use the standard WebSocket client, concurrent connections,
coalesced upgrade/frame input and fragmented network writes. They inspect the
live worker executable and process mappings, and exercise close handshakes,
application admission, handshake timeouts and independent established-connection
idle behavior. The activation listener is outside the protocol implementation.

This is the base WebSocket protocol component and a native application entry,
not a completed GreenChat deployment. The example is an echo application.
No extension or subprotocol is negotiated by its default handshake. TLS and
application-specific authentication, persistence, routing and higher-level
message protocols belong to their corresponding integrations. Production
GreenChat services and data are not modified by these tests or by the builder.

Protocol references: RFC 6455 (WebSocket), RFC 3629 (UTF-8), RFC 3174 (SHA-1
algorithm used by the mandated handshake calculation). The verification
receipts and tests describe the exercised behavior; they do not assert
exhaustive protocol certification or invulnerability.
