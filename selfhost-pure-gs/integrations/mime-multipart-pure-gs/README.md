# mime-multipart-pure-gs

Standalone deterministic Pure-GS zero-libc subsystem for strict RFC 5322 header parsing, `multipart/*` boundary validation and splitting, filename path-traversal guards, RFC 2045 §6.7 `quoted-printable`, and strict canonical RFC 4648 Base64 decoding.

## Files

- `mime_multipart_pure_gs_gate.gs` — Pure-GS source (zero recursion, strict single-use linear `s:ints` passing, zero edits to `std/`).
- `mime_multipart_pure_gs_gate.elf` — Deterministic zero-libc ELF64 gate (`32,682` B, `INTERP=0 DYNAMIC=0 NEEDED=0`).
- `SHA256SUMS` — Integrity manifest for `README.md`, `mime_multipart_pure_gs_gate.gs`, and `mime_multipart_pure_gs_gate.elf`.

## Scope & Checks (`40/40 PASS`)

1. **RFC 5322 Headers (1–16)**: single/multi headers, folding/unfolding (`CRLF SP` / `CRLF HTAB`), case-insensitive `Content-Type` / `Content-Disposition` detection, blank-line termination, fail-closed rejection of empty input, malformed/empty names, non-ftext control bytes, missing colon, bare CR/LF header injection, and duplicate `Content-Type`/`Content-Disposition` smuggling.
2. **`multipart/*` & Path Guard (17–28)**: boundary validation (1–70 chars, reject empty, >70, trailing space), 2-part splitting with preamble/epilogue, fail-closed rejection of missing closing `--boundary--`, truncated body, max part count (>4), max nesting depth (>2), and filename traversal (`../`).
3. **`quoted-printable` (29–34)**: strict uppercase `=XX` decoding, soft line breaks (`=\r\n`), rejection of lowercase hex, invalid escapes, truncated `=X`, and bare `=\n`.
4. **Canonical Base64 (35–40)**: 0/1/2 `=` padding decoding (`TWFu`, `TWE=`, `TQ==`), rejection of non-multiple-of-4 length, invalid characters, and non-zero unused pad bits (`AB==`).

## Build & Verify

```sh
selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/mime-multipart-pure-gs/mime_multipart_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/mime-multipart-pure-gs/mime_multipart_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

Executed with `env -i PATH=""` and stdin `struct.pack("<Q", 8192) + b"\x00" * 32768`.

- ELF64 SHA-256: `b2cb18b7051bcfa7eb7b9be812968e1e105dd4239c577bedb1e6f31717292a92`
- `DET=true` (`96 ms` / `109 ms`), `INTERP=0 DYNAMIC=0 NEEDED=0`
- 2-run output SHA-256 parity: `418fd0cdb6d3954111bcbad08fe7c1639e300b9e4ca47cdb5799c59f110d5dad`
- Summary tuple `s[7936..7943]`: `(1, 40, 40, 0, 1, 1, 1, 1296649541)` (`abi_ver=1`, magic `0x4D494D45` `"MIME"`)
