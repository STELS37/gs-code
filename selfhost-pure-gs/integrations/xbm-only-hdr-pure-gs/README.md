# xbm-only-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for X11 XBM monochrome bitmap headers
(`#define <name>_width` / `_height`, optional paired `_x_hot` / `_y_hot`, and
`static [unsigned] char <name>_bits[] = { 0xNN, ... };`). Distinct from `xpm-hdr-pure-gs/`
(which covers XPM3).

## Validated Rules

- Printable ASCII (`0x20..0x7E`) plus whitespace (`\t`, `\n`, `\r`, space) only.
- Rejects XPM comments / magic (`/* XPM */`).
- Required unique `#define <name>_width <1..16384>` and `#define <name>_height <1..16384>`.
- Optional paired unique `#define <name>_x_hot <0..w-1>` and `#define <name>_y_hot <0..h-1>`.
- Consistent C identifier prefix `<name>` (up to 16 chars) across all `#define` lines and `<name>_bits[]`.
- `static [unsigned] char <name>_bits[] = { ... };` with 1- or 2-digit `0x`/`0X` hex literals.
- Exact byte count `((width + 7) / 8) * height`, rejecting leading/double/trailing commas.
- Closing `};` followed only by whitespace.

## Build & Verification

- Compiler: `gs_driver_p3.elf --det-compile --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`
- Binary: `xbm_only_hdr_pure_gs_gate.elf` (`` bytes, `sha256=`)
- Zero-libc: `INTERP=0 DYNAMIC=0 NEEDED=0`, `DET=true`
- Self-tests: `44/44 PASS`, `magic=0x58424d31` (`"XBM1"`)
- Runtime 2-run SHA-256 parity (`env -i PATH=""`): ``

## Region Output (`s[7936..7943]`)

| Slot | Field | Value |
|---|---|---|
| 7936 | `all_ok` | `1` |
| 7937 | `passed` | `44` |
| 7938 | `total` | `44` |
| 7939 | `failed` | `0` |
| 7940 | `first_fail` | `0` |
| 7941 | `ver` | `1` |
| 7942 | `det` | `1` |
| 7943 | `magic` | `0x58424d31` |
