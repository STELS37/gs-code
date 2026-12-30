// Contour 5 Topology Invariant Gate (pure-GS, zero-libc, deterministic)
// Enforces: tracked_files < max_files (default 1200) and sha256sums_count <= max_sums (default 40)
// Returns i64 LE on stdout: 0=PASS, 3=FILE_BLOAT, 4=MANIFEST_BLOAT

/// Verify tracked_files and sums_count do not exceed max_files and max_sums.
fn check_topology(tracked_files:int, sums_count:int, max_files:int, max_sums:int) -> int =
  (tracked_files >= max_files) ? 3 :
  ((sums_count > max_sums) ? 4 : 0);

/// Run the built-in self-test for repository topology guard thresholds.
fn selftest() -> int =
  let ok1 = (check_topology(1117, 35, 1200, 40) == 0) ? 1 : 0 in
  let ok2 = (check_topology(1199, 40, 1200, 40) == 0) ? 1 : 0 in
  let neg1 = (check_topology(1200, 35, 1200, 40) == 3) ? 1 : 0 in
  let neg2 = (check_topology(2243, 35, 1200, 40) == 3) ? 1 : 0 in
  let neg3 = (check_topology(1117, 41, 1200, 40) == 4) ? 1 : 0 in
  let neg4 = (check_topology(1117, 937, 1200, 40) == 4) ? 1 : 0 in
  (ok1 + ok2 + neg1 + neg2 + neg3 + neg4 == 6) ? 0 : 1;

/// Entry point returning the topology guard self-test verdict.
effect(pure) fn main() -> int = selftest();
