# `lnx-atari-lynx-pure-gs`

Standalone deterministic Pure-GS zero-libc ELF64 validator for **Atari Lynx (`.lnx`)** 64-byte cartridge headers.

## Validated Contract
- `0x00..0x03`: exact ASCII magic `"LYNX"` (`4C 59 4E 58`).
- `0x04..0x05`: LE16 `page_size_bank0` in `{0, 256, 512, 1024, 2048}`.
- `0x06..0x07`: LE16 `page_size_bank1` in `{0, 256, 512, 1024, 2048}`.
- `0x08..0x09`: LE16 `version == 1`.
- `0x0A..0x29`: 32-byte `cart_name` (printable ASCII `0x20..0x7E` or NUL `0x00`).
- `0x2A..0x39`: 16-byte `manufacturer` (printable ASCII `0x20..0x7E` or NUL `0x00`).
- `0x3A`: `rotation` in `{0, 1, 2}`.
- `0x3B..0x3F`: 5 reserved zero bytes.
- Full-ROM mode checks non-empty payload (`buf_len > 64`) and `buf_len - 64 >= page_size_bank0` when `page_size_bank0 > 0`.
- 44/44 self-test vectors (`22` Group A + `22` Group B), strict linear single-use `s:ints`, flat single-level `iterate(...)`, zero recursion, no bit-31 signed `i32` shifts, no `std/` changes.

## Build & Verify
```sh
selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/lnx-atari-lynx-pure-gs/lnx_atari_lynx_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/lnx-atari-lynx-pure-gs/lnx_atari_lynx_pure_gs_gate.elf \
  --geo 16384,0,0 --region-result
```

Region summary at `s[16000..16006]`: `overall_ok=1`, `passed=44`, `total=44`, `first_fail=0`, `group_a_passed=22`, `group_b_ok=1`, `magic=0x4C594E58` (`"LYNX"`).
