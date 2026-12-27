// tools/gs-logistics-guard/de3_manager_project_namespace_guard.gs
// DE3-LOGISTICS-HIGH-FREQ-TIMERS-PURE-GS-B2 (salt=135862)
// Pure-GS zero-libc O_NOFOLLOW|O_DIRECTORY|O_CLOEXEC guard for office-manager-project-namespace.timer (1min).
// Mirrors manager_project_namespace.py / manager_hygiene.py --namespace-only:
//   - Top-level namespace check (forbidden prefixes, canonical "Office Managers" allowlist)
//   - Recursive bounded DFS over 7 workspace containers (max_depth=12, max_scan_dirs=20000)
//   - Prunes 9 cache/vcs/build dirs, symlink-loop safe (skips DT_LNK and -ELOOP/-ENOTDIR)
//   - Strict \0-terminated CLI flags: --dry-run, --apply, --state <path>, --selftest, or single <root>
//   - Atomic snapshot write on --apply (<state>.gs-tmp, O_CREAT|O_EXCL|O_NOFOLLOW|O_CLOEXEC, fsync, fchmod 0644, rename)
// Exit: 0=CLEAN/PASS, 1=DRIFT, 2=IO_ERR/STATE_ERR/LIMIT, 64=ARGS_ERR.

/// Reads an unsigned byte from raw memory at address a.
effect(mmap) fn pn_ub(b:int, o:int) -> int = buf_byte(b, o) & 255;
/// Writes a single byte value v to raw memory at address a.
effect(mmap) fn pn_sb(b:int, o:int, v:int) -> int = buf_set_byte(b, o, v & 255);
/// Reads a 64-bit unsigned integer from raw memory at address a.
effect(mmap) fn pn_r64(b:int, o:int) -> int = buf_u64(b, o);
/// Writes a 64-bit unsigned integer v to raw memory at address a.
effect(mmap) fn pn_w64(b:int, o:int, v:int) -> int = buf_set_u64(b, o, v);

/// Checks whether a CLI argument matches --selftest.
effect(mmap) fn pn_is_selftest(b:int) -> int =
  (pn_ub(b, 0) == 45 && pn_ub(b, 1) == 45 && pn_ub(b, 2) == 115 && pn_ub(b, 3) == 101 && pn_ub(b, 4) == 108 && pn_ub(b, 5) == 102 && pn_ub(b, 6) == 116 && pn_ub(b, 7) == 101 && pn_ub(b, 8) == 115 && pn_ub(b, 9) == 116 && pn_ub(b, 10) == 0) ? 1 : 0;
/// Checks whether a CLI argument matches --dry-run.
effect(mmap) fn pn_is_dry_run(b:int) -> int =
  (pn_ub(b, 0) == 45 && pn_ub(b, 1) == 45 && pn_ub(b, 2) == 100 && pn_ub(b, 3) == 114 && pn_ub(b, 4) == 121 && pn_ub(b, 5) == 45 && pn_ub(b, 6) == 114 && pn_ub(b, 7) == 117 && pn_ub(b, 8) == 110 && pn_ub(b, 9) == 0) ? 1 : 0;
/// Checks whether a CLI argument matches --apply.
effect(mmap) fn pn_is_apply(b:int) -> int =
  (pn_ub(b, 0) == 45 && pn_ub(b, 1) == 45 && pn_ub(b, 2) == 97 && pn_ub(b, 3) == 112 && pn_ub(b, 4) == 112 && pn_ub(b, 5) == 108 && pn_ub(b, 6) == 121 && pn_ub(b, 7) == 0) ? 1 : 0;
/// Checks whether a CLI argument matches --state.
effect(mmap) fn pn_is_state_flag(b:int) -> int =
  (pn_ub(b, 0) == 45 && pn_ub(b, 1) == 45 && pn_ub(b, 2) == 115 && pn_ub(b, 3) == 116 && pn_ub(b, 4) == 97 && pn_ub(b, 5) == 116 && pn_ub(b, 6) == 101 && pn_ub(b, 7) == 0) ? 1 : 0;

/// Populates the buffer with the default scan root path.
effect(mmap) fn pn_fill_default_root(b:int) -> int =
  let _b0 = pn_sb(b, 0, 47) in
  let _b1 = pn_sb(b, 1, 115) in
  let _b2 = pn_sb(b, 2, 114) in
  let _b3 = pn_sb(b, 3, 118) in
  let _b4 = pn_sb(b, 4, 47) in
  let _b5 = pn_sb(b, 5, 112) in
  let _b6 = pn_sb(b, 6, 114) in
  let _b7 = pn_sb(b, 7, 111) in
  let _b8 = pn_sb(b, 8, 106) in
  let _b9 = pn_sb(b, 9, 101) in
  let _b10 = pn_sb(b, 10, 99) in
  let _b11 = pn_sb(b, 11, 116) in
  let _b12 = pn_sb(b, 12, 115) in
  let _z = pn_sb(b, 13, 0) in
  13 + ((_b0 + _b1 + _b2 + _b3 + _b4 + _b5 + _b6 + _b7 + _b8 + _b9 + _b10 + _b11 + _b12 + _z) & 0);
/// Populates the buffer with the default state file path.
effect(mmap) fn pn_fill_default_state(b:int) -> int =
  let _b0 = pn_sb(b, 0, 47) in
  let _b1 = pn_sb(b, 1, 97) in
  let _b2 = pn_sb(b, 2, 48) in
  let _b3 = pn_sb(b, 3, 47) in
  let _b4 = pn_sb(b, 4, 117) in
  let _b5 = pn_sb(b, 5, 115) in
  let _b6 = pn_sb(b, 6, 114) in
  let _b7 = pn_sb(b, 7, 47) in
  let _b8 = pn_sb(b, 8, 112) in
  let _b9 = pn_sb(b, 9, 114) in
  let _b10 = pn_sb(b, 10, 111) in
  let _b11 = pn_sb(b, 11, 106) in
  let _b12 = pn_sb(b, 12, 101) in
  let _b13 = pn_sb(b, 13, 99) in
  let _b14 = pn_sb(b, 14, 116) in
  let _b15 = pn_sb(b, 15, 115) in
  let _b16 = pn_sb(b, 16, 47) in
  let _b17 = pn_sb(b, 17, 79) in
  let _b18 = pn_sb(b, 18, 102) in
  let _b19 = pn_sb(b, 19, 102) in
  let _b20 = pn_sb(b, 20, 105) in
  let _b21 = pn_sb(b, 21, 99) in
  let _b22 = pn_sb(b, 22, 101) in
  let _b23 = pn_sb(b, 23, 32) in
  let _b24 = pn_sb(b, 24, 77) in
  let _b25 = pn_sb(b, 25, 97) in
  let _b26 = pn_sb(b, 26, 110) in
  let _b27 = pn_sb(b, 27, 97) in
  let _b28 = pn_sb(b, 28, 103) in
  let _b29 = pn_sb(b, 29, 101) in
  let _b30 = pn_sb(b, 30, 114) in
  let _b31 = pn_sb(b, 31, 115) in
  let _b32 = pn_sb(b, 32, 47) in
  let _b33 = pn_sb(b, 33, 95) in
  let _b34 = pn_sb(b, 34, 115) in
  let _b35 = pn_sb(b, 35, 116) in
  let _b36 = pn_sb(b, 36, 97) in
  let _b37 = pn_sb(b, 37, 116) in
  let _b38 = pn_sb(b, 38, 101) in
  let _b39 = pn_sb(b, 39, 47) in
  let _b40 = pn_sb(b, 40, 104) in
  let _b41 = pn_sb(b, 41, 121) in
  let _b42 = pn_sb(b, 42, 103) in
  let _b43 = pn_sb(b, 43, 105) in
  let _b44 = pn_sb(b, 44, 101) in
  let _b45 = pn_sb(b, 45, 110) in
  let _b46 = pn_sb(b, 46, 101) in
  let _b47 = pn_sb(b, 47, 47) in
  let _b48 = pn_sb(b, 48, 112) in
  let _b49 = pn_sb(b, 49, 114) in
  let _b50 = pn_sb(b, 50, 111) in
  let _b51 = pn_sb(b, 51, 106) in
  let _b52 = pn_sb(b, 52, 101) in
  let _b53 = pn_sb(b, 53, 99) in
  let _b54 = pn_sb(b, 54, 116) in
  let _b55 = pn_sb(b, 55, 95) in
  let _b56 = pn_sb(b, 56, 110) in
  let _b57 = pn_sb(b, 57, 97) in
  let _b58 = pn_sb(b, 58, 109) in
  let _b59 = pn_sb(b, 59, 101) in
  let _b60 = pn_sb(b, 60, 115) in
  let _b61 = pn_sb(b, 61, 112) in
  let _b62 = pn_sb(b, 62, 97) in
  let _b63 = pn_sb(b, 63, 99) in
  let _b64 = pn_sb(b, 64, 101) in
  let _b65 = pn_sb(b, 65, 95) in
  let _b66 = pn_sb(b, 66, 108) in
  let _b67 = pn_sb(b, 67, 97) in
  let _b68 = pn_sb(b, 68, 116) in
  let _b69 = pn_sb(b, 69, 101) in
  let _b70 = pn_sb(b, 70, 115) in
  let _b71 = pn_sb(b, 71, 116) in
  let _b72 = pn_sb(b, 72, 46) in
  let _b73 = pn_sb(b, 73, 106) in
  let _b74 = pn_sb(b, 74, 115) in
  let _b75 = pn_sb(b, 75, 111) in
  let _b76 = pn_sb(b, 76, 110) in
  let _z = pn_sb(b, 77, 0) in
  77 + ((_b0 + _b1 + _b2 + _b3 + _b4 + _b5 + _b6 + _b7 + _b8 + _b9 + _b10 + _b11 + _b12 + _b13 + _b14 + _b15 + _b16 + _b17 + _b18 + _b19 + _b20 + _b21 + _b22 + _b23 + _b24 + _b25 + _b26 + _b27 + _b28 + _b29 + _b30 + _b31 + _b32 + _b33 + _b34 + _b35 + _b36 + _b37 + _b38 + _b39 + _b40 + _b41 + _b42 + _b43 + _b44 + _b45 + _b46 + _b47 + _b48 + _b49 + _b50 + _b51 + _b52 + _b53 + _b54 + _b55 + _b56 + _b57 + _b58 + _b59 + _b60 + _b61 + _b62 + _b63 + _b64 + _b65 + _b66 + _b67 + _b68 + _b69 + _b70 + _b71 + _b72 + _b73 + _b74 + _b75 + _b76 + _z) & 0);

/// Appends the .gs-tmp temporary suffix to the path buffer.
effect(mmap) fn pn_app_gstmp(b:int, o:int) -> int =
  let _b0 = pn_sb(b, o + 0, 46) in
  let _b1 = pn_sb(b, o + 1, 103) in
  let _b2 = pn_sb(b, o + 2, 115) in
  let _b3 = pn_sb(b, o + 3, 45) in
  let _b4 = pn_sb(b, o + 4, 116) in
  let _b5 = pn_sb(b, o + 5, 109) in
  let _b6 = pn_sb(b, o + 6, 112) in
  o + 7 + ((_b0 + _b1 + _b2 + _b3 + _b4 + _b5 + _b6) & 0);
/// Appends the success status JSON prefix to the output buffer.
effect(mmap) fn pn_app_ok_pre(b:int, o:int) -> int =
  let _b0 = pn_sb(b, o + 0, 123) in
  let _b1 = pn_sb(b, o + 1, 34) in
  let _b2 = pn_sb(b, o + 2, 111) in
  let _b3 = pn_sb(b, o + 3, 107) in
  let _b4 = pn_sb(b, o + 4, 34) in
  let _b5 = pn_sb(b, o + 5, 58) in
  let _b6 = pn_sb(b, o + 6, 116) in
  let _b7 = pn_sb(b, o + 7, 114) in
  let _b8 = pn_sb(b, o + 8, 117) in
  let _b9 = pn_sb(b, o + 9, 101) in
  let _b10 = pn_sb(b, o + 10, 44) in
  let _b11 = pn_sb(b, o + 11, 34) in
  let _b12 = pn_sb(b, o + 12, 103) in
  let _b13 = pn_sb(b, o + 13, 117) in
  let _b14 = pn_sb(b, o + 14, 97) in
  let _b15 = pn_sb(b, o + 15, 114) in
  let _b16 = pn_sb(b, o + 16, 100) in
  let _b17 = pn_sb(b, o + 17, 34) in
  let _b18 = pn_sb(b, o + 18, 58) in
  let _b19 = pn_sb(b, o + 19, 34) in
  let _b20 = pn_sb(b, o + 20, 100) in
  let _b21 = pn_sb(b, o + 21, 101) in
  let _b22 = pn_sb(b, o + 22, 51) in
  let _b23 = pn_sb(b, o + 23, 95) in
  let _b24 = pn_sb(b, o + 24, 109) in
  let _b25 = pn_sb(b, o + 25, 97) in
  let _b26 = pn_sb(b, o + 26, 110) in
  let _b27 = pn_sb(b, o + 27, 97) in
  let _b28 = pn_sb(b, o + 28, 103) in
  let _b29 = pn_sb(b, o + 29, 101) in
  let _b30 = pn_sb(b, o + 30, 114) in
  let _b31 = pn_sb(b, o + 31, 95) in
  let _b32 = pn_sb(b, o + 32, 112) in
  let _b33 = pn_sb(b, o + 33, 114) in
  let _b34 = pn_sb(b, o + 34, 111) in
  let _b35 = pn_sb(b, o + 35, 106) in
  let _b36 = pn_sb(b, o + 36, 101) in
  let _b37 = pn_sb(b, o + 37, 99) in
  let _b38 = pn_sb(b, o + 38, 116) in
  let _b39 = pn_sb(b, o + 39, 95) in
  let _b40 = pn_sb(b, o + 40, 110) in
  let _b41 = pn_sb(b, o + 41, 97) in
  let _b42 = pn_sb(b, o + 42, 109) in
  let _b43 = pn_sb(b, o + 43, 101) in
  let _b44 = pn_sb(b, o + 44, 115) in
  let _b45 = pn_sb(b, o + 45, 112) in
  let _b46 = pn_sb(b, o + 46, 97) in
  let _b47 = pn_sb(b, o + 47, 99) in
  let _b48 = pn_sb(b, o + 48, 101) in
  let _b49 = pn_sb(b, o + 49, 95) in
  let _b50 = pn_sb(b, o + 50, 103) in
  let _b51 = pn_sb(b, o + 51, 117) in
  let _b52 = pn_sb(b, o + 52, 97) in
  let _b53 = pn_sb(b, o + 53, 114) in
  let _b54 = pn_sb(b, o + 54, 100) in
  let _b55 = pn_sb(b, o + 55, 34) in
  let _b56 = pn_sb(b, o + 56, 44) in
  let _b57 = pn_sb(b, o + 57, 34) in
  let _b58 = pn_sb(b, o + 58, 115) in
  let _b59 = pn_sb(b, o + 59, 97) in
  let _b60 = pn_sb(b, o + 60, 108) in
  let _b61 = pn_sb(b, o + 61, 116) in
  let _b62 = pn_sb(b, o + 62, 34) in
  let _b63 = pn_sb(b, o + 63, 58) in
  let _b64 = pn_sb(b, o + 64, 49) in
  let _b65 = pn_sb(b, o + 65, 51) in
  let _b66 = pn_sb(b, o + 66, 53) in
  let _b67 = pn_sb(b, o + 67, 56) in
  let _b68 = pn_sb(b, o + 68, 54) in
  let _b69 = pn_sb(b, o + 69, 50) in
  let _b70 = pn_sb(b, o + 70, 44) in
  let _b71 = pn_sb(b, o + 71, 34) in
  let _b72 = pn_sb(b, o + 72, 115) in
  let _b73 = pn_sb(b, o + 73, 116) in
  let _b74 = pn_sb(b, o + 74, 97) in
  let _b75 = pn_sb(b, o + 75, 116) in
  let _b76 = pn_sb(b, o + 76, 101) in
  let _b77 = pn_sb(b, o + 77, 34) in
  let _b78 = pn_sb(b, o + 78, 58) in
  let _b79 = pn_sb(b, o + 79, 34) in
  let _b80 = pn_sb(b, o + 80, 67) in
  let _b81 = pn_sb(b, o + 81, 76) in
  let _b82 = pn_sb(b, o + 82, 69) in
  let _b83 = pn_sb(b, o + 83, 65) in
  let _b84 = pn_sb(b, o + 84, 78) in
  let _b85 = pn_sb(b, o + 85, 34) in
  let _b86 = pn_sb(b, o + 86, 44) in
  let _b87 = pn_sb(b, o + 87, 34) in
  let _b88 = pn_sb(b, o + 88, 115) in
  let _b89 = pn_sb(b, o + 89, 99) in
  let _b90 = pn_sb(b, o + 90, 97) in
  let _b91 = pn_sb(b, o + 91, 110) in
  let _b92 = pn_sb(b, o + 92, 110) in
  let _b93 = pn_sb(b, o + 93, 101) in
  let _b94 = pn_sb(b, o + 94, 100) in
  let _b95 = pn_sb(b, o + 95, 95) in
  let _b96 = pn_sb(b, o + 96, 100) in
  let _b97 = pn_sb(b, o + 97, 105) in
  let _b98 = pn_sb(b, o + 98, 114) in
  let _b99 = pn_sb(b, o + 99, 115) in
  let _b100 = pn_sb(b, o + 100, 34) in
  let _b101 = pn_sb(b, o + 101, 58) in
  o + 102 + ((_b0 + _b1 + _b2 + _b3 + _b4 + _b5 + _b6 + _b7 + _b8 + _b9 + _b10 + _b11 + _b12 + _b13 + _b14 + _b15 + _b16 + _b17 + _b18 + _b19 + _b20 + _b21 + _b22 + _b23 + _b24 + _b25 + _b26 + _b27 + _b28 + _b29 + _b30 + _b31 + _b32 + _b33 + _b34 + _b35 + _b36 + _b37 + _b38 + _b39 + _b40 + _b41 + _b42 + _b43 + _b44 + _b45 + _b46 + _b47 + _b48 + _b49 + _b50 + _b51 + _b52 + _b53 + _b54 + _b55 + _b56 + _b57 + _b58 + _b59 + _b60 + _b61 + _b62 + _b63 + _b64 + _b65 + _b66 + _b67 + _b68 + _b69 + _b70 + _b71 + _b72 + _b73 + _b74 + _b75 + _b76 + _b77 + _b78 + _b79 + _b80 + _b81 + _b82 + _b83 + _b84 + _b85 + _b86 + _b87 + _b88 + _b89 + _b90 + _b91 + _b92 + _b93 + _b94 + _b95 + _b96 + _b97 + _b98 + _b99 + _b100 + _b101) & 0);
/// Appends the dry-run status JSON prefix to the output buffer.
effect(mmap) fn pn_app_dr_pre(b:int, o:int) -> int =
  let _b0 = pn_sb(b, o + 0, 123) in
  let _b1 = pn_sb(b, o + 1, 34) in
  let _b2 = pn_sb(b, o + 2, 111) in
  let _b3 = pn_sb(b, o + 3, 107) in
  let _b4 = pn_sb(b, o + 4, 34) in
  let _b5 = pn_sb(b, o + 5, 58) in
  let _b6 = pn_sb(b, o + 6, 102) in
  let _b7 = pn_sb(b, o + 7, 97) in
  let _b8 = pn_sb(b, o + 8, 108) in
  let _b9 = pn_sb(b, o + 9, 115) in
  let _b10 = pn_sb(b, o + 10, 101) in
  let _b11 = pn_sb(b, o + 11, 44) in
  let _b12 = pn_sb(b, o + 12, 34) in
  let _b13 = pn_sb(b, o + 13, 103) in
  let _b14 = pn_sb(b, o + 14, 117) in
  let _b15 = pn_sb(b, o + 15, 97) in
  let _b16 = pn_sb(b, o + 16, 114) in
  let _b17 = pn_sb(b, o + 17, 100) in
  let _b18 = pn_sb(b, o + 18, 34) in
  let _b19 = pn_sb(b, o + 19, 58) in
  let _b20 = pn_sb(b, o + 20, 34) in
  let _b21 = pn_sb(b, o + 21, 100) in
  let _b22 = pn_sb(b, o + 22, 101) in
  let _b23 = pn_sb(b, o + 23, 51) in
  let _b24 = pn_sb(b, o + 24, 95) in
  let _b25 = pn_sb(b, o + 25, 109) in
  let _b26 = pn_sb(b, o + 26, 97) in
  let _b27 = pn_sb(b, o + 27, 110) in
  let _b28 = pn_sb(b, o + 28, 97) in
  let _b29 = pn_sb(b, o + 29, 103) in
  let _b30 = pn_sb(b, o + 30, 101) in
  let _b31 = pn_sb(b, o + 31, 114) in
  let _b32 = pn_sb(b, o + 32, 95) in
  let _b33 = pn_sb(b, o + 33, 112) in
  let _b34 = pn_sb(b, o + 34, 114) in
  let _b35 = pn_sb(b, o + 35, 111) in
  let _b36 = pn_sb(b, o + 36, 106) in
  let _b37 = pn_sb(b, o + 37, 101) in
  let _b38 = pn_sb(b, o + 38, 99) in
  let _b39 = pn_sb(b, o + 39, 116) in
  let _b40 = pn_sb(b, o + 40, 95) in
  let _b41 = pn_sb(b, o + 41, 110) in
  let _b42 = pn_sb(b, o + 42, 97) in
  let _b43 = pn_sb(b, o + 43, 109) in
  let _b44 = pn_sb(b, o + 44, 101) in
  let _b45 = pn_sb(b, o + 45, 115) in
  let _b46 = pn_sb(b, o + 46, 112) in
  let _b47 = pn_sb(b, o + 47, 97) in
  let _b48 = pn_sb(b, o + 48, 99) in
  let _b49 = pn_sb(b, o + 49, 101) in
  let _b50 = pn_sb(b, o + 50, 95) in
  let _b51 = pn_sb(b, o + 51, 103) in
  let _b52 = pn_sb(b, o + 52, 117) in
  let _b53 = pn_sb(b, o + 53, 97) in
  let _b54 = pn_sb(b, o + 54, 114) in
  let _b55 = pn_sb(b, o + 55, 100) in
  let _b56 = pn_sb(b, o + 56, 34) in
  let _b57 = pn_sb(b, o + 57, 44) in
  let _b58 = pn_sb(b, o + 58, 34) in
  let _b59 = pn_sb(b, o + 59, 115) in
  let _b60 = pn_sb(b, o + 60, 97) in
  let _b61 = pn_sb(b, o + 61, 108) in
  let _b62 = pn_sb(b, o + 62, 116) in
  let _b63 = pn_sb(b, o + 63, 34) in
  let _b64 = pn_sb(b, o + 64, 58) in
  let _b65 = pn_sb(b, o + 65, 49) in
  let _b66 = pn_sb(b, o + 66, 51) in
  let _b67 = pn_sb(b, o + 67, 53) in
  let _b68 = pn_sb(b, o + 68, 56) in
  let _b69 = pn_sb(b, o + 69, 54) in
  let _b70 = pn_sb(b, o + 70, 50) in
  let _b71 = pn_sb(b, o + 71, 44) in
  let _b72 = pn_sb(b, o + 72, 34) in
  let _b73 = pn_sb(b, o + 73, 115) in
  let _b74 = pn_sb(b, o + 74, 116) in
  let _b75 = pn_sb(b, o + 75, 97) in
  let _b76 = pn_sb(b, o + 76, 116) in
  let _b77 = pn_sb(b, o + 77, 101) in
  let _b78 = pn_sb(b, o + 78, 34) in
  let _b79 = pn_sb(b, o + 79, 58) in
  let _b80 = pn_sb(b, o + 80, 34) in
  let _b81 = pn_sb(b, o + 81, 68) in
  let _b82 = pn_sb(b, o + 82, 82) in
  let _b83 = pn_sb(b, o + 83, 73) in
  let _b84 = pn_sb(b, o + 84, 70) in
  let _b85 = pn_sb(b, o + 85, 84) in
  let _b86 = pn_sb(b, o + 86, 34) in
  let _b87 = pn_sb(b, o + 87, 44) in
  let _b88 = pn_sb(b, o + 88, 34) in
  let _b89 = pn_sb(b, o + 89, 115) in
  let _b90 = pn_sb(b, o + 90, 99) in
  let _b91 = pn_sb(b, o + 91, 97) in
  let _b92 = pn_sb(b, o + 92, 110) in
  let _b93 = pn_sb(b, o + 93, 110) in
  let _b94 = pn_sb(b, o + 94, 101) in
  let _b95 = pn_sb(b, o + 95, 100) in
  let _b96 = pn_sb(b, o + 96, 95) in
  let _b97 = pn_sb(b, o + 97, 100) in
  let _b98 = pn_sb(b, o + 98, 105) in
  let _b99 = pn_sb(b, o + 99, 114) in
  let _b100 = pn_sb(b, o + 100, 115) in
  let _b101 = pn_sb(b, o + 101, 34) in
  let _b102 = pn_sb(b, o + 102, 58) in
  o + 103 + ((_b0 + _b1 + _b2 + _b3 + _b4 + _b5 + _b6 + _b7 + _b8 + _b9 + _b10 + _b11 + _b12 + _b13 + _b14 + _b15 + _b16 + _b17 + _b18 + _b19 + _b20 + _b21 + _b22 + _b23 + _b24 + _b25 + _b26 + _b27 + _b28 + _b29 + _b30 + _b31 + _b32 + _b33 + _b34 + _b35 + _b36 + _b37 + _b38 + _b39 + _b40 + _b41 + _b42 + _b43 + _b44 + _b45 + _b46 + _b47 + _b48 + _b49 + _b50 + _b51 + _b52 + _b53 + _b54 + _b55 + _b56 + _b57 + _b58 + _b59 + _b60 + _b61 + _b62 + _b63 + _b64 + _b65 + _b66 + _b67 + _b68 + _b69 + _b70 + _b71 + _b72 + _b73 + _b74 + _b75 + _b76 + _b77 + _b78 + _b79 + _b80 + _b81 + _b82 + _b83 + _b84 + _b85 + _b86 + _b87 + _b88 + _b89 + _b90 + _b91 + _b92 + _b93 + _b94 + _b95 + _b96 + _b97 + _b98 + _b99 + _b100 + _b101 + _b102) & 0);
/// Appends the I/O error status JSON prefix to the output buffer.
effect(mmap) fn pn_app_io_pre(b:int, o:int) -> int =
  let _b0 = pn_sb(b, o + 0, 123) in
  let _b1 = pn_sb(b, o + 1, 34) in
  let _b2 = pn_sb(b, o + 2, 111) in
  let _b3 = pn_sb(b, o + 3, 107) in
  let _b4 = pn_sb(b, o + 4, 34) in
  let _b5 = pn_sb(b, o + 5, 58) in
  let _b6 = pn_sb(b, o + 6, 102) in
  let _b7 = pn_sb(b, o + 7, 97) in
  let _b8 = pn_sb(b, o + 8, 108) in
  let _b9 = pn_sb(b, o + 9, 115) in
  let _b10 = pn_sb(b, o + 10, 101) in
  let _b11 = pn_sb(b, o + 11, 44) in
  let _b12 = pn_sb(b, o + 12, 34) in
  let _b13 = pn_sb(b, o + 13, 103) in
  let _b14 = pn_sb(b, o + 14, 117) in
  let _b15 = pn_sb(b, o + 15, 97) in
  let _b16 = pn_sb(b, o + 16, 114) in
  let _b17 = pn_sb(b, o + 17, 100) in
  let _b18 = pn_sb(b, o + 18, 34) in
  let _b19 = pn_sb(b, o + 19, 58) in
  let _b20 = pn_sb(b, o + 20, 34) in
  let _b21 = pn_sb(b, o + 21, 100) in
  let _b22 = pn_sb(b, o + 22, 101) in
  let _b23 = pn_sb(b, o + 23, 51) in
  let _b24 = pn_sb(b, o + 24, 95) in
  let _b25 = pn_sb(b, o + 25, 109) in
  let _b26 = pn_sb(b, o + 26, 97) in
  let _b27 = pn_sb(b, o + 27, 110) in
  let _b28 = pn_sb(b, o + 28, 97) in
  let _b29 = pn_sb(b, o + 29, 103) in
  let _b30 = pn_sb(b, o + 30, 101) in
  let _b31 = pn_sb(b, o + 31, 114) in
  let _b32 = pn_sb(b, o + 32, 95) in
  let _b33 = pn_sb(b, o + 33, 112) in
  let _b34 = pn_sb(b, o + 34, 114) in
  let _b35 = pn_sb(b, o + 35, 111) in
  let _b36 = pn_sb(b, o + 36, 106) in
  let _b37 = pn_sb(b, o + 37, 101) in
  let _b38 = pn_sb(b, o + 38, 99) in
  let _b39 = pn_sb(b, o + 39, 116) in
  let _b40 = pn_sb(b, o + 40, 95) in
  let _b41 = pn_sb(b, o + 41, 110) in
  let _b42 = pn_sb(b, o + 42, 97) in
  let _b43 = pn_sb(b, o + 43, 109) in
  let _b44 = pn_sb(b, o + 44, 101) in
  let _b45 = pn_sb(b, o + 45, 115) in
  let _b46 = pn_sb(b, o + 46, 112) in
  let _b47 = pn_sb(b, o + 47, 97) in
  let _b48 = pn_sb(b, o + 48, 99) in
  let _b49 = pn_sb(b, o + 49, 101) in
  let _b50 = pn_sb(b, o + 50, 95) in
  let _b51 = pn_sb(b, o + 51, 103) in
  let _b52 = pn_sb(b, o + 52, 117) in
  let _b53 = pn_sb(b, o + 53, 97) in
  let _b54 = pn_sb(b, o + 54, 114) in
  let _b55 = pn_sb(b, o + 55, 100) in
  let _b56 = pn_sb(b, o + 56, 34) in
  let _b57 = pn_sb(b, o + 57, 44) in
  let _b58 = pn_sb(b, o + 58, 34) in
  let _b59 = pn_sb(b, o + 59, 115) in
  let _b60 = pn_sb(b, o + 60, 97) in
  let _b61 = pn_sb(b, o + 61, 108) in
  let _b62 = pn_sb(b, o + 62, 116) in
  let _b63 = pn_sb(b, o + 63, 34) in
  let _b64 = pn_sb(b, o + 64, 58) in
  let _b65 = pn_sb(b, o + 65, 49) in
  let _b66 = pn_sb(b, o + 66, 51) in
  let _b67 = pn_sb(b, o + 67, 53) in
  let _b68 = pn_sb(b, o + 68, 56) in
  let _b69 = pn_sb(b, o + 69, 54) in
  let _b70 = pn_sb(b, o + 70, 50) in
  let _b71 = pn_sb(b, o + 71, 44) in
  let _b72 = pn_sb(b, o + 72, 34) in
  let _b73 = pn_sb(b, o + 73, 115) in
  let _b74 = pn_sb(b, o + 74, 116) in
  let _b75 = pn_sb(b, o + 75, 97) in
  let _b76 = pn_sb(b, o + 76, 116) in
  let _b77 = pn_sb(b, o + 77, 101) in
  let _b78 = pn_sb(b, o + 78, 34) in
  let _b79 = pn_sb(b, o + 79, 58) in
  let _b80 = pn_sb(b, o + 80, 34) in
  let _b81 = pn_sb(b, o + 81, 73) in
  let _b82 = pn_sb(b, o + 82, 79) in
  let _b83 = pn_sb(b, o + 83, 95) in
  let _b84 = pn_sb(b, o + 84, 69) in
  let _b85 = pn_sb(b, o + 85, 82) in
  let _b86 = pn_sb(b, o + 86, 82) in
  let _b87 = pn_sb(b, o + 87, 34) in
  let _b88 = pn_sb(b, o + 88, 44) in
  let _b89 = pn_sb(b, o + 89, 34) in
  let _b90 = pn_sb(b, o + 90, 115) in
  let _b91 = pn_sb(b, o + 91, 99) in
  let _b92 = pn_sb(b, o + 92, 97) in
  let _b93 = pn_sb(b, o + 93, 110) in
  let _b94 = pn_sb(b, o + 94, 110) in
  let _b95 = pn_sb(b, o + 95, 101) in
  let _b96 = pn_sb(b, o + 96, 100) in
  let _b97 = pn_sb(b, o + 97, 95) in
  let _b98 = pn_sb(b, o + 98, 100) in
  let _b99 = pn_sb(b, o + 99, 105) in
  let _b100 = pn_sb(b, o + 100, 114) in
  let _b101 = pn_sb(b, o + 101, 115) in
  let _b102 = pn_sb(b, o + 102, 34) in
  let _b103 = pn_sb(b, o + 103, 58) in
  o + 104 + ((_b0 + _b1 + _b2 + _b3 + _b4 + _b5 + _b6 + _b7 + _b8 + _b9 + _b10 + _b11 + _b12 + _b13 + _b14 + _b15 + _b16 + _b17 + _b18 + _b19 + _b20 + _b21 + _b22 + _b23 + _b24 + _b25 + _b26 + _b27 + _b28 + _b29 + _b30 + _b31 + _b32 + _b33 + _b34 + _b35 + _b36 + _b37 + _b38 + _b39 + _b40 + _b41 + _b42 + _b43 + _b44 + _b45 + _b46 + _b47 + _b48 + _b49 + _b50 + _b51 + _b52 + _b53 + _b54 + _b55 + _b56 + _b57 + _b58 + _b59 + _b60 + _b61 + _b62 + _b63 + _b64 + _b65 + _b66 + _b67 + _b68 + _b69 + _b70 + _b71 + _b72 + _b73 + _b74 + _b75 + _b76 + _b77 + _b78 + _b79 + _b80 + _b81 + _b82 + _b83 + _b84 + _b85 + _b86 + _b87 + _b88 + _b89 + _b90 + _b91 + _b92 + _b93 + _b94 + _b95 + _b96 + _b97 + _b98 + _b99 + _b100 + _b101 + _b102 + _b103) & 0);
/// Appends the closing JSON suffix for status output.
effect(mmap) fn pn_app_out_end(b:int, o:int) -> int =
  let _b0 = pn_sb(b, o + 0, 44) in
  let _b1 = pn_sb(b, o + 1, 34) in
  let _b2 = pn_sb(b, o + 2, 109) in
  let _b3 = pn_sb(b, o + 3, 97) in
  let _b4 = pn_sb(b, o + 4, 120) in
  let _b5 = pn_sb(b, o + 5, 95) in
  let _b6 = pn_sb(b, o + 6, 100) in
  let _b7 = pn_sb(b, o + 7, 101) in
  let _b8 = pn_sb(b, o + 8, 112) in
  let _b9 = pn_sb(b, o + 9, 116) in
  let _b10 = pn_sb(b, o + 10, 104) in
  let _b11 = pn_sb(b, o + 11, 34) in
  let _b12 = pn_sb(b, o + 12, 58) in
  let _b13 = pn_sb(b, o + 13, 49) in
  let _b14 = pn_sb(b, o + 14, 50) in
  let _b15 = pn_sb(b, o + 15, 44) in
  let _b16 = pn_sb(b, o + 16, 34) in
  let _b17 = pn_sb(b, o + 17, 109) in
  let _b18 = pn_sb(b, o + 18, 97) in
  let _b19 = pn_sb(b, o + 19, 120) in
  let _b20 = pn_sb(b, o + 20, 95) in
  let _b21 = pn_sb(b, o + 21, 115) in
  let _b22 = pn_sb(b, o + 22, 99) in
  let _b23 = pn_sb(b, o + 23, 97) in
  let _b24 = pn_sb(b, o + 24, 110) in
  let _b25 = pn_sb(b, o + 25, 95) in
  let _b26 = pn_sb(b, o + 26, 100) in
  let _b27 = pn_sb(b, o + 27, 105) in
  let _b28 = pn_sb(b, o + 28, 114) in
  let _b29 = pn_sb(b, o + 29, 115) in
  let _b30 = pn_sb(b, o + 30, 34) in
  let _b31 = pn_sb(b, o + 31, 58) in
  let _b32 = pn_sb(b, o + 32, 50) in
  let _b33 = pn_sb(b, o + 33, 48) in
  let _b34 = pn_sb(b, o + 34, 48) in
  let _b35 = pn_sb(b, o + 35, 48) in
  let _b36 = pn_sb(b, o + 36, 48) in
  let _b37 = pn_sb(b, o + 37, 125) in
  let _b38 = pn_sb(b, o + 38, 10) in
  o + 39 + ((_b0 + _b1 + _b2 + _b3 + _b4 + _b5 + _b6 + _b7 + _b8 + _b9 + _b10 + _b11 + _b12 + _b13 + _b14 + _b15 + _b16 + _b17 + _b18 + _b19 + _b20 + _b21 + _b22 + _b23 + _b24 + _b25 + _b26 + _b27 + _b28 + _b29 + _b30 + _b31 + _b32 + _b33 + _b34 + _b35 + _b36 + _b37 + _b38) & 0);
/// Appends the opening JSON prefix for apply state output.
effect(mmap) fn pn_app_j_pre(b:int, o:int) -> int =
  let _b0 = pn_sb(b, o + 0, 123) in
  let _b1 = pn_sb(b, o + 1, 34) in
  let _b2 = pn_sb(b, o + 2, 111) in
  let _b3 = pn_sb(b, o + 3, 107) in
  let _b4 = pn_sb(b, o + 4, 34) in
  let _b5 = pn_sb(b, o + 5, 58) in
  let _b6 = pn_sb(b, o + 6, 116) in
  let _b7 = pn_sb(b, o + 7, 114) in
  let _b8 = pn_sb(b, o + 8, 117) in
  let _b9 = pn_sb(b, o + 9, 101) in
  let _b10 = pn_sb(b, o + 10, 44) in
  let _b11 = pn_sb(b, o + 11, 34) in
  let _b12 = pn_sb(b, o + 12, 103) in
  let _b13 = pn_sb(b, o + 13, 117) in
  let _b14 = pn_sb(b, o + 14, 97) in
  let _b15 = pn_sb(b, o + 15, 114) in
  let _b16 = pn_sb(b, o + 16, 100) in
  let _b17 = pn_sb(b, o + 17, 34) in
  let _b18 = pn_sb(b, o + 18, 58) in
  let _b19 = pn_sb(b, o + 19, 34) in
  let _b20 = pn_sb(b, o + 20, 100) in
  let _b21 = pn_sb(b, o + 21, 101) in
  let _b22 = pn_sb(b, o + 22, 51) in
  let _b23 = pn_sb(b, o + 23, 95) in
  let _b24 = pn_sb(b, o + 24, 109) in
  let _b25 = pn_sb(b, o + 25, 97) in
  let _b26 = pn_sb(b, o + 26, 110) in
  let _b27 = pn_sb(b, o + 27, 97) in
  let _b28 = pn_sb(b, o + 28, 103) in
  let _b29 = pn_sb(b, o + 29, 101) in
  let _b30 = pn_sb(b, o + 30, 114) in
  let _b31 = pn_sb(b, o + 31, 95) in
  let _b32 = pn_sb(b, o + 32, 112) in
  let _b33 = pn_sb(b, o + 33, 114) in
  let _b34 = pn_sb(b, o + 34, 111) in
  let _b35 = pn_sb(b, o + 35, 106) in
  let _b36 = pn_sb(b, o + 36, 101) in
  let _b37 = pn_sb(b, o + 37, 99) in
  let _b38 = pn_sb(b, o + 38, 116) in
  let _b39 = pn_sb(b, o + 39, 95) in
  let _b40 = pn_sb(b, o + 40, 110) in
  let _b41 = pn_sb(b, o + 41, 97) in
  let _b42 = pn_sb(b, o + 42, 109) in
  let _b43 = pn_sb(b, o + 43, 101) in
  let _b44 = pn_sb(b, o + 44, 115) in
  let _b45 = pn_sb(b, o + 45, 112) in
  let _b46 = pn_sb(b, o + 46, 97) in
  let _b47 = pn_sb(b, o + 47, 99) in
  let _b48 = pn_sb(b, o + 48, 101) in
  let _b49 = pn_sb(b, o + 49, 95) in
  let _b50 = pn_sb(b, o + 50, 103) in
  let _b51 = pn_sb(b, o + 51, 117) in
  let _b52 = pn_sb(b, o + 52, 97) in
  let _b53 = pn_sb(b, o + 53, 114) in
  let _b54 = pn_sb(b, o + 54, 100) in
  let _b55 = pn_sb(b, o + 55, 34) in
  let _b56 = pn_sb(b, o + 56, 44) in
  let _b57 = pn_sb(b, o + 57, 34) in
  let _b58 = pn_sb(b, o + 58, 115) in
  let _b59 = pn_sb(b, o + 59, 97) in
  let _b60 = pn_sb(b, o + 60, 108) in
  let _b61 = pn_sb(b, o + 61, 116) in
  let _b62 = pn_sb(b, o + 62, 34) in
  let _b63 = pn_sb(b, o + 63, 58) in
  let _b64 = pn_sb(b, o + 64, 49) in
  let _b65 = pn_sb(b, o + 65, 51) in
  let _b66 = pn_sb(b, o + 66, 53) in
  let _b67 = pn_sb(b, o + 67, 56) in
  let _b68 = pn_sb(b, o + 68, 54) in
  let _b69 = pn_sb(b, o + 69, 50) in
  let _b70 = pn_sb(b, o + 70, 44) in
  let _b71 = pn_sb(b, o + 71, 34) in
  let _b72 = pn_sb(b, o + 72, 115) in
  let _b73 = pn_sb(b, o + 73, 99) in
  let _b74 = pn_sb(b, o + 74, 104) in
  let _b75 = pn_sb(b, o + 75, 101) in
  let _b76 = pn_sb(b, o + 76, 109) in
  let _b77 = pn_sb(b, o + 77, 97) in
  let _b78 = pn_sb(b, o + 78, 34) in
  let _b79 = pn_sb(b, o + 79, 58) in
  let _b80 = pn_sb(b, o + 80, 34) in
  let _b81 = pn_sb(b, o + 81, 111) in
  let _b82 = pn_sb(b, o + 82, 102) in
  let _b83 = pn_sb(b, o + 83, 102) in
  let _b84 = pn_sb(b, o + 84, 105) in
  let _b85 = pn_sb(b, o + 85, 99) in
  let _b86 = pn_sb(b, o + 86, 101) in
  let _b87 = pn_sb(b, o + 87, 45) in
  let _b88 = pn_sb(b, o + 88, 109) in
  let _b89 = pn_sb(b, o + 89, 97) in
  let _b90 = pn_sb(b, o + 90, 110) in
  let _b91 = pn_sb(b, o + 91, 97) in
  let _b92 = pn_sb(b, o + 92, 103) in
  let _b93 = pn_sb(b, o + 93, 101) in
  let _b94 = pn_sb(b, o + 94, 114) in
  let _b95 = pn_sb(b, o + 95, 45) in
  let _b96 = pn_sb(b, o + 96, 112) in
  let _b97 = pn_sb(b, o + 97, 114) in
  let _b98 = pn_sb(b, o + 98, 111) in
  let _b99 = pn_sb(b, o + 99, 106) in
  let _b100 = pn_sb(b, o + 100, 101) in
  let _b101 = pn_sb(b, o + 101, 99) in
  let _b102 = pn_sb(b, o + 102, 116) in
  let _b103 = pn_sb(b, o + 103, 45) in
  let _b104 = pn_sb(b, o + 104, 110) in
  let _b105 = pn_sb(b, o + 105, 97) in
  let _b106 = pn_sb(b, o + 106, 109) in
  let _b107 = pn_sb(b, o + 107, 101) in
  let _b108 = pn_sb(b, o + 108, 115) in
  let _b109 = pn_sb(b, o + 109, 112) in
  let _b110 = pn_sb(b, o + 110, 97) in
  let _b111 = pn_sb(b, o + 111, 99) in
  let _b112 = pn_sb(b, o + 112, 101) in
  let _b113 = pn_sb(b, o + 113, 47) in
  let _b114 = pn_sb(b, o + 114, 118) in
  let _b115 = pn_sb(b, o + 115, 49) in
  let _b116 = pn_sb(b, o + 116, 34) in
  let _b117 = pn_sb(b, o + 117, 44) in
  let _b118 = pn_sb(b, o + 118, 34) in
  let _b119 = pn_sb(b, o + 119, 109) in
  let _b120 = pn_sb(b, o + 120, 111) in
  let _b121 = pn_sb(b, o + 121, 100) in
  let _b122 = pn_sb(b, o + 122, 101) in
  let _b123 = pn_sb(b, o + 123, 34) in
  let _b124 = pn_sb(b, o + 124, 58) in
  let _b125 = pn_sb(b, o + 125, 34) in
  let _b126 = pn_sb(b, o + 126, 97) in
  let _b127 = pn_sb(b, o + 127, 112) in
  let _b128 = pn_sb(b, o + 128, 112) in
  let _b129 = pn_sb(b, o + 129, 108) in
  let _b130 = pn_sb(b, o + 130, 121) in
  let _b131 = pn_sb(b, o + 131, 34) in
  let _b132 = pn_sb(b, o + 132, 44) in
  let _b133 = pn_sb(b, o + 133, 34) in
  let _b134 = pn_sb(b, o + 134, 115) in
  let _b135 = pn_sb(b, o + 135, 99) in
  let _b136 = pn_sb(b, o + 136, 97) in
  let _b137 = pn_sb(b, o + 137, 110) in
  let _b138 = pn_sb(b, o + 138, 95) in
  let _b139 = pn_sb(b, o + 139, 99) in
  let _b140 = pn_sb(b, o + 140, 111) in
  let _b141 = pn_sb(b, o + 141, 109) in
  let _b142 = pn_sb(b, o + 142, 112) in
  let _b143 = pn_sb(b, o + 143, 108) in
  let _b144 = pn_sb(b, o + 144, 101) in
  let _b145 = pn_sb(b, o + 145, 116) in
  let _b146 = pn_sb(b, o + 146, 101) in
  let _b147 = pn_sb(b, o + 147, 34) in
  let _b148 = pn_sb(b, o + 148, 58) in
  let _b149 = pn_sb(b, o + 149, 116) in
  let _b150 = pn_sb(b, o + 150, 114) in
  let _b151 = pn_sb(b, o + 151, 117) in
  let _b152 = pn_sb(b, o + 152, 101) in
  let _b153 = pn_sb(b, o + 153, 44) in
  let _b154 = pn_sb(b, o + 154, 34) in
  let _b155 = pn_sb(b, o + 155, 99) in
  let _b156 = pn_sb(b, o + 156, 97) in
  let _b157 = pn_sb(b, o + 157, 110) in
  let _b158 = pn_sb(b, o + 158, 100) in
  let _b159 = pn_sb(b, o + 159, 105) in
  let _b160 = pn_sb(b, o + 160, 100) in
  let _b161 = pn_sb(b, o + 161, 97) in
  let _b162 = pn_sb(b, o + 162, 116) in
  let _b163 = pn_sb(b, o + 163, 101) in
  let _b164 = pn_sb(b, o + 164, 95) in
  let _b165 = pn_sb(b, o + 165, 99) in
  let _b166 = pn_sb(b, o + 166, 111) in
  let _b167 = pn_sb(b, o + 167, 117) in
  let _b168 = pn_sb(b, o + 168, 110) in
  let _b169 = pn_sb(b, o + 169, 116) in
  let _b170 = pn_sb(b, o + 170, 34) in
  let _b171 = pn_sb(b, o + 171, 58) in
  let _b172 = pn_sb(b, o + 172, 48) in
  let _b173 = pn_sb(b, o + 173, 44) in
  let _b174 = pn_sb(b, o + 174, 34) in
  let _b175 = pn_sb(b, o + 175, 109) in
  let _b176 = pn_sb(b, o + 176, 97) in
  let _b177 = pn_sb(b, o + 177, 120) in
  let _b178 = pn_sb(b, o + 178, 95) in
  let _b179 = pn_sb(b, o + 179, 100) in
  let _b180 = pn_sb(b, o + 180, 101) in
  let _b181 = pn_sb(b, o + 181, 112) in
  let _b182 = pn_sb(b, o + 182, 116) in
  let _b183 = pn_sb(b, o + 183, 104) in
  let _b184 = pn_sb(b, o + 184, 34) in
  let _b185 = pn_sb(b, o + 185, 58) in
  let _b186 = pn_sb(b, o + 186, 49) in
  let _b187 = pn_sb(b, o + 187, 50) in
  let _b188 = pn_sb(b, o + 188, 44) in
  let _b189 = pn_sb(b, o + 189, 34) in
  let _b190 = pn_sb(b, o + 190, 109) in
  let _b191 = pn_sb(b, o + 191, 97) in
  let _b192 = pn_sb(b, o + 192, 120) in
  let _b193 = pn_sb(b, o + 193, 95) in
  let _b194 = pn_sb(b, o + 194, 115) in
  let _b195 = pn_sb(b, o + 195, 99) in
  let _b196 = pn_sb(b, o + 196, 97) in
  let _b197 = pn_sb(b, o + 197, 110) in
  let _b198 = pn_sb(b, o + 198, 95) in
  let _b199 = pn_sb(b, o + 199, 100) in
  let _b200 = pn_sb(b, o + 200, 105) in
  let _b201 = pn_sb(b, o + 201, 114) in
  let _b202 = pn_sb(b, o + 202, 115) in
  let _b203 = pn_sb(b, o + 203, 34) in
  let _b204 = pn_sb(b, o + 204, 58) in
  let _b205 = pn_sb(b, o + 205, 50) in
  let _b206 = pn_sb(b, o + 206, 48) in
  let _b207 = pn_sb(b, o + 207, 48) in
  let _b208 = pn_sb(b, o + 208, 48) in
  let _b209 = pn_sb(b, o + 209, 48) in
  let _b210 = pn_sb(b, o + 210, 44) in
  let _b211 = pn_sb(b, o + 211, 34) in
  let _b212 = pn_sb(b, o + 212, 115) in
  let _b213 = pn_sb(b, o + 213, 99) in
  let _b214 = pn_sb(b, o + 214, 97) in
  let _b215 = pn_sb(b, o + 215, 110) in
  let _b216 = pn_sb(b, o + 216, 110) in
  let _b217 = pn_sb(b, o + 217, 101) in
  let _b218 = pn_sb(b, o + 218, 100) in
  let _b219 = pn_sb(b, o + 219, 95) in
  let _b220 = pn_sb(b, o + 220, 100) in
  let _b221 = pn_sb(b, o + 221, 105) in
  let _b222 = pn_sb(b, o + 222, 114) in
  let _b223 = pn_sb(b, o + 223, 115) in
  let _b224 = pn_sb(b, o + 224, 34) in
  let _b225 = pn_sb(b, o + 225, 58) in
  o + 226 + ((_b0 + _b1 + _b2 + _b3 + _b4 + _b5 + _b6 + _b7 + _b8 + _b9 + _b10 + _b11 + _b12 + _b13 + _b14 + _b15 + _b16 + _b17 + _b18 + _b19 + _b20 + _b21 + _b22 + _b23 + _b24 + _b25 + _b26 + _b27 + _b28 + _b29 + _b30 + _b31 + _b32 + _b33 + _b34 + _b35 + _b36 + _b37 + _b38 + _b39 + _b40 + _b41 + _b42 + _b43 + _b44 + _b45 + _b46 + _b47 + _b48 + _b49 + _b50 + _b51 + _b52 + _b53 + _b54 + _b55 + _b56 + _b57 + _b58 + _b59 + _b60 + _b61 + _b62 + _b63 + _b64 + _b65 + _b66 + _b67 + _b68 + _b69 + _b70 + _b71 + _b72 + _b73 + _b74 + _b75 + _b76 + _b77 + _b78 + _b79 + _b80 + _b81 + _b82 + _b83 + _b84 + _b85 + _b86 + _b87 + _b88 + _b89 + _b90 + _b91 + _b92 + _b93 + _b94 + _b95 + _b96 + _b97 + _b98 + _b99 + _b100 + _b101 + _b102 + _b103 + _b104 + _b105 + _b106 + _b107 + _b108 + _b109 + _b110 + _b111 + _b112 + _b113 + _b114 + _b115 + _b116 + _b117 + _b118 + _b119 + _b120 + _b121 + _b122 + _b123 + _b124 + _b125 + _b126 + _b127 + _b128 + _b129 + _b130 + _b131 + _b132 + _b133 + _b134 + _b135 + _b136 + _b137 + _b138 + _b139 + _b140 + _b141 + _b142 + _b143 + _b144 + _b145 + _b146 + _b147 + _b148 + _b149 + _b150 + _b151 + _b152 + _b153 + _b154 + _b155 + _b156 + _b157 + _b158 + _b159 + _b160 + _b161 + _b162 + _b163 + _b164 + _b165 + _b166 + _b167 + _b168 + _b169 + _b170 + _b171 + _b172 + _b173 + _b174 + _b175 + _b176 + _b177 + _b178 + _b179 + _b180 + _b181 + _b182 + _b183 + _b184 + _b185 + _b186 + _b187 + _b188 + _b189 + _b190 + _b191 + _b192 + _b193 + _b194 + _b195 + _b196 + _b197 + _b198 + _b199 + _b200 + _b201 + _b202 + _b203 + _b204 + _b205 + _b206 + _b207 + _b208 + _b209 + _b210 + _b211 + _b212 + _b213 + _b214 + _b215 + _b216 + _b217 + _b218 + _b219 + _b220 + _b221 + _b222 + _b223 + _b224 + _b225) & 0);
/// Appends the middle JSON delimiter for apply state output.
effect(mmap) fn pn_app_j_mid(b:int, o:int) -> int =
  let _b0 = pn_sb(b, o + 0, 44) in
  let _b1 = pn_sb(b, o + 1, 34) in
  let _b2 = pn_sb(b, o + 2, 115) in
  let _b3 = pn_sb(b, o + 3, 99) in
  let _b4 = pn_sb(b, o + 4, 97) in
  let _b5 = pn_sb(b, o + 5, 110) in
  let _b6 = pn_sb(b, o + 6, 110) in
  let _b7 = pn_sb(b, o + 7, 101) in
  let _b8 = pn_sb(b, o + 8, 100) in
  let _b9 = pn_sb(b, o + 9, 95) in
  let _b10 = pn_sb(b, o + 10, 101) in
  let _b11 = pn_sb(b, o + 11, 110) in
  let _b12 = pn_sb(b, o + 12, 116) in
  let _b13 = pn_sb(b, o + 13, 114) in
  let _b14 = pn_sb(b, o + 14, 105) in
  let _b15 = pn_sb(b, o + 15, 101) in
  let _b16 = pn_sb(b, o + 16, 115) in
  let _b17 = pn_sb(b, o + 17, 34) in
  let _b18 = pn_sb(b, o + 18, 58) in
  o + 19 + ((_b0 + _b1 + _b2 + _b3 + _b4 + _b5 + _b6 + _b7 + _b8 + _b9 + _b10 + _b11 + _b12 + _b13 + _b14 + _b15 + _b16 + _b17 + _b18) & 0);
/// Appends the closing JSON suffix for apply state output.
effect(mmap) fn pn_app_j_end(b:int, o:int) -> int =
  let _b0 = pn_sb(b, o + 0, 44) in
  let _b1 = pn_sb(b, o + 1, 34) in
  let _b2 = pn_sb(b, o + 2, 115) in
  let _b3 = pn_sb(b, o + 3, 116) in
  let _b4 = pn_sb(b, o + 4, 97) in
  let _b5 = pn_sb(b, o + 5, 116) in
  let _b6 = pn_sb(b, o + 6, 101) in
  let _b7 = pn_sb(b, o + 7, 34) in
  let _b8 = pn_sb(b, o + 8, 58) in
  let _b9 = pn_sb(b, o + 9, 34) in
  let _b10 = pn_sb(b, o + 10, 67) in
  let _b11 = pn_sb(b, o + 11, 76) in
  let _b12 = pn_sb(b, o + 12, 69) in
  let _b13 = pn_sb(b, o + 13, 65) in
  let _b14 = pn_sb(b, o + 14, 78) in
  let _b15 = pn_sb(b, o + 15, 34) in
  let _b16 = pn_sb(b, o + 16, 125) in
  let _b17 = pn_sb(b, o + 17, 10) in
  o + 18 + ((_b0 + _b1 + _b2 + _b3 + _b4 + _b5 + _b6 + _b7 + _b8 + _b9 + _b10 + _b11 + _b12 + _b13 + _b14 + _b15 + _b16 + _b17) & 0);

/// Returns 1 if the directory entry name is '.' or '..'.
effect(mmap) fn pn_is_dot_or_dotdot(b:int, o:int) -> int =
  pn_ub(b, o) != 46 ? 0 :
  pn_ub(b, o + 1) == 0 ? 1 :
  (pn_ub(b, o + 1) == 46 && pn_ub(b, o + 2) == 0) ? 1 : 0;

/// Checks whether a directory name matches a canonical namespace.
effect(mmap) fn pn_is_canonical(b:int, o:int) -> int =
  (pn_ub(b, o + 0) == 79 && pn_ub(b, o + 1) == 102 && pn_ub(b, o + 2) == 102 && pn_ub(b, o + 3) == 105 && pn_ub(b, o + 4) == 99 && pn_ub(b, o + 5) == 101 && pn_ub(b, o + 6) == 32 && pn_ub(b, o + 7) == 77 && pn_ub(b, o + 8) == 97 && pn_ub(b, o + 9) == 110 && pn_ub(b, o + 10) == 97 && pn_ub(b, o + 11) == 103 && pn_ub(b, o + 12) == 101 && pn_ub(b, o + 13) == 114 && pn_ub(b, o + 14) == 115 && pn_ub(b, o + 15) == 0) ? 1 : 0;

/// Matches the first workspace container directory name.
effect(mmap) fn pn_wc_0(b:int, o:int) -> int =
  (pn_ub(b, o + 0) == 46 && pn_ub(b, o + 1) == 97 && pn_ub(b, o + 2) == 103 && pn_ub(b, o + 3) == 101 && pn_ub(b, o + 4) == 110 && pn_ub(b, o + 5) == 116 && pn_ub(b, o + 6) == 45 && pn_ub(b, o + 7) == 99 && pn_ub(b, o + 8) == 108 && pn_ub(b, o + 9) == 111 && pn_ub(b, o + 10) == 110 && pn_ub(b, o + 11) == 101 && pn_ub(b, o + 12) == 115 && pn_ub(b, o + 13) == 0) ? 1 : 0;
/// Matches the second workspace container directory name.
effect(mmap) fn pn_wc_1(b:int, o:int) -> int =
  (pn_ub(b, o + 0) == 46 && pn_ub(b, o + 1) == 97 && pn_ub(b, o + 2) == 103 && pn_ub(b, o + 3) == 101 && pn_ub(b, o + 4) == 110 && pn_ub(b, o + 5) == 116 && pn_ub(b, o + 6) == 45 && pn_ub(b, o + 7) == 119 && pn_ub(b, o + 8) == 111 && pn_ub(b, o + 9) == 114 && pn_ub(b, o + 10) == 107 && pn_ub(b, o + 11) == 115 && pn_ub(b, o + 12) == 112 && pn_ub(b, o + 13) == 97 && pn_ub(b, o + 14) == 99 && pn_ub(b, o + 15) == 101 && pn_ub(b, o + 16) == 115 && pn_ub(b, o + 17) == 0) ? 1 : 0;
/// Matches the third workspace container directory name.
effect(mmap) fn pn_wc_2(b:int, o:int) -> int =
  (pn_ub(b, o + 0) == 46 && pn_ub(b, o + 1) == 105 && pn_ub(b, o + 2) == 115 && pn_ub(b, o + 3) == 111 && pn_ub(b, o + 4) == 108 && pn_ub(b, o + 5) == 97 && pn_ub(b, o + 6) == 116 && pn_ub(b, o + 7) == 101 && pn_ub(b, o + 8) == 100 && pn_ub(b, o + 9) == 0) ? 1 : 0;
/// Matches the fourth workspace container directory name.
effect(mmap) fn pn_wc_3(b:int, o:int) -> int =
  (pn_ub(b, o + 0) == 46 && pn_ub(b, o + 1) == 119 && pn_ub(b, o + 2) == 111 && pn_ub(b, o + 3) == 114 && pn_ub(b, o + 4) == 107 && pn_ub(b, o + 5) == 116 && pn_ub(b, o + 6) == 114 && pn_ub(b, o + 7) == 101 && pn_ub(b, o + 8) == 101 && pn_ub(b, o + 9) == 115 && pn_ub(b, o + 10) == 0) ? 1 : 0;
/// Matches the fifth workspace container directory name.
effect(mmap) fn pn_wc_4(b:int, o:int) -> int =
  (pn_ub(b, o + 0) == 95 && pn_ub(b, o + 1) == 119 && pn_ub(b, o + 2) == 111 && pn_ub(b, o + 3) == 114 && pn_ub(b, o + 4) == 107 && pn_ub(b, o + 5) == 116 && pn_ub(b, o + 6) == 114 && pn_ub(b, o + 7) == 101 && pn_ub(b, o + 8) == 101 && pn_ub(b, o + 9) == 115 && pn_ub(b, o + 10) == 0) ? 1 : 0;
/// Matches the sixth workspace container directory name.
effect(mmap) fn pn_wc_5(b:int, o:int) -> int =
  (pn_ub(b, o + 0) == 119 && pn_ub(b, o + 1) == 111 && pn_ub(b, o + 2) == 114 && pn_ub(b, o + 3) == 107 && pn_ub(b, o + 4) == 116 && pn_ub(b, o + 5) == 114 && pn_ub(b, o + 6) == 101 && pn_ub(b, o + 7) == 101 && pn_ub(b, o + 8) == 115 && pn_ub(b, o + 9) == 0) ? 1 : 0;
/// Matches the seventh workspace container directory name.
effect(mmap) fn pn_wc_6(b:int, o:int) -> int =
  (pn_ub(b, o + 0) == 119 && pn_ub(b, o + 1) == 111 && pn_ub(b, o + 2) == 114 && pn_ub(b, o + 3) == 107 && pn_ub(b, o + 4) == 115 && pn_ub(b, o + 5) == 112 && pn_ub(b, o + 6) == 97 && pn_ub(b, o + 7) == 99 && pn_ub(b, o + 8) == 101 && pn_ub(b, o + 9) == 115 && pn_ub(b, o + 10) == 0) ? 1 : 0;

/// Returns 1 if the name is a recognized workspace container directory.
effect(mmap) fn pn_is_ws_container(b:int, o:int) -> int =
  pn_wc_0(b, o) == 1 ? 1 :
  pn_wc_1(b, o) == 1 ? 1 :
  pn_wc_2(b, o) == 1 ? 1 :
  pn_wc_3(b, o) == 1 ? 1 :
  pn_wc_4(b, o) == 1 ? 1 :
  pn_wc_5(b, o) == 1 ? 1 :
  pn_wc_6(b, o) == 1 ? 1 : 0;

/// Matches the first pruned directory name skipped during DFS.
effect(mmap) fn pn_pr_0(b:int, o:int) -> int =
  (pn_ub(b, o + 0) == 46 && pn_ub(b, o + 1) == 103 && pn_ub(b, o + 2) == 105 && pn_ub(b, o + 3) == 116 && pn_ub(b, o + 4) == 0) ? 1 : 0;
/// Matches the second pruned directory name skipped during DFS.
effect(mmap) fn pn_pr_1(b:int, o:int) -> int =
  (pn_ub(b, o + 0) == 110 && pn_ub(b, o + 1) == 111 && pn_ub(b, o + 2) == 100 && pn_ub(b, o + 3) == 101 && pn_ub(b, o + 4) == 95 && pn_ub(b, o + 5) == 109 && pn_ub(b, o + 6) == 111 && pn_ub(b, o + 7) == 100 && pn_ub(b, o + 8) == 117 && pn_ub(b, o + 9) == 108 && pn_ub(b, o + 10) == 101 && pn_ub(b, o + 11) == 115 && pn_ub(b, o + 12) == 0) ? 1 : 0;
/// Matches the third pruned directory name skipped during DFS.
effect(mmap) fn pn_pr_2(b:int, o:int) -> int =
  (pn_ub(b, o + 0) == 46 && pn_ub(b, o + 1) == 103 && pn_ub(b, o + 2) == 114 && pn_ub(b, o + 3) == 97 && pn_ub(b, o + 4) == 100 && pn_ub(b, o + 5) == 108 && pn_ub(b, o + 6) == 101 && pn_ub(b, o + 7) == 0) ? 1 : 0;
/// Matches the fourth pruned directory name skipped during DFS.
effect(mmap) fn pn_pr_3(b:int, o:int) -> int =
  (pn_ub(b, o + 0) == 46 && pn_ub(b, o + 1) == 118 && pn_ub(b, o + 2) == 101 && pn_ub(b, o + 3) == 110 && pn_ub(b, o + 4) == 118 && pn_ub(b, o + 5) == 0) ? 1 : 0;
/// Matches the fifth pruned directory name skipped during DFS.
effect(mmap) fn pn_pr_4(b:int, o:int) -> int =
  (pn_ub(b, o + 0) == 118 && pn_ub(b, o + 1) == 101 && pn_ub(b, o + 2) == 110 && pn_ub(b, o + 3) == 118 && pn_ub(b, o + 4) == 0) ? 1 : 0;
/// Matches the sixth pruned directory name skipped during DFS.
effect(mmap) fn pn_pr_5(b:int, o:int) -> int =
  (pn_ub(b, o + 0) == 95 && pn_ub(b, o + 1) == 95 && pn_ub(b, o + 2) == 112 && pn_ub(b, o + 3) == 121 && pn_ub(b, o + 4) == 99 && pn_ub(b, o + 5) == 97 && pn_ub(b, o + 6) == 99 && pn_ub(b, o + 7) == 104 && pn_ub(b, o + 8) == 101 && pn_ub(b, o + 9) == 95 && pn_ub(b, o + 10) == 95 && pn_ub(b, o + 11) == 0) ? 1 : 0;
/// Matches the seventh pruned directory name skipped during DFS.
effect(mmap) fn pn_pr_6(b:int, o:int) -> int =
  (pn_ub(b, o + 0) == 46 && pn_ub(b, o + 1) == 112 && pn_ub(b, o + 2) == 121 && pn_ub(b, o + 3) == 116 && pn_ub(b, o + 4) == 101 && pn_ub(b, o + 5) == 115 && pn_ub(b, o + 6) == 116 && pn_ub(b, o + 7) == 95 && pn_ub(b, o + 8) == 99 && pn_ub(b, o + 9) == 97 && pn_ub(b, o + 10) == 99 && pn_ub(b, o + 11) == 104 && pn_ub(b, o + 12) == 101 && pn_ub(b, o + 13) == 0) ? 1 : 0;
/// Matches the eighth pruned directory name skipped during DFS.
effect(mmap) fn pn_pr_7(b:int, o:int) -> int =
  (pn_ub(b, o + 0) == 46 && pn_ub(b, o + 1) == 109 && pn_ub(b, o + 2) == 121 && pn_ub(b, o + 3) == 112 && pn_ub(b, o + 4) == 121 && pn_ub(b, o + 5) == 95 && pn_ub(b, o + 6) == 99 && pn_ub(b, o + 7) == 97 && pn_ub(b, o + 8) == 99 && pn_ub(b, o + 9) == 104 && pn_ub(b, o + 10) == 101 && pn_ub(b, o + 11) == 0) ? 1 : 0;
/// Matches the ninth pruned directory name skipped during DFS.
effect(mmap) fn pn_pr_8(b:int, o:int) -> int =
  (pn_ub(b, o + 0) == 46 && pn_ub(b, o + 1) == 114 && pn_ub(b, o + 2) == 117 && pn_ub(b, o + 3) == 102 && pn_ub(b, o + 4) == 102 && pn_ub(b, o + 5) == 95 && pn_ub(b, o + 6) == 99 && pn_ub(b, o + 7) == 97 && pn_ub(b, o + 8) == 99 && pn_ub(b, o + 9) == 104 && pn_ub(b, o + 10) == 101 && pn_ub(b, o + 11) == 0) ? 1 : 0;

/// Returns 1 if the directory name should be pruned from traversal.
effect(mmap) fn pn_is_pruned(b:int, o:int) -> int =
  pn_pr_0(b, o) == 1 ? 1 :
  pn_pr_1(b, o) == 1 ? 1 :
  pn_pr_2(b, o) == 1 ? 1 :
  pn_pr_3(b, o) == 1 ? 1 :
  pn_pr_4(b, o) == 1 ? 1 :
  pn_pr_5(b, o) == 1 ? 1 :
  pn_pr_6(b, o) == 1 ? 1 :
  pn_pr_7(b, o) == 1 ? 1 :
  pn_pr_8(b, o) == 1 ? 1 : 0;

/// Converts an ASCII byte to lowercase alphanumeric or 0.
fn pn_to_alnum_lower(c:int) -> int =
  (c >= 65 && c <= 90) ? (c + 32) :
  ((c >= 97 && c <= 122) || (c >= 48 && c <= 57)) ? c : 0;

/// Processes one byte in the identifier normalization loop.
effect(mmap) fn pn_norm_step(acc:int, _k:int, st:int) -> int =
  pn_r64(st, 48) != 0 ? acc : (
    let idx = pn_r64(st, 24) in
    let olen = pn_r64(st, 32) in
    let c = pn_ub(pn_r64(st, 0), pn_r64(st, 8) + idx) in
    (c == 0 || olen >= 250) ? (let _d = pn_w64(st, 48, 1) in acc + (_d & 0)) : (
      let al = pn_to_alnum_lower(c) in
      let _ni = pn_w64(st, 24, idx + 1) in
      al != 0 ? (
        let _w = pn_sb(pn_r64(st, 16), olen, al) in
        let _l = pn_w64(st, 32, olen + 1) in
        let _f = pn_w64(st, 40, 0) in
        acc + ((_ni + _w + _l + _f) & 0)
      ) : (
        (olen == 0 || pn_r64(st, 40) == 1) ? (acc + (_ni & 0)) : (
          let _w = pn_sb(pn_r64(st, 16), olen, 45) in
          let _l = pn_w64(st, 32, olen + 1) in
          let _f = pn_w64(st, 40, 1) in
          acc + ((_ni + _w + _l + _f) & 0)
        )
      )
    )
  );

/// Normalizes a directory name into lowercase alphanumeric tokens.
effect(mmap) fn pn_normalize(st:int, src:int, soff:int, nbuf:int) -> int =
  let _0 = pn_w64(st, 0, src) in
  let _1 = pn_w64(st, 8, soff) in
  let _2 = pn_w64(st, 16, nbuf) in
  let _3 = pn_w64(st, 24, 0) in
  let _4 = pn_w64(st, 32, 0) in
  let _5 = pn_w64(st, 40, 0) in
  let _6 = pn_w64(st, 48, 0) in
  let _r = iterate(pn_norm_step, 255, 0 + ((_0 + _1 + _2 + _3 + _4 + _5 + _6) & 0), st) in
  let raw_len = pn_r64(st, 32) in
  let nlen = (raw_len > 0 && pn_ub(nbuf, raw_len - 1) == 45) ? (raw_len - 1) : raw_len in
  let _z = pn_sb(nbuf, nlen, 0) in
  nlen + ((_r + _z) & 0);

/// Returns 1 if a byte index sits at a token boundary.
effect(mmap) fn pn_bnd(b:int, nlen:int, plen:int) -> int =
  (nlen == plen || (nlen > plen && pn_ub(b, plen) == 45)) ? 1 : 0;

/// Matches the forbidden office_manager namespace pattern.
effect(mmap) fn pn_m_office_mgr(b:int, n:int) -> int =
  (pn_ub(b, 0) == 111 && pn_ub(b, 1) == 102 && pn_ub(b, 2) == 102 && pn_ub(b, 3) == 105 &&
   pn_ub(b, 4) == 99 && pn_ub(b, 5) == 101 && pn_ub(b, 6) == 45 && pn_ub(b, 7) == 109 &&
   pn_ub(b, 8) == 97 && pn_ub(b, 9) == 110 && pn_ub(b, 10) == 97 && pn_ub(b, 11) == 103 &&
   pn_ub(b, 12) == 101 && pn_ub(b, 13) == 114 &&
   (pn_bnd(b, n, 14) == 1 || (n >= 15 && pn_ub(b, 14) == 115 && pn_bnd(b, n, 15) == 1))) ? 1 : 0;

/// Matches the forbidden office_mail namespace pattern.
effect(mmap) fn pn_m_office_mail(b:int, n:int) -> int =
  (pn_ub(b, 0) == 111 && pn_ub(b, 1) == 102 && pn_ub(b, 2) == 102 && pn_ub(b, 3) == 105 &&
   pn_ub(b, 4) == 99 && pn_ub(b, 5) == 101 && pn_ub(b, 6) == 45 && pn_ub(b, 7) == 109 &&
   pn_ub(b, 8) == 97 && pn_ub(b, 9) == 105 && pn_ub(b, 10) == 108 && pn_bnd(b, n, 11) == 1) ? 1 : 0;

/// Matches the forbidden logistics_manager namespace pattern.
effect(mmap) fn pn_m_logistics_mgr(b:int, n:int) -> int =
  (pn_ub(b, 0) == 108 && pn_ub(b, 1) == 111 && pn_ub(b, 2) == 103 && pn_ub(b, 3) == 105 &&
   pn_ub(b, 4) == 115 && pn_ub(b, 5) == 116 && pn_ub(b, 6) == 105 && pn_ub(b, 7) == 99 &&
   pn_ub(b, 8) == 115 && pn_ub(b, 9) == 45 && pn_ub(b, 10) == 109 && pn_ub(b, 11) == 97 &&
   pn_ub(b, 12) == 110 && pn_ub(b, 13) == 97 && pn_ub(b, 14) == 103 && pn_ub(b, 15) == 101 &&
   pn_ub(b, 16) == 114 &&
   (pn_bnd(b, n, 17) == 1 || (n >= 18 && pn_ub(b, 17) == 115 && pn_bnd(b, n, 18) == 1))) ? 1 : 0;

/// Matches the forbidden sales_manager namespace pattern.
effect(mmap) fn pn_m_sales_mgr(b:int, n:int) -> int =
  (pn_ub(b, 0) == 115 && pn_ub(b, 1) == 97 && pn_ub(b, 2) == 108 && pn_ub(b, 3) == 101 &&
   pn_ub(b, 4) == 115 && pn_ub(b, 5) == 45 && pn_ub(b, 6) == 109 && pn_ub(b, 7) == 97 &&
   pn_ub(b, 8) == 110 && pn_ub(b, 9) == 97 && pn_ub(b, 10) == 103 && pn_ub(b, 11) == 101 &&
   pn_ub(b, 12) == 114 &&
   (pn_bnd(b, n, 13) == 1 || (n >= 14 && pn_ub(b, 13) == 115 && pn_bnd(b, n, 14) == 1))) ? 1 : 0;

/// Matches the forbidden bank_account_manager namespace pattern.
effect(mmap) fn pn_m_bank_account_mgr(b:int, n:int) -> int =
  (pn_ub(b, 0) == 98 && pn_ub(b, 1) == 97 && pn_ub(b, 2) == 110 && pn_ub(b, 3) == 107 &&
   pn_ub(b, 4) == 45 && pn_ub(b, 5) == 97 && pn_ub(b, 6) == 99 && pn_ub(b, 7) == 99 &&
   pn_ub(b, 8) == 111 && pn_ub(b, 9) == 117 && pn_ub(b, 10) == 110 && pn_ub(b, 11) == 116 &&
   pn_ub(b, 12) == 45 && pn_ub(b, 13) == 109 && pn_ub(b, 14) == 97 && pn_ub(b, 15) == 110 &&
   pn_ub(b, 16) == 97 && pn_ub(b, 17) == 103 && pn_ub(b, 18) == 101 && pn_ub(b, 19) == 114 &&
   pn_bnd(b, n, 20) == 1) ? 1 : 0;

/// Matches the forbidden bank_credit_manager namespace pattern.
effect(mmap) fn pn_m_bank_credit_mgr(b:int, n:int) -> int =
  (pn_ub(b, 0) == 98 && pn_ub(b, 1) == 97 && pn_ub(b, 2) == 110 && pn_ub(b, 3) == 107 &&
   pn_ub(b, 4) == 45 && pn_ub(b, 5) == 99 && pn_ub(b, 6) == 114 && pn_ub(b, 7) == 101 &&
   pn_ub(b, 8) == 100 && pn_ub(b, 9) == 105 && pn_ub(b, 10) == 116 && pn_ub(b, 11) == 45 &&
   pn_ub(b, 12) == 109 && pn_ub(b, 13) == 97 && pn_ub(b, 14) == 110 && pn_ub(b, 15) == 97 &&
   pn_ub(b, 16) == 103 && pn_ub(b, 17) == 101 && pn_ub(b, 18) == 114 && pn_bnd(b, n, 19) == 1) ? 1 : 0;

/// Matches the forbidden banking_managers namespace pattern.
effect(mmap) fn pn_m_banking_mgrs(b:int, n:int) -> int =
  (pn_ub(b, 0) == 98 && pn_ub(b, 1) == 97 && pn_ub(b, 2) == 110 && pn_ub(b, 3) == 107 &&
   pn_ub(b, 4) == 105 && pn_ub(b, 5) == 110 && pn_ub(b, 6) == 103 && pn_ub(b, 7) == 45 &&
   pn_ub(b, 8) == 109 && pn_ub(b, 9) == 97 && pn_ub(b, 10) == 110 && pn_ub(b, 11) == 97 &&
   pn_ub(b, 12) == 103 && pn_ub(b, 13) == 101 && pn_ub(b, 14) == 114 && pn_ub(b, 15) == 115 &&
   pn_bnd(b, n, 16) == 1) ? 1 : 0;

/// Matches the forbidden executive_manager namespace pattern.
effect(mmap) fn pn_m_exec_mgr(b:int, n:int) -> int =
  (pn_ub(b, 0) == 101 && pn_ub(b, 1) == 120 && pn_ub(b, 2) == 101 && pn_ub(b, 3) == 99 &&
   pn_ub(b, 4) == 117 && pn_ub(b, 5) == 116 && pn_ub(b, 6) == 105 && pn_ub(b, 7) == 118 &&
   pn_ub(b, 8) == 101 && pn_ub(b, 9) == 45 && pn_ub(b, 10) == 109 && pn_ub(b, 11) == 97 &&
   pn_ub(b, 12) == 110 && pn_ub(b, 13) == 97 && pn_ub(b, 14) == 103 && pn_ub(b, 15) == 101 &&
   pn_ub(b, 16) == 114 && pn_bnd(b, n, 17) == 1) ? 1 : 0;

/// Returns 1 if the normalized name matches any forbidden manager namespace.
effect(mmap) fn pn_is_forbidden(b:int, n:int) -> int =
  n < 11 ? 0 :
  pn_m_office_mgr(b, n) == 1 ? 1 :
  pn_m_office_mail(b, n) == 1 ? 1 :
  pn_m_logistics_mgr(b, n) == 1 ? 1 :
  pn_m_sales_mgr(b, n) == 1 ? 1 :
  pn_m_bank_account_mgr(b, n) == 1 ? 1 :
  pn_m_bank_credit_mgr(b, n) == 1 ? 1 :
  pn_m_banking_mgrs(b, n) == 1 ? 1 :
  pn_m_exec_mgr(b, n) == 1 ? 1 : 0;

/// Copies one byte of a C string during bounded copy.
effect(mmap) fn pn_copy_step(acc:int, _k:int, st:int) -> int =
  pn_r64(st, 288) != 0 ? acc : (
    let pos = pn_r64(st, 280) in
    let lim = pn_r64(st, 272) in
    let c = pn_ub(pn_r64(st, 256), pos) in
    (c == 0 || pos >= lim) ? (
      let _z = pn_sb(pn_r64(st, 264), pos, 0) in
      let _d = pn_w64(st, 288, 1) in
      acc + ((_z + _d) & 0)
    ) : (
      let _w = pn_sb(pn_r64(st, 264), pos, c) in
      let _p = pn_w64(st, 280, pos + 1) in
      acc + ((_w + _p) & 0)
    )
  );

/// Copies a NUL-terminated C string into a destination buffer.
effect(mmap) fn pn_copy_cstr(st:int, src:int, dst:int, max_len:int) -> int =
  let _0 = pn_w64(st, 256, src) in
  let _1 = pn_w64(st, 264, dst) in
  let _2 = pn_w64(st, 272, max_len) in
  let _3 = pn_w64(st, 280, 0) in
  let _4 = pn_w64(st, 288, 0) in
  let _r = iterate(pn_copy_step, max_len + 1, 0 + ((_0 + _1 + _2 + _3 + _4) & 0), st) in
  pn_r64(st, 280) + (_r & 0);

/// Appends one byte of a C string during bounded append.
effect(mmap) fn pn_app_step(acc:int, _k:int, st:int) -> int =
  pn_r64(st, 288) != 0 ? acc : (
    let pos = pn_r64(st, 280) in
    let dst_off = pn_r64(st, 264) + pos in
    let c = pn_ub(pn_r64(st, 256), pos) in
    c == 0 ? (
      let _d = pn_w64(st, 288, 1) in
      acc + (_d & 0)
    ) : (
      dst_off >= pn_r64(st, 272) ? (
        let _d = pn_w64(st, 288, 2) in
        acc + (_d & 0)
      ) : (
        let _w = pn_sb(pn_r64(st, 312), dst_off, c) in
        let _p = pn_w64(st, 280, pos + 1) in
        acc + ((_w + _p) & 0)
      )
    )
  );

/// Appends a NUL-terminated C string to a destination buffer.
effect(mmap) fn pn_app_cstr(st:int, dst:int, off:int, cap:int, src:int) -> int =
  let _0 = pn_w64(st, 312, dst) in
  let _1 = pn_w64(st, 256, src) in
  let _2 = pn_w64(st, 264, off) in
  let _3 = pn_w64(st, 272, cap) in
  let _4 = pn_w64(st, 280, 0) in
  let _5 = pn_w64(st, 288, 0) in
  let _r = iterate(pn_app_step, 512, 0 + ((_0 + _1 + _2 + _3 + _4 + _5) & 0), st) in
  let fl = pn_r64(st, 288) in
  let noff = off + pn_r64(st, 280) in
  fl == 2 ? (0 - 1) : (
    let _z = pn_sb(dst, noff, 0) in
    noff + ((_r + _z) & 0)
  );

/// Formats an unsigned 64-bit integer into reversed decimal digits.
effect(mmap) fn pn_fmt_u64_rev(acc:int, _k:int, st:int) -> int =
  let v = pn_r64(st, 304) in
  v == 0 ? acc : (
    let pos = pn_r64(st, 296) in
    let d = v % 10 in
    let _w = pn_sb(pn_r64(st, 312), pos, 48 + d) in
    let _p = pn_w64(st, 296, pos + 1) in
    let _v = pn_w64(st, 304, v / 10) in
    acc + ((_w + _p + _v) & 0)
  );

/// Reverses formatted decimal digits into the destination buffer.
effect(mmap) fn pn_fmt_copy_rev(acc:int, _k:int, st:int) -> int =
  let i = pn_r64(st, 280) in
  let len = pn_r64(st, 272) in
  i >= len ? acc : (
    let b = pn_ub(st + 512, len - 1 - i) in
    let _w = pn_sb(pn_r64(st, 256), pn_r64(st, 264) + i, b) in
    let _p = pn_w64(st, 280, i + 1) in
    acc + ((_w + _p) & 0)
  );

/// Formats an unsigned 64-bit integer as decimal ASCII.
effect(mmap) fn pn_fmt_u64(st:int, dst:int, off:int, v:int) -> int =
  v == 0 ? (
    let _w = pn_sb(dst, off, 48) in
    off + 1 + (_w & 0)
  ) : (
    let tmp = st + 512 in
    let _0 = pn_w64(st, 296, 0) in
    let _1 = pn_w64(st, 304, v) in
    let _2 = pn_w64(st, 312, tmp) in
    let _r = iterate(pn_fmt_u64_rev, 20, 0 + ((_0 + _1 + _2) & 0), st) in
    let len = pn_r64(st, 296) in
    let _3 = pn_w64(st, 280, 0) in
    let _4 = pn_w64(st, 272, len) in
    let _5 = pn_w64(st, 264, off) in
    let _6 = pn_w64(st, 256, dst) in
    let _cp = iterate(pn_fmt_copy_rev, 20, 0 + ((_3 + _4 + _5 + _6 + _r) & 0), st) in
    off + len + (_cp & 0)
  );

/// Joins a parent directory path and child entry name with '/'.
effect(mmap) fn pn_join_path(st:int, pbuf:int, plen:int, dbuf:int, noff:int, cbuf:int) -> int =
  let _0 = pn_copy_cstr(st, pbuf, cbuf, 490) in
  let o1 = (plen > 0 && pn_ub(cbuf, plen - 1) == 47) ? plen : (
    let _s = pn_sb(cbuf, plen, 47) in
    plen + 1 + (_s & 0)
  ) in
  let o2 = pn_app_cstr(st, cbuf, o1, 500, dbuf + noff) in
  o2 < 0 ? (0 - 1) : (o2 + (_0 & 0));

/// Pushes a directory path onto the iterative DFS stack.
effect(mmap) fn pn_stk_push(st:int, depth:int, path_ptr:int) -> int =
  let top = pn_r64(st, 200) in
  top >= 3800 ? (0 - 1) : (
    let slot = st + 65536 + (top * 512) in
    let _d = pn_w64(slot, 0, depth) in
    let _c = pn_copy_cstr(st, path_ptr, slot + 8, 500) in
    let _t = pn_w64(st, 200, top + 1) in
    0 + ((_d + _c + _t) & 0)
  );

/// Writes a structured JSON status line to stdout.
effect(mmap) fn pn_emit_status(st:int, obuf:int, kind:int) -> int =
  let o1 = kind == 0 ? pn_app_ok_pre(obuf, 0) :
           kind == 1 ? pn_app_dr_pre(obuf, 0) :
                       pn_app_io_pre(obuf, 0) in
  let o2 = pn_fmt_u64(st, obuf, o1, pn_r64(st, 184)) in
  let o3 = pn_app_j_mid(obuf, o2) in
  let o4 = pn_fmt_u64(st, obuf, o3, pn_r64(st, 192)) in
  pn_app_out_end(obuf, o4);

/// Builds the JSON payload written during --apply state persistence.
effect(mmap) fn pn_emit_apply_json(st:int, obuf:int) -> int =
  let o1 = pn_app_j_pre(obuf, 0) in
  let o2 = pn_fmt_u64(st, obuf, o1, pn_r64(st, 184)) in
  let o3 = pn_app_j_mid(obuf, o2) in
  let o4 = pn_fmt_u64(st, obuf, o3, pn_r64(st, 192)) in
  pn_app_j_end(obuf, o4);

/// Atomically writes the guard state file via a temporary file and rename.
effect(openat, write, close, mmap) fn pn_write_state_atomic(st:int, obuf:int, olen:int, tbuf:int) -> int =
  let sp = pn_r64(st, 168) in
  let sl = pn_copy_cstr(st, sp, tbuf, 3900) in
  let tl = pn_app_gstmp(tbuf, sl) in
  let _z = pn_sb(tbuf, tl, 0) in
  let _u0 = sys_unlink(tbuf) in
  let fd = sys_openat(0 - 100, tbuf, 655553, 420) in
  fd < 0 ? ((0 - 1) + ((_z + _u0) & 0)) : (
    let w = sys_write(fd, obuf, olen) in
    let fs = sys_fsync(fd) in
    let fc = sys_fchmod(fd, 420) in
    let cl = sys_close(fd) in
    (w != olen || fs < 0 || fc < 0 || cl < 0) ? (
      let _u1 = sys_unlink(tbuf) in
      (0 - 1) + (_u1 & 0)
    ) : (
      let rn = sys_rename(tbuf, sp) in
      rn < 0 ? (
        let _u2 = sys_unlink(tbuf) in
        (0 - 1) + (_u2 & 0)
      ) : 0
    )
  );

/// Appends '/.git' to a directory path buffer.
effect(mmap) fn pn_app_dotgit(b:int, o:int) -> int =
  let _b0 = pn_sb(b, o + 0, 47) in
  let _b1 = pn_sb(b, o + 1, 46) in
  let _b2 = pn_sb(b, o + 2, 103) in
  let _b3 = pn_sb(b, o + 3, 105) in
  let _b4 = pn_sb(b, o + 4, 116) in
  let _b5 = pn_sb(b, o + 5, 0) in
  o + 5 + ((_b0 + _b1 + _b2 + _b3 + _b4 + _b5) & 0);

// Returns 1 if <path>/.git is a regular file or directory (atomic git worktree/repo boundary).
/// Returns 1 if the given directory contains a .git marker.
effect(openat, mmap) fn pn_has_git_marker(st:int, cbuf:int, clen:int) -> int =
  let tbuf = st + 49152 in
  let _c = pn_copy_cstr(st, cbuf, tbuf, 3900) in
  let gl = pn_app_dotgit(tbuf, clen) in
  let sbuf = st + 55296 in
  let sr = sys_lstat(tbuf, sbuf) in
  sr < 0 ? (0 + ((_c + gl) & 0)) : (
    let mode = pn_r64(sbuf, 24) & 61440 in
    ((mode == 16384 || mode == 32768) ? 1 : 0) + ((_c + gl) & 0)
  );

/// Processes a single linux_dirent64 record during directory scan.
effect(openat, mmap) fn pn_dent_step(acc:int, _k:int, st:int) -> int =
  (acc != 0 || pn_r64(st, 240) != 0) ? acc : (
    let pos = pn_r64(st, 112) in
    let nbytes = pn_r64(st, 104) in
    pos >= nbytes ? 0 : (
      let dbuf = pn_r64(st, 96) in
      let reclen = pn_ub(dbuf, pos + 16) + (pn_ub(dbuf, pos + 17) * 256) in
      reclen < 20 ? (let _e = pn_w64(st, 240, 2) in 2 + (_e & 0)) : (
        let dtype = pn_ub(dbuf, pos + 18) in
        let noff = pos + 19 in
        let _p = pn_w64(st, 112, pos + reclen) in
        pn_is_dot_or_dotdot(dbuf, noff) == 1 ? (0 + (_p & 0)) : (
          let _ec = pn_w64(st, 192, pn_r64(st, 192) + 1) in
          let is_root = pn_r64(st, 224) in
          (is_root == 1 && pn_is_canonical(dbuf, noff) == 1) ? (0 + ((_p + _ec) & 0)) : (
            let nbuf = pn_r64(st, 120) in
            let nlen = pn_normalize(st, dbuf, noff, nbuf) in
            pn_is_forbidden(nbuf, nlen) == 1 ? (
              let _e = pn_w64(st, 240, 1) in
              1 + ((_p + _ec + _e) & 0)
            ) : (
              dtype == 10 ? (0 + ((_p + _ec) & 0)) : (
                let should_desc = is_root == 1 ? pn_is_ws_container(dbuf, noff) : (pn_is_pruned(dbuf, noff) == 1 ? 0 : 1) in
                should_desc == 0 ? (0 + ((_p + _ec) & 0)) : (
                  let pbuf = st + 36864 in
                  let plen = pn_r64(st, 232) in
                  let cbuf = st + 40960 in
                  let clen = pn_join_path(st, pbuf, plen, dbuf, noff, cbuf) in
                  clen < 0 ? (let _e = pn_w64(st, 240, 2) in 2 + ((_p + _ec + _e) & 0)) : (
                    let is_dir = (dtype == 4) ? 1 : (
                      dtype != 0 ? 0 : (
                        let sbuf = st + 55296 in
                        let sr = sys_lstat(cbuf, sbuf) in
                        sr < 0 ? 0 : (((pn_r64(sbuf, 24) & 61440) == 16384) ? 1 : 0)
                      )
                    ) in
                    is_dir == 0 ? (0 + ((_p + _ec) & 0)) : (
                      (is_root == 0 && pn_has_git_marker(st, cbuf, clen) == 1) ? (0 + ((_p + _ec) & 0)) : (
                        let ndepth = pn_r64(st, 208) + 1 in
                        ndepth > 12 ? (let _e = pn_w64(st, 240, 2) in 2 + ((_p + _ec + _e) & 0)) : (
                          let pr = pn_stk_push(st, ndepth, cbuf) in
                          pr < 0 ? (let _e = pn_w64(st, 240, 2) in 2 + ((_p + _ec + _e) & 0)) : (0 + ((_p + _ec + pr) & 0))
                        )
                      )
                    )
                  )
                )
              )
            )
          )
        )
      )
    )
  );

/// Iterates over all directory entries returned by getdents64.
effect(openat, mmap) fn pn_scan_dents_buf(st:int, dbuf:int, nbytes:int, nbuf:int) -> int =
  let _0 = pn_w64(st, 96, dbuf) in
  let _1 = pn_w64(st, 104, nbytes) in
  let _2 = pn_w64(st, 112, 0) in
  let _3 = pn_w64(st, 120, nbuf) in
  iterate(pn_dent_step, 2048, 0 + ((_0 + _1 + _2 + _3) & 0), st);

/// Reads and scans one batch of directory entries for an open fd.
effect(openat, read, mmap) fn pn_dir_loop_step(acc:int, _k:int, st:int) -> int =
  (acc != 0 || pn_r64(st, 240) != 0) ? acc : (
    let fd = pn_r64(st, 216) in
    let dbuf = st + 4096 in
    let nb = sys_getdents64(fd, dbuf, 32768) in
    nb == 0 ? 3 : (
      nb < 0 ? (let _e = pn_w64(st, 240, 2) in 2 + (_e & 0)) : pn_scan_dents_buf(st, dbuf, nb, st + 2048)
    )
  );

/// Pops and processes one directory from the iterative DFS stack.
effect(openat, read, close, mmap) fn pn_dfs_step(acc:int, _k:int, st:int) -> int =
  (acc != 0 || pn_r64(st, 240) != 0) ? acc : (
    let top = pn_r64(st, 200) in
    top <= 0 ? 3 : (
      let sdirs = pn_r64(st, 184) in
      sdirs >= 20000 ? (let _e = pn_w64(st, 240, 2) in 2 + (_e & 0)) : (
        let ntop = top - 1 in
        let _t = pn_w64(st, 200, ntop) in
        let slot = st + 65536 + (ntop * 512) in
        let depth = pn_r64(slot, 0) in
        let plen = pn_copy_cstr(st, slot + 8, st + 36864, 500) in
        let _d = pn_w64(st, 208, depth) in
        let _r = pn_w64(st, 224, depth == 0 ? 1 : 0) in
        let _l = pn_w64(st, 232, plen) in
        let fd = sys_openat(0 - 100, st + 36864, 720896, 0) in
        fd < 0 ? (
          (depth > 0 && (fd == (0 - 40) || fd == (0 - 20))) ? (0 + ((_t + _d + _r + _l) & 0)) : (
            let _e = pn_w64(st, 240, 2) in
            2 + ((_t + _d + _r + _l + _e) & 0)
          )
        ) : (
          let _f = pn_w64(st, 216, fd) in
          let _sc = pn_w64(st, 184, sdirs + 1) in
          let dr = iterate(pn_dir_loop_step, 512, 0 + ((_t + _d + _r + _l + _f + _sc) & 0), st) in
          let _cl = sys_close(fd) in
          (dr == 1 || dr == 2) ? (dr + (_cl & 0)) : (0 + (_cl & 0))
        )
      )
    )
  );

/// Executes the full namespace guard scan and emits status/state output.
effect(openat, read, close, mmap, write, exit_group) fn pn_run(st:int) -> int =
  let root_ptr = pn_r64(st, 160) in
  let _0 = pn_w64(st, 184, 0) in
  let _1 = pn_w64(st, 192, 0) in
  let _2 = pn_w64(st, 200, 0) in
  let _3 = pn_w64(st, 240, 0) in
  let _p = pn_stk_push(st, 0, root_ptr) in
  let _df = iterate(pn_dfs_step, 20005, 0 + ((_0 + _1 + _2 + _3 + _p) & 0), st) in
  let err = pn_r64(st, 240) in
  let obuf = st + 45056 in
  let tbuf = st + 49152 in
  err == 1 ? (
    let olen = pn_emit_status(st, obuf, 1) in
    let w = sys_write(1, obuf, olen) in
    sys_exit(1 + ((w + _df) & 0))
  ) :
  err != 0 ? (
    let olen = pn_emit_status(st, obuf, 2) in
    let w = sys_write(1, obuf, olen) in
    sys_exit(2 + ((w + _df) & 0))
  ) : (
    pn_r64(st, 176) == 1 ? (
      let jlen = pn_emit_apply_json(st, obuf) in
      let ar = pn_write_state_atomic(st, obuf, jlen, tbuf) in
      ar < 0 ? (
        let w = sys_write(1, "{\"ok\":false,\"guard\":\"de3_manager_project_namespace_guard\",\"salt\":135862,\"state\":\"STATE_ERR\"}\n", 93) in
        sys_exit(2 + ((w + _df) & 0))
      ) : (
        let olen = pn_emit_status(st, obuf, 0) in
        let w = sys_write(1, obuf, olen) in
        sys_exit(0 + ((w + _df) & 0))
      )
    ) : (
      let olen = pn_emit_status(st, obuf, 0) in
      let w = sys_write(1, obuf, olen) in
      sys_exit(0 + ((w + _df) & 0))
    )
  );

/// Runs the built-in namespace classification and normalization self-tests.
effect(mmap, write, exit_group) fn pn_selftest(st:int, dbuf:int, nbuf:int) -> int =
  let _0 = pn_sb(dbuf, 0, 83) in
  let _1 = pn_sb(dbuf, 1, 97) in
  let _2 = pn_sb(dbuf, 2, 108) in
  let _3 = pn_sb(dbuf, 3, 101) in
  let _4 = pn_sb(dbuf, 4, 115) in
  let _5 = pn_sb(dbuf, 5, 95) in
  let _6 = pn_sb(dbuf, 6, 77) in
  let _7 = pn_sb(dbuf, 7, 97) in
  let _8 = pn_sb(dbuf, 8, 110) in
  let _9 = pn_sb(dbuf, 9, 97) in
  let _a = pn_sb(dbuf, 10, 103) in
  let _b = pn_sb(dbuf, 11, 101) in
  let _c = pn_sb(dbuf, 12, 114) in
  let _d = pn_sb(dbuf, 13, 115) in
  let _e = pn_sb(dbuf, 14, 0) in
  let l1 = pn_normalize(st, dbuf, 0 + ((_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_a+_b+_c+_d+_e) & 0), nbuf) in
  let t1 = pn_is_forbidden(nbuf, l1) in
  let _g0 = pn_sb(dbuf, 0, 103) in
  let _g1 = pn_sb(dbuf, 1, 115) in
  let _g2 = pn_sb(dbuf, 2, 45) in
  let _g3 = pn_sb(dbuf, 3, 99) in
  let _g4 = pn_sb(dbuf, 4, 111) in
  let _g5 = pn_sb(dbuf, 5, 100) in
  let _g6 = pn_sb(dbuf, 6, 101) in
  let _g7 = pn_sb(dbuf, 7, 0) in
  let l2 = pn_normalize(st, dbuf, 0 + ((_g0+_g1+_g2+_g3+_g4+_g5+_g6+_g7) & 0), nbuf) in
  let t2 = pn_is_forbidden(nbuf, l2) in
  (t1 == 1 && t2 == 0) ? (
    let w = sys_write(1, "{\"ok\":true,\"guard\":\"de3_manager_project_namespace_guard\",\"salt\":135862,\"selftest\":\"PASS\"}\n", 90) in
    sys_exit(0 + (w & 0))
  ) : (
    let w = sys_write(1, "{\"ok\":false,\"guard\":\"de3_manager_project_namespace_guard\",\"salt\":135862,\"selftest\":\"FAIL\"}\n", 91) in
    sys_exit(1 + (w & 0))
  );

/// Writes a CLI argument error message and returns exit code 64.
effect(mmap, write, exit_group) fn pn_args_err() -> int =
  let w = sys_write(1, "{\"ok\":false,\"guard\":\"de3_manager_project_namespace_guard\",\"salt\":135862,\"state\":\"ARGS_ERR\"}\n", 92) in
  sys_exit(64 + (w & 0));

/// Parses a single command-line argument into runtime guard options.
effect(mmap) fn pn_parse_step(acc:int, _k:int, st:int) -> int =
  let idx = pn_r64(st, 344) in
  let argc = pn_r64(st, 392) in
  (idx >= argc || pn_r64(st, 384) != 0) ? acc : (
    let arg = cli_argv_ptr(idx) in
    pn_is_dry_run(arg) == 1 ? (
      let _s = pn_w64(st, 352, 1) in
      let _i = pn_w64(st, 344, idx + 1) in
      acc + ((_s + _i) & 0)
    ) :
    pn_is_apply(arg) == 1 ? (
      let _s = pn_w64(st, 360, 1) in
      let _i = pn_w64(st, 344, idx + 1) in
      acc + ((_s + _i) & 0)
    ) :
    pn_is_state_flag(arg) == 1 ? (
      idx + 1 >= argc ? (let _e = pn_w64(st, 384, 1) in acc + (_e & 0)) : (
        let val = cli_argv_ptr(idx + 1) in
        pn_ub(val, 0) == 0 ? (let _e = pn_w64(st, 384, 1) in acc + (_e & 0)) : (
          let _sp = pn_w64(st, 168, val) in
          let _ss = pn_w64(st, 368, 1) in
          let _i = pn_w64(st, 344, idx + 2) in
          acc + ((_sp + _ss + _i) & 0)
        )
      )
    ) :
    pn_ub(arg, 0) == 45 ? (
      let _e = pn_w64(st, 384, 1) in acc + (_e & 0)
    ) : (
      pn_r64(st, 376) == 1 ? (
        let _e = pn_w64(st, 384, 1) in acc + (_e & 0)
      ) : (
        let _rp = pn_w64(st, 160, arg) in
        let _sr = pn_w64(st, 376, 1) in
        let _i = pn_w64(st, 344, idx + 1) in
        acc + ((_rp + _sr + _i) & 0)
      )
    )
  );

/// Entry point for de3_manager_project_namespace_guard CLI.
effect(mmap, fs_ro, openat, read, write, close, exit_group) fn main() -> int =
  let mem = sys_mmap_rw(2097152) in
  mem <= 0 ? sys_exit(2) :
  let st = mem in
  let defroot = mem + 53248 in
  let defst = mem + 54272 in
  let _fr = pn_fill_default_root(defroot) in
  let _fs = pn_fill_default_state(defst) in
  let _rp0 = pn_w64(st, 160, defroot) in
  let _sp0 = pn_w64(st, 168, defst) in
  let argc = cli_argc() in
  (argc == 2 && pn_is_selftest(cli_argv_ptr(1)) == 1) ? pn_selftest(st, mem + 4096, mem + 2048) : (
    let _0 = pn_w64(st, 344, 1) in
    let _1 = pn_w64(st, 352, 0) in
    let _2 = pn_w64(st, 360, 0) in
    let _3 = pn_w64(st, 368, 0) in
    let _4 = pn_w64(st, 376, 0) in
    let _5 = pn_w64(st, 384, 0) in
    let _6 = pn_w64(st, 392, argc) in
    let _p = iterate(pn_parse_step, 16, 0 + ((_fr + _fs + _rp0 + _sp0 + _0 + _1 + _2 + _3 + _4 + _5 + _6) & 0), st) in
    (pn_r64(st, 384) != 0 || (pn_r64(st, 352) == 1 && pn_r64(st, 360) == 1)) ? pn_args_err() : (
      let _m = pn_w64(st, 176, pn_r64(st, 360)) in
      pn_run(st) + ((_p + _m) & 0)
    )
  );
