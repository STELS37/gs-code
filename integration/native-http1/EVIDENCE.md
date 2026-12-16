# Native HTTP/1 development evidence

Recorded on DE3, 16 December 2026, against `/srv/projects/gs-code`.
Base HEAD before this workstream: `d432941a9f164165a8eb93fd85bcb8dfbeafbbf4`.

## Delivered implementation

Three new GS modules provide HTTP request/head framing, chunked decoding,
borrowed header selection, response encoding, strict Unicode ingress and a
single-executable HTTP-to-JSON composition. Unicode and JSON logic are reused
from the existing shared `src/selfhost/utf8.gs` and `src/selfhost/json.gs`.
Those shared files and the shared compiler were not edited by this workstream.

The nine executable targets were compiled, independently replayed and launched
on Linux x86-64. `readelf -l` found no INTERP or DYNAMIC program segment in any
published image. Native tests execute with an empty process environment.

| Target | Image bytes |
| --- | ---: |
| http1_head | 36,881 |
| http1_request | 75,757 |
| http1_chunk_decode | 45,376 |
| http1_header | 47,887 |
| http1_text_body | 90,934 |
| http1_json | 120,035 |
| http1_utf16le | 93,268 |
| http1_response | 31,314 |
| http1_response_wire | 31,380 |
| Total | 572,832 |

All executable verification receipts report `reproduced`. This is deterministic
replay evidence, not a claim of a formal theorem for all HTTP inputs.

## Source identity

Combined source SHA-256:
`93039e69f57e13e674cab3c90e6dbfbc335214e11da913ff993419548f3808a0`

Semantic identity:
`071ab364e936b41e7a310d08d9ace259a5d8fd61eba5b6cefb96405619c911fc`

Individual source SHA-256 identities, in build order:

```text
src/stdlib/http1.gs
c6f2ea856c636978bba5aff7d69b9f5e64d02578dc3783c7f5fdbcf811e8ae14
src/selfhost/utf8.gs
0540411a891eb822b85e3b0a0b0cbbccfa8834af47dac9ab46d3580835bd5534
src/stdlib/http1-text.gs
22d50bff35f9c1aa1e91dc66fa4b3d91d3988057fb1cee65c0b86ff60945abfc
src/selfhost/json.gs
581900bca726250b81a163ce4df1a6900502681012e8319e76773c36430c3577
src/stdlib/http1-json.gs
ba3dbac99d71eec107ad96c02491112695795990acfdd82abc7ef50df620be61
```

The compiler and the two shared GS dependencies belong to the concurrent
combined working tree and include changes beyond the base commit. The additive
HTTP change alone is therefore not a claim that an untouched base checkout can
reproduce these artifacts. The published images themselves are self-contained;
the builder records source identity and individual executable receipts.

## Completed focused checks

```sh
node --test --test-concurrency=1 test/native-http1.test.mjs
```

Result: 25 tests passed, 0 failed, 0 skipped. The final focused run included
the single-executable HTTP/JSON composition and completed in approximately
21.2 seconds on this shared host. This is a validation duration, not a speed
comparison against another language.

The independent current shared JSON suite was also executed: 15 tests passed,
0 failed. It exercises the structural tape, codecs and incremental JSON parser.
The separate `feat/gs-native-json-20261216` branch was left intact; this work
uses the shared packed-byte parser rather than introducing its second grammar.

The HTTP suite includes 32 generated valid requests checked against Node's
independent HTTP parser, 192 deterministic wire mutations, every truncation of
selected fixed-length and chunked messages, UTF-8 sequence splits across HTTP
chunks, large length boundaries, binary data, JSON lexeme retention and
native/evaluator/WASM parity. Existing borrowed regions remain unchanged.

A separate loopback transport check sent the published GS-generated response
bytes to Python's independent standard-library `http.client`. All six cases
passed: ordinary 200, binary 404, HEAD with representation length 4294967295,
204, 304 with representation length 65537, and 205. Python supplied only the
TCP test fixture and independent client, not response construction. Results
are saved in `response-client-evidence.json` beside the release evidence.

The eight-file related regression completed with **160 passed, 0 failed,
0 skipped** in approximately 221.5 seconds. It includes the original 23 HTTP
tests and unchanged JSON, Unicode, region, stream, record and source-compiler
suites. After compact-arena admission was added, the final **25-test HTTP suite
was rerun and passed**. The eight other executable images are byte-identical
to the earlier bundle; only the combined HTTP/JSON image changed. The final
suite includes exact arena boundaries and a 131075-byte JSON string body using
32833 output words rather than a node reservation for every source byte.

## Reproduction artifacts

Development bundle:
`/srv/worktrees/gs-code/native-http1-claim-20261216/release-93039e69f57e/`

This directory contains nine executables, their nine full verification receipts
and the final manifest. `release-evidence.json` in the parent records individual
image hashes, source hashes and static ELF checks. Test scratch directories
are removed by the test harness.

The related eight-file regression command and its completed result are recorded
in `combined-regression.json` and `combined-regression.tap` in the same parent.
This is scoped testing, not the entire repository suite. No production route,
service, deployment pointer, remote Git branch or other agent's working copy
was changed by publishing this bundle.
