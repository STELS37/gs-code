# rsyslog-conf-hdr-pure-gs

Pure-GS zero-libc ELF64 Linux `/etc/rsyslog.conf` rule and directive syntax validator.

## Validated Rules
- ASCII `LF` / `CRLF` input, blank lines, and `#` comment lines; rejects empty input and disallowed control bytes.
- Requires at least one valid rule or directive.
- Legacy selector rules `<facility>.<severity> <action>`:
  - Facilities (`,`-separated): `*`, `kern`, `user`, `mail`, `daemon`, `auth`, `authpriv`, `syslog`, `lpr`, `news`, `uucp`, `cron`, `local0..local7`; chained selectors with `;`.
  - Severities: `*`, `none`, `debug`, `info`, `notice`, `warning`, `err`, `crit`, `alert`, `emerg`.
  - Actions: optional `-` + absolute path `/...` (no `..`), `@host:port` / `@@host:port` (port `1..65535`), or `:omusrmsg:*`.
- Safe `$` directives: `$WorkDirectory <abs_path>`, `$FileOwner <user>`, `$FileGroup <group>`, `$FileCreateMode <octal4>`, `$DirCreateMode <octal4>`.

## Build & Artifacts
- `rsyslog_conf_hdr_pure_gs_gate.gs` — pure-GS source (strict linear `s:ints`, flat `iterate`, no nested `iterate`).
- `rsyslog_conf_hdr_pure_gs_gate.elf` — deterministic static zero-libc ELF64 (`39834` bytes, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, SHA-256 `4dc47e5fb13282268447d987c43dbccfb15c338a888ec35e0cbcd30f561caee2`).
- Self-test: `44/44 PASS` (12 valid, 16 selector/directive/structure/control rejections, 16 action/path/port/owner/octal rejections), magic `0x52535953` (`RSYS`).
