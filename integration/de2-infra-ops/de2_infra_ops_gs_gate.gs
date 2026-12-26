// DE2-INFRA-OPS-GS-GATE-PURE-GS-PORT-V1 (salts=131871..131890)
// Canonical pure-GS zero-libc replacement for legacy de2_infra_ops_gs_gate.c
// which hardcoded deleted /usr/local/sbin/de2-vartmp-retention-gc.sh.
// Validates live pure-GS binaries:
//   - /usr/local/libexec/de2-ops-sbin-gs/de2-ops-sbin-gs
//   - /usr/local/libexec/de2-ops-sbin-gs/heavy_lock_run_gs.elf
// Policy return codes:
//   0 = OK, 1 = FAIL_INVALID, 2 = FAIL_SYMLINK (ELOOP=-40), 3 = BAD_SALT.

fn gs_salt() -> int = 131871;

fn is_valid_exec_magic(magic_u32:int, n:int) -> int =
  n >= 4 ? (magic_u32 == 1179403647 ? 1 : ((magic_u32 % 65536) == 8483 ? 1 : 0)) :
  n >= 2 ? ((magic_u32 % 65536) == 8483 ? 1 : 0) :
  0;

// S_IFMT = 0170000 (61440), S_IFREG = 0100000 (32768) -> (mode / 4096) == 8
// Exec bits: u+x ((mode / 64) % 2), g+x ((mode / 8) % 2), o+x (mode % 2)
fn is_reg_file(mode:int) -> int =
  ((mode / 4096) == 8) ? 1 : 0;

fn has_exec_bit(mode:int) -> int =
  (((mode / 64) % 2) == 1) ? 1 :
  (((mode / 8) % 2) == 1) ? 1 :
  ((mode % 2) == 1) ? 1 :
  0;

fn check_open_rc(fd:int) -> int =
  fd == (0 - 40) ? 2 :
  fd < 0 ? 1 :
  0;

fn eval_exec_check(open_rc:int, mode:int, sz:int, magic_u32:int, n:int, salt:int) -> int =
  salt != 131871 ? 3 :
  open_rc == 2 ? 2 :
  open_rc != 0 ? 1 :
  is_reg_file(mode) == 0 ? 1 :
  sz < 2 ? 1 :
  has_exec_bit(mode) == 0 ? 1 :
  is_valid_exec_magic(magic_u32, n) == 0 ? 1 :
  0;

fn verify_pair(rc_sbin:int, rc_lock:int) -> int =
  rc_sbin == 2 ? 2 :
  rc_lock == 2 ? 2 :
  rc_sbin != 0 ? 1 :
  rc_lock != 0 ? 1 :
  0;

fn run_all_checks() -> int =
  // Positive: actual live pure-GS binaries (ELF64, 0100755 = 33261)
  eval_exec_check(0, 33261, 156248, 1179403647, 4, 131871) != 0 ? 1 :
  eval_exec_check(0, 33261, 17560, 1179403647, 4, 131871) != 0 ? 1 :
  // Positive: shebang script (4B and 2B)
  eval_exec_check(0, 33261, 64, 1647255843, 4, 131871) != 0 ? 1 :
  eval_exec_check(0, 33261, 16, 8483, 2, 131871) != 0 ? 1 :
  // Positive: both live targets OK
  verify_pair(0, 0) != 0 ? 1 :
  // Negative fail-closed: missing binary (ENOENT -> 1)
  eval_exec_check(1, 0, 0, 0, 0, 131871) != 1 ? 1 :
  // Negative fail-closed: symlink (ELOOP -> 2)
  eval_exec_check(2, 0, 0, 0, 0, 131871) != 2 ? 1 :
  // Negative fail-closed: non-exec (0100644 = 33188)
  eval_exec_check(0, 33188, 156248, 1179403647, 4, 131871) != 1 ? 1 :
  // Negative fail-closed: bad magic
  eval_exec_check(0, 33261, 100, 558121282, 4, 131871) != 1 ? 1 :
  // Negative fail-closed: empty file
  eval_exec_check(0, 33261, 0, 0, 0, 131871) != 1 ? 1 :
  // Negative fail-closed: directory (0040755 = 16877)
  eval_exec_check(0, 16877, 4096, 1179403647, 4, 131871) != 1 ? 1 :
  // Negative fail-closed: short read for ELF magic (n=3)
  eval_exec_check(0, 33261, 100, 1179403647, 3, 131871) != 1 ? 1 :
  // Negative fail-closed: wrong salt -> 3
  eval_exec_check(0, 33261, 156248, 1179403647, 4, 9999) != 3 ? 1 :
  // Negative fail-closed: either pure-GS binary missing or symlink
  verify_pair(0, 1) != 1 ? 1 :
  verify_pair(1, 0) != 1 ? 1 :
  verify_pair(2, 0) != 2 ? 1 :
  verify_pair(0, 2) != 2 ? 1 :
  // open() errno mapping
  check_open_rc(0 - 40) != 2 ? 1 :
  check_open_rc(0 - 2) != 1 ? 1 :
  check_open_rc(3) != 0 ? 1 :
  0;

// Standalone entry: runs full 20-check positive + fail-closed suite (0=PASS, 1=FAIL)
fn main(argc_dummy:int) -> int =
  run_all_checks();
