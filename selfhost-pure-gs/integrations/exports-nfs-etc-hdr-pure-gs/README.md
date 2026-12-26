# exports-nfs-etc-hdr-pure-gs

Pure-GS zero-libc static ELF64 validator gate for Linux NFS **`/etc/exports`** export tables.

## Validated Rules
- ASCII `LF`/`CRLF` framing, blank lines, and `#` comments; requires `>= 1` valid export line.
- Rejects empty input, oversized input (`> 256` B), disallowed control bytes (`< 0x20` except `HT`/`LF`/`CR`, and `>= 0x7f`), and comment/blank-only files.
- Validates absolute export paths (starting with `/`), rejects `..` traversal components, and rejects duplicate export paths (hash table up to 8 entries).
- Supports one or more `<client>(<opts>)` entries per line (IPv4, CIDR, hostname/wildcard, `*`), rejecting missing client, missing `(`, unclosed `(`, and empty `()`.
- Validates allowlisted flag options (`ro`, `rw`, `sync`, `async`, `wdelay`, `no_wdelay`, `hide`, `nohide`, `subtree_check`, `no_subtree_check`, `root_squash`, `no_root_squash`, `all_squash`, `no_all_squash`, `insecure`, `secure`, `crossmnt`, `no_acl`) and integer key=value options (`anonuid`, `anongid`, `fsid`).

## Build & Verification
- Compiler: `gs_driver_p3.elf --det-compile --ordinal -1 --regions 1 --scalars 0 --geo 4096,0,0,0,0,0,0,0 --region-result`
- Binary: `exports_nfs_etc_hdr_pure_gs_gate.elf` (`` B, `INTERP=0 DYNAMIC=0 NEEDED=0`, `DET=true`)
- SHA-256: ``
- Self-test: `44/44 PASS` (`MAGIC=0x45585054`, `OK=1`, `ERR=0`)
- 2-run deterministic stdout SHA-256 under `env -i PATH=""`: ``
