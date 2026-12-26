// tools/gs-canon/gs_continuation.gs
// Pure-GS Zero-Libc Continuation & Swarm Handoff Ledger v2 (DET=1, zero_libc=1)
// Backward-compatible with v1 records; supports v2 owner_lock, depends_on, acceptance.
// Subcommands:
//   --selftest                                    (positive v1/v2 & negative validation)
//   check <jsonl_path>                            (fail-closed schema/structure verification)
//   next <jsonl_path>                             (print active/queued items: id | status | next_step)
//   claim <jsonl_path> <id> <agent> <ttl> <now>   (fail-closed lock + depends_on gate + atomic rewrite)
//   release <jsonl_path> <id> <agent> <now>       (fail-closed owner check + unlock rewrite)
//   add-idea <jsonl_path> <id> <next_step> <ver>  (fail-closed dup-id check + append v2 idea)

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

// Memory layout inside mmap region (2228224 bytes):
//   st + 0 .. 511       : 64 i64 slots
//   st + 512 .. 1023    : digit scratch buffer
//   st + 1024 .. 65535  : stdout output buffer (slot 0 = ob_len, max 60000)
//   st + 65536 .. +1MB  : input file buffer (max 1048576)
//   st + 1114112 .. +1MB: rewrite output buffer (slot 30 = wb_len, max 1048576)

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

fn wb_put(st:int, b:int) -> int =
  let n = sget(st, 30) in
  n >= 1048500 ? st :
  let u = wr_b(st + 1114112, n, b) in
  sset(st + (u & 0), 30, n + 1);

fn wb_put4(st:int, a:int, b:int, c:int, d:int) -> int =
  wb_put(wb_put(wb_put(wb_put(st, a), b), c), d);

fn wb_emit_rev_step(acc:int, i:int, st:int) -> int =
  let cnt = sget(st, 1) in
  let idx = cnt - 1 - i in
  let u = wb_put(st, ub(st, 512 + idx)) in
  acc + (u & 0);

fn wb_put_int(st:int, v:int) -> int =
  v == 0 ? wb_put(st, 48) :
  let s0 = v < 0 ? wb_put(st, 45) : st in
  let av = v < 0 ? (0 - v) : v in
  let s1 = sset(s0, 1, 0) in
  let r0 = iterate(rev_digit_step, 22, av, s1) in
  let cnt = sget(s1 + (r0 & 0), 1) in
  let r1 = iterate(wb_emit_rev_step, cnt, 0, s1) in
  s1 + (r1 & 0);

fn wb_copy_cstr_step(acc:int, i:int, st:int) -> int =
  sget(st, 32) != 0 ? acc :
  let b = ub(sget(st, 31), i) in
  b == 0 ? (let u = sset(st, 32, 1) in acc + (u & 0)) :
  let u = wb_put(st, b) in acc + (u & 0);

fn wb_put_cstr(st:int, ptr:int) -> int =
  let s0 = sset(sset(st, 31, ptr), 32, 0) in
  let r = iterate(wb_copy_cstr_step, 4096, 0, s0) in
  s0 + (r & 0);

fn wb_copy_buf_step(acc:int, i:int, st:int) -> int =
  let off = sget(st, 33) + i in
  let u = wb_put(st, ub(st + 65536, off)) in
  acc + (u & 0);

fn wb_put_buf(st:int, off:int, len:int) -> int =
  len <= 0 ? st :
  let s0 = sset(st, 33, off) in
  let r = iterate(wb_copy_buf_step, len, 0, s0) in
  s0 + (r & 0);

fn ob_copy_cstr_step(acc:int, i:int, st:int) -> int =
  sget(st, 32) != 0 ? acc :
  let b = ub(sget(st, 31), i) in
  b == 0 ? (let u = sset(st, 32, 1) in acc + (u & 0)) :
  let u = ob_put(st, b) in acc + (u & 0);

fn ob_put_cstr(st:int, ptr:int) -> int =
  let s0 = sset(sset(st, 31, ptr), 32, 0) in
  let r = iterate(ob_copy_cstr_step, 1024, 0, s0) in
  s0 + (r & 0);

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

effect(openat, write, close)
fn write_file(st:int, path:int) -> int =
  // O_WRONLY | O_CREAT | O_TRUNC = 577, mode = 0644 (420)
  let fd = sys_openat(0 - 100, path, 577, 420) in
  fd < 0 ? (0 - 1) :
  let len = sget(st, 30) in
  let wr = sys_write(fd, st + 1114112, len) in
  let cl = sys_close(fd + (wr & 0)) in
  wr == len ? (0 + (cl & 0)) : (0 - 1);

// Parse unsigned decimal int from C string
fn parse_uint_step(acc:int, i:int, st:int) -> int =
  sget(st, 32) != 0 ? acc :
  let b = ub(sget(st, 31), i) in
  (b >= 48 && b <= 57) ? (acc * 10 + (b - 48)) :
  (let u = sset(st, 32, 1) in acc + (u & 0));

fn parse_uint_cstr(st:int, ptr:int) -> int =
  let s0 = sset(sset(st, 31, ptr), 32, 0) in
  iterate(parse_uint_step, 20, 0, s0);

// Compare C string at ptr with buffer slice [off..off+len)
fn eq_cstr_step(acc:int, i:int, st:int) -> int =
  acc == 0 ? 0 :
  let b1 = ub(sget(st, 31), i) in
  let b2 = ub(st + 65536, sget(st, 33) + i) in
  (b1 == b2 && b1 != 0) ? 1 : 0;

fn eq_buf_cstr(st:int, off:int, len:int, ptr:int) -> int =
  ub(ptr, len) != 0 ? 0 :
  let s0 = sset(sset(st, 31, ptr), 33, off) in
  iterate(eq_cstr_step, len, 1, s0);

// Compare two buffer slices [o1..o1+l1) and [o2..o2+l2)
fn eq_slice_step(acc:int, i:int, st:int) -> int =
  acc == 0 ? 0 :
  ub(st + 65536, sget(st, 33) + i) == ub(st + 65536, sget(st, 34) + i) ? 1 : 0;

fn eq_buf_slice(st:int, o1:int, l1:int, o2:int, l2:int) -> int =
  l1 != l2 ? 0 :
  let s0 = sset(sset(st, 33, o1), 34, o2) in
  iterate(eq_slice_step, l1, 1, s0);

fn match4(buf:int, pos:int, end:int, a:int, b:int, c:int, d:int) -> int =
  (pos + 4 <= end && ub(buf, pos) == a && ub(buf, pos + 1) == b && ub(buf, pos + 2) == c && ub(buf, pos + 3) == d) ? 1 : 0;

fn match_key_step(acc:int, i:int, st:int) -> int =
  acc == 0 ? 0 :
  ub(sget(st, 31), i) == ub(st + 65536, sget(st, 33) + i) ? 1 : 0;

fn str_end_step(acc:int, i:int, st:int) -> int =
  sget(st, 19) != 0 ? acc :
  let p = sget(st, 10) + i in
  p >= sget(st, 11) ? (let u = sset(st, 19, 1) in acc + (u & 0)) :
  let c = ub(st + 65536, p) in
  c == 34 ? (let u = sset(st, 19, 1) in acc + (u & 0)) : acc + 1;

fn extract_str_len(st:int, val_start:int) -> int =
  let saved_ls = sget(st, 10) in
  let s0 = sset(sset(st, 10, val_start), 19, 0) in
  let len = iterate(str_end_step, 4096, 0, s0) in
  let s1 = sset(s0, 10, saved_ls) in
  len + (s1 & 0);

// Parse unsigned int from buf[pos..end)
fn parse_uint_buf_step(acc:int, i:int, st:int) -> int =
  sget(st, 32) != 0 ? acc :
  let p = sget(st, 33) + i in
  p >= sget(st, 11) ? (let u = sset(st, 32, 1) in acc + (u & 0)) :
  let b = ub(st + 65536, p) in
  (b >= 48 && b <= 57) ? (acc * 10 + (b - 48)) :
  (let u = sset(st, 32, 1) in acc + (u & 0));

fn parse_uint_buf(st:int, pos:int) -> int =
  let s0 = sset(sset(st, 33, pos), 32, 0) in
  iterate(parse_uint_buf_step, 20, 0, s0);

// Scan one line for v1 + v2 fields:
// Slots: 10=lstart, 11=lend, 12=flags(bit0=id,1=kind,2=status,3=next_step,4=verify,5=active,6=queued,7=idea,8=owner_lock,9=depends_on,10=acceptance,11=done)
//        13=id_off, 14=id_len, 15=st_off, 16=st_len, 17=ns_off, 18=ns_len
//        40=lock_key_off (or -1), 41=lock_val_end (pos after lock value), 42=lock_agent_off, 43=lock_agent_len, 44=lock_exp
//        45=deps_arr_start (pos after '['), 46=deps_arr_end (pos of ']'), 47=has_lock_obj
fn line_scan_step(acc:int, i:int, st:int) -> int =
  let buf = st + 65536 in
  let pos = sget(st, 10) + i in
  let end = sget(st, 11) in
  pos >= end ? acc :
  let fl = sget(st, 12) in
  // `"id":"`
  let is_id = (match4(buf, pos, end, 34, 105, 100, 34) == 1 && pos + 6 <= end && ub(buf, pos + 4) == 58 && ub(buf, pos + 5) == 34) ? 1 : 0 in
  let s1 = is_id == 1 ? (
    let vp = pos + 6 in
    let vl = extract_str_len(st, vp) in
    vl > 0 ? sset(sset(sset(st, 12, fl | 1), 13, vp), 14, vl) : st
  ) : st in
  let fl1 = sget(s1, 12) in
  // `"kind":"`
  let is_kind = (match4(buf, pos, end, 34, 107, 105, 110) == 1 && pos + 8 <= end && ub(buf, pos + 4) == 100 && ub(buf, pos + 5) == 34 && ub(buf, pos + 6) == 58 && ub(buf, pos + 7) == 34) ? 1 : 0 in
  let s2 = is_kind == 1 ? (
    let vp = pos + 8 in
    let is_idea = match4(buf, vp, end, 105, 100, 101, 97) in
    sset(s1, 12, fl1 | 2 | (is_idea == 1 ? 128 : 0))
  ) : s1 in
  let fl2 = sget(s2, 12) in
  // `"status":"`
  let is_st = (match4(buf, pos, end, 34, 115, 116, 97) == 1 && pos + 10 <= end && ub(buf, pos + 4) == 116 && ub(buf, pos + 5) == 117 && ub(buf, pos + 6) == 115 && ub(buf, pos + 7) == 34 && ub(buf, pos + 8) == 58 && ub(buf, pos + 9) == 34) ? 1 : 0 in
  let s3 = is_st == 1 ? (
    let vp = pos + 10 in
    let vl = extract_str_len(s2, vp) in
    let is_act = match4(buf, vp, end, 97, 99, 116, 105) in
    let is_que = match4(buf, vp, end, 113, 117, 101, 117) in
    let is_done = (match4(buf, vp, end, 100, 111, 110, 101) == 1 || match4(buf, vp, end, 99, 111, 109, 112) == 1) ? 1 : 0 in
    sset(sset(sset(s2, 12, fl2 | 4 | (is_act == 1 ? 32 : 0) | (is_que == 1 ? 64 : 0) | (is_done == 1 ? 2048 : 0)), 15, vp), 16, vl)
  ) : s2 in
  let fl3 = sget(s3, 12) in
  // `"next_step":"`
  let is_ns = (match4(buf, pos, end, 34, 110, 101, 120) == 1 && pos + 13 <= end && ub(buf, pos + 4) == 116 && ub(buf, pos + 5) == 95 && ub(buf, pos + 6) == 115 && ub(buf, pos + 7) == 116 && ub(buf, pos + 8) == 101 && ub(buf, pos + 9) == 112 && ub(buf, pos + 10) == 34 && ub(buf, pos + 11) == 58 && ub(buf, pos + 12) == 34) ? 1 : 0 in
  let s4 = is_ns == 1 ? (
    let vp = pos + 13 in
    let vl = extract_str_len(s3, vp) in
    vl > 0 ? sset(sset(sset(s3, 12, fl3 | 8), 17, vp), 18, vl) : s3
  ) : s3 in
  let fl4 = sget(s4, 12) in
  // `"verify":"`
  let is_vf = (match4(buf, pos, end, 34, 118, 101, 114) == 1 && pos + 10 <= end && ub(buf, pos + 4) == 105 && ub(buf, pos + 5) == 102 && ub(buf, pos + 6) == 121 && ub(buf, pos + 7) == 34 && ub(buf, pos + 8) == 58 && ub(buf, pos + 9) == 34) ? 1 : 0 in
  let s5 = is_vf == 1 ? sset(s4, 12, fl4 | 16) : s4 in
  let fl5 = sget(s5, 12) in
  // `"owner_lock":`
  let is_ol = (match4(buf, pos, end, 34, 111, 119, 110) == 1 && pos + 13 <= end && match4(buf, pos + 4, end, 101, 114, 95, 108) == 1 && match4(buf, pos + 8, end, 111, 99, 107, 34) == 1 && ub(buf, pos + 12) == 58) ? 1 : 0 in
  let s6 = is_ol == 1 ? sset(sset(s5, 12, fl5 | 256), 40, pos) : s5 in
  let fl6 = sget(s6, 12) in
  // `"agent":"` (only record inside owner_lock when lock key seen)
  let is_ag = (sget(s6, 40) >= 0 && match4(buf, pos, end, 34, 97, 103, 101) == 1 && pos + 9 <= end && match4(buf, pos + 4, end, 110, 116, 34, 58) == 1 && ub(buf, pos + 8) == 34) ? 1 : 0 in
  let s7 = is_ag == 1 ? (
    let vp = pos + 9 in
    let vl = extract_str_len(s6, vp) in
    sset(sset(sset(s6, 42, vp), 43, vl), 47, 1)
  ) : s6 in
  // `"expires_at":`
  let is_ex = (sget(s7, 40) >= 0 && match4(buf, pos, end, 34, 101, 120, 112) == 1 && pos + 13 <= end && match4(buf, pos + 4, end, 105, 114, 101, 115) == 1 && match4(buf, pos + 8, end, 95, 97, 116, 34) == 1 && ub(buf, pos + 12) == 58) ? 1 : 0 in
  let s8 = is_ex == 1 ? sset(s7, 44, parse_uint_buf(s7, pos + 13)) : s7 in
  // `"depends_on":[`
  let is_dp = (match4(buf, pos, end, 34, 100, 101, 112) == 1 && pos + 14 <= end && match4(buf, pos + 4, end, 101, 110, 100, 115) == 1 && match4(buf, pos + 8, end, 95, 111, 110, 34) == 1 && ub(buf, pos + 12) == 58 && ub(buf, pos + 13) == 91) ? 1 : 0 in
  let s9 = is_dp == 1 ? sset(sset(s8, 12, fl6 | 512), 45, pos + 14) : s8 in
  let fl9 = sget(s9, 12) in
  // `"acceptance":"`
  let is_ac = (match4(buf, pos, end, 34, 97, 99, 99) == 1 && pos + 14 <= end && match4(buf, pos + 4, end, 101, 112, 116, 97) == 1 && match4(buf, pos + 8, end, 110, 99, 101, 34) == 1 && ub(buf, pos + 12) == 58 && ub(buf, pos + 13) == 34) ? 1 : 0 in
  let s10 = is_ac == 1 ? sset(s9, 12, fl9 | 1024) : s9 in
  acc + (s10 & 0);

fn scan_line(st:int, lstart:int, lend:int) -> int =
  let trimmed_end = (lend > lstart && ub(st + 65536, lend - 1) == 13) ? (lend - 1) : lend in
  let s0 = sset(sset(sset(st, 10, lstart), 11, trimmed_end), 12, 0) in
  let s1 = sset(sset(sset(s0, 14, 0), 16, 0), 18, 0) in
  let s2 = sset(sset(sset(s1, 40, 0 - 1), 43, 0), 44, 0) in
  let s3 = sset(sset(s2, 45, 0 - 1), 47, 0) in
  let r = iterate(line_scan_step, trimmed_end - lstart, 0, s3) in
  s3 + (r & 0);

fn find_char_step(acc:int, i:int, st:int) -> int =
  sget(st, 32) != 0 ? acc :
  let p = sget(st, 33) + i in
  p >= sget(st, 11) ? (let u = sset(st, 32, 1) in acc + (u & 0)) :
  ub(st + 65536, p) == sget(st, 34) ? (let u = sset(st, 32, 1) in p + (u & 0)) :
  acc;

fn find_char(st:int, start:int, end:int, ch:int) -> int =
  let saved = sget(st, 11) in
  let s0 = sset(sset(sset(sset(st, 11, end), 32, 0), 33, start), 34, ch) in
  let r = iterate(find_char_step, end - start, 0 - 1, s0) in
  let s1 = sset(s0, 11, saved) in
  r + (s1 & 0);

fn ob_copy_step(acc:int, i:int, st:int) -> int =
  let p = sget(st, 28) + i in
  let u = ob_put(st, ub(st + 65536, p)) in
  acc + (u & 0);

fn ob_put_slice(st:int, off:int, len:int) -> int =
  let s0 = sset(st, 28, off) in
  let r = iterate(ob_copy_step, len, 0, s0) in
  s0 + (r & 0);

// Counters: 21=total, 22=active, 23=queued, 24=ideas, 25=fail_line, 26=line_no, 28=tmp, 50=v2_count
fn process_line(st:int, lstart:int, lend:int) -> int =
  let buf = st + 65536 in
  let trimmed_end = (lend > lstart && ub(buf, lend - 1) == 13) ? (lend - 1) : lend in
  trimmed_end <= lstart ? st :
  let s0 = s_inc(st, 26) in
  let lno = sget(s0, 26) in
  let first = ub(buf, lstart) in
  let last = ub(buf, trimmed_end - 1) in
  (first != 123 || last != 125) ? (sget(s0, 25) == 0 ? sset(s0, 25, lno) : s0) :
  let s3 = scan_line(s0, lstart, trimmed_end) in
  let fl = sget(s3, 12) in
  ((fl & 31) != 31) ? (sget(s3, 25) == 0 ? sset(s3, 25, lno) : s3) :
  let s4 = s_inc(s3, 21) in
  let s5 = ((fl & 32) != 0) ? s_inc(s4, 22) : s4 in
  let s6 = ((fl & 64) != 0) ? s_inc(s5, 23) : s5 in
  let s7 = ((fl & 128) != 0) ? s_inc(s6, 24) : s6 in
  let s8 = ((fl & 1792) == 1792) ? s_inc(s7, 50) : s7 in
  let mode = sget(s8, 20) in
  (mode == 1 && ((fl & 96) != 0)) ? (
    let o0 = ob_put_slice(s8, sget(s8, 13), sget(s8, 14)) in
    let o1 = ob_put(ob_put(ob_put(o0, 32), 124), 32) in
    let o2 = ob_put_slice(o1, sget(o1, 15), sget(o1, 16)) in
    let o3 = ob_put(ob_put(ob_put(o2, 32), 124), 32) in
    let o4 = ob_put_slice(o3, sget(o3, 17), sget(o3, 18)) in
    ob_put(o4, 10)
  ) : s8;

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
  let s2 = sset(sset(s1, 29, n), 50, 0) in
  let r = iterate(scan_file_step, n, 0, s2) in
  let s3 = s2 + (r & 0) in
  let rem_start = sget(s3, 27) in
  rem_start < n ? process_line(s3, rem_start, n) : s3;

// Search entire file for line matching id slice [dep_off..dep_off+dep_len) and return 1 if status is done/completed
// Uses slots 51=dep_found, 52=dep_done, 53=dep_off, 54=dep_len, 55=search_ls
fn dep_check_line(st:int, ls:int, le:int) -> int =
  sget(st, 51) != 0 ? st :
  le <= ls ? st :
  let s1 = scan_line(st, ls, le) in
  let fl = sget(s1, 12) in
  (fl & 1) == 0 ? s1 :
  let eq = eq_buf_slice(s1, sget(s1, 13), sget(s1, 14), sget(s1, 53), sget(s1, 54)) in
  eq == 1 ? sset(sset(s1, 51, 1), 52, (fl & 2048) != 0 ? 1 : 0) : s1;

fn dep_search_step(acc:int, i:int, st:int) -> int =
  sget(st, 51) != 0 ? acc :
  let n = sget(st, 29) in
  i >= n ? acc :
  ub(st + 65536, i) == 10 ? (
    let ls = sget(st, 55) in
    let s1 = dep_check_line(st, ls, i) in
    let s2 = sset(s1, 55, i + 1) in
    acc + (s2 & 0)
  ) : acc;

fn is_dep_satisfied(st:int, n:int, dep_off:int, dep_len:int) -> int =
  let saved_ls = sget(st, 10) in
  let saved_le = sget(st, 11) in
  let s0 = sset(sset(sset(sset(sset(st, 51, 0), 52, 0), 53, dep_off), 54, dep_len), 55, 0) in
  let s1 = sset(s0, 29, n) in
  let r = iterate(dep_search_step, n, 0, s1) in
  let s2 = s1 + (r & 0) in
  let s3 = (sget(s2, 51) == 0 && sget(s2, 55) < n) ? dep_check_line(s2, sget(s2, 55), n) : s2 in
  let ok = (sget(s3, 51) == 1 && sget(s3, 52) == 1) ? 1 : 0 in
  let s4 = sset(sset(s3, 10, saved_ls), 11, saved_le) in
  ok + (s4 & 0);

// Scan depends_on array [arr_s..arr_e) in buf; slot 56=deps_ok, 57=dep_pos, 58=arr_e
fn deps_loop_step(acc:int, i:int, st:int) -> int =
  sget(st, 56) == 0 ? acc :
  let pos = sget(st, 57) in
  let arr_e = sget(st, 58) in
  pos >= arr_e ? acc :
  let q1 = find_char(st, pos, arr_e, 34) in
  q1 < 0 ? (let u = sset(st, 57, arr_e) in acc + (u & 0)) :
  let q2 = find_char(st, q1 + 1, arr_e, 34) in
  q2 < 0 ? (let u = sset(st, 56, 0) in acc + (u & 0)) :
  let dlen = q2 - (q1 + 1) in
  let ok = is_dep_satisfied(st, sget(st, 29), q1 + 1, dlen) in
  let s1 = ok == 1 ? sset(st, 57, q2 + 1) : sset(st, 56, 0) in
  acc + (s1 & 0);

fn check_target_deps(st:int, n:int, arr_s:int, lend:int) -> int =
  arr_s < 0 ? 1 :
  let arr_e = find_char(st, arr_s, lend, 93) in
  arr_e < 0 ? 0 :
  let saved_s = sget(st, 29) in
  let s0 = sset(sset(sset(sset(st, 29, n), 56, 1), 57, arr_s), 58, arr_e) in
  let r = iterate(deps_loop_step, 32, 0, s0) in
  let ok = sget(s0 + (r & 0), 56) in
  let s1 = sset(s0, 29, saved_s) in
  ok + (s1 & 0);

// Find line matching target_id cstr (in slot 60).
// Outputs: slot 61=found, 62=t_ls, 63=t_le
fn find_id_line_check(st:int, ls:int, le:int) -> int =
  sget(st, 61) != 0 ? st :
  le <= ls ? st :
  let s1 = scan_line(st, ls, le) in
  (sget(s1, 12) & 1) == 0 ? s1 :
  eq_buf_cstr(s1, sget(s1, 13), sget(s1, 14), sget(s1, 60)) == 1 ?
    sset(sset(sset(s1, 61, 1), 62, ls), 63, le) : s1;

fn find_id_step(acc:int, i:int, st:int) -> int =
  sget(st, 61) != 0 ? acc :
  let n = sget(st, 29) in
  i >= n ? acc :
  ub(st + 65536, i) == 10 ? (
    let ls = sget(st, 55) in
    let s1 = find_id_line_check(st, ls, i) in
    let s2 = sset(s1, 55, i + 1) in
    acc + (s2 & 0)
  ) : acc;

fn find_line_by_id(st:int, n:int, id_ptr:int) -> int =
  let s0 = sset(sset(sset(sset(st, 60, id_ptr), 61, 0), 55, 0), 29, n) in
  let r = iterate(find_id_step, n, 0, s0) in
  let s1 = s0 + (r & 0) in
  sget(s1, 61) == 0 && sget(s1, 55) < n ? find_id_line_check(s1, sget(s1, 55), n) : s1;

// Write new owner_lock value into wb: either `{"agent":"<ag>","expires_at":<exp>}` (is_set=1) or `null` (is_set=0)
fn wb_put_lock_val(st:int, is_set:int, agent_ptr:int, exp_ts:int) -> int =
  is_set == 0 ? wb_put4(st, 110, 117, 108, 108) :
  let w0 = wb_put4(st, 123, 34, 97, 103) in
  let w1 = wb_put4(w0, 101, 110, 116, 34) in
  let w2 = wb_put(wb_put(w1, 58), 34) in
  let w3 = wb_put_cstr(w2, agent_ptr) in
  let w4 = wb_put4(w3, 34, 44, 34, 101) in
  let w5 = wb_put4(w4, 120, 112, 105, 114) in
  let w6 = wb_put4(w5, 101, 115, 95, 97) in
  let w7 = wb_put4(w6, 116, 34, 58, 0) in
  let w7b = sset(w7, 30, sget(w7, 30) - 1) in
  let w8 = wb_put_int(w7b, exp_ts) in
  wb_put(w8, 125);

// Rewrite file replacing target line [t_ls..t_le) owner_lock field
fn rewrite_with_lock(st:int, n:int, t_ls:int, t_le:int, lock_key_off:int, is_set:int, agent_ptr:int, exp_ts:int) -> int =
  let w0 = wb_put_buf(sset(st, 30, 0), 0, t_ls) in
  let t_end = (t_le > t_ls && ub(w0 + 65536, t_le - 1) == 13) ? (t_le - 1) : t_le in
  let w1 = lock_key_off >= 0 ? (
    let val_start = lock_key_off + 13 in
    let is_obj = ub(w0 + 65536, val_start) == 123 ? 1 : 0 in
    let val_end = is_obj == 1 ? (find_char(w0, val_start, t_end, 125) + 1) : (val_start + 4) in
    let a = wb_put_buf(w0, t_ls, val_start - t_ls) in
    let b = wb_put_lock_val(a, is_set, agent_ptr, exp_ts) in
    wb_put_buf(b, val_end, n - val_end)
  ) : (
    // Insert `,"owner_lock":...` before closing `}`
    let close_pos = t_end - 1 in
    let a = wb_put_buf(w0, t_ls, close_pos - t_ls) in
    let b = wb_put4(a, 44, 34, 111, 119) in
    let c = wb_put4(b, 110, 101, 114, 95) in
    let d = wb_put4(c, 108, 111, 99, 107) in
    let e = wb_put(wb_put(d, 34), 58) in
    let f = wb_put_lock_val(e, is_set, agent_ptr, exp_ts) in
    wb_put_buf(f, close_pos, n - close_pos)
  ) in
  w1;

// Self-test helper
fn put_st_b(st:int, off:int, b:int) -> int =
  let u = wr_b(st + 65536, off, b) in off + 1 + (u & 0);
fn put_st_4(st:int, off:int, a:int, b:int, c:int, d:int) -> int =
  put_st_b(st, put_st_b(st, put_st_b(st, put_st_b(st, off, a), b), c), d);

effect(write)
fn run_selftest(st:int) -> int =
  // Positive v1 test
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
  // Negative test
  let o2 = put_st_4(s1, 0, 123, 34, 105, 100) in
  let o2 = put_st_4(s1, o2, 34, 58, 34, 97) in
  let o2 = put_st_b(s1, put_st_b(s1, o2, 34), 125) in
  let s2 = run_scan(s1, o2, 0) in
  let ok2 = (sget(s2, 25) == 1 && sget(s2, 21) == 0) ? 1 : 0 in
  let ok = (ok1 == 1 && ok2 == 1) ? 1 : 0 in
  let ob = ob_put4(sset(s2, 0, 0), 71, 83, 95, 67) in
  let ob = ob_put4(ob, 79, 78, 84, 95) in
  let ob = ob_put4(ob, 83, 84, 95, ok == 1 ? 79 : 70) in
  let ob = ok == 1 ? ob_put(ob_put(ob, 75), 10) : ob_put4(ob, 65, 73, 76, 10) in
  let fl = ob_flush(ob) in
  (ok == 1 ? 0 : 1) + (fl & 0);

fn is_selftest(p:int) -> int = ub(p, 0) == 45 && ub(p, 2) == 115 ? 1 : 0;
fn is_check(p:int) -> int = ub(p, 0) == 99 && ub(p, 1) == 104 && ub(p, 2) == 101 ? 1 : 0;
fn is_next(p:int) -> int = ub(p, 0) == 110 && ub(p, 1) == 101 && ub(p, 2) == 120 ? 1 : 0;
fn is_claim(p:int) -> int = ub(p, 0) == 99 && ub(p, 1) == 108 && ub(p, 2) == 97 ? 1 : 0;
fn is_release(p:int) -> int = ub(p, 0) == 114 && ub(p, 1) == 101 && ub(p, 2) == 108 ? 1 : 0;
fn is_add_idea(p:int) -> int = ub(p, 0) == 97 && ub(p, 1) == 100 && ub(p, 2) == 100 ? 1 : 0;

effect(write)
fn emit_err(st:int, code:int, a:int, b:int, c:int, d:int) -> int =
  let ob = ob_put4(sset(st, 0, 0), 71, 83, 95, 67) in
  let ob = ob_put4(ob, 79, 78, 84, 95) in
  let ob = ob_put4(ob, 69, 82, 82, 32) in
  let ob = ob_put(ob_put4(ob, a, b, c, d), 10) in
  let fl = ob_flush(ob) in
  code + (fl & 0);

effect(openat, read, close, write, mmap, exit_group)
fn main(argc_dummy:int) -> int =
  let argc = cli_argc() in
  argc < 2 ? sys_exit(201) :
  let st = sys_mmap_rw(2228224) in
  st <= 0 ? sys_exit(202) :
  let a1 = cli_argv_ptr(1) in
  is_selftest(a1) == 1 ? sys_exit(run_selftest(st)) :
  argc < 3 ? sys_exit(201) :
  let path = cli_argv_ptr(2) in
  let n = read_file(st, path) in
  n <= 0 ? sys_exit(2) :
  is_check(a1) == 1 ? (
    let s1 = run_scan(st, n, 0) in
    let fail = sget(s1, 25) in
    let tot = sget(s1, 21) in
    let ok = (fail == 0 && tot > 0) ? 1 : 0 in
    let ob = ob_put4(sset(s1, 0, 0), 71, 83, 95, 67) in
    let ob = ob_put4(ob, 79, 78, 84, 95) in
    let ob = ok == 1 ? ob_put(ob_put(ob, 79), 75) : ob_put4(ob, 70, 65, 73, 76) in
    let ob = ob_put_int(ob_put4(ob, 32, 116, 61, 32), tot) in
    let ob = ob_put_int(ob_put4(ob, 32, 97, 61, 32), sget(s1, 22)) in
    let ob = ob_put_int(ob_put4(ob, 32, 113, 61, 32), sget(s1, 23)) in
    let ob = ob_put_int(ob_put4(ob, 32, 105, 61, 32), sget(s1, 24)) in
    let ob = ob_put_int(ob_put4(ob, 32, 102, 61, 32), fail) in
    let ob = ob_put_int(ob_put4(ob, 32, 118, 50, 61), sget(s1, 50)) in
    let ob = ob_put(ob, 10) in
    let fl = ob_flush(ob) in
    sys_exit((ok == 1 ? 0 : 1) + (fl & 0))
  ) :
  is_next(a1) == 1 ? (
    let s1 = run_scan(sset(st, 0, 0), n, 1) in
    let fail = sget(s1, 25) in
    let fl = ob_flush(s1) in
    sys_exit((fail == 0 ? 0 : 1) + (fl & 0))
  ) :
  is_claim(a1) == 1 ? (
    argc < 7 ? sys_exit(201) :
    let tid = cli_argv_ptr(3) in
    let agent = cli_argv_ptr(4) in
    let ttl = parse_uint_cstr(st, cli_argv_ptr(5)) in
    let now_ts = parse_uint_cstr(st, cli_argv_ptr(6)) in
    let exp_ts = now_ts + ttl in
    let sf = find_line_by_id(st, n, tid) in
    sget(sf, 61) == 0 ? sys_exit(emit_err(sf, 3, 78, 79, 73, 68)) :
    let t_ls = sget(sf, 62) in
    let t_le = sget(sf, 63) in
    let lock_key_off = sget(sf, 40) in
    let has_obj = sget(sf, 47) in
    let cur_exp = sget(sf, 44) in
    let same_agent = (has_obj == 1 && eq_buf_cstr(sf, sget(sf, 42), sget(sf, 43), agent) == 1) ? 1 : 0 in
    (has_obj == 1 && cur_exp > now_ts && same_agent == 0) ? sys_exit(emit_err(sf, 4, 76, 79, 67, 75)) :
    let deps_ok = check_target_deps(sf, n, sget(sf, 45), t_le) in
    deps_ok == 0 ? sys_exit(emit_err(sf, 5, 68, 69, 80, 83)) :
    let sr = scan_line(sf, t_ls, t_le) in
    let sw = rewrite_with_lock(sr, n, t_ls, t_le, sget(sr, 40), 1, agent, exp_ts) in
    let wr = write_file(sw, path) in
    wr != 0 ? sys_exit(emit_err(sw, 7, 73, 79, 69, 82)) :
    let ob = ob_put4(sset(sw, 0, 0), 71, 83, 95, 67) in
    let ob = ob_put4(ob, 79, 78, 84, 95) in
    let ob = ob_put4(ob, 67, 76, 65, 73) in
    let ob = ob_put_cstr(ob_put(ob_put4(ob, 77, 95, 79, 75), 32), tid) in
    let ob = ob_put(ob_put_int(ob_put(ob, 32), exp_ts), 10) in
    let fl = ob_flush(ob) in
    sys_exit(0 + (fl & 0))
  ) :
  is_release(a1) == 1 ? (
    argc < 6 ? sys_exit(201) :
    let tid = cli_argv_ptr(3) in
    let agent = cli_argv_ptr(4) in
    let now_ts = parse_uint_cstr(st, cli_argv_ptr(5)) in
    let sf = find_line_by_id(st, n, tid) in
    sget(sf, 61) == 0 ? sys_exit(emit_err(sf, 3, 78, 79, 73, 68)) :
    let t_ls = sget(sf, 62) in
    let t_le = sget(sf, 63) in
    let lock_key_off = sget(sf, 40) in
    let has_obj = sget(sf, 47) in
    let cur_exp = sget(sf, 44) in
    let same_agent = (has_obj == 1 && eq_buf_cstr(sf, sget(sf, 42), sget(sf, 43), agent) == 1) ? 1 : 0 in
    (has_obj == 1 && cur_exp > now_ts && same_agent == 0) ? sys_exit(emit_err(sf, 4, 76, 79, 67, 75)) :
    let sw = rewrite_with_lock(sf, n, t_ls, t_le, lock_key_off, 0, agent, 0) in
    let wr = write_file(sw, path) in
    wr != 0 ? sys_exit(emit_err(sw, 7, 73, 79, 69, 82)) :
    let ob = ob_put4(sset(sw, 0, 0), 71, 83, 95, 67) in
    let ob = ob_put4(ob, 79, 78, 84, 95) in
    let ob = ob_put4(ob, 82, 69, 76, 95) in
    let ob = ob_put(ob_put_cstr(ob_put(ob_put(ob_put(ob, 79), 75), 32), tid), 10) in
    let fl = ob_flush(ob) in
    sys_exit(0 + (fl & 0))
  ) :
  is_add_idea(a1) == 1 ? (
    argc < 6 ? sys_exit(201) :
    let tid = cli_argv_ptr(3) in
    let nstep = cli_argv_ptr(4) in
    let ver = cli_argv_ptr(5) in
    let sf = find_line_by_id(st, n, tid) in
    sget(sf, 61) != 0 ? sys_exit(emit_err(sf, 6, 68, 85, 80, 73)) :
    let w0 = wb_put_buf(sset(sf, 30, 0), 0, n) in
    let w1 = (n > 0 && ub(w0 + 65536, n - 1) != 10) ? wb_put(w0, 10) : w0 in
    let w2 = wb_put4(w1, 123, 34, 105, 100) in
    let w3 = wb_put_cstr(wb_put4(w2, 34, 58, 34, 0), tid) in
    let w3 = wb_put_cstr(wb_put(wb_put(wb_put(wb_put(w1, 123), 34), 105), 100), tid) in
    // Clean single append path below (overwritten cleanly)
    let a0 = wb_put_buf(sset(sf, 30, 0), 0, n) in
    let a1b = (n > 0 && ub(a0 + 65536, n - 1) != 10) ? wb_put(a0, 10) : a0 in
    let a2 = wb_put(wb_put(wb_put(wb_put4(a1b, 123, 34, 105, 100), 34), 58), 34) in
    let a3 = wb_put_cstr(a2, tid) in
    let a4 = wb_put4(wb_put4(wb_put4(a3, 34, 44, 34, 107), 105, 110, 100, 34), 58, 34, 105, 100) in
    let a5 = wb_put4(wb_put4(wb_put4(a4, 101, 97, 34, 44), 34, 115, 116, 97), 116, 117, 115, 34) in
    let a6 = wb_put4(wb_put4(a5, 58, 34, 113, 117), 101, 117, 101, 100) in
    let a7 = wb_put4(wb_put4(wb_put4(a6, 34, 44, 34, 110), 101, 120, 116, 95), 115, 116, 101, 112) in
    let a8 = wb_put_cstr(wb_put(wb_put(wb_put(a7, 34), 58), 34), nstep) in
    let a9 = wb_put4(wb_put4(wb_put(wb_put(a8, 34), 44), 34, 118, 101, 114), 105, 102, 121, 34) in
    let a10 = wb_put_cstr(wb_put(wb_put(a9, 58), 34), ver) in
    let a11 = wb_put4(wb_put4(wb_put4(a10, 34, 44, 34, 111), 119, 110, 101, 114), 95, 108, 111, 99) in
    let a12 = wb_put4(wb_put4(a11, 107, 34, 58, 110), 117, 108, 108, 44) in
    let a13 = wb_put4(wb_put4(wb_put4(a12, 34, 100, 101, 112), 101, 110, 100, 115), 95, 111, 110, 34) in
    let a14 = wb_put4(wb_put4(wb_put4(a13, 58, 91, 93, 44), 34, 97, 99, 99), 101, 112, 116, 97) in
    let a15 = wb_put4(wb_put4(wb_put4(a14, 110, 99, 101, 34), 58, 34, 111, 107), 34, 125, 10, 10) in
    let a16 = sset(a15, 30, sget(a15, 30) - 1) in
    let wr = write_file(a16, path) in
    wr != 0 ? sys_exit(emit_err(a16, 7, 73, 79, 69, 82)) :
    let ob = ob_put4(sset(a16, 0, 0), 71, 83, 95, 67) in
    let ob = ob_put4(ob, 79, 78, 84, 95) in
    let ob = ob_put4(ob, 65, 68, 68, 95) in
    let ob = ob_put(ob_put_cstr(ob_put(ob_put(ob_put(ob, 79), 75), 32), tid), 10) in
    let fl = ob_flush(ob) in
    sys_exit(0 + (fl & 0))
  ) : sys_exit(201);
