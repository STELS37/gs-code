// tools/gs-logistics-guard/de3_logistics_platform_messenger_recovery_oleg_guard.gs
// DE3-LOGISTICS-HIGH-FREQ-TIMERS-PURE-GS-B5 (salt=136741)
// Pure-GS zero-libc O_NOFOLLOW|O_CLOEXEC pre-check guard for logistics-platform-messenger-recovery-oleg.timer (2min / 720/d).
// Modes (strict \0-terminated CLI flags):
//   --selftest
//   --dry-run                    (default if no flags)
//   --instance <instance_root>   (or single positional <instance_root>)
//   --require-opt / --skip-opt   (verify platform_messenger_recovery.py under /opt/...)
// Checks:
//   - <instance_root> opened strictly with O_DIRECTORY|O_NOFOLLOW|O_CLOEXEC (720896)
//   - config/agent.json: O_NOFOLLOW|O_CLOEXEC (655360), non-empty, JSON object start '{'
//   - state/platform_messenger_recovery.json: O_NOFOLLOW|O_CLOEXEC, non-empty, JSON object start '{', contains "attempts" & "version"
//   - state/.platform-messenger-recovery.lock: if present, must NOT be a symlink (O_NOFOLLOW)
//   - platform_messenger_recovery.py (when check_opt=1): O_NOFOLLOW|O_CLOEXEC, non-empty
// Exit: 0=PRECHECK_OK/PASS, 1=DRIFT (fallback to Python), 2=IO_ERR, 64=ARGS_ERR.

/// Reads an unsigned byte from raw memory at offset o.
effect(mmap) fn mr_ub(b:int, o:int) -> int = buf_byte(b, o) & 255;
/// Writes a single byte value v to raw memory at offset o.
effect(mmap) fn mr_sb(b:int, o:int, v:int) -> int = buf_set_byte(b, o, v & 255);
/// Reads a 64-bit unsigned integer from raw memory at offset o.
effect(mmap) fn mr_r64(b:int, o:int) -> int = buf_u64(b, o);
/// Writes a 64-bit unsigned integer v to raw memory at offset o.
effect(mmap) fn mr_w64(b:int, o:int, v:int) -> int = buf_set_u64(b, o, v);

/// Checks whether a CLI argument matches --selftest.
effect(mmap) fn mr_is_selftest(b:int) -> int =
  (mr_ub(b, 0) == 45 && mr_ub(b, 1) == 45 && mr_ub(b, 2) == 115 && mr_ub(b, 3) == 101 && mr_ub(b, 4) == 108 && mr_ub(b, 5) == 102 && mr_ub(b, 6) == 116 && mr_ub(b, 7) == 101 && mr_ub(b, 8) == 115 && mr_ub(b, 9) == 116 && mr_ub(b, 10) == 0) ? 1 : 0;
/// Checks whether a CLI argument matches --dry-run.
effect(mmap) fn mr_is_dry_run(b:int) -> int =
  (mr_ub(b, 0) == 45 && mr_ub(b, 1) == 45 && mr_ub(b, 2) == 100 && mr_ub(b, 3) == 114 && mr_ub(b, 4) == 121 && mr_ub(b, 5) == 45 && mr_ub(b, 6) == 114 && mr_ub(b, 7) == 117 && mr_ub(b, 8) == 110 && mr_ub(b, 9) == 0) ? 1 : 0;
/// Checks whether a CLI argument matches --instance.
effect(mmap) fn mr_is_instance(b:int) -> int =
  (mr_ub(b, 0) == 45 && mr_ub(b, 1) == 45 && mr_ub(b, 2) == 105 && mr_ub(b, 3) == 110 && mr_ub(b, 4) == 115 && mr_ub(b, 5) == 116 && mr_ub(b, 6) == 97 && mr_ub(b, 7) == 110 && mr_ub(b, 8) == 99 && mr_ub(b, 9) == 101 && mr_ub(b, 10) == 0) ? 1 : 0;
/// Checks whether a CLI argument specifies a required option.
effect(mmap) fn mr_is_req_opt(b:int) -> int =
  (mr_ub(b, 0) == 45 && mr_ub(b, 1) == 45 && mr_ub(b, 2) == 114 && mr_ub(b, 3) == 101 && mr_ub(b, 4) == 113 && mr_ub(b, 5) == 117 && mr_ub(b, 6) == 105 && mr_ub(b, 7) == 114 && mr_ub(b, 8) == 101 && mr_ub(b, 9) == 45 && mr_ub(b, 10) == 111 && mr_ub(b, 11) == 112 && mr_ub(b, 12) == 116 && mr_ub(b, 13) == 0) ? 1 : 0;
/// Checks whether a CLI argument specifies a skippable option.
effect(mmap) fn mr_is_skip_opt(b:int) -> int =
  (mr_ub(b, 0) == 45 && mr_ub(b, 1) == 45 && mr_ub(b, 2) == 115 && mr_ub(b, 3) == 107 && mr_ub(b, 4) == 105 && mr_ub(b, 5) == 112 && mr_ub(b, 6) == 45 && mr_ub(b, 7) == 111 && mr_ub(b, 8) == 112 && mr_ub(b, 9) == 116 && mr_ub(b, 10) == 0) ? 1 : 0;

/// Populates the buffer with the default recovery root path.
effect(mmap) fn mr_fill_def_root(b:int) -> int =
  let _b0 = mr_sb(b, 0, 47) in
  let _b1 = mr_sb(b, 1, 97) in
  let _b2 = mr_sb(b, 2, 48) in
  let _b3 = mr_sb(b, 3, 47) in
  let _b4 = mr_sb(b, 4, 117) in
  let _b5 = mr_sb(b, 5, 115) in
  let _b6 = mr_sb(b, 6, 114) in
  let _b7 = mr_sb(b, 7, 47) in
  let _b8 = mr_sb(b, 8, 112) in
  let _b9 = mr_sb(b, 9, 114) in
  let _b10 = mr_sb(b, 10, 111) in
  let _b11 = mr_sb(b, 11, 106) in
  let _b12 = mr_sb(b, 12, 101) in
  let _b13 = mr_sb(b, 13, 99) in
  let _b14 = mr_sb(b, 14, 116) in
  let _b15 = mr_sb(b, 15, 115) in
  let _b16 = mr_sb(b, 16, 47) in
  let _b17 = mr_sb(b, 17, 79) in
  let _b18 = mr_sb(b, 18, 102) in
  let _b19 = mr_sb(b, 19, 102) in
  let _b20 = mr_sb(b, 20, 105) in
  let _b21 = mr_sb(b, 21, 99) in
  let _b22 = mr_sb(b, 22, 101) in
  let _b23 = mr_sb(b, 23, 32) in
  let _b24 = mr_sb(b, 24, 77) in
  let _b25 = mr_sb(b, 25, 97) in
  let _b26 = mr_sb(b, 26, 110) in
  let _b27 = mr_sb(b, 27, 97) in
  let _b28 = mr_sb(b, 28, 103) in
  let _b29 = mr_sb(b, 29, 101) in
  let _b30 = mr_sb(b, 30, 114) in
  let _b31 = mr_sb(b, 31, 115) in
  let _b32 = mr_sb(b, 32, 47) in
  let _b33 = mr_sb(b, 33, 76) in
  let _b34 = mr_sb(b, 34, 111) in
  let _b35 = mr_sb(b, 35, 103) in
  let _b36 = mr_sb(b, 36, 105) in
  let _b37 = mr_sb(b, 37, 115) in
  let _b38 = mr_sb(b, 38, 116) in
  let _b39 = mr_sb(b, 39, 105) in
  let _b40 = mr_sb(b, 40, 99) in
  let _b41 = mr_sb(b, 41, 115) in
  let _b42 = mr_sb(b, 42, 32) in
  let _b43 = mr_sb(b, 43, 77) in
  let _b44 = mr_sb(b, 44, 97) in
  let _b45 = mr_sb(b, 45, 110) in
  let _b46 = mr_sb(b, 46, 97) in
  let _b47 = mr_sb(b, 47, 103) in
  let _b48 = mr_sb(b, 48, 101) in
  let _b49 = mr_sb(b, 49, 114) in
  let _b50 = mr_sb(b, 50, 115) in
  let _b51 = mr_sb(b, 51, 47) in
  let _b52 = mr_sb(b, 52, 111) in
  let _b53 = mr_sb(b, 53, 108) in
  let _b54 = mr_sb(b, 54, 101) in
  let _b55 = mr_sb(b, 55, 103) in
  let _z = mr_sb(b, 56, 0) in
  56 + ((_b0 + _b1 + _b2 + _b3 + _b4 + _b5 + _b6 + _b7 + _b8 + _b9 + _b10 + _b11 + _b12 + _b13 + _b14 + _b15 + _b16 + _b17 + _b18 + _b19 + _b20 + _b21 + _b22 + _b23 + _b24 + _b25 + _b26 + _b27 + _b28 + _b29 + _b30 + _b31 + _b32 + _b33 + _b34 + _b35 + _b36 + _b37 + _b38 + _b39 + _b40 + _b41 + _b42 + _b43 + _b44 + _b45 + _b46 + _b47 + _b48 + _b49 + _b50 + _b51 + _b52 + _b53 + _b54 + _b55 + _z) & 0);
/// Populates the buffer with the relative config file path.
effect(mmap) fn mr_fill_cfg_rel(b:int) -> int =
  let _b0 = mr_sb(b, 0, 99) in
  let _b1 = mr_sb(b, 1, 111) in
  let _b2 = mr_sb(b, 2, 110) in
  let _b3 = mr_sb(b, 3, 102) in
  let _b4 = mr_sb(b, 4, 105) in
  let _b5 = mr_sb(b, 5, 103) in
  let _b6 = mr_sb(b, 6, 47) in
  let _b7 = mr_sb(b, 7, 97) in
  let _b8 = mr_sb(b, 8, 103) in
  let _b9 = mr_sb(b, 9, 101) in
  let _b10 = mr_sb(b, 10, 110) in
  let _b11 = mr_sb(b, 11, 116) in
  let _b12 = mr_sb(b, 12, 46) in
  let _b13 = mr_sb(b, 13, 106) in
  let _b14 = mr_sb(b, 14, 115) in
  let _b15 = mr_sb(b, 15, 111) in
  let _b16 = mr_sb(b, 16, 110) in
  let _z = mr_sb(b, 17, 0) in
  17 + ((_b0 + _b1 + _b2 + _b3 + _b4 + _b5 + _b6 + _b7 + _b8 + _b9 + _b10 + _b11 + _b12 + _b13 + _b14 + _b15 + _b16 + _z) & 0);
/// Populates the buffer with the relative state file path.
effect(mmap) fn mr_fill_st_rel(b:int) -> int =
  let _b0 = mr_sb(b, 0, 115) in
  let _b1 = mr_sb(b, 1, 116) in
  let _b2 = mr_sb(b, 2, 97) in
  let _b3 = mr_sb(b, 3, 116) in
  let _b4 = mr_sb(b, 4, 101) in
  let _b5 = mr_sb(b, 5, 47) in
  let _b6 = mr_sb(b, 6, 112) in
  let _b7 = mr_sb(b, 7, 108) in
  let _b8 = mr_sb(b, 8, 97) in
  let _b9 = mr_sb(b, 9, 116) in
  let _b10 = mr_sb(b, 10, 102) in
  let _b11 = mr_sb(b, 11, 111) in
  let _b12 = mr_sb(b, 12, 114) in
  let _b13 = mr_sb(b, 13, 109) in
  let _b14 = mr_sb(b, 14, 95) in
  let _b15 = mr_sb(b, 15, 109) in
  let _b16 = mr_sb(b, 16, 101) in
  let _b17 = mr_sb(b, 17, 115) in
  let _b18 = mr_sb(b, 18, 115) in
  let _b19 = mr_sb(b, 19, 101) in
  let _b20 = mr_sb(b, 20, 110) in
  let _b21 = mr_sb(b, 21, 103) in
  let _b22 = mr_sb(b, 22, 101) in
  let _b23 = mr_sb(b, 23, 114) in
  let _b24 = mr_sb(b, 24, 95) in
  let _b25 = mr_sb(b, 25, 114) in
  let _b26 = mr_sb(b, 26, 101) in
  let _b27 = mr_sb(b, 27, 99) in
  let _b28 = mr_sb(b, 28, 111) in
  let _b29 = mr_sb(b, 29, 118) in
  let _b30 = mr_sb(b, 30, 101) in
  let _b31 = mr_sb(b, 31, 114) in
  let _b32 = mr_sb(b, 32, 121) in
  let _b33 = mr_sb(b, 33, 46) in
  let _b34 = mr_sb(b, 34, 106) in
  let _b35 = mr_sb(b, 35, 115) in
  let _b36 = mr_sb(b, 36, 111) in
  let _b37 = mr_sb(b, 37, 110) in
  let _z = mr_sb(b, 38, 0) in
  38 + ((_b0 + _b1 + _b2 + _b3 + _b4 + _b5 + _b6 + _b7 + _b8 + _b9 + _b10 + _b11 + _b12 + _b13 + _b14 + _b15 + _b16 + _b17 + _b18 + _b19 + _b20 + _b21 + _b22 + _b23 + _b24 + _b25 + _b26 + _b27 + _b28 + _b29 + _b30 + _b31 + _b32 + _b33 + _b34 + _b35 + _b36 + _b37 + _z) & 0);
/// Populates the buffer with the relative lock file path.
effect(mmap) fn mr_fill_lock_rel(b:int) -> int =
  let _b0 = mr_sb(b, 0, 115) in
  let _b1 = mr_sb(b, 1, 116) in
  let _b2 = mr_sb(b, 2, 97) in
  let _b3 = mr_sb(b, 3, 116) in
  let _b4 = mr_sb(b, 4, 101) in
  let _b5 = mr_sb(b, 5, 47) in
  let _b6 = mr_sb(b, 6, 46) in
  let _b7 = mr_sb(b, 7, 112) in
  let _b8 = mr_sb(b, 8, 108) in
  let _b9 = mr_sb(b, 9, 97) in
  let _b10 = mr_sb(b, 10, 116) in
  let _b11 = mr_sb(b, 11, 102) in
  let _b12 = mr_sb(b, 12, 111) in
  let _b13 = mr_sb(b, 13, 114) in
  let _b14 = mr_sb(b, 14, 109) in
  let _b15 = mr_sb(b, 15, 45) in
  let _b16 = mr_sb(b, 16, 109) in
  let _b17 = mr_sb(b, 17, 101) in
  let _b18 = mr_sb(b, 18, 115) in
  let _b19 = mr_sb(b, 19, 115) in
  let _b20 = mr_sb(b, 20, 101) in
  let _b21 = mr_sb(b, 21, 110) in
  let _b22 = mr_sb(b, 22, 103) in
  let _b23 = mr_sb(b, 23, 101) in
  let _b24 = mr_sb(b, 24, 114) in
  let _b25 = mr_sb(b, 25, 45) in
  let _b26 = mr_sb(b, 26, 114) in
  let _b27 = mr_sb(b, 27, 101) in
  let _b28 = mr_sb(b, 28, 99) in
  let _b29 = mr_sb(b, 29, 111) in
  let _b30 = mr_sb(b, 30, 118) in
  let _b31 = mr_sb(b, 31, 101) in
  let _b32 = mr_sb(b, 32, 114) in
  let _b33 = mr_sb(b, 33, 121) in
  let _b34 = mr_sb(b, 34, 46) in
  let _b35 = mr_sb(b, 35, 108) in
  let _b36 = mr_sb(b, 36, 111) in
  let _b37 = mr_sb(b, 37, 99) in
  let _b38 = mr_sb(b, 38, 107) in
  let _z = mr_sb(b, 39, 0) in
  39 + ((_b0 + _b1 + _b2 + _b3 + _b4 + _b5 + _b6 + _b7 + _b8 + _b9 + _b10 + _b11 + _b12 + _b13 + _b14 + _b15 + _b16 + _b17 + _b18 + _b19 + _b20 + _b21 + _b22 + _b23 + _b24 + _b25 + _b26 + _b27 + _b28 + _b29 + _b30 + _b31 + _b32 + _b33 + _b34 + _b35 + _b36 + _b37 + _b38 + _z) & 0);
/// Populates the buffer with the recovery Python script path.
effect(mmap) fn mr_fill_py_path(b:int) -> int =
  let _b0 = mr_sb(b, 0, 47) in
  let _b1 = mr_sb(b, 1, 111) in
  let _b2 = mr_sb(b, 2, 112) in
  let _b3 = mr_sb(b, 3, 116) in
  let _b4 = mr_sb(b, 4, 47) in
  let _b5 = mr_sb(b, 5, 108) in
  let _b6 = mr_sb(b, 6, 111) in
  let _b7 = mr_sb(b, 7, 103) in
  let _b8 = mr_sb(b, 8, 105) in
  let _b9 = mr_sb(b, 9, 115) in
  let _b10 = mr_sb(b, 10, 116) in
  let _b11 = mr_sb(b, 11, 105) in
  let _b12 = mr_sb(b, 12, 99) in
  let _b13 = mr_sb(b, 13, 115) in
  let _b14 = mr_sb(b, 14, 45) in
  let _b15 = mr_sb(b, 15, 109) in
  let _b16 = mr_sb(b, 16, 97) in
  let _b17 = mr_sb(b, 17, 110) in
  let _b18 = mr_sb(b, 18, 97) in
  let _b19 = mr_sb(b, 19, 103) in
  let _b20 = mr_sb(b, 20, 101) in
  let _b21 = mr_sb(b, 21, 114) in
  let _b22 = mr_sb(b, 22, 45) in
  let _b23 = mr_sb(b, 23, 116) in
  let _b24 = mr_sb(b, 24, 111) in
  let _b25 = mr_sb(b, 25, 112) in
  let _b26 = mr_sb(b, 26, 111) in
  let _b27 = mr_sb(b, 27, 108) in
  let _b28 = mr_sb(b, 28, 111) in
  let _b29 = mr_sb(b, 29, 103) in
  let _b30 = mr_sb(b, 30, 121) in
  let _b31 = mr_sb(b, 31, 47) in
  let _b32 = mr_sb(b, 32, 99) in
  let _b33 = mr_sb(b, 33, 117) in
  let _b34 = mr_sb(b, 34, 114) in
  let _b35 = mr_sb(b, 35, 114) in
  let _b36 = mr_sb(b, 36, 101) in
  let _b37 = mr_sb(b, 37, 110) in
  let _b38 = mr_sb(b, 38, 116) in
  let _b39 = mr_sb(b, 39, 47) in
  let _b40 = mr_sb(b, 40, 79) in
  let _b41 = mr_sb(b, 41, 102) in
  let _b42 = mr_sb(b, 42, 102) in
  let _b43 = mr_sb(b, 43, 105) in
  let _b44 = mr_sb(b, 44, 99) in
  let _b45 = mr_sb(b, 45, 101) in
  let _b46 = mr_sb(b, 46, 32) in
  let _b47 = mr_sb(b, 47, 77) in
  let _b48 = mr_sb(b, 48, 97) in
  let _b49 = mr_sb(b, 49, 110) in
  let _b50 = mr_sb(b, 50, 97) in
  let _b51 = mr_sb(b, 51, 103) in
  let _b52 = mr_sb(b, 52, 101) in
  let _b53 = mr_sb(b, 53, 114) in
  let _b54 = mr_sb(b, 54, 115) in
  let _b55 = mr_sb(b, 55, 47) in
  let _b56 = mr_sb(b, 56, 76) in
  let _b57 = mr_sb(b, 57, 111) in
  let _b58 = mr_sb(b, 58, 103) in
  let _b59 = mr_sb(b, 59, 105) in
  let _b60 = mr_sb(b, 60, 115) in
  let _b61 = mr_sb(b, 61, 116) in
  let _b62 = mr_sb(b, 62, 105) in
  let _b63 = mr_sb(b, 63, 99) in
  let _b64 = mr_sb(b, 64, 115) in
  let _b65 = mr_sb(b, 65, 32) in
  let _b66 = mr_sb(b, 66, 77) in
  let _b67 = mr_sb(b, 67, 97) in
  let _b68 = mr_sb(b, 68, 110) in
  let _b69 = mr_sb(b, 69, 97) in
  let _b70 = mr_sb(b, 70, 103) in
  let _b71 = mr_sb(b, 71, 101) in
  let _b72 = mr_sb(b, 72, 114) in
  let _b73 = mr_sb(b, 73, 115) in
  let _b74 = mr_sb(b, 74, 47) in
  let _b75 = mr_sb(b, 75, 115) in
  let _b76 = mr_sb(b, 76, 104) in
  let _b77 = mr_sb(b, 77, 97) in
  let _b78 = mr_sb(b, 78, 114) in
  let _b79 = mr_sb(b, 79, 101) in
  let _b80 = mr_sb(b, 80, 100) in
  let _b81 = mr_sb(b, 81, 47) in
  let _b82 = mr_sb(b, 82, 101) in
  let _b83 = mr_sb(b, 83, 110) in
  let _b84 = mr_sb(b, 84, 103) in
  let _b85 = mr_sb(b, 85, 105) in
  let _b86 = mr_sb(b, 86, 110) in
  let _b87 = mr_sb(b, 87, 101) in
  let _b88 = mr_sb(b, 88, 47) in
  let _b89 = mr_sb(b, 89, 115) in
  let _b90 = mr_sb(b, 90, 114) in
  let _b91 = mr_sb(b, 91, 99) in
  let _b92 = mr_sb(b, 92, 47) in
  let _b93 = mr_sb(b, 93, 112) in
  let _b94 = mr_sb(b, 94, 108) in
  let _b95 = mr_sb(b, 95, 97) in
  let _b96 = mr_sb(b, 96, 116) in
  let _b97 = mr_sb(b, 97, 102) in
  let _b98 = mr_sb(b, 98, 111) in
  let _b99 = mr_sb(b, 99, 114) in
  let _b100 = mr_sb(b, 100, 109) in
  let _b101 = mr_sb(b, 101, 95) in
  let _b102 = mr_sb(b, 102, 109) in
  let _b103 = mr_sb(b, 103, 101) in
  let _b104 = mr_sb(b, 104, 115) in
  let _b105 = mr_sb(b, 105, 115) in
  let _b106 = mr_sb(b, 106, 101) in
  let _b107 = mr_sb(b, 107, 110) in
  let _b108 = mr_sb(b, 108, 103) in
  let _b109 = mr_sb(b, 109, 101) in
  let _b110 = mr_sb(b, 110, 114) in
  let _b111 = mr_sb(b, 111, 95) in
  let _b112 = mr_sb(b, 112, 114) in
  let _b113 = mr_sb(b, 113, 101) in
  let _b114 = mr_sb(b, 114, 99) in
  let _b115 = mr_sb(b, 115, 111) in
  let _b116 = mr_sb(b, 116, 118) in
  let _b117 = mr_sb(b, 117, 101) in
  let _b118 = mr_sb(b, 118, 114) in
  let _b119 = mr_sb(b, 119, 121) in
  let _b120 = mr_sb(b, 120, 46) in
  let _b121 = mr_sb(b, 121, 112) in
  let _b122 = mr_sb(b, 122, 121) in
  let _z = mr_sb(b, 123, 0) in
  123 + ((_b0 + _b1 + _b2 + _b3 + _b4 + _b5 + _b6 + _b7 + _b8 + _b9 + _b10 + _b11 + _b12 + _b13 + _b14 + _b15 + _b16 + _b17 + _b18 + _b19 + _b20 + _b21 + _b22 + _b23 + _b24 + _b25 + _b26 + _b27 + _b28 + _b29 + _b30 + _b31 + _b32 + _b33 + _b34 + _b35 + _b36 + _b37 + _b38 + _b39 + _b40 + _b41 + _b42 + _b43 + _b44 + _b45 + _b46 + _b47 + _b48 + _b49 + _b50 + _b51 + _b52 + _b53 + _b54 + _b55 + _b56 + _b57 + _b58 + _b59 + _b60 + _b61 + _b62 + _b63 + _b64 + _b65 + _b66 + _b67 + _b68 + _b69 + _b70 + _b71 + _b72 + _b73 + _b74 + _b75 + _b76 + _b77 + _b78 + _b79 + _b80 + _b81 + _b82 + _b83 + _b84 + _b85 + _b86 + _b87 + _b88 + _b89 + _b90 + _b91 + _b92 + _b93 + _b94 + _b95 + _b96 + _b97 + _b98 + _b99 + _b100 + _b101 + _b102 + _b103 + _b104 + _b105 + _b106 + _b107 + _b108 + _b109 + _b110 + _b111 + _b112 + _b113 + _b114 + _b115 + _b116 + _b117 + _b118 + _b119 + _b120 + _b121 + _b122 + _z) & 0);

/// Matches the 'attempts' JSON key literal at buffer offset.
effect(mmap) fn mr_has_attempts_at(b:int, pos:int) -> int =
  (mr_ub(b, pos + 0) == 34 && mr_ub(b, pos + 1) == 97 && mr_ub(b, pos + 2) == 116 && mr_ub(b, pos + 3) == 116 && mr_ub(b, pos + 4) == 101 && mr_ub(b, pos + 5) == 109 && mr_ub(b, pos + 6) == 112 && mr_ub(b, pos + 7) == 116 && mr_ub(b, pos + 8) == 115 && mr_ub(b, pos + 9) == 34) ? 1 : 0;

/// Advances the scan looking for the 'attempts' JSON key.
effect(mmap) fn mr_has_attempts_step(acc:int, k:int, b:int) -> int =
  acc != 0 ? acc : (mr_has_attempts_at(b, k) == 1 ? 1 : 0);

/// Returns 1 if the JSON buffer contains an 'attempts' key.
effect(mmap) fn mr_has_attempts(b:int, n:int) -> int =
  n < 10 ? 0 : iterate(mr_has_attempts_step, n - 9, 0, b);
/// Matches the 'version' JSON key literal at buffer offset.
effect(mmap) fn mr_has_version_at(b:int, pos:int) -> int =
  (mr_ub(b, pos + 0) == 34 && mr_ub(b, pos + 1) == 118 && mr_ub(b, pos + 2) == 101 && mr_ub(b, pos + 3) == 114 && mr_ub(b, pos + 4) == 115 && mr_ub(b, pos + 5) == 105 && mr_ub(b, pos + 6) == 111 && mr_ub(b, pos + 7) == 110 && mr_ub(b, pos + 8) == 34) ? 1 : 0;

/// Advances the scan looking for the 'version' JSON key.
effect(mmap) fn mr_has_version_step(acc:int, k:int, b:int) -> int =
  acc != 0 ? acc : (mr_has_version_at(b, k) == 1 ? 1 : 0);

/// Returns 1 if the JSON buffer contains a 'version' key.
effect(mmap) fn mr_has_version(b:int, n:int) -> int =
  n < 9 ? 0 : iterate(mr_has_version_step, n - 8, 0, b);

/// Skips one ASCII whitespace byte while advancing offset.
effect(mmap) fn mr_skip_step(acc:int, _k:int, b:int) -> int =
  acc < 0 ? acc : (
    let c = mr_ub(b, acc) in
    (c == 32 || c == 9 || c == 10 || c == 13) ? (acc + 1) : (0 - 1 - acc)
  );

/// Returns 1 if the trimmed buffer slice starts with '{'.
effect(mmap) fn mr_is_json_obj_start(b:int, n:int) -> int =
  let limit = n > 64 ? 64 : n in
  let r = iterate(mr_skip_step, limit, 0, b) in
  let i = r < 0 ? (0 - 1 - r) : r in
  (i < n && mr_ub(b, i) == 123) ? 1 : 0;

// O_RDONLY | O_NOFOLLOW | O_CLOEXEC = 131072 | 524288 = 655360
/// Validates the messenger recovery config file descriptor.
effect(openat, read, close, mmap) fn mr_check_cfg_fd(rfd:int, pbuf:int, buf:int) -> int =
  let _f = mr_fill_cfg_rel(pbuf) in
  let fd = sys_openat(rfd, pbuf, 655360, 0) in
  fd < 0 ? (1 + (_f & 0)) : (
    let n = sys_read(fd, buf, 4096) in
    let _c = sys_close(fd) in
    (n <= 0 ? 1 : (mr_is_json_obj_start(buf, n) == 1 ? 0 : 1)) + ((_c + _f) & 0)
  );

/// Validates the messenger recovery state file descriptor.
effect(openat, read, close, mmap) fn mr_check_state_fd(rfd:int, pbuf:int, buf:int) -> int =
  let _f = mr_fill_st_rel(pbuf) in
  let fd = sys_openat(rfd, pbuf, 655360, 0) in
  fd < 0 ? (1 + (_f & 0)) : (
    let n = sys_read(fd, buf, 16384) in
    let _c = sys_close(fd) in
    (n <= 0 ? 1 : (
      (mr_is_json_obj_start(buf, n) == 1 && mr_has_attempts(buf, n) == 1 && mr_has_version(buf, n) == 1) ? 0 : 1
    )) + ((_c + _f) & 0)
  );

// Lock file is optional; if it exists it must NOT be a symlink (-ELOOP = -40 -> DRIFT).
/// Validates the messenger recovery lock file descriptor.
effect(openat, close, mmap) fn mr_check_lock_fd(rfd:int, pbuf:int) -> int =
  let _f = mr_fill_lock_rel(pbuf) in
  let fd = sys_openat(rfd, pbuf, 655360, 0) in
  fd >= 0 ? (let _c = sys_close(fd) in 0 + ((_c + _f) & 0)) :
  fd == (0 - 2) ? (0 + (_f & 0)) :
  (1 + (_f & 0));

/// Checks existence and safety of the recovery helper script.
effect(openat, read, close, mmap) fn mr_check_recovery_py(pbuf:int, buf:int) -> int =
  let _f = mr_fill_py_path(pbuf) in
  let fd = sys_openat(0 - 100, pbuf, 655360, 0) in
  fd < 0 ? (1 + (_f & 0)) : (
    let n = sys_read(fd, buf, 64) in
    let _c = sys_close(fd) in
    (n > 0 ? 0 : 1) + ((_c + _f) & 0)
  );

/// Runs the top-level Oleg messenger recovery guard audit.
effect(openat, read, close, mmap, write, exit_group) fn mr_check_root(st:int, buf:int) -> int =
  let rptr = mr_r64(st, 0) in
  let check_opt = mr_r64(st, 8) in
  let pbuf = st + 1024 in
  // O_RDONLY | O_DIRECTORY | O_NOFOLLOW | O_CLOEXEC = 65536 | 131072 | 524288 = 720896
  let rfd = sys_openat(0 - 100, rptr, 720896, 0) in
  rfd < 0 ? (
    let w = sys_write(1, "{\"ok\":false,\"guard\":\"de3_logistics_platform_messenger_recovery_oleg_guard\",\"salt\":136741,\"state\":\"IO_ERR\"}\n", 107) in
    sys_exit(2 + (w & 0))
  ) : (
    let c_cfg = mr_check_cfg_fd(rfd, pbuf, buf) in
    let c_st = c_cfg == 0 ? mr_check_state_fd(rfd, pbuf, buf) : c_cfg in
    let c_lk = c_st == 0 ? mr_check_lock_fd(rfd, pbuf) : c_st in
    let _cd = sys_close(rfd) in
    let c_all = (c_lk == 0 && check_opt == 1) ? mr_check_recovery_py(pbuf, buf) : c_lk in
    c_all == 0 ? (
      let w = sys_write(1, "{\"ok\":true,\"guard\":\"de3_logistics_platform_messenger_recovery_oleg_guard\",\"salt\":136741,\"state\":\"PRECHECK_OK\"}\n", 111) in
      sys_exit(0 + ((w + _cd) & 0))
    ) : (
      let w = sys_write(1, "{\"ok\":false,\"guard\":\"de3_logistics_platform_messenger_recovery_oleg_guard\",\"salt\":136741,\"state\":\"DRIFT\"}\n", 106) in
      sys_exit(1 + ((w + _cd) & 0))
    )
  );

/// Writes a CLI argument error message and returns exit code 64.
effect(mmap, write, exit_group) fn mr_args_err() -> int =
  let w = sys_write(1, "{\"ok\":false,\"guard\":\"de3_logistics_platform_messenger_recovery_oleg_guard\",\"salt\":136741,\"state\":\"ARGS_ERR\"}\n", 109) in
  sys_exit(64 + (w & 0));

/// Runs the built-in messenger recovery guard self-tests.
effect(mmap, write, exit_group) fn mr_selftest(buf:int) -> int =
  let _0 = mr_sb(buf, 0, 10) in
  let _1 = mr_sb(buf, 1, 32) in
  let _2 = mr_sb(buf, 2, 123) in
  let ok0 = mr_is_json_obj_start(buf, 3 + ((_0 + _1 + _2) & 0)) in
  let _3 = mr_sb(buf, 0, 34) in
  let bad0 = mr_is_json_obj_start(buf, 1 + (_3 & 0)) in
  let _4 = mr_sb(buf, 0, 32) in
  let bad1 = mr_is_json_obj_start(buf, 1 + (_4 & 0)) in
  // Check substring matcher for "version" (7 bytes) inside buf
  let _v0 = mr_sb(buf, 0, 123) in
  let _v1 = mr_sb(buf, 1, 34) in
  let _v2 = mr_sb(buf, 2, 118) in
  let _v3 = mr_sb(buf, 3, 101) in
  let _v4 = mr_sb(buf, 4, 114) in
  let _v5 = mr_sb(buf, 5, 115) in
  let _v6 = mr_sb(buf, 6, 105) in
  let _v7 = mr_sb(buf, 7, 111) in
  let _v8 = mr_sb(buf, 8, 110) in
  let _v9 = mr_sb(buf, 9, 34) in
  let hv1 = mr_has_version(buf, 10 + ((_v0+_v1+_v2+_v3+_v4+_v5+_v6+_v7+_v8+_v9) & 0)) in
  let hv0 = mr_has_version(buf, 5) in
  (ok0 == 1 && bad0 == 0 && bad1 == 0 && hv1 == 1 && hv0 == 0) ? (
    let w = sys_write(1, "{\"ok\":true,\"guard\":\"de3_logistics_platform_messenger_recovery_oleg_guard\",\"salt\":136741,\"selftest\":\"PASS\"}\n", 107) in
    sys_exit(0 + (w & 0))
  ) : (
    let w = sys_write(1, "{\"ok\":false,\"guard\":\"de3_logistics_platform_messenger_recovery_oleg_guard\",\"salt\":136741,\"selftest\":\"FAIL\"}\n", 108) in
    sys_exit(1 + (w & 0))
  );

// st[0]=root_ptr, st[8]=check_opt, st[16]=idx, st[24]=argc, st[32]=seen_root, st[40]=seen_req, st[48]=seen_skip, st[56]=err
/// Parses one command-line argument into runtime guard options.
effect(mmap) fn mr_parse_step(acc:int, _k:int, st:int) -> int =
  let idx = mr_r64(st, 16) in
  let argc = mr_r64(st, 24) in
  (idx >= argc || mr_r64(st, 56) != 0) ? acc : (
    let arg = cli_argv_ptr(idx) in
    mr_is_dry_run(arg) == 1 ? (
      let _i = mr_w64(st, 16, idx + 1) in
      acc + (_i & 0)
    ) :
    mr_is_req_opt(arg) == 1 ? (
      let _s = mr_w64(st, 40, 1) in
      let _o = mr_w64(st, 8, 1) in
      let _i = mr_w64(st, 16, idx + 1) in
      acc + ((_s + _o + _i) & 0)
    ) :
    mr_is_skip_opt(arg) == 1 ? (
      let _s = mr_w64(st, 48, 1) in
      let _o = mr_w64(st, 8, 0) in
      let _i = mr_w64(st, 16, idx + 1) in
      acc + ((_s + _o + _i) & 0)
    ) :
    mr_is_instance(arg) == 1 ? (
      idx + 1 >= argc ? (let _e = mr_w64(st, 56, 1) in acc + (_e & 0)) : (
        let val = cli_argv_ptr(idx + 1) in
        (mr_ub(val, 0) == 0 || mr_r64(st, 32) == 1) ? (let _e = mr_w64(st, 56, 1) in acc + (_e & 0)) : (
          let _r = mr_w64(st, 0, val) in
          let _sr = mr_w64(st, 32, 1) in
          let _o = mr_w64(st, 8, 0) in
          let _i = mr_w64(st, 16, idx + 2) in
          acc + ((_r + _sr + _o + _i) & 0)
        )
      )
    ) :
    mr_ub(arg, 0) == 45 ? (
      let _e = mr_w64(st, 56, 1) in acc + (_e & 0)
    ) : (
      mr_r64(st, 32) == 1 ? (
        let _e = mr_w64(st, 56, 1) in acc + (_e & 0)
      ) : (
        let _r = mr_w64(st, 0, arg) in
        let _sr = mr_w64(st, 32, 1) in
        let _o = mr_w64(st, 8, 0) in
        let _i = mr_w64(st, 16, idx + 1) in
        acc + ((_r + _sr + _o + _i) & 0)
      )
    )
  );

/// Entry point for de3_logistics_platform_messenger_recovery_oleg_guard CLI.
effect(mmap, fs_ro, openat, read, write, close, exit_group) fn main() -> int =
  let mem = sys_mmap_rw(32768) in
  mem <= 0 ? sys_exit(2) :
  let st = mem in
  let defroot = mem + 2048 in
  let buf = mem + 4096 in
  let _fr = mr_fill_def_root(defroot) in
  let _0 = mr_w64(st, 0, defroot) in
  let _1 = mr_w64(st, 8, 1) in
  let _2 = mr_w64(st, 16, 1) in
  let argc = cli_argc() in
  let _3 = mr_w64(st, 24, argc) in
  let _4 = mr_w64(st, 32, 0) in
  let _5 = mr_w64(st, 40, 0) in
  let _6 = mr_w64(st, 48, 0) in
  let _7 = mr_w64(st, 56, 0) in
  (argc == 2 && mr_is_selftest(cli_argv_ptr(1)) == 1) ? mr_selftest(buf) : (
    let _p = iterate(mr_parse_step, 16, 0 + ((_fr+_0+_1+_2+_3+_4+_5+_6+_7) & 0), st) in
    (mr_r64(st, 56) != 0 || (mr_r64(st, 40) == 1 && mr_r64(st, 48) == 1)) ? mr_args_err() :
    mr_check_root(st, buf) + (_p & 0)
  );
