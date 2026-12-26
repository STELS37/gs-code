# cloudflared-yaml-cfg-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for Cloudflare Tunnel (`cloudflared`) `config.yml` YAML configuration files.

## Rules Verified
- 12 allowlisted top-level keys (`tunnel`, `credentials-file`, `ingress`, `warp-routing`, `originRequest`, `logfile`, `loglevel`, `metrics`, `no-autoupdate`, `protocol`, `retries`, `grace-period`)
- Staged pending key bit flushed into seen bitmask for duplicate top-level key rejection
- Unknown key, wrong-case/underscore/digit key char, missing `:`, and empty key rejection
- `#` full-line and inline comments, blank lines, indented sequence/mapping child lines
- Orphan indented line rejection before first top-level key
- `LF` and `CRLF` line endings; bare `CR` rejection
- Tab (`0x09`), control byte (`< 0x20` except `LF`/`CR`), and `DEL` (`0x7f`) rejection
- Empty / whitespace-only / comment-only document rejection

## Build & Verify
- Compiler: `gs_driver_p3.elf --det-compile --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`
- Output magic: `0x43464c44` (`CFLD`)
- Self-tests: `44/44 PASS` (22 positive, 22 negative) under `timeout 3s env -i PATH=""`
