# win32-res-hdr-pure-gs

Standalone deterministic Pure-GS zero-libc parser and security verifier gate for Win32 / PE `.RES` binary resource streams (32-byte null marker + DWORD-aligned resource entries).

## Coverage

- Leading sentinel entry (32 B, `0x00..0x1F`): `DataSize == 0`, `HeaderSize == 32`, `Type == 0xFFFF/0x0000`, `Name == 0xFFFF/0x0000`.
- Resource entry stream (flat iterative walk, up to 16 entries): `HeaderSize >= 32 && (HeaderSize & 3) == 0` (bit-31 guarded), `DataSize` (bit-31 guarded), numeric `0xFFFF` markers for `Type` (`1..24`) and `Name` (`0..65535`), `LanguageId`, DWORD alignment padding check, and exact consumption to `in_len`.
- Strict single-use linear `s:ints`, zero recursion, zero nested `iterate`, zero signed `i32` bit-31 shifts, no reserved keyword `record`.

## Build & Verify

```bash
selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/win32-res-hdr-pure-gs/win32_res_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/win32-res-hdr-pure-gs/win32_res_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

Execute with `env -i PATH=""` and stdin `struct.pack('<II', 8192, 0) + b'\x00' * 32768`.
Result header at `s[7936..7943]`: `(overall_ok=1, passed=44, total=44, last_fail=0, hdr_ok=1, sec_ok=1, abi_ver=1, magic=0x52455331)`.
