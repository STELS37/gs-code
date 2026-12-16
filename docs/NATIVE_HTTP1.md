# GS HTTP/1 protocol kernels

## Architecture

`src/stdlib/http1.gs` owns HTTP/1 request framing, chunked decoding, borrowed
header selection and response encoding. `http1-text.gs` composes this framing
with the existing `src/selfhost/utf8.gs` state machine. `http1-json.gs` composes
it with the existing `src/selfhost/json.gs` structural tape. Neither shared
module is copied or modified by this workstream.

The implementation is GS source compiled through the existing record backend,
Linux executable envelope and independent executable verifier. It introduces
no HTTP-specific machine-code emitter, alternate JSON grammar or runtime host
parser. All nine executable targets run without Node, libc or a dynamic linker.
The builder and test harness still use the JavaScript stage-0 compiler.

The protocol reference is RFC 9112, especially sections 2 through 7, together
with the response-body and Content-Length semantics in RFC 9110. These kernels
handle message boundaries and representation conversion. Socket scheduling,
TLS, URI/authority interpretation, authentication, content-coding decompression
and application routing remain separate components. This is not a claim of a
complete HTTP server or a production application migration.

## Build and verification

```sh
node --test --test-concurrency=1 test/native-http1.test.mjs
node integration/native-http1/build.mjs /absolute/path/to/new-output-directory
```

The source set is explicitly listed in `sourceFiles` in the builder. All
sources are joined by one newline, compiled and hashed. Every image is replayed
against its GS program before publication. `reproduced` means deterministic
machine-code reproduction, complemented by behavioral tests; it does not mean
that every possible protocol input has a mathematical correctness proof.

Publication writes a fresh directory, executable images, individual full
verification receipts and finally `manifest.json`. Files and the directory
are fsynced. An existing destination is left intact. The final manifest is the
completion marker. No active service, deployment pointer or application release
is changed by this development builder.

## Common executable transport

The existing region transport is used unchanged. Input consists of signed
64-bit little-endian region lengths, then signed 64-bit scalar arguments in
signature order, then the borrowed regions. Boolean scalars are 0 or 1. The
first region is the owned output arena: only its capacity is sent, not its
initial contents. The GS implementation also initializes that arena, preserving
identical behavior when directly called with reused memory.

For the eight ordinary targets a region element is a little-endian u32. Input
HTTP/body/key bytes are packed four per element, least-significant byte first.
Explicit byte lengths exclude final padding. A full result is four times the
arena capacity in bytes. `http1_json` instead uses the existing `safe64` record
format described below.

The executable transport reports truncated frames with process exit 2 and
invalid geometry/admission with exit 3. Full-record targets return process exit
0 for a completely processed frame even when the result reports malformed
HTTP. Both levels have distinct meanings. The compact wire targets emit no
payload and exit 3 when the GS result is not successful.

`n`, `keyBytes`, `occurrence` and `headerBytes` use the unsigned 32-bit semantic
coordinate domain; the transport separately checks actual memory geometry.
These are byte counts, not UTF-16 positions. This implementation consumes one
framed invocation. It does not persist a partial HTTP state between invocations.

## Request and chunk entries

```text
http1_head(s:ints, input:ints, n:int) -> ints
http1_request(s:ints, input:ints, n:int) -> ints
http1_chunk_decode(s:ints, input:ints, n:int) -> ints
```

Input header: `(output_words, input_words, n)`, then packed input. The minimum
arena is 48 words. Decoded body bytes start at word 48, byte offset 192.
For a known body of `B` bytes, `48 + ceil(B/4)` words suffice. Using the complete
wire length for `B` is a conservative allocation without a prior header pass.

The stable public header occupies words 0 through 15:

| Word | Meaning |
| --- | --- |
| 0 | Status |
| 1 | Consumed wire bytes, ending at the first message boundary |
| 2 | Header-end byte offset |
| 3 | Decoded body byte count |
| 4, 5 | Method offset and length in the borrowed input |
| 6, 7 | Request-target offset and length in the borrowed input |
| 8 | HTTP minor version: 0 or 1 |
| 9, 10 | Header and trailer counts |
| 11, 12 | Content-Length present flag and exact value |
| 13 | Transfer-Encoding present flag |
| 14 | Error byte position |
| 15 | Host field count |

Status 1 is complete, 2 malformed, 3 incomplete, 4 unsupported transfer coding,
5 insufficient workspace and 6 numeric representation overflow. Failed request
and chunk results have consumed count zero, body count zero and cleared body
storage. Diagnostic header fields can describe the already inspected prefix.

`http1_head` finishes at the header terminator without requiring the body.
`http1_request` additionally extracts a fixed-length body or decodes chunked
content. No length/framing field means a zero-length request body. Following
pipelined messages are not consumed. `http1_chunk_decode` accepts a chunk stream
without an HTTP head and includes the final trailers in its consumed count.

Content-Length lists and repeated fields are combined only when every exact
value agrees. Length parsing detects overflow rather than wrapping. Transfer
codings are interpreted in wire order; final chunked framing occurs once.
An unsupported preceding coding is reported rather than presented as decoded
application content. Ambiguous Content-Length plus Transfer-Encoding does not
produce a successful request.

Chunk extensions are parsed as token or quoted-string syntax. The decoder
retains binary bytes, validates terminators and trailers, and separates trailer
fields from already established framing. Method and header names use token
syntax; request targets are retained rather than normalized. HTTP/1.1 Host
presence/duplication is checked, but authority syntax belongs to routing.

## Borrowed header selection

```text
http1_header(s, input, key, n, keyBytes, occurrence) -> ints
```

Input header: `(output_words, input_words, key_words, n, keyBytes, occurrence)`.
The complete head is validated before selection. `occurrence` is zero-based;
repeated fields remain distinct. Names compare case-insensitively, not by a
collision-prone hash. Outer SP/TAB is trimmed, internal bytes are preserved.

Words 40 through 43 contain `(matching_fields, value_offset, value_bytes,
found)`. The selected span refers directly to the original input. A missing
field is a successful head with `found=0`, distinct from malformed HTTP. No
body or header value is copied by this entry.

## Response generation

```text
http1_response(s, body, headers, n, headerBytes, status, head, connect) -> ints
```

Header: `(output_words, body_words, headers_words, n, headerBytes, status,
head, connect)`, followed by the two borrowed regions. Caller headers are
complete CRLF-terminated field lines, without a final empty line. The encoder
supplies the status line, framing header and final terminator. The reason
phrase is empty. Content-Length is generated from the exact declared body
length, so caller-supplied Content-Length or Transfer-Encoding does not create
an alternative boundary.

Response word 1 is byte offset 192, word 2 is the generated head length, word 3
is total output length and word 12 is representation length. The payload starts
at word 48. `http1_response_wire` is the same GS entry with the existing
`outputSpan` projection: stdout contains only the actual HTTP response bytes.

HEAD and 304 responses suppress body bytes while retaining the representation
length. Informational responses, 204 and successful CONNECT responses omit
both body and Content-Length. A 205 response has an empty body. Validation and
workspace admission happen before successful wire publication; failures clear
partial output. Status values are in the HTTP range 100 through 599.

## Strict text ingress

```text
http1_text_body(s, input, n) -> ints
http1_utf16le(s, input, n) -> ints
```

Both entries share request framing and the existing GS Unicode decoder. For a
decoded body length `B`, capacity `48 + B + ceil(B/4)` words provides disjoint
packed-input and UTF-16 output space. The packed temporary tail is cleared when
the result is finalized. A Unicode sequence split between HTTP chunks remains
one logical sequence. NUL and BOM remain data; no replacement character or
normalization is inserted.

For `http1_text_body`, words 0 through 5 retain the Unicode header: status,
start word, UTF-16 unit count, pending count, scalar and minimum. Output units
start at word 48, one per u32. Word 26 is the relative body position for a
Unicode error. Words 32 through 47 retain the original HTTP public header.
Status 7 identifies malformed UTF-8; HTTP status meanings 2 through 6 remain
unchanged. Failure publishes no units and clears the payload.

`http1_utf16le` packs these same units into UTF-16LE. Its compact projection
writes only those bytes, without adding a BOM. This supports native text
consumers without a JavaScript string conversion.

## One-executable HTTP to JSON ingress

```text
http1_json(s, input, n) -> ints
```

This entry composes the same HTTP engine with `selfhost/json.gs`, not with the
separate experimental UTF-16 JSON branch. JSON parsing consumes bytes from the
decoded body directly through the shared `json_accept_byte` transition engine.

Its physical region format is **safe64**, eight-byte signed little-endian
integers. Each borrowed input element still contains four packed bytes as a
nonnegative u32 value, now stored in an eight-byte element. This preserves both
the HTTP packed words and JSON tape's negative sentinels without conversion or
loss of number spelling. Input header remains `(output_words, input_words,n)`.
Output is eight times the arena capacity in bytes.

For body length `B`, a conservative capacity is:

```text
max(64 + ceil(B/4), 32 + 10*(B+1) + ceil(B/4))
```

The JSON tape and retained input occupy disjoint parts of this single arena.
The formula above is a safe default, not a mandatory reservation per source
byte. A caller can provide a smaller arena based on actual node capacity:
`max(64, 42 + 10*N) + ceil(B/4)` words admit `N` JSON nodes. Each shared byte
transition allocates at most one node; an unpublished node-width spill area
protects retained input while capacity is checked. Overlapping body relocation
copies backwards. A large single string therefore needs packed source storage
and one tape node, not one node reservation for every character. The wide record
ABI still favors exact composition over minimum physical element width.

Words 0 through 14 and nodes starting at word 16 follow the existing JSON tape
ABI. Word 15 gives the start of the retained packed body. The final 16 arena
words preserve the HTTP public header. Node spans refer to decoded body bytes,
not original chunk framing. Duplicate keys and exact number lexemes survive;
no binary64 number conversion or host object materialization occurs.

Status 1 is accepted JSON, 2 malformed JSON/UTF-8, 3 insufficient JSON workspace
and 4 HTTP framing failure. The archived HTTP status distinguishes incomplete
input from malformed framing. Failed results have zero published nodes and a
cleared tape/body area. Successful results preserve the body for navigation and
clear unused space between the tape and retained bytes.

## Validation coverage

`test/native-http1.test.mjs` exercises GS evaluation, standalone ELF execution
and portable WASM for representative entries, plus an independent Node HTTP
parser for generated valid requests. It covers every truncation of selected
messages, fixed-length/chunked pipeline boundaries, binary lanes, arithmetic
boundaries, duplicate fields, malformed syntax, UTF-8 boundaries, response
semantics, borrowed memory preservation, deterministic image replay and
publication identity. The JSON composition is compared with the shared parser
and retains malformed-input failure atomicity.

See `integration/native-http1/EVIDENCE.md` for the measured development run and
working-tree dependency identities. These tests are scoped evidence, not a
claim that the entire project or production applications have been migrated.
