// tools/gs-ci/gs_ci_tsv_append_guard.gs
// Pure-GS zero-libc O_NOFOLLOW safe ci/checks.tsv append/merge & validation helper.
// Modes: --selftest | <base.tsv> <add.tsv> <out.tsv>
// Exit: 0=PASS, 1=policy violation, 2=open/read/write/args/symlink error.

/// Reads an unsigned byte from buffer b at offset o.
effect(mmap) fn ta_ub(b:int, o:int) -> int = buf_byte(b, o) & 255;
/// Writes byte v into buffer b at offset o.
effect(mmap) fn ta_sb(b:int, o:int, v:int) -> int = buf_set_byte(b, o, v & 255);

/// Copies one byte during TSV append guard buffer copy iteration.
effect(mmap) fn ta_copy_step(i:int, _k:int, st:int) -> int =
  let _w = ta_sb(buf_u64(st, 200), buf_u64(st, 208) + i, buf_byte(buf_u64(st, 216), buf_u64(st, 224) + i)) in
  (i + 1) + (_w & 0);

/// Copies n bytes from source buffer sbuf to destination buffer dst.
effect(mmap) fn ta_copy(st:int, dst:int, doff:int, sbuf:int, soff:int, n:int) -> int =
  let _1 = buf_set_u64(st, 200, dst) in
  let _2 = buf_set_u64(st, 208, doff) in
  let _3 = buf_set_u64(st, 216, sbuf) in
  let _4 = buf_set_u64(st, 224, soff) in
  iterate(ta_copy_step, n, 0 + ((_1 + _2 + _3 + _4) & 0), st);

/// Compares one byte pair during TSV key equality check.
effect(mmap) fn ta_eq_step(acc:int, i:int, st:int) -> int =
  acc == 0 ? 0 : (
    buf_byte(buf_u64(st, 104), buf_u64(st, 112) + i) == buf_byte(buf_u64(st, 128), buf_u64(st, 120) + i) ? 1 : 0
  );

/// Checks whether two TSV key slices are equal in length and content.
effect(mmap) fn ta_key_eq(st:int, b1:int, o1:int, l1:int, b2:int, o2:int, l2:int) -> int =
  l1 != l2 ? 0 : (
    let _1 = buf_set_u64(st, 104, b1) in
    let _2 = buf_set_u64(st, 112, o1) in
    let _3 = buf_set_u64(st, 128, b2) in
    let _4 = buf_set_u64(st, 120, o2) in
    iterate(ta_eq_step, l1, 1 + ((_1 + _2 + _3 + _4) & 0), st)
  );

/// Checks one existing key entry for duplicates against a candidate key.
effect(mmap) fn ta_dup_step(acc:int, i:int, st:int) -> int =
  acc != 0 ? 1 : (
    let rows = buf_u64(st, 24) in
    i >= rows ? 0 : (
      let keys = buf_u64(st, 16) in
      ta_key_eq(st, buf_u64(st, 0), buf_u64(keys, i * 16), buf_u64(keys, i * 16 + 8), buf_u64(st, 136), buf_u64(st, 144), buf_u64(st, 152))
    )
  );

/// Validates required key fields and duplicate constraints for a TSV row.
effect(mmap) fn ta_check_req(st:int, buf:int, ko:int, kl:int) -> int =
  let m0 = buf_u64(st, 56) in
  let m1 = (kl == 26 && buf_u64(buf, ko + 0) == 7309464436156163442 && buf_u64(buf, ko + 8) == 8027225904834175342 && buf_u64(buf, ko + 16) == 7022632638929136748 && buf_byte(buf, ko + 24) == 114 && buf_byte(buf, ko + 25) == 100) ? (m0 | 1) : m0 in
  let m2 = (kl == 22 && buf_u64(buf, ko + 0) == 8387231022469637490 && buf_u64(buf, ko + 8) == 8391735962092794925 && buf_byte(buf, ko + 16) == 45 && buf_byte(buf, ko + 17) == 103 && buf_byte(buf, ko + 18) == 117 && buf_byte(buf, ko + 19) == 97 && buf_byte(buf, ko + 20) == 114 && buf_byte(buf, ko + 21) == 100) ? (m1 | 2) : m1 in
  let m3 = (kl == 17 && buf_u64(buf, ko + 0) == 7310584035480402291 && buf_u64(buf, ko + 8) == 8386097425963904045 && buf_byte(buf, ko + 16) == 101) ? (m2 | 4) : m2 in
  let m4 = (kl == 23 && buf_u64(buf, ko + 0) == 7021161771409760611 && buf_u64(buf, ko + 8) == 8245933057956997236 && buf_byte(buf, ko + 16) == 116 && buf_byte(buf, ko + 17) == 45 && buf_byte(buf, ko + 18) == 115 && buf_byte(buf, ko + 19) == 119 && buf_byte(buf, ko + 20) == 101 && buf_byte(buf, ko + 21) == 101 && buf_byte(buf, ko + 22) == 112) ? (m3 | 8) : m3 in
  let m5 = (kl == 16 && buf_u64(buf, ko + 0) == 8371474187417905251 && buf_u64(buf, ko + 8) == 7237954708007908979) ? (m4 | 16) : m4 in
  let m6 = (kl == 30 && buf_u64(buf, ko + 0) == 8243397565957170532 && buf_u64(buf, ko + 8) == 8315665210793733473 && buf_u64(buf, ko + 16) == 7310236533919934253 && buf_byte(buf, ko + 24) == 108 && buf_byte(buf, ko + 25) == 102 && buf_byte(buf, ko + 26) == 116 && buf_byte(buf, ko + 27) == 101 && buf_byte(buf, ko + 28) == 115 && buf_byte(buf, ko + 29) == 116) ? (m5 | 32) : m5 in
  let m7 = (kl == 28 && buf_u64(buf, ko + 0) == 8030041732633748836 && buf_u64(buf, ko + 8) == 8459780398714285167 && buf_u64(buf, ko + 16) == 7380385434710602337 && buf_byte(buf, ko + 24) == 116 && buf_byte(buf, ko + 25) == 101 && buf_byte(buf, ko + 26) == 115 && buf_byte(buf, ko + 27) == 116) ? (m6 | 64) : m6 in
  let m8 = (kl == 34 && buf_u64(buf, ko + 0) == 7311146958418240868 && buf_u64(buf, ko + 8) == 7305798977971385133 && buf_u64(buf, ko + 16) == 8386097426047905139 && buf_u64(buf, ko + 24) == 7310580710873705829 && buf_byte(buf, ko + 32) == 115 && buf_byte(buf, ko + 33) == 116) ? (m7 | 128) : m7 in
  let m9 = (kl == 35 && buf_u64(buf, ko + 0) == 8389206844948833652 && buf_u64(buf, ko + 8) == 8029405082085258085 && buf_u64(buf, ko + 16) == 7598805550878845300 && buf_u64(buf, ko + 24) == 8387510539003981423 && buf_byte(buf, ko + 32) == 101 && buf_byte(buf, ko + 33) == 115 && buf_byte(buf, ko + 34) == 116) ? (m8 | 256) : m8 in
  let m10 = (kl == 32 && buf_u64(buf, ko + 0) == 8389206844948833652 && buf_u64(buf, ko + 8) == 7957628963024040805 && buf_u64(buf, ko + 16) == 3271146527085388645 && buf_u64(buf, ko + 24) == 8391162081330357619) ? (m9 | 512) : m9 in
  let m11 = (kl == 27 && buf_u64(buf, ko + 0) == 8389206844948833652 && buf_u64(buf, ko + 8) == 7020317290577556325 && buf_u64(buf, ko + 16) == 8387510539003980905 && buf_byte(buf, ko + 24) == 101 && buf_byte(buf, ko + 25) == 115 && buf_byte(buf, ko + 26) == 116) ? (m10 | 1024) : m10 in
  let m12 = (kl == 25 && buf_u64(buf, ko + 0) == 8389206844948833652 && buf_u64(buf, ko + 8) == 7022287615414530917 && buf_u64(buf, ko + 16) == 8315180270263563053 && buf_byte(buf, ko + 24) == 116) ? (m11 | 2048) : m11 in
  let m13 = (kl == 40 && buf_u64(buf, ko + 0) == 7019819289019706483 && buf_u64(buf, ko + 8) == 8746403228958156589 && buf_u64(buf, ko + 16) == 8443520825146305837 && buf_u64(buf, ko + 24) == 3273379592508044144 && buf_u64(buf, ko + 32) == 8391162081330357619) ? (m12 | 4096) : m12 in
  let m14 = (kl == 30 && buf_u64(buf, ko + 0) == 7310584035480402291 && buf_u64(buf, ko + 8) == 3275354340909347629 && buf_u64(buf, ko + 16) == 7809573142605165175 && buf_byte(buf, ko + 24) == 108 && buf_byte(buf, ko + 25) == 45 && buf_byte(buf, ko + 26) == 103 && buf_byte(buf, ko + 27) == 97 && buf_byte(buf, ko + 28) == 116 && buf_byte(buf, ko + 29) == 101) ? (m13 | 8192) : m13 in
  let m15 = (kl == 31 && buf_u64(buf, ko + 0) == 8319324342318887783 && buf_u64(buf, ko + 8) == 7236833184827125110 && buf_u64(buf, ko + 16) == 8299400130737825581 && buf_byte(buf, ko + 24) == 101 && buf_byte(buf, ko + 25) == 108 && buf_byte(buf, ko + 26) == 102 && buf_byte(buf, ko + 27) == 116 && buf_byte(buf, ko + 28) == 101 && buf_byte(buf, ko + 29) == 115 && buf_byte(buf, ko + 30) == 116) ? (m14 | 16384) : m14 in
  let m16 = (kl == 34 && buf_u64(buf, ko + 0) == 8389206844948833652 && buf_u64(buf, ko + 8) == 7020317290577556325 && buf_u64(buf, ko + 16) == 8029185179638393961 && buf_u64(buf, ko + 24) == 7310580710873705838 && buf_byte(buf, ko + 32) == 115 && buf_byte(buf, ko + 33) == 116) ? (m15 | 32768) : m15 in
  let m17 = (kl == 44 && buf_u64(buf, ko + 0) == 8389206844948833652 && buf_u64(buf, ko + 8) == 7810136075227657061 && buf_u64(buf, ko + 16) == 8171062638486119785 && buf_u64(buf, ko + 24) == 7305230216961680757 && buf_u64(buf, ko + 32) == 7380385434711256941 && buf_byte(buf, ko + 40) == 116 && buf_byte(buf, ko + 41) == 101 && buf_byte(buf, ko + 42) == 115 && buf_byte(buf, ko + 43) == 116) ? (m16 | 65536) : m16 in
  let m18 = (kl == 28 && buf_u64(buf, ko + 0) == 7019819289019706483 && buf_u64(buf, ko + 8) == 8246140844351253805 && buf_u64(buf, ko + 16) == 7380385434710663791 && buf_byte(buf, ko + 24) == 116 && buf_byte(buf, ko + 25) == 101 && buf_byte(buf, ko + 26) == 115 && buf_byte(buf, ko + 27) == 116) ? (m17 | 131072) : m17 in
  let m19 = (kl == 30 && buf_u64(buf, ko + 0) == 7867057885643109746 && buf_u64(buf, ko + 8) == 7378429390640149349 && buf_u64(buf, ko + 16) == 7310236598143510892 && buf_byte(buf, ko + 24) == 108 && buf_byte(buf, ko + 25) == 102 && buf_byte(buf, ko + 26) == 116 && buf_byte(buf, ko + 27) == 101 && buf_byte(buf, ko + 28) == 115 && buf_byte(buf, ko + 29) == 116) ? (m18 | 262144) : m18 in
  let m20 = (kl == 30 && buf_u64(buf, ko + 0) == 7867057885643175282 && buf_u64(buf, ko + 8) == 7378429390640149349 && buf_u64(buf, ko + 16) == 7310236598143510892 && buf_byte(buf, ko + 24) == 108 && buf_byte(buf, ko + 25) == 102 && buf_byte(buf, ko + 26) == 116 && buf_byte(buf, ko + 27) == 101 && buf_byte(buf, ko + 28) == 115 && buf_byte(buf, ko + 29) == 116) ? (m19 | 524288) : m19 in
  buf_set_u64(st, 56, m20);

/// Advances scan position until a newline byte is found.
effect(mmap) fn ta_find_nl_step(pos:int, _i:int, st:int) -> int =
  pos >= buf_u64(st, 184) ? pos : (buf_byte(buf_u64(st, 192), pos) == 10 ? pos : (pos + 1));

/// Advances scan position across one TSV line boundary.
effect(mmap) fn ta_scan_line_step(pos:int, _i:int, st:int) -> int =
  pos >= buf_u64(st, 176) ? pos : (
    buf_byte(buf_u64(st, 192), pos) == 9 ? (
      let _w1 = buf_set_u64(st, 160, buf_u64(st, 160) + 1) in
      let _w2 = buf_u64(st, 168) < 0 ? buf_set_u64(st, 168, pos) : 0 in
      (pos + 1) + ((_w1 + _w2) & 0)
    ) : (pos + 1)
  );

/// Indexes one line of the baseline TSV snapshot.
effect(mmap) fn ta_base_step(acc:int, _i:int, st:int) -> int =
  (buf_u64(st, 80) != 0 || buf_u64(st, 32) != 0) ? acc : (
    let ls = buf_u64(st, 64) in
    let n = buf_u64(st, 8) in
    ls >= n ? (let _d = buf_set_u64(st, 80, 1) in acc + (_d & 0)) : (
      let buf = buf_u64(st, 0) in
      let _s1 = buf_set_u64(st, 184, n) in
      let _s2 = buf_set_u64(st, 192, buf) in
      let le = iterate(ta_find_nl_step, n - ls, ls + ((_s1 + _s2) & 0), st) in
      let _np = buf_set_u64(st, 64, le < n ? (le + 1) : n) in
      let llen = le - ls in
      (llen == 0 || buf_byte(buf, ls) == 35) ? (acc + (_np & 0)) : (
        let _t0 = buf_set_u64(st, 160, 0) in
        let _f0 = buf_set_u64(st, 168, 0 - 1) in
        let _e0 = buf_set_u64(st, 176, le) in
        let _sc = iterate(ta_scan_line_step, llen, ls + ((_t0 + _f0 + _e0) & 0), st) in
        (buf_u64(st, 160) + 1 + (_sc & 0)) != 8 ? (let _b = buf_set_u64(st, 32, 1) in acc + ((_np + _b) & 0)) : (
          let kl = buf_u64(st, 168) - ls in
          let rows = buf_u64(st, 24) in
          rows >= 4096 ? (let _b = buf_set_u64(st, 32, 3) in acc + ((_np + _b) & 0)) : (
            let _tb = buf_set_u64(st, 136, buf) in
            let _to = buf_set_u64(st, 144, ls) in
            let _tl = buf_set_u64(st, 152, kl) in
            iterate(ta_dup_step, rows, 0 + ((_tb + _to + _tl) & 0), st) != 0 ? (
              let _b = buf_set_u64(st, 32, 2) in acc + ((_np + _b) & 0)
            ) : (
              let keys = buf_u64(st, 16) in
              let _ko = buf_set_u64(keys, rows * 16, ls) in
              let _kl = buf_set_u64(keys, rows * 16 + 8, kl) in
              let _rc = buf_set_u64(st, 24, rows + 1) in
              let _rq = ta_check_req(st, buf, ls, kl) in
              acc + ((_np + _ko + _kl + _rc + _rq) & 0)
            )
          )
        )
      )
    )
  );

/// Validates one appended TSV row against the baseline index.
effect(mmap) fn ta_add_step(acc:int, _i:int, st:int) -> int =
  (buf_u64(st, 80) != 0 || buf_u64(st, 32) != 0) ? acc : (
    let ls = buf_u64(st, 64) in
    let n = buf_u64(st, 248) in
    ls >= n ? (let _d = buf_set_u64(st, 80, 1) in acc + (_d & 0)) : (
      let abuf = buf_u64(st, 240) in
      let _s1 = buf_set_u64(st, 184, n) in
      let _s2 = buf_set_u64(st, 192, abuf) in
      let le = iterate(ta_find_nl_step, n - ls, ls + ((_s1 + _s2) & 0), st) in
      let _np = buf_set_u64(st, 64, le < n ? (le + 1) : n) in
      let llen = le - ls in
      (llen == 0 || buf_byte(abuf, ls) == 35) ? (acc + (_np & 0)) : (
        let _t0 = buf_set_u64(st, 160, 0) in
        let _f0 = buf_set_u64(st, 168, 0 - 1) in
        let _e0 = buf_set_u64(st, 176, le) in
        let _sc = iterate(ta_scan_line_step, llen, ls + ((_t0 + _f0 + _e0) & 0), st) in
        (buf_u64(st, 160) + 1 + (_sc & 0)) != 8 ? (let _b = buf_set_u64(st, 32, 4) in acc + ((_np + _b) & 0)) : (
          let kl = buf_u64(st, 168) - ls in
          let rows = buf_u64(st, 24) in
          let _tb = buf_set_u64(st, 136, abuf) in
          let _to = buf_set_u64(st, 144, ls) in
          let _tl = buf_set_u64(st, 152, kl) in
          iterate(ta_dup_step, rows, 0 + ((_tb + _to + _tl) & 0), st) != 0 ? (acc + (_np & 0)) : (
            rows >= 4096 ? (let _b = buf_set_u64(st, 32, 3) in acc + ((_np + _b) & 0)) : (
              let baseb = buf_u64(st, 0) in
              let outlen = buf_u64(st, 256) in
              let _cp = ta_copy(st, baseb, outlen, abuf, ls, llen) in
              let _nlb = buf_set_byte(baseb, outlen + llen, 10) in
              let keys = buf_u64(st, 16) in
              let _ko = buf_set_u64(keys, rows * 16, outlen) in
              let _kl = buf_set_u64(keys, rows * 16 + 8, kl) in
              let _rc = buf_set_u64(st, 24, rows + 1) in
              let _ol = buf_set_u64(st, 256, outlen + llen + 1) in
              let _rq = ta_check_req(st, baseb, outlen, kl) in
              (acc + 1) + ((_np + _cp + _nlb + _ko + _kl + _rc + _ol + _rq) & 0)
            )
          )
        )
      )
    )
  );

/// Reads input bytes into buffer until EOF or capacity.
effect(read, mmap) fn ta_read_loop(off:int, _i:int, st:int) -> int =
  buf_u64(st, 80) != 0 ? off : (
    let rem = 4194304 - off in
    rem <= 0 ? (let _d = buf_set_u64(st, 80, 1) in off + (_d & 0)) : (
      let chunk = rem > 65536 ? 65536 : rem in
      let r = sys_read(buf_u64(st, 96), buf_u64(st, 192) + off, chunk) in
      r == (0 - 4) ? off : (r <= 0 ? (let _d = buf_set_u64(st, 80, 1) in off + (_d & 0)) : (off + r))
    )
  );

/// Writes output bytes from buffer until complete.
effect(write, mmap) fn ta_write_loop(off:int, _i:int, st:int) -> int =
  let tot = buf_u64(st, 256) in
  off >= tot ? off : (
    let rem = tot - off in
    let chunk = rem > 65536 ? 65536 : rem in
    let w = sys_write(buf_u64(st, 96), buf_u64(st, 0) + off, chunk) in
    w == (0 - 4) ? off : (w <= 0 ? (0 - 1) : (off + w))
  );

/// Formats one decimal digit backward into scratch buffer s.
effect(mmap) fn ta_dec_step(pos:int, _i:int, s:int) -> int =
  let x = buf_u64(s, 0) in
  x == 0 ? pos : (
    let q = x / 10 in
    let _w1 = ta_sb(buf_u64(s, 8), pos - 1, 48 + (x - q * 10)) in
    let _w2 = buf_set_u64(s, 0, q) in
    (pos - 1) + ((_w1 + _w2) & 0)
  );

/// Writes unsigned decimal integer v to file descriptor fd.
effect(write, mmap) fn ta_write_dec(fd:int, tmp:int, v:int) -> int =
  v == 0 ? sys_write(fd, "0", 1) : (
    let _x = buf_set_u64(tmp, 0, v) in
    let _b = buf_set_u64(tmp, 8, tmp + 64) in
    let start = iterate(ta_dec_step, 20, 20 + ((_x + _b) & 0), tmp) in
    sys_write(fd, tmp + 64 + start, 20 - start)
  );

/// Checks whether argument pointer p matches the selftest flag.
effect(mmap) fn ta_is_selftest(p:int) -> int =
  buf_byte(p, 0) == 45 && buf_byte(p, 1) == 45 && buf_byte(p, 2) == 115 &&
  buf_byte(p, 3) == 101 && buf_byte(p, 4) == 108 && buf_byte(p, 5) == 102 &&
  buf_byte(p, 6) == 116 && buf_byte(p, 7) == 101 && buf_byte(p, 8) == 115 &&
  buf_byte(p, 9) == 116 && buf_byte(p, 10) == 0 ? 1 : 0;

/// Runs built-in self-tests for TSV append-only duplicate guards.
effect(mmap, write, exit_group) fn ta_selftest(st:int, baseb:int, abuf:int, keys:int) -> int =
  let _0 = buf_set_byte(abuf, 0, 97) in
  let _1 = buf_set_byte(abuf, 1, 9) in
  let _2 = buf_set_byte(abuf, 2, 49) in
  let _3 = buf_set_byte(abuf, 3, 9) in
  let _4 = buf_set_byte(abuf, 4, 50) in
  let _5 = buf_set_byte(abuf, 5, 9) in
  let _6 = buf_set_byte(abuf, 6, 51) in
  let _7 = buf_set_byte(abuf, 7, 9) in
  let _8 = buf_set_byte(abuf, 8, 52) in
  let _9 = buf_set_byte(abuf, 9, 9) in
  let _10 = buf_set_byte(abuf, 10, 53) in
  let _11 = buf_set_byte(abuf, 11, 9) in
  let _12 = buf_set_byte(abuf, 12, 54) in
  let _13 = buf_set_byte(abuf, 13, 9) in
  let _14 = buf_set_byte(abuf, 14, 55) in
  let _15 = buf_set_byte(abuf, 15, 10) in
  let _s0 = buf_set_u64(st, 0, baseb) in
  let _s1 = buf_set_u64(st, 8, 0) in
  let _s2 = buf_set_u64(st, 16, keys) in
  let _s3 = buf_set_u64(st, 24, 0) in
  let _s4 = buf_set_u64(st, 32, 0) in
  let _s5 = buf_set_u64(st, 56, 0) in
  let _s6 = buf_set_u64(st, 64, 0) in
  let _s7 = buf_set_u64(st, 80, 0) in
  let _s8 = buf_set_u64(st, 240, abuf) in
  let _s9 = buf_set_u64(st, 248, 16) in
  let _sa = buf_set_u64(st, 256, 0) in
  let add1 = iterate(ta_add_step, 4, 0 + ((_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_10+_11+_12+_13+_14+_15+_s0+_s1+_s2+_s3+_s4+_s5+_s6+_s7+_s8+_s9+_sa) & 0), st) in
  let c1 = (add1 == 1 && buf_u64(st, 24) == 1 && buf_u64(st, 32) == 0) ? 1 : 0 in
  let _r1 = buf_set_u64(st, 64, 0) in
  let _r2 = buf_set_u64(st, 80, 0) in
  let add2 = iterate(ta_add_step, 4, 0 + ((_r1 + _r2 + c1) & 0), st) in
  let c2 = (add2 == 0 && buf_u64(st, 24) == 1 && buf_u64(st, 32) == 0) ? 1 : 0 in
  let _m0 = buf_set_byte(abuf, 16, 120) in
  let _m1 = buf_set_byte(abuf, 17, 9) in
  let _m2 = buf_set_byte(abuf, 18, 121) in
  let _m3 = buf_set_byte(abuf, 19, 10) in
  let _r3 = buf_set_u64(st, 64, 16) in
  let _r4 = buf_set_u64(st, 80, 0) in
  let _r5 = buf_set_u64(st, 248, 20) in
  let _a3 = iterate(ta_add_step, 4, 0 + ((_m0+_m1+_m2+_m3+_r3+_r4+_r5+c2) & 0), st) in
  let c3 = buf_u64(st, 32) == 4 ? 1 : 0 in
  let c4 = buf_u64(st, 56) != 1048575 ? 1 : 0 in
  (c1 + c2 + c3 + c4 + (_a3 & 0)) == 4 ? (
    let w = sys_write(1, "GS_CI_TSV_APPEND_GUARD_SELFTEST=PASS cases=4/4\n", 47) in sys_exit(0 + (w & 0))
  ) : (
    let w = sys_write(1, "GS_CI_TSV_APPEND_GUARD_SELFTEST=FAIL\n", 37) in sys_exit(1 + (w & 0))
  );

/// CLI entry point running TSV append guard checks or self-tests.
effect(mmap, fs_ro, openat, read, write, close, exit_group) fn main() -> int =
  let mem = sys_mmap_rw(8650752) in
  mem <= 0 ? sys_exit(2) :
  let st = mem in
  let tmp = mem + 4096 in
  let keys = mem + 8192 in
  let baseb = mem + 131072 in
  let abuf = mem + 4456448 in
  let argc = cli_argc() in
  (argc == 2 && ta_is_selftest(cli_argv_ptr(1)) == 1) ? ta_selftest(st, baseb, abuf, keys) :
  argc != 4 ? (
    let w = sys_write(1, "GS_CI_TSV_APPEND_GUARD=ERR reason=args\n", 39) in sys_exit(2 + (w & 0))
  ) : (
    let fd1 = sys_openat(0 - 100, cli_argv_ptr(1), 131072, 0) in
    fd1 < 0 ? (let w = sys_write(1, "GS_CI_TSV_APPEND_GUARD=ERR reason=open_base\n", 44) in sys_exit(2 + (w & 0))) : (
      let _f1 = buf_set_u64(st, 96, fd1) in
      let _b1 = buf_set_u64(st, 192, baseb) in
      let _d1 = buf_set_u64(st, 80, 0) in
      let n1 = iterate(ta_read_loop, 200, 0 + ((_f1 + _b1 + _d1) & 0), st) in
      let _cl1 = sys_close(fd1) in
      let fd2 = sys_openat(0 - 100, cli_argv_ptr(2), 131072, 0) in
      fd2 < 0 ? (let w = sys_write(1, "GS_CI_TSV_APPEND_GUARD=ERR reason=open_add\n", 43) in sys_exit(2 + ((w + _cl1) & 0))) : (
        let _f2 = buf_set_u64(st, 96, fd2) in
        let _b2 = buf_set_u64(st, 192, abuf) in
        let _d2 = buf_set_u64(st, 80, 0) in
        let n2 = iterate(ta_read_loop, 200, 0 + ((_f2 + _b2 + _d2) & 0), st) in
        let _cl2 = sys_close(fd2) in
        let n1n = (n1 > 0 && buf_byte(baseb, n1 - 1) != 10) ? (let _nl = buf_set_byte(baseb, n1, 10) in (n1 + 1) + (_nl & 0)) : n1 in
        let _s0 = buf_set_u64(st, 0, baseb) in
        let _s1 = buf_set_u64(st, 8, n1n) in
        let _s2 = buf_set_u64(st, 16, keys) in
        let _s3 = buf_set_u64(st, 24, 0) in
        let _s4 = buf_set_u64(st, 32, 0) in
        let _s5 = buf_set_u64(st, 56, 0) in
        let _s6 = buf_set_u64(st, 64, 0) in
        let _s7 = buf_set_u64(st, 72, 1) in
        let _s8 = buf_set_u64(st, 80, 0) in
        let _pb = iterate(ta_base_step, 4096, 0 + ((_s0+_s1+_s2+_s3+_s4+_s5+_s6+_s7+_s8+_cl1+_cl2) & 0), st) in
        let _a0 = buf_set_u64(st, 240, abuf) in
        let _a1 = buf_set_u64(st, 248, n2) in
        let _a2 = buf_set_u64(st, 256, n1n) in
        let _a3 = buf_set_u64(st, 64, 0) in
        let _a4 = buf_set_u64(st, 80, 0) in
        let added = iterate(ta_add_step, 1024, 0 + ((_pb+_a0+_a1+_a2+_a3+_a4) & 0), st) in
        let bad = buf_u64(st, 32) in
        let rows = buf_u64(st, 24) in
        let mask = buf_u64(st, 56) in
        bad != 0 ? (
          let _1 = sys_write(1, "GS_CI_TSV_APPEND_GUARD=FAIL bad=", 32) in
          let _2 = ta_write_dec(1, tmp, bad) in
          let _3 = sys_write(1, "\n", 1) in
          sys_exit(1 + ((_1 + _2 + _3) & 0))
        ) : mask != 1048575 ? (
          let _1 = sys_write(1, "GS_CI_TSV_APPEND_GUARD=FAIL missing_mask=", 41) in
          let _2 = ta_write_dec(1, tmp, mask) in
          let _3 = sys_write(1, "\n", 1) in
          sys_exit(1 + ((_1 + _2 + _3) & 0))
        ) : (
          let fd3 = sys_openat(0 - 100, cli_argv_ptr(3), 131649, 420) in
          fd3 < 0 ? (let w = sys_write(1, "GS_CI_TSV_APPEND_GUARD=ERR reason=open_out\n", 43) in sys_exit(2 + (w & 0))) : (
            let _f3 = buf_set_u64(st, 96, fd3) in
            let wr = iterate(ta_write_loop, 200, 0 + (_f3 & 0), st) in
            let _cl3 = sys_close(fd3) in
            wr != buf_u64(st, 256) ? (let w = sys_write(1, "GS_CI_TSV_APPEND_GUARD=ERR reason=write\n", 40) in sys_exit(2 + ((w + _cl3) & 0))) : (
              let _1 = sys_write(1, "GS_CI_TSV_APPEND_GUARD=PASS rows=", 33) in
              let _2 = ta_write_dec(1, tmp, rows) in
              let _3 = sys_write(1, " added=", 7) in
              let _4 = ta_write_dec(1, tmp, added) in
              let _5 = sys_write(1, " required=20/20\n", 16) in
              sys_exit(0 + ((_1 + _2 + _3 + _4 + _5 + _cl3) & 0))
            )
          )
        )
      )
    )
  );
