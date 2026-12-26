# autofs-master-etc-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 Linux autofs `auto.master(5)` (`/etc/auto.master`) automounter master map validator gate.

## Contract
- Entry syntax: `<mount-point> <map-type>[:<map-format>]:<map-name> [options...]`
- Allowlisted map types: `file`, `program`, `yp`, `nisplus`, `hesiod`, `ldap`, `ldaps`, `multi`, `dir`
- Allowlisted optional map formats: `sun`, `hesiod`, `amd`, `file`
- Allowlisted options: `--timeout=<digits>`, `--ghost`, `browse`, `nobrowse`, `strict`, `nostrict`, `symlink`
- Accepts `#` comments, blank lines, `LF` and `CRLF` line endings
- Rejects relative mount points, duplicate mount points, unknown map types/formats/options, malformed `--timeout=`, bare `CR`, and control bytes (`< 32` except HT/LF/CR, and DEL)

## Artifacts
- `autofs_master_etc_hdr_pure_gs_gate.gs` (sha256: `330b97d78b3dda4802a07af20f95feabcdc454accc5e25142d7f6de96c2a6fcf`)
- `autofs_master_etc_hdr_pure_gs_gate.elf` (81386 bytes, sha256: `cf92e09f32eb087602db3c2933828f729894a58561e432f1502083a60a61c1af`, static zero-libc, `INTERP=0 DYNAMIC=0 NEEDED=0`)
- Build: `./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile autofs_master_etc_hdr_pure_gs_gate.gs autofs_master_etc_hdr_pure_gs_gate.elf --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`
- Result: `MAGIC=0x4155544F` (`AUTO`), `46/46 PASS`, 2-run `env -i PATH=""` parity `893f271ed88ea52c42fc07f6d63d7ec40875da1d5a7e1ac0325c770119b735ff`
