# sctp-dtls-pure-gs

Standalone deterministic Pure-GS zero-libc RFC 4960 SCTP packet/chunk validator (with real CRC32C Castagnoli checksum) and RFC 6347 DTLS 1.2/1.3 record framing + RFC 6479 sliding window anti-replay guard (`sctp_dtls_pure_gs_gate.{gs,elf}`), compiled strictly with `selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile` without modifying `std/`.

## Verified Metrics

| Metric | Value |
| --- | --- |
| ELF64 size | `31018` bytes |
| ELF64 SHA-256 | `b35ed485495ec60c2b319156cd7072a0c6ce5f1085782818938d39992ef8b773` |
| Determinism (`--det-compile` x2) | `DET=true` |
| Dynamic deps | `INTERP=0 DYNAMIC=0 NEEDED=0` |
| Environment | `env -i PATH=""` |
| Checks (`PASS/TOTAL`) | `46/46` |
| 2-run output parity | `PASS=46/46 OUT_SHA256=93442fc348b63c084a2ccb2f55f59efcd13b34f500d194b4fd2f6dc1212c5b80` |
