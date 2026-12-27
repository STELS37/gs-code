// tools/gs-ci/gs_checks_tsv_guard.gs
// Pure-GS zero-libc O_NOFOLLOW guard for ci/checks.tsv:
//   - Verifies exact 8 tab-separated columns (7 tabs) on every data row.
//   - Verifies unique column-1 keys across all data rows.
//   - Verifies presence of all 15 mandatory permanent CI guards/selftests.
// Usage: gs_checks_tsv_guard.elf [path]  (default: ci/checks.tsv)
// Exit: 0=PASS, 1=policy violation, 2=open/read/symlink error.

/// Read unsigned byte from buffer at the given offset.
effect(mmap) fn cg_ub(b:int, o:int) -> int = buf_byte(b, o) & 255;
/// Write low 8 bits of value v to buffer at the given offset.
effect(mmap) fn cg_sb(b:int, o:int, v:int) -> int = buf_set_byte(b, o, v & 255);
/// Read little-endian 64-bit integer from buffer at the given offset.
effect(mmap) fn cg_r64(b:int, o:int) -> int = buf_u64(b, o);
/// Write little-endian 64-bit integer v to buffer at the given offset.
effect(mmap) fn cg_w64(b:int, o:int, v:int) -> int = buf_set_u64(b, o, v);

/// Loop step helper accumulating eq state.
effect(mmap) fn cg_eq_step(acc:int, i:int, st:int) -> int =
  acc == 0 ? 0 : (
    let buf = cg_r64(st, 0) in
    let o1 = cg_r64(st, 112) in
    let o2 = cg_r64(st, 120) in
    cg_ub(buf, o1 + i) == cg_ub(buf, o2 + i) ? 1 : 0
  );

/// Perform key eq (effect: mmap).
effect(mmap) fn cg_key_eq(st:int, o1:int, l1:int, o2:int, l2:int) -> int =
  l1 != l2 ? 0 : (
    let _1 = cg_w64(st, 112, o1) in
    let _2 = cg_w64(st, 120, o2) in
    let eq = iterate(cg_eq_step, l1, 1 + ((_1 + _2) & 0), st) in
    eq
  );

/// Loop step helper accumulating dup state.
effect(mmap) fn cg_dup_step(acc:int, i:int, st:int) -> int =
  acc != 0 ? 1 : (
    let rows = cg_r64(st, 24) in
    i >= rows ? 0 : (
      let keys = cg_r64(st, 16) in
      let ko = cg_r64(keys, i * 16) in
      let kl = cg_r64(keys, i * 16 + 8) in
      let to = cg_r64(st, 144) in
      let tl = cg_r64(st, 152) in
      cg_key_eq(st, ko, kl, to, tl)
    )
  );

/// Check req and return pass/fail status.
effect(mmap) fn cg_check_req(st:int, ko:int, kl:int) -> int =
  let buf = cg_r64(st, 0) in
  let m0 = cg_r64(st, 56) in
  let m1 = (kl == 26 && cg_r64(buf, ko + 0) == 7309464436156163442 && cg_r64(buf, ko + 8) == 8027225904834175342 && cg_r64(buf, ko + 16) == 7022632638929136748 && cg_ub(buf, ko + 24) == 114 && cg_ub(buf, ko + 25) == 100) ? (m0 | 1) : m0 in
  let m2 = (kl == 22 && cg_r64(buf, ko + 0) == 8387231022469637490 && cg_r64(buf, ko + 8) == 8391735962092794925 && cg_ub(buf, ko + 16) == 45 && cg_ub(buf, ko + 17) == 103 && cg_ub(buf, ko + 18) == 117 && cg_ub(buf, ko + 19) == 97 && cg_ub(buf, ko + 20) == 114 && cg_ub(buf, ko + 21) == 100) ? (m1 | 2) : m1 in
  let m3 = (kl == 17 && cg_r64(buf, ko + 0) == 7310584035480402291 && cg_r64(buf, ko + 8) == 8386097425963904045 && cg_ub(buf, ko + 16) == 101) ? (m2 | 4) : m2 in
  let m4 = (kl == 23 && cg_r64(buf, ko + 0) == 7021161771409760611 && cg_r64(buf, ko + 8) == 8245933057956997236 && cg_ub(buf, ko + 16) == 116 && cg_ub(buf, ko + 17) == 45 && cg_ub(buf, ko + 18) == 115 && cg_ub(buf, ko + 19) == 119 && cg_ub(buf, ko + 20) == 101 && cg_ub(buf, ko + 21) == 101 && cg_ub(buf, ko + 22) == 112) ? (m3 | 8) : m3 in
  let m5 = (kl == 16 && cg_r64(buf, ko + 0) == 8371474187417905251 && cg_r64(buf, ko + 8) == 7237954708007908979) ? (m4 | 16) : m4 in
  let m6 = (kl == 30 && cg_r64(buf, ko + 0) == 8243397565957170532 && cg_r64(buf, ko + 8) == 8315665210793733473 && cg_r64(buf, ko + 16) == 7310236533919934253 && cg_ub(buf, ko + 24) == 108 && cg_ub(buf, ko + 25) == 102 && cg_ub(buf, ko + 26) == 116 && cg_ub(buf, ko + 27) == 101 && cg_ub(buf, ko + 28) == 115 && cg_ub(buf, ko + 29) == 116) ? (m5 | 32) : m5 in
  let m7 = (kl == 28 && cg_r64(buf, ko + 0) == 8030041732633748836 && cg_r64(buf, ko + 8) == 8459780398714285167 && cg_r64(buf, ko + 16) == 7380385434710602337 && cg_ub(buf, ko + 24) == 116 && cg_ub(buf, ko + 25) == 101 && cg_ub(buf, ko + 26) == 115 && cg_ub(buf, ko + 27) == 116) ? (m6 | 64) : m6 in
  let m8 = (kl == 34 && cg_r64(buf, ko + 0) == 7311146958418240868 && cg_r64(buf, ko + 8) == 7305798977971385133 && cg_r64(buf, ko + 16) == 8386097426047905139 && cg_r64(buf, ko + 24) == 7310580710873705829 && cg_ub(buf, ko + 32) == 115 && cg_ub(buf, ko + 33) == 116) ? (m7 | 128) : m7 in
  let m9 = (kl == 35 && cg_r64(buf, ko + 0) == 8389206844948833652 && cg_r64(buf, ko + 8) == 8029405082085258085 && cg_r64(buf, ko + 16) == 7598805550878845300 && cg_r64(buf, ko + 24) == 8387510539003981423 && cg_ub(buf, ko + 32) == 101 && cg_ub(buf, ko + 33) == 115 && cg_ub(buf, ko + 34) == 116) ? (m8 | 256) : m8 in
  let m10 = (kl == 32 && cg_r64(buf, ko + 0) == 8389206844948833652 && cg_r64(buf, ko + 8) == 7957628963024040805 && cg_r64(buf, ko + 16) == 3271146527085388645 && cg_r64(buf, ko + 24) == 8391162081330357619) ? (m9 | 512) : m9 in
  let m11 = (kl == 27 && cg_r64(buf, ko + 0) == 8389206844948833652 && cg_r64(buf, ko + 8) == 7020317290577556325 && cg_r64(buf, ko + 16) == 8387510539003980905 && cg_ub(buf, ko + 24) == 101 && cg_ub(buf, ko + 25) == 115 && cg_ub(buf, ko + 26) == 116) ? (m10 | 1024) : m10 in
  let m12 = (kl == 25 && cg_r64(buf, ko + 0) == 8389206844948833652 && cg_r64(buf, ko + 8) == 7022287615414530917 && cg_r64(buf, ko + 16) == 8315180270263563053 && cg_ub(buf, ko + 24) == 116) ? (m11 | 2048) : m11 in
  let m13 = (kl == 40 && cg_r64(buf, ko + 0) == 7019819289019706483 && cg_r64(buf, ko + 8) == 8746403228958156589 && cg_r64(buf, ko + 16) == 8443520825146305837 && cg_r64(buf, ko + 24) == 3273379592508044144 && cg_r64(buf, ko + 32) == 8391162081330357619) ? (m12 | 4096) : m12 in
  let m14 = (kl == 30 && cg_r64(buf, ko + 0) == 7310584035480402291 && cg_r64(buf, ko + 8) == 3275354340909347629 && cg_r64(buf, ko + 16) == 7809573142605165175 && cg_ub(buf, ko + 24) == 108 && cg_ub(buf, ko + 25) == 45 && cg_ub(buf, ko + 26) == 103 && cg_ub(buf, ko + 27) == 97 && cg_ub(buf, ko + 28) == 116 && cg_ub(buf, ko + 29) == 101) ? (m13 | 8192) : m13 in
  let m15 = (kl == 31 && cg_r64(buf, ko + 0) == 8319324342318887783 && cg_r64(buf, ko + 8) == 7236833184827125110 && cg_r64(buf, ko + 16) == 8299400130737825581 && cg_ub(buf, ko + 24) == 101 && cg_ub(buf, ko + 25) == 108 && cg_ub(buf, ko + 26) == 102 && cg_ub(buf, ko + 27) == 116 && cg_ub(buf, ko + 28) == 101 && cg_ub(buf, ko + 29) == 115 && cg_ub(buf, ko + 30) == 116) ? (m14 | 16384) : m14 in
  let m16 = (kl == 34 && cg_r64(buf, ko + 0) == 8389206844948833652 && cg_r64(buf, ko + 8) == 7020317290577556325 && cg_r64(buf, ko + 16) == 8029185179638393961 && cg_r64(buf, ko + 24) == 7310580710873705838 && cg_ub(buf, ko + 32) == 115 && cg_ub(buf, ko + 33) == 116) ? (m15 | 32768) : m15 in
  let m17 = (kl == 44 && cg_r64(buf, ko + 0) == 8389206844948833652 && cg_r64(buf, ko + 8) == 7810136075227657061 && cg_r64(buf, ko + 16) == 8171062638486119785 && cg_r64(buf, ko + 24) == 7305230216961680757 && cg_r64(buf, ko + 32) == 7380385434711256941 && cg_ub(buf, ko + 40) == 116 && cg_ub(buf, ko + 41) == 101 && cg_ub(buf, ko + 42) == 115 && cg_ub(buf, ko + 43) == 116) ? (m16 | 65536) : m16 in
  let m18 = (kl == 28 && cg_r64(buf, ko + 0) == 7019819289019706483 && cg_r64(buf, ko + 8) == 8246140844351253805 && cg_r64(buf, ko + 16) == 7380385434710663791 && cg_ub(buf, ko + 24) == 116 && cg_ub(buf, ko + 25) == 101 && cg_ub(buf, ko + 26) == 115 && cg_ub(buf, ko + 27) == 116) ? (m17 | 131072) : m17 in
  let m19 = (kl == 30 && cg_r64(buf, ko + 0) == 7867057885643109746 && cg_r64(buf, ko + 8) == 7378429390640149349 && cg_r64(buf, ko + 16) == 7310236598143510892 && cg_ub(buf, ko + 24) == 108 && cg_ub(buf, ko + 25) == 102 && cg_ub(buf, ko + 26) == 116 && cg_ub(buf, ko + 27) == 101 && cg_ub(buf, ko + 28) == 115 && cg_ub(buf, ko + 29) == 116) ? (m18 | 262144) : m18 in
  let m20 = (kl == 30 && cg_r64(buf, ko + 0) == 7867057885643175282 && cg_r64(buf, ko + 8) == 7378429390640149349 && cg_r64(buf, ko + 16) == 7310236598143510892 && cg_ub(buf, ko + 24) == 108 && cg_ub(buf, ko + 25) == 102 && cg_ub(buf, ko + 26) == 116 && cg_ub(buf, ko + 27) == 101 && cg_ub(buf, ko + 28) == 115 && cg_ub(buf, ko + 29) == 116) ? (m19 | 524288) : m19 in
  cg_w64(st, 56, m20);

/// Iterative step helper for find nl.
effect(mmap) fn cg_find_nl_step(pos:int, _i:int, st:int) -> int =
  let n = cg_r64(st, 8) in
  pos >= n ? pos : (
    let buf = cg_r64(st, 0) in
    cg_ub(buf, pos) == 10 ? pos : (pos + 1)
  );

/// Iterative step helper for scan line.
effect(mmap) fn cg_scan_line_step(pos:int, _i:int, st:int) -> int =
  let le = cg_r64(st, 176) in
  pos >= le ? pos : (
    let buf = cg_r64(st, 0) in
    let c = cg_ub(buf, pos) in
    c == 9 ? (
      let t = cg_r64(st, 160) in
      let ft = cg_r64(st, 168) in
      let _w1 = cg_w64(st, 160, t + 1) in
      let _w2 = ft < 0 ? cg_w64(st, 168, pos) : 0 in
      (pos + 1) + ((_w1 + _w2) & 0)
    ) : (pos + 1)
  );

/// Loop step helper accumulating process state.
effect(mmap) fn cg_process_step(acc:int, _i:int, st:int) -> int =
  let done = cg_r64(st, 80) in
  let bad = cg_r64(st, 32) in
  (done != 0 || bad != 0) ? acc : (
    let ls = cg_r64(st, 64) in
    let n = cg_r64(st, 8) in
    ls >= n ? (
      let _d = cg_w64(st, 80, 1) in
      acc + (_d & 0)
    ) : (
      let ln = cg_r64(st, 72) in
      let le = iterate(cg_find_nl_step, n - ls, ls, st) in
      let buf = cg_r64(st, 0) in
      let _np = cg_w64(st, 64, le < n ? (le + 1) : n) in
      let _nl = cg_w64(st, 72, ln + 1) in
      let llen = le - ls in
      let skip = (llen == 0 || cg_ub(buf, ls) == 35) ? 1 : 0 in
      skip == 1 ? (acc + ((_np + _nl) & 0)) : (
        let _t0 = cg_w64(st, 160, 0) in
        let _f0 = cg_w64(st, 168, 0 - 1) in
        let _e0 = cg_w64(st, 176, le) in
        let _sc = iterate(cg_scan_line_step, llen, ls + ((_t0 + _f0 + _e0) & 0), st) in
        let tabs = cg_r64(st, 160) + (_sc & 0) in
        let cols = tabs + 1 in
        cols != 8 ? (
          let _b1 = cg_w64(st, 32, 1) in
          let _b2 = cg_w64(st, 40, ln) in
          let _b3 = cg_w64(st, 48, cols) in
          acc + ((_np + _nl + _b1 + _b2 + _b3) & 0)
        ) : (
          let ft = cg_r64(st, 168) in
          let kl = ft - ls in
          let rows = cg_r64(st, 24) in
          rows >= 4096 ? (
            let _b1 = cg_w64(st, 32, 3) in
            let _b2 = cg_w64(st, 40, ln) in
            acc + ((_np + _nl + _b1 + _b2) & 0)
          ) : (
            let _to = cg_w64(st, 144, ls) in
            let _tl = cg_w64(st, 152, kl) in
            let is_dup = iterate(cg_dup_step, rows, 0 + ((_to + _tl) & 0), st) in
            is_dup != 0 ? (
              let _b1 = cg_w64(st, 32, 2) in
              let _b2 = cg_w64(st, 40, ln) in
              acc + ((_np + _nl + _b1 + _b2) & 0)
            ) : (
              let keys = cg_r64(st, 16) in
              let _ko = cg_w64(keys, rows * 16, ls) in
              let _kl = cg_w64(keys, rows * 16 + 8, kl) in
              let _rc = cg_w64(st, 24, rows + 1) in
              let _rq = cg_check_req(st, ls, kl) in
              acc + ((_np + _nl + _ko + _kl + _rc + _rq) & 0)
            )
          )
        )
      )
    )
  );

/// Read loop from the input buffer or path.
effect(read, mmap) fn cg_read_loop(off:int, _i:int, st:int) -> int =
  let done = cg_r64(st, 80) in
  done != 0 ? off : (
    let fd = cg_r64(st, 96) in
    let buf = cg_r64(st, 0) in
    let rem = 4194304 - off in
    rem <= 0 ? (let _d = cg_w64(st, 80, 1) in off + (_d & 0)) : (
      let chunk = rem > 65536 ? 65536 : rem in
      let r = sys_read(fd, buf + off, chunk) in
      r == (0 - 4) ? off : (
        r <= 0 ? (let _d = cg_w64(st, 80, 1) in off + (_d & 0)) : (off + r)
      )
    )
  );

/// Iterative step helper for dec.
effect(mmap) fn cg_dec_step(pos:int, _i:int, s:int) -> int =
  let x = cg_r64(s, 0) in
  x == 0 ? pos : (
    let q = x / 10 in
    let d = x - q * 10 in
    let out = cg_r64(s, 8) in
    let _w1 = cg_sb(out, pos - 1, 48 + d) in
    let _w2 = cg_w64(s, 0, q) in
    (pos - 1) + ((_w1 + _w2) & 0)
  );

/// Write dec into the target buffer or fd.
effect(write, mmap) fn cg_write_dec(fd:int, tmp:int, v:int) -> int =
  v == 0 ? sys_write(fd, "0", 1) : (
    let _x = cg_w64(tmp, 0, v) in
    let _b = cg_w64(tmp, 8, tmp + 64) in
    let start = iterate(cg_dec_step, 20, 20 + ((_x + _b) & 0), tmp) in
    sys_write(fd, tmp + 64 + start, 20 - start)
  );

/// Entry point dispatching CLI flags and executing the module workflow.
effect(mmap, fs_ro, openat, read, write, close, exit_group) fn main() -> int =
  let mem = sys_mmap_rw(4325376) in
  mem <= 0 ? sys_exit(2) :
  let st = mem in
  let tmp = mem + 4096 in
  let keys = mem + 8192 in
  let buf = mem + 131072 in
  let _s0 = cg_w64(st, 0, buf) in
  let _s1 = cg_w64(st, 16, keys) in
  let _s2 = cg_w64(st, 24, 0) in
  let _s3 = cg_w64(st, 32, 0) in
  let _s4 = cg_w64(st, 56, 0) in
  let _s5 = cg_w64(st, 64, 0) in
  let _s6 = cg_w64(st, 72, 1) in
  let _s7 = cg_w64(st, 80, 0) in
  let argc = cli_argc() + ((_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7) & 0) in
  let fd = argc >= 2 ? sys_openat(0 - 100, cli_argv_ptr(1), 131072, 0) : sys_openat(0 - 100, "ci/checks.tsv", 131072, 0) in
  fd < 0 ? (
    let _o = sys_write(1, "CHECKS_TSV_GUARD=FAIL reason=open\n", 34) in
    sys_exit(2 + (_o & 0))
  ) : (
    let _fdw = cg_w64(st, 96, fd) in
    let n = iterate(cg_read_loop, 200, 0 + (_fdw & 0), st) in
    let _cl = sys_close(fd) in
    n <= 0 ? (
      let _o = sys_write(1, "CHECKS_TSV_GUARD=FAIL reason=empty\n", 35) in
      sys_exit(2 + ((_o + _cl) & 0))
    ) : (
      let _n = cg_w64(st, 8, n) in
      let _d0 = cg_w64(st, 80, 0) in
      let _pr = iterate(cg_process_step, 4096, 0 + ((_n + _d0 + _cl) & 0), st) in
      let bad = cg_r64(st, 32) + (_pr & 0) in
      let rows = cg_r64(st, 24) in
      let mask = cg_r64(st, 56) in
      bad == 1 ? (
        let _1 = sys_write(1, "CHECKS_TSV_GUARD=FAIL reason=bad_cols line=", 43) in
        let _2 = cg_write_dec(1, tmp, cg_r64(st, 40)) in
        let _3 = sys_write(1, " cols=", 6) in
        let _4 = cg_write_dec(1, tmp, cg_r64(st, 48)) in
        let _5 = sys_write(1, "\n", 1) in
        sys_exit(1 + ((_1 + _2 + _3 + _4 + _5) & 0))
      ) : bad == 2 ? (
        let _1 = sys_write(1, "CHECKS_TSV_GUARD=FAIL reason=dup_key line=", 42) in
        let _2 = cg_write_dec(1, tmp, cg_r64(st, 40)) in
        let _3 = sys_write(1, "\n", 1) in
        sys_exit(1 + ((_1 + _2 + _3) & 0))
      ) : bad == 3 ? (
        let _1 = sys_write(1, "CHECKS_TSV_GUARD=FAIL reason=too_many_rows\n", 43) in
        sys_exit(1 + (_1 & 0))
      ) : mask != 1048575 ? (
        let _1 = sys_write(1, "CHECKS_TSV_GUARD=FAIL reason=missing_required mask=", 51) in
        let _2 = cg_write_dec(1, tmp, mask) in
        let _3 = sys_write(1, "\n", 1) in
        sys_exit(1 + ((_1 + _2 + _3) & 0))
      ) : (
        let _1 = sys_write(1, "CHECKS_TSV_GUARD=PASS rows=", 27) in
        let _2 = cg_write_dec(1, tmp, rows) in
        let _3 = sys_write(1, " cols=8 dups=0 required=20/20\n", 30) in
        sys_exit(0 + ((_1 + _2 + _3) & 0))
      )
    )
  );
