# vsftpd-conf-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for vsftpd (`/etc/vsftpd.conf`) configuration files.

## Pivoted target note
`ssh-config-client-hdr-pure-gs/` and `sshd-config-server-hdr-pure-gs/` already existed on `origin/main` (`0fca2b362afb31da3320ac4d3e17a87c4e8405c9`), so per fallback instructions this subsystem implements `vsftpd-conf-hdr-pure-gs/`.

## Scope
- `key=value` directives (no spaces around `=`), `#` comments, blank lines, `LF` / `CRLF` line endings (rejects bare `CR` and trailing `CR` at EOF).
- Duplicate key rejection via 12-bit power-of-two mask (`1..2048`).
- Allowlisted keys (12):
  - Booleans (`YES|NO|yes|no`): `anonymous_enable`, `local_enable`, `write_enable`, `chroot_local_user`, `listen`, `listen_ipv6`, `pasv_enable`, `ssl_enable`
  - Octal umask (`3` or `4` octal digits `0..7`): `local_umask`
  - Port range (`1..65535`, decimal digits only, length `1..5`): `listen_port`, `pasv_min_port`, `pasv_max_port`
- Rejects unknown keys, uppercase keys, missing `=`, empty values, spaces before/after `=`, non-octal/short/long umasks, out-of-range/negative/non-digit ports, and duplicate directives.

## Build & Verification
- Compiler: `./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile vsftpd_conf_hdr_pure_gs_gate.gs vsftpd_conf_hdr_pure_gs_gate.elf --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`
- Artifact: `vsftpd_conf_hdr_pure_gs_gate.elf` (`28,602` B, `sha256: 96514f603e2b9392ed5dca90b366515279cf82c96f71b79142648bc3c7d16633`, `DET=true`, `zero_libc=1`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`)
- Self-test (`env -i PATH=""`): `MAGIC=0x56534654 PASS=44 FAIL=0 TOTAL=44 ALL_OK=1 VSUM=44` (20 valid, 24 invalid)
- 2-run stdout SHA-256 parity (`32,768` B): `794e0b0d21f1554c3ea4a89328efea64f39b9661f159900a1d1d849cf42f2b56`
- Geometry: `8192 x int32 LE` (`struct.pack('<Q', 8192) + b'\x00' * 32768` on stdin)
