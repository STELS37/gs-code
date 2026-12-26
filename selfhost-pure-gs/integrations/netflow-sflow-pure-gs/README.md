# Pure-GS Zero-Libc RFC 7011 IPFIX, NetFlow v9 & sFlow v5 Guard

Standalone deterministic zero-libc Pure-GS subsystem under `selfhost-pure-gs/integrations/netflow-sflow-pure-gs/`.
Zero edits to `std/`.

## Artifacts
- `netflow_sflow_pure_gs_gate.gs` — strict single-use linear `s:ints` source (zero recursion, pure `iterate(...)` loops).
- `netflow_sflow_pure_gs_gate.elf` — deterministic zero-libc ELF64 binary (`` bytes, `DET=true`, `INTERP=0 DYNAMIC=0 NEEDED=0`).
- `SHA256SUMS` — SHA-256 digests for all files in this directory.

## Coverage (42/42 PASS)
- **Group 1 (`g1`, checks 1..16):** RFC 7011 IPFIX (`version=10`, 16B header, exact length check, Template/Options Template/Data Set IDs, enterprise bit 8B field specifiers, `field_count` overflow, zero-length Set infinite-loop guard, future `export_time` reject).
- **Group 2 (`g2`, checks 17..28):** NetFlow v9 (RFC 3954, `version=9`, 20B header, record count bounds, Template/Options/Data FlowSet IDs, zero-length FlowSet guard, `field_count` overflow, future `unix_secs` reject).
- **Group 3 (`g3`, checks 29..42):** sFlow v5 (`version=5`, IPv4/IPv6 agent address framing, sub-agent/uptime/`num_samples` bounds, sample record TLV bounds, zero/oversized/truncated/trailing sample rejects).

## Verification
- Compile: `./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile selfhost-pure-gs/integrations/netflow-sflow-pure-gs/netflow_sflow_pure_gs_gate.gs selfhost-pure-gs/integrations/netflow-sflow-pure-gs/netflow_sflow_pure_gs_gate.elf --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`
- Runtime (`env -i PATH=""`): `overall_ok=1 passed=42 total=42 last_fail=0 g1=1 g2=1 g3=1 magic=0x4e465346`
- ELF64 SHA-256: ``
- 2-run output SHA-256 parity (`32,768 B`): ``
