# rom-patch-ips-pure-gs

Standalone Pure-GS zero-libc ELF64 validator for **IPS binary patch streams** (`"PATCH"` header, 24-bit BE hunk/RLE stream, and `"EOF"` footer with optional 3-byte truncation suffix).

## Format Validation

- Magic: exact 5-byte ASCII `"PATCH"` (`0x50 0x41 0x54 0x43 0x48`)
- Hunk walk (flat `iterate`, up to 32 hunks):
  - 3-byte BE24 offset (`0x454F46` = `"EOF"` terminates)
  - Normal hunk (`size > 0`): `size` literal bytes must fit within `buf_len`
  - RLE hunk (`size == 0`): BE16 `rle_len >= 1` + 1 fill byte must fit within `buf_len`
- Footer: exact 3-byte `"EOF"`, followed by `0` or `3` trailing bytes (optional BE24 truncation size)

## Error Codes (`s[1024]`)

- `0`: OK
- `1`: Truncated header (`buf_len < 8`)
- `2`: Bad `"PATCH"` magic
- `3`: Missing `"EOF"` / truncated 3-byte offset
- `4`: Truncated hunk size
- `5`: OOB normal hunk payload or truncated RLE hunk
- `6`: Bad trailing byte count after `"EOF"` (not `0` or `3`)
- `7`: Zero RLE length (`rle_len == 0`)

## Summary Slots (`--geo 16384,0,0 --region-result`)

- `s[16000]`: `overall_ok` (`1` = PASS)
- `s[16001]`: `passed` (`44`)
- `s[16002]`: `total` (`44`)
- `s[16003]`: `first_fail` (`0` = none)
- `s[16004]`: `group_a_passed` (`22`)
- `s[16005]`: `group_b_ok` (`1`)
- `s[16006]`: `magic` (`0x495053` = `4804691`)

## Build & Verify

```sh
../../bin/gs_driver_p3.elf --det-compile rom_patch_ips_pure_gs_gate.gs rom_patch_ips_pure_gs_gate.elf --geo 16384,0,0 --region-result
```

44 self-test vectors (22 Group A positive/boundary + 22 Group B negative). Zero libc (`INTERP=0 DYNAMIC=0 NEEDED=0`), deterministic 2x SHA-256 build & runtime parity under `env -i PATH=""`.
