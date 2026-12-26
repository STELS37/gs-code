fn qpack_static_status_num(idx:int) -> int =
  idx == 24 ? 103 :
  idx == 25 ? 200 :
  idx == 26 ? 304 :
  idx == 27 ? 404 :
  idx == 28 ? 503 :
  idx == 63 ? 100 :
  idx == 64 ? 204 :
  idx == 65 ? 206 :
  idx == 66 ? 302 :
  idx == 67 ? 400 :
  idx == 68 ? 403 :
  idx == 69 ? 421 :
  idx == 70 ? 425 :
  idx == 71 ? 500 : -1;

fn qpack_enc_prefix(s:ints, off:int, ric:int, sign:int, delta_base:int) -> ints =
  let s1 = qpack_int_enc(s, off, 8, 0, ric) in
  r(s1, 5120) != 0 ? s1 :
  let c1 = r(s1, 5122) in
  let flags = (sign & 1) << 7 in
  let s2 = qpack_int_enc(s1, off + c1, 7, flags, delta_base) in
  r(s2, 5120) != 0 ? s2 :
  w(s2, 5122, c1 + r(s2, 5122));

fn qpack_dec_prefix(s:ints, off:int, limit:int, dyn_enabled:int) -> ints =
  let s1 = qpack_int_dec(s, off, limit, 8) in
  r(s1, 5120) != 0 ? s1 :
  let ric = r(s1, 5121) in
  let c1 = r(s1, 5122) in
  let cur = off + c1 in
  cur >= limit ? w(s1, 5120, 1) :
  let sign = (r(s1, cur) & 128) != 0 ? 1 : 0 in
  let s2 = qpack_int_dec(s1, cur, limit, 7) in
  r(s2, 5120) != 0 ? s2 :
  let db = r(s2, 5121) in
  let c2 = r(s2, 5122) in
  let s3 = w(w(w(w(s2, 5123, ric), 5124, sign), 5125, db), 5122, c1 + c2) in
  dyn_enabled == 0
    ? (ric != 0
        ? w(s3, 5120, 4)
        : (sign != 0) || (db != 0)
            ? w(s3, 5120, 5)
            : w(w(s3, 5126, 0), 5120, 0))
    : (sign == 0
        ? w(w(s3, 5126, ric + db), 5120, 0)
        : (db >= ric
            ? w(s3, 5120, 5)
            : w(w(s3, 5126, ric - db - 1), 5120, 0)));

fn qpack_enc_indexed_static(s:ints, off:int, idx:int) -> ints =
  (idx < 0) || (idx >= 99) ? w(w(s, 5120, 3), 5122, 0) :
  qpack_int_enc(s, off, 6, 192, idx);

fn qpack_enc_lit_name_ref_static(s:ints, off:int, idx:int, val_off:int, val_len:int) -> ints =
  (idx < 0) || (idx >= 99) ? w(w(s, 5120, 3), 5122, 0) :
  let s1 = qpack_int_enc(s, off, 4, 80, idx) in
  r(s1, 5120) != 0 ? s1 :
  let c1 = r(s1, 5122) in
  let s2 = qpack_int_enc(s1, off + c1, 7, 0, val_len) in
  r(s2, 5120) != 0 ? s2 :
  let c2 = r(s2, 5122) in
  let s3 = copy_bytes(s2, val_off, off + c1 + c2, val_len) in
  w(w(s3, 5120, 0), 5122, c1 + c2 + val_len);

fn qpack_enc_lit_no_name_ref(s:ints, off:int, name_off:int, name_len:int, val_off:int, val_len:int) -> ints =
  let s1 = qpack_int_enc(s, off, 3, 32, name_len) in
  r(s1, 5120) != 0 ? s1 :
  let c1 = r(s1, 5122) in
  let s2 = copy_bytes(s1, name_off, off + c1, name_len) in
  let cur = off + c1 + name_len in
  let s3 = qpack_int_enc(s2, cur, 7, 0, val_len) in
  r(s3, 5120) != 0 ? s3 :
  let c2 = r(s3, 5122) in
  let s4 = copy_bytes(s3, val_off, cur + c2, val_len) in
  w(w(s4, 5120, 0), 5122, c1 + name_len + c2 + val_len);

fn parse_dec_digit(s:ints, off:int, idx:int, len:int) -> ints =
  idx >= len ? s :
  r(s, 5387) != 0 ? s :
  let ch = r(s, off + idx) & 255 in
  (ch < 48) || (ch > 57) ? w(s, 5387, 1) :
  w(s, 5386, r(s, 5386) * 10 + (ch - 48));

fn parse_dec_u32(s:ints, off:int, len:int) -> ints =
  (len <= 0 || len > 5) ? w(w(s, 5386, 0), 5387, 1) :
  let s0 = w(w(s, 5386, 0), 5387, 0) in
  parse_dec_digit(parse_dec_digit(parse_dec_digit(parse_dec_digit(parse_dec_digit(s0, off, 0, len), off, 1, len), off, 2, len), off, 3, len), off, 4, len);

fn qpack_dec_idx_static(s:ints, off:int, limit:int, ndst:int, vdst:int, b0:int, dyn_enabled:int) -> ints =
  ((b0 & 64) == 0 && dyn_enabled == 0) ? w(s, 5120, 6) :
  let s1 = qpack_int_dec(s, off, limit, 6) in
  r(s1, 5120) != 0 ? s1 :
  let idx = r(s1, 5121) in
  let cons = r(s1, 5122) in
  let s2 = qpack_static_lookup(s1, idx, ndst, vdst) in
  r(s2, 5120) != 0 ? s2 :
  w(w(w(s2, 5122, cons), 5127, 1), 5133, idx);

fn qpack_dec_lit_ref_static(s:ints, off:int, limit:int, ndst:int, vdst:int, b0:int, dyn_enabled:int) -> ints =
  ((b0 & 16) == 0 && dyn_enabled == 0) ? w(s, 5120, 6) :
  let s1 = qpack_int_dec(s, off, limit, 4) in
  r(s1, 5120) != 0 ? s1 :
  let idx = r(s1, 5121) in
  let c1 = r(s1, 5122) in
  let s2 = qpack_static_lookup(s1, idx, ndst, vdst) in
  r(s2, 5120) != 0 ? s2 :
  let nlen = r(s2, 5129) in
  let cur = off + c1 in
  cur >= limit ? w(s2, 5120, 1) :
  (r(s2, cur) & 128) != 0 ? w(s2, 5120, 7) :
  let s3 = qpack_int_dec(s2, cur, limit, 7) in
  r(s3, 5120) != 0 ? s3 :
  let vlen = r(s3, 5121) in
  let c2 = r(s3, 5122) in
  cur + c2 + vlen > limit ? w(s3, 5120, 1) :
  let s4 = copy_bytes(s3, cur + c2, vdst, vlen) in
  w(w(w(w(w(w(w(w(s4, 5120, 0), 5122, c1 + c2 + vlen), 5127, 2), 5128, ndst), 5129, nlen), 5130, vdst), 5131, vlen), 5133, idx);

fn qpack_dec_lit_no_ref(s:ints, off:int, limit:int, ndst:int, vdst:int, b0:int) -> ints =
  (b0 & 8) != 0 ? w(s, 5120, 7) :
  let s1 = qpack_int_dec(s, off, limit, 3) in
  r(s1, 5120) != 0 ? s1 :
  let nlen = r(s1, 5121) in
  let c1 = r(s1, 5122) in
  off + c1 + nlen >= limit ? w(s1, 5120, 1) :
  let s2 = copy_bytes(s1, off + c1, ndst, nlen) in
  let cur = off + c1 + nlen in
  (r(s2, cur) & 128) != 0 ? w(s2, 5120, 7) :
  let s3 = qpack_int_dec(s2, cur, limit, 7) in
  r(s3, 5120) != 0 ? s3 :
  let vlen = r(s3, 5121) in
  let c2 = r(s3, 5122) in
  cur + c2 + vlen > limit ? w(s3, 5120, 1) :
  let s4 = copy_bytes(s3, cur + c2, vdst, vlen) in
  w(w(w(w(w(w(w(s4, 5120, 0), 5122, c1 + nlen + c2 + vlen), 5127, 3), 5128, ndst), 5129, nlen), 5130, vdst), 5131, vlen);

fn qpack_dec_field_line(s:ints, off:int, limit:int, ndst:int, vdst:int, dyn_enabled:int) -> ints =
  off >= limit ? w(s, 5120, 1) :
  let b0 = r(s, off) & 255 in
  (b0 & 128) != 0 ? qpack_dec_idx_static(s, off, limit, ndst, vdst, b0, dyn_enabled) :
  (b0 & 64) != 0  ? qpack_dec_lit_ref_static(s, off, limit, ndst, vdst, b0, dyn_enabled) :
  (b0 & 32) != 0  ? qpack_dec_lit_no_ref(s, off, limit, ndst, vdst, b0) :
  w(s, 5120, 6);

fn qpack_dec_section_body(s:ints, cur:int, lim:int, dyn_enabled:int) -> ints =
  let s1 = qpack_dec_field_line(s, cur, lim, 4608, 4656, dyn_enabled) in
  r(s1, 5120) != 0 ? w(s1, 5391, 2) :
  let cons = r(s1, 5122) in
  let kind = r(s1, 5127) in
  let idx = r(s1, 5133) in
  let vlen = r(s1, 5131) in
  let s2 = w(w(s1, 5135, cur + cons), 5132, r(s1, 5132) + 1) in
  let st_num = kind == 1 ? qpack_static_status_num(idx) : -1 in
  let s3 = st_num >= 0 ? w(s2, 5136, st_num) : s2 in
  let s4 = (kind == 1 && idx == 46) ? w(s3, 5139, 1) : s3 in
  (kind == 2 && idx == 4)
    ? (let s5 = parse_dec_u32(s4, 4656, vlen) in
       r(s5, 5387) != 0 ? w(w(s5, 5120, 12), 5391, 2) :
       w(w(s5, 5137, 1), 5138, r(s5, 5386)))
    : ((kind == 1 && idx == 4) ? w(w(s4, 5137, 1), 5138, 0) : s4);

fn qpack_dec_section_step(s:ints, i:int, limit_slot:int, dyn_enabled:int) -> ints =
  r(s, 5391) != 0 ? s :
  r(s, 5135) >= r(s, limit_slot) ? w(s, 5391, 1) :
  qpack_dec_section_body(s, r(s, 5135), r(s, limit_slot), dyn_enabled);

fn qpack_dec_section(s:ints, off:int, limit:int, dyn_enabled:int) -> ints =
  let s0 = w(w(w(w(w(w(s, 5132, 0), 5136, 0), 5137, 0), 5138, 0), 5139, 0), 5393, limit) in
  let s1 = qpack_dec_prefix(s0, off, r(s0, 5393), dyn_enabled) in
  r(s1, 5120) != 0 ? s1 :
  let cur = off + r(s1, 5122) in
  let s2 = w(w(s1, 5135, cur), 5391, 0) in
  let s3 = iterate(qpack_dec_section_step, 16, s2, 5393, dyn_enabled) in
  r(s3, 5391) == 2 ? s3 :
  r(s3, 5135) == r(s3, 5393) ? w(s3, 5120, 0) : w(s3, 5120, 1);

// ---------------------------------------------------------------------------
// Part 3: RFC 9114 HTTP/3 Client State Machine
// ---------------------------------------------------------------------------
fn h3_sm_init(s:ints, max_frame_len:int) -> ints =
  w(zero_range(s, 6144, 32), 6158, max_frame_len);

fn h3_is_reserved_h2_frame(ftype:int) -> int =
  (ftype == 2) || (ftype == 3) || (ftype == 5) || (ftype == 6) ? 1 : 0;

fn h3_sm_send_control_settings(s:ints) -> ints =
  r(s, 6144) != 0 ? w(s, 6145, 16) :
  w(w(w(w(s, 6144, 1), 6145, 0), 6146, 1), 6159, r(s, 6159) + 1);

fn h3_sm_recv_peer_settings(s:ints) -> ints =
  w(w(w(s, 6145, 0), 6147, 1), 6159, r(s, 6159) + 1);

fn h3_sm_recv_goaway(s:ints, goaway_id:int) -> ints =
  (goaway_id < 0) || ((goaway_id & 3) != 0)
    ? w(s, 6145, 11)
    : w(w(w(w(s, 6145, 0), 6148, 1), 6149, goaway_id), 6159, r(s, 6159) + 1);

fn h3_sm_send_headers(s:ints, stream_id:int, frame_len:int, fin:int) -> ints =
  r(s, 6146) == 0 ? w(s, 6145, 8) :
  (stream_id < 0) || ((stream_id & 3) != 0) ? w(s, 6145, 15) :
  frame_len > r(s, 6158) ? w(s, 6145, 13) :
  (r(s, 6148) == 1 && stream_id >= r(s, 6149)) ? w(s, 6145, 10) :
  (r(s, 6144) != 1 && r(s, 6144) != 5) ? w(s, 6145, 16) :
  let s1 = w(w(w(w(w(s, 6144, 2), 6145, 0), 6150, stream_id), 6151, fin & 1), 6159, r(s, 6159) + 1) in
  w(w(w(w(w(s1, 6152, 0), 6153, 0), 6154, 0), 6155, 0), 6156, 0);

fn h3_sm_send_data(s:ints, frame_len:int, fin:int) -> ints =
  r(s, 6144) != 2 ? w(s, 6145, 9) :
  frame_len > r(s, 6158) ? w(s, 6145, 13) :
  w(w(w(s, 6145, 0), 6151, r(s, 6151) | (fin & 1)), 6159, r(s, 6159) + 1);

fn h3_sm_recv_frame_type(s:ints, ftype:int, frame_len:int) -> ints =
  h3_is_reserved_h2_frame(ftype) == 1 ? w(s, 6145, 14) :
  frame_len > r(s, 6158) ? w(s, 6145, 13) :
  w(s, 6145, 0);

fn h3_sm_recv_headers(s:ints, frame_len:int, status:int, cl_present:int, cl_val:int, fin:int) -> ints =
  frame_len > r(s, 6158) ? w(s, 6145, 13) :
  r(s, 6144) != 2 ? w(s, 6145, 9) :
  (status < 100 || status > 4695) ? w(s, 6145, 3) :
  let s1 = w(w(w(w(w(s, 6145, 0), 6152, 1), 6153, status), 6154, cl_present & 1), 6155, cl_val) in
  let s2 = w(w(s1, 6157, fin & 1), 6159, r(s1, 6159) + 1) in
  (fin & 1) == 1
    ? (((cl_present & 1) == 1 && cl_val != 0) ? w(s2, 6145, 12) : w(s2, 6144, 5))
    : w(s2, 6144, 3);

fn h3_sm_recv_data(s:ints, frame_len:int, fin:int) -> ints =
  frame_len > r(s, 6158) ? w(s, 6145, 13) :
  (r(s, 6144) != 3 && r(s, 6144) != 4) ? w(s, 6145, 9) :
  let new_bytes = r(s, 6156) + frame_len in
  let cl_p = r(s, 6154) in
  let cl_v = r(s, 6155) in
  (cl_p == 1 && new_bytes > cl_v) ? w(s, 6145, 12) :
  let s1 = w(w(w(s, 6145, 0), 6156, new_bytes), 6159, r(s, 6159) + 1) in
  (fin & 1) == 1
    ? ((cl_p == 1 && new_bytes != cl_v) ? w(s1, 6145, 12) : w(w(s1, 6157, 1), 6144, 5))
    : w(s1, 6144, 4);

// ---------------------------------------------------------------------------
// Test helper
// ---------------------------------------------------------------------------

// === Effect/Seccomp Planner (4f712df7 lattice) ===
// Pure-GS Unified 4f712df7 Effect -> seccomp-BPF Planner (C-FREEZE: zero C).
// Synced with std/proc.gs, std/os-fs.gs, std/tcp_hdr.gs, gs_driver_p3.c, effect_isolation_matrix.gs:
//   EF_TIME=8, EF_FS_RO=16, EF_FS_RW=32, EF_NET_TCP=64, EF_MEM=128, EF_PROC=256 (valid subset of 504).
// Error codes:
//   -101: undeclared syscall requested
//   -102: openat(257) missing O_NOFOLLOW (0x20000) or fs_ro flag violation (mask 0x20643 / 132675)
//   -103: unknown effect bit outside {8,16,32,64,128,256} (valid mask subset of 504)
//   -104: pipe2(293) flag violation outside 0x80800 (526336 = O_CLOEXEC | O_NONBLOCK)
//   -105: socket(41) non-SOCK_STREAM type when flags != 0

fn eff_has(mask: int, bit: int) -> int =
  ((mask & bit) != 0) ? 1 : 0;

fn eff_allowed(mask: int, nr: int) -> int =
  (nr == 60 || nr == 231 || nr == 0 || nr == 1 || nr == 9) ? 1 :
  (nr == 228 ? eff_has(mask, 8) :
  ((nr == 3 || nr == 257) ? (((mask & 48) != 0) ? 1 : 0) :
  ((nr == 41 || nr == 232) ? eff_has(mask, 64) :
  (nr == 11 ? eff_has(mask, 128) :
  ((nr == 58 || nr == 59 || nr == 61 || nr == 293) ? eff_has(mask, 256) : 0)))));

fn eff_bpf_insns_4f712df7(mask: int) -> int =
  let t  = eff_has(mask, 8) in
  let ro = eff_has(mask, 16) in
  let rw = eff_has(mask, 32) in
  let nt = eff_has(mask, 64) in
  let mm = eff_has(mask, 128) in
  let pr = eff_has(mask, 256) in
  let any_rd = (ro == 1 || rw == 1 || nt == 1) ? 1 : 0 in
  let any_wr = (rw == 1 || nt == 1) ? 1 : 0 in
  let any_fs = (ro == 1 || rw == 1) ? 1 : 0 in
  57 + (2 * any_rd) - (3 * any_wr) + (9 * t) + (6 * any_fs) + (12 * nt) + (2 * mm) + (12 * pr);

fn eff_openat_bad(mask: int, flags: int) -> int =
  let ro_only = ((mask & 16) != 0 && (mask & 32) == 0) ? 1 : 0 in
  ((flags & 131072) == 0) ? 1 :
  ((ro_only == 1 && (flags & 132675) != 131072) ? 1 : 0);

fn effect_seccomp_plan(effect_mask: int, req_nr: int, openat_flags: int) -> int =
  (effect_mask < 0 || effect_mask > 504 || (effect_mask & 7) != 0) ? -103 :
  ((req_nr >= 0 && eff_allowed(effect_mask, req_nr) == 0) ? -101 :
  ((req_nr == 257 && eff_openat_bad(effect_mask, openat_flags) == 1) ? -102 :
  ((req_nr == 293 && (openat_flags & (0 - 526337)) != 0) ? -104 :
  ((req_nr == 41 && openat_flags != 0 && (openat_flags % 256) != 1) ? -105 :
  eff_bpf_insns_4f712df7(effect_mask)))));


// ---------------------------------------------------------------------------
// Unified E2E + Fail-Closed Negative + Effect/Seccomp Gate Checks (1..32)
// Disjoint region map:
//   QUIC wire:   0..1023      | QUIC parsed: 1024..1055 | QUIC scratch: 1536..1791
//   H3 parsed:   2048..2079   | H3 wire:     3072..4095
//   QPACK wire:  4096..4607   | QPACK str:   4608..4863 | QPACK parsed: 5120..5151
//   QPACK loop:  5376..5631   | H3 SM state: 6144..6175
//   E2E staging: 7168..7423
//   Summary:     7936..7943   | Flags 1..32: 7944..7975
// ---------------------------------------------------------------------------

fn u_put_host(s:ints, o:int) -> ints =
  ws_5(ws_5(s, o, 101, 120, 97, 109, 112), o + 5, 108, 101, 46, 99, 111); // "example.co"

fn u_put_13(s:ints, o:int) -> ints =
  ws_5(ws_5(ws_3(s, o, 123, 34, 111), o + 3, 107, 34, 58, 116, 114), o + 8, 117, 101, 125, 10, 33); // {"ok":true}\n!

fn u_put_9(s:ints, o:int) -> ints =
  ws_5(ws_4(s, o, 123, 34, 97, 34), o + 4, 58, 49, 125, 10, 33); // {"a":1}\n!

// Checks 1..14: E2E Positive Flow
fn chk_01(s:ints) -> ints =
  let s1 = q_varint_enc(s, 0, 0, 37) in
  let ok1 = r(s1, 1024) == 0 && r(s1, 1027) == 1 && (r(s1, 0) & 255) == 37 ? 1 : 0 in
  let s2 = q_varint_dec(s1, 0, 1) in
  let ok2 = r(s2, 1024) == 0 && r(s2, 1026) == 0 && r(s2, 1025) == 37 ? 1 : 0 in
  let s3 = q_varint_enc(s2, 16, 35516244, 1595205772) in // 0x02197c5eff14e88c
  let s4 = q_varint_dec(s3, 16, 8) in
  let ok3 = r(s4, 1024) == 0 && r(s4, 1027) == 8 && r(s4, 1026) == 35516244 && r(s4, 1025) == 1595205772 ? 1 : 0 in
  rec(s4, 1, (ok1 == 1 && ok2 == 1 && ok3 == 1) ? 1 : 0);

fn chk_02(s:ints) -> ints =
  let s0 = fill_seq(fill_seq(s, 1536, 8, 17), 1552, 4, 161) in
  let s1 = q_hdr_long_enc(s0, 0, 0, 1, 1536, 8, 1552, 4) in
  let hlen = r(s1, 1034) in
  let s2 = q_hdr_long_dec(s1, 0, hlen) in
  let ok = r(s2, 1024) == 0 && r(s2, 1028) == 1 && r(s2, 1030) == 0 && r(s2, 1031) == 1 && r(s2, 1032) == 8 && r(s2, 1033) == 4 && r(s2, 1034) == hlen ? 1 : 0 in
  rec(s2, 2, ok);

fn chk_03(s:ints) -> ints =
  let s0 = fill_seq(s, 1536, 8, 33) in
  let s1 = q_hdr_short_enc(s0, 0, 1, 1, 2, 1536, 8) in
  let hlen = r(s1, 1034) in
  let s2 = q_hdr_short_dec(s1, 0, hlen + 2, 8) in
  let ok = r(s2, 1024) == 0 && r(s2, 1028) == 0 && r(s2, 1035) == 1 && r(s2, 1036) == 1 && r(s2, 1037) == 2 && r(s2, 1032) == 8 ? 1 : 0 in
  rec(s2, 3, ok);

fn chk_04(s:ints) -> ints =
  let s1 = h3_settings_enc3(s, 3073, 1, 4096, 6, 8192, 7, 0) in
  let set_len = r(s1, 2054) in
  let s2 = w(s1, 3072, 0) in // unidir control stream type 0x00
  let s3 = q_frame_stream_enc(s2, 0, 2, 2, 0, 3072, 1 + set_len) in // LEN=1, sid=2
  let flen = r(s3, 1041) in
  let s4 = q_frame_stream_dec(s3, 0, flen) in
  let ok = r(s4, 1024) == 0 && r(s4, 1042) == 2 && r(s4, 1044) == (1 + set_len) ? 1 : 0 in
  rec(s4, 4, ok);

fn chk_05(s:ints) -> ints =
  let s1 = w(w(w(s, 3072, 0), 3073, 2), 3074, 3) in
  let s2 = h3_unidir_type_dec(s1, 3072, 1) in
  let ok0 = r(s2, 2048) == 0 && r(s2, 2058) == 0 && r(s2, 2059) == 1 ? 1 : 0 in
  let s3 = h3_unidir_type_dec(s2, 3073, 1) in
  let ok2 = r(s3, 2048) == 0 && r(s3, 2058) == 2 && r(s3, 2059) == 1 ? 1 : 0 in
  let s4 = h3_unidir_type_dec(s3, 3074, 1) in
  let ok3 = r(s4, 2048) == 0 && r(s4, 2058) == 3 && r(s4, 2059) == 1 ? 1 : 0 in
  rec(s4, 5, (ok0 == 1 && ok2 == 1 && ok3 == 1) ? 1 : 0);

fn chk_06(s:ints) -> ints =
  let s1 = h3_settings_enc3(s, 3072, 1, 0, 6, 16384, 7, 0) in
  let set_len = r(s1, 2054) in
  let s2 = h3_settings_dec(s1, 3072, set_len) in
  let ok_dec = r(s2, 2048) == 0 && r(s2, 2055) == 3 && r(s2, 2060) == 1 && r(s2, 2062) == 6 && r(s2, 2063) == 16384 ? 1 : 0 in
  let s3 = h3_sm_init(s2, 16384) in
  let s4 = h3_sm_send_control_settings(s3) in
  let s5 = h3_sm_recv_peer_settings(s4) in
  let ok_sm = r(s5, 6144) == 1 && r(s5, 6145) == 0 && r(s5, 6146) == 1 && r(s5, 6147) == 1 ? 1 : 0 in
  rec(s5, 6, (ok_dec == 1 && ok_sm == 1) ? 1 : 0);

fn chk_07(s:ints) -> ints =
  let s0 = u_put_host(s, 7168) in
  let s1 = qpack_enc_prefix(s0, 4096, 0, 0, 0) in
  let p1 = 4096 + r(s1, 5122) in
  let s2 = qpack_enc_indexed_static(s1, p1, 17) in // :method=GET
  let p2 = p1 + r(s2, 5122) in
  let s3 = qpack_enc_indexed_static(s2, p2, 23) in // :scheme=https
  let p3 = p2 + r(s3, 5122) in
  let s4 = qpack_enc_indexed_static(s3, p3, 1) in // :path=/
  let p4 = p3 + r(s4, 5122) in
  let s5 = qpack_enc_lit_name_ref_static(s4, p4, 0, 7168, 10) in // :authority=example.co
  let p5 = p4 + r(s5, 5122) in
  let s6 = qpack_dec_section(s5, 4096, p5, 0) in
  let ok = r(s6, 5120) == 0 && r(s6, 5132) == 4 ? 1 : 0 in
  rec(s6, 7, ok);

fn chk_08_enc(s:ints) -> ints =
  let s0 = u_put_host(s, 7168) in
  let s1 = qpack_enc_prefix(s0, 4096, 0, 0, 0) in
  let p1 = 4096 + r(s1, 5122) in
  let s2 = qpack_enc_indexed_static(s1, p1, 17) in
  let p2 = p1 + r(s2, 5122) in
  let s3 = qpack_enc_indexed_static(s2, p2, 23) in
  let p3 = p2 + r(s3, 5122) in
  let s4 = qpack_enc_indexed_static(s3, p3, 1) in
  let p4 = p3 + r(s4, 5122) in
  let s5 = qpack_enc_lit_name_ref_static(s4, p4, 0, 7168, 10) in
  let qlen = (p4 + r(s5, 5122)) - 4096 in
  let s6 = h3_frame_enc(s5, 3072, 1, 4096, qlen) in // H3 HEADERS (0x01)
  let h3len = r(s6, 2054) in
  w(w(q_frame_stream_enc(s6, 0, 3, 0, 0, 3072, h3len), 7920, qlen), 7921, h3len);

fn chk_08(s:ints) -> ints =
  // E2E GET request: QPACK -> H3 HEADERS -> QUIC STREAM(sid=0, FIN=1) -> unwrap -> QPACK decode -> SM REQ_SENT
  let s7 = chk_08_enc(s) in
  let qlen = r(s7, 7920) in
  let h3len = r(s7, 7921) in
  let sflen = r(s7, 1041) in
  let s8 = q_frame_stream_dec(s7, 0, sflen) in
  let ok_q = r(s8, 1024) == 0 && r(s8, 1042) == 0 && r(s8, 1045) == 1 && r(s8, 1044) == h3len ? 1 : 0 in
  let p_off = r(s8, 1046) in
  let p_len = r(s8, 1044) in
  let s9 = h3_frame_dec(s8, p_off, p_len) in
  let ok_h3 = r(s9, 2048) == 0 && r(s9, 2049) == 1 && r(s9, 2050) == qlen ? 1 : 0 in
  let hp_off = r(s9, 2053) in
  let hp_len = r(s9, 2050) in
  let s10 = copy_bytes(s9, hp_off, 4200, hp_len) in
  let s11 = qpack_dec_section(s10, 4200, 4200 + qlen, 0) in
  let ok_qp = r(s11, 5120) == 0 && r(s11, 5132) == 4 ? 1 : 0 in
  let s12 = h3_sm_send_headers(h3_sm_send_control_settings(h3_sm_init(s11, 16384)), 0, h3len, 1) in
  let ok_sm = r(s12, 6145) == 0 && r(s12, 6144) == 2 && r(s12, 6150) == 0 ? 1 : 0 in
  rec(s12, 8, (ok_q == 1 && ok_h3 == 1 && ok_qp == 1 && ok_sm == 1) ? 1 : 0);

fn chk_09_enc(s:ints) -> ints =
  let s0 = ws_2(s, 7184, 49, 51) in // "13"
  let s1 = qpack_enc_prefix(s0, 4096, 0, 0, 0) in
  let p1 = 4096 + r(s1, 5122) in
  let s2 = qpack_enc_indexed_static(s1, p1, 25) in // :status=200
  let p2 = p1 + r(s2, 5122) in
  let s3 = qpack_enc_indexed_static(s2, p2, 46) in // content-type: application/json
  let p3 = p2 + r(s3, 5122) in
  let s4 = qpack_enc_lit_name_ref_static(s3, p3, 4, 7184, 2) in // content-length: 13
  let qlen = (p3 + r(s4, 5122)) - 4096 in
  let s5 = h3_frame_enc(s4, 3072, 1, 4096, qlen) in
  let h3len = r(s5, 2054) in
  w(w(q_frame_stream_enc(s5, 0, 2, 0, 0, 3072, h3len), 7920, qlen), 7921, h3len);

fn chk_09(s:ints) -> ints =
  // E2E response HEADERS: 200 + application/json + content-length: 13
  let s6 = chk_09_enc(s) in
  let qlen = r(s6, 7920) in
  let h3len = r(s6, 7921) in
  let sflen = r(s6, 1041) in
  let s7 = q_frame_stream_dec(s6, 0, sflen) in
  let p_off = r(s7, 1046) in
  let p_len = r(s7, 1044) in
  let s8 = h3_frame_dec(s7, p_off, p_len) in
  let hp_off = r(s8, 2053) in
  let hp_len = r(s8, 2050) in
  let s9 = copy_bytes(s8, hp_off, 4200, hp_len) in
  let s10 = qpack_dec_section(s9, 4200, 4200 + qlen, 0) in
  let st_v = r(s10, 5136) in
  let cl_p = r(s10, 5137) in
  let cl_v = r(s10, 5138) in
  let ok_qp = r(s10, 5120) == 0 && st_v == 200 && r(s10, 5139) == 1 && cl_p == 1 && cl_v == 13 ? 1 : 0 in
  let s11 = h3_sm_recv_headers(s10, h3len, st_v, cl_p, cl_v, 0) in
  let ok_sm = r(s11, 6145) == 0 && r(s11, 6144) == 3 ? 1 : 0 in
  rec(s11, 9, (ok_qp == 1 && ok_sm == 1) ? 1 : 0);

fn chk_10(s:ints) -> ints =
  // E2E response DATA (13 bytes, FIN=1) -> CLOSED
  let s0 = u_put_13(s, 7200) in
  let s1 = h3_frame_enc(s0, 3072, 0, 7200, 13) in // H3 DATA (0x00)
  let h3len = r(s1, 2054) in
  let s2 = q_frame_stream_enc(s1, 0, 3, 0, 0, 3072, h3len) in // FIN=1
  let sflen = r(s2, 1041) in
  let s3 = q_frame_stream_dec(s2, 0, sflen) in
  let p_off = r(s3, 1046) in
  let p_len = r(s3, 1044) in
  let s4 = h3_frame_dec(s3, p_off, p_len) in
  let d_fin = r(s4, 1045) in
  let d_len = r(s4, 2050) in
  let ok_w = r(s4, 1024) == 0 && d_fin == 1 && r(s4, 2048) == 0 && r(s4, 2049) == 0 && d_len == 13 ? 1 : 0 in
  let s5 = h3_sm_recv_data(s4, d_len, d_fin) in
  let ok_sm = r(s5, 6145) == 0 && r(s5, 6144) == 5 && r(s5, 6156) == 13 ? 1 : 0 in
  rec(s5, 10, (ok_w == 1 && ok_sm == 1) ? 1 : 0);

fn chk_11_hdr(s:ints) -> ints =
  let s0 = u_put_9(s, 7232) in
  let s1 = qpack_enc_prefix(s0, 4096, 0, 0, 0) in
  let p1 = 4096 + r(s1, 5122) in
  let s2 = qpack_enc_indexed_static(s1, p1, 20) in // :method=POST
  let p2 = p1 + r(s2, 5122) in
  let s3 = qpack_enc_indexed_static(s2, p2, 23) in // :scheme=https
  let p3 = p2 + r(s3, 5122) in
  let s4 = qpack_enc_indexed_static(s3, p3, 1) in // :path=/
  let qlen = (p3 + r(s4, 5122)) - 4096 in
  let s5 = h3_frame_enc(s4, 3072, 1, 4096, qlen) in
  let h3len1 = r(s5, 2054) in
  h3_sm_send_headers(s5, 4, h3len1, 0);

fn chk_11(s:ints) -> ints =
  // POST E2E: QPACK POST HEADERS + DATA (9 bytes) on sid=4
  let s6 = chk_11_hdr(s) in
  let ok_h = r(s6, 6145) == 0 && r(s6, 6144) == 2 && r(s6, 6150) == 4 ? 1 : 0 in
  let s7 = h3_frame_enc(s6, 3072, 0, 7232, 9) in
  let h3len2 = r(s7, 2054) in
  let s8 = q_frame_stream_enc(s7, 0, 3, 4, 0, 3072, h3len2) in
  let sflen = r(s8, 1041) in
  let s9 = q_frame_stream_dec(s8, 0, sflen) in
  let p_off = r(s9, 1046) in
  let p_len = r(s9, 1044) in
  let s10 = h3_frame_dec(s9, p_off, p_len) in
  let d_len = r(s10, 2050) in
  let d_fin = r(s10, 1045) in
  let s11 = h3_sm_send_data(s10, d_len, d_fin) in
  let ok_d = r(s11, 6145) == 0 && r(s11, 6151) == 1 ? 1 : 0 in
  rec(s11, 11, (ok_h == 1 && ok_d == 1) ? 1 : 0);

fn chk_12(s:ints) -> ints =
  // POST response 204 No Content (FIN=1, no DATA) -> CLOSED
  let s1 = qpack_enc_prefix(s, 4096, 0, 0, 0) in
  let p1 = 4096 + r(s1, 5122) in
  let s2 = qpack_enc_indexed_static(s1, p1, 64) in // :status=204
  let qlen = (p1 + r(s2, 5122)) - 4096 in
  let s3 = qpack_dec_section(s2, 4096, 4096 + qlen, 0) in
  let st_v = r(s3, 5136) in
  let q_err = r(s3, 5120) in
  let s4 = h3_sm_recv_headers(s3, qlen + 2, st_v, 0, 0, 1) in
  let ok = q_err == 0 && st_v == 204 && r(s4, 6145) == 0 && r(s4, 6144) == 5 ? 1 : 0 in
  rec(s4, 12, ok);

fn chk_13(s:ints) -> ints =
  // Multi-frame DATA (5 + 8 = 13 bytes matching CL=13)
  let s1 = h3_sm_send_headers(h3_sm_send_control_settings(h3_sm_init(s, 16384)), 4, 10, 1) in
  let s2 = h3_sm_recv_headers(s1, 10, 200, 1, 13, 0) in
  let s3 = h3_sm_recv_data(s2, 5, 0) in
  let ok1 = r(s3, 6145) == 0 && r(s3, 6144) == 4 && r(s3, 6156) == 5 ? 1 : 0 in
  let s4 = h3_sm_recv_data(s3, 8, 1) in
  let ok2 = r(s4, 6145) == 0 && r(s4, 6144) == 5 && r(s4, 6156) == 13 ? 1 : 0 in
  rec(s4, 13, (ok1 == 1 && ok2 == 1) ? 1 : 0);

fn chk_14(s:ints) -> ints =
  // GOAWAY graceful drain: H3 GOAWAY(8) inside QUIC STREAM -> SM drain
  let s1 = h3_single_id_enc(s, 3072, 7, 0, 8) in // H3 GOAWAY (0x07), stream_id=8
  let g_len = r(s1, 2054) in
  let s2 = q_frame_stream_enc(s1, 0, 2, 2, 0, 3072, g_len) in
  let sf_len = r(s2, 1041) in
  let s3 = q_frame_stream_dec(s2, 0, sf_len) in
  let p_off = r(s3, 1046) in
  let p_len = r(s3, 1044) in
  let s4 = h3_single_id_dec(s3, p_off, p_len, 7) in
  let go_id = r(s4, 2056) in
  let ok_g = r(s4, 2048) == 0 && go_id == 8 ? 1 : 0 in
  let s5 = h3_sm_recv_goaway(h3_sm_send_control_settings(h3_sm_init(s4, 16384)), go_id) in
  let s6 = h3_sm_send_headers(s5, 4, 12, 1) in // < 8 allowed
  let ok_old = r(s6, 6145) == 0 ? 1 : 0 in
  let s7 = h3_sm_send_headers(h3_sm_recv_headers(s6, 8, 204, 0, 0, 1), 8, 12, 1) in // >= 8 rejected
  let ok_new = r(s7, 6145) == 10 ? 1 : 0 in
  rec(s7, 14, (ok_g == 1 && ok_old == 1 && ok_new == 1) ? 1 : 0);

// Checks 15..26: Fail-Closed Negative Tests
fn chk_15(s:ints) -> ints =
  let s0 = fill_seq(fill_seq(s, 1536, 8, 17), 1552, 4, 161) in
  let s1 = q_hdr_long_enc(s0, 0, 0, 1, 1536, 8, 1552, 4) in
  let hlen = r(s1, 1034) in
  let s2 = q_hdr_long_dec(s1, 0, hlen - 2) in
  rec(s2, 15, r(s2, 1024) == 1 ? 1 : 0);

fn chk_16(s:ints) -> ints =
  let s0 = u_put_9(s, 3072) in
  let s1 = q_frame_stream_enc(s0, 0, 2, 0, 0, 3072, 9) in
  let flen = r(s1, 1041) in
  let s2 = q_frame_stream_dec(s1, 0, flen - 1) in
  rec(s2, 16, r(s2, 1024) == 9 ? 1 : 0);

fn chk_17(s:ints) -> ints =
  let s1 = ws_2(s, 0, 64, 37) in // non-canonical 2-byte varint for 0x25
  let s2 = q_varint_dec(s1, 0, 2) in
  rec(s2, 17, r(s2, 1024) == 2 ? 1 : 0);

fn chk_18(s:ints) -> ints =
  let s1 = qpack_enc_prefix(s, 4096, 1, 0, 0) in // non-zero RIC
  let plen = r(s1, 5122) in
  let s2 = qpack_dec_prefix(s1, 4096, 4096 + plen, 0) in
  rec(s2, 18, r(s2, 5120) == 4 ? 1 : 0);

fn chk_19(s:ints) -> ints =
  let s1 = qpack_enc_prefix(s, 4096, 0, 1, 0) in // invalid Base sign=1
  let plen = r(s1, 5122) in
  let s2 = qpack_dec_prefix(s1, 4096, 4096 + plen, 0) in
  rec(s2, 19, r(s2, 5120) == 5 ? 1 : 0);

fn chk_20(s:ints) -> ints =
  let s1 = w(s, 4096, 128) in // indexed dynamic (T=0)
  let s2 = qpack_dec_field_line(s1, 4096, 4097, 4608, 4656, 0) in
  rec(s2, 20, r(s2, 5120) == 6 ? 1 : 0);

fn chk_21(s:ints) -> ints =
  let s1 = qpack_static_lookup(s, 99, 4608, 4656) in
  rec(s1, 21, r(s1, 5120) == 3 ? 1 : 0);

fn chk_22(s:ints) -> ints =
  // DATA before HEADERS in REQ_SENT
  let s1 = h3_sm_send_headers(h3_sm_send_control_settings(h3_sm_init(s, 16384)), 0, 10, 1) in
  let s2 = h3_sm_recv_data(s1, 5, 0) in
  rec(s2, 22, r(s2, 6145) == 9 ? 1 : 0);

fn chk_23(s:ints) -> ints =
  // HEADERS before client control SETTINGS
  let s1 = h3_sm_send_headers(h3_sm_init(s, 16384), 0, 10, 1) in
  rec(s1, 23, r(s1, 6145) == 8 ? 1 : 0);

fn chk_24(s:ints) -> ints =
  // CONTENT-LENGTH underflow mismatch (cl=13, recv 10 + FIN)
  let s1 = h3_sm_send_headers(h3_sm_send_control_settings(h3_sm_init(s, 16384)), 0, 10, 1) in
  let s2 = h3_sm_recv_headers(s1, 10, 200, 1, 13, 0) in
  let s3 = h3_sm_recv_data(s2, 10, 1) in
  rec(s3, 24, r(s3, 6145) == 12 ? 1 : 0);

fn chk_25(s:ints) -> ints =
  // CONTENT-LENGTH overflow mismatch (cl=13, recv 14)
  let s1 = h3_sm_send_headers(h3_sm_send_control_settings(h3_sm_init(s, 16384)), 0, 10, 1) in
  let s2 = h3_sm_recv_headers(s1, 10, 200, 1, 13, 0) in
  let s3 = h3_sm_recv_data(s2, 14, 0) in
  rec(s3, 25, r(s3, 6145) == 12 ? 1 : 0);

fn chk_26(s:ints) -> ints =
  // Oversize frame + reserved H2 frame types (0x02, 0x05, 0x06)
  let s1 = h3_sm_init(s, 1024) in
  let s2 = h3_sm_recv_frame_type(s1, 0, 1025) in
  let ok1 = r(s2, 6145) == 13 ? 1 : 0 in
  let s3 = h3_sm_recv_frame_type(s2, 2, 16) in
  let ok2 = r(s3, 6145) == 14 ? 1 : 0 in
  let s4 = h3_sm_recv_frame_type(s3, 5, 16) in
  let ok3 = r(s4, 6145) == 14 ? 1 : 0 in
  let s5 = h3_sm_recv_frame_type(s4, 6, 16) in
  let ok4 = r(s5, 6145) == 14 ? 1 : 0 in
  rec(s5, 26, (ok1 == 1 && ok2 == 1 && ok3 == 1 && ok4 == 1) ? 1 : 0);

// Checks 27..32: effect_seccomp_plan.gs (4f712df7 lattice)
fn chk_27(s:ints) -> ints =
  let a = effect_seccomp_plan(72, 228, 0) in // EF_NET_TCP|EF_TIME allows clock_gettime -> 77 BPF insns
  let b = effect_seccomp_plan(72, 41, 1) in  // socket(SOCK_STREAM) -> 77 BPF insns
  rec(s, 27, (a == 77 && b == 77) ? 1 : 0);

fn chk_28(s:ints) -> ints =
  let a = effect_seccomp_plan(72, 257, 131072) in // openat denied
  let b = effect_seccomp_plan(72, 59, 0) in       // execve denied
  rec(s, 28, (a == -101 && b == -101) ? 1 : 0);

fn chk_29(s:ints) -> ints =
  let a = effect_seccomp_plan(64, 41, 2) in // SOCK_DGRAM rejected
  rec(s, 29, a == -105 ? 1 : 0);

fn chk_30(s:ints) -> ints =
  let a = effect_seccomp_plan(7, 60, 0) in
  let b = effect_seccomp_plan(512, 60, 0) in
  let c = effect_seccomp_plan(-1, 60, 0) in
  rec(s, 30, (a == -103 && b == -103 && c == -103) ? 1 : 0);

fn chk_31(s:ints) -> ints =
  let a = effect_seccomp_plan(16, 257, 0) in      // missing O_NOFOLLOW
  let b = effect_seccomp_plan(16, 257, 131136) in // O_NOFOLLOW|O_CREAT
  let c = effect_seccomp_plan(16, 257, 131072) in // O_NOFOLLOW|O_RDONLY ok
  rec(s, 31, (a == -102 && b == -102 && c > 0) ? 1 : 0);

fn chk_32(s:ints) -> ints =
  let a = effect_seccomp_plan(256, 293, 1) in      // bad pipe2 flags
  let b = effect_seccomp_plan(256, 293, 526336) in // O_CLOEXEC|O_NONBLOCK ok
  rec(s, 32, (a == -104 && b > 0) ? 1 : 0);

// ---------------------------------------------------------------------------
// Summary & Entry Point
// ---------------------------------------------------------------------------
fn sum_range_step(s:ints, i:int, base:int, dst:int) -> ints =
  w(s, dst, r(s, dst) + r(s, base + i));

fn run_e2e(s:ints) -> ints =
  chk_14(chk_13(chk_12(chk_11(chk_10(chk_09(chk_08(chk_07(chk_06(chk_05(chk_04(chk_03(chk_02(chk_01(s))))))))))))));

fn run_neg(s:ints) -> ints =
  chk_26(chk_25(chk_24(chk_23(chk_22(chk_21(chk_20(chk_19(chk_18(chk_17(chk_16(chk_15(s))))))))))));

fn run_sec(s:ints) -> ints =
  chk_32(chk_31(chk_30(chk_29(chk_28(chk_27(s))))));

fn finish(s:ints) -> ints =
  let s1 = iterate(sum_range_step, 14, w(s, 7930, 0), 7944, 7930) in
  let s2 = iterate(sum_range_step, 12, w(s1, 7931, 0), 7958, 7931) in
  let s3 = iterate(sum_range_step, 6, w(s2, 7932, 0), 7970, 7932) in
  let e_ok = r(s3, 7930) == 14 ? 1 : 0 in
  let n_ok = r(s3, 7931) == 12 ? 1 : 0 in
  let sec_ok = r(s3, 7932) == 6 ? 1 : 0 in
  let passed = r(s3, 7937) in
  let total = r(s3, 7938) in
  let ok = (passed == 32 && total == 32 && e_ok == 1 && n_ok == 1 && sec_ok == 1) ? 1 : 0 in
  w(w(w(w(w(s3, 7936, ok), 7940, e_ok), 7941, n_ok), 7942, sec_ok), 7943, 1364341573);

fn main(s:ints) -> ints =
  finish(run_sec(run_neg(run_e2e(zero_range(s, 7930, 54)))));

