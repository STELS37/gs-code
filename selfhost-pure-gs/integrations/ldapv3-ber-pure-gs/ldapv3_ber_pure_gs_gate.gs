// RFC 4511 LDAPv3 BER & Filter Security Guard (Pure-GS zero-libc)
// Strict linear s:ints, zero recursion, zero bit-31 shifts.
// All functions using iterate return ints (verdict stored in s[1043]).
// Memory layout:
//   s[0..511]     packet bytes (0..255)
//   s[1030..1045] parser scratch slots (1031=safe_ok, 1033=attrs_ok, 1036=flt_ok, 1043=msg_ok)
//   s[2048..2095] filter stack: 16 frames x {end@2048, tag@2064, cnt@2080}
//   s[7936..7943] summary (overall_ok, passed, total, last_fail, framing_ok, sec_ok, filter_ok, magic 1279541584)
//   s[7944..7986] check flags 1..43

fn bget(s:ints, i:int) -> int = ints_get(s, i, 0);
fn set_ok(s:ints, v:int) -> ints = ints_set(s, 1043, v);

// --- BER length helpers (pure read-only on s) ---
fn ber_read_len_long(s:ints, pos:int, nlen:int, end:int) -> int =
  nlen <= 0 ? -1 :
  nlen > 3 ? -1 :
  pos + nlen > end ? -1 :
  bget(s, pos) == 0 ? -1 :
  nlen == 1 ? (bget(s, pos) < 128 ? -1 : bget(s, pos)) :
  nlen == 2 ? (bget(s, pos) * 256 + bget(s, pos + 1)) :
  (bget(s, pos) * 65536 + bget(s, pos + 1) * 256 + bget(s, pos + 2));

fn ber_read_len_val(s:ints, pos:int, end:int) -> int =
  pos >= end ? -1 :
  bget(s, pos) < 128 ? bget(s, pos) :
  bget(s, pos) == 128 ? -1 :
  bget(s, pos) > 131 ? -1 :
  ber_read_len_long(s, pos + 1, bget(s, pos) - 128, end);

fn ber_hdr_size(s:ints, pos:int, end:int) -> int =
  pos + 1 >= end ? -1 :
  bget(s, pos + 1) < 128 ? 2 :
  bget(s, pos + 1) == 128 ? -1 :
  bget(s, pos + 1) > 131 ? -1 :
  (2 + bget(s, pos + 1) - 128);

fn ber_next_end(s:ints, pos:int, end:int, want_tag:int) -> int =
  pos >= end ? -1 :
  bget(s, pos) != want_tag ? -1 :
  ber_hdr_size(s, pos, end) < 0 ? -1 :
  ber_read_len_val(s, pos + 1, end) < 0 ? -1 :
  pos + ber_hdr_size(s, pos, end) + ber_read_len_val(s, pos + 1, end) > end ? -1 :
  pos + ber_hdr_size(s, pos, end) + ber_read_len_val(s, pos + 1, end);

fn ber_val_off(s:ints, pos:int, end:int) -> int =
  pos + ber_hdr_size(s, pos, end);

// --- BER INTEGER validators (no signed i32 bit-31 shifts) ---
fn ber_pos_int_val_1(s:ints, off:int) -> int =
  bget(s, off) == 0 ? -1 :
  bget(s, off) >= 128 ? -1 :
  bget(s, off);

fn ber_pos_int_val_2(s:ints, off:int) -> int =
  bget(s, off) >= 128 ? -1 :
  (bget(s, off) == 0 ? (bget(s, off + 1) < 128 ? -1 : bget(s, off + 1)) :
  bget(s, off) * 256 + bget(s, off + 1));

fn ber_pos_int_val_3(s:ints, off:int) -> int =
  bget(s, off) >= 128 ? -1 :
  (bget(s, off) == 0 ? (bget(s, off + 1) < 128 ? -1 : (bget(s, off + 1) * 256 + bget(s, off + 2))) :
  (bget(s, off) * 65536 + bget(s, off + 1) * 256 + bget(s, off + 2)));

fn ber_pos_int_val_4(s:ints, off:int) -> int =
  bget(s, off) >= 128 ? -1 :
  (bget(s, off) == 0 ? (bget(s, off + 1) < 128 ? -1 : (bget(s, off + 1) * 65536 + bget(s, off + 2) * 256 + bget(s, off + 3))) :
  (bget(s, off) * 16777216 + bget(s, off + 1) * 65536 + bget(s, off + 2) * 256 + bget(s, off + 3)));

fn ber_nn_int_ok(s:ints, off:int, ln:int, maxv:int) -> int =
  ln <= 0 ? 0 :
  ln > 4 ? 0 :
  bget(s, off) >= 128 ? 0 :
  ln == 1 ? (bget(s, off) <= maxv ? 1 : 0) :
  ln == 2 ? (ber_pos_int_val_2(s, off) >= 0 ? (ber_pos_int_val_2(s, off) <= maxv ? 1 : 0) : 0) :
  ln == 3 ? (ber_pos_int_val_3(s, off) >= 0 ? (ber_pos_int_val_3(s, off) <= maxv ? 1 : 0) : 0) :
  (ber_pos_int_val_4(s, off) >= 0 ? (ber_pos_int_val_4(s, off) <= maxv ? 1 : 0) : 0);

fn ber_pos_int_ok(s:ints, off:int, ln:int) -> int =
  ln <= 0 ? 0 :
  ln > 4 ? 0 :
  ln == 1 ? (ber_pos_int_val_1(s, off) > 0 ? 1 : 0) :
  ln == 2 ? (ber_pos_int_val_2(s, off) > 0 ? 1 : 0) :
  ln == 3 ? (ber_pos_int_val_3(s, off) > 0 ? 1 : 0) :
  (ber_pos_int_val_4(s, off) > 0 ? 1 : 0);

// --- Safe string scan -> writes 1/0 to s[1031] ---
fn safe_byte(b:int) -> int =
  b >= 32 ? (b != 127 ? 1 : 0) : 0;

fn __ss_iter(s:ints, k:int) -> ints =
  ints_get(s, 1031, 0) == 0 ? s :
  ints_get(s, 1030, 0) >= ints_get(s, 1038, 0) ? s :
  safe_byte(bget(s, ints_get(s, 1030, 0))) == 0 ? ints_set(s, 1031, 0) :
  ints_set(s, 1030, ints_get(s, 1030, 0) + 1);

fn __ss_init(s:ints, off:int, end:int) -> ints =
  ints_set(ints_set(ints_set(s, 1030, off), 1031, 1), 1038, end);

fn check_safe_s(s:ints, off:int, end:int) -> ints =
  off < 0 ? ints_set(s, 1031, 0) :
  end < off ? ints_set(s, 1031, 0) :
  end == off ? ints_set(s, 1031, 1) :
  iterate(__ss_iter, 512, __ss_init(s, off, end));

// --- BindRequest (0x60) -> sets s[1043] ---
fn __check_bind_auth_s(s:ints, pos:int, op_end:int) -> ints =
  pos >= op_end ? set_ok(s, 0) :
  bget(s, pos) != 128 ? set_ok(s, 0) :
  ber_hdr_size(s, pos, op_end) < 0 ? set_ok(s, 0) :
  ber_read_len_val(s, pos + 1, op_end) <= 0 ? set_ok(s, 0) :
  pos + ber_hdr_size(s, pos, op_end) + ber_read_len_val(s, pos + 1, op_end) != op_end ? set_ok(s, 0) :
  set_ok(s, 1);

fn __bind_after_dn(s:ints, next_pos:int, op_end:int) -> ints =
  ints_get(s, 1031, 0) == 0 ? set_ok(s, 0) :
  __check_bind_auth_s(s, next_pos, op_end);

fn __check_bind_dn_s(s:ints, pos:int, op_end:int) -> ints =
  ber_next_end(s, pos, op_end, 4) < 0 ? set_ok(s, 0) :
  __bind_after_dn(check_safe_s(s, ber_val_off(s, pos, op_end), ber_next_end(s, pos, op_end, 4)), ber_next_end(s, pos, op_end, 4), op_end);

fn check_bind_req_s(s:ints, pos:int, op_end:int) -> ints =
  ber_next_end(s, pos, op_end, 2) < 0 ? set_ok(s, 0) :
  ber_next_end(s, pos, op_end, 2) - ber_val_off(s, pos, op_end) != 1 ? set_ok(s, 0) :
  bget(s, ber_val_off(s, pos, op_end)) != 3 ? set_ok(s, 0) :
  __check_bind_dn_s(s, ber_next_end(s, pos, op_end, 2), op_end);

// --- BindResponse (0x61) / SearchResultDone (0x65) -> sets s[1043] ---
fn __res_fin(s:ints) -> ints =
  ints_get(s, 1031, 0) == 1 ? set_ok(s, 1) : set_ok(s, 0);

fn __check_res_diag_s(s:ints, pos:int, op_end:int) -> ints =
  ber_next_end(s, pos, op_end, 4) < 0 ? set_ok(s, 0) :
  ber_next_end(s, pos, op_end, 4) != op_end ? set_ok(s, 0) :
  __res_fin(check_safe_s(s, ber_val_off(s, pos, op_end), ber_next_end(s, pos, op_end, 4)));

fn __res_after_matched(s:ints, next_pos:int, op_end:int) -> ints =
  ints_get(s, 1031, 0) == 0 ? set_ok(s, 0) :
  __check_res_diag_s(s, next_pos, op_end);

fn __check_res_matched_s(s:ints, pos:int, op_end:int) -> ints =
  ber_next_end(s, pos, op_end, 4) < 0 ? set_ok(s, 0) :
  __res_after_matched(check_safe_s(s, ber_val_off(s, pos, op_end), ber_next_end(s, pos, op_end, 4)), ber_next_end(s, pos, op_end, 4), op_end);

fn check_ldap_result_s(s:ints, pos:int, op_end:int) -> ints =
  ber_next_end(s, pos, op_end, 10) < 0 ? set_ok(s, 0) :
  ber_next_end(s, pos, op_end, 10) - ber_val_off(s, pos, op_end) != 1 ? set_ok(s, 0) :
  __check_res_matched_s(s, ber_next_end(s, pos, op_end, 10), op_end);

// --- SEQUENCE of safe OCTET STRINGs (attributes list) -> sets s[1033] ---
fn __attrs_adv(s:ints, nend:int) -> ints =
  ints_get(s, 1031, 0) == 0 ? ints_set(s, 1033, 0) :
  ints_set(s, 1032, nend);

fn __attrs_iter(s:ints, k:int) -> ints =
  ints_get(s, 1033, 0) == 0 ? s :
  ints_get(s, 1032, 0) >= ints_get(s, 1039, 0) ? s :
  ber_next_end(s, ints_get(s, 1032, 0), ints_get(s, 1039, 0), 4) < 0 ? ints_set(s, 1033, 0) :
  __attrs_adv(
    check_safe_s(s,
      ber_val_off(s, ints_get(s, 1032, 0), ints_get(s, 1039, 0)),
      ber_next_end(s, ints_get(s, 1032, 0), ints_get(s, 1039, 0), 4)),
    ber_next_end(s, ints_get(s, 1032, 0), ints_get(s, 1039, 0), 4));

fn __attrs_init(s:ints, voff:int, aend:int) -> ints =
  ints_set(ints_set(ints_set(s, 1032, voff), 1033, 1), 1039, aend);

fn check_attrs_seq_s(s:ints, pos:int, op_end:int) -> ints =
  ber_next_end(s, pos, op_end, 48) < 0 ? ints_set(s, 1033, 0) :
  ber_next_end(s, pos, op_end, 48) != op_end ? ints_set(s, 1033, 0) :
  iterate(__attrs_iter, 32, __attrs_init(s, ber_val_off(s, pos, op_end), op_end));

// --- Iterative LDAP Filter Parser (max nesting depth <= 6) -> sets s[1036] ---
fn __ava_fin(s:ints) -> ints =
  ints_get(s, 1031, 0) == 1 ? ints_set(s, 1044, 1) : ints_set(s, 1044, 0);

fn __ava_val_s(s:ints, pos:int, fend:int) -> ints =
  ber_next_end(s, pos, fend, 4) < 0 ? ints_set(s, 1044, 0) :
  ber_next_end(s, pos, fend, 4) != fend ? ints_set(s, 1044, 0) :
  __ava_fin(check_safe_s(s, ber_val_off(s, pos, fend), fend));

fn __ava_after_attr(s:ints, next_pos:int, fend:int) -> ints =
  ints_get(s, 1031, 0) == 0 ? ints_set(s, 1044, 0) :
  __ava_val_s(s, next_pos, fend);

fn __chk_ava_s(s:ints, voff:int, fend:int) -> ints =
  ber_next_end(s, voff, fend, 4) < 0 ? ints_set(s, 1044, 0) :
  __ava_after_attr(
    check_safe_s(s, ber_val_off(s, voff, fend), ber_next_end(s, voff, fend, 4)),
    ber_next_end(s, voff, fend, 4), fend);

fn __flt_pop_ok(s:ints, sp:int) -> int =
  sp <= 0 ? 0 :
  ints_get(s, 2064 + sp - 1, 0) == 162 ? (ints_get(s, 2080 + sp - 1, 0) == 1 ? 1 : 0) :
  (ints_get(s, 2080 + sp - 1, 0) >= 1 ? 1 : 0);

fn __flt_pop(s:ints, sp:int) -> ints =
  __flt_pop_ok(s, sp) == 0 ? ints_set(s, 1036, 0) :
  ints_set(s, 1035, sp - 1);

fn __flt_inc_parent(s:ints, sp:int) -> ints =
  sp <= 0 ? s :
  ints_set(s, 2080 + sp - 1, ints_get(s, 2080 + sp - 1, 0) + 1);

fn __flt_push_do(s:ints, sp:int, tag:int, nend:int, voff:int) -> ints =
  ints_set(
    ints_set(
      ints_set(
        ints_set(
          ints_set(__flt_inc_parent(s, sp), 2048 + sp, nend),
          2064 + sp, tag),
        2080 + sp, 0),
      1035, sp + 1),
    1034, voff);

fn __flt_push_compound(s:ints, pos:int, top_end:int, tag:int, sp:int) -> ints =
  sp >= 6 ? ints_set(s, 1036, 0) :
  ber_next_end(s, pos, top_end, tag) < 0 ? ints_set(s, 1036, 0) :
  __flt_push_do(s, sp, tag, ber_next_end(s, pos, top_end, tag), ber_val_off(s, pos, top_end));

fn __flt_leaf_ava_adv(s:ints, sp:int, nend:int) -> ints =
  ints_get(s, 1044, 0) == 0 ? ints_set(s, 1036, 0) :
  ints_set(__flt_inc_parent(s, sp), 1034, nend);

fn __flt_leaf_ava(s:ints, pos:int, top_end:int, tag:int, sp:int) -> ints =
  sp >= 6 ? ints_set(s, 1036, 0) :
  ber_next_end(s, pos, top_end, tag) < 0 ? ints_set(s, 1036, 0) :
  __flt_leaf_ava_adv(
    __chk_ava_s(s, ber_val_off(s, pos, top_end), ber_next_end(s, pos, top_end, tag)),
    sp, ber_next_end(s, pos, top_end, tag));

fn __flt_leaf_pres_adv(s:ints, sp:int, nend:int) -> ints =
  ints_get(s, 1031, 0) == 0 ? ints_set(s, 1036, 0) :
  ints_set(__flt_inc_parent(s, sp), 1034, nend);

fn __flt_leaf_present(s:ints, pos:int, top_end:int, sp:int) -> ints =
  sp >= 6 ? ints_set(s, 1036, 0) :
  ber_next_end(s, pos, top_end, 135) < 0 ? ints_set(s, 1036, 0) :
  ber_next_end(s, pos, top_end, 135) - ber_val_off(s, pos, top_end) <= 0 ? ints_set(s, 1036, 0) :
  __flt_leaf_pres_adv(
    check_safe_s(s, ber_val_off(s, pos, top_end), ber_next_end(s, pos, top_end, 135)),
    sp, ber_next_end(s, pos, top_end, 135));

fn __flt_dispatch_tag(s:ints, pos:int, top_end:int, sp:int, tag:int) -> ints =
  tag == 160 ? __flt_push_compound(s, pos, top_end, 160, sp) :
  tag == 161 ? __flt_push_compound(s, pos, top_end, 161, sp) :
  tag == 162 ? __flt_push_compound(s, pos, top_end, 162, sp) :
  tag == 163 ? __flt_leaf_ava(s, pos, top_end, 163, sp) :
  tag == 165 ? __flt_leaf_ava(s, pos, top_end, 165, sp) :
  tag == 166 ? __flt_leaf_ava(s, pos, top_end, 166, sp) :
  tag == 168 ? __flt_leaf_ava(s, pos, top_end, 168, sp) :
  tag == 135 ? __flt_leaf_present(s, pos, top_end, sp) :
  ints_set(s, 1036, 0);

fn __flt_dispatch(s:ints, pos:int, top_end:int, sp:int) -> ints =
  pos >= top_end ? ints_set(s, 1036, 0) :
  __flt_dispatch_tag(s, pos, top_end, sp, bget(s, pos));

fn __flt_iter(s:ints, k:int) -> ints =
  ints_get(s, 1036, 0) == 0 ? s :
  ints_get(s, 1035, 0) == 0 ? (ints_get(s, 1034, 0) == ints_get(s, 1041, 0) ? s : __flt_dispatch(s, ints_get(s, 1034, 0), ints_get(s, 1041, 0), 0)) :
  ints_get(s, 1034, 0) == ints_get(s, 2048 + ints_get(s, 1035, 0) - 1, 0) ? __flt_pop(s, ints_get(s, 1035, 0)) :
  ints_get(s, 1034, 0) > ints_get(s, 2048 + ints_get(s, 1035, 0) - 1, 0) ? ints_set(s, 1036, 0) :
  __flt_dispatch(s, ints_get(s, 1034, 0), ints_get(s, 2048 + ints_get(s, 1035, 0) - 1, 0), ints_get(s, 1035, 0));

fn __flt_init(s:ints, pos:int, fend:int) -> ints =
  ints_set(ints_set(ints_set(ints_set(s, 1034, pos), 1035, 0), 1036, 1), 1041, fend);

fn __flt_fin(s:ints, fend:int) -> ints =
  ints_get(s, 1036, 0) == 1 ? (ints_get(s, 1035, 0) == 0 ? (ints_get(s, 1034, 0) == fend ? ints_set(s, 1036, 1) : ints_set(s, 1036, 0)) : ints_set(s, 1036, 0)) : ints_set(s, 1036, 0);

fn check_filter_s(s:ints, pos:int, fend:int) -> ints =
  pos >= fend ? ints_set(s, 1036, 0) :
  ber_hdr_size(s, pos, fend) < 0 ? ints_set(s, 1036, 0) :
  ber_read_len_val(s, pos + 1, fend) < 0 ? ints_set(s, 1036, 0) :
  pos + ber_hdr_size(s, pos, fend) + ber_read_len_val(s, pos + 1, fend) != fend ? ints_set(s, 1036, 0) :
  __flt_fin(iterate(__flt_iter, 64, __flt_init(s, pos, fend)), fend);

// --- SearchRequest (0x63) -> sets s[1043] ---
fn __sr_fin(s:ints) -> ints =
  ints_get(s, 1033, 0) == 1 ? set_ok(s, 1) : set_ok(s, 0);

fn __sr_after_flt(s:ints, attrs_pos:int, op_end:int) -> ints =
  ints_get(s, 1036, 0) == 0 ? set_ok(s, 0) :
  __sr_fin(check_attrs_seq_s(s, attrs_pos, op_end));

fn __sr_attrs_s(s:ints, pos:int, op_end:int) -> ints =
  pos >= op_end ? set_ok(s, 0) :
  ber_hdr_size(s, pos, op_end) < 0 ? set_ok(s, 0) :
  ber_read_len_val(s, pos + 1, op_end) < 0 ? set_ok(s, 0) :
  pos + ber_hdr_size(s, pos, op_end) + ber_read_len_val(s, pos + 1, op_end) > op_end ? set_ok(s, 0) :
  __sr_after_flt(
    check_filter_s(s, pos, pos + ber_hdr_size(s, pos, op_end) + ber_read_len_val(s, pos + 1, op_end)),
    pos + ber_hdr_size(s, pos, op_end) + ber_read_len_val(s, pos + 1, op_end), op_end);

fn __sr_bool_s(s:ints, pos:int, op_end:int) -> ints =
  ber_next_end(s, pos, op_end, 1) < 0 ? set_ok(s, 0) :
  ber_next_end(s, pos, op_end, 1) - ber_val_off(s, pos, op_end) != 1 ? set_ok(s, 0) :
  (bget(s, ber_val_off(s, pos, op_end)) == 0 ? 1 : (bget(s, ber_val_off(s, pos, op_end)) == 255 ? 1 : 0)) == 0 ? set_ok(s, 0) :
  __sr_attrs_s(s, ber_next_end(s, pos, op_end, 1), op_end);

fn __sr_time_s(s:ints, pos:int, op_end:int) -> ints =
  ber_next_end(s, pos, op_end, 2) < 0 ? set_ok(s, 0) :
  ber_nn_int_ok(s, ber_val_off(s, pos, op_end), ber_next_end(s, pos, op_end, 2) - ber_val_off(s, pos, op_end), 3600) == 0 ? set_ok(s, 0) :
  __sr_bool_s(s, ber_next_end(s, pos, op_end, 2), op_end);

fn __sr_size_s(s:ints, pos:int, op_end:int) -> ints =
  ber_next_end(s, pos, op_end, 2) < 0 ? set_ok(s, 0) :
  ber_nn_int_ok(s, ber_val_off(s, pos, op_end), ber_next_end(s, pos, op_end, 2) - ber_val_off(s, pos, op_end), 10000) == 0 ? set_ok(s, 0) :
  __sr_time_s(s, ber_next_end(s, pos, op_end, 2), op_end);

fn __sr_deref_s(s:ints, pos:int, op_end:int) -> ints =
  ber_next_end(s, pos, op_end, 10) < 0 ? set_ok(s, 0) :
  ber_next_end(s, pos, op_end, 10) - ber_val_off(s, pos, op_end) != 1 ? set_ok(s, 0) :
  bget(s, ber_val_off(s, pos, op_end)) > 3 ? set_ok(s, 0) :
  __sr_size_s(s, ber_next_end(s, pos, op_end, 10), op_end);

fn __sr_scope_s(s:ints, pos:int, op_end:int) -> ints =
  ber_next_end(s, pos, op_end, 10) < 0 ? set_ok(s, 0) :
  ber_next_end(s, pos, op_end, 10) - ber_val_off(s, pos, op_end) != 1 ? set_ok(s, 0) :
  bget(s, ber_val_off(s, pos, op_end)) > 2 ? set_ok(s, 0) :
  __sr_deref_s(s, ber_next_end(s, pos, op_end, 10), op_end);

fn __sr_after_base(s:ints, next_pos:int, op_end:int) -> ints =
  ints_get(s, 1031, 0) == 0 ? set_ok(s, 0) :
  __sr_scope_s(s, next_pos, op_end);

fn check_search_req_s(s:ints, pos:int, op_end:int) -> ints =
  ber_next_end(s, pos, op_end, 4) < 0 ? set_ok(s, 0) :
  __sr_after_base(
    check_safe_s(s, ber_val_off(s, pos, op_end), ber_next_end(s, pos, op_end, 4)),
    ber_next_end(s, pos, op_end, 4), op_end);

// --- Entry (0x64) / AddRequest (0x68) -> sets s[1043] ---
fn __dn_seq_after(s:ints, next_pos:int, op_end:int) -> ints =
  ints_get(s, 1031, 0) == 0 ? set_ok(s, 0) :
  ber_next_end(s, next_pos, op_end, 48) != op_end ? set_ok(s, 0) :
  set_ok(s, 1);

fn check_dn_and_seq_s(s:ints, pos:int, op_end:int) -> ints =
  ber_next_end(s, pos, op_end, 4) < 0 ? set_ok(s, 0) :
  __dn_seq_after(
    check_safe_s(s, ber_val_off(s, pos, op_end), ber_next_end(s, pos, op_end, 4)),
    ber_next_end(s, pos, op_end, 4), op_end);

// --- DelRequest (0x4A) -> sets s[1043] ---
fn __del_fin(s:ints) -> ints =
  ints_get(s, 1031, 0) == 1 ? set_ok(s, 1) : set_ok(s, 0);

fn check_del_req_s(s:ints, voff:int, op_end:int) -> ints =
  op_end - voff <= 0 ? set_ok(s, 0) :
  __del_fin(check_safe_s(s, voff, op_end));

// --- Top-level LDAPv3 Message Validator -> sets s[1043] ---
fn __check_op_s(s:ints, pos:int, outer_end:int) -> ints =
  pos >= outer_end ? set_ok(s, 0) :
  ber_hdr_size(s, pos, outer_end) < 0 ? set_ok(s, 0) :
  ber_read_len_val(s, pos + 1, outer_end) < 0 ? set_ok(s, 0) :
  pos + ber_hdr_size(s, pos, outer_end) + ber_read_len_val(s, pos + 1, outer_end) != outer_end ? set_ok(s, 0) :
  bget(s, pos) == 96  ? check_bind_req_s(s, ber_val_off(s, pos, outer_end), outer_end) :
  bget(s, pos) == 97  ? check_ldap_result_s(s, ber_val_off(s, pos, outer_end), outer_end) :
  bget(s, pos) == 99  ? check_search_req_s(s, ber_val_off(s, pos, outer_end), outer_end) :
  bget(s, pos) == 100 ? check_dn_and_seq_s(s, ber_val_off(s, pos, outer_end), outer_end) :
  bget(s, pos) == 101 ? check_ldap_result_s(s, ber_val_off(s, pos, outer_end), outer_end) :
  bget(s, pos) == 66  ? (ber_val_off(s, pos, outer_end) == outer_end ? set_ok(s, 1) : set_ok(s, 0)) :
  bget(s, pos) == 104 ? check_dn_and_seq_s(s, ber_val_off(s, pos, outer_end), outer_end) :
  bget(s, pos) == 74  ? check_del_req_s(s, ber_val_off(s, pos, outer_end), outer_end) :
  set_ok(s, 0);

fn __check_msgid_s(s:ints, pos:int, outer_end:int) -> ints =
  ber_next_end(s, pos, outer_end, 2) < 0 ? set_ok(s, 0) :
  ber_pos_int_ok(s, ber_val_off(s, pos, outer_end), ber_next_end(s, pos, outer_end, 2) - ber_val_off(s, pos, outer_end)) == 0 ? set_ok(s, 0) :
  __check_op_s(s, ber_next_end(s, pos, outer_end, 2), outer_end);

fn validate_ldap_msg_s(s:ints, msg_len:int) -> ints =
  msg_len <= 0 ? set_ok(s, 0) :
  msg_len > 512 ? set_ok(s, 0) :
  ber_next_end(s, 0, msg_len, 48) != msg_len ? set_ok(s, 0) :
  __check_msgid_s(s, ber_val_off(s, 0, msg_len), msg_len);

fn rec(s:ints, idx:int, ok:int) -> ints =
  ints_set(s, 7943 + idx, ok);


// Check 1: pos_bind_req (expect 1, len=47)
fn __ld_1(s:ints) -> ints = ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 0, 48), 1, 45), 2, 2), 3, 1), 4, 1), 5, 96), 6, 40), 7, 2), 8, 1), 9, 3), 10, 4), 11, 26), 12, 99), 13, 110), 14, 61), 15, 97), 16, 100), 17, 109), 18, 105), 19, 110), 20, 44), 21, 100), 22, 99), 23, 61), 24, 101), 25, 120), 26, 97), 27, 109), 28, 112), 29, 108), 30, 101), 31, 44), 32, 100), 33, 99), 34, 61), 35, 111), 36, 114), 37, 103), 38, 128), 39, 7), 40, 115), 41, 51), 42, 99), 43, 114), 44, 51), 45, 116), 46, 33);

fn __chk_1_rec(s:ints) -> ints =
  ints_get(s, 1043, 0) == 1 ? rec(s, 1, 1) : rec(s, 1, 0);
fn __chk_1(s:ints) -> ints =
  __chk_1_rec(validate_ldap_msg_s(__ld_1(s), 47));
// Check 2: pos_bind_resp (expect 1, len=14)
fn __ld_2(s:ints) -> ints = ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 0, 48), 1, 12), 2, 2), 3, 1), 4, 2), 5, 97), 6, 7), 7, 10), 8, 1), 9, 0), 10, 4), 11, 0), 12, 4), 13, 0);

fn __chk_2_rec(s:ints) -> ints =
  ints_get(s, 1043, 0) == 1 ? rec(s, 2, 1) : rec(s, 2, 0);
fn __chk_2(s:ints) -> ints =
  __chk_2_rec(validate_ldap_msg_s(__ld_2(s), 14));
// Check 3: pos_search_eq (expect 1, len=67)
fn __ld_3(s:ints) -> ints = ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 0, 48), 1, 65), 2, 2), 3, 1), 4, 3), 5, 99), 6, 60), 7, 4), 8, 17), 9, 100), 10, 99), 11, 61), 12, 101), 13, 120), 14, 97), 15, 109), 16, 112), 17, 108), 18, 101), 19, 44), 20, 100), 21, 99), 22, 61), 23, 111), 24, 114), 25, 103), 26, 10), 27, 1), 28, 2), 29, 10), 30, 1), 31, 0), 32, 2), 33, 1), 34, 100), 35, 2), 36, 1), 37, 30), 38, 1), 39, 1), 40, 0), 41, 163), 42, 12), 43, 4), 44, 3), 45, 117), 46, 105), 47, 100), 48, 4), 49, 5), 50, 97), 51, 108), 52, 105), 53, 99), 54, 101), 55, 48), 56, 10), 57, 4), 58, 2), 59, 99), 60, 110), 61, 4), 62, 4), 63, 109), 64, 97), 65, 105), 66, 108);

fn __chk_3_rec(s:ints) -> ints =
  ints_get(s, 1043, 0) == 1 ? rec(s, 3, 1) : rec(s, 3, 0);
fn __chk_3(s:ints) -> ints =
  __chk_3_rec(validate_ldap_msg_s(__ld_3(s), 67));
// Check 4: pos_search_present (expect 1, len=65)
fn __ld_4(s:ints) -> ints = ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 0, 48), 1, 63), 2, 2), 3, 1), 4, 4), 5, 99), 6, 58), 7, 4), 8, 26), 9, 111), 10, 117), 11, 61), 12, 117), 13, 115), 14, 101), 15, 114), 16, 115), 17, 44), 18, 100), 19, 99), 20, 61), 21, 101), 22, 120), 23, 97), 24, 109), 25, 112), 26, 108), 27, 101), 28, 44), 29, 100), 30, 99), 31, 61), 32, 111), 33, 114), 34, 103), 35, 10), 36, 1), 37, 1), 38, 10), 39, 1), 40, 1), 41, 2), 42, 1), 43, 0), 44, 2), 45, 1), 46, 0), 47, 1), 48, 1), 49, 255), 50, 135), 51, 11), 52, 111), 53, 98), 54, 106), 55, 101), 56, 99), 57, 116), 58, 67), 59, 108), 60, 97), 61, 115), 62, 115), 63, 48), 64, 0);

fn __chk_4_rec(s:ints) -> ints =
  ints_get(s, 1043, 0) == 1 ? rec(s, 4, 1) : rec(s, 4, 0);
fn __chk_4(s:ints) -> ints =
  __chk_4_rec(validate_ldap_msg_s(__ld_4(s), 65));
// Check 5: pos_search_and_or_not (expect 1, len=94)
fn __ld_5(s:ints) -> ints = ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 0, 48), 1, 92), 2, 2), 3, 1), 4, 5), 5, 99), 6, 87), 7, 4), 8, 17), 9, 100), 10, 99), 11, 61), 12, 101), 13, 120), 14, 97), 15, 109), 16, 112), 17, 108), 18, 101), 19, 44), 20, 100), 21, 99), 22, 61), 23, 111), 24, 114), 25, 103), 26, 10), 27, 1), 28, 0), 29, 10), 30, 1), 31, 3), 32, 2), 33, 1), 34, 50), 35, 2), 36, 1), 37, 10), 38, 1), 39, 1), 40, 0), 41, 160), 42, 49), 43, 163), 44, 21), 45, 4), 46, 11), 47, 111), 48, 98), 49, 106), 50, 101), 51, 99), 52, 116), 53, 67), 54, 108), 55, 97), 56, 115), 57, 115), 58, 4), 59, 6), 60, 112), 61, 101), 62, 114), 63, 115), 64, 111), 65, 110), 66, 161), 67, 24), 68, 163), 69, 10), 70, 4), 71, 3), 72, 117), 73, 105), 74, 100), 75, 4), 76, 3), 77, 98), 78, 111), 79, 98), 80, 162), 81, 10), 82, 135), 83, 8), 84, 100), 85, 105), 86, 115), 87, 97), 88, 98), 89, 108), 90, 101), 91, 100), 92, 48), 93, 0);

fn __chk_5_rec(s:ints) -> ints =
  ints_get(s, 1043, 0) == 1 ? rec(s, 5, 1) : rec(s, 5, 0);
fn __chk_5(s:ints) -> ints =
  __chk_5_rec(validate_ldap_msg_s(__ld_5(s), 94));
// Check 6: pos_search_depth_6 (expect 1, len=45)
fn __ld_6(s:ints) -> ints = ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 0, 48), 1, 43), 2, 2), 3, 1), 4, 6), 5, 99), 6, 38), 7, 4), 8, 5), 9, 100), 10, 99), 11, 61), 12, 101), 13, 120), 14, 10), 15, 1), 16, 0), 17, 10), 18, 1), 19, 0), 20, 2), 21, 1), 22, 1), 23, 2), 24, 1), 25, 1), 26, 1), 27, 1), 28, 0), 29, 162), 30, 12), 31, 162), 32, 10), 33, 162), 34, 8), 35, 162), 36, 6), 37, 162), 38, 4), 39, 135), 40, 2), 41, 99), 42, 110), 43, 48), 44, 0);

fn __chk_6_rec(s:ints) -> ints =
  ints_get(s, 1043, 0) == 1 ? rec(s, 6, 1) : rec(s, 6, 0);
fn __chk_6(s:ints) -> ints =
  __chk_6_rec(validate_ldap_msg_s(__ld_6(s), 45));
// Check 7: pos_search_result_entry (expect 1, len=38)
fn __ld_7(s:ints) -> ints = ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 0, 48), 1, 36), 2, 2), 3, 1), 4, 7), 5, 100), 6, 31), 7, 4), 8, 27), 9, 117), 10, 105), 11, 100), 12, 61), 13, 97), 14, 108), 15, 105), 16, 99), 17, 101), 18, 44), 19, 100), 20, 99), 21, 61), 22, 101), 23, 120), 24, 97), 25, 109), 26, 112), 27, 108), 28, 101), 29, 44), 30, 100), 31, 99), 32, 61), 33, 111), 34, 114), 35, 103), 36, 48), 37, 0);

fn __chk_7_rec(s:ints) -> ints =
  ints_get(s, 1043, 0) == 1 ? rec(s, 7, 1) : rec(s, 7, 0);
fn __chk_7(s:ints) -> ints =
  __chk_7_rec(validate_ldap_msg_s(__ld_7(s), 38));
// Check 8: pos_search_result_done (expect 1, len=16)
fn __ld_8(s:ints) -> ints = ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 0, 48), 1, 14), 2, 2), 3, 1), 4, 8), 5, 101), 6, 9), 7, 10), 8, 1), 9, 0), 10, 4), 11, 0), 12, 4), 13, 2), 14, 111), 15, 107);

fn __chk_8_rec(s:ints) -> ints =
  ints_get(s, 1043, 0) == 1 ? rec(s, 8, 1) : rec(s, 8, 0);
fn __chk_8(s:ints) -> ints =
  __chk_8_rec(validate_ldap_msg_s(__ld_8(s), 16));
// Check 9: pos_unbind_req (expect 1, len=7)
fn __ld_9(s:ints) -> ints = ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 0, 48), 1, 5), 2, 2), 3, 1), 4, 9), 5, 66), 6, 0);

fn __chk_9_rec(s:ints) -> ints =
  ints_get(s, 1043, 0) == 1 ? rec(s, 9, 1) : rec(s, 9, 0);
fn __chk_9(s:ints) -> ints =
  __chk_9_rec(validate_ldap_msg_s(__ld_9(s), 7));
// Check 10: pos_add_req (expect 1, len=36)
fn __ld_10(s:ints) -> ints = ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 0, 48), 1, 34), 2, 2), 3, 1), 4, 10), 5, 104), 6, 29), 7, 4), 8, 25), 9, 117), 10, 105), 11, 100), 12, 61), 13, 110), 14, 101), 15, 119), 16, 44), 17, 100), 18, 99), 19, 61), 20, 101), 21, 120), 22, 97), 23, 109), 24, 112), 25, 108), 26, 101), 27, 44), 28, 100), 29, 99), 30, 61), 31, 111), 32, 114), 33, 103), 34, 48), 35, 0);

fn __chk_10_rec(s:ints) -> ints =
  ints_get(s, 1043, 0) == 1 ? rec(s, 10, 1) : rec(s, 10, 0);
fn __chk_10(s:ints) -> ints =
  __chk_10_rec(validate_ldap_msg_s(__ld_10(s), 36));
// Check 11: pos_del_req (expect 1, len=35)
fn __ld_11(s:ints) -> ints = ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 0, 48), 1, 33), 2, 2), 3, 4), 4, 127), 5, 255), 6, 255), 7, 255), 8, 74), 9, 25), 10, 117), 11, 105), 12, 100), 13, 61), 14, 111), 15, 108), 16, 100), 17, 44), 18, 100), 19, 99), 20, 61), 21, 101), 22, 120), 23, 97), 24, 109), 25, 112), 26, 108), 27, 101), 28, 44), 29, 100), 30, 99), 31, 61), 32, 111), 33, 114), 34, 103);

fn __chk_11_rec(s:ints) -> ints =
  ints_get(s, 1043, 0) == 1 ? rec(s, 11, 1) : rec(s, 11, 0);
fn __chk_11(s:ints) -> ints =
  __chk_11_rec(validate_ldap_msg_s(__ld_11(s), 35));
// Check 12: neg_empty (expect 0, len=0)
fn __ld_12(s:ints) -> ints = s;

fn __chk_12_rec(s:ints) -> ints =
  ints_get(s, 1043, 0) == 0 ? rec(s, 12, 1) : rec(s, 12, 0);
fn __chk_12(s:ints) -> ints =
  __chk_12_rec(validate_ldap_msg_s(__ld_12(s), 0));
// Check 13: neg_not_sequence (expect 0, len=7)
fn __ld_13(s:ints) -> ints = ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 0, 49), 1, 5), 2, 2), 3, 1), 4, 1), 5, 66), 6, 0);

fn __chk_13_rec(s:ints) -> ints =
  ints_get(s, 1043, 0) == 0 ? rec(s, 13, 1) : rec(s, 13, 0);
fn __chk_13(s:ints) -> ints =
  __chk_13_rec(validate_ldap_msg_s(__ld_13(s), 7));
// Check 14: neg_indefinite_outer (expect 0, len=9)
fn __ld_14(s:ints) -> ints = ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 0, 48), 1, 128), 2, 2), 3, 1), 4, 1), 5, 66), 6, 0), 7, 0), 8, 0);

fn __chk_14_rec(s:ints) -> ints =
  ints_get(s, 1043, 0) == 0 ? rec(s, 14, 1) : rec(s, 14, 0);
fn __chk_14(s:ints) -> ints =
  __chk_14_rec(validate_ldap_msg_s(__ld_14(s), 9));
// Check 15: neg_outer_truncated (expect 0, len=7)
fn __ld_15(s:ints) -> ints = ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 0, 48), 1, 16), 2, 2), 3, 1), 4, 1), 5, 66), 6, 0);

fn __chk_15_rec(s:ints) -> ints =
  ints_get(s, 1043, 0) == 0 ? rec(s, 15, 1) : rec(s, 15, 0);
fn __chk_15(s:ints) -> ints =
  __chk_15_rec(validate_ldap_msg_s(__ld_15(s), 7));
// Check 16: neg_outer_trailing (expect 0, len=8)
fn __ld_16(s:ints) -> ints = ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 0, 48), 1, 5), 2, 2), 3, 1), 4, 1), 5, 66), 6, 0), 7, 0);

fn __chk_16_rec(s:ints) -> ints =
  ints_get(s, 1043, 0) == 0 ? rec(s, 16, 1) : rec(s, 16, 0);
fn __chk_16(s:ints) -> ints =
  __chk_16_rec(validate_ldap_msg_s(__ld_16(s), 8));
// Check 17: neg_msgid_zero (expect 0, len=7)
fn __ld_17(s:ints) -> ints = ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 0, 48), 1, 5), 2, 2), 3, 1), 4, 0), 5, 66), 6, 0);

fn __chk_17_rec(s:ints) -> ints =
  ints_get(s, 1043, 0) == 0 ? rec(s, 17, 1) : rec(s, 17, 0);
fn __chk_17(s:ints) -> ints =
  __chk_17_rec(validate_ldap_msg_s(__ld_17(s), 7));
// Check 18: neg_msgid_negative (expect 0, len=7)
fn __ld_18(s:ints) -> ints = ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 0, 48), 1, 5), 2, 2), 3, 1), 4, 255), 5, 66), 6, 0);

fn __chk_18_rec(s:ints) -> ints =
  ints_get(s, 1043, 0) == 0 ? rec(s, 18, 1) : rec(s, 18, 0);
fn __chk_18(s:ints) -> ints =
  __chk_18_rec(validate_ldap_msg_s(__ld_18(s), 7));
// Check 19: neg_msgid_nonminimal (expect 0, len=8)
fn __ld_19(s:ints) -> ints = ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 0, 48), 1, 6), 2, 2), 3, 2), 4, 0), 5, 1), 6, 66), 7, 0);

fn __chk_19_rec(s:ints) -> ints =
  ints_get(s, 1043, 0) == 0 ? rec(s, 19, 1) : rec(s, 19, 0);
fn __chk_19(s:ints) -> ints =
  __chk_19_rec(validate_ldap_msg_s(__ld_19(s), 8));
// Check 20: neg_msgid_too_long (expect 0, len=11)
fn __ld_20(s:ints) -> ints = ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 0, 48), 1, 9), 2, 2), 3, 5), 4, 1), 5, 0), 6, 0), 7, 0), 8, 0), 9, 66), 10, 0);

fn __chk_20_rec(s:ints) -> ints =
  ints_get(s, 1043, 0) == 0 ? rec(s, 20, 1) : rec(s, 20, 0);
fn __chk_20(s:ints) -> ints =
  __chk_20_rec(validate_ldap_msg_s(__ld_20(s), 11));
// Check 21: neg_unknown_op_tag (expect 0, len=7)
fn __ld_21(s:ints) -> ints = ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 0, 48), 1, 5), 2, 2), 3, 1), 4, 1), 5, 102), 6, 0);

fn __chk_21_rec(s:ints) -> ints =
  ints_get(s, 1043, 0) == 0 ? rec(s, 21, 1) : rec(s, 21, 0);
fn __chk_21(s:ints) -> ints =
  __chk_21_rec(validate_ldap_msg_s(__ld_21(s), 7));
// Check 22: neg_indefinite_op (expect 0, len=9)
fn __ld_22(s:ints) -> ints = ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 0, 48), 1, 7), 2, 2), 3, 1), 4, 1), 5, 96), 6, 128), 7, 0), 8, 0);

fn __chk_22_rec(s:ints) -> ints =
  ints_get(s, 1043, 0) == 0 ? rec(s, 22, 1) : rec(s, 22, 0);
fn __chk_22(s:ints) -> ints =
  __chk_22_rec(validate_ldap_msg_s(__ld_22(s), 9));
// Check 23: neg_bind_version_2 (expect 0, len=20)
fn __ld_23(s:ints) -> ints = ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 0, 48), 1, 18), 2, 2), 3, 1), 4, 1), 5, 96), 6, 13), 7, 2), 8, 1), 9, 2), 10, 4), 11, 4), 12, 99), 13, 110), 14, 61), 15, 97), 16, 128), 17, 2), 18, 112), 19, 119);

fn __chk_23_rec(s:ints) -> ints =
  ints_get(s, 1043, 0) == 0 ? rec(s, 23, 1) : rec(s, 23, 0);
fn __chk_23(s:ints) -> ints =
  __chk_23_rec(validate_ldap_msg_s(__ld_23(s), 20));
// Check 24: neg_bind_empty_pw (expect 0, len=28)
fn __ld_24(s:ints) -> ints = ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 0, 48), 1, 26), 2, 2), 3, 1), 4, 1), 5, 96), 6, 21), 7, 2), 8, 1), 9, 3), 10, 4), 11, 14), 12, 99), 13, 110), 14, 61), 15, 97), 16, 100), 17, 109), 18, 105), 19, 110), 20, 44), 21, 100), 22, 99), 23, 61), 24, 101), 25, 120), 26, 128), 27, 0);

fn __chk_24_rec(s:ints) -> ints =
  ints_get(s, 1043, 0) == 0 ? rec(s, 24, 1) : rec(s, 24, 0);
fn __chk_24(s:ints) -> ints =
  __chk_24_rec(validate_ldap_msg_s(__ld_24(s), 28));
// Check 25: neg_bind_dn_nul (expect 0, len=29)
fn __ld_25(s:ints) -> ints = ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 0, 48), 1, 27), 2, 2), 3, 1), 4, 1), 5, 96), 6, 22), 7, 2), 8, 1), 9, 3), 10, 4), 11, 13), 12, 99), 13, 110), 14, 61), 15, 97), 16, 100), 17, 109), 18, 105), 19, 110), 20, 0), 21, 101), 22, 118), 23, 105), 24, 108), 25, 128), 26, 2), 27, 112), 28, 119);

fn __chk_25_rec(s:ints) -> ints =
  ints_get(s, 1043, 0) == 0 ? rec(s, 25, 1) : rec(s, 25, 0);
fn __chk_25(s:ints) -> ints =
  __chk_25_rec(validate_ldap_msg_s(__ld_25(s), 29));
// Check 26: neg_bind_dn_crlf (expect 0, len=29)
fn __ld_26(s:ints) -> ints = ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 0, 48), 1, 27), 2, 2), 3, 1), 4, 1), 5, 96), 6, 22), 7, 2), 8, 1), 9, 3), 10, 4), 11, 13), 12, 99), 13, 110), 14, 61), 15, 97), 16, 100), 17, 109), 18, 105), 19, 110), 20, 13), 21, 10), 22, 105), 23, 110), 24, 106), 25, 128), 26, 2), 27, 112), 28, 119);

fn __chk_26_rec(s:ints) -> ints =
  ints_get(s, 1043, 0) == 0 ? rec(s, 26, 1) : rec(s, 26, 0);
fn __chk_26(s:ints) -> ints =
  __chk_26_rec(validate_ldap_msg_s(__ld_26(s), 29));
// Check 27: neg_bind_bad_auth_tag (expect 0, len=20)
fn __ld_27(s:ints) -> ints = ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 0, 48), 1, 18), 2, 2), 3, 1), 4, 1), 5, 96), 6, 13), 7, 2), 8, 1), 9, 3), 10, 4), 11, 4), 12, 99), 13, 110), 14, 61), 15, 97), 16, 129), 17, 2), 18, 112), 19, 119);

fn __chk_27_rec(s:ints) -> ints =
  ints_get(s, 1043, 0) == 0 ? rec(s, 27, 1) : rec(s, 27, 0);
fn __chk_27(s:ints) -> ints =
  __chk_27_rec(validate_ldap_msg_s(__ld_27(s), 20));
// Check 28: neg_bind_trailing (expect 0, len=21)
fn __ld_28(s:ints) -> ints = ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 0, 48), 1, 19), 2, 2), 3, 1), 4, 1), 5, 96), 6, 14), 7, 2), 8, 1), 9, 3), 10, 4), 11, 4), 12, 99), 13, 110), 14, 61), 15, 97), 16, 128), 17, 2), 18, 112), 19, 119), 20, 0);

fn __chk_28_rec(s:ints) -> ints =
  ints_get(s, 1043, 0) == 0 ? rec(s, 28, 1) : rec(s, 28, 0);
fn __chk_28(s:ints) -> ints =
  __chk_28_rec(validate_ldap_msg_s(__ld_28(s), 21));
// Check 29: neg_unbind_nonempty (expect 0, len=8)
fn __ld_29(s:ints) -> ints = ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 0, 48), 1, 6), 2, 2), 3, 1), 4, 1), 5, 66), 6, 1), 7, 0);

fn __chk_29_rec(s:ints) -> ints =
  ints_get(s, 1043, 0) == 0 ? rec(s, 29, 1) : rec(s, 29, 0);
fn __chk_29(s:ints) -> ints =
  __chk_29_rec(validate_ldap_msg_s(__ld_29(s), 8));
// Check 30: neg_del_empty (expect 0, len=7)
fn __ld_30(s:ints) -> ints = ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 0, 48), 1, 5), 2, 2), 3, 1), 4, 1), 5, 74), 6, 0);

fn __chk_30_rec(s:ints) -> ints =
  ints_get(s, 1043, 0) == 0 ? rec(s, 30, 1) : rec(s, 30, 0);
fn __chk_30(s:ints) -> ints =
  __chk_30_rec(validate_ldap_msg_s(__ld_30(s), 7));
// Check 31: neg_del_nul (expect 0, len=14)
fn __ld_31(s:ints) -> ints = ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 0, 48), 1, 12), 2, 2), 3, 1), 4, 1), 5, 74), 6, 7), 7, 117), 8, 105), 9, 100), 10, 61), 11, 97), 12, 0), 13, 98);

fn __chk_31_rec(s:ints) -> ints =
  ints_get(s, 1043, 0) == 0 ? rec(s, 31, 1) : rec(s, 31, 0);
fn __chk_31(s:ints) -> ints =
  __chk_31_rec(validate_ldap_msg_s(__ld_31(s), 14));
// Check 32: neg_add_dn_ctrl (expect 0, len=18)
fn __ld_32(s:ints) -> ints = ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 0, 48), 1, 16), 2, 2), 3, 1), 4, 1), 5, 104), 6, 11), 7, 4), 8, 7), 9, 117), 10, 105), 11, 100), 12, 61), 13, 97), 14, 1), 15, 98), 16, 48), 17, 0);

fn __chk_32_rec(s:ints) -> ints =
  ints_get(s, 1043, 0) == 0 ? rec(s, 32, 1) : rec(s, 32, 0);
fn __chk_32(s:ints) -> ints =
  __chk_32_rec(validate_ldap_msg_s(__ld_32(s), 18));
// Check 33: neg_entry_dn_nul (expect 0, len=18)
fn __ld_33(s:ints) -> ints = ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 0, 48), 1, 16), 2, 2), 3, 1), 4, 1), 5, 100), 6, 11), 7, 4), 8, 7), 9, 117), 10, 105), 11, 100), 12, 61), 13, 97), 14, 0), 15, 98), 16, 48), 17, 0);

fn __chk_33_rec(s:ints) -> ints =
  ints_get(s, 1043, 0) == 0 ? rec(s, 33, 1) : rec(s, 33, 0);
fn __chk_33(s:ints) -> ints =
  __chk_33_rec(validate_ldap_msg_s(__ld_33(s), 18));
// Check 34: neg_search_base_nul (expect 0, len=36)
fn __ld_34(s:ints) -> ints = ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 0, 48), 1, 34), 2, 2), 3, 1), 4, 1), 5, 99), 6, 29), 7, 4), 8, 6), 9, 100), 10, 99), 11, 61), 12, 97), 13, 0), 14, 98), 15, 10), 16, 1), 17, 0), 18, 10), 19, 1), 20, 0), 21, 2), 22, 1), 23, 10), 24, 2), 25, 1), 26, 10), 27, 1), 28, 1), 29, 0), 30, 135), 31, 2), 32, 99), 33, 110), 34, 48), 35, 0);

fn __chk_34_rec(s:ints) -> ints =
  ints_get(s, 1043, 0) == 0 ? rec(s, 34, 1) : rec(s, 34, 0);
fn __chk_34(s:ints) -> ints =
  __chk_34_rec(validate_ldap_msg_s(__ld_34(s), 36));
// Check 35: neg_search_scope_3 (expect 0, len=34)
fn __ld_35(s:ints) -> ints = ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 0, 48), 1, 32), 2, 2), 3, 1), 4, 1), 5, 99), 6, 27), 7, 4), 8, 4), 9, 100), 10, 99), 11, 61), 12, 97), 13, 10), 14, 1), 15, 3), 16, 10), 17, 1), 18, 0), 19, 2), 20, 1), 21, 10), 22, 2), 23, 1), 24, 10), 25, 1), 26, 1), 27, 0), 28, 135), 29, 2), 30, 99), 31, 110), 32, 48), 33, 0);

fn __chk_35_rec(s:ints) -> ints =
  ints_get(s, 1043, 0) == 0 ? rec(s, 35, 1) : rec(s, 35, 0);
fn __chk_35(s:ints) -> ints =
  __chk_35_rec(validate_ldap_msg_s(__ld_35(s), 34));
// Check 36: neg_search_deref_4 (expect 0, len=34)
fn __ld_36(s:ints) -> ints = ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 0, 48), 1, 32), 2, 2), 3, 1), 4, 1), 5, 99), 6, 27), 7, 4), 8, 4), 9, 100), 10, 99), 11, 61), 12, 97), 13, 10), 14, 1), 15, 0), 16, 10), 17, 1), 18, 4), 19, 2), 20, 1), 21, 10), 22, 2), 23, 1), 24, 10), 25, 1), 26, 1), 27, 0), 28, 135), 29, 2), 30, 99), 31, 110), 32, 48), 33, 0);

fn __chk_36_rec(s:ints) -> ints =
  ints_get(s, 1043, 0) == 0 ? rec(s, 36, 1) : rec(s, 36, 0);
fn __chk_36(s:ints) -> ints =
  __chk_36_rec(validate_ldap_msg_s(__ld_36(s), 34));
// Check 37: neg_search_sizelimit_neg (expect 0, len=34)
fn __ld_37(s:ints) -> ints = ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 0, 48), 1, 32), 2, 2), 3, 1), 4, 1), 5, 99), 6, 27), 7, 4), 8, 4), 9, 100), 10, 99), 11, 61), 12, 97), 13, 10), 14, 1), 15, 0), 16, 10), 17, 1), 18, 0), 19, 2), 20, 1), 21, 255), 22, 2), 23, 1), 24, 10), 25, 1), 26, 1), 27, 0), 28, 135), 29, 2), 30, 99), 31, 110), 32, 48), 33, 0);

fn __chk_37_rec(s:ints) -> ints =
  ints_get(s, 1043, 0) == 0 ? rec(s, 37, 1) : rec(s, 37, 0);
fn __chk_37(s:ints) -> ints =
  __chk_37_rec(validate_ldap_msg_s(__ld_37(s), 34));
// Check 38: neg_search_timelimit_huge (expect 0, len=35)
fn __ld_38(s:ints) -> ints = ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 0, 48), 1, 33), 2, 2), 3, 1), 4, 1), 5, 99), 6, 28), 7, 4), 8, 4), 9, 100), 10, 99), 11, 61), 12, 97), 13, 10), 14, 1), 15, 0), 16, 10), 17, 1), 18, 0), 19, 2), 20, 1), 21, 10), 22, 2), 23, 2), 24, 39), 25, 15), 26, 1), 27, 1), 28, 0), 29, 135), 30, 2), 31, 99), 32, 110), 33, 48), 34, 0);

fn __chk_38_rec(s:ints) -> ints =
  ints_get(s, 1043, 0) == 0 ? rec(s, 38, 1) : rec(s, 38, 0);
fn __chk_38(s:ints) -> ints =
  __chk_38_rec(validate_ldap_msg_s(__ld_38(s), 35));
// Check 39: neg_search_bad_bool (expect 0, len=34)
fn __ld_39(s:ints) -> ints = ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 0, 48), 1, 32), 2, 2), 3, 1), 4, 1), 5, 99), 6, 27), 7, 4), 8, 4), 9, 100), 10, 99), 11, 61), 12, 97), 13, 10), 14, 1), 15, 0), 16, 10), 17, 1), 18, 0), 19, 2), 20, 1), 21, 1), 22, 2), 23, 1), 24, 1), 25, 1), 26, 1), 27, 1), 28, 135), 29, 2), 30, 99), 31, 110), 32, 48), 33, 0);

fn __chk_39_rec(s:ints) -> ints =
  ints_get(s, 1043, 0) == 0 ? rec(s, 39, 1) : rec(s, 39, 0);
fn __chk_39(s:ints) -> ints =
  __chk_39_rec(validate_ldap_msg_s(__ld_39(s), 34));
// Check 40: neg_filter_depth_7 (expect 0, len=46)
fn __ld_40(s:ints) -> ints = ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 0, 48), 1, 44), 2, 2), 3, 1), 4, 1), 5, 99), 6, 39), 7, 4), 8, 4), 9, 100), 10, 99), 11, 61), 12, 97), 13, 10), 14, 1), 15, 0), 16, 10), 17, 1), 18, 0), 19, 2), 20, 1), 21, 1), 22, 2), 23, 1), 24, 1), 25, 1), 26, 1), 27, 0), 28, 162), 29, 14), 30, 162), 31, 12), 32, 162), 33, 10), 34, 162), 35, 8), 36, 162), 37, 6), 38, 162), 39, 4), 40, 135), 41, 2), 42, 99), 43, 110), 44, 48), 45, 0);

fn __chk_40_rec(s:ints) -> ints =
  ints_get(s, 1043, 0) == 0 ? rec(s, 40, 1) : rec(s, 40, 0);
fn __chk_40(s:ints) -> ints =
  __chk_40_rec(validate_ldap_msg_s(__ld_40(s), 46));
// Check 41: neg_filter_empty_and (expect 0, len=32)
fn __ld_41(s:ints) -> ints = ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 0, 48), 1, 30), 2, 2), 3, 1), 4, 1), 5, 99), 6, 25), 7, 4), 8, 4), 9, 100), 10, 99), 11, 61), 12, 97), 13, 10), 14, 1), 15, 0), 16, 10), 17, 1), 18, 0), 19, 2), 20, 1), 21, 1), 22, 2), 23, 1), 24, 1), 25, 1), 26, 1), 27, 0), 28, 160), 29, 0), 30, 48), 31, 0);

fn __chk_41_rec(s:ints) -> ints =
  ints_get(s, 1043, 0) == 0 ? rec(s, 41, 1) : rec(s, 41, 0);
fn __chk_41(s:ints) -> ints =
  __chk_41_rec(validate_ldap_msg_s(__ld_41(s), 32));
// Check 42: neg_filter_nul_val (expect 0, len=46)
fn __ld_42(s:ints) -> ints = ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 0, 48), 1, 44), 2, 2), 3, 1), 4, 1), 5, 99), 6, 39), 7, 4), 8, 4), 9, 100), 10, 99), 11, 61), 12, 97), 13, 10), 14, 1), 15, 0), 16, 10), 17, 1), 18, 0), 19, 2), 20, 1), 21, 1), 22, 2), 23, 1), 24, 1), 25, 1), 26, 1), 27, 0), 28, 163), 29, 14), 30, 4), 31, 3), 32, 117), 33, 105), 34, 100), 35, 4), 36, 7), 37, 97), 38, 100), 39, 109), 40, 105), 41, 110), 42, 0), 43, 120), 44, 48), 45, 0);

fn __chk_42_rec(s:ints) -> ints =
  ints_get(s, 1043, 0) == 0 ? rec(s, 42, 1) : rec(s, 42, 0);
fn __chk_42(s:ints) -> ints =
  __chk_42_rec(validate_ldap_msg_s(__ld_42(s), 46));
// Check 43: neg_filter_bad_tag (expect 0, len=36)
fn __ld_43(s:ints) -> ints = ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 0, 48), 1, 34), 2, 2), 3, 1), 4, 1), 5, 99), 6, 29), 7, 4), 8, 4), 9, 100), 10, 99), 11, 61), 12, 97), 13, 10), 14, 1), 15, 0), 16, 10), 17, 1), 18, 0), 19, 2), 20, 1), 21, 1), 22, 2), 23, 1), 24, 1), 25, 1), 26, 1), 27, 0), 28, 169), 29, 4), 30, 4), 31, 2), 32, 99), 33, 110), 34, 48), 35, 0);

fn __chk_43_rec(s:ints) -> ints =
  ints_get(s, 1043, 0) == 0 ? rec(s, 43, 1) : rec(s, 43, 0);
fn __chk_43(s:ints) -> ints =
  __chk_43_rec(validate_ldap_msg_s(__ld_43(s), 36));
fn __run_b0(s:ints) -> ints = __chk_7(__chk_6(__chk_5(__chk_4(__chk_3(__chk_2(__chk_1(s)))))));
fn __run_b1(s:ints) -> ints = __chk_14(__chk_13(__chk_12(__chk_11(__chk_10(__chk_9(__chk_8(s)))))));
fn __run_b2(s:ints) -> ints = __chk_21(__chk_20(__chk_19(__chk_18(__chk_17(__chk_16(__chk_15(s)))))));
fn __run_b3(s:ints) -> ints = __chk_28(__chk_27(__chk_26(__chk_25(__chk_24(__chk_23(__chk_22(s)))))));
fn __run_b4(s:ints) -> ints = __chk_35(__chk_34(__chk_33(__chk_32(__chk_31(__chk_30(__chk_29(s)))))));
fn __run_b5(s:ints) -> ints = __chk_42(__chk_41(__chk_40(__chk_39(__chk_38(__chk_37(__chk_36(s)))))));
fn __run_b6(s:ints) -> ints = __chk_43(s);
fn __run_all(s:ints) -> ints = __run_b6(__run_b5(__run_b4(__run_b3(__run_b2(__run_b1(__run_b0(s)))))));
fn __sum_step(s:ints, k:int) -> ints =
  ints_get(s, 7944 + k, 0) == 1 ? ints_set(s, 1042, ints_get(s, 1042, 0) + 1) : s;
fn __last_fail_step(s:ints, k:int) -> ints =
  ints_get(s, 7944 + k, 0) == 0 ? ints_set(s, 1040, k + 1) : s;
fn __write_summary(s:ints, p:int, lf:int) -> ints =
  ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(
    s,
    7936, p == 43 ? 1 : 0),
    7937, p),
    7938, 43),
    7939, lf),
    7940, p == 43 ? 1 : 0),
    7941, p == 43 ? 1 : 0),
    7942, p == 43 ? 1 : 0),
    7943, 1279541584);
fn __fin_w(s:ints) -> ints =
  __write_summary(s, ints_get(s, 1042, 0), ints_get(s, 1040, 0));
fn __finalize(s:ints) -> ints =
  __fin_w(iterate(__last_fail_step, 43, iterate(__sum_step, 43, ints_set(ints_set(s, 1040, 0), 1042, 0))));
fn main(s:ints) -> ints =
  __finalize(__run_all(s));
