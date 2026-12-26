# monit-alert-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for Monit `set alert` notification rule configs.

- **Allowlisted keys**: `AlertAddr`, `OnEvents`, `NotOnEvents`, `MailFormat`, `From`, `Subject`, `Message`, `Reminder`, `Repeat`, `Timeout`, `MailServer`, `ReplyTo`
- **Syntax**: `#` and `;` comments, `LF`/`CRLF` line endings, optional spaces around `:`, duplicate singleton key rejection via staged pending slot (`2003` -> `2002`), control-byte/`TAB`/`DEL`/bare-`CR`/non-ASCII rejection.
- **Artifact**: `monit_alert_hdr_pure.elf` (`` B, `sha256: `, `DET=true`, `INTERP=0 DYNAMIC=0 NEEDED=0`)
- **Verification**: `MAGIC=0x4D4E414C`, `54/54 PASS`, 2-run parity under `timeout 3s env -i PATH=""`.
