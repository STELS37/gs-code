# BACnet/IP BVLC/NPDU/APDU Pure-GS Zero-Libc Security Guard

Standalone deterministic Pure-GS zero-libc strict parser and security verifier for ASHRAE 135 BACnet/IP (`bacnet_bvlc_pure_gs_gate.{gs,elf}`).

- **BVLC framing:** exact type `0x81`, `bvlc_len >= 4` and exact BE16 match against buffer length, allowlist `0x00` (`BVLC-Result`, exact len `6`), `0x04` (`Forwarded-NPDU`, 6B orig addr), `0x09` (`Distribute-Broadcast-To-Network`), `0x0A` (`Original-Unicast-NPDU`), `0x0B` (`Original-Broadcast-To-Network`).
- **NPDU routing guard:** `version == 1`, reserved control bits (`0x50`) `== 0`, exact `DNET`/`DLEN`/`DADR` (`DLEN <= 6`), `SNET`/`SLEN`/`SADR` (`1 <= SLEN <= 6`), `hop_count <= 255`, network-layer message type bounds, reject truncation and trailing garbage.
- **APDU & `ro_mode=1` guard:** PDU type allowlist (`0` ConfirmedReq, `1` UnconfirmedReq, `2` SimpleACK, `3` ComplexACK, `5` Error, `6` Reject, `7` Abort); handles both unsegmented (`SEG=0`) and segmented (`SEG=1`) ConfirmedReq headers; in `ro_mode=1` blocks `DeleteObject` (`11`), `WriteProperty` (`15`), `WritePropertyMultiple` (`16`), `DeviceCommunicationControl` (`17`), and `ReinitializeDevice` (`20`).
- **ABI:** `--ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`; summary tuple at `s[7936..7943]` (`magic = 0x4241434e` `"BACN"`).
- **Verification:** `DET=true`, `INTERP=0 DYNAMIC=0 NEEDED=0`, `53/53 PASS`, 2-run SHA-256 parity under `env -i PATH=""`.
