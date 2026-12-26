# RPM v3/v4 Lead & Header Guard (Pure-GS Zero-Libc)

Standalone deterministic Pure-GS zero-libc strict parser and security verifier for RPM v3/v4 package Lead and Signature/Main Headers (`rpm_lead_hdr_pure_gs_gate.{gs,elf}`).

## Verified Scope
- 96-byte Lead: exact BE magic `0xED 0xAB 0xEE 0xDB`, `major` in `{3, 4}`, `type` in `{0, 1}`, `signature_type == 5`, reserved bytes `80..95 == 0`, NUL-terminated printable ASCII `name` (`10..75`, no control bytes, zero trailing bytes after NUL).
- Header framing: exact BE magic `0x8E 0xAD 0xE8 0x01`, `version == 1`, reserved `4..7 == 0`, `1 <= nindex <= 32` (anti-DoS cap), exact `hsize` bounds inside buffer.
- Index entries: type allowlist `0..9`, `offset < hsize` (or `offset == 0 && count == 0` when `hsize == 0`), unique strictly ascending tags.
- 8-byte zero-pad alignment after Signature header, with optional Main header validation through exact EOF.
- Strict linear `s:ints` (zero recursion, zero nested `iterate`, single-use `fn __l_*` helpers, no signed i32 bit-31 shifts).

## Build & Verify
```bash
./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/rpm-lead-hdr-pure-gs/rpm_lead_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/rpm-lead-hdr-pure-gs/rpm_lead_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

Executed under `env -i PATH=""` with 8192-word region framing (`struct.pack("<Q", 8192) + bytes(8192 * 8)` -> `32,768 B` stdout).
Checks: `44/44 PASS` (16 positive, 28 negative/fail-closed).
