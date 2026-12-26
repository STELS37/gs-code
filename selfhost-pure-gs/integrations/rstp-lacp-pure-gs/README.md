# rstp-lacp-pure-gs

Standalone deterministic Pure-GS zero-libc parser and security verifier gate for:

- **IEEE 802.1D / 802.1w STP / RSTP BPDU**: `protocol_id == 0x0000`, `version` (`0` STP / `2` RSTP), `bpdu_type` (`0x00` Config with `len >= 35` and `(flags & 0x7E) == 0`, `0x80` TCN with `len == 4`, `0x02` RSTP with `len >= 36`, nonzero port role, and `version1_len == 0`), root/bridge priority extraction, and timer guards (`max_age > 0`, `message_age < max_age`, `hello_time >= 256`, `forward_delay >= 1024`).
- **IEEE 802.3ad / 802.1AX LACPDU**: exact `110` bytes, `subtype == 0x01`, `version == 0x01`, Actor TLV (`0x01`, len `20`, reserved `19..21 == 0`), Partner TLV (`0x02`, len `20`, reserved `39..41 == 0`), Collector TLV (`0x03`, len `16`, reserved `46..57 == 0`), Terminator TLV (`0x00`, len `0`), and trailing reserved bytes `60..109` all zero.

Does not modify `std/`, `src/selfhost/`, `selfhost-pure-gs/gen/*.elf`, `lldp-cdp-pure-gs/`, or `l2-arp-vlan-pure-gs/`.

## Build & Verify

```sh
./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/rstp-lacp-pure-gs/rstp_lacp_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/rstp-lacp-pure-gs/rstp_lacp_pure_gs_gate.elf \
  --geo 16384,0,0 --region-result
```

ABI: stdin `u64_le(16384)` + `16384 * 8` zero bytes; stdout `65536` bytes (`16384` `i32_le`).

- `s[16000]` = `overall_ok` (`1` = ALL PASS)
- `s[16001]` = `checks_passed` (`42`)
- `s[16002]` = `checks_total` (`42`)
- `s[16003]` = `first_fail_id` (`0`)
- `s[16004]` = `stp_rstp_ok` (`1`, checks `1..21`)
- `s[16005]` = `lacp_ok` (`1`, checks `22..42`)
- `s[16006]` = magic `1381192753` (`0x52535431` `"RST1"`)
- `s[4096..4137]` = per-check PASS (`1`) / FAIL (`0`) flags

## Verified Artifacts

- `rstp_lacp_pure_gs_gate.elf`: `17,946` bytes, SHA-256 `a4ca2cfb81d819a6fd69e561756881bc60bebd9b2708af2424089b5d7426186c`
- `DET_BUILD=true`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`
- `env -i PATH=""` self-test: `42/42 PASS`, 2-run stdout SHA-256 parity `eeca0672d939e1f1b0b8b61634778ba2763ea8ae9fc91162b03d2a707c2e40bc`
