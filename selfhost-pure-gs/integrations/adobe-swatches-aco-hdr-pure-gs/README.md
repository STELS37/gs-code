# adobe-swatches-aco-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for **Adobe Photoshop Color Swatch (`.ACO`) v1/v2** big-endian headers, color-space enums, component ranges, and UTF-16BE swatch name tables.

## Build & Artifacts
- Compiler: `selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile ... --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`
- Binary: `adobe_swatches_aco_hdr_pure_gs_gate.elf` (`25626` B, sha256 `4759e143c05da753ed55182b384158500811e19653a7bfadbda69b711ac65887`)
- Static zero-libc: `INTERP=0 DYNAMIC=0 NEEDED=0`, `DET=true`

## Validation Rules
- BE16 `version` in `{1, 2}`, BE16 `count` in `1..256`.
- `color_space` in `{0=RGB, 1=HSB, 2=CMYK, 7=Lab, 8=Grayscale, 9=WideCMYK}`.
- Component range checks: Grayscale `w <= 10000`, WideCMYK `w,x,y,z <= 10000`.
- v1: exact 10-byte entries; v2: 10-byte entry + BE32 `name_len` (`1..128`, bit-31 overflow guarded) + UTF-16BE code units with trailing `0x0000` NUL inside bounds.

## Self-Test
- Geometry: `nw=8192` (`32768` payload bytes)
- Result: `PASS=44 FAIL=0 TOTAL=44 ALL_OK=1` (`MAGIC=0x41434F31`)
- 2-run SHA-256 parity under `env -i PATH=""`: `16591b3e9c1c96203f219a3c73de1a8da8de66ea3c5c2dd9bb11d91daa555c53`
