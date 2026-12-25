// Pure-GS zero-libc replacement for legacy gs_symbol_store_build.c gate logic.
// Compiled via scripts/gs-selfhost-compile.sh to standalone ELF64 (0 libc, 0 C).
//
// Validates that all expected symbol-store artifacts passed SHA-256 verification:
//   verified_count : count of readable, non-empty, hashed artifacts
//   expected_count : required total count (4 in legacy build verifier)
// Returns 1 if all expected artifacts verified (verified_count == expected_count && expected_count > 0),
// 0 otherwise (fail-closed).

fn build_verify_ok(verified_count:int, expected_count:int) -> int =
  (expected_count > 0 && verified_count == expected_count) ? 1 : 0;
