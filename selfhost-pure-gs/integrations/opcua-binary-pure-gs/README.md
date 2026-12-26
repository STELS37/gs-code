# IEC 62541-6 OPC UA Binary Protocol Guard (`opcua-binary-pure-gs`)

Standalone deterministic Pure-GS zero-libc parser and security verifier for OPC UA Binary Protocol framing (IEC 62541-6).

- Source: `opcua_binary_pure_gs_gate.gs`
- Binary: `opcua_binary_pure_gs_gate.elf` (static zero-libc ELF64, `INTERP=0 DYNAMIC=0 NEEDED=0`)
- Checks: 50 deterministic test vectors covering 8-byte header (`HEL`/`ACK`/`ERR`/`RHE`/`OPN`/`MSG`/`CLO`, chunk type `F`/`C`/`A`, exact little-endian `MessageSize` with `<= 65536` anti-DoS cap), `ProtocolVersion == 0`, send/recv buffer caps (`8192..65536`), `MaxChunkCount <= 64`, `EndpointUrl` `opc.tcp://` prefix & control/CRLF rejection, and strict `OPN` `SecurityPolicyUri` allowlist rejecting `#None`, `Basic128Rsa15`, and `Basic256`.
- Strict linear `s:ints` without recursion or signed i32 bit-31 shifts.
- Verified with `env -i PATH=""` and 2-run SHA-256 parity.
