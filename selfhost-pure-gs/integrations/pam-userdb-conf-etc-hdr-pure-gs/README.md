# pam-userdb-conf-etc-hdr-pure-gs

Pure-GS zero-libc ELF64 validator for Linux PAM `pam_userdb` configuration directives.

- **Allowlisted keys (12):**
  - Flag keys (no `= value`): `debug`, `quiet`, `silent`, `audit`, `no_log_info`, `crypt`, `icase`, `dump`, `use_first_pass`, `try_first_pass`
  - Absolute path key (`/[A-Za-z0-9._/-]*`): `db`
  - Identifier key (`[A-Za-z0-9._-]+`): `key_prefix`
- **Rules:** `#` comments, `LF`/`CRLF`, duplicate key rejection via staged pending slot, control-byte/bare-CR rejection.
- **MAGIC:** `0x50554442` (`"PUDB"`)
- **Build:** `selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile pam_userdb_conf_etc_hdr_pure_gs_gate.gs pam_userdb_conf_etc_hdr_pure_gs_gate.elf --region-result --geo 8192,0,0,0,0,0,0,0`
- **Runtime:** static zero-libc ELF64 (`INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, `DET=1`), `48/48 PASS` under `timeout 3s env -i PATH=""`.
