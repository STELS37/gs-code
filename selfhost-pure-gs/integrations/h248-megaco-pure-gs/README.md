# Megaco/H.248 Text-Mode Guard (`h248-megaco-pure-gs`)

Standalone deterministic Pure-GS zero-libc RFC 3525 Megaco/H.248 text-mode parser and security verifier.

## Guarantees
- Strict linear `s:ints`, zero recursion, zero libc (`INTERP=0 DYNAMIC=0 NEEDED=0`).
- **Header & mId**: exact `!/1` or `MEGACO/1` prefix, `[IPv4]:port` (octets `0..255`, port `1..65535`) or domain name validation, positive u32 `Transaction`/`Reply`/`Pending` ID bounds (`1..4294967295`, overflow-safe without signed i32 bit-31 shifts).
- **Framing & anti-DoS**: balanced `{...}` braces with nesting depth cap `<= 6`, total brace open cap `<= 8`, control/null byte rejection, trailing garbage rejection.
- **Commands & Policy**: strict command allowlist (`Add`, `Modify`, `Subtract`, `Move`, `AuditValue`, `AuditCapabilities`, `Notify`, `ServiceChange`), valid `Context` (`*`, `$`, `-`, or positive integer), and strict `Error` numeric code bounds (`400..599`).
- **ABI**: `region=8192` int32 words (`32768 B`), summary tuple at `s[7936..7943]` (`magic=0x48323438` `"H248"`).

## Build & Verify
```sh
./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/h248-megaco-pure-gs/h248_megaco_pure_gs_gate.gs \
  /tmp/h248_megaco_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
sha256sum -c selfhost-pure-gs/integrations/h248-megaco-pure-gs/SHA256SUMS
```
