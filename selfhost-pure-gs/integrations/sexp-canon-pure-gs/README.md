# Rivest/SPKI Canonical S-Expression Parser & Security Guard (Pure-GS Zero-Libc)

Standalone deterministic Pure-GS zero-libc parser and security validator for **Rivest/SPKI Canonical S-Expressions** under `selfhost-pure-gs/integrations/sexp-canon-pure-gs/`.

## Capabilities

- **Canonical Byte Strings (`<decimal-len>:<bytes>`)**: rejects leading-zero lengths (`01:a`, `00:`), empty lengths (`:a`), missing `:`, truncated payloads, and oversized atoms (`> 4096`).
- **Display Hints (`[<len>:<bytes>]`)**: optional hint preceding an atom only; rejects empty `[]`, unclosed/dangling hints, double hints (`[...][...]`), and hints before lists.
- **Lists & Whitespace**: enforces balanced `(...)`, forbids unescaped whitespace outside byte strings, rejects trailing garbage after the top-level expression, and rejects empty lists `()` in strict mode.
- **Security Guards**: iterative nesting depth cap (`<= 8`) and total atom/list element budget cap (`<= 64`).

Does not modify `std/`.

## Build & Gate

Compiled with `gs_driver_p3.elf --det-compile` (strict single-use linear `s:ints`, no recursion, no signed i32 bit-31 shifts, zero libc):

```text
gs_driver_p3.elf --det-compile sexp_canon_pure_gs_gate.gs sexp_canon_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## Verification Summary

- `DET=true`
- `INTERP=0 DYNAMIC=0 NEEDED=0`
- Executed under `env -i PATH=""` (stdin framing: `struct.pack("<II", 8192, 0) + b"\x00" * 32768`) with 2-run SHA-256 output parity
- 42/42 checks PASS
- `SHA256SUMS` verified via `sha256sum -c SHA256SUMS`

## Files

- `sexp_canon_pure_gs_gate.gs` — Pure-GS linear `s:ints` source (42 self-tests + negative/tamper cases)
- `sexp_canon_pure_gs_gate.elf` — deterministic static zero-libc ELF64 gate binary
- `SHA256SUMS` — SHA-256 checksums for all artifacts
- `README.md` — this document
