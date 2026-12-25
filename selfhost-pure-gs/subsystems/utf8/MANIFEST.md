# Pure-GS Subsystem: `utf8` (`src/selfhost/utf8.gs`)

- **Sources**: unmodified `src/selfhost/utf8.gs` (`4,740 B`, UTF-8 scalar validation & continuation byte primitives)
- **Toolchain**: `selfhost-pure-gs/bin/gs_launcher_p2.elf` (`env -i PATH=""`, `--regions 0 --scalars 1 --scalar-result`)
- **Hardening**: `DET=true`, `ZERO_LIBC=true`, `INTERP=0`, `DYN_SEC=0`, `NEEDED=0`
- **Verification Status**: **VERIFIED 24/24 differential parity** (`env -i PATH=""`):
  - `utf8_valid_scalar`: 14/14 valid domain cases (`0..0x1FFFFF` incl. surrogate gap `0xD800..0xDFFF` and `0x10FFFF`/`0x110000`) bit-exact + 1/1 negative guard (`-1 -> rc=3`)
  - `utf8_tail`: 7/7 continuation-byte encoding cases (`128 + (c & 63)`) bit-exact
  - 2/2 fail-closed empty-stdin guards (`rc!=0`)
- **Latency** (`env -i PATH=""`, 22 runs): `min=0.347ms`, `p50=0.462ms`, `max=1.993ms`

## Binaries (`bin/`, total `2,879 B`)

| Binary | Ordinal | Entrypoint | Size | SHA-256 | ABI (`scalars`) |
|---|---:|---|---:|---|---:|
| `bin/utf8_valid_scalar.elf` | `9` | `utf8_valid_scalar(c)->bool` | `1,550 B` | `149cfecfc128778007d541307cfe0b5d6380c3fa886ea48fba553bf48fd822a5` | `1` |
| `bin/utf8_tail.elf` | `16` | `utf8_tail(c)->int` | `1,329 B` | `50819c032565afa893856beb60c4e31c40888e4c9ff398d2e8a63db55bf7555b` | `1` |
