# atari-lynx-bll-pure-gs

Standalone Pure-GS zero-libc ELF64 validator for **Atari Lynx BLL executable `.o` 10-byte headers & 65C02 load-address/bounds**.

## Header Layout (`0x00..0x09`)

| Offset | Field | Validation |
|---|---|---|
| `0x00..0x01` | `magic` (BE16) | `== 0x8008` (`32776`) |
| `0x02..0x03` | `load_addr` (BE16) | `0x0200..0xFBFF` (`512..64511`) |
| `0x04..0x05` | `total_len` (BE16) | `>= 10`; `== buf_len` in exact mode; `load_addr + (total_len - 10) <= 0xFBFF` |
| `0x06..0x09` | `signature` (ASCII) | `== "BS93"` (`0x42 0x53 0x39 0x33`) |

## Error Codes (`s[1024]`)

- `0`: OK
- `1`: Truncated header (`buf_len < 10`)
- `2`: Bad magic (`!= 0x8008`)
- `3`: Bad `"BS93"` signature
- `4`: Out-of-range `load_addr` (`< 0x0200` or `> 0xFBFF`)
- `5`: Invalid `total_len` (`< 10`)
- `6`: Length mismatch (`exact_mode == 1 && total_len != buf_len`)
- `7`: RAM overflow (`load_addr + (total_len - 10) > 0xFBFF`)

## Summary Slots (`--geo 16384,0,0 --region-result`)

- `s[16000]`: `overall_ok` (`1` = PASS)
- `s[16001]`: `passed` (`44`)
- `s[16002]`: `total` (`44`)
- `s[16003]`: `first_fail` (`0` = none)
- `s[16004]`: `group_a_passed` (`22`)
- `s[16005]`: `group_b_ok` (`1`)
- `s[16006]`: `magic` (`0x424C4C` = `4344908`)

## Build & Verify

```sh
../../bin/gs_driver_p3.elf --det-compile atari_lynx_bll_pure_gs_gate.gs atari_lynx_bll_pure_gs_gate.elf --geo 16384,0,0 --region-result
```

44 self-test vectors (22 Group A positive/boundary + 22 Group B negative). Zero libc (`INTERP=0 DYNAMIC=0 NEEDED=0`), deterministic 2x SHA-256 build & runtime parity under `env -i PATH=""`.
