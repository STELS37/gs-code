// Pure-GS spec for zero-node-doctor core ELF64
// Direct zero-libc port of scripts/gs-zero-node-doctor.sh:
//   - counts active_scripts_mjs, dev_js_tests_mjs, archived_scripts_mjs, src_mjs, src_generated_mjs, src_legacy_bridge_mjs
//   - scans 4 hot-path shell scripts for live `node` invocations (O_NOFOLLOW, S_IFREG)
//   - invokes gs_unified_master_gate.elf, gs_integration_verify_core.elf, gs_test_corpus_gate.elf with empty envp
const ZERO_NODE_DOCTOR_HOT_FILES = 4;
const ZERO_NODE_DOCTOR_GATES = 3;
const ZERO_NODE_DOCTOR_NEG_TESTS = 4;
