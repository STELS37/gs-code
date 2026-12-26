# systemd-nspawn-ini-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for systemd `systemd.nspawn(5)` (`/etc/systemd/nspawn/*.nspawn`).

## Specification & Rules
- Sections: `[Exec]`, `[Files]`, `[Network]` (rejects unknown/duplicate sections and keys before a section)
- 16 allowlisted keys with section binding:
  - `[Exec]`: `Boot`, `Ephemeral`, `ProcessTwo`, `Parameters`, `Environment`, `WorkingDirectory` (abs path), `User`, `Capability`, `DropCapability`, `PrivateUsers` (bool or `pick|identity`)
  - `[Files]`: `ReadOnly`, `Bind` (abs path), `BindReadOnly` (abs path)
  - `[Network]`: `VirtualEthernet`, `Private`, `Port`
- `#` and `;` comment lines, blank lines, `LF` and `CRLF` line endings
- Rejects duplicate keys, unknown keys, wrong-section keys, missing `=`, empty keys/values, invalid booleans/enums/paths, control bytes, bare `CR`, empty/comments-only files, and oversized inputs (`> 2048` bytes)

## Build & Verification
- Compiler: `./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile`
- Binary: `systemd_nspawn_ini_hdr_pure_gs_gate.elf` (`88378` bytes, SHA-256 `ff1d2458cef9d3e4ef3d75921cc6bab8ea164080967d8ce4e543154555c4d9c0`)
- Zero-libc static ELF64: `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, `DET=true`
- Magic: `0x4E53504E` (`"NSPN"`)
- Self-tests: `46/46 PASS` (24 valid, 22 invalid)
