# sun-sparc-fcode-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for IEEE 1275 OpenFirmware / Sun SPARC FCode 8-byte headers and 16-bit unsigned byte-sum checksums.

## Header Layout (`0x00..0x07`)

| Offset | Size | Field | Validation |
|---|---|---|---|
| `0x00` | 1 | `start_byte` | `{0xF0 (start0), 0xF1 (start1), 0xF2 (start2), 0xF3 (start4), 0xFD (version1)}` |
| `0x01` | 1 | `format` | Must equal `0x08` |
| `0x02` | 2 | `checksum` (BE16) | Exact unsigned sum mod 65536 of bytes `0x08..length-1` |
| `0x04` | 4 | `length` (BE32) | No bit-31 overflow (`b4 < 128`), `length >= 9`, `length <= buf_len` |
| `length-1` | 1 | terminator | `0x00` (`end0`) or `0xFF` (`end1`) |

## Return Codes (`s[10]`)

- `0`: valid FCode image
- `1`: truncated buffer (`buf_len < 9`)
- `2`: invalid `start_byte`
- `3`: invalid `format` (not `0x08`)
- `4`: invalid `length` (bit-31 overflow, `< 9`, or `> buf_len`)
- `5`: checksum mismatch (BE16 mod 65536 sum over `0x08..length-1`)
- `6`: missing or invalid terminator at `length - 1` (not `0x00` or `0xFF`)

## Build & Run

```sh
./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/sun-sparc-fcode-hdr-pure-gs/sun_sparc_fcode_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/sun-sparc-fcode-hdr-pure-gs/sun_sparc_fcode_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

Input ABI: 8-byte LE `uint64(8192)` followed by `32768` zero bytes (`8192 x int32 LE`).
Output ABI (`32768` B): `s[0]=0x46434F44 ("FCOD")`, `s[1]=PASS`, `s[2]=FAIL`, `s[3]=TOTAL (44)`, `s[4]=ALL_OK (1)`, per-vector pass flags in `s[300..343]`.
