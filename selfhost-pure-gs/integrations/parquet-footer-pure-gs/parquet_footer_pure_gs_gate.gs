// Standalone Pure-GS Zero-Libc Apache Parquet (PAR1) Footer & Thrift Compact Protocol
// FileMetaData Security Verifier.
// Subsystem: selfhost-pure-gs/integrations/parquet-footer-pure-gs/parquet_footer_pure_gs_gate.{gs,elf}
// Compiler: gs_driver_p3.elf --det-compile <src> <out> --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
//
// Zero libc, deterministic, fail-closed. Pure iterate(...) loops (zero recursion)
// and STRICT single-use linear s:ints parameter passing per docs/PURE_GS_LINEAR_INTS_GUIDE.md.

// ---------------------------------------------------------------------------
// Low-level strict-linear helpers (zero multi-use let bindings on s:ints)
// ---------------------------------------------------------------------------
fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn zero_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn zero_range(s:ints, base:int, n:int) -> ints = iterate(zero_step, n, s, base);

fn wb(s:ints, p:int, a:int) -> ints = w(s, p, a & 255);
fn wb2(s:ints, p:int, a:int, b:int) -> ints = wb(wb(s, p, a), p + 1, b);
fn wb3(s:ints, p:int, a:int, b:int, c:int) -> ints = wb(wb2(s, p, a, b), p + 2, c);
fn wb4(s:ints, p:int, a:int, b:int, c:int, d:int) -> ints = wb(wb3(s, p, a, b, c), p + 3, d);

fn rec(s:ints, id:int, ok:int) -> ints =
  let pass = (ok == 1) ? 1 : 0 in
  let total = r(s, 7938) in
  let passed = r(s, 7937) in
  let last_fail = r(s, 7939) in
  w(w(w(w(s, 7943 + id, pass), 7938, total + 1), 7937, passed + pass), 7939, pass == 1 ? last_fail : id);

fn rec_ok(s:ints, id:int) -> ints =
  rec(s, id, (r(s, 1024) == 0 && r(s, 1070) == 1) ? 1 : 0);

fn rec_err(s:ints, id:int, code:int) -> ints =
  rec(s, id, r(s, 1024) == code ? 1 : 0);

// ---------------------------------------------------------------------------
// Error codes (s[1024])
//   0  OK
//   1  ERR_FILE_TOO_SHORT     (file_len < 12)
//   2  ERR_HEADER_MAGIC       (bytes 0..3 != "PAR1")
//   3  ERR_FOOTER_MAGIC       (last 4 bytes != "PAR1")
//   4  ERR_FOOTER_LEN_BOUNDS  (footer_len == 0 or footer_len > file_len - 12 or overflow)
//   5  ERR_TRUNCATED          (unexpected EOF in Thrift footer)
//   6  ERR_VARINT_OVERFLOW    (varint > 10 bytes or overflow bit on 10th byte)
//   7  ERR_BAD_TYPE           (invalid Thrift compact type id)
//   8  ERR_DEPTH_LIMIT        (nesting depth > max_depth = 8)
//   9  ERR_LIST_LIMIT         (list/set/map length > max_list = 64)
//   10 ERR_VERSION_INVALID    (FileMetaData.version missing or not in {1, 2})
//   11 ERR_SCHEMA_INVALID     (schema missing or count == 0 or > 32)
//   12 ERR_NUM_ROWS_INVALID   (num_rows missing or negative)
//   13 ERR_ROW_GROUP_BOUNDS   (negative size/rows or offset out of [4, data_end))
//   14 ERR_TRAILING_BYTES     (bytes left after top-level FileMetaData STOP)
//   15 ERR_STRING_LEN_BOUNDS  (binary/string len > remaining or > max_str = 128)
//   16 ERR_MISSING_STOP       (EOF before STOP byte)
//
// State layout (s[1024..1071]):
//   1024 err_code        1025 file_len        1026 footer_len      1027 footer_start
//   1028 data_end        1029 cursor          1030 version         1031 schema_count
//   1032 num_rows        1033 num_rows_neg    1034 has_version     1035 has_schema
//   1036 has_num_rows    1037 rg_count        1038 col_count       1039 depth
//   1040 max_depth_seen  1041 varint_val      1042 varint_hi       1043 varint_done
//   1044 varint_cnt      1045 cur_rg_bytes    1046 cur_rg_rows     1047 footer_end
//   1048 list_elem_type  1049 list_len        1050 last_field_id   1051 cur_col_off
//   1052 cur_col_comp    1053 cur_col_doff    1054 saw_stop        1055 max_list
//   1056 max_depth       1057 max_str         1058 max_schema      1059 hdr_type
//   1060 hdr_field_id    1061 hdr_is_stop     1062 saved_fid_tmp   1063 skip_map_vt
//   1064 skip_sp         1065 cur_val_neg     1066 cur_rg_has_b    1067 cur_rg_has_r
//   1068 cur_col_has_off 1069 cur_meta_has_do 1070 parsed_ok       1071 rg_total_bytes
//
// Skip stack at s[1600..1695] (depth up to 16, 4 words per frame):
//   base = 1600 + sp * 4: (kind, rem, t1, t2)
//   kind: 1=struct, 2=list/set, 3=map_pair
// ---------------------------------------------------------------------------

fn set_err(s:ints, code:int) -> ints =
  r(s, 1024) == 0 ? w(s, 1024, code) : s;

fn zigzag_decode(u:int) -> int =
  (u & 1) == 0 ? (u / 2) : (0 - ((u + 1) / 2));

fn init_state(s:ints, file_len:int) -> ints =
  w(w(w(w(w(w(zero_range(s, 1024, 48), 1025, file_len), 1055, 64), 1056, 8), 1057, 128), 1058, 32), 1024, 0);

// ---------------------------------------------------------------------------
// Header / Footer PAR1 magic & 4-byte LE footer_len validation
// ---------------------------------------------------------------------------
fn is_par1_at(s:ints, p:int) -> int =
  (r(s, p) == 80 && r(s, p + 1) == 65 && r(s, p + 2) == 82 && r(s, p + 3) == 49) ? 1 : 0;

fn set_footer_bounds(s:ints, fstart:int, fend:int, flen:int) -> ints =
  w(w(w(w(w(s, 1026, flen), 1027, fstart), 1028, fstart), 1029, fstart), 1047, fend);

fn check_footer_len_inner(s:ints, flen:int) -> ints =
  let b0 = r(s, flen - 8) & 255 in
  let b1 = r(s, flen - 7) & 255 in
  let b2 = r(s, flen - 6) & 255 in
  let b3 = r(s, flen - 5) & 255 in
  let foot_len = b0 + b1 * 256 + b2 * 65536 + b3 * 16777216 in
  let max_foot = flen - 12 in
  (b3 >= 128 || foot_len <= 0 || foot_len > max_foot) ? set_err(s, 4) :
  set_footer_bounds(s, flen - 8 - foot_len, flen - 8, foot_len);

fn check_magic_and_len(s:ints) -> ints =
  let flen = r(s, 1025) in
  flen < 12 ? set_err(s, 1) :
  is_par1_at(s, 0) == 0 ? set_err(s, 2) :
  is_par1_at(s, flen - 4) == 0 ? set_err(s, 3) :
  check_footer_len_inner(s, flen);

// ---------------------------------------------------------------------------
// Bounded uvarint reader (max 10 bytes, overflow check on 10th byte)
// ---------------------------------------------------------------------------
fn pow2_7(k:int) -> int =
  k == 0 ? 1 :
  k == 1 ? 128 :
  k == 2 ? 16384 :
  k == 3 ? 2097152 :
  k == 4 ? 268435456 : 0;

fn varint_accum(s:ints, i:int, lo:int, more:int, pos:int) -> ints =
  let prev = r(s, 1041) in
  let add_ok = (i <= 3 || (i == 4 && lo <= 7)) ? 1 : 0 in
  let next_val = add_ok == 1 ? (prev + lo * pow2_7(i)) : prev in
  let hi_flag = ((i >= 5 || (i == 4 && lo > 7)) && lo != 0) ? 1 : r(s, 1042) in
  w(w(w(w(w(s, 1029, pos + 1), 1041, next_val), 1042, hi_flag), 1044, i + 1), 1043, more == 0 ? 1 : 0);

fn varint_step_byte(s:ints, i:int, b:int, pos:int) -> ints =
  let lo = b & 127 in
  let more = (b & 128) != 0 ? 1 : 0 in
  (i == 9 && (more == 1 || lo > 1)) ? set_err(s, 6) :
  varint_accum(s, i, lo, more, pos);

fn varint_step_active(s:ints, i:int) -> ints =
  let pos = r(s, 1029) in
  let fend = r(s, 1047) in
  pos >= fend ? set_err(s, 5) :
  varint_step_byte(s, i, r(s, pos) & 255, pos);

fn varint_step(s:ints, i:int, dummy:int) -> ints =
  (r(s, 1024) != 0 || r(s, 1043) == 1) ? s :
  varint_step_active(s, i);

fn read_uvarint_done(s:ints) -> ints =
  (r(s, 1024) == 0 && r(s, 1043) == 0) ? set_err(s, 6) : s;

fn read_uvarint(s:ints) -> ints =
  r(s, 1024) != 0 ? s :
  read_uvarint_done(iterate(varint_step, 10, w(w(w(w(s, 1041, 0), 1042, 0), 1043, 0), 1044, 0), 0));

fn read_zigzag_done(s:ints) -> ints =
  r(s, 1024) != 0 ? s :
  let u = r(s, 1041) in
  w(w(s, 1041, zigzag_decode(u)), 1065, (u & 1) == 1 ? 1 : 0);

fn read_zigzag(s:ints) -> ints =
  read_zigzag_done(read_uvarint(s));

// ---------------------------------------------------------------------------
// Read Thrift Compact field header
// ---------------------------------------------------------------------------
fn valid_compact_type(t:int) -> int =
  (t >= 1 && t <= 12) ? 1 : 0;

fn set_hdr_fid(s:ints, t:int, fid:int) -> ints =
  w(w(w(s, 1059, t), 1060, fid), 1050, fid);

fn read_field_header_long_done(s:ints, t:int) -> ints =
  r(s, 1024) != 0 ? s :
  set_hdr_fid(s, t, r(s, 1041));

fn read_field_header_long(s:ints, t:int) -> ints =
  read_field_header_long_done(read_zigzag(s), t);

fn read_field_header_nonstop(s:ints, t:int, delta:int) -> ints =
  valid_compact_type(t) == 0 ? set_err(s, 7) :
  delta == 0 ? read_field_header_long(s, t) :
  set_hdr_fid(s, t, r(s, 1050) + delta);

fn read_field_header_byte(s:ints, b:int, pos:int) -> ints =
  b == 0 ?
    w(w(s, 1029, pos + 1), 1061, 1) :
  read_field_header_nonstop(w(w(s, 1029, pos + 1), 1061, 0), b & 15, (b / 16) & 15);

fn read_field_header(s:ints) -> ints =
  r(s, 1024) != 0 ? s :
  let pos = r(s, 1029) in
  let fend = r(s, 1047) in
  pos >= fend ? set_err(s, 5) :
  read_field_header_byte(s, r(s, pos) & 255, pos);

// ---------------------------------------------------------------------------
// Read Thrift Compact list/set header
// ---------------------------------------------------------------------------
fn check_list_len(s:ints) -> ints =
  let n = r(s, 1049) in
  (n < 0 || n > r(s, 1055)) ? set_err(s, 9) : s;

fn read_list_header_long_done(s:ints) -> ints =
  r(s, 1024) != 0 ? s :
  check_list_len(w(s, 1049, r(s, 1041)));

fn read_list_header_long(s:ints) -> ints =
  read_list_header_long_done(read_uvarint(s));

fn read_list_header_byte(s:ints, b:int, pos:int) -> ints =
  let etype = b & 15 in
  let sz_nib = (b / 16) & 15 in
  valid_compact_type(etype) == 0 ? set_err(s, 7) :
  sz_nib < 15 ?
    check_list_len(w(w(w(s, 1029, pos + 1), 1048, etype), 1049, sz_nib)) :
  read_list_header_long(w(w(s, 1029, pos + 1), 1048, etype));

fn read_list_header(s:ints) -> ints =
  r(s, 1024) != 0 ? s :
  let pos = r(s, 1029) in
  let fend = r(s, 1047) in
  pos >= fend ? set_err(s, 5) :
  read_list_header_byte(s, r(s, pos) & 255, pos);

// ---------------------------------------------------------------------------
// Read/skip binary string & fixed bytes
// ---------------------------------------------------------------------------
fn read_binary_skip_done(s:ints) -> ints =
  r(s, 1024) != 0 ? s :
  let slen = r(s, 1041) in
  let pos = r(s, 1029) in
  let fend = r(s, 1047) in
  (slen < 0 || slen > r(s, 1057) || slen > (fend - pos)) ? set_err(s, 15) :
  w(s, 1029, pos + slen);

fn read_binary_skip(s:ints) -> ints =
  read_binary_skip_done(read_uvarint(s));

fn skip_fixed(s:ints, n:int) -> ints =
  r(s, 1024) != 0 ? s :
  let pos = r(s, 1029) in
  let fend = r(s, 1047) in
  n > (fend - pos) ? set_err(s, 5) : w(s, 1029, pos + n);

// ---------------------------------------------------------------------------
// Bounded iterative Thrift Compact value skipper (zero recursion)
// ---------------------------------------------------------------------------
fn push_frame(s:ints, kind:int, rem:int, t1:int, t2:int) -> ints =
  let sp = r(s, 1064) in
  sp >= r(s, 1056) ? set_err(s, 8) :
  let base = 1600 + sp * 4 in
  let new_sp = sp + 1 in
  let prev_max = r(s, 1040) in
  w(w(w(w(w(w(s, base, kind), base + 1, rem), base + 2, t1), base + 3, t2), 1064, new_sp), 1040, new_sp > prev_max ? new_sp : prev_max);

fn pop_frame(s:ints) -> ints =
  let sp = r(s, 1064) in
  sp <= 0 ? s : w(s, 1064, sp - 1);

fn skip_push_list_done(s:ints) -> ints =
  r(s, 1024) != 0 ? s :
  let n = r(s, 1049) in
  let et = r(s, 1048) in
  n == 0 ? s : push_frame(s, 2, n, et, 0);

fn skip_push_list(s:ints) -> ints =
  skip_push_list_done(read_list_header(s));

fn skip_push_map_types(s:ints, n:int, tb:int) -> ints =
  let kt = (tb / 16) & 15 in
  let vt = tb & 15 in
  (valid_compact_type(kt) == 0 || valid_compact_type(vt) == 0) ? set_err(s, 7) :
  push_frame(s, 3, n, kt, vt);

fn skip_push_map_kv(s:ints, n:int) -> ints =
  let pos = r(s, 1029) in
  let fend = r(s, 1047) in
  pos >= fend ? set_err(s, 5) :
  skip_push_map_types(w(s, 1029, pos + 1), n, r(s, pos) & 255);

fn skip_push_map_done(s:ints) -> ints =
  r(s, 1024) != 0 ? s :
  let n = r(s, 1041) in
  (n < 0 || n > r(s, 1055)) ? set_err(s, 9) :
  n == 0 ? s : skip_push_map_kv(s, n);

fn skip_push_map(s:ints) -> ints =
  skip_push_map_done(read_uvarint(s));

fn skip_one_type(s:ints, t:int) -> ints =
  r(s, 1024) != 0 ? s :
  (t == 1 || t == 2) ? s :
  t == 3 ? skip_fixed(s, 1) :
  (t == 4 || t == 5 || t == 6) ? read_uvarint(s) :
  t == 7 ? skip_fixed(s, 8) :
  t == 8 ? read_binary_skip(s) :
  (t == 9 || t == 10) ? skip_push_list(s) :
  t == 11 ? skip_push_map(s) :
  t == 12 ? push_frame(s, 1, 0, 0, 0) :
  set_err(s, 7);

fn skip_struct_step_done(s:ints) -> ints =
  r(s, 1024) != 0 ? s :
  r(s, 1061) == 1 ? pop_frame(s) :
  skip_one_type(s, r(s, 1059));

fn skip_struct_step(s:ints) -> ints =
  skip_struct_step_done(read_field_header(s));

fn skip_list_step(s:ints, base:int) -> ints =
  let rem = r(s, base + 1) in
  let et = r(s, base + 2) in
  rem <= 0 ? pop_frame(s) :
  skip_one_type(w(s, base + 1, rem - 1), et);

fn skip_map_kv_done(s:ints, vt:int) -> ints =
  r(s, 1024) != 0 ? s :
  skip_one_type(s, vt);

fn skip_map_step(s:ints, base:int) -> ints =
  let rem = r(s, base + 1) in
  let kt = r(s, base + 2) in
  let vt = r(s, base + 3) in
  rem <= 0 ? pop_frame(s) :
  skip_map_kv_done(skip_one_type(w(s, base + 1, rem - 1), kt), vt);

fn skip_loop_active(s:ints, base:int) -> ints =
  let kind = r(s, base) in
  kind == 1 ? skip_struct_step(s) :
  kind == 2 ? skip_list_step(s, base) :
  kind == 3 ? skip_map_step(s, base) :
  set_err(s, 7);

fn skip_loop_step(s:ints, i:int, dummy:int) -> ints =
  (r(s, 1024) != 0 || r(s, 1064) <= 0) ? s :
  skip_loop_active(s, 1600 + (r(s, 1064) - 1) * 4);

fn skip_value_loop_done(s:ints) -> ints =
  (r(s, 1024) == 0 && r(s, 1064) > 0) ? set_err(s, 8) : s;

fn skip_value_after_first(s:ints) -> ints =
  r(s, 1024) != 0 ? s :
  r(s, 1064) == 0 ? s :
  skip_value_loop_done(iterate(skip_loop_step, 128, s, 0));

fn skip_value(s:ints, t:int) -> ints =
  skip_value_after_first(skip_one_type(w(s, 1064, 0), t));

// ---------------------------------------------------------------------------
// SchemaElement struct parser
// ---------------------------------------------------------------------------
fn parse_schema_elem_done(s:ints) -> ints =
  r(s, 1024) != 0 ? s :
  w(s, 1031, r(s, 1031) + 1);

fn parse_schema_elem(s:ints, i:int, dummy:int) -> ints =
  r(s, 1024) != 0 ? s :
  parse_schema_elem_done(skip_value(w(s, 1050, 0), 12));

fn parse_schema_list_done(s:ints) -> ints =
  r(s, 1024) != 0 ? s :
  let et = r(s, 1048) in
  let cnt = r(s, 1049) in
  et != 12 ? set_err(s, 7) :
  (cnt <= 0 || cnt > r(s, 1058)) ? set_err(s, 11) :
  iterate(parse_schema_elem, cnt, w(w(s, 1035, 1), 1031, 0), 0);

fn parse_schema_list(s:ints) -> ints =
  parse_schema_list_done(read_list_header(s));

// ---------------------------------------------------------------------------
// ColumnMetaData struct parser
// ---------------------------------------------------------------------------
fn check_nonneg_i64_done(s:ints, err:int) -> ints =
  r(s, 1024) != 0 ? s :
  r(s, 1065) == 1 ? set_err(s, err) : s;

fn check_nonneg_i64(s:ints, err:int) -> ints =
  check_nonneg_i64_done(read_zigzag(s), err);

fn read_col_doff_done(s:ints) -> ints =
  r(s, 1024) != 0 ? s :
  let off = r(s, 1041) in
  let dend = r(s, 1028) in
  (r(s, 1065) == 1 || off < 4 || off >= dend) ? set_err(s, 13) :
  w(w(s, 1053, off), 1069, 1);

fn read_col_doff(s:ints) -> ints =
  read_col_doff_done(read_zigzag(s));

fn col_meta_field(s:ints, fid:int, ft:int) -> ints =
  (fid == 5 && ft == 6) ? check_nonneg_i64(s, 13) :
  (fid == 6 && ft == 6) ? check_nonneg_i64(s, 13) :
  (fid == 7 && ft == 6) ? check_nonneg_i64(s, 13) :
  (fid == 9 && ft == 6) ? read_col_doff(s) :
  skip_value(s, ft);

fn col_meta_step_done(s:ints) -> ints =
  r(s, 1024) != 0 ? s :
  r(s, 1061) == 1 ? w(s, 1054, 1) :
  col_meta_field(s, r(s, 1060), r(s, 1059));

fn col_meta_step(s:ints, i:int, dummy:int) -> ints =
  (r(s, 1024) != 0 || r(s, 1054) == 1) ? s :
  col_meta_step_done(read_field_header(s));

fn parse_col_meta_done(s:ints, saved_fid:int) -> ints =
  r(s, 1024) != 0 ? s :
  r(s, 1054) == 0 ? set_err(s, 16) :
  w(w(s, 1054, 0), 1050, saved_fid);

fn parse_col_meta(s:ints, saved_fid:int) -> ints =
  parse_col_meta_done(iterate(col_meta_step, 32, w(w(s, 1054, 0), 1050, 0), 0), saved_fid);

// ---------------------------------------------------------------------------
// ColumnChunk struct parser
// ---------------------------------------------------------------------------
fn read_col_file_off_done(s:ints) -> ints =
  r(s, 1024) != 0 ? s :
  let off = r(s, 1041) in
  let dend = r(s, 1028) in
  (r(s, 1065) == 1 || off < 4 || off > dend) ? set_err(s, 13) :
  w(w(s, 1051, off), 1068, 1);

fn read_col_file_off(s:ints) -> ints =
  read_col_file_off_done(read_zigzag(s));

fn col_chunk_field(s:ints, fid:int, ft:int) -> ints =
  (fid == 1 && ft == 8) ? read_binary_skip(s) :
  (fid == 2 && ft == 6) ? read_col_file_off(s) :
  (fid == 3 && ft == 12) ? parse_col_meta(s, r(s, 1050)) :
  skip_value(s, ft);

fn col_chunk_step_done(s:ints) -> ints =
  r(s, 1024) != 0 ? s :
  r(s, 1061) == 1 ? w(s, 1054, 1) :
  col_chunk_field(s, r(s, 1060), r(s, 1059));

fn col_chunk_step(s:ints, i:int, dummy:int) -> ints =
  (r(s, 1024) != 0 || r(s, 1054) == 1) ? s :
  col_chunk_step_done(read_field_header(s));

fn parse_one_col_chunk_done(s:ints) -> ints =
  r(s, 1024) != 0 ? s :
  r(s, 1054) == 0 ? set_err(s, 16) :
  w(w(s, 1038, r(s, 1038) + 1), 1054, 0);

fn parse_one_col_chunk(s:ints, i:int, dummy:int) -> ints =
  r(s, 1024) != 0 ? s :
  parse_one_col_chunk_done(iterate(col_chunk_step, 16, w(w(s, 1054, 0), 1050, 0), 0));

fn parse_col_chunks_list_done(s:ints, saved_fid:int) -> ints =
  r(s, 1024) != 0 ? s :
  let et = r(s, 1048) in
  let cnt = r(s, 1049) in
  et != 12 ? set_err(s, 7) :
  w(iterate(parse_one_col_chunk, cnt, s, 0), 1050, saved_fid);

fn parse_col_chunks_list(s:ints, saved_fid:int) -> ints =
  parse_col_chunks_list_done(read_list_header(s), saved_fid);

// ---------------------------------------------------------------------------
// RowGroup struct parser
// ---------------------------------------------------------------------------
fn read_rg_bytes_done(s:ints) -> ints =
  r(s, 1024) != 0 ? s :
  r(s, 1065) == 1 ? set_err(s, 13) :
  let b = r(s, 1041) in
  let prev = r(s, 1071) in
  w(w(w(s, 1045, b), 1066, 1), 1071, prev + b);

fn read_rg_bytes(s:ints) -> ints =
  read_rg_bytes_done(read_zigzag(s));

fn read_rg_rows_done(s:ints) -> ints =
  r(s, 1024) != 0 ? s :
  r(s, 1065) == 1 ? set_err(s, 13) :
  w(w(s, 1046, r(s, 1041)), 1067, 1);

fn read_rg_rows(s:ints) -> ints =
  read_rg_rows_done(read_zigzag(s));

fn read_rg_file_off_done(s:ints) -> ints =
  r(s, 1024) != 0 ? s :
  let off = r(s, 1041) in
  let dend = r(s, 1028) in
  (r(s, 1065) == 1 || off < 4 || off >= dend) ? set_err(s, 13) : s;

fn read_rg_file_off(s:ints) -> ints =
  read_rg_file_off_done(read_zigzag(s));

fn row_group_field(s:ints, fid:int, ft:int) -> ints =
  (fid == 1 && ft == 9) ? parse_col_chunks_list(s, r(s, 1050)) :
  (fid == 2 && ft == 6) ? read_rg_bytes(s) :
  (fid == 3 && ft == 6) ? read_rg_rows(s) :
  (fid == 5 && ft == 6) ? read_rg_file_off(s) :
  (fid == 6 && ft == 6) ? check_nonneg_i64(s, 13) :
  skip_value(s, ft);

fn row_group_step_done(s:ints) -> ints =
  r(s, 1024) != 0 ? s :
  r(s, 1061) == 1 ? w(s, 1054, 1) :
  row_group_field(s, r(s, 1060), r(s, 1059));

fn row_group_step(s:ints, i:int, dummy:int) -> ints =
  (r(s, 1024) != 0 || r(s, 1054) == 1) ? s :
  row_group_step_done(read_field_header(s));

fn parse_one_row_group_done(s:ints) -> ints =
  r(s, 1024) != 0 ? s :
  r(s, 1054) == 0 ? set_err(s, 16) :
  w(w(s, 1037, r(s, 1037) + 1), 1054, 0);

fn parse_one_row_group(s:ints, i:int, dummy:int) -> ints =
  r(s, 1024) != 0 ? s :
  parse_one_row_group_done(iterate(row_group_step, 16, w(w(s, 1054, 0), 1050, 0), 0));

fn parse_row_groups_list_done(s:ints, saved_fid:int) -> ints =
  r(s, 1024) != 0 ? s :
  let et = r(s, 1048) in
  let cnt = r(s, 1049) in
  et != 12 ? set_err(s, 7) :
  w(iterate(parse_one_row_group, cnt, s, 0), 1050, saved_fid);

fn parse_row_groups_list(s:ints, saved_fid:int) -> ints =
  parse_row_groups_list_done(read_list_header(s), saved_fid);

// ---------------------------------------------------------------------------
// Top-level FileMetaData parser
// ---------------------------------------------------------------------------
fn read_fmd_version_done(s:ints) -> ints =
  r(s, 1024) != 0 ? s :
  let v = r(s, 1041) in
  (v != 1 && v != 2) ? set_err(s, 10) :
  w(w(s, 1030, v), 1034, 1);

fn read_fmd_version(s:ints) -> ints =
  read_fmd_version_done(read_zigzag(s));

fn parse_fmd_schema(s:ints, saved_fid:int) -> ints =
  w(parse_schema_list(s), 1050, saved_fid);

fn read_fmd_num_rows_done(s:ints) -> ints =
  r(s, 1024) != 0 ? s :
  r(s, 1065) == 1 ? set_err(s, 12) :
  w(w(w(s, 1032, r(s, 1041)), 1033, 0), 1036, 1);

fn read_fmd_num_rows(s:ints) -> ints =
  read_fmd_num_rows_done(read_zigzag(s));

fn fmd_field(s:ints, fid:int, ft:int) -> ints =
  (fid == 1 && ft == 5) ? read_fmd_version(s) :
  (fid == 2 && ft == 9) ? parse_fmd_schema(s, r(s, 1050)) :
  (fid == 3 && ft == 6) ? read_fmd_num_rows(s) :
  (fid == 4 && ft == 9) ? parse_row_groups_list(s, r(s, 1050)) :
  (fid == 6 && ft == 8) ? read_binary_skip(s) :
  skip_value(s, ft);

fn fmd_step_done(s:ints) -> ints =
  r(s, 1024) != 0 ? s :
  r(s, 1061) == 1 ? w(s, 1054, 1) :
  fmd_field(s, r(s, 1060), r(s, 1059));

fn fmd_step(s:ints, i:int, dummy:int) -> ints =
  (r(s, 1024) != 0 || r(s, 1054) == 1) ? s :
  fmd_step_done(read_field_header(s));

fn finalize_fmd(s:ints) -> ints =
  r(s, 1024) != 0 ? s :
  r(s, 1054) == 0 ? set_err(s, 16) :
  r(s, 1029) != r(s, 1047) ? set_err(s, 14) :
  r(s, 1034) == 0 ? set_err(s, 10) :
  (r(s, 1035) == 0 || r(s, 1031) <= 0) ? set_err(s, 11) :
  r(s, 1036) == 0 ? set_err(s, 12) :
  w(s, 1070, 1);

fn verify_after_magic(s:ints) -> ints =
  r(s, 1024) != 0 ? s :
  finalize_fmd(iterate(fmd_step, 32, s, 0));

fn verify_parquet(s:ints, file_len:int) -> ints =
  verify_after_magic(check_magic_and_len(init_state(s, file_len)));

// ---------------------------------------------------------------------------
// Fixture builders
// ---------------------------------------------------------------------------
fn write_par1_hdr(s:ints) -> ints = wb4(s, 0, 80, 65, 82, 49);

fn write_par1_ftr(s:ints, fend:int, foot_len:int) -> ints =
  wb4(wb4(s, fend, foot_len & 255, (foot_len / 256) & 255, (foot_len / 65536) & 255, (foot_len / 16777216) & 255), fend + 4, 80, 65, 82, 49);

fn write_min_footer_v1(s:ints, p:int) -> ints =
  wb4(wb4(s, p, 21, 2, 25, 28), p + 4, 0, 22, 0, 0);

fn build_min_v1(s:ints) -> ints =
  write_par1_ftr(write_min_footer_v1(write_par1_hdr(s), 4), 12, 8);

fn fill_zeros_step(s:ints, i:int, base:int) -> ints = wb(s, base + i, 0);
fn fill_cont_step(s:ints, i:int, base:int) -> ints = wb(s, base + i, 129);
fn fill_nested_struct(s:ints, i:int, base:int) -> ints = wb(s, base + i, 28);

// ---------------------------------------------------------------------------
// Checks 1..20 (positive / codec / structural)
// ---------------------------------------------------------------------------
fn chk_01_d(s:ints) -> ints =
  rec(s, 1, (r(s, 1024) == 0 && r(s, 1030) == 1 && r(s, 1031) == 1 && r(s, 1032) == 0 && r(s, 1070) == 1) ? 1 : 0);
fn chk_01(s:ints) -> ints = chk_01_d(verify_parquet(build_min_v1(s), 20));

fn chk_02_d(s:ints) -> ints =
  rec(s, 2, (r(s, 1024) == 0 && r(s, 1030) == 2 && r(s, 1031) == 2 && r(s, 1032) == 100) ? 1 : 0);
fn chk_02(s:ints) -> ints =
  chk_02_d(verify_parquet(write_par1_ftr(wb2(wb4(wb4(write_par1_hdr(s), 4, 21, 4, 25, 44), 8, 0, 0, 22, 200), 12, 1, 0), 14, 10), 22));

fn chk_03(s:ints) -> ints =
  rec_ok(verify_parquet(write_par1_ftr(wb3(wb4(wb4(wb4(write_par1_hdr(s), 4, 21, 2, 25, 28), 8, 0, 22, 0, 56), 12, 5, 103, 115, 45), 16, 112, 113, 0), 19, 15), 27), 3);

fn chk_04_d(s:ints) -> ints =
  rec(s, 4, (r(s, 1024) == 0 && r(s, 1037) == 1 && r(s, 1038) == 1 && r(s, 1045) == 16 && r(s, 1046) == 4 && r(s, 1051) == 4 && r(s, 1053) == 4) ? 1 : 0);
fn chk_04(s:ints) -> ints =
  chk_04_d(verify_parquet(write_par1_ftr(wb(wb4(wb4(wb4(wb4(wb4(wb4(zero_range(write_par1_hdr(s), 4, 8), 12, 21, 2, 25, 28), 16, 0, 22, 8, 25), 20, 28, 25, 28, 38), 24, 8, 28, 6, 18), 28, 8, 0, 0, 22), 32, 32, 22, 8, 0), 36, 0), 37, 25), 45));

fn chk_05_d(s:ints) -> ints =
  rec(s, 5, (r(s, 1024) == 0 && r(s, 1037) == 2 && r(s, 1038) == 2 && r(s, 1071) == 20) ? 1 : 0);
fn chk_05(s:ints) -> ints =
  chk_05_d(verify_parquet(write_par1_ftr(wb2(wb4(wb4(wb4(wb4(wb4(wb4(wb4(zero_range(write_par1_hdr(s), 4, 8), 12, 21, 2, 25, 28), 16, 0, 22, 4, 25), 20, 44, 25, 28, 38), 24, 8, 0, 22, 16), 28, 22, 2, 0, 25), 32, 28, 38, 12, 0), 36, 22, 24, 22, 2), 40, 0, 0), 42, 30), 50));

fn chk_06(s:ints) -> ints =
  rec_ok(verify_parquet(write_par1_ftr(wb(wb4(wb4(wb4(wb4(write_par1_hdr(s), 4, 21, 2, 25, 28), 8, 0, 22, 0, 41), 12, 28, 24, 1, 107), 16, 24, 1, 118, 0), 20, 0), 21, 17), 29), 6);

fn chk_07_d(s:ints) -> ints =
  rec(s, 7, (r(s, 1024) == 0 && r(s, 1030) == 1 && r(s, 1031) == 1 && r(s, 1032) == 0) ? 1 : 0);
fn chk_07(s:ints) -> ints =
  chk_07_d(verify_parquet(write_par1_ftr(wb3(wb4(wb4(write_par1_hdr(s), 4, 5, 2, 2, 9), 8, 4, 28, 0, 6), 12, 6, 0, 0), 15, 11), 23));

fn chk_08(s:ints) -> ints =
  rec_ok(verify_parquet(write_par1_ftr(wb2(wb4(wb4(write_par1_hdr(s), 4, 21, 2, 25, 28), 8, 0, 22, 0, 65), 12, 18, 0), 14, 10), 22), 8);

fn chk_09(s:ints) -> ints =
  rec_ok(verify_parquet(write_par1_ftr(wb3(wb4(wb4(wb4(wb4(wb4(write_par1_hdr(s), 4, 21, 2, 25, 28), 8, 0, 22, 0, 67), 12, 99, 20, 10, 21), 16, 42, 23, 1, 2), 20, 3, 4, 5, 6), 24, 7, 8, 0), 27, 23), 35), 9);

fn chk_10(s:ints) -> ints =
  rec_ok(verify_parquet(write_par1_ftr(wb4(wb4(wb4(wb4(write_par1_hdr(s), 4, 21, 2, 25, 28), 8, 0, 22, 0, 72), 12, 2, 65, 66, 25), 16, 37, 2, 4, 0), 20, 16), 28), 10);

fn chk_11(s:ints) -> ints =
  rec_ok(verify_parquet(write_par1_ftr(wb2(wb4(wb4(wb4(write_par1_hdr(s), 4, 21, 2, 25, 28), 8, 0, 22, 0, 75), 12, 1, 133, 1, 97), 16, 2, 0), 18, 14), 26), 11);

fn chk_12_d(s:ints) -> ints =
  rec(s, 12, (r(s, 1024) == 0 && r(s, 1040) >= 2 && r(s, 1070) == 1) ? 1 : 0);
fn chk_12(s:ints) -> ints =
  chk_12_d(verify_parquet(write_par1_ftr(wb(wb4(wb4(wb4(write_par1_hdr(s), 4, 21, 2, 25, 28), 8, 0, 22, 0, 76), 12, 28, 17, 0, 0), 16, 0), 17, 13), 25));

fn chk_13(s:ints) -> ints =
  rec_ok(verify_parquet(write_par1_ftr(wb(wb4(wb4(wb4(write_par1_hdr(s), 4, 21, 2, 25, 28), 8, 0, 22, 0, 74), 12, 51, 1, 2, 3), 16, 0), 17, 13), 25), 13);

fn chk_14(s:ints) -> ints =
  rec_ok(verify_parquet(write_par1_ftr(wb(iterate(fill_zeros_step, 16, wb2(wb4(wb4(write_par1_hdr(s), 4, 21, 2, 25, 28), 8, 0, 22, 0, 73), 12, 243, 16), 14), 30, 0), 31, 27), 39), 14);

fn chk_15(s:ints) -> ints =
  rec(s, 15, (zigzag_decode(0) == 0 && zigzag_decode(1) == (0 - 1) && zigzag_decode(2) == 1 && zigzag_decode(3) == (0 - 2)) ? 1 : 0);

fn chk_16(s:ints) -> ints =
  rec(s, 16, (zigzag_decode(100) == 50 && zigzag_decode(99) == (0 - 50)) ? 1 : 0);

fn chk_17_b(s:ints, ok1:int) -> ints =
  rec(s, 17, (ok1 == 1 && r(s, 1024) == 0 && r(s, 1041) == 300) ? 1 : 0);
fn chk_17_a(s:ints) -> ints =
  chk_17_b(read_uvarint(s), (r(s, 1024) == 0 && r(s, 1041) == 127) ? 1 : 0);
fn chk_17(s:ints) -> ints =
  chk_17_a(read_uvarint(w(w(wb3(init_state(s, 10), 0, 127, 172, 2), 1029, 0), 1047, 3)));

fn chk_18_d(s:ints) -> ints =
  rec(s, 18, (r(s, 1024) == 0 && r(s, 1028) == 4 && r(s, 1026) == 8) ? 1 : 0);
fn chk_18(s:ints) -> ints = chk_18_d(verify_parquet(build_min_v1(s), 20));

fn chk_19_d(s:ints) -> ints =
  rec(s, 19, (r(s, 1024) == 0 && r(s, 1037) == 1) ? 1 : 0);
fn chk_19(s:ints) -> ints =
  chk_19_d(verify_parquet(write_par1_ftr(wb3(wb4(wb4(wb4(zero_range(write_par1_hdr(s), 4, 8), 12, 21, 2, 25, 28), 16, 0, 22, 4, 25), 20, 28, 86, 8, 22), 24, 16, 0, 0), 27, 15), 35));

fn chk_20_d(s:ints) -> ints =
  rec(s, 20, (r(s, 1024) == 0 && r(s, 1031) == 1 && r(s, 1070) == 1) ? 1 : 0);
fn chk_20(s:ints) -> ints =
  chk_20_d(verify_parquet(write_par1_ftr(wb2(wb4(wb4(wb4(wb4(write_par1_hdr(s), 4, 21, 2, 25, 28), 8, 24, 2, 105, 100), 12, 21, 4, 17, 25), 16, 19, 7, 0, 22), 20, 0, 0), 22, 18), 30));

// ---------------------------------------------------------------------------
// Checks 21..42 (fail-closed negative / security guards)
// ---------------------------------------------------------------------------
fn chk_21(s:ints) -> ints = rec_err(verify_parquet(build_min_v1(s), 11), 21, 1);
fn chk_22(s:ints) -> ints = rec_err(verify_parquet(s, 0), 22, 1);
fn chk_23(s:ints) -> ints = rec_err(verify_parquet(wb(build_min_v1(s), 3, 50), 20), 23, 2);
fn chk_24(s:ints) -> ints = rec_err(verify_parquet(wb3(build_min_v1(s), 0, 112, 97, 114), 20), 24, 2);
fn chk_25(s:ints) -> ints = rec_err(verify_parquet(wb(build_min_v1(s), 19, 48), 20), 25, 3);
fn chk_26(s:ints) -> ints = rec_err(verify_parquet(wb(build_min_v1(s), 16, 88), 20), 26, 3);
fn chk_27(s:ints) -> ints = rec_err(verify_parquet(write_par1_ftr(build_min_v1(s), 12, 0), 20), 27, 4);
fn chk_28(s:ints) -> ints = rec_err(verify_parquet(write_par1_ftr(build_min_v1(s), 12, 9), 20), 28, 4);
fn chk_29(s:ints) -> ints = rec_err(verify_parquet(wb4(build_min_v1(s), 12, 255, 255, 255, 255), 20), 29, 4);
fn chk_30(s:ints) -> ints = rec_err(verify_parquet(write_par1_ftr(wb2(write_par1_hdr(s), 4, 21, 128), 6, 2), 14), 30, 5);
fn chk_31(s:ints) -> ints = rec_err(verify_parquet(write_par1_ftr(wb(iterate(fill_cont_step, 11, wb(write_par1_hdr(s), 4, 21), 5), 16, 1), 17, 13), 25), 31, 6);
fn chk_32(s:ints) -> ints = rec_err(verify_parquet(write_par1_ftr(wb(iterate(fill_cont_step, 9, wb(write_par1_hdr(s), 4, 21), 5), 14, 2), 15, 11), 23), 32, 6);
fn chk_33(s:ints) -> ints = rec_err(verify_parquet(write_par1_ftr(wb2(write_par1_hdr(s), 4, 29, 0), 6, 2), 14), 33, 7);
fn chk_34(s:ints) -> ints = rec_err(verify_parquet(write_par1_ftr(wb2(write_par1_hdr(s), 4, 31, 0), 6, 2), 14), 34, 7);
fn chk_35(s:ints) -> ints = rec_err(verify_parquet(write_par1_ftr(iterate(fill_zeros_step, 10, iterate(fill_nested_struct, 9, wb4(wb4(write_par1_hdr(s), 4, 21, 2, 25, 28), 8, 0, 22, 0, 76), 12), 21), 31, 27), 39), 35, 8);
fn chk_36(s:ints) -> ints = rec_err(verify_parquet(write_par1_ftr(wb3(wb4(wb4(write_par1_hdr(s), 4, 21, 2, 25, 28), 8, 0, 22, 0, 73), 12, 243, 65, 0), 15, 11), 23), 36, 9);
fn chk_37(s:ints) -> ints = rec_err(verify_parquet(wb(build_min_v1(s), 5, 6), 20), 37, 10);
fn chk_38(s:ints) -> ints = rec_err(verify_parquet(write_par1_ftr(wb(wb4(write_par1_hdr(s), 4, 21, 2, 38, 0), 8, 0), 9, 5), 17), 38, 11);
fn chk_39(s:ints) -> ints = rec_err(verify_parquet(wb(build_min_v1(s), 10, 1), 20), 39, 12);
fn chk_40(s:ints) -> ints = rec_err(verify_parquet(write_par1_ftr(wb(write_min_footer_v1(write_par1_hdr(s), 4), 12, 0), 13, 9), 21), 40, 14);
fn chk_41(s:ints) -> ints = rec_err(verify_parquet(write_par1_ftr(wb4(wb4(wb4(wb4(write_par1_hdr(s), 4, 21, 2, 25, 28), 8, 0, 22, 0, 25), 12, 28, 25, 28, 38), 16, 10, 0, 0, 0), 20, 16), 28), 41, 13);
fn chk_42(s:ints) -> ints = rec_err(verify_parquet(write_par1_ftr(wb(wb4(wb4(wb4(write_par1_hdr(s), 4, 21, 2, 25, 28), 8, 0, 22, 0, 25), 12, 28, 38, 1, 0), 16, 0), 17, 13), 25), 42, 13);

// ---------------------------------------------------------------------------
// Runner & Summary (s[7936..7943])
//   7936 overall_ok    7937 passed    7938 total    7939 last_fail
//   7940 codec_ok      7941 guard_ok  7942 abi_ver  7943 magic (0x50514631="PQF1")
// ---------------------------------------------------------------------------
fn run_group_a(s:ints) -> ints =
  chk_20(chk_19(chk_18(chk_17(chk_16(chk_15(chk_14(chk_13(chk_12(chk_11(
  chk_10(chk_09(chk_08(chk_07(chk_06(chk_05(chk_04(chk_03(chk_02(chk_01(s))))))))))))))))))));

fn run_group_b(s:ints) -> ints =
  chk_42(chk_41(chk_40(chk_39(chk_38(chk_37(chk_36(chk_35(chk_34(chk_33(chk_32(
  chk_31(chk_30(chk_29(chk_28(chk_27(chk_26(chk_25(chk_24(chk_23(chk_22(chk_21(s))))))))))))))))))))));

fn finalize_all(s:ints, a_ok:int) -> ints =
  let passed = r(s, 7937) in
  let total = r(s, 7938) in
  let g_ok = (passed - (a_ok == 1 ? 20 : 0)) == 22 ? 1 : 0 in
  let all_ok = (passed == total && total == 42) ? 1 : 0 in
  w(w(w(w(w(s, 7936, all_ok), 7940, a_ok), 7941, g_ok), 7942, 1), 7943, 1347441201);

fn run_after_a(s:ints) -> ints =
  let a_ok = r(s, 7937) == 20 ? 1 : 0 in
  finalize_all(run_group_b(s), a_ok);

fn main(s:ints) -> ints =
  run_after_a(run_group_a(zero_range(s, 7936, 48)));
