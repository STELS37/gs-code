# PPPoE / GRE / VXLAN — Pure-GS Zero-Libc Security Guard Gate

Standalone deterministic Pure-GS zero-libc parser and security verifier covering:

- **PPPoE (RFC 2516)** Discovery & Session framing (`ver=1`, `type=1`, `code` allowlist, exact `payload_len`, `session_id` stage checks, bounded Discovery TLV parsing).
- **GRE (RFC 2784 / RFC 2890)** header (`ver=0`, zero reserved bits, optional `C`/`K`/`S` field lengths, nonzero `protocol_type`, zero `Reserved1`, RFC 1071 ones'-complement checksum when `C=1`).
- **VXLAN (RFC 7348)** 8-byte header (exact 8 B, `I=1` flag required, all reserved bits zero, 24-bit VNI extraction, strict `VNI != 0` mode).

Strict linear single-use `s:ints` (`docs/PURE_GS_LINEAR_INTS_GUIDE.md`, no recursion, `iterate` only, no signed bit-31 shifts). Does **not** modify `std/`, `src/selfhost/`, `selfhost-pure-gs/gen/*.elf`, `l2tp-ppp-pure-gs/`, or `tunnel-encap-pure-gs/`. Zero `.sh`/`.py`/`.mjs`/`.c` files added or modified.

## Build & Verify ABI

```sh
selfhost-pure-gs/runtime/gs_driver_p3.elf \
  --det-compile selfhost-pure-gs/integrations/pppoe-gre-vxlan-pure-gs/pppoe_gre_vxlan_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/pppoe-gre-vxlan-pure-gs/pppoe_gre_vxlan_pure_gs_gate.elf \
  --geo 16384,0,0 --region-result
```

- **Input (`stdin`)**: `u64_le(16384)` followed by `16384 * 8` zero bytes.
- **Output (`stdout`)**: `65536` bytes (`16384` signed `i32_le`).
- **Execution**: `env -i PATH="" ./pppoe_gre_vxlan_pure_gs_gate.elf` (static ELF64, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`).

## Summary Layout (`s[16000..16007]`)

| Slot | Meaning | Expected |
| --- | --- | --- |
| `s[16000]` | `overall_ok` | `1` |
| `s[16001]` | `checks_passed` | `42` |
| `s[16002]` | `checks_total` | `42` |
| `s[16003]` | `first_fail_id` | `0` |
| `s[16004]` | `pppoe_ok` (checks 1..14) | `1` |
| `s[16005]` | `gre_ok` (checks 15..28) | `1` |
| `s[16006]` | `vxlan_ok` (checks 29..42) | `1` |
| `s[16007]` | magic (`"PGV1"`) | `1347110449` (`0x50475631`) |

Per-check flags are stored at `s[4096..4137]` (`1` = PASS, `0` = FAIL).

## Coverage (42/42 PASS)

- **PPPoE RFC 2516 (1..14)**: valid PADI/PADO/PADR/PADS/PADT/Session; reject truncated header, bad version, bad type, unknown code, `payload_len` mismatch, Session `sid=0`, PADI nonzero `sid`, truncated TLV value.
- **GRE RFC 2784/2890 (15..28)**: valid minimal, `K=1`, `S=1`, `K=1/S=1`, `C=1` (RFC 1071), `C=1/K=1/S=1`; reject truncated header, `ver!=0`, `R` bit set, `Recur` bits set, `protocol_type==0`, missing optional Key, nonzero `Reserved1`, bad RFC 1071 checksum.
- **VXLAN RFC 7348 (29..42)**: valid `VNI=1`, max 24-bit `VNI=0xFFFFFF`, `VNI=0x010203`, non-strict `VNI=0`; reject short (7 B), trailing byte (9 B), missing `I` flag, reserved bits in bytes `0`/`1`/`2`/`3`/`7`, strict `VNI=0`, high reserved bit `0x88`.

## Error Codes (`s[2]`)

`0`=OK, `1`=TRUNCATED, `2`=BAD_VERSION_OR_TYPE, `3`=BAD_CODE, `4`=BAD_SESSION_ID, `5`=LENGTH_MISMATCH, `6`=BAD_TLV, `7`=RESERVED_NONZERO, `8`=BAD_PROTOCOL, `9`=BAD_CHECKSUM, `10`=MISSING_I_FLAG, `11`=ZERO_VNI, `12`=DOS_LIMIT.
