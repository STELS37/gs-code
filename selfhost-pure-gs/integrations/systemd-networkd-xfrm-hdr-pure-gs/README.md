# systemd-networkd-xfrm-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for systemd `systemd.netdev(5)` `[NetDev]` + `[Xfrm]` (`Kind=xfrm`) IPsec XFRM virtual interface INI files.

## Rules Verified
- `[NetDev]` (required, no duplicates): `Name` (`1..15` chars, `[A-Za-z0-9_.-]`), `Kind=xfrm` (required), `MTUBytes` (`68..65535`), `Description` (printable ASCII, `<=128` chars).
- `[Xfrm]` (optional, no duplicates): `InterfaceId` (`1..2147483647`, non-bit-31 safe range), `Independent` (`yes|no|true|false|0|1`).
- Rejects duplicate sections/keys, unknown sections/keys, invalid values, control bytes, bare CR, missing `=`, empty keys/values, and missing required fields.
- Accepts `#` and `;` comments, `LF` and `CRLF` line endings, blank lines, and optional trailing newline.

## Build & Verify
```sh
./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/systemd-networkd-xfrm-hdr-pure-gs/systemd_networkd_xfrm_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/systemd-networkd-xfrm-hdr-pure-gs/systemd_networkd_xfrm_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

- Binary size: `107546` bytes
- SHA-256: `4270b9073f1c19f8640fb8d1edb90b591928f058abf1d7350289e184567c8126`
- Self-tests: `46/46 PASS` (22 valid, 24 invalid), `MAGIC=0x5846524D`
- Runtime 2-run parity under `env -i PATH=""`: `f20aa52c0807b2220f1dfbb6ac93cd5c19f4830d8310f27e12ed21cc1a9142dc`
