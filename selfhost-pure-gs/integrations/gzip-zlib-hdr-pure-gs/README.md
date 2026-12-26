# gzip-zlib-hdr-pure-gs

Standalone deterministic Pure-GS zero-libc RFC 1952 gzip header/trailer and RFC 1950 zlib header security verifier gate.

## Artifacts

- `gzip_zlib_hdr_pure_gs_gate.gs` — strict single-use linear `s:ints` source (zero recursion, zero nested `iterate`, zero bit-31 signed shifts, no `std/` modifications).
- `gzip_zlib_hdr_pure_gs_gate.elf` — deterministic static ELF64 gate (`` bytes, `DET=true`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`).
- `SHA256SUMS` — checksums for source, binary, and README.

## Coverage

- **gzip (RFC 1952)**: magic `0x1F 0x8B`, `CM == 8`, reserved `FLG` bits (`0xE0`) == 0, `OS` allowlist (`0..13` or `255`), `FEXTRA` bounds (`<= 256 B`), NUL-terminated printable ASCII `FNAME` (`<= 128 B`, rejecting `..`, `/`, `\`) and `FCOMMENT` (`<= 128 B`), `FHCRC` 2-byte bounds check, anti-bomb trailer `ISIZE <= 64 MiB` (rejecting bit-31 overflow).
- **zlib (RFC 1950)**: `CM == 8`, `CINFO <= 7`, `(CMF*256 + FLG) % 31 == 0`, `FDICT=1` mandatory 4-byte `DICTID` presence check, truncation and trailing-garbage rejection.

## Build & Verify

```sh
./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/gzip-zlib-hdr-pure-gs/gzip_zlib_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/gzip-zlib-hdr-pure-gs/gzip_zlib_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

- ELF64 size: `` bytes
- ELF64 SHA-256: ``
- Checks: `42/42 PASS` under `env -i PATH=""`
- 2-run output SHA-256 parity: ``
- Summary ABI `s[7936..7943]`: `(1, 42, 42, 0, 1, 1, 1, 1197103948)` (magic `0x475a5a4c` = `GZZL`)
