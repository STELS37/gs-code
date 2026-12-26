# systemd-networkd-lldp-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for `systemd.network(5)` `[LLDP]` and `[Network]` LLDP INI configuration sections.

## Validated Rules
- `[LLDP]`: `EmitLLDP` (bool or `nearest-bridge|non-tpmr-bridge|customer-bridge`), `MUDURL` (URL `[a-zA-Z0-9:/._?=&%+-]{7..63}`).
- `[Network]`: `LLDP` (bool or `routers-only`), `LLMNR`, `MulticastDNS` (bool or `resolve`), `IPForward`, `DHCP` (bool or `ipv4|ipv6`), `IPMasquerade` (bool or `ipv4|ipv6|both`), `LinkLocalAddressing` (bool or `ipv4|ipv6|fallback|ipv4-fallback`), `IPv6AcceptRA`, `ConfigureWithoutCarrier`, `DefaultRouteOnDevice` (bool).
- Syntax & errors: `#`/`;` comments, `LF`/`CRLF`, control-byte / bare-`CR` / trailing-`CR` rejection, empty / >256 B checks, duplicate section & staged duplicate key rejection, section-key mismatch rejection, unknown section/key, missing `=`, empty key/value, and invalid value rejection.

## Verification
- Compiler: `gs_driver_p3.elf --det-compile ... --ordinal -1 --regions 1 --scalars 0 --geo 4096,0,0,0,0,0,0,0 --region-result`
- Determinism: `DET=true`
- Binary: `systemd_networkd_lldp_hdr_pure_gs_gate.elf` (127818 B, sha256 `66e18942a94658f6b7310e3bfeb319e0540f71f777e39b864804ec643dd799cf`)
- Source: `systemd_networkd_lldp_hdr_pure_gs_gate.gs` (sha256 `b9e51156e0102fdb57d28ee2c16bdc995c53e65c22897574df187de0e0dbcd89`)
- Linkage: `zero_libc=1`, `INTERP=0 DYNAMIC=0 NEEDED=0`
- Self-tests: `56/56 PASS`, 2-run `env -i PATH=""` stdout parity `40f3014f4c753ea710198a2924fa0dc41a92a2f08ce79ee92fe0a2223d5f5434`
