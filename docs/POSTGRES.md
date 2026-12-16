# Native PostgreSQL protocol in GS

`src/stdlib/postgres.gs` owns PostgreSQL v3 request construction, backend message decoding, and incremental packet reception. It composes with the existing GS region compiler; no PostgreSQL client package, JavaScript protocol implementation, C library, or external parser is linked into the generated executables.

The current bootstrap command runs in Node.js. Its output is freestanding Linux x86-64 ELF machine code. Socket lifecycle, TLS, connection pooling, and application-specific database policies remain separate from this protocol module. The live integration fixture uses a host Unix socket to exercise the actual generated GS code against a temporary PostgreSQL instance. This is evidence for native protocol/authentication interoperability, not a claim that a complete production database driver or every application has been migrated.

## Build and verification

```sh
node scripts/build-native-postgres.mjs build/native-postgres
node --test test/native-postgres.test.mjs test/native-postgres-integration.test.mjs
```

The build produces `postgres-encode.elf`, `postgres-decode.elf`, `postgres-receive.elf`, `postgres-example.elf`, and `postgres.json`. The receipt records source hashes, image hashes, native lowering evidence, entry layout, and runtime dependencies. Each image is independently replay-verified before publication to the requested directory. Builds write no generated files into `src/`.

The standard library kernels execute with an empty `PATH`. Their entry runtime needs Linux system calls, not an interpreter, a dynamic linker, libc, a package manager, or Node.js. The checked native entry shell and its existing isolation mechanism are reused rather than creating a PostgreSQL-specific executable loader.

The live test discovers PostgreSQL tools through `pg_config --bindir`, with `PG_BINDIR` available for explicit selection. It initializes a unique temporary cluster, listens on a private Unix socket with TCP listeners disabled, and removes the cluster after shutdown. It does not read production database credentials or connect to production databases. The optional SCRAM subtest is reported as skipped when the companion authentication builder is absent; when present, its assertions are part of the test result.

## Region and byte representation

GS `ints` regions are packed as little-endian unsigned 32-bit words. PostgreSQL message fields themselves use network byte order. A separate byte count distinguishes actual input from padding in the last packed word.

The first 32 words of an owned state region form a header. Payload storage starts at byte 128. Public operations preserve `ints_len(s)`; these contracts are checked by the native proof engine. That proof covers region extent preservation, not every protocol or database property. Byte-level reference cases, mutation tests, native/model differential execution, and real server exchanges cover the protocol behavior separately.

| Word | Meaning |
|---|---|
| 0 | Status: 0 incomplete, 1 complete, 2 malformed, 3 insufficient capacity, 4 invalid geometry/state. |
| 1, 2 | Published output byte start and length. |
| 3 | Bytes consumed. For decoding, this is one complete frame; for streaming, it is the count consumed from the current chunk. |
| 4, 5 | Message tag and complete frame byte length. |
| 7 | Message-specific detail: authentication code, transaction status, backend PID, or negotiated minor version. |
| 8, 9 | Borrowed backend payload start and length. |
| 11 | Number of decoded field descriptors. |
| 12 | An unknown message or authentication type was retained as opaque data. |

Other words are internal parser/receiver state. A malformed frame or exhausted descriptor/output capacity publishes no partial output or consumed frame. An incomplete frame is distinct from an invalid frame.

The ELF entry ABI groups **all region word counts first**, then all scalar words, then the contiguous region payloads. Header words are 64-bit little-endian; region payload words are 32-bit little-endian. The build receipt describes the exact order. `zeroOwned` entry points allocate and zero the first region, so its payload is omitted from stdin, while its capacity remains in the header.

## Request encoding

```text
pg_encode(s, input, meta, n, operation, arg) -> s
```

`input` borrows packed bytes, `n` is their actual byte count, and `meta` contains unpacked numeric metadata. `s` owns the result. `postgres-encode.elf` publishes only the encoded message bytes on success; protocol errors produce no message and an unsuccessful process status.

| Operation | Message | Input and metadata |
|---|---|---|
| 0 | Startup | Input contains `key\0value\0` pairs, without the final empty key. GS appends the final terminator. `arg` is the requested protocol minor version; 0 selects 3.0. |
| 1 | Query | SQL bytes without a terminating zero. |
| 2 | Parse | Input is statement-name bytes followed by SQL bytes. Metadata is `[nameBytes, ...parameterTypeOIDs]`. |
| 3 | Bind | See the parameter layout below. |
| 4 | Describe | Input is a name; `arg` is 83 for a statement or 80 for a portal. |
| 5 | Execute | Input is the portal name. `arg` is the row limit; 0 requests all rows. |
| 6, 7, 8 | Sync, Flush, Terminate | Empty input. |
| 9 | Close | Input is a name; `arg` has the same statement/portal meanings as Describe. |
| 10 | PasswordMessage | String payload; the terminator is appended. |
| 11 | SASLInitialResponse | Input is mechanism bytes followed by the initial response. Metadata is `[mechanismBytes, responseBytes]`; `0xffffffff` denotes no initial response. |
| 12 | SASLResponse | Opaque response bytes. |
| 13, 14, 15 | CopyData, CopyDone, CopyFail | Binary bytes, empty input, or failure-reason string respectively. |
| 16, 17 | SSLRequest, GSSENCRequest | Empty input. These encode negotiation requests, not an implementation of TLS or GSS encryption. |
| 18 | CancelRequest | Input is the backend cancellation key; `arg` is its backend PID. |

The protocol-defined length and format fields are validated before publication. String-valued fields reject embedded zero bytes rather than accidentally starting another field. Binary values retain zero bytes. No implicit character conversion or SQL escaping is applied to parameter values.

### Bind layout

Input bytes:

```text
portal name | statement name | parameter 0 bytes | parameter 1 bytes | ...
```

Metadata words:

```text
portalBytes, statementBytes, parameterCount, resultFormatCount,
length0, format0, length1, format1, ...,
resultFormat0, resultFormat1, ...
```

A length of `0xffffffff` represents SQL NULL and consumes no input bytes. Length zero represents a real empty value. Format 0 means text and format 1 means binary. The names occupy exactly their declared byte spans, so they do not need terminators in the input. GS inserts the wire terminators.

The encoder always supplies an explicit format for each parameter. Result formats follow PostgreSQL's zero/one/per-column convention. Server-side type handling remains with PostgreSQL: the client does not silently reinterpret integers, text, or binary blobs.

## Backend decoding

```text
pg_decode(s, input, n, start) -> s
```

A successful decode consumes exactly one message at `start`. Trailing pipelined messages remain untouched. Prefixes shorter than the declared frame return incomplete status. Body decoders validate exact field consumption, length sentinels, terminators, counts, format codes, and transaction-state bytes.

Supported structured messages include DataRow, RowDescription, ParameterStatus, ErrorResponse, NoticeResponse, CommandComplete, Authentication, ReadyForQuery, BackendKeyData, NotificationResponse, ParameterDescription, COPY response formats, FunctionCallResponse, protocol negotiation, and the standard zero-body completion messages. CopyData and future unknown messages retain opaque body spans. Unknown message/authentication status is reported in header word 12; successful framing alone is not an authentication decision.

Descriptors occupy ten words each from word 32:

```text
kind, startByte, lengthBytes, nullOrTag,
tableOID, attributeNumber, typeOID, typeSize, typeModifier, format
```

Descriptor byte spans borrow the original input packet, including any nonzero `start` offset. A caller can therefore retain a packet once and address its fields without copying each string or binary value. The raw 16-bit/32-bit representations of signed metadata such as type size and type modifier are preserved; the familiar `-1` sentinels appear as `0xffff` and `0xffffffff`.

Kinds are 1 value, 2 column description, 3 parameter-status string, 4 error/notice field, 5 notification string, 6 SASL mechanism, 7 parameter-type OID, 8 cancellation key, 9 authentication challenge, 10 COPY column format, 11 command tag, and 12 unsupported protocol-option string. A value descriptor distinguishes SQL NULL through its null flag, not through its byte length.

## Incremental reception

```text
pg_receive_reset(s) -> s
pg_receive(s, chunk, n) -> s
```

The receiver retains one frame across arbitrary chunk boundaries. Its owned payload starts at byte 128. Header word 3 identifies how much of the latest chunk was used. Once a frame is complete, further calls consume zero bytes until reset; a transport can decode the frame, reset the receiver, and feed the unused part of the chunk.

Stored state is validated before resumption, including capacity, accumulated length, frame length, status, and publication geometry. This prevents a stale or corrupted state record from becoming an unchecked write cursor. A declared frame too large for the supplied capacity is reported before its body is copied.

The decoder remains separate from the receiver: a transport may already possess complete frames and use only `pg_decode`, while streaming transports can compose both. The existing region ownership model is maintained through explicit state-transition helpers, without retaining old mutated region versions.

## GS-owned application example

`examples/native-postgres.gs` defines `native_postgres_sum(s, phase, a, b)`. Its SQL, parameter types, signed binary parameter encoding, result format, and Parse/Bind/Execute/Sync requests are GS source. Phases 0 through 3 generate the four messages for `SELECT $1::int4 + $2::int4`.

`postgres-example.elf` is the compiled application kernel. Its header is `[stateWords, phase, a, b]`; `a` and `b` are signed 64-bit header words representing int4 values. No initial state payload is supplied. The live fixture sends its generated messages to PostgreSQL and reads the binary result using the GS decoder. This example demonstrates source composition and wire interoperability; it is not a replacement schema for an existing application.

## Authentication composition and observed coverage

The companion GS SCRAM module supplies client-first, client-final, and server-signature verification. PostgreSQL operations 11 and 12 carry those bytes, and authentication response descriptors supply the server's challenges. The live fixture compiles and invokes those GS kernels rather than implementing authentication in JavaScript.

The integration suite exercises correct authentication, incorrect-password rejection, a forged server verifier, clearing of authentication state, and a query under the authenticated role. The connection in that fixture uses a private Unix socket, so TLS channel binding is not part of that particular experiment.

Additional live workflows cover UTF-8, NULL and empty values, bytea, binary prepared parameters, quote-containing parameter values, statement reuse, portal suspension/resumption, pipelined queries, failed-transaction rollback, extended-query error recovery, split UTF-8 during COPY IN, COPY OUT, COPY cancellation with rollback, notifications, query cancellation using BackendKeyData, and connection reuse after cancellation.

The mutation/reference suite compares native and GS model results, checks byte-exact frontend messages, verifies every prefix split of representative backend messages, and rejects malformed lengths, restored receiver state, incomplete fields, and insufficient capacities. The test fixture's socket and process launching are host infrastructure; the protocol and authentication operations under examination are GS machine code.

## Protocol references

The implementation follows PostgreSQL's primary protocol documentation:

- [PostgreSQL 17 message formats](https://www.postgresql.org/docs/17/protocol-message-formats.html).
- [Current message formats](https://www.postgresql.org/docs/current/protocol-message-formats.html), including variable-length cancellation keys in newer protocol revisions.
- [Protocol message flow](https://www.postgresql.org/docs/current/protocol-flow.html).

Live compatibility in this implementation session was verified with PostgreSQL 17.12. Variable-length cancellation key formats are covered by byte-level cases separately; that does not imply a live test against every newer server or protocol minor version.
