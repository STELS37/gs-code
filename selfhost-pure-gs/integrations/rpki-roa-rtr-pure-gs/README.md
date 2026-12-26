# RPKI-RTR v1/v2 & ROA Origin-Validation Guard (`rpki-roa-rtr-pure-gs`)

Standalone deterministic Pure-GS zero-libc RFC 8210 RPKI-to-Router (RTR v1/v2) PDU framing verifier and BGP ROA origin-validation guard.

## Guarantees
- Strict linear `s:ints`, zero recursion, zero libc (`INTERP=0 DYNAMIC=0 NEEDED=0`).
- **RTR v1/v2 framing**: validates `version` (`1|2`), PDU type allowlist (`0,1,2,3,4,6,7,8,10`), exact PDU lengths (`8/12/20/24/32` B and Error Report internal length consistency), rejects truncated/oversized/unknown-version PDUs and non-zero reserved bytes.
- **Prefix & ROA guards**: strict `prefix_len <= max_len <= 32` (IPv4) / `<= 128` (IPv6), rejects `ASN=0` on announcements, rejects IPv4/IPv6 bogon prefixes, and produces deterministic ROA origin verdicts (`VALID=30`, `INVALID=31`, `NOT_FOUND=32`).
- **ABI**: `region=8192` int32 words (`32768 B`), summary tuple at `s[7936..7943]` (`magic=0x52545232` `"RTR2"`).

## Build & Verify
```sh
./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/rpki-roa-rtr-pure-gs/rpki_roa_rtr_pure_gs_gate.gs \
  /tmp/rpki_roa_rtr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
sha256sum -c selfhost-pure-gs/integrations/rpki-roa-rtr-pure-gs/SHA256SUMS
```
