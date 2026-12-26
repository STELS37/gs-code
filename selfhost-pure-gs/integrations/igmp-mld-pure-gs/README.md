# igmp-mld-pure-gs

Standalone deterministic Pure-GS zero-libc subsystem implementing:

- **RFC 3376 IGMPv3** Membership Query (`0x11`) & Membership Report (`0x22`) validator:
  - Strict type allowlist (rejects legacy IGMPv1 `0x12`, IGMPv2 `0x16`/`0x17`, unknown types).
  - Real RFC 1071 ones'-complement checksum (even and odd length support).
  - `Max Resp Code` / `QQIC` 8-bit floating-point decode.
  - Reserved-field zero checks, multicast `224.0.0.0/4` (or `0.0.0.0` General Query) guard.
  - Exact bounds / anti-amplification / truncation checks for source lists (`N <= 64`) and group records (`M <= 32`, `aux_data_len <= 64`, `rec_type in 1..6`).
- **RFC 3810 MLDv2** Multicast Listener Query (`130`) & Report (`143`) framing guard:
  - Strict ICMPv6 type allowlist (rejects legacy MLDv1 Report `131` / Done `132`).
  - `Code == 0`, reserved fields zero, `Resv` nibble zero.
  - Multicast address prefix `0xFF00::/8` guard (or `::` for General Query).
  - 16-bit `Max Resp Code` floating-point decode (milliseconds).
  - Exact bounds / `aux_data_len <= 32` / `num_src <= 16` / `M <= 16` checks.

## Verification

Compiled with:
```sh
./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/igmp-mld-pure-gs/igmp_mld_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/igmp-mld-pure-gs/igmp_mld_pure_gs_gate.elf \
  --regions 1 --scalars 0 --region-result --geo 8192,0,0
```

Runs 42 self-checks under `env -i PATH=""` with stdin `struct.pack("<Q", 8192) + bytes(32768)` and reports summary `<8i` at byte offset `31744` (word index `7936`) and per-check flags at word indices `7944..7985`.
