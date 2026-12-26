# sshd-config-server-hdr-pure-gs

Pure-GS zero-libc static ELF64 validator for OpenSSH server `/etc/ssh/sshd_config` directives and security policy.

## Allowlisted Directives & Validation
- `Port` (`1..65535`)
- `ListenAddress`
- `PermitRootLogin` (`yes|no|prohibit-password|forced-commands-only`)
- `PasswordAuthentication`, `PubkeyAuthentication`, `PermitEmptyPasswords`, `KbdInteractiveAuthentication`, `X11Forwarding` (`yes|no`)
- `AllowUsers`, `AllowGroups`
- `MaxAuthTries` (`1..100`)
- `LoginGraceTime`, `ClientAliveInterval`, `ClientAliveCountMax` (decimal `0..86400`)
- `AllowTcpForwarding` (`yes|no|all|local|remote`)
- `Subsystem`, `Match` block
- `#` comments, blank lines, `LF` / `CRLF` line endings
- Rejects unknown directives, missing values, invalid enums, out-of-range / non-numeric values, shell metacharacters (`; | & \` $ < >`), control bytes / bare CR, empty / comments-only / oversized (`>256` B) inputs

## Build & Verify
```sh
selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  sshd_config_server_hdr_pure_gs_gate.gs sshd_config_server_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
sha256sum -c SHA256SUMS
```

## Self-Test ABI
- Magic: `0x53534844` (`1397966916`, `"SSHD"`), ABI version: `1`
- Header at `s[7936..7943]`: `(overall_ok, passed, total=44, last_fail, hdr_ok, sec_ok, abi_ver=1, magic)`
- Per-test flags at `s[7944..7987]` (`44/44 PASS`)
