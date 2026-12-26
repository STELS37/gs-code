# eapol-eap-pure-gs

Standalone deterministic Pure-GS zero-libc subsystem implementing:

- **IEEE 802.1X-2020 EAPOL** framing validator:
  - `version` allowlist `{1, 2, 3}`.
  - `packet_type` allowlist `{0 EAP-Packet, 1 Start, 2 Logoff, 3 Key, 4 Encapsulated-ASF-Alert}`.
  - Exact `body_len == buf_len - 4` bounds (`body_len <= 1500`), rejecting empty Start/Logoff with trailing bytes.
  - Descriptor check on `EAPOL-Key` (`1, 2, 254`) and minimum payload check on `ASF-Alert`.
- **RFC 3748 EAP** packet framing validator:
  - `Code` allowlist `{1 Request, 2 Response, 3 Success, 4 Failure}`, exact `len == 4` for Success/Failure, `len >= 5` for Request/Response.
  - Strict mode rejection of weak `EAP-MD5-Challenge` (`type = 4`) and `EAP-Nak` downgrade (`type = 3`).
  - Type bounds for `Identity` (`<= 253` B payload), `Notification`, `EAP-TLS` (`13`), `EAP-TTLS` (`21`), `PEAP` (`25`, reserved flag bits `== 0`, `L=1` 4-byte length `1..65536`), and `EAP-PWD` (`52`, exchange `1..4`).

## Verification

Compiled with:
```sh
./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/eapol-eap-pure-gs/eapol_eap_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/eapol-eap-pure-gs/eapol_eap_pure_gs_gate.elf \
  --regions 1 --scalars 0 --region-result --geo 8192,0,0
```

Runs 42 self-checks under `env -i PATH=""` with stdin `struct.pack("<Q", 8192) + bytes(32768)` and reports summary `<8i` at byte offset `31744` (word index `7936`) and per-check flags at word indices `7944..7985`.
