import "std/slice.gs"

// Pure-GS zero-libc policy core for scripts/gs-contracts.sh
// Slots (8-byte aligned): 0=val, 8=done, 16=bad, 24=len, 32=arg_idx
// Guard slots: 64=buf_ptr, 72=ls, 80=le, 88=pos, 96=depth, 104=q, 112=bad,
//              120=has_fn, 128=done, 136=flen, 144=skip_ws_pos, 152=copy_done
// String literals: 4096..4370, path buf: 4608..5119, selftest line buf: 8192..9215
/// Thin write syscall wrapper for fx write (fd, buf, n).
effect(write) fn fx_write(fd:int, buf:int, n:int) -> int = sys_write(fd, buf, n);

/// Init contract policy literals.
fn w22_gs_contracts_policy_f8ff03_init_strings(b:int) -> int =
  let _s_selftest_ok = buf_set_u64(b, 4096, 5932452711493489479) + buf_set_u64(b, 4104, 5498702040392811329) + buf_set_u64(b, 4112, 5065499905269252937) + buf_set_u64(b, 4120, 5999164402972181844) + buf_set_u64(b, 4128, 3548119020830990419) + buf_set_u64(b, 4136, 3476053687261339698) + buf_set_byte(b, 4144, 10) in
  let _s_ok = buf_set_byte(b, 4160, 79) + buf_set_byte(b, 4161, 75) + buf_set_byte(b, 4162, 10) in
  let _s_pass = bslice_put_u32_le(b, 4176, 1397965136) + buf_set_byte(b, 4180, 10) in
  let _s_fail = bslice_put_u32_le(b, 4192, 1279869254) + buf_set_byte(b, 4196, 10) in
  let _s_err_hash = buf_set_u64(b, 4208, 4708036537501241925) + buf_set_u64(b, 4216, 3621255098300385612) + buf_set_u64(b, 4219, 735834079081550687) in
  let _s_err_path = buf_set_u64(b, 4240, 4707192164110717509) + buf_set_u64(b, 4248, 740934778200474950) in
  let _s_usage = buf_set_u64(b, 4256, 7431003592361866101) + buf_set_u64(b, 4264, 7021802786688032627) + buf_set_u64(b, 4272, 7596569199895606371) + buf_set_u64(b, 4280, 7810775766611818851) + buf_set_u64(b, 4288, 3255394945252815974) + buf_set_u64(b, 4296, 7795020010810926454) + buf_set_u64(b, 4304, 7018986721335668329) + buf_set_u64(b, 4312, 7021177928250963250) + buf_set_u64(b, 4320, 7521905476020103284) + buf_set_u64(b, 4328, 7959390388201677669) + buf_set_u64(b, 4336, 7162245557822452596) + buf_set_u64(b, 4344, 7526425511449617771) + buf_set_u64(b, 4352, 2323413657631219553) + buf_set_u64(b, 4360, 7593463006784483900) + buf_set_u64(b, 4363, 738146588796804974) in
  (_s_selftest_ok + _s_ok + _s_pass + _s_fail + _s_err_hash + _s_err_path + _s_usage) != 999999999 ? b : b;

/// Check lowercase hex byte.
fn w22_gs_contracts_policy_f8ff03_is_lhex(c:int) -> int =
  ((c >= 48 && c <= 57) || (c >= 97 && c <= 102)) ? 1 : 0;

/// Check ASCII identifier byte ([A-Za-z0-9_]).
fn cp_is_id(c:int) -> int =
  ((c >= 48 && c <= 57) || (c >= 65 && c <= 90) || (c >= 97 && c <= 122) || c == 95) ? 1 : 0;

/// Check ASCII horizontal whitespace (space or tab).
fn cp_is_ws(c:int) -> int = (c == 32 || c == 9) ? 1 : 0;

/// Match literal "buf_set_u64(" at buf[pos..pos+12).
fn cp_at_bsu64(buf:int, pos:int, end:int) -> int =
  (pos + 12 <= end
    && bslice_u8(buf, pos) == 98
    && bslice_u8(buf, pos + 1) == 117
    && bslice_u8(buf, pos + 2) == 102
    && bslice_u8(buf, pos + 3) == 95
    && bslice_u8(buf, pos + 4) == 115
    && bslice_u8(buf, pos + 5) == 101
    && bslice_u8(buf, pos + 6) == 116
    && bslice_u8(buf, pos + 7) == 95
    && bslice_u8(buf, pos + 8) == 117
    && bslice_u8(buf, pos + 9) == 54
    && bslice_u8(buf, pos + 10) == 52
    && bslice_u8(buf, pos + 11) == 40) ? 1 : 0;

/// Skip horizontal whitespace forward from slot 144 up to slot 80.
fn cp_skip_ws_fwd_step(b:int, _i:int) -> int =
  let p = buf_u64(b, 144) in
  let le = buf_u64(b, 80) in
  p < le && cp_is_ws(bslice_u8(buf_u64(b, 64), p)) == 1
    ? (let _u = buf_set_u64(b, 144, p + 1) in _u != 999999999 ? b : b)
    : b;

/// Skip horizontal whitespace backward from slot 144 down to slot 72.
fn cp_skip_ws_bwd_step(b:int, _i:int) -> int =
  let p = buf_u64(b, 144) in
  let ls = buf_u64(b, 72) in
  p >= ls && cp_is_ws(bslice_u8(buf_u64(b, 64), p)) == 1
    ? (let _u = buf_set_u64(b, 144, p - 1) in _u != 999999999 ? b : b)
    : b;

/// Advance slot 104 to the matching ')' for a buf_set_u64( call (depth in slot 96).
fn cp_find_close_step(b:int, _i:int) -> int =
  let d = buf_u64(b, 96) in
  let q = buf_u64(b, 104) in
  let le = buf_u64(b, 80) in
  (d == 0 || q >= le) ? b : (
    let c = bslice_u8(buf_u64(b, 64), q) in
    let nd = c == 40 ? d + 1 : (c == 41 ? d - 1 : d) in
    let _u = buf_set_u64(b, 96, nd) + (nd == 0 ? 0 : buf_set_u64(b, 104, q + 1)) in
    _u != 999999999 ? b : b
  );

/// Return 1 if suffix after matching ')' safely discards or checks buf_set_u64 status.
fn cp_suffix_safe(b:int, q1:int, le:int) -> int =
  let buf = buf_u64(b, 64) in
  let _z = buf_set_u64(b, 144, q1) in
  let _s = _z != 999999999 ? iterate(cp_skip_ws_fwd_step, 64, b) : b in
  let j = buf_u64(_s, 144) in
  j >= le ? 0 : (
    let c = bslice_u8(buf, j) in
    (c == 43 || c == 124) ? 1 : (
      (c == 42 || c == 38) ? (
        let _z2 = buf_set_u64(b, 144, j + 1) in
        let _s2 = _z2 != 999999999 ? iterate(cp_skip_ws_fwd_step, 32, b) : b in
        let j2 = buf_u64(_s2, 144) in
        (j2 < le && bslice_u8(buf, j2) == 48) ? 1 : 0
      ) : (
        (c == 61 && j + 1 < le && bslice_u8(buf, j + 1) == 61) ? (
          let _z3 = buf_set_u64(b, 144, j + 2) in
          let _s3 = _z3 != 999999999 ? iterate(cp_skip_ws_fwd_step, 32, b) : b in
          let j3 = buf_u64(_s3, 144) in
          (j3 < le && bslice_u8(buf, j3) == 48) ? 1 : 0
        ) : (
          (c == 33 && j + 1 < le && bslice_u8(buf, j + 1) == 61) ? (
            let _z4 = buf_set_u64(b, 144, j + 2) in
            let _s4 = _z4 != 999999999 ? iterate(cp_skip_ws_fwd_step, 32, b) : b in
            let j4 = buf_u64(_s4, 144) in
            (j4 < le && (bslice_u8(buf, j4) == 48 || (j4 + 2 < le && bslice_u8(buf, j4) == 57 && bslice_u8(buf, j4 + 1) == 57 && bslice_u8(buf, j4 + 2) == 57))) ? 1 : 0
          ) : 0
        )
      )
    )
  );

/// Return 1 if buf_set_u64 call at pos is returned directly by fn, ternary, tail-in, or passed as a call arg.
fn cp_check_one_call(b:int, p:int) -> int =
  let buf = buf_u64(b, 64) in
  let ls = buf_u64(b, 72) in
  let le = buf_u64(b, 80) in
  let _zc = buf_set_u64(b, 96, 1) + buf_set_u64(b, 104, p + 12) in
  let _fc = _zc != 999999999 ? iterate(cp_find_close_step, 512, b) : b in
  let d = buf_u64(_fc, 96) in
  let q = buf_u64(_fc, 104) in
  d != 0 ? 0 : (
    cp_suffix_safe(b, q + 1, le) == 1 ? 0 : (
      let _zb = buf_set_u64(b, 144, p - 1) in
      let _sb = _zb != 999999999 ? iterate(cp_skip_ws_bwd_step, 64, b) : b in
      let i = buf_u64(_sb, 144) in
      let _zf = buf_set_u64(b, 144, q + 1) in
      let _sf = _zf != 999999999 ? iterate(cp_skip_ws_fwd_step, 64, b) : b in
      let j = buf_u64(_sf, 144) in
      let tail_end = (j >= le || bslice_u8(buf, j) == 58 || bslice_u8(buf, j) == 59 || bslice_u8(buf, j) == 41) ? 1 : 0 in
      i < ls ? 0 : (
        let prev = bslice_u8(buf, i) in
        let is_call_arg = (prev == 40 && i > ls && cp_is_id(bslice_u8(buf, i - 1)) == 1) ? 1 : 0 in
        let is_in_tail = (tail_end == 1 && prev == 110 && i > ls && bslice_u8(buf, i - 1) == 105 && (i - 1 == ls || cp_is_id(bslice_u8(buf, i - 2)) == 0)) ? 1 : 0 in
        (is_call_arg == 1 || is_in_tail == 1) ? 1 : 0
      )
    )
  );

/// Scan a single source line [ls, le) in buf (slot 64) for unsafe buf_set_u64 pointer returns.
fn cp_scan_line_step(b:int, _i:int) -> int =
  let p = buf_u64(b, 88) in
  let ls = buf_u64(b, 72) in
  let le = buf_u64(b, 80) in
  (buf_u64(b, 112) != 0 || p >= le) ? b : (
    let buf = buf_u64(b, 64) in
    let c = bslice_u8(buf, p) in
    let fn_hit = (c == 102 && p + 2 < le && bslice_u8(buf, p + 1) == 110 && cp_is_ws(bslice_u8(buf, p + 2)) == 1 && (p == ls || cp_is_ws(bslice_u8(buf, p - 1)) == 1)) ? 1 : 0 in
    let _ufn = fn_hit == 1 ? buf_set_u64(b, 120, 1) : 0 in
    let hit = (cp_at_bsu64(buf, p, le) == 1 && (p == ls || cp_is_id(bslice_u8(buf, p - 1)) == 0)) ? 1 : 0 in
    let bad = (hit == 1 && _ufn != 999999999) ? cp_check_one_call(b, p) : 0 in
    let _u = (bad == 1 ? buf_set_u64(b, 112, 1) : 0) + buf_set_u64(b, 88, p + 1) in
    _u != 999999999 ? b : b
  );

/// Check a single line [ls, le) in buf (0=safe, 1=unsafe buf_set_u64 pointer-return).
fn cp_check_line(b:int, buf:int, ls:int, le:int) -> int =
  let _z0 = buf_set_u64(b, 64, buf) + buf_set_u64(b, 72, ls) + buf_set_u64(b, 80, le) + buf_set_u64(b, 112, 0) + buf_set_u64(b, 120, 0) in
  let _z1 = _z0 != 999999999 ? buf_set_u64(b, 144, ls) : 0 in
  let _sw = _z1 != 999999999 ? iterate(cp_skip_ws_fwd_step, 128, b) : b in
  let t = buf_u64(_sw, 144) in
  (t + 1 < le && bslice_u8(buf, t) == 47 && bslice_u8(buf, t + 1) == 47) ? 0 : (
    let _zp = buf_set_u64(b, 88, t) in
    let _rs = _zp != 999999999 ? iterate(cp_scan_line_step, 2048, b) : b in
    buf_u64(_rs, 112)
  );

/// Find end-of-line '\n' starting at slot 80 up to slot 136 (file length).
fn cp_find_eol_step(b:int, _i:int) -> int =
  let p = buf_u64(b, 80) in
  let n = buf_u64(b, 136) in
  (p >= n || bslice_u8(buf_u64(b, 64), p) == 10) ? b : (
    let _u = buf_set_u64(b, 80, p + 1) in _u != 999999999 ? b : b
  );

/// Scan next line in file buffer for unsafe buf_set_u64 pointer returns.
fn cp_scan_file_step(b:int, _i:int) -> int =
  let ls = buf_u64(b, 72) in
  let n = buf_u64(b, 136) in
  (buf_u64(b, 112) != 0 || ls >= n) ? b : (
    let _ze = buf_set_u64(b, 80, ls) in
    let _fe = _ze != 999999999 ? iterate(cp_find_eol_step, 4096, b) : b in
    let le = buf_u64(_fe, 80) in
    let bad = cp_check_line(b, buf_u64(b, 64), ls, le) in
    let _u = (bad != 0 ? buf_set_u64(b, 112, 1) : 0) + buf_set_u64(b, 72, le + 1) in
    _u != 999999999 ? b : b
  );

/// Copy CLI argv[2] path into b+4608 (null-terminated, max 511 bytes).
fn cp_copy_argv2_step(b:int, i:int) -> int =
  buf_u64(b, 152) != 0 ? b : (
    let c = cli_argv_byte(2, i) in
    let _u = buf_set_byte(b, 4608 + i, c) + (c == 0 ? buf_set_u64(b, 152, 1) : 0) in
    _u != 999999999 ? b : b
  );

effect(openat, read, close, write, mmap)
/// Scan a .gs source file for unsafe buf_set_u64 pointer-return bugs (0=PASS, 1=FAIL, 2=IO_ERR).
fn cmd_check_ptr_ret(b:int) -> int =
  let _z0 = buf_set_u64(b, 152, 0) in
  let _cp = _z0 != 999999999 ? iterate(cp_copy_argv2_step, 511, b) : b in
  let _zn = buf_set_byte(b, 4608 + 511, 0) in
  let fbuf = _zn != 999999999 ? sys_mmap_rw(1048576) : 0 in
  let fd = fbuf > 0 ? sys_openat(0 - 100, b + 4608, 524288, 0) : (0 - 1) in
  let is_sym = fd == (0 - 40) ? 1 : 0 in
  let flen0 = fd >= 0 ? bslice_read_all_fd(fd, fbuf, 1048576, b + 5120) : (0 - 1) in
  let _cl = fd >= 0 ? sys_close(fd + flen0 * 0) : 0 in
  let flen = flen0 + _cl * 0 in
  is_sym == 1 ? (let _w = fx_write(1, b + 4176, 5) in _w >= 0 ? 0 : 1) : (
  flen < 0 ? 2 : (
    let _zs = buf_set_u64(b, 64, fbuf) + buf_set_u64(b, 72, 0) + buf_set_u64(b, 112, 0) + buf_set_u64(b, 136, flen) in
    let _rs = _zs != 999999999 ? iterate(cp_scan_file_step, 16384, b) : b in
    buf_u64(_rs, 112) == 0
      ? (let _w = fx_write(1, b + 4176, 5) in _w >= 0 ? 0 : 1)
      : (let _w = fx_write(1, b + 4192, 5) in _w >= 0 ? 1 : 1)
  ));

/// Perform step chk sha (effect: mmap, fs_rw).
effect(mmap, fs_rw) fn step_chk_sha(b:int, i:int) -> int =
  let c = cli_argv_byte(2, i) in
  i < 64 ? (w22_gs_contracts_policy_f8ff03_is_lhex(c) == 1 ? b : (let _u = buf_set_u64(b, 16, 1) in _u != 999999999 ? b : b))
         : (c == 0 ? b : (let _u = buf_set_u64(b, 16, 1) in _u != 999999999 ? b : b));

/// Validate contract path step.
fn step_chk_path(b:int, i:int) -> int =
  let done = buf_u64(b, 8) in
  done != 0 ? b : (
    let c = cli_argv_byte(3, i) in
    c == 0 ? (
      let _u = (i == 0 ? buf_set_u64(b, 16, 1) : b) in
      let _d = _u != 999999999 ? buf_set_u64(b, 8, 1) : 0 in
      _d != 999999999 ? b : b
    ) : (
      let prev = i == 0 ? 47 : cli_argv_byte(3, i - 1) in
      let next = cli_argv_byte(3, i + 1) in
      let next2 = cli_argv_byte(3, i + 2) in
      let lead_slash = (i == 0 && c == 47) ? 1 : 0 in
      let dotdot = (c == 46 && next == 46 && prev == 47 && (next2 == 0 || next2 == 47)) ? 1 : 0 in
      (lead_slash == 1 || dotdot == 1) ? (let _u = buf_set_u64(b, 16, 1) + buf_set_u64(b, 8, 1) in _u != 999999999 ? b : b) : b
    )
  );

/// Verify contract count invariants.
fn counts_ok(checked:int, sha_fail:int, run_fail:int) -> int =
  (checked > 0 && sha_fail == 0 && run_fail == 0) ? 1 : 0;

effect(write, mmap)
/// Validate single contract line.
fn cmd_verify_line(b:int) -> int =
  let z0 = buf_set_u64(b, 16, 0) in
  let z1 = z0 != 999999999 ? iterate(step_chk_sha, 65, b) : 0 in
  (z1 != 999999999 && buf_u64(b, 16) != 0) ? (
    let _w = fx_write(2, b + 4208, 19) in _w >= 0 ? 2 : 2
  ) : (
    let z2 = buf_set_u64(b, 16, 0) + buf_set_u64(b, 8, 0) in
    let z3 = z2 != 999999999 ? iterate(step_chk_path, 256, b) : 0 in
    (z3 != 999999999 && buf_u64(b, 16) != 0) ? (
      let _w = fx_write(2, b + 4240, 16) in _w >= 0 ? 2 : 2
    ) : (
      let _w = fx_write(1, b + 4160, 3) in _w >= 0 ? 0 : 1
    )
  );

effect(write, mmap)
/// Validate contract summary counts.
fn cmd_check_counts(b:int) -> int =
  let checked = bslice_cli_parse_nn(b, 2) in
  let sfail = bslice_cli_parse_nn(b, 3) in
  let rfail = bslice_cli_parse_nn(b, 4) in
  (checked < 0 || sfail < 0 || rfail < 0) ? 2 : (
    counts_ok(checked, sfail, rfail) == 1
      ? (let _w = fx_write(1, b + 4176, 5) in _w >= 0 ? 0 : 1)
      : (let _w = fx_write(1, b + 4192, 5) in _w >= 0 ? 1 : 1)
  );

/// Run positive and negative selftests for buf_set_u64 pointer-return guard.
fn cp_selftest_ptr_ret(b:int) -> int =
  let p = b + 8192 in
  // Case 1 (ALLOW): fn w34_rob_sset(st:int, slot:int, v:int) -> int = buf_set_u64(st, slot * 8, v); (status wrapper)
  let _w1 = buf_set_u64(p, 0, 8241363238757887590) + buf_set_u64(p, 8, 2915066405346828911) + buf_set_u64(p, 16, 2318355925749625971) + buf_set_u64(p, 24, 8389758855620291699) + buf_set_u64(p, 32, 2987133851084922924) + buf_set_u64(p, 40, 2338615504303697184) + buf_set_u64(p, 48, 7310291513813114941) + buf_set_u64(p, 56, 8391094735438438260) + buf_set_u64(p, 64, 3035554170757390380) + buf_set_u64(p, 72, 16652610948577312) in
  let r1 = _w1 != 999999999 ? cp_check_line(b, p, 0, 79) : 0 in
  // Case 2 (REJECT): let _c = pb_set_arg(buf_set_u64(av, 0, res), 1, l_st) in
  let _w2 = buf_set_u64(p, 0, 4404629695785887084) + buf_set_u64(p, 8, 6878234077097521184) + buf_set_u64(p, 16, 6874310945672753761) + buf_set_u64(p, 24, 2897000338046608755) + buf_set_u64(p, 32, 8223621504788362849) + buf_set_u64(p, 40, 2318281922438591333) + buf_set_u64(p, 48, 7955925579146157932) in
  let r2 = _w2 != 999999999 ? cp_check_line(b, p, 0, 56) : 0 in
  // Case 3 (ALLOW): buf_set_u64(w28_afpg_wb(b1, 8704, 45), 4160, idx + 1) : (bare side-effect stmt)
  let _w3 = buf_set_u64(p, 0, 6878234077097784674) + buf_set_u64(p, 8, 6861289519655958133) + buf_set_u64(p, 16, 2910019560875779681) + buf_set_u64(p, 24, 3760566403051827554) + buf_set_u64(p, 32, 3756050644724883500) + buf_set_u64(p, 40, 8675174369123644977) + buf_set_u64(p, 48, 16360909939157792) in
  let r3 = _w3 != 999999999 ? cp_check_line(b, p, 0, 55) : 0 in
  // Case 4 (REJECT): (let b2 = w28_afpg_copy_argv(b1, idx, 8704) in buf_set_u64(b2, 4160, idx + 1)));
  let _w4 = buf_set_u64(p, 0, 2320024649580506152) + buf_set_u64(p, 8, 7377282359579058237) + buf_set_u64(p, 16, 6879653529496020848) + buf_set_u64(p, 24, 3184434337452356193) + buf_set_u64(p, 32, 3978965646152329504) + buf_set_u64(p, 40, 7070772812761871408) + buf_set_u64(p, 48, 8457606604301231733) + buf_set_u64(p, 56, 3756050684133782582) + buf_set_u64(p, 64, 8675174369123644977) + buf_set_u64(p, 72, 4262983779177474848) in
  let r4 = _w4 != 999999999 ? cp_check_line(b, p, 0, 80) : 0 in
  // Case 5 (ALLOW): let _s = buf_set_u64(b, 0, 1) + buf_set_u64(b, 8, 2) in
  let _w5 = buf_set_u64(p, 0, 4404647287971931500) + buf_set_u64(p, 8, 8387236734625473056) + buf_set_u64(p, 16, 2318335833003160927) + buf_set_u64(p, 24, 2317981794502192176) + buf_set_u64(p, 32, 6878234077097784674) + buf_set_u64(p, 40, 4044281265471633013) + buf_set_u64(p, 48, 31077834289193004) in
  let r5 = _w5 != 999999999 ? cp_check_line(b, p, 0, 55) : 1 in
  // Case 6 (ALLOW): b + buf_set_u64(b, 141008, i + 1) * 0
  let _w6 = buf_set_u64(p, 0, 6874310945534582882) + buf_set_u64(p, 8, 2897000338046608755) + buf_set_u64(p, 16, 3472329412934904930) + buf_set_u64(p, 24, 3539876725315873848) + buf_set_u64(p, 32, 206698061865) in
  let r6 = _w6 != 999999999 ? cp_check_line(b, p, 0, 37) : 1 in
  // Case 7 (ALLOW): buf_set_u64(b, 520016, 0) != 999999999 ? b : b
  let _w7 = buf_set_u64(p, 0, 6878234077097784674) + buf_set_u64(p, 8, 3828108483357849205) + buf_set_u64(p, 16, 3467820324340379698) + buf_set_u64(p, 24, 4123389744461717545) + buf_set_u64(p, 32, 4548698541580171577) + buf_set_u64(p, 40, 107890553676320) in
  let r7 = _w7 != 999999999 ? cp_check_line(b, p, 0, 46) : 1 in
  // Case 8 (ALLOW): let zw = buf_set_u64(st, 528, 0) in sys_wait4(pid + (zw & 0), st, 0, 0)
  let _w8 = buf_set_u64(p, 0, 4404651801982559596) + buf_set_u64(p, 8, 8387236734625473056) + buf_set_u64(p, 16, 3203311851479135583) + buf_set_u64(p, 24, 2967907528730621216) + buf_set_u64(p, 32, 6877974591297186080) + buf_set_u64(p, 40, 7597616777130500471) + buf_set_u64(p, 48, 2339472844199239780) + buf_set_u64(p, 56, 8391085904763035686) + buf_set_u64(p, 64, 11593388783575084) in
  let r8 = _w8 != 999999999 ? cp_check_line(b, p, 0, 71) : 1 in
  (r1 == 0 && r2 == 1 && r3 == 0 && r4 == 1 && r5 == 0 && r6 == 0 && r7 == 0 && r8 == 0) ? 1 : 0;

effect(write, mmap)
/// Run contract policy self-tests.
fn w22_gs_contracts_policy_f8ff03_cmd_selftest(b:int) -> int =
  let t = (w22_gs_contracts_policy_f8ff03_is_lhex(48) == 1 && w22_gs_contracts_policy_f8ff03_is_lhex(57) == 1 && w22_gs_contracts_policy_f8ff03_is_lhex(97) == 1 && w22_gs_contracts_policy_f8ff03_is_lhex(102) == 1
        && w22_gs_contracts_policy_f8ff03_is_lhex(65) == 0 && w22_gs_contracts_policy_f8ff03_is_lhex(103) == 0 && w22_gs_contracts_policy_f8ff03_is_lhex(47) == 0
        && counts_ok(10, 0, 0) == 1 && counts_ok(0, 0, 0) == 0
        && counts_ok(10, 1, 0) == 0 && counts_ok(10, 0, 1) == 0
        && counts_ok(1, 0, 0) == 1
        && cp_selftest_ptr_ret(b) == 1) ? 1 : 0 in
  t == 1 ? (let _w = fx_write(1, b + 4096, 49) in _w >= 0 ? 0 : 1) : 1;

effect(write)
/// Write CLI usage message.
fn w22_gs_contracts_policy_f8ff03_wr_usage(b:int) -> int =
  let _w = fx_write(2, b + 4256, 115) in
  _w >= 0 ? 2 : 2;

effect(openat, read, close, write, mmap)
/// Dispatch contract policy command.
fn w22_gs_contracts_policy_f8ff03_dispatch(b:int, argc:int) -> int =
  argc < 2 ? w22_gs_contracts_policy_f8ff03_wr_usage(b) : (
    let c0 = cli_argv_byte(1, 0) in
    let c2 = cli_argv_byte(1, 2) in
    let r0 = (argc == 2 && c0 == 45 && c2 == 115 && cli_argv_byte(1, 9) == 116 && cli_argv_byte(1, 10) == 0) ? w22_gs_contracts_policy_f8ff03_cmd_selftest(b) : (0 - 1) in
    let r1 = r0 >= 0 ? r0 : ((argc == 4 && c0 == 45 && c2 == 118 && cli_argv_byte(1, 12) == 101 && cli_argv_byte(1, 13) == 0) ? cmd_verify_line(b) : (0 - 1)) in
    let r2 = r1 >= 0 ? r1 : ((argc == 5 && c0 == 45 && c2 == 99 && cli_argv_byte(1, 13) == 115 && cli_argv_byte(1, 14) == 0) ? cmd_check_counts(b) : (0 - 1)) in
    let r3 = r2 >= 0 ? r2 : ((argc == 3 && c0 == 45 && c2 == 99 && cli_argv_byte(1, 8) == 112 && cli_argv_byte(1, 14) == 116 && cli_argv_byte(1, 15) == 0) ? cmd_check_ptr_ret(b) : (0 - 1)) in
    r3 >= 0 ? r3 : w22_gs_contracts_policy_f8ff03_wr_usage(b)
  );

effect(openat, read, close, mmap, write)
/// Run contracts policy evaluator CLI.
fn main(argc_dummy:int) -> int =
  let b = sys_mmap_rw(16384) in
  let bi = w22_gs_contracts_policy_f8ff03_init_strings(b) in
  bi != 999999999 ? w22_gs_contracts_policy_f8ff03_dispatch(b, cli_argc() + argc_dummy - argc_dummy) : 1;
