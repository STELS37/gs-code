# cef-leef-pure-gs

Standalone deterministic Pure-GS zero-libc ArcSight CEF (`CEF:0|...`) and IBM QRadar LEEF (`LEEF:1.0|...`, `LEEF:2.0|...`) parser and security verifier gate.

## Artifacts

- `cef_leef_pure_gs_gate.gs` — strict single-use linear `s:ints` source (pure `iterate(...)`, zero recursion, zero bit-31 signed shifts, no `std/` modifications).
- `cef_leef_pure_gs_gate.elf` — deterministic static ELF64 gate (`82762` bytes, `DET=true`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`).
- `SHA256SUMS` — checksums for source, binary, and README.

## Coverage

- **ArcSight CEF**: exact `CEF:0|` prefix, 7 pipe-separated header fields with `\|` / `\\` escaping, Severity bounds `0..10` (no leading zero), extension `key=value` parsing with `\=` / `\\` / `\n` / `\r` escapes, duplicate-key rejection, unescaped control/CR/LF/NUL/TAB rejection, max `32` keys.
- **IBM QRadar LEEF**: exact `LEEF:1.0|` and `LEEF:2.0|` prefixes, 5 header fields (+ delimiter field in 2.0 supporting printable char or `0xNN` hex), attribute `key=value` parsing, duplicate-key rejection, control-byte log injection rejection, truncated header rejection, max `32` attributes.

## Build & Verify

```sh
./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/cef-leef-pure-gs/cef_leef_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/cef-leef-pure-gs/cef_leef_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

- ELF64 size: `82762` bytes
- ELF64 SHA-256: `c4e35bc55497d3e15122521102e74f2d0ad6ea3ca24fd97d5f53a4c651a196a2`
- Checks: `42/42 PASS` under `env -i PATH=""`
- 2-run output SHA-256 parity: `646e18e171785fda7db6efe794bb8207f2c9122aee9d8a1df5b1e08f524863f8`
- Summary ABI `s[7936..7943]`: `(1, 42, 42, 0, 1, 1, 1, 1128613452)` (magic `0x4345464c` = `CEFL`)
