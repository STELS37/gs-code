// Pure-GS zero-libc port of src/mcp-stdio.mjs deployment-exec & recovery guards (W89).
// Mirrors lines 2841-2940. All flag args are unsigned to satisfy uint32 ABI cleanly.
// Scalar ABI (8 int64 inputs, 1 int64 result): (mode, a, b, c, d, e, f, g)
//   mode=0: selftest() -> 0 PASS, 1..15 fail code
//   mode=1: activate_name_ok(is_undef, text_ok) -> 1 ok, 0 invalid
//   mode=2: current_active_ok(has_active) -> 1 ok, 0 no_active
//   mode=3: recover_target_ok(rev_ok, has_release, release_rev, active_rev) -> 1 ok, 0 reject
//   mode=4: recover_candidate_ok(cand_rev, active_rev, min_rev) -> 1 eligible, 0 skip
//   mode=5: recover_last_guard(has_active, has_current_error) -> 0 proceed, 1 no_active, 2 already_verified
//   mode=6: run_active_args_ok(is_known_store, is_uint8array) -> 1 ok, 0 reject
//   mode=7: borrowed_fd_setup_ok(has_region, is_dynamic, is_int_fd, is_nonneg_fd, is_file) -> 0 ok, 1 no_region_check, 2 dynamic, 3 bad_fd
//   mode=8: borrowed_fd_extent_ok(is_file, file_size, offset, bytes) -> 1 ok, 0 bad_extent
//   mode=9: borrowed_file_unchanged(size_eq, mtime_eq, ctime_eq, nlink_eq) -> 1 unchanged, 0 changed
//   mode=10: plain_exec_fd_ok(has_fd) -> 1 ok (no unexpected fd), 0 unexpected

fn activate_name_ok(is_undef:int, text_ok:int) -> int =
  (is_undef != 0 || text_ok != 0) ? 1 : 0;

fn current_active_ok(has_active:int) -> int =
  has_active != 0 ? 1 : 0;

fn recover_target_ok(rev_ok:int, has_release:int, release_rev:int, active_rev:int) -> int =
  (rev_ok != 0 && has_release != 0 && release_rev != active_rev) ? 1 : 0;

fn recover_candidate_ok(cand_rev:int, active_rev:int, min_rev:int) -> int =
  (cand_rev < active_rev && cand_rev >= min_rev) ? 1 : 0;

fn recover_last_guard(has_active:int, has_current_error:int) -> int =
  has_active == 0 ? 1 : (has_current_error == 0 ? 2 : 0);

fn run_active_args_ok(is_known_store:int, is_uint8array:int) -> int =
  (is_known_store != 0 && is_uint8array != 0) ? 1 : 0;

fn borrowed_fd_setup_ok(has_region:int, is_dynamic:int, is_int_fd:int, is_nonneg_fd:int, is_file:int) -> int =
  has_region == 0 ? 1 :
  (is_dynamic != 0 ? 2 :
  ((is_int_fd != 0 && is_nonneg_fd != 0 && is_file != 0) ? 0 : 3));

fn borrowed_fd_extent_ok(is_file:int, file_size:int, offset:int, bytes:int) -> int =
  (is_file != 0 && file_size >= offset + bytes) ? 1 : 0;

fn borrowed_file_unchanged(size_eq:int, mtime_eq:int, ctime_eq:int, nlink_eq:int) -> int =
  (size_eq != 0 && mtime_eq != 0 && (ctime_eq != 0 || nlink_eq == 0)) ? 1 : 0;

fn plain_exec_fd_ok(has_fd:int) -> int =
  has_fd == 0 ? 1 : 0;

fn selftest() -> int =
  activate_name_ok(1, 0) != 1 ? 1 :
  (activate_name_ok(0, 0) != 0 ? 2 :
  (current_active_ok(1) != 1 ? 3 :
  (recover_target_ok(1, 1, 4, 5) != 1 ? 4 :
  (recover_target_ok(1, 1, 5, 5) != 0 ? 5 :
  (recover_candidate_ok(4, 5, 2) != 1 ? 6 :
  (recover_candidate_ok(1, 5, 2) != 0 ? 7 :
  (recover_last_guard(0, 1) != 1 ? 8 :
  (recover_last_guard(1, 0) != 2 ? 9 :
  (run_active_args_ok(1, 0) != 0 ? 10 :
  (borrowed_fd_setup_ok(1, 1, 1, 1, 1) != 2 ? 11 :
  (borrowed_fd_setup_ok(1, 0, 1, 1, 1) != 0 ? 12 :
  (borrowed_fd_extent_ok(1, 100, 40, 60) != 1 ? 13 :
  (borrowed_file_unchanged(1, 1, 0, 1) != 0 ? 14 :
  (plain_exec_fd_ok(1) != 0 ? 15 : 0))))))))))))));

fn main(mode:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int) -> int =
  mode == 0 ? selftest() :
  (mode == 1 ? activate_name_ok(a, b) :
  (mode == 2 ? current_active_ok(a) :
  (mode == 3 ? recover_target_ok(a, b, c, d) :
  (mode == 4 ? recover_candidate_ok(a, b, c) :
  (mode == 5 ? recover_last_guard(a, b) :
  (mode == 6 ? run_active_args_ok(a, b) :
  (mode == 7 ? borrowed_fd_setup_ok(a, b, c, d, e) :
  (mode == 8 ? borrowed_fd_extent_ok(a, b, c, d) :
  (mode == 9 ? borrowed_file_unchanged(a, b, c, d) :
  (mode == 10 ? plain_exec_fd_ok(a) : -99))))))))));
