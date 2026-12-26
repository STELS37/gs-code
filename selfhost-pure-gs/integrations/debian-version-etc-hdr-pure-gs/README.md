# debian-version-etc-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator gate for Linux `/etc/debian_version`.

## Scope
- Dotted numeric releases: `<maj>[.<min>[.<patch>]][~<pre>|+<ext>]` (no leading zeros on multi-digit parts).
- Allowlisted suites/codenames: `bookworm`, `bullseye`, `buster`, `stretch`, `jessie`, `wheezy`, `trixie`, `forky`, `sid`, `stable`, `oldstable`, `testing`, `unstable`, `experimental`, `noble`, `jammy`, `focal`, with optional `/sid`, `/testing`, `/unstable`.
- Single non-empty line (`<= 64` B), optional trailing `LF`/`CRLF`; rejects empty input, extra lines, whitespace, malformed dots/leading zeros/suffixes, unknown suites/subsuites, bare `CR`, control bytes, `DEL`.

## Verification
- Compiler: `./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile --geo 16384,0,0 --region-result`
- Binary: `debian_version_etc_hdr_pure_gs_gate.elf` (`33866` B, sha256 `3d42e29b2c9aac332d85abc183d17fd731fa6ff346878bb5829183574c9e15ea`, `DET=true`, `zero_libc=1`, `INTERP=0 DYNAMIC=0 NEEDED=0`)
- Self-tests: `44/44 PASS` (`20` valid + `24` invalid vectors), magic `1145389654` (`"DEBV"`)
- Runtime parity (`env -i PATH=""`, 2 runs, 65,536 B): `ee7a1ff48dd83ba96909a287fcc84109f6c3003ac99cd27003287f1023a25700`
