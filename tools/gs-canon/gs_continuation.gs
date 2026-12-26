// tools/gs-canon/gs_continuation.gs
// Pure-GS Zero-Libc Continuation & Handoff Ledger Verifier (DET=1, zero_libc=1)
// Subcommands:
//   --selftest           (self-test positive & negative JSONL validation)
//   check <jsonl_path>   (fail-closed schema/structure verification of CONTINUATION.jsonl)
//   next <jsonl_path>    (print active/queued handoff items: id | status | next_step)

fn ub(p:int, off:int) -> int = buf_byte(p, off) & 255;
fn wr_b(p:int, off:int, v:int) -> int =
  let r = buf_set_byte(p, off, v & 255) in (r >= 0) ? p : p;
fn rd32(p:int, off:int) -> int =
  ub(p, off) | (ub(p, off + 1) << 8) | (ub(p, off + 2) << 16) | (ub(p, off + 3) << 24);
fn rd64(p:int, off:int) -> int =
  (rd32(p, off) & 4294967295) | ((rd32(p, off + 4) & 4294967295) << 32);
fn wr32(p:int, off:int, v:int) -> int =
  let p1 = wr_b(p, off, v) in
  let p2 = wr_b(p1, off + 1, v >> 8) in
  let p3 = wr_b(p2, off + 2, v >> 16) in
  wr_b(p3, off + 3, v >> 24);
fn wr64(p:int, off:int, v:int) -> int =
  let p1 = wr32(p, off, v) in wr32(p1, off + 4, v >> 32);
fn sget(st:int, idx:int) -> int = rd64(st, idx * 8);
fn sset(st:int, idx:int, v:int) -> int = wr64(st, idx * 8, v);
fn s_inc(st:int, idx:int) -> int = sset(st, idx, sget(st, idx) + 1);

// Output buffer at st + 1024 (up to 61440 bytes; slot 0 = ob_len)
fn ob_put(st:int, b:int) -> int =
  let n = sget(st, 0) in
  n >= 60000 ? st :
  let u = wr_b(st, 1024 + n, b) in
  sset(st + (u & 0), 0, n + 1);

fn ob_put4(st:int, a:int, b:int, c:int, d:int) -> int =
  ob_put(ob_put(ob_put(ob_put(st, a), b), c), d);

fn rev_digit_step(acc:int, i:int, st:int) -> int =
  acc == 0 ? 0 :
  let q = acc / 10 in
  let rem = acc - q * 10 in
  let cnt = sget(st, 1) in
  let u = wr_b(st, 512 + cnt, 48 + rem) in
  let s1 = sset(st + (u & 0), 1, cnt + 1) in
  q + (s1 & 0);

fn emit_rev_step(acc:int, i:int, st:int) -> int =
  let cnt = sget(st, 1) in
  let idx = cnt - 1 - i in
  let u = ob_put(st, ub(st, 512 + idx)) in
  acc + (u & 0);

fn ob_put_int(st:int, v:int) -> int =
  v == 0 ? ob_put(st, 48) :
  let s0 = v < 0 ? ob_put(st, 45) : st in
  let av = v < 0 ? (0 - v) : v in
  let s1 = sset(s0, 1, 0) in
  let r0 = iterate(rev_digit_step, 22, av, s1) in
  let cnt = sget(s1 + (r0 & 0), 1) in
  let r1 = iterate(emit_rev_step, cnt, 0, s1) in
  s1 + (r1 & 0);

effect(write)
fn ob_flush(st:int) -> int =
  let n = sget(st, 0) in
  n <= 0 ? 0 : sys_write(1, st + 1024, n);

// Read file into st + 65536 (max 1048576 B). Slots: 2=fd, 3=eof
effect(read)
fn read_fd_step(acc:int, i:int, st:int) -> int =
  sget(st, 3) != 0 ? acc :
  acc >= 1048576 ? (let u = sset(st, 3, 1) in acc + (u & 0)) :
  let rem = 1048576 - acc in
  let chunk = rem > 65536 ? 65536 : rem in
  let n = sys_read(sget(st, 2), st + 65536 + acc, chunk) in
  n <= 0 ? (let u = sset(st, 3, 1) in acc + (u & 0)) : acc + n;

effect(openat, read, close)
fn read_file(st:int, path:int) -> int =
  let fd = sys_openat(0 - 100, path, 0, 0) in
  fd < 0 ? (0 - 1) :
  let s0 = sset(sset(st, 2, fd), 3, 0) in
  let n = iterate(read_fd_step, 32, 0, s0) in
  let cl = sys_close(fd + (n & 0)) in
  n + (cl & 0);

// Substring match inside [base+start .. base+end) for short fixed keys
fn match4(buf:int, pos:int, end:int, a:int, b:int, c:int, d:int) -> int =
  (pos + 4 <= end && ub(buf, pos) == a && ub(buf, pos + 1) == b && ub(buf, pos + 2) == c && ub(buf, pos + 3) == d) ? 1 : 0;

// Scan one JSONL line [line_start..line_end) in buf = st + 65536
// Slots: 10=line_start, 11=line_end, 12=flags(bit0=id,1=kind,2=status,3=next_step,4=verify,5=active,6=queued,7=idea),
//        13=id_pos, 14=id_len, 15=st_pos, 16=st_len, 17=ns_pos, 18=ns_len
fn scan_val_len_step(acc:int, i:int, st:int) -> int =
  acc < 0 ? acc :
  let buf = st + 65536 in
  let p = sget(st, 19) + i in
  let end = sget(st, 11) in
  p >= end ? (0 - acc - 1) :
  let c = ub(buf, p) in
  c == 34 ? (0 - acc - 1) : (acc + 1);

fn extract_str_len(st:int, val_start:int) -> int =
  let s0 = sset(st, 19, val_start) in
  let r = iterate(scan_val_len_step, 512, 0, s0) in
  r < 0 ? (0 - r - 1) : r;

fn line_scan_step(acc:int, i:int, st:int) -> int =
  let start = sget(st, 10) in
  let end = sget(st, 11) in
  let pos = start + i in
  pos >= end ? acc :
  let buf = st + 65536 in
  let fl = sget(st, 12) in
  // Check `"id":"`
  let is_id = (match4(buf, pos, end, 34, 105, 100, 34) == 1 && pos + 6 <= end && ub(buf, pos + 4) == 58 && ub(buf, pos + 5) == 34) ? 1 : 0 in
  let s1 = is_id == 1 ? (
    let vp = pos + 6 in
    let vl = extract_str_len(st, vp) in
    vl > 0 ? sset(sset(sset(st, 12, fl | 1), 13, vp), 14, vl) : st
  ) : st in
  let fl1 = sget(s1, 12) in
  // Check `"kind":"`
  let is_kind = (match4(buf, pos, end, 34, 107, 105, 110) == 1 && pos + 8 <= end && ub(buf, pos + 4) == 100 && ub(buf, pos + 5) == 34 && ub(buf, pos + 6) == 58 && ub(buf, pos + 7) == 34) ? 1 : 0 in
  let s2 = is_kind == 1 ? (
    let vp = pos + 8 in
    let is_idea = match4(buf, vp, end, 105, 100, 101, 97) in
    sset(s1, 12, fl1 | 2 | (is_idea == 1 ? 128 : 0))
  ) : s1 in
  let fl2 = sget(s2, 12) in
  // Check `"status":"`
  let is_st = (match4(buf, pos, end, 34, 115, 116, 97) == 1 && pos + 10 <= end && ub(buf, pos + 4) == 116 && ub(buf, pos + 5) == 117 && ub(buf, pos + 6) == 115 && ub(buf, pos + 7) == 34 && ub(buf, pos + 8) == 58 && ub(buf, pos + 9) == 34) ? 1 : 0 in
  let s3 = is_st == 1 ? (
    let vp = pos + 10 in
    let vl = extract_str_len(s2, vp) in
    let is_act = match4(buf, vp, end, 97, 99, 116, 105) in
    let is_que = match4(buf, vp, end, 113, 117, 101, 117) in
    sset(sset(sset(s2, 12, fl2 | 4 | (is_act == 1 ? 32 : 0) | (is_que == 1 ? 64 : 0)), 15, vp), 16, vl)
  ) : s2 in
  let fl3 = sget(s3, 12) in
  // Check `"next_step":"`
  let is_ns = (match4(buf, pos, end, 34, 110, 101, 120) == 1 && pos + 13 <= end && ub(buf, pos + 4) == 116 && ub(buf, pos + 5) == 95 && ub(buf, pos + 6) == 115 && ub(buf, pos + 7) == 116 && ub(buf, pos + 8) == 101 && ub(buf, pos + 9) == 112 && ub(buf, pos + 10) == 34 && ub(buf, pos + 11) == 58 && ub(buf, pos + 12) == 34) ? 1 : 0 in
  let s4 = is_ns == 1 ? (
    let vp = pos + 13 in
    let vl = extract_str_len(s3, vp) in
    vl > 0 ? sset(sset(sset(s3, 12, fl3 | 8), 17, vp), 18, vl) : s3
  ) : s3 in
  let fl4 = sget(s4, 12) in
  // Check `"verify":"`
  let is_vf = (match4(buf, pos, end, 34, 118, 101, 114) == 1 && pos + 10 <= end && ub(buf, pos + 4) == 105 && ub(buf, pos + 5) == 102 && ub(buf, pos + 6) == 121 && ub(buf, pos + 7) == 34 && ub(buf, pos + 8) == 58 && ub(buf, pos + 9) == 34) ? 1 : 0 in
  let s5 = is_vf == 1 ? sset(s4, 12, fl4 | 16) : s4 in
  acc + (s5 & 0);

fn ob_copy_step(acc:int, i:int, st:int) -> int =
  let p = sget(st, 28) + i in
  let u = ob_put(st, ub(st + 65536, p)) in
  acc + (u & 0);

fn ob_put_slice(st:int, off:int, len:int) -> int =
  let s0 = sset(st, 28, off) in
  let r = iterate(ob_copy_step, len, 0, s0) in
  s0 + (r & 0);

// Process one line [lstart..lend). Mode in slot 20: 0=check, 1=next
// Counters: 21=total, 22=active, 23=queued, 24=ideas, 25=fail_line, 26=line_no
fn process_line(st:int, lstart:int, lend:int) -> int =
  let buf = st + 65536 in
  let trimmed_end = (lend > lstart && ub(buf, lend - 1) == 13) ? (lend - 1) : lend in
  trimmed_end <= lstart ? st :
  let s0 = s_inc(st, 26) in
  let lno = sget(s0, 26) in
  let first = ub(buf, lstart) in
  let last = ub(buf, trimmed_end - 1) in
  (first != 123 || last != 125) ? (sget(s0, 25) == 0 ? sset(s0, 25, lno) : s0) :
  let s1 = sset(sset(sset(s0, 10, lstart), 11, trimmed_end), 12, 0) in
  let s2 = sset(sset(sset(s1, 14, 0), 16, 0), 18, 0) in
  let r = iterate(line_scan_step, trimmed_end - lstart, 0, s2) in
  let s3 = s2 + (r & 0) in
  let fl = sget(s3, 12) in
  ((fl & 31) != 31) ? (sget(s3, 25) == 0 ? sset(s3, 25, lno) : s3) :
  let s4 = s_inc(s3, 21) in
  let s5 = ((fl & 32) != 0) ? s_inc(s4, 22) : s4 in
  let s6 = ((fl & 64) != 0) ? s_inc(s5, 23) : s5 in
  let s7 = ((fl & 128) != 0) ? s_inc(s6, 24) : s6 in
  let mode = sget(s7, 20) in
  (mode == 1 && ((fl & 96) != 0)) ? (
    let o0 = ob_put_slice(s7, sget(s7, 13), sget(s7, 14)) in
    let o1 = ob_put(ob_put(ob_put(o0, 32), 124), 32) in
    let o2 = ob_put_slice(o1, sget(o1, 15), sget(o1, 16)) in
    let o3 = ob_put(ob_put(ob_put(o2, 32), 124), 32) in
    let o4 = ob_put_slice(o3, sget(o3, 17), sget(o3, 18)) in
    ob_put(o4, 10)
  ) : s7;

// Iterate over bytes [0..total_bytes) in buf = st + 65536. Slot 27 = cur_line_start, 29 = total_bytes
fn scan_file_step(acc:int, i:int, st:int) -> int =
  let n = sget(st, 29) in
  i >= n ? acc :
  let c = ub(st + 65536, i) in
  c == 10 ? (
    let ls = sget(st, 27) in
    let s1 = process_line(st, ls, i) in
    let s2 = sset(s1, 27, i + 1) in
    acc + (s2 & 0)
  ) : acc;

fn run_scan(st:int, n:int, mode:int) -> int =
  let s0 = sset(sset(sset(sset(st, 20, mode), 21, 0), 22, 0), 23, 0) in
  let s1 = sset(sset(sset(sset(s0, 24, 0), 25, 0), 26, 0), 27, 0) in
  let s2 = sset(s1, 29, n) in
  let r = iterate(scan_file_step, n, 0, s2) in
  let s3 = s2 + (r & 0) in
  let rem_start = sget(s3, 27) in
  rem_start < n ? process_line(s3, rem_start, n) : s3;

// Self-test helper: write ASCII string into st+65536
fn put_st_b(st:int, off:int, b:int) -> int =
  let u = wr_b(st + 65536, off, b) in off + 1 + (u & 0);
fn put_st_4(st:int, off:int, a:int, b:int, c:int, d:int) -> int =
  put_st_b(st, put_st_b(st, put_st_b(st, put_st_b(st, off, a), b), c), d);

effect(write)
fn run_selftest(st:int) -> int =
  // Positive test: {"id":"a","kind":"project","status":"active","next_step":"go","verify":"ok"}
  let o = put_st_4(st, 0, 123, 34, 105, 100) in
  let o = put_st_4(st, o, 34, 58, 34, 97) in
  let o = put_st_4(st, o, 34, 44, 34, 107) in
  let o = put_st_4(st, o, 105, 110, 100, 34) in
  let o = put_st_4(st, o, 58, 34, 112, 34) in
  let o = put_st_4(st, o, 44, 34, 115, 116) in
  let o = put_st_4(st, o, 97, 116, 117, 115) in
  let o = put_st_4(st, o, 34, 58, 34, 97) in
  let o = put_st_4(st, o, 99, 116, 105, 118) in
  let o = put_st_4(st, o, 101, 34, 44, 34) in
  let o = put_st_4(st, o, 110, 101, 120, 116) in
  let o = put_st_4(st, o, 95, 115, 116, 101) in
  let o = put_st_4(st, o, 112, 34, 58, 34) in
  let o = put_st_4(st, o, 103, 111, 34, 44) in
  let o = put_st_4(st, o, 34, 118, 101, 114) in
  let o = put_st_4(st, o, 105, 102, 121, 34) in
  let o = put_st_4(st, o, 58, 34, 111, 107) in
  let o = put_st_b(st, put_st_b(st, o, 34), 125) in
  let s1 = run_scan(st, o, 0) in
  let ok1 = (sget(s1, 25) == 0 && sget(s1, 21) == 1 && sget(s1, 22) == 1) ? 1 : 0 in
  // Negative test: {"id":"a"} (missing next_step/verify/status/kind)
  let o2 = put_st_4(s1, 0, 123, 34, 105, 100) in
  let o2 = put_st_4(s1, o2, 34, 58, 34, 97) in
  let o2 = put_st_b(s1, put_st_b(s1, o2, 34), 125) in
  let s2 = run_scan(s1, o2, 0) in
  let ok2 = (sget(s2, 25) == 1 && sget(s2, 21) == 0) ? 1 : 0 in
  let ok = (ok1 == 1 && ok2 == 1) ? 1 : 0 in
  let ob = ob_put4(sset(s2, 0, 0), 71, 83, 95, 67) in // GS_C
  let ob = ob_put4(ob, 79, 78, 84, 95) in             // ONT_
  let ob = ob_put4(ob, 83, 84, 95, ok == 1 ? 79 : 70) in
  let ob = ok == 1 ? ob_put(ob_put(ob, 75), 10) : ob_put4(ob, 65, 73, 76, 10) in
  let fl = ob_flush(ob) in
  (ok == 1 ? 0 : 1) + (fl & 0);

fn is_selftest(p:int) -> int = ub(p, 0) == 45 && ub(p, 2) == 115 ? 1 : 0;
fn is_check(p:int) -> int = ub(p, 0) == 99 && ub(p, 1) == 104 && ub(p, 2) == 101 ? 1 : 0;
fn is_next(p:int) -> int = ub(p, 0) == 110 && ub(p, 1) == 101 && ub(p, 2) == 120 ? 1 : 0;

effect(openat, read, close, write, mmap, exit_group)
fn main(argc_dummy:int) -> int =
  let argc = cli_argc() in
  argc < 2 ? sys_exit(201) :
  let st = sys_mmap_rw(1179648) in
  st <= 0 ? sys_exit(202) :
  let a1 = cli_argv_ptr(1) in
  is_selftest(a1) == 1 ? sys_exit(run_selftest(st)) :
  argc < 3 ? sys_exit(201) :
  let n = read_file(st, cli_argv_ptr(2)) in
  n <= 0 ? sys_exit(2) :
  is_check(a1) == 1 ? (
    let s1 = run_scan(st, n, 0) in
    let fail = sget(s1, 25) in
    let tot = sget(s1, 21) in
    let ok = (fail == 0 && tot > 0) ? 1 : 0 in
    let ob = ob_put4(sset(s1, 0, 0), 71, 83, 95, 67) in // GS_C
    let ob = ob_put4(ob, 79, 78, 84, 95) in             // ONT_
    let ob = ok == 1 ? ob_put(ob_put(ob, 79), 75) : ob_put4(ob, 70, 65, 73, 76) in
    let ob = ob_put_int(ob_put4(ob, 32, 116, 111, 116), 0) in // overwrite below
    let ob = sset(ob, 0, ok == 1 ? 10 : 12) in
    let ob = ob_put_int(ob_put4(ob, 32, 116, 61, 32) , tot) in
    let ob = ob_put_int(ob_put4(ob, 32, 97, 61, 32), sget(s1, 22)) in
    let ob = ob_put_int(ob_put4(ob, 32, 113, 61, 32), sget(s1, 23)) in
    let ob = ob_put_int(ob_put4(ob, 32, 105, 61, 32), sget(s1, 24)) in
    let ob = ob_put_int(ob_put4(ob, 32, 102, 61, 32), fail) in
    let ob = ob_put(ob, 10) in
    let fl = ob_flush(ob) in
    sys_exit((ok == 1 ? 0 : 1) + (fl & 0))
  ) :
  is_next(a1) == 1 ? (
    let s0 = sset(st, 0, 0) in
    let s1 = run_scan(s0, n, 1) in
    let fail = sget(s1, 25) in
    let fl = ob_flush(s1) in
    sys_exit((fail == 0 ? 0 : 1) + (fl & 0))
  ) : sys_exit(201);
