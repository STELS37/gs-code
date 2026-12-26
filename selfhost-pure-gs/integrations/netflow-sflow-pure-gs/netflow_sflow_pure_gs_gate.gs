// Standalone Pure-GS Zero-Libc RFC 7011 IPFIX, NetFlow v9 & sFlow v5 Guard
// Subsystem: selfhost-pure-gs/integrations/netflow-sflow-pure-gs/netflow_sflow_pure_gs_gate.{gs,elf}
// Compiler: gs_driver_p3.elf --det-compile <src> <out> --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
//
// Zero libc, deterministic, fail-closed. Zero edits to std/.
// Strict single-use linear s:ints passing and pure iterate(...) loops (zero recursion)
// per docs/PURE_GS_LINEAR_INTS_GUIDE.md.

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn put4(s:ints, o:int, a:int, b:int, c:int, d:int) -> ints =
  w(w(w(w(s, o, a), o + 1, b), o + 2, c), o + 3, d);

fn fill_step(s:ints, i:int, off:int, base:int, step:int) -> ints =
  w(s, off + i, (base + i * step) & 255);
fn fill_seq(s:ints, off:int, n:int, base:int, step:int) -> ints =
  iterate(fill_step, n, s, off, base, step);

fn write_be16(s:ints, o:int, v:int) -> ints =
  w(w(s, o, (v >> 8) & 255), o + 1, v & 255);
fn read_be16(s:ints, o:int) -> int =
  ((r(s, o) & 255) << 8) | (r(s, o + 1) & 255);

fn write_be32(s:ints, o:int, v:int) -> ints =
  put4(s, o, (v >> 24) & 255, (v >> 16) & 255, (v >> 8) & 255, v & 255);
fn read_be32(s:ints, o:int) -> int =
  ((r(s, o) & 255) << 24) | ((r(s, o + 1) & 255) << 16) | ((r(s, o + 2) & 255) << 8) | (r(s, o + 3) & 255);

fn set_res(s:ints, ok:int, err:int, aux:int, out_len:int) -> ints =
  put4(s, 4096, ok, err, aux, out_len);

fn __l_rec_write(s:ints, idx:int, ok:int, passed:int, total:int, prev_fail:int, g1:int, g2:int, g3:int) -> ints =
  w(w(w(w(w(w(w(s, 7944 + (idx - 1), ok), 7937, passed + ok), 7938, total + 1),
    7939, (ok == 0 && prev_fail == 0) ? idx : prev_fail),
    7940, (idx <= 16 && ok == 0) ? 0 : g1),
    7941, (idx > 16 && idx <= 28 && ok == 0) ? 0 : g2),
    7942, (idx > 28 && ok == 0) ? 0 : g3);

fn rec(s:ints, idx:int, ok:int) -> ints =
  __l_rec_write(s, idx, ok, r(s, 7937), r(s, 7938), r(s, 7939), r(s, 7940), r(s, 7941), r(s, 7942));

fn rec_res(s:ints, idx:int, exp_ok:int) -> ints =
  rec(s, idx, r(s, 4096) == exp_ok ? 1 : 0);

// Loop state slots:
// 4200: cur_off
// 4201: end_off
// 4202: ok_flag (1=running, 0=stopped-err, 2=done-ok)
// 4203: err_code
// 4204: sets_seen
// 4205: records_seen
// 4206: max_ts

fn __l_fail_loop(s:ints, err:int) -> ints =
  w(w(s, 4202, 0), 4203, err);

// === IPFIX (RFC 7011) Template / Options Template field validation ===
// Each field is 4 bytes, or 8 bytes if enterprise bit (0x8000) is set.
fn __l_ipfix_fld_step(s:ints, _i:int, fld_end:int) -> ints =
  r(s, 4202) != 1 ? s :
    (let o = r(s, 4200) in
     let f_id = read_be16(s, o) in
     let f_len = read_be16(s, o + 2) in
     let step = (f_id & 32768) != 0 ? 8 : 4 in
     (o + step > fld_end || f_len == 0) ? __l_fail_loop(s, 17) : w(s, 4200, o + step));

fn __l_ipfix_tpl_fields(s:ints, o:int, set_end:int, f_cnt:int) -> ints =
  (f_cnt <= 0 || f_cnt > 64 || (o + f_cnt * 4) > set_end) ? __l_fail_loop(s, 16) :
    iterate(__l_ipfix_fld_step, f_cnt, w(s, 4200, o), set_end);

fn __l_ipfix_tpl_set(s:ints, body_off:int, set_end:int) -> ints =
  (body_off + 4 > set_end) ? __l_fail_loop(s, 15) :
    (let tid = read_be16(s, body_off) in
     let f_cnt = read_be16(s, body_off + 2) in
     tid < 256 ? __l_fail_loop(s, 15) :
       __l_ipfix_tpl_fields(s, body_off + 4, set_end, f_cnt));

fn __l_ipfix_opt_set(s:ints, body_off:int, set_end:int) -> ints =
  (body_off + 6 > set_end) ? __l_fail_loop(s, 15) :
    (let tid = read_be16(s, body_off) in
     let f_cnt = read_be16(s, body_off + 2) in
     let sc_cnt = read_be16(s, body_off + 4) in
     (tid < 256 || sc_cnt <= 0 || sc_cnt > f_cnt) ? __l_fail_loop(s, 18) :
       __l_ipfix_tpl_fields(s, body_off + 6, set_end, f_cnt));

fn __l_ipfix_set_dispatch(s:ints, o:int, set_id:int, set_len:int, end_off:int, sets_seen:int) -> ints =
  let set_end = o + set_len in
  let s1 = (set_id == 2) ? __l_ipfix_tpl_set(s, o + 4, set_end) :
           ((set_id == 3) ? __l_ipfix_opt_set(s, o + 4, set_end) : s) in
  r(s1, 4202) == 0 ? s1 :
    w(w(s1, 4200, set_end), 4204, sets_seen + 1);

fn __l_ipfix_set_check(s:ints, o:int, end_off:int) -> ints =
  o == end_off ? w(s, 4202, 2) :
    ((o + 4) > end_off ? __l_fail_loop(s, 14) :
      (let set_id = read_be16(s, o) in
       let set_len = read_be16(s, o + 2) in
       (set_len < 4 || set_len > (end_off - o)) ? __l_fail_loop(s, 13) :
         ((set_id != 2 && set_id != 3 && set_id < 256) ? __l_fail_loop(s, 12) :
           __l_ipfix_set_dispatch(s, o, set_id, set_len, end_off, r(s, 4204)))));

fn ipfix_set_step(s:ints, _i:int) -> ints =
  r(s, 4202) != 1 ? s : __l_ipfix_set_check(s, r(s, 4200), r(s, 4201));

fn __l_ipfix_fin(s:ints) -> ints =
  (r(s, 4202) == 2 && r(s, 4204) >= 1) ? set_res(s, 1, 0, r(s, 4204), r(s, 4201)) :
    (r(s, 4202) == 0 ? set_res(s, 0, r(s, 4203), r(s, 4200), 0) :
      set_res(s, 0, 19, r(s, 4204), 0));

fn parse_ipfix(s:ints, off:int, len:int, max_ts:int) -> ints =
  len < 16 ? set_res(s, 0, 11, len, 0) :
    (read_be16(s, off) != 10 ? set_res(s, 0, 11, read_be16(s, off), 0) :
      (read_be16(s, off + 2) != len ? set_res(s, 0, 11, read_be16(s, off + 2), 0) :
        ((read_be32(s, off + 4) <= 0 || read_be32(s, off + 4) > max_ts) ? set_res(s, 0, 11, read_be32(s, off + 4), 0) :
          __l_ipfix_fin(iterate(ipfix_set_step, 16, put4(w(s, 4204, 0), 4200, off + 16, off + len, 1, 0))))));

// === NetFlow v9 (RFC 3954) parser ===
fn __l_nf9_tpl_set(s:ints, body_off:int, set_end:int) -> ints =
  (body_off + 4 > set_end) ? __l_fail_loop(s, 25) :
    (let tid = read_be16(s, body_off) in
     let f_cnt = read_be16(s, body_off + 2) in
     (tid < 256 || f_cnt <= 0 || f_cnt > 64 || (body_off + 4 + f_cnt * 4) > set_end) ? __l_fail_loop(s, 26) : s);

fn __l_nf9_set_dispatch(s:ints, o:int, fs_id:int, fs_len:int, sets_seen:int) -> ints =
  let set_end = o + fs_len in
  let s1 = (fs_id == 0) ? __l_nf9_tpl_set(s, o + 4, set_end) : s in
  r(s1, 4202) == 0 ? s1 :
    w(w(s1, 4200, set_end), 4204, sets_seen + 1);

fn __l_nf9_set_check(s:ints, o:int, end_off:int) -> ints =
  o == end_off ? w(s, 4202, 2) :
    ((o + 4) > end_off ? __l_fail_loop(s, 24) :
      (let fs_id = read_be16(s, o) in
       let fs_len = read_be16(s, o + 2) in
       (fs_len < 4 || fs_len > (end_off - o)) ? __l_fail_loop(s, 23) :
         ((fs_id != 0 && fs_id != 1 && fs_id < 256) ? __l_fail_loop(s, 22) :
           __l_nf9_set_dispatch(s, o, fs_id, fs_len, r(s, 4204)))));

fn nf9_set_step(s:ints, _i:int) -> ints =
  r(s, 4202) != 1 ? s : __l_nf9_set_check(s, r(s, 4200), r(s, 4201));

fn __l_nf9_fin(s:ints) -> ints =
  (r(s, 4202) == 2 && r(s, 4204) >= 1) ? set_res(s, 1, 0, r(s, 4204), r(s, 4201)) :
    (r(s, 4202) == 0 ? set_res(s, 0, r(s, 4203), r(s, 4200), 0) :
      set_res(s, 0, 29, r(s, 4204), 0));

fn parse_nf9(s:ints, off:int, len:int, max_ts:int) -> ints =
  len < 20 ? set_res(s, 0, 21, len, 0) :
    (read_be16(s, off) != 9 ? set_res(s, 0, 21, read_be16(s, off), 0) :
      ((read_be16(s, off + 2) <= 0 || read_be16(s, off + 2) > 1024) ? set_res(s, 0, 21, read_be16(s, off + 2), 0) :
        ((read_be32(s, off + 8) <= 0 || read_be32(s, off + 8) > max_ts) ? set_res(s, 0, 21, read_be32(s, off + 8), 0) :
          __l_nf9_fin(iterate(nf9_set_step, 16, put4(w(s, 4204, 0), 4200, off + 20, off + len, 1, 0))))));

// === sFlow v5 datagram parser ===
fn __l_sflow_sample_check(s:ints, o:int, end_off:int) -> ints =
  (o + 8) > end_off ? __l_fail_loop(s, 34) :
    (let fmt = read_be32(s, o) in
     let slen = read_be32(s, o + 4) in
     (fmt == 0 || slen < 4 || slen > 1400 || (o + 8 + slen) > end_off) ? __l_fail_loop(s, 35) :
       w(w(s, 4200, o + 8 + slen), 4204, r(s, 4204) + 1));

fn sflow_sample_step(s:ints, _i:int) -> ints =
  r(s, 4202) != 1 ? s : __l_sflow_sample_check(s, r(s, 4200), r(s, 4201));

fn __l_sflow_fin(s:ints, expected_n:int) -> ints =
  (r(s, 4202) == 1 && r(s, 4204) == expected_n && r(s, 4200) == r(s, 4201)) ?
    set_res(s, 1, 0, expected_n, r(s, 4201)) :
    (r(s, 4202) == 0 ? set_res(s, 0, r(s, 4203), r(s, 4200), 0) :
      set_res(s, 0, 36, r(s, 4200), 0));

fn __l_sflow_after_addr(s:ints, base:int, end_off:int) -> ints =
  (base + 16) > end_off ? set_res(s, 0, 31, base, 0) :
    (let sub_id = read_be32(s, base) in
     let uptime = read_be32(s, base + 8) in
     let n_samp = read_be32(s, base + 12) in
     (sub_id < 0 || sub_id > 268435455 || uptime <= 0 || n_samp <= 0 || n_samp > 64) ?
       set_res(s, 0, 33, n_samp, 0) :
       __l_sflow_fin(iterate(sflow_sample_step, n_samp, put4(w(s, 4204, 0), 4200, base + 16, end_off, 1, 0)), n_samp));

fn parse_sflow(s:ints, off:int, len:int) -> ints =
  len < 28 ? set_res(s, 0, 31, len, 0) :
    (read_be32(s, off) != 5 ? set_res(s, 0, 31, read_be32(s, off), 0) :
      (read_be32(s, off + 4) == 1 ? __l_sflow_after_addr(s, off + 12, off + len) :
        (read_be32(s, off + 4) == 2 ? __l_sflow_after_addr(s, off + 24, off + len) :
          set_res(s, 0, 32, read_be32(s, off + 4), 0))));

// === Fixture builders ===
fn build_ipfix_hdr(s:ints, o:int, ver:int, total_len:int, ts:int) -> ints =
  write_be32(write_be32(write_be32(write_be16(write_be16(s, o, ver), o + 2, total_len), o + 4, ts), o + 8, 42), o + 12, 7);

fn build_ipfix_tpl(s:ints, o:int, set_id:int, set_len:int, tid:int, f_cnt:int, f1_id:int, f1_len:int) -> ints =
  let s0 = write_be16(write_be16(s, o, set_id), o + 2, set_len) in
  let s1 = write_be16(write_be16(s0, o + 4, tid), o + 6, f_cnt) in
  write_be16(write_be16(s1, o + 8, f1_id), o + 10, f1_len);

fn build_ipfix_opt(s:ints, o:int, set_len:int, tid:int, f_cnt:int, sc_cnt:int) -> ints =
  let s0 = write_be16(write_be16(s, o, 3), o + 2, set_len) in
  let s1 = write_be16(write_be16(write_be16(s0, o + 4, tid), o + 6, f_cnt), o + 8, sc_cnt) in
  let s2 = write_be16(write_be16(s1, o + 10, 148), o + 12, 8) in
  write_be16(write_be16(s2, o + 14, 210), o + 16, 4);

fn build_ipfix_data(s:ints, o:int, set_id:int, set_len:int) -> ints =
  fill_seq(write_be16(write_be16(s, o, set_id), o + 2, set_len), o + 4, set_len - 4, 33, 5);

fn build_nf9_hdr(s:ints, o:int, ver:int, cnt:int, ts:int) -> ints =
  write_be32(write_be32(write_be32(write_be32(write_be16(write_be16(s, o, ver), o + 2, cnt), o + 4, 1234), o + 8, ts), o + 12, 99), o + 16, 1);

fn build_sflow_hdr(s:ints, o:int, ver:int, atype:int, sub_id:int, uptime:int, n_samp:int) -> ints =
  let addr_len = atype == 2 ? 16 : 4 in
  let s0 = write_be32(write_be32(s, o, ver), o + 4, atype) in
  let s1 = fill_seq(s0, o + 8, addr_len, 192, 1) in
  let b = o + 8 + addr_len in
  write_be32(write_be32(write_be32(write_be32(s1, b, sub_id), b + 4, 11), b + 8, uptime), b + 12, n_samp);

fn build_sflow_sample(s:ints, o:int, fmt:int, slen:int) -> ints =
  fill_seq(write_be32(write_be32(s, o, fmt), o + 4, slen), o + 8, slen > 200 ? 0 : slen, 65, 3);

// === Group 1: IPFIX RFC 7011 (checks 1..16) ===
fn run_g1_a(s:ints) -> ints =
  // 1: Valid IPFIX Template Set (16 + 12 = 28)
  let s1 = rec_res(parse_ipfix(build_ipfix_tpl(build_ipfix_hdr(s, 256, 10, 28, 1700000500), 272, 2, 12, 256, 1, 8, 4), 256, 28, 1700000900), 1, 1) in
  // 2: Valid IPFIX Template + Data Set (16 + 12 + 12 = 40)
  let s2 = rec_res(parse_ipfix(build_ipfix_data(build_ipfix_tpl(build_ipfix_hdr(s1, 256, 10, 40, 1700000500), 272, 2, 12, 256, 1, 8, 4), 284, 256, 12), 256, 40, 1700000900), 2, 1) in
  // 3: Valid IPFIX Enterprise Field (0x8001, 8-byte specifier -> 16 + 16 = 32)
  let s3 = rec_res(parse_ipfix(write_be32(build_ipfix_tpl(build_ipfix_hdr(s2, 256, 10, 32, 1700000500), 272, 2, 16, 256, 1, 32769, 4), 284, 44947), 256, 32, 1700000900), 3, 1) in
  // 4: Valid IPFIX Options Template Set (16 + 18 = 34)
  let s4 = rec_res(parse_ipfix(build_ipfix_opt(build_ipfix_hdr(s3, 256, 10, 34, 1700000500), 272, 18, 257, 2, 1), 256, 34, 1700000900), 4, 1) in
  // 5: Reject wrong version (9)
  let s5 = rec_res(parse_ipfix(build_ipfix_tpl(build_ipfix_hdr(s4, 256, 9, 28, 1700000500), 272, 2, 12, 256, 1, 8, 4), 256, 28, 1700000900), 5, 0) in
  // 6: Reject truncated header (15 bytes)
  let s6 = rec_res(parse_ipfix(build_ipfix_hdr(s5, 256, 10, 15, 1700000500), 256, 15, 1700000900), 6, 0) in
  // 7: Reject header length mismatch (hdr=30, buf=28)
  let s7 = rec_res(parse_ipfix(build_ipfix_tpl(build_ipfix_hdr(s6, 256, 10, 30, 1700000500), 272, 2, 12, 256, 1, 8, 4), 256, 28, 1700000900), 7, 0) in
  // 8: Reject zero-length Set infinite-loop attack
  rec_res(parse_ipfix(build_ipfix_tpl(build_ipfix_hdr(s7, 256, 10, 28, 1700000500), 272, 2, 0, 256, 1, 8, 4), 256, 28, 1700000900), 8, 0);

fn run_g1_b(s:ints) -> ints =
  // 9: Reject Set length < 4 (len=3)
  let s1 = rec_res(parse_ipfix(build_ipfix_tpl(build_ipfix_hdr(s, 256, 10, 28, 1700000500), 272, 2, 3, 256, 1, 8, 4), 256, 28, 1700000900), 9, 0) in
  // 10: Reject Set length > remaining (len=20, rem=12)
  let s2 = rec_res(parse_ipfix(build_ipfix_tpl(build_ipfix_hdr(s1, 256, 10, 28, 1700000500), 272, 2, 20, 256, 1, 8, 4), 256, 28, 1700000900), 10, 0) in
  // 11: Reject reserved Set ID (id=4)
  let s3 = rec_res(parse_ipfix(build_ipfix_data(build_ipfix_hdr(s2, 256, 10, 28, 1700000500), 272, 4, 12), 256, 28, 1700000900), 11, 0) in
  // 12: Reject template_id < 256 (id=100)
  let s4 = rec_res(parse_ipfix(build_ipfix_tpl(build_ipfix_hdr(s3, 256, 10, 28, 1700000500), 272, 2, 12, 100, 1, 8, 4), 256, 28, 1700000900), 12, 0) in
  // 13: Reject field_count overflow (f_cnt=10 in 12B set)
  let s5 = rec_res(parse_ipfix(build_ipfix_tpl(build_ipfix_hdr(s4, 256, 10, 28, 1700000500), 272, 2, 12, 256, 10, 8, 4), 256, 28, 1700000900), 13, 0) in
  // 14: Reject enterprise field missing 4B enterprise number
  let s6 = rec_res(parse_ipfix(build_ipfix_tpl(build_ipfix_hdr(s5, 256, 10, 28, 1700000500), 272, 2, 12, 256, 1, 32769, 4), 256, 28, 1700000900), 14, 0) in
  // 15: Reject Options Template scope_count > field_count
  let s7 = rec_res(parse_ipfix(build_ipfix_opt(build_ipfix_hdr(s6, 256, 10, 34, 1700000500), 272, 18, 257, 2, 3), 256, 34, 1700000900), 15, 0) in
  // 16: Reject future export_time
  rec_res(parse_ipfix(build_ipfix_tpl(build_ipfix_hdr(s7, 256, 10, 28, 1700001000), 272, 2, 12, 256, 1, 8, 4), 256, 28, 1700000900), 16, 0);

// === Group 2: NetFlow v9 (checks 17..28) ===
fn run_g2_a(s:ints) -> ints =
  // 17: Valid NetFlow v9 Template FlowSet (id=0, 20 + 12 = 32)
  let s1 = rec_res(parse_nf9(build_ipfix_tpl(build_nf9_hdr(s, 256, 9, 1, 1700000500), 276, 0, 12, 256, 1, 8, 4), 256, 32, 1700000900), 17, 1) in
  // 18: Valid NetFlow v9 Template + Data FlowSet (20 + 12 + 12 = 44)
  let s2 = rec_res(parse_nf9(build_ipfix_data(build_ipfix_tpl(build_nf9_hdr(s1, 256, 9, 2, 1700000500), 276, 0, 12, 256, 1, 8, 4), 288, 256, 12), 256, 44, 1700000900), 18, 1) in
  // 19: Valid NetFlow v9 Options Template FlowSet (id=1, 20 + 12 = 32)
  let s3 = rec_res(parse_nf9(build_ipfix_data(build_nf9_hdr(s2, 256, 9, 1, 1700000500), 276, 1, 12), 256, 32, 1700000900), 19, 1) in
  // 20: Reject wrong version (10)
  let s4 = rec_res(parse_nf9(build_ipfix_tpl(build_nf9_hdr(s3, 256, 10, 1, 1700000500), 276, 0, 12, 256, 1, 8, 4), 256, 32, 1700000900), 20, 0) in
  // 21: Reject truncated header (19 bytes)
  let s5 = rec_res(parse_nf9(build_nf9_hdr(s4, 256, 9, 1, 1700000500), 256, 19, 1700000900), 21, 0) in
  // 22: Reject count == 0
  rec_res(parse_nf9(build_ipfix_tpl(build_nf9_hdr(s5, 256, 9, 0, 1700000500), 276, 0, 12, 256, 1, 8, 4), 256, 32, 1700000900), 22, 0);

fn run_g2_b(s:ints) -> ints =
  // 23: Reject count > 1024
  let s1 = rec_res(parse_nf9(build_ipfix_tpl(build_nf9_hdr(s, 256, 9, 2000, 1700000500), 276, 0, 12, 256, 1, 8, 4), 256, 32, 1700000900), 23, 0) in
  // 24: Reject zero-length FlowSet
  let s2 = rec_res(parse_nf9(build_ipfix_tpl(build_nf9_hdr(s1, 256, 9, 1, 1700000500), 276, 0, 0, 256, 1, 8, 4), 256, 32, 1700000900), 24, 0) in
  // 25: Reject reserved FlowSet ID (id=5)
  let s3 = rec_res(parse_nf9(build_ipfix_data(build_nf9_hdr(s2, 256, 9, 1, 1700000500), 276, 5, 12), 256, 32, 1700000900), 25, 0) in
  // 26: Reject FlowSet len > remaining
  let s4 = rec_res(parse_nf9(build_ipfix_tpl(build_nf9_hdr(s3, 256, 9, 1, 1700000500), 276, 0, 24, 256, 1, 8, 4), 256, 32, 1700000900), 26, 0) in
  // 27: Reject NetFlow v9 field_count overflow
  let s5 = rec_res(parse_nf9(build_ipfix_tpl(build_nf9_hdr(s4, 256, 9, 1, 1700000500), 276, 0, 12, 256, 5, 8, 4), 256, 32, 1700000900), 27, 0) in
  // 28: Reject future unix_secs
  rec_res(parse_nf9(build_ipfix_tpl(build_nf9_hdr(s5, 256, 9, 1, 1700001000), 276, 0, 12, 256, 1, 8, 4), 256, 32, 1700000900), 28, 0);

// === Group 3: sFlow v5 (checks 29..42) ===
fn run_g3_a(s:ints) -> ints =
  // 29: Valid sFlow v5 IPv4 1 sample (28 + 8 + 16 = 52)
  let s1 = rec_res(parse_sflow(build_sflow_sample(build_sflow_hdr(s, 256, 5, 1, 0, 1000, 1), 284, 1, 16), 256, 52), 29, 1) in
  // 30: Valid sFlow v5 IPv6 1 sample (40 + 8 + 16 = 64)
  let s2 = rec_res(parse_sflow(build_sflow_sample(build_sflow_hdr(s1, 256, 5, 2, 1, 2000, 1), 296, 2, 16), 256, 64), 30, 1) in
  // 31: Valid sFlow v5 IPv4 2 samples (28 + 24 + 20 = 72)
  let s3 = rec_res(parse_sflow(build_sflow_sample(build_sflow_sample(build_sflow_hdr(s2, 256, 5, 1, 3, 5000, 2), 284, 1, 16), 308, 2, 12), 256, 72), 31, 1) in
  // 32: Reject wrong version (4)
  let s4 = rec_res(parse_sflow(build_sflow_sample(build_sflow_hdr(s3, 256, 4, 1, 0, 1000, 1), 284, 1, 16), 256, 52), 32, 0) in
  // 33: Reject invalid agent_addr_type (3)
  let s5 = rec_res(parse_sflow(build_sflow_sample(build_sflow_hdr(s4, 256, 5, 3, 0, 1000, 1), 284, 1, 16), 256, 52), 33, 0) in
  // 34: Reject truncated header (27 bytes)
  let s6 = rec_res(parse_sflow(build_sflow_hdr(s5, 256, 5, 1, 0, 1000, 1), 256, 27), 34, 0) in
  // 35: Reject num_samples == 0
  rec_res(parse_sflow(build_sflow_hdr(s6, 256, 5, 1, 0, 1000, 0), 256, 28), 35, 0);

fn run_g3_b(s:ints) -> ints =
  // 36: Reject num_samples > 64
  let s1 = rec_res(parse_sflow(build_sflow_hdr(s, 256, 5, 1, 0, 1000, 65), 256, 28), 36, 0) in
  // 37: Reject zero uptime
  let s2 = rec_res(parse_sflow(build_sflow_sample(build_sflow_hdr(s1, 256, 5, 1, 0, 0, 1), 284, 1, 16), 256, 52), 37, 0) in
  // 38: Reject zero sample_len
  let s3 = rec_res(parse_sflow(build_sflow_sample(build_sflow_hdr(s2, 256, 5, 1, 0, 1000, 1), 284, 1, 0), 256, 36), 38, 0) in
  // 39: Reject oversized sample_len (> 1400)
  let s4 = rec_res(parse_sflow(build_sflow_sample(build_sflow_hdr(s3, 256, 5, 1, 0, 1000, 1), 284, 1, 1500), 256, 52), 39, 0) in
  // 40: Reject truncated sample body (buf_len=48 < 52)
  let s5 = rec_res(parse_sflow(build_sflow_sample(build_sflow_hdr(s4, 256, 5, 1, 0, 1000, 1), 284, 1, 16), 256, 48), 40, 0) in
  // 41: Reject trailing byte after last sample (buf_len=53 > 52)
  let s6 = rec_res(parse_sflow(build_sflow_sample(build_sflow_hdr(s5, 256, 5, 1, 0, 1000, 1), 284, 1, 16), 256, 53), 41, 0) in
  // 42: Reject zero sample format (fmt=0)
  rec_res(parse_sflow(build_sflow_sample(build_sflow_hdr(s6, 256, 5, 1, 0, 1000, 1), 284, 0, 16), 256, 52), 42, 0);

fn finalize(s:ints) -> ints =
  let overall = (r(s, 7937) == 42 && r(s, 7938) == 42) ? 1 : 0 in
  w(w(s, 7936, overall), 7943, 1313231686); // 0x4E465346 ("NFSF")

fn main(s:ints) -> ints =
  let s0 = w(put4(s, 7936, 0, 0, 0, 0), 7940, 1) in
  let s1 = w(w(s0, 7941, 1), 7942, 1) in
  finalize(run_g3_b(run_g3_a(run_g2_b(run_g2_a(run_g1_b(run_g1_a(s1)))))));
