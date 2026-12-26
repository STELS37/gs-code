# asn1-der-ber-pure-gs

Standalone deterministic **Pure-GS zero-libc** subsystem implementing a strict ASN.1 DER/BER/TLV parser and canonical security validator:
- **TLV framing**: tag class/constructed/number, short & long-form lengths, rejects indefinite length (`0x80`), non-minimal long-form length, reserved `0xFF`, length count > 4, high-tag-number (`0x1F`), truncation & trailing bytes.
- **Iterative nesting guard**: explicit stack (`s[2048..2079]`), zero recursion, rejects nesting depth > 8.
- **DER primitive validators**: `INTEGER` minimal two's-complement, `BOOLEAN` (`0x00`/`0xFF`), `NULL` (len 0), `BIT STRING` (unused bits `0..7` & zero padding bits), `OID` (base-128 minimal encoding & continuation check), `UTCTime` & `GeneralizedTime` (strict digits, ranges, trailing `Z`), constructed primitive rejection.

Zero recursion, strict single-use linear `s:ints` passing per `docs/PURE_GS_LINEAR_INTS_GUIDE.md`, no signed `i32` shifts, zero libc (`INTERP=0`, `DYNAMIC=0`, `NEEDED=0`).

## Build & Verify

```sh
selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/asn1-der-ber-pure-gs/asn1_der_ber_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/asn1-der-ber-pure-gs/asn1_der_ber_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
sha256sum -c selfhost-pure-gs/integrations/asn1-der-ber-pure-gs/SHA256SUMS
```

## Region ABI (`s`: 8192 `i32` words, 32768 bytes LE)
- `s[0..511]`: input DER/BER byte buffer (1 byte per `i32` word, masked `& 255`)
- `s[1024..1037]`: error code, tag fields, `hdr_len`, `val_len`, `val_off`, `next_off`, `max_depth_seen`, `tlv_count`
- `s[2048..2079]`: explicit iterative nesting stack
- `s[7936..7943]`: summary tuple `(overall_ok, passed, total, last_fail, tlv_ok, prim_ok, abi_ver=1, magic=0x41534E31 "ASN1")`
- `s[7944..7985]`: per-check `PASS(1)/FAIL(0)` flags (`1..42`)

## Checks Breakdown (`42/42 PASS`)
- `1–16`: TLV header, class/constructed, short/long lengths, indefinite/non-minimal reject & nesting depth guard
- `17–30`: DER `INTEGER`, `BOOLEAN`, `NULL`, `BIT STRING`
- `31–42`: `BIT STRING` pad bits, `OID` base-128, `UTCTime`, `GeneralizedTime` & constructed primitive guard
