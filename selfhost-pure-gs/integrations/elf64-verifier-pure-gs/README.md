# Pure-GS Zero-Libc ELF64 Parser & Security Verifier

Standalone deterministic zero-libc ELF64 subsystem under `selfhost-pure-gs/integrations/elf64-verifier-pure-gs/`.
Zero imports, zero libc, zero edits to `std/`. Strict single-use linear `s:ints` passing and flat `iterate(...)` loops (zero recursion, zero nested `iterate`) per `docs/PURE_GS_LINEAR_INTS_GUIDE.md`.

## Artifacts

- `elf64_verifier_pure_gs_gate.gs` — Pure-GS ELF64 header (`Ehdr`), program header (`Phdr`), `PT_DYNAMIC`/`DT_NEEDED` scanner, section header (`Shdr`) / `.shstrtab` bounds parser & security verifier, plus 36-check fail-closed self-gate
- `elf64_verifier_pure_gs_gate.elf` — static zero-libc ELF64 (`75,946 B`, SHA-256 `1e13d6c334910a7ea76fa10dba3e79a2991cee029cd4ffc7e8a89bcb0eaa622d`, `DET=true`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`)
- `SHA256SUMS` — SHA-256 checksums for source, binary, and README

## Build

```sh
./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/elf64-verifier-pure-gs/elf64_verifier_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/elf64-verifier-pure-gs/elf64_verifier_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## Coverage (36/36 PASS under `env -i PATH=""`)

- **Checks 1–12 (`Ehdr`):** valid `EM_X86_64` (62) & `EM_AARCH64` (183) ELF64 LE headers, truncated header (`63`, `0` B), bad magic (`\x7fELX`, `\x00ELF`), bad `EI_CLASS` (32-bit), bad `EI_DATA` (BE), bad `EI_VERSION`/`e_version`, unsupported `e_machine` (`EM_386`, `EM_RISCV`), bad `e_ehsize`, bad `e_phentsize`, `e_phoff` 64-bit overflow & past-EOF, bad `e_shentsize` & `e_shoff` past-EOF.
- **Checks 13–26 (`Phdr`, W^X, Zero-Libc, NX, Entry-Point):** valid `PT_LOAD` (`RX` + `RW`) + `PT_GNU_STACK` (`RW` NX), segment `p_offset + p_filesz` past-EOF, `p_offset` high-word overflow, `p_filesz > p_memsz`, overlapping `PT_LOAD` file ranges & virtual address ranges, W^X reject on `PF_W|PF_X` (3) and `PF_R|PF_W|PF_X` (7), zero-libc reject on `PT_INTERP` (3) and `PT_DYNAMIC` (2), `DT_NEEDED` scanner (clean `DT_NULL` vs `DT_NEEDED=1`), `PT_GNU_STACK` executable (`PF_X`) NX reject, `e_entry` inside executable `PT_LOAD` (start, last byte, exclusive end), `e_entry` inside non-exec `RW` segment reject.
- **Checks 27–36 (`Shdr`, `.shstrtab`, E2E):** valid `SHT_NULL`/`.text`/`.data`/`.bss`(`SHT_NOBITS`)/`.shstrtab`, `e_shstrndx >= e_shnum`, non-`SHT_NOBITS` section past-EOF, `SHT_NOBITS` large virtual size allowed, `sh_name >= shstrtab.sh_size`, unterminated `.shstrtab` name reject, zero `PT_LOAD` reject, full E2E x86_64 & aarch64 static zero-libc ELF64 PASS, full E2E adversarial RWX & entry-outside-exec fail-closed rejects.

## Region Summary ABI (`s[7936..7943]`)

- `s[7936]` = `overall_ok` (`1`)
- `s[7937]` = `passed` (`36`)
- `s[7938]` = `total` (`36`)
- `s[7939]` = `first_fail` (`0`)
- `s[7940]` = `ehdr_ok` (`1`, checks 1–12)
- `s[7941]` = `phdr_ok` (`1`, checks 13–26)
- `s[7942]` = `shdr_e2e_ok` (`1`, checks 27–36)
- `s[7943]` = `magic` (`1162626614` = `0x454C4636` `ELF6`)
- `s[7944..7979]` = per-check `PASS(1)/FAIL(0)` flags (`1..36`)

2-run stdout SHA-256 parity (`env -i PATH=""`, 8-word geo header + 8192-word zeroed input): `975e08294db9758e935bbb7a81be35f7b8802ace5162740e537a501233debf05` (`32,768 B`).
