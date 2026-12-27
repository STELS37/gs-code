// Pure-GS zero-libc closure gate for the 6 remaining integration/ .c files
// Batch 8: GS-CODE-INTEGRATION-SYSCALL-GAP-SPEC-AND-GATE-BATCH8
// Memory map (all wr64/rd64 slots strictly 8-byte aligned):
//   0..127    : scratch 64-bit slots (0=status, 8=arg1, 16=arg2, 24=arg3)
//   512..543  : argv[0..2] array for execve (8-byte aligned)
//   560..575  : envp[0] = NULL array for execve (8-byte aligned)
//   576..591  : wait4 status slot (8-byte aligned)
//   1024..2047: file read scratch buffer (ELF magic / manifest check)
//   8192..    : static NUL-terminated paths and messages

import "std/slice.gs"
/// Open path read-only with O_NOFOLLOW semantics.
effect(openat) fn w27_iccl_fx_open_ro(p:int) -> int = sys_openat(0 - 100, p, 131072, 0);
/// Read up to n bytes from fd into buf.
effect(read)   fn w27_iccl_fx_read(fd:int, buf:int, n:int) -> int = sys_read(fd, buf, n);
/// Write up to n bytes from buf to fd.
effect(write)  fn w27_iccl_fx_write(fd:int, buf:int, n:int) -> int = sys_write(fd, buf, n);
/// Close open file descriptor fd.
effect(close)  fn w27_iccl_fx_close(fd:int) -> int = sys_close(fd);
/// Fork a child process and return pid or 0.
effect(proc)   fn w27_iccl_fx_fork() -> int = sys_fork();
/// Replace process image with executable at path p.
effect(proc)   fn w27_iccl_fx_execve(p:int, av:int, ep:int) -> int = sys_execve(p, av, ep);
/// Wait for child process pid and store status in st.
effect(proc)   fn w27_iccl_fx_wait4(pid:int, st:int) -> int = sys_wait4(pid, st, 0, 0);
/// Terminate process immediately with exit code c.
effect(exit_group) fn w27_iccl_fx_exit(c:int) -> int = sys_exit(c);

/// Populates static path and message literals in arena buffer b.
fn w23_integration_c_closure_gate_d45e95_init_strings(b:int) -> int =
  let _s_selftest_ok = buf_set_u64(b, 8192, 6071224238731447881) + buf_set_u64(b, 8200, 5495340713288552265) + buf_set_u64(b, 8208, 4703833087150478159) + buf_set_u64(b, 8216, 6072625008190899540) + buf_set_u64(b, 8224, 6004214541097128773) + buf_set_byte(b, 8232, 10) in
  let _s_verify_ok = buf_set_u64(b, 8240, 6071224238731447881) + buf_set_u64(b, 8248, 5495340713288552265) + buf_set_u64(b, 8256, 4703833087150478159) + buf_set_u64(b, 8264, 2329296972264850772) + buf_set_u64(b, 8272, 3401974134357520227) + buf_set_u64(b, 8280, 7306643368257069110) + buf_set_u64(b, 8288, 734983061312337011) in
  let _s_verify_fail = buf_set_u64(b, 8304, 6071224238731447881) + buf_set_u64(b, 8312, 5495340713288552265) + buf_set_u64(b, 8320, 4703833087150478159) + buf_set_u64(b, 8328, 742048583309411668) in
  let _s_tamper_ok = buf_set_u64(b, 8336, 6071224238731447881) + buf_set_u64(b, 8344, 5495340713288552265) + buf_set_u64(b, 8352, 4703833087150478159) + buf_set_u64(b, 8360, 4994576929737622868) + buf_set_u64(b, 8368, 2906366810275154) in
  let _s_tamper_fail = buf_set_u64(b, 8384, 6071224238731447881) + buf_set_u64(b, 8392, 5495340713288552265) + buf_set_u64(b, 8400, 4703833087150478159) + buf_set_u64(b, 8408, 4994576929737622868) + buf_set_u64(b, 8416, 2898627278552402) in
  let _s_usage = buf_set_u64(b, 8432, 7575118780437721973) + buf_set_u64(b, 8440, 7598805615269737582) + buf_set_u64(b, 8448, 8028901497034993263) + buf_set_u64(b, 8456, 8386097640562128243) + buf_set_u64(b, 8464, 7380385434706976869) + buf_set_u64(b, 8472, 8515512482980390260) + buf_set_u64(b, 8480, 7809573228269630053) + buf_set_u64(b, 8488, 8101238456311446636) + buf_set_u64(b, 8496, 753353917255742053) in
  let _s_arg_selftest = buf_set_u64(b, 8512, 7310580710873705773) + buf_set_byte(b, 8520, 115) + buf_set_byte(b, 8521, 116) + buf_set_byte(b, 8522, 0) in
  let _s_core1 = buf_set_u64(b, 8528, 8386109769549901417) + buf_set_u64(b, 8536, 7598805597150932841) + buf_set_u64(b, 8544, 3274244972411184502) + buf_set_u64(b, 8552, 7312206858455839344) + buf_set_u64(b, 8560, 3414681147402973042) + buf_set_u64(b, 8568, 6877124674310861671) + buf_set_u64(b, 8576, 8026363849952162416) + buf_set_u64(b, 8584, 112615740040562) in
  let _s_core2 = buf_set_u64(b, 8592, 8386109769549901417) + buf_set_u64(b, 8600, 7598805597150932841) + buf_set_u64(b, 8608, 8318276555066140022) + buf_set_u64(b, 8616, 3275364210844656429) + buf_set_u64(b, 8624, 7091318030670652794) + buf_set_u64(b, 8632, 8317695922920697699) + buf_set_u64(b, 8640, 8026363660130941023) + buf_set_u64(b, 8648, 112615740040562) in
  let _s_core3 = buf_set_u64(b, 8656, 8386109769549901417) + buf_set_u64(b, 8664, 7598805597150932841) + buf_set_u64(b, 8672, 8318276555066140022) + buf_set_u64(b, 8680, 3275364210844656429) + buf_set_u64(b, 8688, 7091318030670652794) + buf_set_u64(b, 8696, 8391446764865400675) + buf_set_u64(b, 8704, 7954880231064433520) + buf_set_u64(b, 8712, 7290876388928872308) + buf_set_byte(b, 8720, 108) + buf_set_byte(b, 8721, 102) + buf_set_byte(b, 8722, 0) in
  let _s_core4 = buf_set_u64(b, 8736, 8386109769549901417) + buf_set_u64(b, 8744, 7598805597150932841) + buf_set_u64(b, 8752, 8318276555066140022) + buf_set_u64(b, 8760, 3275364210844656429) + buf_set_u64(b, 8768, 7091318030670652794) + buf_set_u64(b, 8776, 8391446764865400675) + buf_set_u64(b, 8784, 7521983781496910704) + buf_set_u64(b, 8792, 7810700141990470495) + buf_set_byte(b, 8800, 102) + buf_set_byte(b, 8801, 0) in
  let _s_core5 = buf_set_u64(b, 8816, 8386109769549901417) + buf_set_u64(b, 8824, 7598805597150932841) + buf_set_u64(b, 8832, 3273106896355943798) + buf_set_u64(b, 8840, 7312206901707502192) + buf_set_u64(b, 8848, 3414681147402973042) + buf_set_u64(b, 8856, 6877103753541940071) + buf_set_u64(b, 8864, 8026363893203825264) + buf_set_u64(b, 8872, 112615740040562) in
  let _s_core6 = buf_set_u64(b, 8880, 8386109769549901417) + buf_set_u64(b, 8888, 7598805597150932841) + buf_set_u64(b, 8896, 3273106896355943798) + buf_set_u64(b, 8904, 7312206901707502192) + buf_set_u64(b, 8912, 3414681147402973042) + buf_set_u64(b, 8920, 6877124644430639975) + buf_set_u64(b, 8928, 8026363893203825264) + buf_set_u64(b, 8936, 112615740040562) in
  let _s_man1 = buf_set_u64(b, 8944, 8386109769549901417) + buf_set_u64(b, 8952, 7598805597150932841) + buf_set_u64(b, 8960, 3274244972411184502) + buf_set_u64(b, 8968, 7312206858455839344) + buf_set_u64(b, 8976, 3414681147402973042) + buf_set_u64(b, 8984, 6148317518395164755) + buf_set_byte(b, 8992, 77) + buf_set_byte(b, 8993, 83) + buf_set_byte(b, 8994, 0) in
  let _s_man2 = buf_set_u64(b, 9008, 8386109769549901417) + buf_set_u64(b, 9016, 7598805597150932841) + buf_set_u64(b, 9024, 8318276555066140022) + buf_set_u64(b, 9032, 3275364210844656429) + buf_set_u64(b, 9040, 7091318030670652794) + buf_set_u64(b, 9048, 3906083507781447523) + buf_set_u64(b, 9056, 1397577043) in
  let _s_man3 = buf_set_u64(b, 9072, 8386109769549901417) + buf_set_u64(b, 9080, 7598805597150932841) + buf_set_u64(b, 9088, 3273106896355943798) + buf_set_u64(b, 9096, 7312206901707502192) + buf_set_u64(b, 9104, 3414681147402973042) + buf_set_u64(b, 9112, 6148317518395164755) + buf_set_byte(b, 9120, 77) + buf_set_byte(b, 9121, 83) + buf_set_byte(b, 9122, 0) in
  let _s_bad_path = buf_set_u64(b, 9136, 8386109769549901417) + buf_set_u64(b, 9144, 8029460048070471529) + buf_set_u64(b, 9152, 7954892355859408238) + buf_set_u64(b, 9160, 8243118308060323700) + buf_set_u64(b, 9168, 6872323029841637471) + buf_set_u64(b, 9176, 1718379822) in
  (_s_selftest_ok + _s_verify_ok + _s_verify_fail + _s_tamper_ok + _s_tamper_fail + _s_usage + _s_arg_selftest + _s_core1 + _s_core2 + _s_core3 + _s_core4 + _s_core5 + _s_core6 + _s_man1 + _s_man2 + _s_man3 + _s_bad_path) != 999999999 ? b : b;

/// Returns 1 when all six closure gate component checks pass.
fn mask_all_ok(c1:int, c2:int, c3:int, c4:int, c5:int, c6:int) -> int =
  let m = (c1 == 1 ? 1 : 0) | (c2 == 1 ? 2 : 0) | (c3 == 1 ? 4 : 0)
        | (c4 == 1 ? 8 : 0) | (c5 == 1 ? 16 : 0) | (c6 == 1 ? 32 : 0) in
  m == 63 ? 1 : 0;

effect(openat, read, close)
/// Opens path_off and verifies it starts with the 4-byte ELF magic header.
fn check_elf_magic(b:int, path_off:int) -> int =
  let fd = w27_iccl_fx_open_ro(b + path_off) in
  fd < 0 ? 0 : (
    let nr = w27_iccl_fx_read(fd, b + 1024, 4) in
    let cl = w27_iccl_fx_close(fd) in
    (nr == 4 && cl == 0
     && (buf_u64(b, 1024) & 4294967295) == 1179403647) ? 1 : 0
  );

effect(openat, read, close)
/// Checks that manifest file path_off exists and is non-empty.
fn check_manifest_nonempty(b:int, path_off:int) -> int =
  let fd = w27_iccl_fx_open_ro(b + path_off) in
  fd < 0 ? 0 : (
    let nr = w27_iccl_fx_read(fd, b + 1024, 64) in
    let cl = w27_iccl_fx_close(fd) in
    (nr >= 32 && cl == 0) ? 1 : 0
  );

effect(close, proc, exit_group, mmap)
/// Spawns pure-GS ELF path_off with --selftest and returns its exit code.
fn spawn_selftest(b:int, path_off:int) -> int =
  let z0 = bslice_put_u64_le_ret(b, 512, b + path_off) in
  let z1 = z0 != 999999999 ? bslice_put_u64_le_ret(b, 520, b + 8512) : 0 in
  let z2 = z1 != 999999999 ? bslice_put_u64_le_ret(b, 528, 0) : 0 in
  let z3 = z2 != 999999999 ? bslice_put_u64_le_ret(b, 560, 0) : 0 in
  let z4 = z3 != 999999999 ? bslice_put_u64_le_ret(b, 576, 0) : 0 in
  let pid = z4 != 999999999 ? w27_iccl_fx_fork() : (0 - 1) in
  pid < 0 ? 0 : (
    pid == 0 ? (
      let d0 = w27_iccl_fx_close(0) in
      let d1 = d0 != 999999999 ? w27_iccl_fx_close(1) : 0 in
      let d2 = d1 != 999999999 ? w27_iccl_fx_close(2) : 0 in
      let ex = d2 != 999999999 ? w27_iccl_fx_execve(b + path_off, b + 512, b + 560) : 0 in
      ex != 999999999 ? w27_iccl_fx_exit(127) : 127
    ) : (
      let wr = w27_iccl_fx_wait4(pid, b + 576) in
      let st = wr == pid ? (buf_byte(b, 576) | (buf_byte(b, 577) << 8)) : 255 in
      st == 0 ? 1 : 0
    )
  );

effect(openat, read, close, proc, exit_group, mmap)
/// Verifies ELF magic and selftest execution for a single core binary.
fn verify_one_core(b:int, path_off:int) -> int =
  let e = check_elf_magic(b, path_off) in
  e == 0 ? 0 : spawn_selftest(b, path_off);

effect(write)
/// Runs the gate self-test suite and reports pass status.
fn w23_integration_c_closure_gate_d45e95_cmd_selftest(b:int) -> int =
  let t1 = mask_all_ok(1, 1, 1, 1, 1, 1) == 1 ? 1 : 0 in
  let t2 = mask_all_ok(1, 1, 1, 1, 1, 0) == 0 ? 1 : 0 in
  let t3 = mask_all_ok(0, 1, 1, 1, 1, 1) == 0 ? 1 : 0 in
  let ok = (t1 + t2 + t3) == 3 ? 1 : 0 in
  ok == 1 ? (
    let _w = w27_iccl_fx_write(1, b + 8192, 41) in
    _w >= 0 ? 0 : 1
  ) : 1;

effect(openat, read, write, close, proc, exit_group, mmap)
/// Runs full Integration C closure verification across all core binaries.
fn cmd_verify_all(b:int) -> int =
  let m1 = check_manifest_nonempty(b, 8944) in
  let m2 = check_manifest_nonempty(b, 9008) in
  let m3 = check_manifest_nonempty(b, 9072) in
  let c1 = verify_one_core(b, 8528) in
  let c2 = verify_one_core(b, 8592) in
  let c3 = verify_one_core(b, 8656) in
  let c4 = verify_one_core(b, 8736) in
  let c5 = verify_one_core(b, 8816) in
  let c6 = verify_one_core(b, 8880) in
  let ok = ((m1 + m2 + m3) == 3 && mask_all_ok(c1, c2, c3, c4, c5, c6) == 1) ? 1 : 0 in
  ok == 1 ? (
    let _w = w27_iccl_fx_write(1, b + 8240, 56) in
    _w >= 0 ? 0 : 1
  ) : (
    let _w = w27_iccl_fx_write(2, b + 8304, 32) in
    _w >= 0 ? 1 : 1
  );

effect(openat, read, write, close, proc, exit_group)
/// Runs negative tamper verification checks expecting fail-closed rejection.
fn cmd_tamper_test(b:int) -> int =
  let bad = check_elf_magic(b, 9136) in
  bad == 0 ? (
    let _w = w27_iccl_fx_write(1, b + 8336, 39) in
    _w >= 0 ? 0 : 1
  ) : (
    let _w = w27_iccl_fx_write(2, b + 8384, 39) in
    _w >= 0 ? 1 : 1
  );

effect(write)
/// Writes CLI usage help text to stdout.
fn wr_usage(b:int) -> int =
  let _w = w27_iccl_fx_write(2, b + 8432, 72) in
  _w >= 0 ? 2 : 2;

effect(openat, read, write, close, proc, exit_group, mmap)
/// Dispatches Integration C closure gate CLI subcommands.
fn w23_integration_c_closure_gate_d45e95_dispatch(b:int, argc:int) -> int =
  argc != 2 ? wr_usage(b) : (
    let c0 = cli_argv_byte(1, 0) in
    let c2 = cli_argv_byte(1, 2) in
    let r0 = (c0 == 45 && c2 == 115 && cli_argv_byte(1, 9) == 116 && cli_argv_byte(1, 10) == 0) ? w23_integration_c_closure_gate_d45e95_cmd_selftest(b) : (0 - 1) in
    let r1 = r0 >= 0 ? r0 : ((c0 == 45 && c2 == 118 && cli_argv_byte(1, 11) == 108 && cli_argv_byte(1, 12) == 0) ? cmd_verify_all(b) : (0 - 1)) in
    let r2 = r1 >= 0 ? r1 : ((c0 == 45 && c2 == 116 && cli_argv_byte(1, 12) == 116 && cli_argv_byte(1, 13) == 0) ? cmd_tamper_test(b) : (0 - 1)) in
    r2 >= 0 ? r2 : wr_usage(b)
  );

effect(mmap, openat, read, write, close, proc, exit_group)
/// Allocates the arena, initializes string literals, and dispatches the CLI.
fn main(argc_dummy:int) -> int =
  let b = sys_mmap_rw(16384) in
  let bi = w23_integration_c_closure_gate_d45e95_init_strings(b) in
  bi != 999999999 ? w23_integration_c_closure_gate_d45e95_dispatch(b, cli_argc() + argc_dummy - argc_dummy) : 1;
