// std/gsd_sock_client.gs — Pure-GS zero-libc persistent gsd socket client helpers &
// batch gs_sym_impact verification aggregator (DET=2/2, zero_libc=1, Master Plan v2.0 Contour 3).

effect(mem) fn gsd_ub(p:int, off:int) -> int = buf_byte(p, off) & 255;
effect(mem) fn gsd_wb(p:int, off:int, v:int) -> int =
  let r = buf_set_byte(p, off, v & 255) in (r >= 0) ? p : p;

effect(mem) fn gsd_zero_step(p:int, i:int, n:int) -> int =
  i >= n ? p : gsd_wb(p, i, 0);

effect(mem) fn gsd_copy_step(dst:int, i:int, src:int) -> int =
  gsd_wb(dst, i, gsd_ub(src, i));

fn gsd_af_unix() -> int = 1;
fn gsd_af_inet() -> int = 2;
fn gsd_max_sun_path() -> int = 107;
fn gsd_max_rpc_payload() -> int = 4088;

fn gsd_op_context() -> int = 1;
fn gsd_op_hole() -> int = 2;
fn gsd_op_eval() -> int = 3;
fn gsd_op_batch_impact() -> int = 4;

effect(mem) fn gsd_build_sockaddr_un(buf:int, path_ptr:int, path_len:int) -> int =
  (path_len < 1 || path_len > gsd_max_sun_path()) ? (0 - 1) :
  let z = iterate(gsd_zero_step, 110, buf, 110) in
  let h0 = gsd_wb(z, 0, gsd_af_unix()) in
  let h1 = gsd_wb(h0, 1, 0) in
  let dst = h1 + 2 in
  let c = iterate(gsd_copy_step, path_len, dst, path_ptr) in
  let nul = gsd_wb(c, path_len, 0) in
  (nul >= 0) ? 110 : 110;

effect(mem) fn gsd_build_sockaddr_in_lo(buf:int, port:int) -> int =
  (port < 1 || port > 65535) ? (0 - 1) :
  let z = iterate(gsd_zero_step, 16, buf, 16) in
  let p0 = gsd_wb(z, 0, gsd_af_inet()) in
  let p1 = gsd_wb(p0, 1, 0) in
  let p2 = gsd_wb(p1, 2, (port >> 8) & 255) in
  let p3 = gsd_wb(p2, 3, port & 255) in
  let p4 = gsd_wb(p3, 4, 127) in
  let p5 = gsd_wb(p4, 5, 0) in
  let p6 = gsd_wb(p5, 6, 0) in
  let p7 = gsd_wb(p6, 7, 1) in
  (p7 >= 0) ? 16 : 16;

effect(mem) fn gsd_encode_rpc_frame(out:int, op_id:int, payload_ptr:int, payload_len:int) -> int =
  (op_id < 1 || op_id > 4) ? (0 - 1) :
  (payload_len < 0 || payload_len > gsd_max_rpc_payload()) ? (0 - 2) :
  let f0 = gsd_wb(out, 0, 71) in
  let f1 = gsd_wb(f0, 1, 83) in
  let f2 = gsd_wb(f1, 2, 68) in
  let f3 = gsd_wb(f2, 3, 49) in
  let f4 = gsd_wb(f3, 4, op_id) in
  let f5 = gsd_wb(f4, 5, 0) in
  let f6 = gsd_wb(f5, 6, (payload_len >> 8) & 255) in
  let f7 = gsd_wb(f6, 7, payload_len & 255) in
  let c = payload_len == 0 ? f7 : iterate(gsd_copy_step, payload_len, f7 + 8, payload_ptr) in
  (c >= 0) ? (8 + payload_len) : (8 + payload_len);

fn gsd_classify_dial_err(ret:int) -> int =
  ret >= 0 ? 0 :
  (ret == (0 - 2) || ret == (0 - 111)) ? 1 :
  (ret == (0 - 1) || ret == (0 - 13)) ? 2 :
  (ret == (0 - 22) || ret == (0 - 36)) ? 3 : (0 - 1);

effect(mem) fn gsd_agg_step(acc:int, i:int, codes_buf:int) -> int =
  let c = gsd_ub(codes_buf, i) in
  let passed = (acc >> 16) & 65535 in
  let failed = (acc >> 32) & 65535 in
  let total = acc & 65535 in
  c == 0 ? ((failed << 32) | ((passed + 1) << 16) | (total + 1)) :
           (((failed + 1) << 32) | (passed << 16) | (total + 1));

effect(mem) fn gsd_batch_impact_aggregate(codes_buf:int, count:int) -> int =
  (count < 0 || count > 256) ? (0 - 1) :
  iterate(gsd_agg_step, count, 0, codes_buf);

effect(mem) fn gsd_fill_test_path(p:int) -> int =
  let p0 = gsd_wb(p, 0, 47) in
  let p1 = gsd_wb(p0, 1, 116) in
  let p2 = gsd_wb(p1, 2, 109) in
  let p3 = gsd_wb(p2, 3, 112) in
  let p4 = gsd_wb(p3, 4, 47) in
  let p5 = gsd_wb(p4, 5, 103) in
  let p6 = gsd_wb(p5, 6, 115) in
  let p7 = gsd_wb(p6, 7, 100) in
  let p8 = gsd_wb(p7, 8, 46) in
  let p9 = gsd_wb(p8, 9, 115) in
  let p10 = gsd_wb(p9, 10, 111) in
  let p11 = gsd_wb(p10, 11, 99) in
  gsd_wb(p11, 12, 107);

effect(mem) fn main(argc_dummy:int) -> int =
  let mem = sys_mmap_rw(8192) in
  let sun_buf = mem + (argc_dummy & 0) in
  let path_buf = mem + 256 in
  let sin_buf = mem + 512 in
  let frame_buf = mem + 1024 in
  let codes_buf = mem + 6144 in
  let pf = gsd_fill_test_path(path_buf) in
  let r1 = gsd_build_sockaddr_un(sun_buf, pf, 13) in
  (r1 != 110 || gsd_ub(sun_buf, 0) != 1 || gsd_ub(sun_buf, 2) != 47 || gsd_ub(sun_buf, 14) != 107 || gsd_ub(sun_buf, 15) != 0) ? 1 :
  (gsd_build_sockaddr_un(sun_buf, pf, 0) >= 0 || gsd_build_sockaddr_un(sun_buf, pf, 108) >= 0) ? 2 :
  let r3 = gsd_build_sockaddr_in_lo(sin_buf, 7432) in
  (r3 != 16 || gsd_ub(sin_buf, 0) != 2 || gsd_ub(sin_buf, 2) != 29 || gsd_ub(sin_buf, 3) != 8 || gsd_ub(sin_buf, 4) != 127 || gsd_ub(sin_buf, 7) != 1) ? 3 :
  (gsd_build_sockaddr_in_lo(sin_buf, 0) >= 0 || gsd_build_sockaddr_in_lo(sin_buf, 65536) >= 0) ? 4 :
  let r5 = gsd_encode_rpc_frame(frame_buf, gsd_op_context(), pf, 13) in
  (r5 != 21 || gsd_ub(frame_buf, 0) != 71 || gsd_ub(frame_buf, 3) != 49 || gsd_ub(frame_buf, 4) != 1 || gsd_ub(frame_buf, 7) != 13) ? 5 :
  (gsd_encode_rpc_frame(frame_buf, 0, pf, 4) >= 0 || gsd_encode_rpc_frame(frame_buf, 5, pf, 4) >= 0 || gsd_encode_rpc_frame(frame_buf, 1, pf, 4089) >= 0) ? 6 :
  (gsd_classify_dial_err(0) != 0 || gsd_classify_dial_err(0 - 111) != 1 || gsd_classify_dial_err(0 - 2) != 1 || gsd_classify_dial_err(0 - 13) != 2 || gsd_classify_dial_err(0 - 36) != 3) ? 7 :
  let a0 = gsd_wb(codes_buf, 0, 0) in
  let a1 = gsd_wb(a0, 1, 0) in
  let a2 = gsd_wb(a1, 2, 0) in
  let agg_ok = gsd_batch_impact_aggregate(a2, 3) in
  let ok_tot = agg_ok & 65535 in
  let ok_pass = (agg_ok >> 16) & 65535 in
  let ok_fail = (agg_ok >> 32) & 65535 in
  (ok_tot != 3 || ok_pass != 3 || ok_fail != 0) ? 8 :
  let b1 = gsd_wb(a2, 1, 1) in
  let agg_fail = gsd_batch_impact_aggregate(b1, 3) in
  let f_pass = (agg_fail >> 16) & 65535 in
  let f_fail = (agg_fail >> 32) & 65535 in
  (f_pass != 2 || f_fail != 1) ? 9 :
  (gsd_batch_impact_aggregate(b1, 257) >= 0 || gsd_batch_impact_aggregate(b1, 0 - 1) >= 0) ? 10 : 0;
