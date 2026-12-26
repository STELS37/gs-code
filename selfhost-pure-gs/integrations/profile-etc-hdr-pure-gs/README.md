# profile-etc-hdr-pure-gs

Pure-GS zero-libc ELF64 validator for Linux/POSIX `/etc/profile` shell-safe assignments and exports.

## Specification
- Allowlisted statements (with optional leading spaces/tabs):
  - `PATH=<non-empty safe value>`
  - `export <non-empty safe value>`
  - `umask <3..4 octal digits [0-7]>`
  - `if <non-empty condition>` / `fi` (balanced nesting required)
- Supports `#` full-line comments, blank lines, and `LF`/`CRLF` line endings
- Rejects unknown statements, bare `CR`, control bytes (`< 32` except HT/LF/CR, `>= 127`), unsafe shell metacharacters (`;`, `|`, `\``), unbalanced `if`/`fi`, empty/blank-only/comment-only, and oversized (`> 4096`) inputs

## Build & Verify
```sh
env -i PATH="" ./selfhost-pure-gs/runtime/gs_driver_p3.elf \
  --det-compile profile_etc_hdr_pure_gs_gate.gs profile_etc_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
{ printf '\000\040\000\000\000\000\000\000'; dd if=/dev/zero bs=32768 count=1 2>/dev/null; } | \
  timeout 3s env -i PATH="" ./profile_etc_hdr_pure_gs_gate.elf
```

- Output ABI: `MAGIC=0x50524F46` (`PROF`), `PASS=48`, `FAIL=0`, `TOTAL=48`, `ALL_OK=1`
- Static zero-libc ELF64: `INTERP=0 DYNAMIC=0 NEEDED=0`, `DET=true`
- Size: `188346` bytes
