# nasa-cdf-v3-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for the NASA Common Data Format (`.CDF`) v3 (`0xCDF30001` / `0x0000FFFF`) file header, CDR, and GDR internal record bounds.

## Build & ABI

- Compiler: `selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile nasa_cdf_v3_hdr_pure_gs_gate.gs nasa_cdf_v3_hdr_pure_gs_gate.elf --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`
- Runtime ABI: `env -i PATH="" ./nasa_cdf_v3_hdr_pure_gs_gate.elf` with 8-byte LE64 prefix `8192` + `32768` zero bytes on stdin; writes `32768` bytes (`8192` LE32 words) to stdout.
- Summary words `0..7`: `(1, 44, 44, 0, 1, 1, 1, 860243011)` (`"CDF3"`).

## Validation Coverage (`44/44`)

- Header (`0x00..0x07`): `buf_len >= 8`, CDF v3 magic `0xCD 0xF3 0x00 0x01`, uncompressed magic `0x00 0x00 0xFF 0xFF`.
- CDR at offset `8`: BE64 `cdr_size` (`high32 == 0`, bit-31 clear, `>= 40`, `8 + cdr_size <= buf_len`), `RecordType == 1`, BE64 `GDRHead` (`high32 == 0`, bit-31 clear, `>= 8 + cdr_size && < buf_len`), `Version == 3`, `Release` (`0..9`), and `Encoding` allowlist.
- GDR at `GDRHead`: `gdr_off + 12 <= buf_len`, BE64 `gdr_size` (`high32 == 0`, bit-31 clear, `>= 84`, `gdr_size <= buf_len - gdr_off`), `RecordType == 2`.
- Rejects truncation, bad/compressed magic, nonzero `high32`, bit-31 overflow, bad `RecordType`, OOB CDR/GDR, bad `Version`/`Release`, and disallowed `Encoding`.
