# default-keyboard-etc-hdr-pure-gs

Pure-GS zero-libc ELF64 validator for Debian/Ubuntu `/etc/default/keyboard` `KEY=VALUE` configuration.

## Specification
- Allowlisted keys (each unique, staged in pending slot `s[206]` before flushing into seen slots `s[6001..6006]`): `XKBMODEL`, `XKBLAYOUT`, `XKBVARIANT`, `XKBOPTIONS`, `BACKSPACE`, `KMAP`
- Optional double-quoted values, `#` full-line comments, blank lines, and `LF`/`CRLF` line endings
- Rejects unknown keys, duplicate keys, missing `=`, unclosed/mismatched quotes, trailing text after closing quote, bare `CR`, control bytes (`< 32` except HT/LF/CR, `>= 127`), empty/comment-only, and oversized (`> 4096`) inputs

## Build & Verify
```sh
env -i PATH="" ./selfhost-pure-gs/runtime/gs_driver_p3.elf \
  --det-compile default_keyboard_etc_hdr_pure_gs_gate.gs default_keyboard_etc_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
{ printf '\000\040\000\000\000\000\000\000'; dd if=/dev/zero bs=32768 count=1 2>/dev/null; } | \
  timeout 3s env -i PATH="" ./default_keyboard_etc_hdr_pure_gs_gate.elf
```

- Output ABI: `MAGIC=0x4B424443` (`KBDC`), `PASS=48`, `FAIL=0`, `TOTAL=48`, `ALL_OK=1`
- Static zero-libc ELF64: `INTERP=0 DYNAMIC=0 NEEDED=0`, `DET=true`
- Size: `352986` bytes
