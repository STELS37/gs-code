# id-quake-pak-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for id Software Quake `.PAK` (`"PACK"`) 12-byte headers and 64-byte file entry directory tables.

## Validation Rules
- `buf_len >= 12`, magic `"PACK"` at `0x00..0x03`
- LE32 `dirofs`: no bit-31 overflow, `dirofs >= 12 && dirofs < buf_len`
- LE32 `dirlen`: no bit-31 overflow, `dirlen > 0`, multiple of `64`, `<= 128 * 64`, `dirofs + dirlen <= buf_len`
- Flat walk of 64-byte directory entries (zero nested `iterate`):
  - 56-byte NUL-terminated relative path: non-empty, no leading `/`, no `..`, no `\`, no control bytes (`< 0x20` or `>= 0x7F`)
  - LE32 `filepos >= 12`, no bit-31 overflow
  - LE32 `filelen`, no bit-31 overflow, `filepos + filelen <= buf_len`

## Build & Verify
```sh
env -i PATH="" ./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/id-quake-pak-hdr-pure-gs/id_quake_pak_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/id-quake-pak-hdr-pure-gs/id_quake_pak_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

- Self-test: `44/44 PASS` (`magic_tag=0x5150414B` `"QPAK"`)
- Linkage: `INTERP=0 DYNAMIC=0 NEEDED=0`
- Deterministic build parity: `DET=true`
