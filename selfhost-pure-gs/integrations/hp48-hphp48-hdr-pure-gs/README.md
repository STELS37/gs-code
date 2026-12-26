# hp48-hphp48-hdr-pure-gs

Standalone deterministic Pure-GS zero-libc validator for HP-48 / HP-49 binary transfer object headers (`"HPHP48-"` / `"HPHP49-"`) and 20-bit Saturn nibble-packed object prologues (`BL-051`).

## Scope & Checks
- Strict linear `s:ints` (no recursion, no nested `iterate`, no bit-31 shifts).
- Minimum length `11 <= buf_len <= 65544` (error `1`).
- Byte range guard `0..255` for header bytes `0x00..0x0A` (error `6`).
- Exact 7-byte ASCII prefix `"HPHP48-"` or `"HPHP49-"` (error `2`).
- Valid ROM revision byte `'A'..'R'` or `'X'` (error `3`).
- Valid 20-bit Saturn object prologue (error `4`):
  - `0x02911` System Binary
  - `0x02933` Real
  - `0x02977` Complex
  - `0x02A2C` String
  - `0x02A74` List
  - `0x02A96` Binary Integer / Directory
  - `0x02B40` Library
  - `0x02D9D` Program
- Optional declared payload length bounds check: when `s[2] != 0`, require `3 <= s[2] <= 65536` and `8 + s[2] <= buf_len` (error `5`).

## ABI (Region 0, 8192 i32 LE words)
- Input: `[0]=op` (`1` = verify, `99` = selftest), `[1]=buf_len`, `[2]=declared_payload_len`, `[64..]=bytes` (1 byte per i32 slot).
- Output (`[0..7]` and mirrored at `[7936..7943]`): `(0x48503438, ok, err, val, pass_count, total_count, hp_ver, rev_byte)`.

## Build & Verify
```sh
selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/hp48-hphp48-hdr-pure-gs/hp48_hphp48_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/hp48-hphp48-hdr-pure-gs/hp48_hphp48_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
(cd selfhost-pure-gs/integrations/hp48-hphp48-hdr-pure-gs && sha256sum -c SHA256SUMS)
```
