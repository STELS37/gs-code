# nut-ups-conf-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for Network UPS Tools `ups.conf` INI configuration files.

## Rules Verified
- Global keys (before any section, unique): `maxretry`, `retrydelay`, `maxstartdelay`, `pollinterval` (31-bit safe unsigned integers), `chroot`, `user` (non-empty printable ASCII), `synchronous` (`yes|no|auto`).
- At least one `[upsname]` section required (`[A-Za-z0-9_.-]+`, duplicate section names rejected).
- UPS section keys (unique per section): `driver`, `port`, `desc`, `serial` (non-empty printable ASCII), `vendorid`, `productid` (4 hex digits), `pollonly` (bare flag or `yes|no|true|false|0|1`).
- Supports `#` comments, `key = value` / `key=value`, `LF`/`CRLF` line endings, blank lines, and optional trailing newline.
- Rejects empty configs, comment-only configs, global-only configs (no UPS section), scoped key mismatches, unknown/duplicate keys, duplicate sections, invalid integers/hex/booleans, control bytes, and bare CR.

## Build & Verify
```sh
./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/nut-ups-conf-hdr-pure-gs/nut_ups_conf_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/nut-ups-conf-hdr-pure-gs/nut_ups_conf_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

- Binary size: `105994` bytes
- SHA-256: `ea46bc76359c927564b76f8698dc80754f01439c7051bbee27a37b7372aa016c`
- Self-tests: `46/46 PASS` (22 valid, 24 invalid), `MAGIC=0x4E555455`
- Runtime 2-run parity under `env -i PATH=""`: `2a8355088c04e592ec80e84e65c80d3b2ddb206185d4c5e386fb18589227cd9b`
