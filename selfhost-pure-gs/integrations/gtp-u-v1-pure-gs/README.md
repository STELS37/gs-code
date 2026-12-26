# gtp-u-v1-pure-gs

Standalone deterministic Pure-GS zero-libc parser and security verifier gate for **3GPP TS 29.281 GTPv1-U**:

- **Mandatory 8-byte header**: exact `version == 1`, `PT == 1` (rejects GTP' `PT == 0`), reserved flag bit `== 0`, `msg_type` allowlist (`1` EchoReq, `2` EchoResp, `26` ErrorInd, `31` SupportedExt, `254` EndMarker, `255` G-PDU), exact `8 + length == buf_len`, payload `<= 65535`.
- **Optional 4-byte header**: required whenever any of `E`/`S`/`PN` flags is set (`length >= 4`); extracts `seq_num` (`S == 1`) and `npdu_num` (`PN == 1`); rejects nonzero `next_ext` when `E == 0`.
- **Chained extension headers & security guards**: 4-byte unit length (`>= 1`, zero-length rejected to prevent infinite loops), chain depth cap (`<= 8`), mandatory terminating `next_ext == 0x00`, strict-mode non-zero TEID guard for G-PDU (`255`), and rejection of truncation/trailing garbage/oversized payloads.

Does not modify `std/`, `src/selfhost/`, or `selfhost-pure-gs/gen/*.elf`.

## Build & Verify

```sh
./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/gtp-u-v1-pure-gs/gtp_u_v1_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/gtp-u-v1-pure-gs/gtp_u_v1_pure_gs_gate.elf \
  --geo 16384,0,0 --region-result
```

ABI: stdin `u64_le(16384)` + `16384 * 8` zero bytes; stdout `65536` bytes (`16384` `i32_le`).

- `s[16000]` = `overall_ok` (`1` = ALL PASS)
- `s[16001]` = `checks_passed` (`42`)
- `s[16002]` = `checks_total` (`42`)
- `s[16003]` = `first_fail_id` (`0`)
- `s[16004]` = `hdr_ok` (`1`, checks `1..21`)
- `s[16005]` = `ext_ok` (`1`, checks `22..42`)
- `s[16006]` = magic `1196707889` (`0x47545031` `"GTP1"`)
- `s[4096..4137]` = per-check PASS (`1`) / FAIL (`0`) flags

## Verified Artifacts

- `gtp_u_v1_pure_gs_gate.elf`: `18,618` bytes, SHA-256 `f5388209ec7662e55a6a0bec143963b4fdf2fd112ed49ce403830a9af2e095b4`
- `DET_BUILD=true`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`
- `env -i PATH=""` self-test: `42/42 PASS`, 2-run stdout SHA-256 parity `092655094fd07b91fcf53a7e6e072bf43bf9908b2d21937389a83632cebed28a`
