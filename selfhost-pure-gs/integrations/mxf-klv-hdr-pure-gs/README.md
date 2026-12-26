# mxf-klv-hdr-pure-gs

Standalone deterministic Pure-GS zero-libc strict parser and security verifier gate for SMPTE ST 377-1 MXF KLV packet streams and the Header Partition Pack.

## Checks Enforced

- First KLV packet must be a Header Partition Pack (`06 0E 2B 34 02 05 01 01 0D 01 02 01 01 02 [01..04] 00`)
- Every KLV packet begins with SMPTE Universal Label prefix `06 0E 2B 34`
- Strict BER length: short `0x00..0x7F` or long `0x81..0x84` (rejects indefinite `0x80` and oversized `>= 0x85`)
- Partition Pack payload: `val_len >= 88`, BE16 `MajorVersion == 1`, `MinorVersion` in `{2, 3}`, `KAGSize <= 65536`, `ThisPartition == 0`, `FooterPartition` high32 == 0 & bit-31 clear, `OperationalPattern` UL prefix, `EssenceContainers` count `<= 32` with `item_len == 16`
- Overflow-safe packet bounds, exact stream consumption (no truncation or trailing garbage), packet count cap `<= 16`

## Build & Verify

```sh
./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/mxf-klv-hdr-pure-gs/mxf_klv_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/mxf-klv-hdr-pure-gs/mxf_klv_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result

{ printf '\000\040\000\000\000\000\000\000'; dd if=/dev/zero bs=32768 count=1 2>/dev/null; } \
  | env -i PATH="" ./selfhost-pure-gs/integrations/mxf-klv-hdr-pure-gs/mxf_klv_hdr_pure_gs_gate.elf > out.bin
```

Summary tuple at `s[7936..7943]`: `(0, 48, 48, 0, 47, 1, 1297630769, 1)` (`0x4D584631` = `"MXF1"`).
