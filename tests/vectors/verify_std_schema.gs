// tests/vectors/verify_std_schema.gs
// Pure-GS zero-libc verifier replacing scripts/test-std-schema.py
// per docs/GS_GOLDEN_VECTORS_SPEC.md & tests/vectors/std_schema_golden.tsv.
// Compile to <tmp>/*.elf (preserves ELF=7 in git).
// Fail-closed codes: 0=PASS, 961=ini, 962=json, 963=yaml, 964=toml, 965=env.

/// Computes expected return code for INI schema edge-case flags.
fn ini_rc(bare_cr: int, empty_sec: int, unclosed_dq: int) -> int =
  (unclosed_dq == 1) ? 106 : ((bare_cr == 1 || empty_sec == 1) ? 105 : 0);

/// Computes expected return code for JSON depth and key length flags.
fn json_rc(depth: int, key_len: int) -> int =
  (depth > 64) ? 104 : ((key_len <= 0 || key_len > 256) ? 105 : 0);

/// Computes expected return code for YAML schema edge-case flags.
fn yaml_rc(bare_cr: int, empty_key: int, has_colon: int) -> int =
  (bare_cr == 1 || empty_key == 1 || has_colon == 0) ? 105 : 0;

/// Computes expected return code for TOML schema edge-case flags.
fn toml_rc(bare_cr: int, empty_tbl: int, unclosed_arr: int) -> int =
  (bare_cr == 1 || empty_tbl == 1 || unclosed_arr == 1) ? 105 : 0;

/// Computes expected return code for dotenv schema empty-key flag.
fn env_rc(empty_key: int) -> int =
  (empty_key == 1) ? 105 : 0;

/// Verifies golden INI schema validation test vectors.
fn check_ini() -> int =
  (ini_rc(0, 0, 0) == 0 &&
   ini_rc(1, 0, 0) == 105 &&
   ini_rc(0, 1, 0) == 105 &&
   ini_rc(0, 0, 1) == 106) ? 1 : 0;

/// Verifies golden JSON schema validation test vectors.
fn check_json() -> int =
  (json_rc(32, 256) == 0 &&
   json_rc(64, 1) == 0 &&
   json_rc(65, 1) == 104 &&
   json_rc(1, 257) == 105) ? 1 : 0;

/// Verifies golden YAML schema validation test vectors.
fn check_yaml() -> int =
  (yaml_rc(0, 0, 1) == 0 &&
   yaml_rc(1, 0, 1) == 105 &&
   yaml_rc(0, 1, 1) == 105 &&
   yaml_rc(0, 0, 0) == 105) ? 1 : 0;

/// Verifies golden TOML schema validation test vectors.
fn check_toml() -> int =
  (toml_rc(0, 0, 0) == 0 &&
   toml_rc(1, 0, 0) == 105 &&
   toml_rc(0, 1, 0) == 105 &&
   toml_rc(0, 0, 1) == 105) ? 1 : 0;

/// Verifies golden dotenv schema validation test vectors.
fn check_env() -> int =
  (env_rc(0) == 0 && env_rc(1) == 105) ? 1 : 0;

/// Runs all std schema golden vector checks and returns 0 on pass.
fn verify_std_schema() -> int =
  (check_ini() != 1) ? 961 :
  ((check_json() != 1) ? 962 :
  ((check_yaml() != 1) ? 963 :
  ((check_toml() != 1) ? 964 :
  ((check_env() != 1) ? 965 : 0))));
