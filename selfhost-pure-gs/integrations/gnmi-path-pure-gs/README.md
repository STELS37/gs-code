# gnmi-path-pure-gs

Standalone deterministic Pure-GS zero-libc gNMI OpenConfig Path & YANG XPath selector security verifier gate.

## Artifacts

- `gnmi_path_pure_gs_gate.gs` — strict single-use linear `s:ints` source (pure `iterate(...)`, zero recursion, zero bit-31 signed shifts, no `std/` modifications).
- `gnmi_path_pure_gs_gate.elf` — deterministic static ELF64 gate (`63594` bytes, `DET=true`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`).
- `SHA256SUMS` — checksums for source, binary, and README.

## Coverage

- **gNMI Path grammar**: strict leading `/` (after optional origin prefix), element charset `[A-Za-z_][A-Za-z0-9_.-]*`, `[key=value]` predicates with escaped `\]` / `\\` support, rejects empty elements (`//`, trailing `/`), relative traversal (`.`, `..`), invalid escapes, unclosed `[`, missing `=`, empty key/value.
- **Security guards**: origin allowlist (`openconfig`, `rfc7951`, `iETF`), max elements `<= 16`, max keys per element `<= 4`, wildcard `*` / `...` rejected in strict write-path mode (`strict=1`) and permitted in read mode (`strict=0`), control/NUL/CRLF injection guard, path length cap `<= 256`.

## Build & Verify

```sh
./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/gnmi-path-pure-gs/gnmi_path_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/gnmi-path-pure-gs/gnmi_path_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

- ELF64 size: `63594` bytes
- ELF64 SHA-256: `19695c0b86f3aaca61d2d42fbc39ed56ea5715c8d3bc52ec05a331f1b619d124`
- Checks: `44/44 PASS` under `env -i PATH=""`
- 2-run output SHA-256 parity: `b63285f058c8501d49eb147e78471658d547f6d0cd3406ab4c1a38e873cdc77e`
- Summary ABI `s[7936..7943]`: `(1, 44, 44, 0, 1, 1, 1, 1196314960)` (magic `0x474e4d50` = `GNMP`)
