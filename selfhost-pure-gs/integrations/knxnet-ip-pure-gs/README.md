# KNXnet/IP Protocol & cEMI Security Guard (Pure-GS Zero-Libc)

Standalone deterministic Pure-GS zero-libc parser and security validator for **KNXnet/IP** building automation framing under `selfhost-pure-gs/integrations/knxnet-ip-pure-gs/`.

## Capabilities

- **6-Byte Header Framing**: enforces `header_len == 0x06`, `proto_ver == 0x10`, `service_type` allowlist (`0x0201` SearchReq, `0x0202` SearchResp, `0x0203` DescReq, `0x0205` ConnectReq, `0x0206` ConnectResp, `0x0207` ConnStateReq, `0x0209` DisconnectReq, `0x0420` TunnelReq, `0x0421` TunnelAck), `6 <= total_len <= 1024`, and exact match against buffer length.
- **HPAI & Tunneling Header**: validates HPAI `struct_len == 0x08` & `host_proto` (`0x01` UDP / `0x02` TCP), and Tunneling connection header `struct_len == 0x04` (with `reserved == 0` on TunnelReq).
- **cEMI Validation & Read-Only Guard (`ro_mode = 1`)**: enforces `additional_info_len` bounds, `msg_code` allowlist (`0x11` L_Data.req, `0x29` L_Data.ind, `0x2E` L_Data.con), and rejects `ConnectReq` (`0x0205`), `DisconnectReq` (`0x0209`), and `APCI` GroupValueWrite (`0x80..0xBF`) in read-only mode.

Does not modify `std/`.

## Build & Gate

Compiled with `gs_driver_p3.elf --det-compile` (strict single-use linear `s:ints`, no recursion, no nested `iterate`, no signed i32 bit-31 shifts, zero libc):

```text
gs_driver_p3.elf --det-compile knxnet_ip_pure_gs_gate.gs knxnet_ip_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## Verification Summary

- `DET=true`
- `INTERP=0 DYNAMIC=0 NEEDED=0`
- Executed under `env -i PATH=""` (stdin framing: `struct.pack("<II", 8192, 0) + b"\x00" * 32768`) with 2-run SHA-256 output parity
- 42/42 checks PASS
- `SHA256SUMS` verified via `sha256sum -c SHA256SUMS`

## Files

- `knxnet_ip_pure_gs_gate.gs` — Pure-GS linear `s:ints` source (42 self-tests + negative/tamper cases)
- `knxnet_ip_pure_gs_gate.elf` — deterministic static zero-libc ELF64 gate binary
- `SHA256SUMS` — SHA-256 checksums for all artifacts
- `README.md` — this document
