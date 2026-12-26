# nokia-ngage-sis-hdr-pure-gs

Standalone deterministic Pure-GS zero-libc parser and security verifier gate for legacy Symbian EPOC / Nokia `.SIS` installer package headers (`UID3 = 0x10000419`).

## Coverage

- Legacy 64-byte `.SIS` header (`0x00..0x3F`, little-endian): LE32 `uid1`/`uid2`, exact `uid3 == 0x10000419`, `uid_checksum`, LE16 `checksum`, `num_langs` in `[1, 32]`, `num_files` in `[1, 64]`, `num_reqs`/`install_lang`/`install_files`/`install_drive`/`num_caps`/`options`/`sis_type`/`ver_major`/`ver_minor`, LE32 `langs_ptr`/`files_ptr` (`[64, in_len]`, bit-31 guarded), and `reqs_ptr` (`0` or `[64, in_len]`, bit-31 guarded).
- Strict single-use linear `s:ints`, zero recursion, zero nested `iterate`, zero signed `i32` bit-31 shifts, no reserved keyword `record`.

## Build & Verify

```bash
selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/nokia-ngage-sis-hdr-pure-gs/nokia_ngage_sis_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/nokia-ngage-sis-hdr-pure-gs/nokia_ngage_sis_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

Execute with `env -i PATH=""` and stdin `struct.pack('<II', 8192, 0) + b'\x00' * 32768`.
Result header at `s[7936..7943]`: `(overall_ok=1, passed=44, total=44, last_fail=0, hdr_ok=1, sec_ok=1, abi_ver=1, magic=0x53495331)`.
