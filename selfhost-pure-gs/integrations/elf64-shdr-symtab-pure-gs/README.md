# elf64-shdr-symtab-pure-gs

Standalone deterministic Pure-GS zero-libc parser and security verifier for ELF64 Section Headers (`Shdr`, 64 B entries), `SHT_STRTAB` / `.shstrtab`, pairwise anti-overlap, and `SHT_SYMTAB` (`Elf64_Sym`, 24 B entries).

## Checks
- Strict linear `s:ints` (no recursion, no nested `iterate`, no bit-31 signed shifts, no `record` keyword).
- `Shdr` framing: `e_shentsize == 64`, `1 <= e_shnum <= 16`, `e_shoff >= 64`, overflow-safe `e_shoff + e_shnum * 64 <= buf_len`, `e_shstrndx < e_shnum` pointing to `SHT_STRTAB`, section `0` strictly `SHT_NULL` (`sh_type == 0`, `sh_offset == 0`, `sh_size == 0`).
- Bounds & anti-overlap: for `sh_type != SHT_NOBITS` (8), require overflow-safe `sh_offset + sh_size <= buf_len` and pairwise non-overlap across all non-empty non-NOBITS sections.
- Strings & Symtab: `SHT_STRTAB` (3) non-empty with first and last bytes strictly `0x00`; `sh_name < shstrtab.sh_size` with NUL-terminated printable ASCII name (length < 64); `SHT_SYMTAB` (2) `sh_entsize == 24`, `sh_size % 24 == 0`, `sh_link < e_shnum` pointing to `SHT_STRTAB`.

## Verification
- Build: `gs_driver_p3.elf --det-compile elf64_shdr_symtab_pure_gs_gate.gs elf64_shdr_symtab_pure_gs_gate.elf --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`
- ELF64: `` bytes, `DET=1`, `INTERP=0 DYNAMIC=0 NEEDED=0`, `zero_libc=1`
- Tests: `42/42 PASS` (12 positive + 30 negative), magic `0x53484452` (`"SHDR"`)
- 2-run SHA-256 parity under `env -i PATH=""`: ``
