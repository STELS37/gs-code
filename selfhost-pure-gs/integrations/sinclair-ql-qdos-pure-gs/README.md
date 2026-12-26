# sinclair-ql-qdos-pure-gs

Pure-GS zero-libc ELF64 validator for the **Sinclair QL QDOS 64-byte file header** (`0x00..0x3F`) and optional **8-byte `"XTcc"` dataspace trailer**.

Note: separate from `qlwa-sinclair-ql-pure-gs/` (512-byte QLWA filesystem map header).

## Checks (`44/44` built-in self-tests)
- **Header framing & core fields (16 tests):** `buf_len >= 64`, byte range `0..255`, BE32 `file_len` bit-31 overflow / `>= 64` / `<= buf_len`, `file_access == 0`, `file_type` in `{0, 1, 2, 255}`.
- **Dataspace & filename (14 tests):** BE32 `data_space` bit-31 overflow, BE16 `name_len` in `1..36`, printable ASCII (`0x20..0x7E`) filename bytes.
- **Optional `"XTcc"` trailer (14 tests):** trailer presence/length (`file_len + 8`), `"XTcc"` magic, executable-only (`file_type == 1`), BE32 dataspace bit-31 overflow, exact dataspace match vs header.

## Build & Verify
```sh
env -i PATH="" ./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/sinclair-ql-qdos-pure-gs/sinclair_ql_qdos_pure_gs_gate.gs \
  sinclair_ql_qdos_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
# Stdin: uint64 LE(8192) + 32768 zero bytes -> Stdout: 32768 bytes (8192 x int32 LE)
```

- Static zero-libc ELF64: `INTERP=0 DYNAMIC=0 NEEDED=0`, `DET=true`
- Binary size: ` B`
- ELF64 SHA-256: ``
- Result magic: `0x51444f53` (`"QDOS"`)
