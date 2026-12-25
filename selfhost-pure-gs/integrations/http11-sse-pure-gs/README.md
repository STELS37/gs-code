# Pure-GS Zero-Libc HTTP/1.1 (RFC 9112) Parser/Serializer & SSE Decoder Gate

Standalone deterministic zero-libc ELF64 subsystem under `selfhost-pure-gs/integrations/http11-sse-pure-gs/`.
Pure `iterate(...)` loops (zero recursion) and single-use linear `s:ints` passing per `docs/PURE_GS_LINEAR_INTS_GUIDE.md`.

## Artifacts

- `http11_sse_pure_gs_gate.gs` — Pure-GS implementation and 32-check fail-closed self-gate
- `http11_sse_pure_gs_gate.elf` — static zero-libc ELF64 (`273,978 B`, `DET=true`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`)
- `SHA256SUMS` — SHA-256 checksums for source, binary, and README

## Build

```sh
gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/http11-sse-pure-gs/http11_sse_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/http11-sse-pure-gs/http11_sse_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## Coverage (32/32 PASS under `env -i PATH=""`)

- **Checks 1–10 (HTTP/1.1 positive):** `GET` request-line & headers, `POST` with `Content-Length` body, `200 OK` response, lowercase header canonicalization & lookup, `GET` serialization roundtrip, chunked TE decode (multi-chunk, hex uppercase + chunk extension), chunked encode/decode roundtrip, `204 No Content`, duplicate non-CL header.
- **Checks 11–20 (HTTP/1.1 negative / fail-closed):** CL+TE request smuggling (`err=11`), duplicate `Content-Length` same/different (`err=12`), bare LF CRLF injection (`err=8`), NUL byte injection (`err=9`), `obs-fold` continuation (`err=10`), oversized header > 512 B (`err=14`), oversized body CL > 256 B (`err=15`), bad chunk hex / truncated chunk (`err=16`/`17`), unsupported version / missing CRLFCRLF (`err=5`/`1`).
- **Checks 21–28 (SSE positive):** simple `data:` dispatch, multiline `data:` concatenation, `event:`/`id:`/`retry:` fields, comment lines ignored, CRLF line endings, back-to-back events, valid 2/3/4-byte UTF-8, empty `data:` & single leading space stripping.
- **Checks 29–32 (SSE negative / fail-closed):** truncated UTF-8 (`err=2`), overlong/surrogate/lone-continuation UTF-8 (`err=2`), bare CR (`err=3`), NUL byte (`err=4`) and non-digit `retry:` (`err=5`).

## Region Summary ABI (`s[7936..7943]`)

- `s[7936]` = `overall_ok` (`1`)
- `s[7937]` = `passed` (`32`)
- `s[7938]` = `total` (`32`)
- `s[7939]` = `first_fail` (`0`)
- `s[7940]` = `http_ok` (`1`)
- `s[7941]` = `sse_ok` (`1`)
- `s[7942]` = `spec_rev` (`9112`)
- `s[7943]` = `magic` (`1213486131` = `0x48545333`)
- `s[7944..7975]` = per-check `PASS(1)/FAIL(0)` flags (`1..32`)

2-run stdout SHA-256 parity (`env -i PATH=""`, 8192-word zeroed region with 32-byte header): `81dc8b2221e1e853e9f7cdae20305340b743799a1b12c53da52b90280c9d4b23` (`32,768 B`).
