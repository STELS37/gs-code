# Adobe OpenType CFF 1.0 Header & INDEX Guard (Pure-GS Zero-Libc)

Standalone deterministic Pure-GS zero-libc parser and security validator for **Adobe OpenType CFF 1.0** (Compact Font Format) headers and mandatory INDEX structures under `selfhost-pure-gs/integrations/otf-cff-hdr-pure-gs/`.

## Capabilities

- **4-Byte CFF Header Framing**: enforces `4 <= buf_len <= 2048`, `major == 1`, `minor == 0`, `4 <= hdrSize <= 32` (`<= buf_len`), and `1 <= offSize <= 4`.
- **Mandatory 4-INDEX Walker & Anti-DoS Guards**: parses `Name`, `Top DICT`, `String`, and `Global Subr` INDEXes in exact order (`count == 0` uses 2 bytes; otherwise `count <= 64`, `1 <= offSize <= 4`), enforces 1-based first offset (`== 1`), strictly non-decreasing offsets, overflow-safe bounds checks (rejecting high-bit-set 4-byte offsets), printable ASCII checks on `Name INDEX` data, and optional strict trailing-byte rejection.

Does not modify `std/`.

## Build & Gate

Compiled with `gs_driver_p3.elf --det-compile` (strict single-use linear `s:ints`, no recursion, no nested `iterate`, no signed i32 bit-31 shifts, zero libc):

```text
gs_driver_p3.elf --det-compile otf_cff_hdr_pure_gs_gate.gs otf_cff_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## Verification Summary

- `DET=true`
- `INTERP=0 DYNAMIC=0 NEEDED=0`
- Executed under `env -i PATH=""` (stdin framing: `struct.pack("<II", 8192, 0) + b"\x00" * 32768`) with 2-run SHA-256 output parity
- 42/42 checks PASS
- `SHA256SUMS` verified via `sha256sum -c SHA256SUMS`

## Files

- `otf_cff_hdr_pure_gs_gate.gs` — Pure-GS linear `s:ints` source (42 self-tests + negative/tamper cases)
- `otf_cff_hdr_pure_gs_gate.elf` — deterministic static zero-libc ELF64 gate binary
- `SHA256SUMS` — SHA-256 checksums for all artifacts
- `README.md` — this document
