# nes-unif-hdr-pure-gs

Standalone Pure-GS zero-libc static ELF64 validator for NES `.unf`/`.unif` `"UNIF"` 32-byte headers (`0x00..0x1F`) and tagged chunk streams.

- Header magic: exact `"UNIF"` (`0x00..0x03`)
- `min_version` (`0x04..0x07`): LE32 in `{1..7}`
- Reserved padding (`0x08..0x1F`): 24 zero bytes
- Tagged chunk walk (flat `iterate`, cap 16 chunks): 4-byte uppercase ASCII/digit chunk ID (`A-Z`, `0-9`), LE32 `chunk_len` with bit-31 clear and overflow-safe bounds, exact consumption to `buf_len`
- Gate ABI: `geo=8192,0,0,0,0,0,0,0 --region-result`, summary magic `1431193140` (`"UNF4"`) at `words[7936]`
- Self-tests: `44/44 PASS`
- Build: `gs_driver_p3.elf --det-compile`, `DET=true`, `INTERP=0 DYNAMIC=0 NEEDED=0`
