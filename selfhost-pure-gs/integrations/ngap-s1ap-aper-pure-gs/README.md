# ngap-s1ap-aper-pure-gs

Standalone deterministic Pure-GS zero-libc 3GPP TS 38.413 NGAP / TS 36.413 S1AP ASN.1 APER PDU envelope parser and security verifier.

## Artifacts
- `ngap_s1ap_aper_pure_gs_gate.gs` — strict linear `s:ints` source (zero recursion, zero nested `iterate`, no `std/` modifications).
- `ngap_s1ap_aper_pure_gs_gate.elf` — deterministic zero-libc ELF64 (`16026` bytes, SHA-256 `804942bf56402089cc7098cb1793b0f20cfbbf6e4374a487de5afd81ec0c8686`, `INTERP=0 DYNAMIC=0 NEEDED=0`, `DET=true`).
- `SHA256SUMS` — checksums for `ngap_s1ap_aper_pure_gs_gate.gs`, `ngap_s1ap_aper_pure_gs_gate.elf`, and `README.md`.

## Security & Framing Checks (42/42 PASS)
- Choice index allowlist: `0..2` (`InitiatingMessage`, `SuccessfulOutcome`, `UnsuccessfulOutcome`); rejects `>= 3` (`err=1`).
- `ProcedureCode` bounds: `0..66`; rejects `> 66` (`err=2`).
- `Criticality` allowlist: `0` (reject), `1` (ignore), `2` (notify); rejects `>= 3` on PDU (`err=3`) and IE (`err=7`).
- Canonical APER length determinant: short (`< 128`) and 2-byte (`0x80..0xBF`, 14-bit `>= 128`); rejects fragmented/indefinite (`>= 0xC0`) and non-canonical 2-byte encodings (`err=4`).
- Exact PDU framing: rejects truncation and trailing garbage (`err=5`).
- `ProtocolIE` container anti-DoS cap: `<= 16` IEs (`err=6`).
- Exact IE open-type bounds and sum match against PDU value length (`err=8`).
- Duplicate IE ID rejection within a single PDU (`err=9`).

## Verification
```sh
selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/ngap-s1ap-aper-pure-gs/ngap_s1ap_aper_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/ngap-s1ap-aper-pure-gs/ngap_s1ap_aper_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```
- `SUMMARY`: `(1, 42, 42, 0, 1, 1, 1, 1313292624)` (`0x4E474150` = `"NGAP"`).
- `env -i PATH=""` 2-run output SHA-256 parity: `632e1835a266d29da0efa768d0421d00b9ee701eecf8ceb7d71dcd7949036fd6` (`PARITY=true`).
