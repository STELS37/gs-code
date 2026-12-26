# systemd-networkd-fdb-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for `systemd.network(5)` `[BridgeFDB]` forwarding database INI configuration sections (pivoted from existing `systemd-networkd-neigh-hdr-pure-gs`).

## Validated Rules
- `[BridgeFDB]` (required, >=1 key): `MACAddress` (`xx:xx:xx:xx:xx:xx`), `VLANId` (`0..4094`), `Destination` (IPv4/IPv6 `[0-9a-fA-F.:]{3..45}`), `VNI` (`1..16777215`), `AssociatedWith` (`use|self|master|router`), `OutgoingInterface`, `IncomingInterface` (`[a-zA-Z0-9_.-]{1..15}`).
- Syntax & errors: `#`/`;` comments, `LF`/`CRLF`, control-byte / bare-`CR` / trailing-`CR` rejection, empty / >256 B checks, duplicate section & staged duplicate key rejection, unknown section/key, missing `=`, empty key/value, and invalid value rejection.

## Verification
- Compiler: `gs_driver_p3.elf --det-compile ... --ordinal -1 --regions 1 --scalars 0 --geo 4096,0,0,0,0,0,0,0 --region-result`
- Determinism: `DET=true`
- Binary: `systemd_networkd_fdb_hdr_pure_gs_gate.elf` (124186 B, sha256 `7ab4a17368122b76ad6becf2968d08055127519b21e10c9df7c61772c0ab4709`)
- Source: `systemd_networkd_fdb_hdr_pure_gs_gate.gs` (sha256 `001c92e554741f241e64af48bcff2b4520022041aa6661a857b9e90ea6dcd16e`)
- Linkage: `zero_libc=1`, `INTERP=0 DYNAMIC=0 NEEDED=0`
- Self-tests: `52/52 PASS`, 2-run `env -i PATH=""` stdout parity `65d9aff32ada44379f41ab5b7cb8f28d7795ca76b29327e85b2d73910c87bd1e`
