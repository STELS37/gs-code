// Entry module of greenchat_subsystems_core.gs (Contour 5, <60KB)
// Compile: --dep greenchat_subsystems_core_p0.gs --dep greenchat_subsystems_core_p1.gs --dep greenchat_subsystems_core_p2.gs


effect(mmap, write)
fn dispatch_b1(b:int, argc:int) -> int =
  let r0 = (((argv_len(b, 1) == 14 && cli_argv_byte(1, 0) == 117 && cli_argv_byte(1, 1) == 115 && cli_argv_byte(1, 2) == 101 && cli_argv_byte(1, 3) == 114 && cli_argv_byte(1, 4) == 110 && cli_argv_byte(1, 5) == 97 && cli_argv_byte(1, 6) == 109 && cli_argv_byte(1, 7) == 101 && cli_argv_byte(1, 8) == 45 && cli_argv_byte(1, 9) == 99 && cli_argv_byte(1, 10) == 104 && cli_argv_byte(1, 11) == 101 && cli_argv_byte(1, 12) == 99 && cli_argv_byte(1, 13) == 107) && argc == 3) ? cmd_username_check(b) : -1) in
  let r1 = r0 >= 0 ? r0 : (((argv_len(b, 1) == 13 && cli_argv_byte(1, 0) == 109 && cli_argv_byte(1, 1) == 115 && cli_argv_byte(1, 2) == 103 && cli_argv_byte(1, 3) == 45 && cli_argv_byte(1, 4) == 107 && cli_argv_byte(1, 5) == 105 && cli_argv_byte(1, 6) == 110 && cli_argv_byte(1, 7) == 100 && cli_argv_byte(1, 8) == 45 && cli_argv_byte(1, 9) == 109 && cli_argv_byte(1, 10) == 105 && cli_argv_byte(1, 11) == 109 && cli_argv_byte(1, 12) == 101) && argc == 4) ? cmd_msg_kind_mime(b) : -1) in
  let r2 = r1 >= 0 ? r1 : (((argv_len(b, 1) == 17 && cli_argv_byte(1, 0) == 109 && cli_argv_byte(1, 1) == 115 && cli_argv_byte(1, 2) == 103 && cli_argv_byte(1, 3) == 45 && cli_argv_byte(1, 4) == 112 && cli_argv_byte(1, 5) == 104 && cli_argv_byte(1, 6) == 121 && cli_argv_byte(1, 7) == 115 && cli_argv_byte(1, 8) == 105 && cli_argv_byte(1, 9) == 99 && cli_argv_byte(1, 10) == 97 && cli_argv_byte(1, 11) == 108 && cli_argv_byte(1, 12) == 45 && cli_argv_byte(1, 13) == 107 && cli_argv_byte(1, 14) == 105 && cli_argv_byte(1, 15) == 110 && cli_argv_byte(1, 16) == 100) && argc == 3) ? cmd_msg_physical_kind(b) : -1) in
  let r3 = r2 >= 0 ? r2 : (((argv_len(b, 1) == 13 && cli_argv_byte(1, 0) == 109 && cli_argv_byte(1, 1) == 115 && cli_argv_byte(1, 2) == 103 && cli_argv_byte(1, 3) == 45 && cli_argv_byte(1, 4) == 100 && cli_argv_byte(1, 5) == 114 && cli_argv_byte(1, 6) == 97 && cli_argv_byte(1, 7) == 102 && cli_argv_byte(1, 8) == 116 && cli_argv_byte(1, 9) == 45 && cli_argv_byte(1, 10) == 103 && cli_argv_byte(1, 11) == 101 && cli_argv_byte(1, 12) == 110) && argc == 3) ? cmd_msg_draft_gen(b) : -1) in
  let r4 = r3 >= 0 ? r3 : (((argv_len(b, 1) == 11 && cli_argv_byte(1, 0) == 110 && cli_argv_byte(1, 1) == 101 && cli_argv_byte(1, 2) == 116 && cli_argv_byte(1, 3) == 103 && cli_argv_byte(1, 4) == 117 && cli_argv_byte(1, 5) == 97 && cli_argv_byte(1, 6) == 114 && cli_argv_byte(1, 7) == 100 && cli_argv_byte(1, 8) == 45 && cli_argv_byte(1, 9) == 105 && cli_argv_byte(1, 10) == 112) && argc == 3) ? cmd_netguard_ip(b) : -1) in
  let r5 = r4 >= 0 ? r4 : (((argv_len(b, 1) == 16 && cli_argv_byte(1, 0) == 111 && cli_argv_byte(1, 1) == 112 && cli_argv_byte(1, 2) == 115 && cli_argv_byte(1, 3) == 45 && cli_argv_byte(1, 4) == 108 && cli_argv_byte(1, 5) == 111 && cli_argv_byte(1, 6) == 99 && cli_argv_byte(1, 7) == 107 && cli_argv_byte(1, 8) == 45 && cli_argv_byte(1, 9) == 116 && cli_argv_byte(1, 10) == 105 && cli_argv_byte(1, 11) == 109 && cli_argv_byte(1, 12) == 101 && cli_argv_byte(1, 13) == 111 && cli_argv_byte(1, 14) == 117 && cli_argv_byte(1, 15) == 116) && argc == 3) ? cmd_ops_lock_timeout(b) : -1) in
  r5;

effect(mmap, write)
fn dispatch_b(b:int, argc:int) -> int =
  let r0 = dispatch_b0(b, argc) in
  r0 >= 0 ? r0 : dispatch_b1(b, argc);

effect(mmap, openat, fstat, read, write, close)
fn dispatch(b:int, argc:int) -> int =
  argc < 2 ? (let _e = wr_err_usage(b) in _e != 999999999 ? 2 : 2) : (
    let ra = dispatch_a(b, argc) in
    ra >= 0 ? ra : (
      let rb = dispatch_b(b, argc) in
      rb >= 0 ? rb : (let _e = wr_err_unknown(b) in _e != 999999999 ? 2 : 2)
    )
  );

effect(openat, fstat, read, write, close, mmap)
fn main(argc_dummy:int) -> int =
  let b = sys_mmap_rw(1064960) in
  dispatch(b, cli_argc() + argc_dummy - argc_dummy);
