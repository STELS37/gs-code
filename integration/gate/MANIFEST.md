# Integration Unified Master Gate (`integration_master_gate.elf`)

Standalone deterministic zero-libc x86-64 ELF64 acceptance gate linking `selfhost-pure-gs/runtime/gs_rt_{fs,proc,crypto,arena}.s` directly (in-process `gs_sha256` + `gs_hex_encode`, raw Linux syscalls, no libc, no dynamic linker, no Node/Python).

## Artifacts
- `integration_master_gate.elf` — `13,576 B`, SHA-256 `79b98f132318f0d411a9262aa12a30ca6ec62a0d02eacd8bc46855513acdbb84`, `DET=true`, `INTERP=0 DYN_SEC=0 NEEDED=0`.
- `integration_master_gate.c` — freestanding zero-libc C source (`-Wall -Wextra -Werror -ffreestanding -fno-stack-protector -fno-pie -nostdlib`).
- `SHA256SUMS` — integrity manifest for gate artifacts.

## Usage
```sh
env -i PATH="" ./integration_master_gate.elf /path/to/integration
```

## Checks Enforced
- Fail-closed argument validation (`argc == 2`, non-empty path, directory exists, not symlink).
- Recursive tree walk (`MAX_DEPTH=8`, static per-level `getdents64` buffers, `O_NOFOLLOW`) skipping top-level `gate/`.
- Rejects symlinks (`rc=4`) and `.mcpbackup.*` (`rc=5`) anywhere in the tree.
- Rejects `.js`/`.mjs` (`rc=5`) everywhere except the 4 explicitly allowlisted legacy-compat top-level directories (`native-app`, `native-http1`, `native-json`, `http`).
- Verifies every `SHA256SUMS` entry recursively via in-process FIPS 180-4 SHA-256, and checks zero-libc ELF64 headers (`e_ident` ELF64 LE x86-64, zero `PT_INTERP`, zero `PT_DYNAMIC`) on every `.elf` target.
- Read-only across all integration directories including sibling-owned `greenchat-zero-libc`.

## Zero-Libc Parity Ports for Legacy `.mjs` Modules (`GSR-INTEGRATION-LEGACY-MJS-CLOSE`)
Legacy `.mjs` files in `http`, `native-http1`, and `native-json` remain untouched solely for read-only `test/` & `package.json` (`test:http`) import compatibility; standalone deterministic zero-libc ELF64 equivalents are now landed alongside them (`23/23` parity + negative tests PASS):
- `integration/http/zero-libc/gs_http_frontend_observer.elf` — `9,752 B`, SHA-256 `383ef27b702460214a5aaac7613e22a2bcbd4de116d62f1d34ccbedb1fc061d4` (covers `frontend.mjs` + `verify.mjs` observation loop: baseline + 4 seeded mutations).
- `integration/native-http1/zero-libc/gs_http1_contract_gate.elf` — `13,848 B`, SHA-256 `3052b617014bca123333d13648d01a8a8f0ffb1777691b2b174bd560cba15af7` (covers `build.mjs` `gs-code/native-http1-packed-u32-v1` 9-target registry + bundle/zero-libc gate).
- `integration/native-json/zero-libc/gs_json_runtime_codec.elf` — `13,696 B`, SHA-256 `6402b2ecdadb755d9ff4dc0ec89b5a8333dc8f5f3a35a57874705ae1072346ee` (covers `build-stream.mjs` `stateWords` + `runtime.mjs` `jsonEntries`/`packedBytes` + RFC 8259 validator).
- Remaining unported legacy JS-only directory: `integration/native-app/` (`9` `.mjs`).

## Verified Results
- Fail-closed negative & sanity suite on `integration_master_gate.elf`: `10/10 PASS` (`argc0=2`, `argc2=2`, `empty_arg=2`, `missing_root=3`, `fixture_ok=0`, `tampered_byte=9`, `missing_file=7`, `symlink=4`, `forbidden_mjs=5`, `forbidden_bak=5`).
