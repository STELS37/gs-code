# fail2ban-jail-ini-hdr-pure-gs

Pure-GS zero-libc ELF64 Fail2ban `jail.local` INI configuration validator.

## Validated Rules
- ASCII `LF` / `CRLF` input, blank lines, and `#`/`;` comment lines; rejects empty input and disallowed control bytes.
- Requires at least one section `[name]` matching `[A-Za-z0-9_-]+`; rejects unclosed `[`, empty `[]`, trailing garbage after `]`, and duplicate section names.
- Rejects `key=value` before the first section, unknown keys, missing `=`, and empty values.
- Validates keys:
  - `enabled`: `true` | `false`
  - `bantime`: `-1` or positive integer with optional `s|m|h|d`
  - `findtime`: positive integer with optional `s|m|h|d`
  - `maxretry`: integer `1..1000`
  - `port`: comma-separated `1..65535` or service names `[a-z0-9_-]+`
  - `protocol`: `tcp` | `udp` | `icmp` | `all`
  - `filter`: non-empty `[A-Za-z0-9_.-]+` with no `..`
  - `ignoreip`: space-separated IPv4 or IPv4/CIDR (`0..32`)

## Build & Artifacts
- `fail2ban_jail_ini_hdr_pure_gs_gate.gs` — pure-GS source (strict linear `s:ints`, flat `iterate`, no nested `iterate`).
- `fail2ban_jail_ini_hdr_pure_gs_gate.elf` — deterministic static zero-libc ELF64 (`37738` bytes, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, SHA-256 `87327f5ab7a8d3cde3461b6ff2d5b18f2ba7b08bb0a02bdc69e9a35fbaaefa7f`).
- Self-test: `44/44 PASS` (12 valid, 16 section/structure/duplicate/control rejections, 16 value/bounds/syntax rejections), magic `0x46324249` (`F2BI`).
