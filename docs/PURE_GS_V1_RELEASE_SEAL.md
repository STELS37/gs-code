# Pure-GS v1.0 Release Seal (`pure-gs-v1.0-six-shifts`)

- **Sealed at (UTC):** `2026-12-25`
- **Verified Tree HEAD:** `f773f8ad5c7ecf44e866259ef851c42877fc3200` (includes `scripts/test-gs-symbol-store.sh` retarget fix over `1f90514a` / `8efcc4c3` / `1fb4d25c` / `dcc6eb63`)
- **Verification Log SHA-256:** `bfe07e696e000c73fa8daa568a99e62cd3dd6999d7308606b1202e252f5f8caa` (`/tmp/gs-v1-seal-verify2.log`)
- **Runtime Seal SHA-256:** `2fe8ea80721f7bdccd50f163abf9329998be81e916622693cdd4156d3eef3427` (`artifacts=6 total_bytes=231717 zero_deps=1 release_ok=1`)
- **Tag:** `pure-gs-v1.0-six-shifts` (created on `origin/main` strictly after `GS_DOCTOR_GATE_RC=0`)

## 1. End-to-End Gate Summary

| Gate | Status | Verified Output |
|---|---|---|
| `scripts/gs doctor` | `PASS` | `GS_DOCTOR_GATE_RC=0` |
| `scripts/test-zero-node-all.sh` | `PASS` | `GS_ZERO_NODE_ALL=PASS (steps=24 passed=24 failed=0 total_ms=87254 zero_node=1)` |
| `scripts/gs-self-test.sh` | `PASS` | `GS_NATIVE_SELF_TEST=1270/1270_PASS (fail=0)` |
| Internal verifiers | `PASS` | `GS_ALL_INT_VERIFIERS=146/146_PASS (fail=0)` |
| `scripts/seal-native-runtime.sh --check` | `PASS` | `GS_SEAL_NATIVE_RUNTIME=PASS (artifacts=6 total_bytes=231717 zero_deps=1 release_ok=1)` |
| Manifest & ABI sync | `PASS` | `GS_MANIFEST_ABI_SYNC=PASS (apps=6 s1_s5=223413B launcher=9776B drift=0)` |
| Compiler driver sync | `PASS` | `GS_COMPILER_DRIVER_SYNC=PASS (drivers=3 smoke_default=canonical s1_s5=223413B drift=0)` |
| Zero-node doctor | `PASS` | `GS_ZERO_NODE_DOCTOR=PASS (hot_node_calls=0 active_scripts_mjs=2 archived_scripts_mjs=118 src_mjs=377 src_generated_mjs=0 src_legacy_bridge_mjs=0)` |
| Stdlib imports gate | `PASS` | `GS_STDLIB_IMPORTS_GATE=PASS (manifest=49 deps=47 elf=16947B sum=202431 cycle_guard=OK)` |
| Skip ABI Waves 1–3 | `PASS` | `GS_SKIP_ABI_WAVE1_HIGH_ARITY=PASS`, `GS_SKIP_ABI_WAVE2_NINTS=PASS`, `GS_SKIP_ABI_WAVE3_TEXT_RET=PASS` |
| Zero-libc MCP stdio | `PASS` | `GS_MCP_STDIO_ZERO_LIBC=PASS (elf=17120 bytes, tools=9, methods=5, zero_libc=1, det=1)` |
| Guard binaries | `PASS` | `GS_DOCTOR_ELF=OK guard_ok=6 guard_miss=0 s1_s5_bytes=223413 tmp_residue=0` |

Note: `GS_SRC_ADAPTERS_ROOT=FAIL` appeared as a non-fatal diagnostic line inside `scripts/gs doctor` while `GS_DOCTOR_GATE_RC=0` remained green.

## 2. Six Closed Shifts (`6/6 DONE`)

| Shift | Status | Verified Output |
|---|---|---|
| Shift #1: Bitwise / Frame ABI | `DONE` (`RC=0`) | `GS_SHIFT1_BITWISE_FRAME_ABI=PASS ops=5/5 x86_64=single_insn bit_elf_bytes=2035 hot_elf_bytes=2163 regions=0 zero_libc=1 det=1 parity=5/5 hot100k_ms=12` |
| Shift #2: Native Authoring Kernel v2 | `DONE` (`RC=0`) | `GS_NATIVE_AUTHORING=PASS version=v2-full-closure elf_bytes=3047 auth_core_bytes=38344 wp_core_bytes=34048 zero_libc=1 det=1 sed=0 awk=0 node=0 python=0 selftest=12/12 wp_repair=1 compile_roundtrip=1` |
| Shift #3: Symbol-Level Semantic Store | `DONE` (`RC=0`) | `GS_SYMBOL_STORE=PASS zero_libc=1 det=1 elf_bytes=3159` + `GS_SYMBOL_STORE_SMOKE=PASS core_elf_bytes=21024 query=OK deps=OK graph=OK invalidate=OK roundtrip_sha=EXACT mutation=OK backup=OK restore_sha=EXACT neg=4/4 zero_libc=1` |
| Shift #4: Modular Incremental Build (S2 + S4) | `DONE` (`RC=0`) | `GS_MODULAR_INC_S2S4=PASS cold_ms=306 warm_ms=250 inv_ms=383 sym_reuse=2/3 myvpn_cold_ms=335 myvpn_warm_ms=209 myvpn_inv_ms=351 myvpn_sym_reuse=1/2 sha_match=1 zero_node=1 cold_mc=22da6e950ebd inv_mc=b9756e0c5285` |
| Shift #5: Capability-Based Zero-Libc I/O Runtime | `DONE` (`RC=0`) | `GS_CAP_RUNTIME_FULL=PASS zero_libc=1 det=1 elf_bytes=8819 schema=1 effect_check=PASS token_matrix=10/10 zero_node=1` |
| Shift #6: Agentic Arena Benchmark + Evolution Protocol | `DONE` (`RC=0`) | `GS_ARENA_EVOLUTION=PASS zero_libc=1 det=1 elf_bytes=2307 tasks=16/16 evo_sealed=1 reg_gate=PASS neg_tests=4/4 zero_node=1` |

## 3. Core Compiler Stack (`S1–S5`, `223,413 B`) & Launcher (`9,776 B`)

| Artifact | Bytes | SHA-256 |
|---|---:|---|
| `selfhost-pure-gs/gen/native-record-elf-linker-linux.elf` | `21089` | `7c89ea5932df7fc9a0ebfd2b5550620ea373f7553ddce7cf3e5d5e9258aa9be8` |
| `selfhost-pure-gs/gen/native-record-emitter-linux.elf` | `61889` | `15c8e030905c4312918e3b950a94ef76be726f153dd54fdf786a112f51eabebd` |
| `selfhost-pure-gs/gen/native-record-projector-linux.elf` | `57681` | `850206b6b4ee67e4a8ce2070f6325d8b9d3cf6012c48b2d428bf8bbb11c7a3c6` |
| `selfhost-pure-gs/gen/native-source-inventory-builder-linux.elf` | `51121` | `bf12216c3614752a879d7f9ffcf42e1d5f1871f5c50a1517c214f47b117229b7` |
| `selfhost-pure-gs/gen/native-source-inventory-resolver-linux.elf` | `31633` | `133b6c2b6e0361279b1b954038fae8d58e3a848d1bb446775335e82288e72ba7` |
| `selfhost-pure-gs/bin/gs_launcher_p2.elf` | `9776` | `72e921b40d0eab84b59f80df073fb376ae9cb34da71c3283942f20e8f041be3b` |

## 4. Shift Tool Binaries (`tools/*/*.elf`)

| Artifact | Bytes | SHA-256 |
|---|---:|---|
| `tools/gs-arena/gs_arena_score_kernel.elf` | `2307` | `ca606d6aa39b553e9520b0fdbe78c6df08ea6c342c5612e3dbdff4b02dfd82b7` |
| `tools/gs-cap-runtime/gs_cap_token_kernel.elf` | `8819` | `e29f54667c205d55be837c62f4959ab8a476f4710187ccf7eb7f5eb7ee9988e4` |
| `tools/gs-native-authoring/gs_authoring_kernel.elf` | `3047` | `b22e6be45ade5a79de91b55a96ee990e847010931b51fc0b968d9c4f362ecb53` |
| `tools/gs-symbol-store/gs_symbol_store_core.elf` | `21024` | `ee3fb5d39f0494c1fd22cc364fc738a4de69f4d542a0041ebbece7dba8f4af91` |
| `tools/gs-symbol-store/gs_symbol_store_kernel.elf` | `3159` | `a5a5b7776a3727aaeef61e8906cfe8aaab6d4c766c738dc5b418fd6775a0a1e5` |

## 5. `apps/pure-gs/manifest.json` (`pure-gs-revolution-v2`, `drift=0`)

| App | Version | Entry Function | Scalars | `source_bytes` | `source_sha256` |
|---|---|---|---:|---:|---|
| `greenchat` | `v56` | `gc26_unified_core_step` | `16` | `89855` | `da4725799cc984d5806eedc9b23adb6ef51aa4719a7152c7358e8a7796d67e3e` |
| `office-managers-os` | `v113` | `om_gs_governance_v113` | `8` | `64768` | `14a7546bcc1d042360d81517647827c642af0115ff89c8c9e3dedeea2920fafa` |
| `myvpn` | `v326` | `mvpn_unified_migration_v326_decide` | `15` | `18191` | `4bc531e9e87893971cc3b97b7f7f90bd4fbcf2901092c398efe3bdf4f9371f1f` |
| `slteshka` | `v102` | `slteshka_security_engine_v102` | `15` | `140733` | `447001665a73d959129382de71b64aaec7dd906eb1bbce4fe6acf6d0c8827f77` |
| `ledger` | `v196` | `verify_ledger_record_v74` | `15` | `63641` | `1a474bb7eb6dd84f378aa673ac448bf616d5e35716372b1d243a0258cc1d6ff4` |
| `tender` | `v141` | `ts_engine_v28` | `6` | `105636` | `e26390a773f3f55acbb97c4289320a9178b95f9557e437a838c6715bc61a0881` |
