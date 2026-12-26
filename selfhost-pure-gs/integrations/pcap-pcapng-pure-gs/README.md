# libpcap & pcapng Security Guard — Pure-GS Zero-Libc Gate

Standalone deterministic Pure-GS zero-libc parser and security verifier covering:

- **libpcap**: 24-byte global header with LE/BE/nsec magic allowlist (`0xA1B2C3D4`, `0xD4C3B2A1`, `0xA1B23C4D`, `0x4D3CB2A1`), `version 2.4`, `snaplen` (`1..65535`), linktype allowlist (`0, 1, 101, 113, 127, 228, 229, 276`), 16-byte packet headers (`incl_len <= orig_len`, `incl_len <= snaplen`, `ts_usec`/`ts_nsec` bounds, exact EOF, anti-DoS cap of 16 packets).
- **pcapng**: SHB (`0x0A0D0D0A`) first, LE/BE Byte-Order Magic (`0x1A2B3C4D`), SHB `version 1.0`, multi-section endianness switching, IDB (`1`), SPB (`3`), EPB (`6`, `cap_len <= orig_len` and body bounds), `block_total_length >= 12` & multiple of 4, exact leading/trailing `block_total_length` match, anti-DoS cap of 32 blocks.

Strict linear single-use `s:ints` (`docs/PURE_GS_LINEAR_INTS_GUIDE.md`, no recursion, `iterate` only, split-16 u32 helpers with zero signed bit-31 shifts). Does **not** modify `std/`, `src/selfhost/`, or `selfhost-pure-gs/gen/*.elf`. Zero `.sh`/`.py`/`.mjs`/`.c` files added or modified.

## Build & Verify ABI

```sh
selfhost-pure-gs/runtime/gs_driver_p3.elf \
  --det-compile selfhost-pure-gs/integrations/pcap-pcapng-pure-gs/pcap_pcapng_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/pcap-pcapng-pure-gs/pcap_pcapng_pure_gs_gate.elf \
  --geo 16384,0,0 --region-result
```

- **Input (`stdin`)**: `u64_le(16384)` followed by `16384 * 8` zero bytes.
- **Output (`stdout`)**: `65536` bytes (`16384` signed `i32_le`).
- **Execution**: `env -i PATH="" ./pcap_pcapng_pure_gs_gate.elf` (static ELF64, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`).

## Summary Layout (`s[16000..16007]`)

| Slot | Meaning | Expected |
| --- | --- | --- |
| `s[16000]` | `overall_ok` | `1` |
| `s[16001]` | `checks_passed` | `42` |
| `s[16002]` | `checks_total` | `42` |
| `s[16003]` | `first_fail_id` | `0` |
| `s[16004]` | `pcap_ok` (checks 1..21) | `1` |
| `s[16005]` | `pcapng_ok` (checks 22..42) | `1` |
| `s[16006]` | `magic_ver_ok` (checks 1..4, 22..24) | `1` |
| `s[16007]` | magic (`"PCP1"`) | `1346588465` (`0x50435031`) |

Per-check flags are stored at `s[4096..4137]` (`1` = PASS, `0` = FAIL).

## Coverage (42/42 PASS)

- **libpcap (1..21)**: LE/BE usec & nsec magic, 1/2 packets, `incl < orig`, linktypes `0`/`276`; reject truncated header, bad magic, bad version, `snaplen=0`, `snaplen>65535`, unknown linktype, `incl>orig`, `incl>snaplen`, truncated payload, trailing garbage, `ts_usec>=1e6`, 17 packets (cap 16).
- **pcapng (22..42)**: LE/BE SHB, SHB+IDB, SHB+IDB+EPB, SHB+SPB, multi-section LE+BE SHB; reject truncated SHB, non-SHB first block, bad BOM, bad SHB version, unaligned length, mismatched trailing length, `len<12`, truncated IDB/EPB, EPB `cap>orig`, EPB overflow, unknown block type, trailing garbage; accept exact 32 blocks, reject 33 blocks.

## Error Codes (`s[2]`)

`0`=OK, `1`=TRUNCATED, `2`=BAD_MAGIC, `3`=BAD_VERSION, `4`=BAD_SNAPLEN, `5`=BAD_LINKTYPE, `6`=BAD_TS_FRAC, `7`=INCL_GT_ORIG, `8`=INCL_GT_SNAPLEN, `9`=BAD_BLOCK_ORDER, `10`=BAD_BLOCK_ALIGN, `11`=BLOCK_LEN_MISMATCH, `12`=DOS_LIMIT, `13`=BAD_BLOCK_TYPE.
