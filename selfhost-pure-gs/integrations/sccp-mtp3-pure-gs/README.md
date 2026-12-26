# sccp-mtp3-pure-gs

Standalone deterministic Pure-GS zero-libc ITU-T Q.713 SCCP framing & security verifier gate (`BL-051`).

## Coverage
- **MessageType allowlist:** `0x01` CR, `0x02` CC, `0x03` CREF, `0x04` RLSD, `0x05` RLC, `0x09` UDT, `0x0A` UDTS, `0x11` XUDT.
- **Framing & pointers:** Protocol Class `0..3` & Return option (`0x8`), XUDT hop counter (`1..15`), exact non-overlapping relative pointers, strict bounds/truncation/trailing-garbage checks, anti-DoS cap (`<= 512` bytes).
- **Party Address guards:** reserved bit 7 == 0, `RI=1` requires SSN present, `GTI` allowlist (`0..4`), PC/SSN presence & minimum GlobalTitle length checks, non-zero PC/SSN enforcement, reject empty Called/Calling Party Address.
- **Optional parameters:** flat iterative scan (zero nested `iterate`, zero recursion), cap `<= 12`, truncation check, mandatory `0x00` End-of-Optional-Parameters terminator with trailing-garbage rejection.

## Build & Verify
```sh
./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/sccp-mtp3-pure-gs/sccp_mtp3_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/sccp-mtp3-pure-gs/sccp_mtp3_pure_gs_gate.elf \
  --regions 1 --scalars 0 --region-result --geo 8192,0,0
sha256sum -c selfhost-pure-gs/integrations/sccp-mtp3-pure-gs/SHA256SUMS
```

Runtime ABI: stdin `struct.pack("<Q", 8192) + bytes(32768)`, stdout `32768` bytes, summary `<8i` at byte offset `31744` (`magic = 1396917072` / `0x53434350` `"SCCP"`), 42 per-check flags at word indices `7944..7985`.
