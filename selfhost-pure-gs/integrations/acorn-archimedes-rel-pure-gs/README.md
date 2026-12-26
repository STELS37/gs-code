# acorn-archimedes-rel-pure-gs

Pure-GS zero-libc ELF64 validator for the **Acorn ARM Object Format (AOF/ALF) chunk file header** (`0xC5E61130`) and 16-byte chunk directory entries.

## Checks (`44/44` built-in self-tests)
- **Header & framing (16 tests):** `buf_len >= 12`, byte range `0..255`, LE32 `chunk_file_id == 0xC5E61130`, LE32 `max_chunks` in `1..64`, `num_chunks <= max_chunks` (no bit-31 overflow).
- **Directory & chunk IDs (14 tests):** directory table bounds (`12 + max_chunks * 16 <= buf_len`), 8-byte printable ASCII `chunk_id` (`0x20..0x7E`, e.g. `"OBJ_HEAD"`, `"OBJ_AREA"`).
- **Chunk payload bounds (14 tests):** LE32 `file_offset` / `size` bit-31 overflow rejection, non-overlapping with header/directory table (`file_offset >= header_end`), `file_offset + size <= buf_len`, parsed field readout.

## Build & Verify
```sh
env -i PATH="" ./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/acorn-archimedes-rel-pure-gs/acorn_archimedes_rel_pure_gs_gate.gs \
  acorn_archimedes_rel_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
# Stdin: uint64 LE(8192) + 32768 zero bytes -> Stdout: 32768 bytes (8192 x int32 LE)
```

- Static zero-libc ELF64: `INTERP=0 DYNAMIC=0 NEEDED=0`, `DET=true`
- Binary size: ` B`
- ELF64 SHA-256: ``
- Result magic: `0x414f4631` (`"AOF1"`)
