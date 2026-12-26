# AUTOSAR SOME/IP & SOME/IP-SD Pure-GS Zero-Libc Security Guard

Standalone deterministic Pure-GS zero-libc strict parser and security verifier for AUTOSAR SOME/IP and SOME/IP-SD (`someip_sd_pure_gs_gate.{gs,elf}`).

- **SOME/IP 16-byte header:** exact `8 + Length == buf_len`, `Length >= 8`, oversized cap (`<= 1500` and BE32 upper half `== 0`), `ProtocolVersion == 0x01`, `MessageType` allowlist (`0x00` Req, `0x01` ReqNoRet, `0x02` Notif, `0x80` Resp, `0x81` Err), `ReturnCode` bounds (`0x00..0x0A`).
- **SOME/IP-SD (`ServiceID 0xFFFF`, `MethodID 0x8100`):** 3 reserved bytes `== 0`, `EntriesArrayLen` multiple of `16` and capped at `<= 16` entries (`<= 256` bytes), exact `OptionsArrayLen` match inside buffer, entry `Type` allowlist (`0x00` FindService, `0x01` OfferService, `0x06` Subscribe, `0x07` SubscribeAck), unrolled TLV option walker checking `opt_len >= 1`, `reserved == 0`, exact bounds, and entry Option index/run bounds (`idx + run <= opt_count`).
- **ABI:** `--ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`; summary tuple at `s[7936..7943]` (`magic = 0x534f4d45` `"SOME"`).
- **Verification:** `DET=true`, `INTERP=0 DYNAMIC=0 NEEDED=0`, `48/48 PASS`, 2-run SHA-256 parity under `env -i PATH=""`.
