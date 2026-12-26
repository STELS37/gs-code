# systemd-networkd-ipvlan-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for systemd `systemd.netdev(5)` `[NetDev]` + `[IPVLAN]`/`[IPVTAP]` configuration files.

## Coverage

- Required sections: `[NetDev]` and either `[IPVLAN]` or `[IPVTAP]` (missing, duplicate, conflicting, unknown, and unclosed sections rejected).
- Allowlisted keys: `[NetDev]` (`Name`, `Kind` = `ipvlan|ipvtap`, `MTUBytes` = `68..65535`, `Description`), `[IPVLAN]`/`[IPVTAP]` (`Mode` = `L2|L3|L3S`, `Flags` = `bridge|private|vepa`).
- Duplicate key, key-before-section, missing `=`, empty value, `Kind`/section mismatch, `#`/`;` comments, `LF`/`CRLF`, bare `CR`, and control-byte checks.

## Build & Verify

```sh
gs_driver_p3.elf --det-compile systemd_networkd_ipvlan_hdr_pure_gs_gate.gs systemd_networkd_ipvlan_hdr_pure_gs_gate.elf \
  --geo 1024,0,0,0,0,0,0,0 --region-result
```

- Self-tests: **46/46 PASS** (`magic=0x4950564C`, `pass=46`, `fail=0`, `total=46`, `all_ok=1`).
- Static zero-libc ELF64: `DET=true`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`.
- Binary size: `51498` bytes.
- SHA-256: `5de99b73aab95a974ad238f85a217ce52408ddac3724fdddd6e4ab5beec29d1c`.
