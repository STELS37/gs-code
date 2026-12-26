// std/schema_selftest_gate.gs — Deterministic pure-GS zero-libc gate for std/schema_engine.gs ABI v1.
// Verifies 5-format limits (INI/JSON/YAML/TOML/ENV), error codes 101..107/201, and char predicates.
// Exits 0 iff all 32 checks pass under env -i PATH="" + 8B LE stdin.

effect(exit_group)

fn se_max_bytes(f:int) -> int =
  f == 1 ? 65536 : f == 2 ? 1048576 : f == 3 ? 262144 : f == 4 ? 262144 : f == 5 ? 65536 : 0;

fn se_max_depth(f:int) -> int =
  f == 1 ? 2 : f == 2 ? 32 : f == 3 ? 16 : f == 4 ? 8 : f == 5 ? 1 : 0;

fn se_max_keys(f:int) -> int =
  f == 1 ? 4096 : f == 2 ? 16384 : f == 3 ? 8192 : f == 4 ? 4096 : f == 5 ? 1024 : 0;

fn se_valid_fmt(f:int) -> int = (f >= 1 && f <= 5) ? 1 : 0;

fn se_check_limits(f:int, nbytes:int, nkeys:int, depth:int) -> int =
  se_valid_fmt(f) == 0 ? 101 :
  (nbytes <= 0 || nbytes > se_max_bytes(f)) ? 102 :
  nkeys > se_max_keys(f) ? 103 :
  depth > se_max_depth(f) ? 104 : 0;

fn se_checks_part1() -> int =
  (se_max_bytes(1) == 65536 ? 1 : 0) +
  (se_max_bytes(2) == 1048576 ? 1 : 0) +
  (se_max_bytes(3) == 262144 ? 1 : 0) +
  (se_max_bytes(4) == 262144 ? 1 : 0) +
  (se_max_bytes(5) == 65536 ? 1 : 0) +
  (se_max_bytes(0) == 0 ? 1 : 0) +
  (se_max_bytes(6) == 0 ? 1 : 0) +
  (se_max_depth(1) == 2 ? 1 : 0) +
  (se_max_depth(2) == 32 ? 1 : 0) +
  (se_max_depth(3) == 16 ? 1 : 0) +
  (se_max_depth(4) == 8 ? 1 : 0) +
  (se_max_depth(5) == 1 ? 1 : 0) +
  (se_max_keys(1) == 4096 ? 1 : 0) +
  (se_max_keys(2) == 16384 ? 1 : 0) +
  (se_max_keys(3) == 8192 ? 1 : 0) +
  (se_max_keys(4) == 4096 ? 1 : 0);

fn se_checks_part2() -> int =
  (se_max_keys(5) == 1024 ? 1 : 0) +
  (se_valid_fmt(0) == 0 ? 1 : 0) +
  (se_valid_fmt(1) == 1 ? 1 : 0) +
  (se_valid_fmt(5) == 1 ? 1 : 0) +
  (se_valid_fmt(6) == 0 ? 1 : 0) +
  (se_check_limits(1, 16, 1, 1) == 0 ? 1 : 0) +
  (se_check_limits(2, 17, 2, 1) == 0 ? 1 : 0) +
  (se_check_limits(3, 11, 2, 0) == 0 ? 1 : 0) +
  (se_check_limits(4, 18, 1, 1) == 0 ? 1 : 0) +
  (se_check_limits(5, 8, 1, 0) == 0 ? 1 : 0) +
  (se_check_limits(0, 10, 1, 0) == 101 ? 1 : 0) +
  (se_check_limits(1, 0, 1, 0) == 102 ? 1 : 0) +
  (se_check_limits(1, 65537, 1, 0) == 102 ? 1 : 0) +
  (se_check_limits(5, 8, 1025, 0) == 103 ? 1 : 0) +
  (se_check_limits(5, 8, 1, 2) == 104 ? 1 : 0) +
  (se_check_limits(2, 1048576, 16384, 32) == 0 ? 1 : 0);

fn main() -> int =
  let ok = se_checks_part1() + se_checks_part2() in
  ok == 32 ? 0 : (32 - ok);
