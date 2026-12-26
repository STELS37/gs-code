# elf32-phdr-pure-gs

Standalone deterministic Pure-GS zero-libc ELF32 Header & Program Header Table security verifier gate (`BL-051`).

## Coverage
- **ELF32 Header:** exact magic `0x7F 'E' 'L' 'F'`, `EI_CLASS == 1`, `EI_DATA` (`1` LE / `2` BE), `EI_VERSION == 1`, `e_version == 1`, `e_ehsize == 52`, `e_type` allowlist (`ET_REL`, `ET_EXEC`, `ET_DYN`), `e_machine` allowlist (`EM_386`, `EM_MIPS`, `EM_ARM`, `EM_RISCV`), `e_phentsize == 32` when `e_phnum > 0`, anti-DoS cap `e_phnum <= 32`, overflow-safe `e_phoff + e_phnum * 32 <= buf_len`.
- **Program Headers & Security:** `p_type` allowlist (including byte-exact `PT_GNU_STACK`, `PT_GNU_RELRO`, `PT_GNU_EH_FRAME` with zero bit-31 shifts), `PT_LOAD` `p_filesz <= p_memsz`, overflow-safe `p_offset + p_filesz <= buf_len`, W^X rejection (`PF_W | PF_X`) on `PT_LOAD`, non-exec `PT_GNU_STACK`, bounds checks on `PT_INTERP` and `PT_DYNAMIC`.

## Build & Verify
```sh
./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/elf32-phdr-pure-gs/elf32_phdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/elf32-phdr-pure-gs/elf32_phdr_pure_gs_gate.elf \
  --regions 1 --scalars 0 --region-result --geo 8192,0,0
sha256sum -c selfhost-pure-gs/integrations/elf32-phdr-pure-gs/SHA256SUMS
```

Runtime ABI: stdin `struct.pack("<Q", 8192) + bytes(32768)`, stdout `32768` bytes, summary `<8i` at byte offset `31744` (`magic = 1162626611` / `0x454C4633` `"ELF3"`), 42 per-check flags at word indices `7944..7985`.
