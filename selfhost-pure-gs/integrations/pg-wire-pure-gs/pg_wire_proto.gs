// Pure-GS PostgreSQL v3 Wire Protocol Framing & Parsing Engine (ABI v1)
// Reuses std/binary. Zero heap, zero libc, strict bounds checking, fail-closed.
// All `ints`-returning `let` bindings are strictly single-use (parameter-passing
// after mutation) to stay O(1) linear under gs_driver_p3.elf.
//
// All byte buffers live in caller-provided ints region s (1 byte 0..255 per word).
// Result status slots use caller-specified meta_off (8 words):
//   meta[0] = ok (1=ok, 0=error)
//   meta[1] = err_code (0=ok, 1=bounds, 2=truncated, 3=bad_tag, 4=bad_len, 5=bad_terminator, 6=bad_status)
//   meta[2] = primary_len (encoded frame length or parsed payload/tag length)
//   meta[3] = val0 (msg_type / auth_code / tx_status / col_count / row_count)
//   meta[4] = val1 (secondary offset e.g. SQLSTATE or SASL payload or first col offset)
//   meta[5] = val2 (secondary length)
//   meta[6] = val3 (message offset)
//   meta[7] = val4 (message length)
import std/binary

fn pg_fail(s:ints, meta:int, err:int) -> ints =
  ints_set(ints_set(ints_set(s, meta, 0), meta + 1, err), meta + 2, 0);

fn pg_ok(s:ints, meta:int, len:int, v0:int) -> ints =
  ints_set(ints_set(ints_set(ints_set(s, meta, 1), meta + 1, 0), meta + 2, len), meta + 3, v0);

fn pg_put_u8(s:ints, off:int, v:int) -> ints =
  ints_set(s, off, v & 255);

fn pg_put_i16_be(s:ints, off:int, v:int) -> ints =
  ints_set(ints_set(s, off, (v >> 8) & 255), off + 1, v & 255);

fn pg_put_i32_be(s:ints, off:int, v:int) -> ints =
  ints_set(
    ints_set(
      ints_set(
        ints_set(s, off, (v >> 24) & 255),
        off + 1, (v >> 16) & 255),
      off + 2, (v >> 8) & 255),
    off + 3, v & 255);

fn pg_get_u8(s:ints, off:int) -> int =
  ints_get(s, off, 0) & 255;

fn pg_get_u16_be(s:ints, off:int) -> int =
  ((ints_get(s, off, 0) & 255) << 8) | (ints_get(s, off + 1, 0) & 255);

fn pg_get_i32_be(s:ints, off:int) -> int =
  let u = ((ints_get(s, off, 0) & 255) << 24) |
          ((ints_get(s, off + 1, 0) & 255) << 16) |
          ((ints_get(s, off + 2, 0) & 255) << 8) |
          (ints_get(s, off + 3, 0) & 255) in
  u >= 2147483648 ? u - 4294967296 : u;

fn pg_copy_step(s:ints, i:int, src:int, dst:int) -> ints =
  ints_set(s, dst + i, ints_get(s, src + i, 0) & 255);

fn pg_copy_bytes(s:ints, src:int, dst:int, n:int) -> ints =
  n <= 0 ? s : iterate(pg_copy_step, n, s, src, dst);

fn pg_eq_step(acc:int, i:int, s:ints, a:int, b:int) -> int =
  acc == 0 ? 0 : ((ints_get(s, a + i, -1) == ints_get(s, b + i, -2)) ? 1 : 0);

fn pg_bytes_eq(s:ints, a:int, b:int, n:int) -> int =
  (n < 0 || a < 0 || b < 0 || a + n > ints_len(s) || b + n > ints_len(s)) ? 0 :
  (n == 0 ? 1 : iterate(pg_eq_step, n, 1, s, a, b));

fn pg_find_nul_step(pos:int, i:int, s:ints, start:int) -> int =
  pos >= 0 ? pos : ((ints_get(s, start + i, -1) & 255) == 0 ? (start + i) : -1);

fn pg_find_nul(s:ints, start:int, limit:int) -> int =
  (start < 0 || limit <= start || limit > ints_len(s)) ? -1 :
  iterate(pg_find_nul_step, limit - start, -1, s, start);

// ---- Encoders ----

// SSLRequest: 8 bytes (len=8, code=80877103 = 0x04D2162F)
fn pg_encode_ssl_request(s:ints, out:int, max_len:int, meta:int) -> ints =
  (max_len < 8 || out < 0 || out + 8 > ints_len(s)) ? pg_fail(s, meta, 1) :
  pg_ok(pg_put_i32_be(pg_put_i32_be(s, out, 8), out + 4, 80877103), meta, 8, 0);

// StartupMessage: [len:i32][196608:i32]"user\0"<user>"\0database\0"<db>"\0\0"
fn pg_encode_startup(s:ints, user_off:int, user_len:int, db_off:int, db_len:int, out:int, max_len:int, meta:int) -> ints =
  let total = 8 + 5 + user_len + 1 + 9 + db_len + 1 + 1 in
  (user_len <= 0 || db_len <= 0 || total > max_len || out < 0 || out + total > ints_len(s)) ?
    pg_fail(s, meta, 1) :
  let p1 = out + 13 in
  let p2 = p1 + user_len + 1 in
  let p3 = p2 + 9 in
  pg_ok(
    pg_put_u8(pg_put_u8(
      pg_copy_bytes(
        pg_put_u8(pg_put_u8(pg_put_u8(pg_put_u8(pg_put_u8(pg_put_u8(pg_put_u8(pg_put_u8(pg_put_u8(
          pg_put_u8(
            pg_copy_bytes(
              pg_put_u8(pg_put_u8(pg_put_u8(pg_put_u8(pg_put_u8(
                pg_put_i32_be(pg_put_i32_be(s, out, total), out + 4, 196608),
                out + 8, 117), out + 9, 115), out + 10, 101), out + 11, 114), out + 12, 0),
              user_off, p1, user_len),
            p1 + user_len, 0),
          p2, 100), p2 + 1, 97), p2 + 2, 116), p2 + 3, 97), p2 + 4, 98), p2 + 5, 97), p2 + 6, 115), p2 + 7, 101), p2 + 8, 0),
        db_off, p3, db_len),
      p3 + db_len, 0), p3 + db_len + 1, 0),
    meta, total, 196608);

// Simple Query ('Q'=81)
fn pg_encode_query(s:ints, q_off:int, q_len:int, out:int, max_len:int, meta:int) -> ints =
  let body_len = 4 + q_len + 1 in
  let total = 1 + body_len in
  (q_len < 0 || total > max_len || out < 0 || out + total > ints_len(s)) ? pg_fail(s, meta, 1) :
  pg_ok(
    pg_put_u8(
      pg_copy_bytes(pg_put_i32_be(pg_put_u8(s, out, 81), out + 1, body_len), q_off, out + 5, q_len),
      out + 5 + q_len, 0),
    meta, total, 81);

// Sync ('S'=83)
fn pg_encode_sync(s:ints, out:int, max_len:int, meta:int) -> ints =
  (max_len < 5 || out < 0 || out + 5 > ints_len(s)) ? pg_fail(s, meta, 1) :
  pg_ok(pg_put_i32_be(pg_put_u8(s, out, 83), out + 1, 4), meta, 5, 83);

// Terminate ('X'=88)
fn pg_encode_terminate(s:ints, out:int, max_len:int, meta:int) -> ints =
  (max_len < 5 || out < 0 || out + 5 > ints_len(s)) ? pg_fail(s, meta, 1) :
  pg_ok(pg_put_i32_be(pg_put_u8(s, out, 88), out + 1, 4), meta, 5, 88);

// Extended Query Parse ('P'=80): stmt\0 + query\0 + i16 param_count (0 or 1 OID)
fn pg_parse_oid_tail(s:ints, p3:int, np:int, oid0:int, total:int, meta:int) -> ints =
  pg_ok(np == 1 ? pg_put_i32_be(s, p3 + 2, oid0) : s, meta, total, 80);

fn pg_encode_parse_oid1(s:ints, stmt_off:int, stmt_len:int, q_off:int, q_len:int, nparams:int, oid0:int, out:int, max_len:int, meta:int) -> ints =
  let np = nparams < 0 ? 0 : (nparams > 1 ? 1 : nparams) in
  let body_len = 4 + stmt_len + 1 + q_len + 1 + 2 + np * 4 in
  let total = 1 + body_len in
  (stmt_len < 0 || q_len < 0 || nparams < 0 || nparams > 1 || total > max_len || out < 0 || out + total > ints_len(s)) ?
    pg_fail(s, meta, 1) :
  let p1 = out + 5 in
  let p2 = p1 + stmt_len + 1 in
  let p3 = p2 + q_len + 1 in
  pg_parse_oid_tail(
    pg_put_i16_be(
      pg_put_u8(
        pg_copy_bytes(
          pg_put_u8(
            pg_copy_bytes(pg_put_i32_be(pg_put_u8(s, out, 80), out + 1, body_len), stmt_off, p1, stmt_len),
            p1 + stmt_len, 0),
          q_off, p2, q_len),
        p2 + q_len, 0),
      p3, np),
    p3, np, oid0, total, meta);

// Extended Query Bind ('B'=66): portal\0 + stmt\0 + i16(0) + i16(nparams) + [i32 len + bytes] + i16(0)
fn pg_bind_param_tail(s:ints, c4:int, has_param:int, p_off:int, p_len:int, param_bytes:int, total:int, meta:int) -> ints =
  let s5 = has_param == 0 ? s :
    (p_len < 0 ? pg_put_i32_be(s, c4, -1) :
     pg_copy_bytes(pg_put_i32_be(s, c4, p_len), p_off, c4 + 4, p_len)) in
  pg_ok(pg_put_i16_be(s5, c4 + param_bytes, 0), meta, total, 66);

fn pg_encode_bind_text1(s:ints, portal_off:int, portal_len:int, stmt_off:int, stmt_len:int, has_param:int, p_off:int, p_len:int, out:int, max_len:int, meta:int) -> ints =
  let param_bytes = has_param == 0 ? 0 : (p_len < 0 ? 4 : 4 + p_len) in
  let body_len = 4 + portal_len + 1 + stmt_len + 1 + 2 + 2 + param_bytes + 2 in
  let total = 1 + body_len in
  (portal_len < 0 || stmt_len < 0 || total > max_len || out < 0 || out + total > ints_len(s)) ?
    pg_fail(s, meta, 1) :
  let c1 = out + 5 in
  let c2 = c1 + portal_len + 1 in
  let c3 = c2 + stmt_len + 1 in
  let c4 = c3 + 4 in
  pg_bind_param_tail(
    pg_put_i16_be(
      pg_put_i16_be(
        pg_put_u8(
          pg_copy_bytes(
            pg_put_u8(
              pg_copy_bytes(pg_put_i32_be(pg_put_u8(s, out, 66), out + 1, body_len), portal_off, c1, portal_len),
              c1 + portal_len, 0),
            stmt_off, c2, stmt_len),
          c2 + stmt_len, 0),
        c3, 0),
      c3 + 2, has_param == 0 ? 0 : 1),
    c4, has_param, p_off, p_len, param_bytes, total, meta);

// Extended Query Describe ('D'=68): kind ('S'=83 or 'P'=80) + name\0
fn pg_encode_describe(s:ints, kind:int, name_off:int, name_len:int, out:int, max_len:int, meta:int) -> ints =
  let body_len = 4 + 1 + name_len + 1 in
  let total = 1 + body_len in
  ((kind != 83 && kind != 80) || name_len < 0 || total > max_len || out < 0 || out + total > ints_len(s)) ?
    pg_fail(s, meta, 1) :
  pg_ok(
    pg_put_u8(
      pg_copy_bytes(pg_put_u8(pg_put_i32_be(pg_put_u8(s, out, 68), out + 1, body_len), out + 5, kind), name_off, out + 6, name_len),
      out + 6 + name_len, 0),
    meta, total, 68);

// Extended Query Execute ('E'=69): portal\0 + i32 max_rows
fn pg_encode_execute(s:ints, portal_off:int, portal_len:int, max_rows:int, out:int, max_len:int, meta:int) -> ints =
  let body_len = 4 + portal_len + 1 + 4 in
  let total = 1 + body_len in
  (portal_len < 0 || max_rows < 0 || total > max_len || out < 0 || out + total > ints_len(s)) ?
    pg_fail(s, meta, 1) :
  pg_ok(
    pg_put_i32_be(
      pg_put_u8(
        pg_copy_bytes(pg_put_i32_be(pg_put_u8(s, out, 69), out + 1, body_len), portal_off, out + 5, portal_len),
        out + 5 + portal_len, 0),
      out + 5 + portal_len + 1, max_rows),
    meta, total, 69);

// SASLInitialResponse ('p'=112): mech\0 + i32 client_first_len + client_first
fn pg_encode_sasl_initial(s:ints, mech_off:int, mech_len:int, cf_off:int, cf_len:int, out:int, max_len:int, meta:int) -> ints =
  let body_len = 4 + mech_len + 1 + 4 + cf_len in
  let total = 1 + body_len in
  (mech_len <= 0 || cf_len <= 0 || total > max_len || out < 0 || out + total > ints_len(s)) ?
    pg_fail(s, meta, 1) :
  let p1 = out + 5 in
  let p2 = p1 + mech_len + 1 in
  pg_ok(
    pg_copy_bytes(
      pg_put_i32_be(
        pg_put_u8(
          pg_copy_bytes(pg_put_i32_be(pg_put_u8(s, out, 112), out + 1, body_len), mech_off, p1, mech_len),
          p1 + mech_len, 0),
        p2, cf_len),
      cf_off, p2 + 4, cf_len),
    meta, total, 112);

// SASLResponse ('p'=112): raw client-final payload
fn pg_encode_sasl_response(s:ints, cf_off:int, cf_len:int, out:int, max_len:int, meta:int) -> ints =
  let body_len = 4 + cf_len in
  let total = 1 + body_len in
  (cf_len <= 0 || total > max_len || out < 0 || out + total > ints_len(s)) ?
    pg_fail(s, meta, 1) :
  pg_ok(
    pg_copy_bytes(pg_put_i32_be(pg_put_u8(s, out, 112), out + 1, body_len), cf_off, out + 5, cf_len),
    meta, total, 112);

// ---- Backend Frame Validation & Parsers ----

fn pg_validate_frame(s:ints, off:int, avail:int, max_len:int, expect_tag:int) -> int =
  (off < 0 || avail < 5 || off + avail > ints_len(s)) ? -2 :
  let tag = pg_get_u8(s, off) in
  (expect_tag >= 0 && tag != expect_tag) ? -3 :
  let body_len = pg_get_i32_be(s, off + 1) in
  (body_len < 4 || body_len > max_len) ? -4 :
  let total = 1 + body_len in
  (total > avail) ? -2 : total;

// ReadyForQuery ('Z'=90): len must be 5, status must be 'I'(73), 'T'(84), or 'E'(69)
fn pg_parse_ready_for_query(s:ints, off:int, avail:int, max_len:int, meta:int) -> ints =
  let total = pg_validate_frame(s, off, avail, max_len, 90) in
  total < 0 ? pg_fail(s, meta, 0 - total) :
  total != 6 ? pg_fail(s, meta, 4) :
  let st = pg_get_u8(s, off + 5) in
  (st != 73 && st != 84 && st != 69) ? pg_fail(s, meta, 6) :
  pg_ok(s, meta, total, st);

// Authentication ('R'=82): extracts auth code & payload offset/len
fn pg_parse_auth(s:ints, off:int, avail:int, max_len:int, meta:int) -> ints =
  let total = pg_validate_frame(s, off, avail, max_len, 82) in
  total < 0 ? pg_fail(s, meta, 0 - total) :
  total < 9 ? pg_fail(s, meta, 4) :
  let code = pg_get_i32_be(s, off + 5) in
  let pay_off = off + 9 in
  let pay_len = total - 9 in
  ints_set(ints_set(pg_ok(s, meta, total, code), meta + 4, pay_off), meta + 5, pay_len);

// ErrorResponse ('E'=69) / NoticeResponse ('N'=78): extracts C(SQLSTATE) & M(Message)
fn pg_err_scan_step(st:ints, i:int, limit:int, meta:int) -> ints =
  let done = ints_get(st, meta + 1, 0) in
  let cur = ints_get(st, meta + 3, 0) in
  (done != 0 || cur >= limit) ? st :
  let ftype = pg_get_u8(st, cur) in
  ftype == 0 ? ints_set(ints_set(st, meta + 1, 1), meta + 3, cur + 1) :
  let z = pg_find_nul(st, cur + 1, limit) in
  z < 0 ? ints_set(st, meta + 1, -5) :
  let val_off = cur + 1 in
  let val_len = z - val_off in
  ints_set(
    ftype == 67 ? ints_set(ints_set(st, meta + 4, val_off), meta + 5, val_len) :
    (ftype == 77 ? ints_set(ints_set(st, meta + 6, val_off), meta + 7, val_len) : st),
    meta + 3, z + 1);

fn pg_err_finish(s:ints, total:int, expect_tag:int, meta:int) -> ints =
  ints_get(s, meta + 1, 0) != 1 ? pg_fail(s, meta, 5) :
  pg_ok(s, meta, total, expect_tag);

fn pg_parse_error_or_notice(s:ints, off:int, avail:int, max_len:int, expect_tag:int, meta:int) -> ints =
  let total = pg_validate_frame(s, off, avail, max_len, expect_tag) in
  total < 0 ? pg_fail(s, meta, 0 - total) :
  let limit = off + total in
  pg_err_finish(
    iterate(pg_err_scan_step, total - 5,
      ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s,
        meta + 1, 0), meta + 3, off + 5), meta + 4, 0), meta + 5, 0), meta + 6, 0), meta + 7, 0),
      limit, meta),
    total, expect_tag, meta);

// RowDescription ('T'=84): validates every column cstring + 18-byte descriptor
fn pg_rowdesc_step(st:ints, i:int, limit:int, meta:int) -> ints =
  let err = ints_get(st, meta + 1, 0) in
  let cur = ints_get(st, meta + 3, 0) in
  err != 0 ? st :
  let z = pg_find_nul(st, cur, limit) in
  z < 0 ? ints_set(st, meta + 1, 5) :
  let next = z + 1 + 18 in
  next > limit ? ints_set(st, meta + 1, 2) :
  ints_set(st, meta + 3, next);

fn pg_cols_finish(s:ints, limit:int, total:int, ncols:int, meta:int) -> ints =
  let err = ints_get(s, meta + 1, 0) in
  err != 0 ? pg_fail(s, meta, err) :
  (ints_get(s, meta + 3, 0) != limit ? pg_fail(s, meta, 4) :
   pg_ok(s, meta, total, ncols));

fn pg_rowdesc_iter(s:ints, ncols:int, limit:int, total:int, meta:int) -> ints =
  pg_cols_finish(ncols == 0 ? s : iterate(pg_rowdesc_step, ncols, s, limit, meta), limit, total, ncols, meta);

fn pg_parse_row_description(s:ints, off:int, avail:int, max_len:int, meta:int) -> ints =
  let total = pg_validate_frame(s, off, avail, max_len, 84) in
  total < 0 ? pg_fail(s, meta, 0 - total) :
  total < 7 ? pg_fail(s, meta, 4) :
  let ncols = pg_get_u16_be(s, off + 5) in
  let limit = off + total in
  pg_rowdesc_iter(ints_set(ints_set(s, meta + 1, 0), meta + 3, off + 7), ncols, limit, total, meta);

// DataRow ('D'=68): validates every column length (-1 for NULL, >=0 within packet bounds)
fn pg_datarow_step(st:ints, i:int, limit:int, meta:int) -> ints =
  let err = ints_get(st, meta + 1, 0) in
  let cur = ints_get(st, meta + 3, 0) in
  err != 0 ? st :
  cur + 4 > limit ? ints_set(st, meta + 1, 2) :
  let clen = pg_get_i32_be(st, cur) in
  clen < -1 ? ints_set(st, meta + 1, 4) :
  let pay_len = clen == -1 ? 0 : clen in
  let next = cur + 4 + pay_len in
  next > limit ? ints_set(st, meta + 1, 2) :
  ints_set(
    i == 0 ? ints_set(ints_set(st, meta + 4, cur + 4), meta + 5, clen) : st,
    meta + 3, next);

fn pg_datarow_iter(s:ints, ncols:int, limit:int, total:int, meta:int) -> ints =
  pg_cols_finish(ncols == 0 ? s : iterate(pg_datarow_step, ncols, s, limit, meta), limit, total, ncols, meta);

fn pg_parse_data_row(s:ints, off:int, avail:int, max_len:int, meta:int) -> ints =
  let total = pg_validate_frame(s, off, avail, max_len, 68) in
  total < 0 ? pg_fail(s, meta, 0 - total) :
  total < 7 ? pg_fail(s, meta, 4) :
  let ncols = pg_get_u16_be(s, off + 5) in
  let limit = off + total in
  pg_datarow_iter(
    ints_set(ints_set(ints_set(ints_set(s, meta + 1, 0), meta + 3, off + 7), meta + 4, 0), meta + 5, -1),
    ncols, limit, total, meta);

// CommandComplete ('C'=67): validates trailing NUL, parses trailing decimal row count
fn pg_cmd_rows_step(acc:int, i:int, s:ints, start:int) -> int =
  let ch = pg_get_u8(s, start + i) in
  (ch >= 48 && ch <= 57) ? (acc * 10 + (ch - 48)) : 0;

fn pg_find_last_space_step(pos:int, i:int, s:ints, start:int) -> int =
  pg_get_u8(s, start + i) == 32 ? (start + i) : pos;

fn pg_parse_command_complete(s:ints, off:int, avail:int, max_len:int, meta:int) -> ints =
  let total = pg_validate_frame(s, off, avail, max_len, 67) in
  total < 0 ? pg_fail(s, meta, 0 - total) :
  let limit = off + total in
  let z = pg_find_nul(s, off + 5, limit) in
  z != limit - 1 ? pg_fail(s, meta, 5) :
  let tag_off = off + 5 in
  let tag_len = z - tag_off in
  let sp = tag_len > 0 ? iterate(pg_find_last_space_step, tag_len, -1, s, tag_off) : -1 in
  let rows = (sp >= 0 && sp + 1 < z) ? iterate(pg_cmd_rows_step, z - (sp + 1), 0, s, sp + 1) : 0 in
  ints_set(ints_set(pg_ok(s, meta, total, rows), meta + 4, tag_off), meta + 5, tag_len);
