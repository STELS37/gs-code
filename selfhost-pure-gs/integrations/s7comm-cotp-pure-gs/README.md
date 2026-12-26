# ISO-on-TCP TPKT / COTP / Siemens S7comm Security Guard (Pure-GS Zero-Libc)

Standalone deterministic Pure-GS zero-libc parser and security validator for **TPKT (RFC 1006)**, **COTP (ISO 8073 CR/CC/DT)**, and **Siemens S7comm** under `selfhost-pure-gs/integrations/s7comm-cotp-pure-gs/`.

## Capabilities

- **TPKT Framing (RFC 1006)**: enforces `version == 0x03`, `reserved == 0x00`, `7 <= tpkt_len <= 1024`, and exact match against buffer size.
- **COTP Framing (ISO 8073)**: validates `LI` bounds and PDU type allowlist (`0xE0` CR, `0xD0` CC, `0xF0` DT).
- **S7comm Validation**: enforces `protocol_id == 0x32`, `ROSCTR` allowlist (`1` Job, `2` Ack, `3` Ack_Data, `7` Userdata), exact `header_len + param_len + data_len == s7_len`, `SetupComm` param length (`8`), `ReadVar`/`WriteVar` item count cap (`1..20`), empty `Ack`, and `Userdata` minimum params (`>= 4`).
- **ICS Read-Only Security Guard (`ro_mode = 1`)**: enforces function code allowlist (`0x04` ReadVar, `0x05` WriteVar, `0xF0` SetupComm, `0x28` PI-Service, `0x29` PLC-Stop) and blocks `WriteVar` (`0x05`), `PI-Service` (`0x28`), `PLC-Stop` (`0x29`), and upload/download FCs (`0x1A..0x1F`).

Does not modify `std/`.

## Build & Gate

Compiled with `gs_driver_p3.elf --det-compile` (strict single-use linear `s:ints`, no recursion, no nested `iterate`, no signed i32 bit-31 shifts, zero libc):

```text
gs_driver_p3.elf --det-compile s7comm_cotp_pure_gs_gate.gs s7comm_cotp_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## Verification Summary

- `DET=true`
- `INTERP=0 DYNAMIC=0 NEEDED=0`
- Executed under `env -i PATH=""` (stdin framing: `struct.pack("<II", 8192, 0) + b"\x00" * 32768`) with 2-run SHA-256 output parity
- 42/42 checks PASS
- `SHA256SUMS` verified via `sha256sum -c SHA256SUMS`

## Files

- `s7comm_cotp_pure_gs_gate.gs` — Pure-GS linear `s:ints` source (42 self-tests + negative/tamper cases)
- `s7comm_cotp_pure_gs_gate.elf` — deterministic static zero-libc ELF64 gate binary
- `SHA256SUMS` — SHA-256 checksums for all artifacts
- `README.md` — this document
