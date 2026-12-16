# Native password derivation and PostgreSQL authentication

The authentication implementation is GS source, not a JavaScript wrapper around host cryptography. `src/stdlib/pbkdf2.gs` derives keys with PBKDF2-HMAC-SHA-256. `src/stdlib/scram.gs` implements the SCRAM-SHA-256 and SCRAM-SHA-256-PLUS client exchange. `src/stdlib/postgres-scram.gs` composes that exchange with the native PostgreSQL protocol: mechanism negotiation, authentication framing, channel-binding selection and confirmation of `AuthenticationOk`.

The source composes the existing `src/selfhost/sha256.gs`, `src/stdlib/wire.gs` and `src/stdlib/postgres.gs` implementations. It does not add a second SHA implementation, transport runtime or database driver framework. The standalone Linux x86-64 projections execute without Node.js, a dynamic linker or libc. The current build adapter uses the existing JavaScript bootstrap compiler; the live integration fixture uses Node.js for socket/TLS transport and independent observations. Those development-time dependencies are distinct from the generated authentication machine code.

## Build and reproduce

From the repository root:

```sh
node scripts/build-native-scram.mjs build/native-scram
node scripts/build-native-scram.mjs --check
node scripts/build-native-scram.mjs --check --scalar
node --test --test-concurrency=2 \
  test/native-authentication-modules.test.mjs \
  test/native-pbkdf2.test.mjs \
  test/native-scram.test.mjs \
  test/native-postgres-scram.test.mjs \
  test/native-scram-postgres.test.mjs \
  test/native-scram-wasm.test.mjs
```

The builder produces nine Linux executable entries, `native-authentication.wasm` and `manifest.json`. Each artifact is replayed through the existing native executable verifier. The manifest records the source semantic identities and the resulting image identities. `--scalar` selects the existing scalar crypto projection. `--check` creates a temporary output directory and removes it when finished.

| Entry | Purpose |
| --- | --- |
| `pbkdf2_sha256` | Derive an arbitrary positive number of key bytes. |
| `scram_begin` | Construct the GS2 header and client-first message. |
| `scram_continue` | Check server-first, derive keys and construct client proof. |
| `scram_finish` | Verify server-final and erase the authentication state. |
| `scram_continue_range` | Continue directly from a borrowed message window. |
| `scram_finish_range` | Verify directly from a borrowed message window. |
| `pg_scram_step` | Process one complete PostgreSQL authentication frame. |
| `pg_scram_step_range` | Process a PostgreSQL frame inside a borrowed buffer. |
| `native_scram_login` | Build the example GS application entry. |

## Canonical module loading

`src/stdlib/authentication-modules.mjs` declares the source dependency graph in the existing module registry. `selfhostSourcePaths`, `readSelfhostSource` and `readRegisteredNativeSource` resolve every dependency once, in source order. The build adapter uses that same graph instead of maintaining its own concatenation routine. The ordinary `native-linux` and `native-linux-check` CLI commands therefore accept the SCRAM module, PostgreSQL authentication module or example source directly, together with their usual region-options file. Their images and verification receipts match the dedicated builder byte for byte.

The registration adds no parallel compiler, generated JavaScript implementation or extra runtime requirement. Plain unregistered GS source retains the existing standalone-file behavior. `test/native-authentication-modules.test.mjs` covers graph identity, duplicate-free closure, the ordinary CLI, the example, missing dependencies and cycle diagnostics.

## Packed regions and executable transport

Byte strings use the existing packed little-endian `u32` region representation. Length arguments count bytes, while `ints_len` counts words. PostgreSQL packet fields are encoded in network byte order by `postgres.gs`; this does not change the memory representation of GS regions.

The executable harness uses the existing region ABI. Its input starts with little-endian 64-bit word counts for all region arguments, followed by little-endian signed 64-bit scalar arguments, followed by the packed region payloads. Regions and scalars each retain their declaration order. SCRAM entries read and return the entire first, caller-owned state region. The PBKDF2 executable uses a zero-initialized owned region and returns only the published derived-key span. The tests construct this ABI independently and execute the files with an empty `PATH`.

Normal GS composition calls the functions directly; the executable harness is a reproducible projection and integration boundary, not a required process-per-message architecture.

## Portable WebAssembly projection

`compileScramWasm` uses the existing record-buffer compiler on the same GS source graph and exports all nine authentication entries in one module. Its only import is `env.memory`. It does not call host cryptography, JavaScript authentication functions, WASI or a native library. The current module is 69,943 bytes; its exact size and SHA-256 identity are recorded in the build manifest.

Each region argument is represented by an `i32` word count followed by its `i32` byte base; all region pairs precede the scalar `i64` arguments. The first region is owned state, and the remaining regions are borrowed. The caller supplies the linear memory. The generated entry admission checks extents, scalar domains and overlap before execution, so invalid admitted layouts trap before modifying the state. Protocol-level invalid messages within a valid memory layout return the same cleared failure states as the Linux projection.

The portable suite checks 91 independent PBKDF2 cases, the full RFC 7677 exchange, PLUS bindings, interleaved sessions, relocated state, borrowed payload windows, PostgreSQL negotiation, the GS example, and complete preservation of memory outside the owned region. These are execution checks in the WebAssembly engine, not a claim that browser socket or TLS integration has been implemented by this component.

## PBKDF2

```text
pbkdf2_words(passwordBytes, saltBytes, length) -> words
pbkdf2_sha256(s, password, passwordBytes, salt, saltBytes,
              iterations, length) -> state
```

`pbkdf2_words` computes the required owned-region extent. Password and salt are borrowed byte regions and may contain zero bytes; empty passwords and salts are represented by zero byte counts. The requested iteration count and derived-key length are explicit arguments.

Output starts at word 224, byte 896. Header words 0, 1 and 2 contain status, output byte offset and output byte count. Status 1 means success, 2 invalid arguments and 3 insufficient capacity. Successful publication erases the SHA workspace, cached keyed states, password and salt copies, intermediate block values, unused tail and output padding. Failure clears the entire supplied state before publishing its status.

The implementation computes the keyed HMAC prefix states once and reuses them across PBKDF2 rounds. Block counters use the protocol's big-endian four-byte encoding. Tests cover salt padding boundaries, passwords longer than the HMAC block, embedded zero bytes, empty inputs and multi-block derived keys.

`pbkdf2_compute` is the internal composition entry that operates inside an existing workspace. SCRAM uses it and erases the intermediate key material at its own public boundary.

## SCRAM state machine

```text
scram_begin(s, user, userBytes, nonce, nonceBytes,
            channelType, typeBytes, channel, channelBytes, flag)
scram_continue(s, password, passwordBytes, input, n, maxIterations)
scram_finish(s, input, n)
scram_continue_range(s, password, passwordBytes, input, base, n, maxIterations)
scram_finish_range(s, input, base, n)
```

The state header has four words:

| Word | Meaning |
| --- | --- |
| 0 | Operation status. |
| 1 | Published message byte offset. |
| 2 | Published message byte count. |
| 3 | Session phase. |

Phase 1 is client-first, phase 2 is client proof ready, phase 3 is server signature verified and phase 4 is a failed session. The minimum structural state is 288 words; message and workspace capacity is additional and depends on the actual username, nonce, password, salt, server attributes and channel binding. The tests use explicit caller-owned capacities rather than an implicit heap allocation.

Status 1 denotes success; 2 malformed input or geometry; 3 insufficient capacity; 4 an invalid state transition; 5 a server nonce mismatch; 6 a server iteration count exceeding the caller's budget; 7 a server authentication error; and 8 a server signature mismatch.

The caller supplies prepared username and password bytes. This layer validates username UTF-8 and applies SCRAM escaping, but does not implement SASLprep or choose a credential-normalization policy. PostgreSQL interoperability includes a password already prepared to the same bytes as the server's stored credential. A transport or credential layer can perform its corresponding preparation before calling GS.

The nonce is supplied by the connection owner. `flag` selects the GS2 representation: 0 for `n,,`, 1 for `y,,`, or 2 for `p=<channelType>,,`. The channel-binding bytes are supplied by the actual transport connection. The SCRAM core is independent of a particular TLS implementation.

Server attributes are parsed in protocol order. Duplicate attributes, unsupported mandatory extensions, malformed UTF-8, noncanonical base64 and ambiguous iteration encodings produce a failure state. Unknown optional attributes remain in the exact authenticated transcript. The server nonce is checked against the complete client nonce and must extend it. The server-provided iteration count is compared with `maxIterations` before key derivation.

The client proof and expected server signature are derived from the exact transcript. At the client-proof boundary, the state retains only the outgoing message, expected server signature and minimal phase metadata; password copies, salted password, client key, stored key and temporary hash state are erased. Server-final compares all 32 signature bytes before deciding the result. Successful completion and every public failure erase the remaining secrets. These checks establish the implemented behavior; they are not a claim of a complete side-channel audit of the compiler or machine-code execution environment.

The `_range` entries validate `base` and `n` against the borrowed input extent before parsing. Bytes outside that window do not enter UTF-8 validation or the authenticated transcript. The zero-based entries call the same implementation with `base = 0`.

## PostgreSQL composition

```text
pg_scram_step(s, input, n, user, userBytes, nonce, nonceBytes,
              channelType, typeBytes, channel, channelBytes,
              password, passwordBytes, maxIterations, bindingMode)
pg_scram_step_range(s, input, base, n, user, userBytes, nonce, nonceBytes,
                    channelType, typeBytes, channel, channelBytes,
                    password, passwordBytes, maxIterations, bindingMode)
pg_scram_reset(s)
```

The PostgreSQL entry consumes one complete backend frame and produces a complete frontend `PasswordMessage` where a response is needed. It parses the advertised SASL mechanisms, selects SCRAM-SHA-256 or SCRAM-SHA-256-PLUS, checks phase order, verifies the server signature, and finally processes `AuthenticationOk`. Authentication packets are framed in GS. The outgoing PostgreSQL header is prepended into cleared scratch space without copying the original SCRAM message or proof.

`bindingMode` is a caller-selected connection preference: 0 disables channel binding, 1 prefers PLUS when connection binding is available, and 2 requires PLUS. The PostgreSQL binding type is `tls-server-end-point`. When binding is available but the advertised mechanism list contains only regular SCRAM, preference mode uses the GS2 `y` flag so the server can detect a stripped PLUS advertisement. Status 9 reports that no offered mechanism satisfies the selected mode, or that another authentication method was requested.

A verified server signature gives phase 3. Only the subsequent valid `AuthenticationOk` produces phase 5. `native_scram_authenticated` in the example checks phase 5; sending a client proof alone does not establish a logged-in connection. Replayed, reordered and premature acknowledgement messages fail. `pg_scram_reset` explicitly erases a session for reuse.

### Direct connection to the native streaming receiver

`pg_receive` in `postgres.gs` accepts arbitrary transport fragments. Once its status is 1, its header words 1 and 2 identify the complete frame inside the receiver region. Pass that entire receiver region as the borrowed `input` to `pg_scram_step_range`, using those header values as `base` and `n`. The authentication state and receiver region are distinct arguments. No JavaScript string conversion, packet extraction or second parsing runtime is involved.

The test feeds fragments across every authentication phase and appends a second pipelined frame to the final fragment. It checks the receiver's consumed-byte count and passes the retained frame directly into the native authentication entry. Results match the zero-based complete-frame path byte for byte.

`examples/native-scram.gs` is a GS application entry composing these APIs. Its only static byte literal is the binding-type name. Credentials, nonce, channel-binding data, iteration budget and mode remain arguments.

## Evidence and boundaries

The PBKDF2 suite includes 168 native comparisons with the independent OpenSSL-backed oracle in Node.js. The SCRAM suite reproduces the published RFC 7677 exchange exactly and includes 39 complete independently calculated exchanges, scalar/accelerated equality, mathematical-model/native equality, malformed messages, all server-signature byte positions, state cleanup, bounded windows and state-transition checks.

`test/native-scram-postgres.test.mjs` creates its own disposable PostgreSQL cluster on a dynamically selected loopback port. It verifies TLS certificates, obtains binding bytes from the actual peer certificate, and executes SQL after authentication. The fixture covers 11 successful sessions and 5 negative scenarios, including wrong credentials, wrong channel binding, unavailable required PLUS, iteration budget and mechanism stripping. It stops and deletes its cluster. It does not read or modify production database configuration, data directories or credentials.

The live fixture requires locally available PostgreSQL binaries and OpenSSL. `GS_TEST_POSTGRES_BINDIR` selects the binary directory; otherwise `pg_config` is used. The test reports a skip when these optional interoperability facilities are absent. The native algorithm and protocol suites run independently of a PostgreSQL installation.

The GS verifier proves the declared caller-owned region extent contracts. Protocol and cryptographic correctness are additionally checked by published vectors, independent implementations and live interoperability; those observations are not represented as a general formal security proof. This component does not complete the project's full self-compilation, TLS implementation, credential preparation or production application migration.

## Protocol references

- RFC 8018, section 5.2: PBKDF2.
- RFC 5802: SCRAM exchange and message grammar.
- RFC 7677, section 3: SCRAM-SHA-256 example and mechanism definition.
- RFC 4422, section 3.1: SASL mechanism-name syntax.
- PostgreSQL 17 documentation, SASL Authentication and Message Formats.
