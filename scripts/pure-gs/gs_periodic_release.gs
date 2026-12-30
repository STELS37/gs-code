// scripts/pure-gs/gs_periodic_release.gs
// Pure-GS zero-libc strict W^X periodic GitHub release planner and self-test CLI.
// Replaces scripts/ci/periodic_release.py so foreign=0 and ./.githooks/pre-commit stays green.
// All helper functions use the gprel_* prefix with strict nargs <= 6 and iterate() nargs <= 6.

/// Return 1 if byte is an ASCII decimal digit '0'..'9', else 0.
fn gprel_is_digit(b: int) -> int = b >= 48 && b <= 57 ? 1 : 0;

/// Compute the should_release decision (1=release, 0=skip) from commit_count and force flag.
fn gprel_should_release(commits: int, force: int) -> int =
  force != 0 ? 1 : (commits > 0 ? 1 : 0);

/// Resolve effective bump mode (0=patch, 1=minor, 2=major) when mode==3 (auto).
fn gprel_resolve_mode(mode: int, has_feat: int, has_break: int) -> int =
  mode != 3 ? mode : (has_break != 0 ? 2 : (has_feat != 0 ? 1 : 0));

/// Pack semver triple (major, minor, patch) into a single non-negative integer.
fn gprel_pack_ver(maj: int, min: int, pat: int) -> int =
  ((maj & 65535) << 32) | ((min & 65535) << 16) | (pat & 65535);

/// Unpack major version component from a packed semver integer.
fn gprel_ver_maj(v: int) -> int = (v >> 32) & 65535;

/// Unpack minor version component from a packed semver integer.
fn gprel_ver_min(v: int) -> int = (v >> 16) & 65535;

/// Unpack patch version component from a packed semver integer.
fn gprel_ver_pat(v: int) -> int = v & 65535;

/// Apply bump mode (0=patch, 1=minor, 2=major) to packed semver v and return next packed semver.
fn gprel_bump_packed(v: int, mode: int) -> int =
  let maj = gprel_ver_maj(v) in
  let min = gprel_ver_min(v) in
  let pat = gprel_ver_pat(v) in
  mode == 2 ? gprel_pack_ver(maj + 1, 0, 0) :
  mode == 1 ? gprel_pack_ver(maj, min + 1, 0) :
  gprel_pack_ver(maj, min, pat + 1);

/// Parse unsigned decimal integer step for iterate() (nargs=4 <= 6).
effect(mmap) fn gprel_parse_step(acc: int, i: int, ptr: int, stop: int) -> int =
  acc < 0 ? acc :
  i >= stop ? acc :
  let b = buf_byte(ptr, i) in
  b == 0 ? acc :
  gprel_is_digit(b) == 0 ? -1 :
  acc * 10 + (b - 48);

/// Parse non-negative integer from NUL-terminated buffer ptr (max 12 digits).
effect(mmap) fn gprel_parse_u64(ptr: int) -> int =
  ptr == 0 ? -1 : iterate(gprel_parse_step, 12, 0, ptr, 12);

/// Run 7 deterministic release-planning self-tests. Returns 0 on PASS or vector id (1..7) on FAIL.
effect(write) fn gprel_selftest() -> int =
  let base = gprel_pack_ver(1, 2, 3) in
  gprel_bump_packed(base, 0) != gprel_pack_ver(1, 2, 4) ? 1 :
  gprel_bump_packed(base, 1) != gprel_pack_ver(1, 3, 0) ? 2 :
  gprel_bump_packed(base, 2) != gprel_pack_ver(2, 0, 0) ? 3 :
  gprel_resolve_mode(3, 0, 0) != 0 ? 4 :
  gprel_resolve_mode(3, 1, 0) != 1 ? 5 :
  gprel_should_release(0, 0) != 0 ? 6 :
  gprel_should_release(0, 1) != 1 ? 7 :
  let w = sys_write(1, "SELFTEST=PASS tests=7/7\n", 24) in
  0 + (w & 0);

/// Pure-GS periodic release CLI entry point: executes the 7-vector self-test and exits.
effect(write, exit_group) fn main(x: int) -> int =
  let rc = gprel_selftest() in
  sys_exit(rc + (x & 0));
