# elf64-ehdr-phdr-pure-gs

Standalone deterministic Pure-GS zero-libc parser and security verifier for ELF64 header (`Ehdr`, 64 B) and Program Headers (`Phdr`, 56 B entries).

## Checks
- Strict linear `s:ints` (no recursion, no nested `iterate`, no bit-31 signed shifts, no `record` keyword).
- ELF64 `Ehdr`: magic `\x7fELF`, `EI_CLASS == 2`, `EI_DATA == 1`, `EI_VERSION == 1`, `e_type` in `{2, 3}`, `e_machine` in `{62, 183, 243}`, `e_version == 1`, `e_ehsize == 64`, `e_phentsize == 56`, `1 <= e_phnum <= 16`, `e_phoff >= 64`, `e_phoff + e_phnum * 56 <= buf_len` (with high 32-bit overflow check).
- ELF64 `Phdr` allowlist: `PT_LOAD` (1), `PT_DYNAMIC` (2), `PT_INTERP` (3), `PT_NOTE` (4), `PT_GNU_STACK` (0x6474e551), `PT_GNU_RELRO` (0x6474e552).
- Security guards: anti-W^X (`(p_flags & 3) != 3`) on `PT_LOAD` and `PT_GNU_STACK`, `strict_zero_libc == 1` rejects `PT_INTERP` and `PT_DYNAMIC`, `p_filesz <= p_memsz` for `PT_LOAD`, `p_offset + p_filesz <= buf_len` overflow-safe bounds, `p_align == 0` or power-of-2, `(p_offset & (p_align - 1)) == (p_vaddr & (p_align - 1))` for `PT_LOAD`.

## Verification
- Build: `gs_driver_p3.elf --det-compile elf64_ehdr_phdr_pure_gs_gate.gs elf64_ehdr_phdr_pure_gs_gate.elf --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`
- ELF64: `` bytes, `DET=1`, `INTERP=0 DYNAMIC=0 NEEDED=0`, `zero_libc=1`
- Tests: `42/42 PASS` (12 positive + 30 negative), magic `0x454c4636` (`"ELF6"`)
- 2-run SHA-256 parity under `env -i PATH=""`: ``
