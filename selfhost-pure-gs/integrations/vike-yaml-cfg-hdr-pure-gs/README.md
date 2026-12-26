# vike-yaml-cfg-hdr-pure-gs

Standalone pure-GS static zero-libc ELF64 Vike YAML configuration header validator.

- Allowlisted top-level keys: `prerender`, `ssr`, `clientRouting`, `hydrationCanBeAborted`, `passToClient`, `baseAssets`, `baseServer`, `trailingSlash`, `disableAutoFullBuild`, `redirects`, `meta`, `extends`
- Comments: `#` lines accepted
- Line endings: `LF` and `CRLF` accepted; bare `CR` rejected
- Security/hygiene: tabs (`0x09`) and control bytes (`< 0x20`, `>= 127`) rejected
- Duplicate detection: 12-bit top-level key mask via staged pending slot (`572 -> 560`)
- Self-tests: 48 embedded vectors (20 valid, 28 invalid)
- Build: `gs_driver_p3.elf --det-compile ... --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`
- Constraints: `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, `DET=1`, zero `.sh`/`.py`/`.mjs`/`.c` files
