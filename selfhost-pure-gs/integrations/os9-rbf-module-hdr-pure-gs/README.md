# os9-rbf-module-hdr-pure-gs

Pure-GS zero-libc ELF64 validator for the **Microware OS-9 6809 executable module header** (`0x87CD`) with **XOR header parity** (`0xFF`) and high-bit-terminated ASCII module name check.

## Checks (`44/44` built-in self-tests)
- **Framing & core header (16 tests):** `buf_len >= 9`, byte range `0..255`, BE16 `sync == 0x87CD`, BE16 `module_size` (`>= 13` and `<= buf_len`).
- **Offset & parity (14 tests):** BE16 `name_offset` (`>= 9` and `< module_size`), `type_lang`/`attr_rev`, XOR parity across bytes `0..8` equals `0xFF`.
- **Module name & parsed fields (14 tests):** printable ASCII (`0x20..0x7E`) characters with high bit `0x80` set on the final character, bounds check against `module_size`, parsed field readout.

## Build & Verify
```sh
env -i PATH="" ./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/os9-rbf-module-hdr-pure-gs/os9_rbf_module_hdr_pure_gs_gate.gs \
  os9_rbf_module_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
# Stdin: uint64 LE(8192) + 32768 zero bytes -> Stdout: 32768 bytes (8192 x int32 LE)
```

- Static zero-libc ELF64: `INTERP=0 DYNAMIC=0 NEEDED=0`, `DET=true`
- Binary size: ` B`
- ELF64 SHA-256: ``
- Result magic: `0x4f53394d` (`"OS9M"`)
