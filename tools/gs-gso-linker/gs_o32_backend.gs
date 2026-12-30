// tools/gs-gso-linker/gs_o32_backend.gs — Pure-GS zero-libc Backend .o32 Function-Section Emitter v2
// Contour 1 / Mission 1.2: Compiles multi-module .gs sources directly into variable-length x86-64
// SysV ABI function sections + deterministic E8 <rel32> call relocation tables + manifest.o32
// feeding directly into tools/gs-gso-linker/gs_chunk_cache.gs (link|link-verify).
//
// Supported per function (expression or block body):
//   fn f(p0:int, ..., p19:int) -> int = <expr>; (0..20 ordinary parameters)
//   fn f(p0:int, ..., p19:int) -> int = {
//     let x = <expr>;
//     x = <expr>;
//     if (<cond>) { ... } else { ... }
//     while (<cond>) { ... }
//     return <expr>;
//   };
//   <expr>: ints, unary '-', vars/params, parens, + - * & | ^ == != < <= > >=, direct calls f(a0..a19) with exact declared arity.
//   Entry function `main` is always assigned sym_id = 0 for _start linkage.
//
// Zero external hand-written manifest, zero direct recursion (iterate-only), O_NOFOLLOW=0x20000, zero libc.
//
// Memory map in 2 MB mmap arena (b):
//   0..255        : scalar state
//     48=n_fns, 56=src_len, 64=scan_pos, 72=err, 80=total_relocs, 88=total_bytes,
//     96=cdir_len, 104=sec_dir_len, 112=man_len, 120=cur_fn, 128=code_len,
//     136=n_relocs, 144=op_top, 152=call_top, 160=t0, 168=expr_end, 176=expr_pos,
//     184=cur_n_vars, 192=tok_len, 200=tok_off, 208=main_idx, 216=cf_top, 224=tmp0,
//     232=expect_operand, 240=stmt_end, 248=has_ret
//   256..271      : clock_gettime timespec
//   272..335      : decimal scratch
//   4096..4607    : cache_dir string
//   4608..5119    : sec_dir string (<cache_dir>/sec)
//   5120..5631    : cur_path scratch
//   5632..6143    : src_path scratch
//   2621440..3670015: concatenated source buffer (1 MB)
//   2097152..2230271: fn table (1040 * 128 B):
//     +0 sym_id, +4 name_len, +8 name_off, +12 n_params, +16 body_off, +20 body_len,
//     +24 p_name_off[0..5], +48 p_name_len[0..5], +72 is_block
//   212992..229375: operator stack (2048 * 8 B): +0 kind (1=op,2=lparen), +1 prec, +4 val
//   229376..245759: call frame stack (512 * 16 B): +0 target_sid, +8 arg_count
//   245760..246271: local/param var table for current fn (16 * 16 B): +0 name_off (u32), +4 name_len (u32)
//   249856..258047: control-flow stack (64 * 16 B): +0 kind (1=if_then,2=if_else,3=while), +4 p0 (u32), +8 p1 (u32)
//   262144..327679: emitted x86-64 code buffer for current fn (64 KB)
//   327680..360447: reloc table for current fn (4096 * 8 B): +0 patch_off, +4 target_sid
//   393216..524287: manifest.o32 output buffer (128 KB)

import "std/slice.gs"

/// Reads an unsigned byte from buffer b at offset o.
effect(mmap) fn gb(b:int, o:int) -> int = buf_byte(b, o) & 255;
/// Writes a byte value into buffer b at offset o.
effect(mmap) fn sb(b:int, o:int, v:int) -> int = buf_set_byte(b, o, v & 255);

/// Copies one byte during bounded buffer memcpy iteration.
effect(mmap)
fn w22_gs_o32_backend_3631be_memcpy_step(b:int, i:int) -> int =
  let dst = buf_u64(b, 0) in
  let src = buf_u64(b, 8) in
  sq(b, sb(b, dst + i, buf_byte(b, src + i)));

/// Copies n bytes from src buffer to dst buffer.
effect(mmap)
fn memcpy_buf(b:int, dst:int, src:int, n:int) -> int =
  n <= 0 ? b :
  (dst > src && dst < src + n) ?
    (iterate(w22_gs_o32_backend_3631be_memcpy_step, n, sq(b, buf_set_u64(b, 0, dst) + buf_set_u64(b, 8, src)))) :
    (buf_copy(b + dst, b + src, n) != 0 ? b : b);


/// Copies one byte of a CLI argument string up to NUL.
effect(mmap)
fn w22_gs_o32_backend_3631be_copy_argv_step(b:int, i:int) -> int =
  let dst = buf_u64(b, 0) in
  let src = buf_u64(b, 8) in
  let done = buf_u64(b, 16) in
  done != 0 ? b : (
    let c = buf_byte(src, i) & 255 in
    let _w = sb(b, dst + i, c) in
    (c == 0 ? (sq(b, (_w + buf_set_u64(b, 16, 1)))) : (sq(b, _w)))
  );

/// Copies a NUL-terminated CLI argument into dst with bound check.
effect(mmap)
fn w22_gs_o32_backend_3631be_copy_argv_z(b:int, idx:int, dst:int, maxn:int) -> int =
  let p = cli_argv_ptr(idx) in
  let b1 = iterate(w22_gs_o32_backend_3631be_copy_argv_step, maxn, sq(b, buf_set_u64(b, 0, dst) + buf_set_u64(b, 8, p) + buf_set_u64(b, 16, 0))) in
  sq(b1, buf_set_byte(b1, dst + maxn - 1, 0));

/// Reads up to max bytes from path using O_RDONLY|O_NOFOLLOW.
effect(mmap, openat, read, close)
fn w22_gs_o32_backend_3631be_read_nofollow(b:int, path_off:int, dst_off:int, maxn:int) -> int =
  let fd = sys_openat(-100, b + path_off, 655360, 0) in
  fd < 0 ? -1 : (
    let n = sys_read(fd, b + dst_off, maxn) in
    sq(n, sys_close(fd))
  );

/// Writes n bytes to path using O_NOFOLLOW fail-closed flags.
effect(mmap, openat, write, close)
fn w22_gs_o32_backend_3631be_write_nofollow(b:int, path_off:int, src_off:int, n:int, mode:int) -> int =
  let fd = sys_openat(-100, b + path_off, 131649, mode) in
  fd < 0 ? -1 : (
    let w = sys_write(fd, b + src_off, n) in
    sq(w, sys_close(fd))
  );

/// Returns the monotonic clock timestamp in microseconds.
effect(mmap, clock_gettime)
fn w22_gs_o32_backend_3631be_now_us(b:int) -> int =
  let rc = sys_clock_gettime(1, b + 256) in
  rc != 0 ? 0 : (buf_u64(b, 256) * 1000000 + buf_u64(b, 264) / 1000);

/// Emits one reversed decimal digit during integer formatting.
effect(mmap)
fn fmt_dec_step(b:int, i:int) -> int =
  let v = buf_u64(b, 272) in
  let n = buf_u64(b, 280) in
  (v == 0 && n > 0) ? b : (
    let d = v % 10 in
    let _w0 = sb(b, 288 + n, 48 + d) in
    let _w1 = _w0 != 999999999 ? buf_set_u64(b, 272, v / 10) : 0 in
    sq(b, _w1 != 999999999 ? buf_set_u64(b, 280, n + 1) : 0)
  );

/// Reverses formatted decimal digits in place.
effect(mmap)
fn fmt_dec_rev(b:int, i:int) -> int =
  let n = buf_u64(b, 280) in
  let dst = buf_u64(b, 24) in
  sq(b, sb(b, dst + i, buf_byte(b, 288 + n - 1 - i)));

/// Formats and appends a non-negative integer as decimal ASCII.
effect(mmap)
fn append_dec(b:int, dst:int, v:int) -> int =
  let uv = v < 0 ? 0 : v in
  uv < 10 ? (
    let _w = sb(b, dst, 48 + uv) in
    _w != 999999999 ? (dst + 1) : (dst + 1)
  ) : (
  uv < 100 ? (
    let q = uv / 10 in
    let _w = sb(b, dst, 48 + q) + sb(b, dst + 1, 48 + (uv - q * 10)) in
    _w != 999999999 ? (dst + 2) : (dst + 2)
  ) : (
  uv < 1000 ? (
    let q1 = uv / 100 in
    let r1 = uv - q1 * 100 in
    let q2 = r1 / 10 in
    let _w = sb(b, dst, 48 + q1) + sb(b, dst + 1, 48 + q2) + sb(b, dst + 2, 48 + (r1 - q2 * 10)) in
    _w != 999999999 ? (dst + 3) : (dst + 3)
  ) : (
  uv < 10000 ? (
    let q1 = uv / 1000 in
    let r1 = uv - q1 * 1000 in
    let q2 = r1 / 100 in
    let r2 = r1 - q2 * 100 in
    let q3 = r2 / 10 in
    let _w = sb(b, dst, 48 + q1) + sb(b, dst + 1, 48 + q2) + sb(b, dst + 2, 48 + q3) + sb(b, dst + 3, 48 + (r2 - q3 * 10)) in
    _w != 999999999 ? (dst + 4) : (dst + 4)
  ) : (
  uv < 100000 ? (
    let q1 = uv / 10000 in
    let r1 = uv - q1 * 10000 in
    let q2 = r1 / 1000 in
    let r2 = r1 - q2 * 1000 in
    let q3 = r2 / 100 in
    let r3 = r2 - q3 * 100 in
    let q4 = r3 / 10 in
    let _w = sb(b, dst, 48 + q1) + sb(b, dst + 1, 48 + q2) + sb(b, dst + 2, 48 + q3) + sb(b, dst + 3, 48 + q4) + sb(b, dst + 4, 48 + (r3 - q4 * 10)) in
    _w != 999999999 ? (dst + 5) : (dst + 5)
  ) : (
  uv < 1000000 ? (
    let q1 = uv / 100000 in
    let r1 = uv - q1 * 100000 in
    let q2 = r1 / 10000 in
    let r2 = r1 - q2 * 10000 in
    let q3 = r2 / 1000 in
    let r3 = r2 - q3 * 1000 in
    let q4 = r3 / 100 in
    let r4 = r3 - q4 * 100 in
    let q5 = r4 / 10 in
    let _w = sb(b, dst, 48 + q1) + sb(b, dst + 1, 48 + q2) + sb(b, dst + 2, 48 + q3) + sb(b, dst + 3, 48 + q4) + sb(b, dst + 4, 48 + q5) + sb(b, dst + 5, 48 + (r4 - q5 * 10)) in
    _w != 999999999 ? (dst + 6) : (dst + 6)
  ) : (
    let b1 = iterate(fmt_dec_step, 20, sq(b, buf_set_u64(b, 272, uv) + buf_set_u64(b, 280, 0) + buf_set_u64(b, 24, dst))) in
    let n = buf_u64(b1, 280) in
    let b2 = iterate(fmt_dec_rev, n, b1) in
    b2 != 999999999 ? (dst + n) : (dst + n)
  ))))));

/// Emits a single machine-code byte into the output buffer.
effect(mmap)
fn emit_u8(b:int, v:int) -> int =
  let pos = buf_u64(b, 128) in
  sq(b, sb(b, 262144 + pos, v) + buf_set_u64(b, 128, pos + 1));

/// Emits a little-endian 32-bit integer into the output buffer.
effect(mmap)
fn emit_u32(b:int, v:int) -> int =
  let pos = buf_u64(b, 128) in
  sq(b, bslice_put_u32_le(b, 262144 + pos, v) + buf_set_u64(b, 128, pos + 4));

/// Emits a 2-byte x86_64 instruction sequence.
effect(mmap)
fn emit_b2(b:int, v0:int, v1:int) -> int =
  let pos = buf_u64(b, 128) in
  sq(b, sb(b, 262144 + pos, v0) + sb(b, 262144 + pos + 1, v1) + buf_set_u64(b, 128, pos + 2));
/// Emits a 3-byte x86_64 instruction sequence.
effect(mmap)
fn emit_b3(b:int, v0:int, v1:int, v2:int) -> int =
  let pos = buf_u64(b, 128) in
  sq(b, sb(b, 262144 + pos, v0) + sb(b, 262144 + pos + 1, v1) + sb(b, 262144 + pos + 2, v2) + buf_set_u64(b, 128, pos + 3));
/// Emits a 4-byte x86_64 instruction sequence.
effect(mmap)
fn emit_b4(b:int, v0:int, v1:int, v2:int, v3:int) -> int =
  let pos = buf_u64(b, 128) in
  let w = (v0 & 255) | ((v1 & 255) << 8) | ((v2 & 255) << 16) | ((v3 & 255) << 24) in
  sq(b, bslice_put_u32_le(b, 262144 + pos, w) + buf_set_u64(b, 128, pos + 4));
/// Emits a 5-byte x86_64 instruction sequence.
effect(mmap)
fn emit_b5(b:int, v0:int, v1:int, v2:int, v3:int, v4:int) -> int =
  let pos = buf_u64(b, 128) in
  let o = 262144 + pos in
  let w = (v0 & 255) | ((v1 & 255) << 8) | ((v2 & 255) << 16) | ((v3 & 255) << 24) in
  sq(b, bslice_put_u32_le(b, o, w) + sb(b, o + 4, v4) + buf_set_u64(b, 128, pos + 5));
/// Emits a 6-byte x86_64 instruction sequence.
effect(mmap)
fn emit_b6(b:int, v0:int, v1:int, v2:int, v3:int, v45:int) -> int =
  let pos = buf_u64(b, 128) in
  let o = 262144 + pos in
  let w = (v0 & 255) | ((v1 & 255) << 8) | ((v2 & 255) << 16) | ((v3 & 255) << 24) in
  sq(b, bslice_put_u32_le(b, o, w) + sb(b, o + 4, v45 & 255) + sb(b, o + 5, (v45 >> 8) & 255) + buf_set_u64(b, 128, pos + 6));

/// Returns 1 if byte c is an ASCII decimal digit ('0'..'9').
/// Returns 1 if byte c can continue an identifier.
effect(mmap)
fn is_ident_cont(c:int) -> int =
  (c < 48 || c > 122) ? 0 :
  ((c >= 97 || c == 95 || (c >= 65 && c <= 90) || c <= 57) ? 1 : 0);

/// Advances past one whitespace byte or comment token.
effect(mmap)
fn w22_gs_o32_backend_3631be_skip_ws_step(b:int, i:int) -> int =
  let p = buf_u64(b, 64) in
  let lim = buf_u64(b, 56) in
  p >= lim ? b : (
    let c = buf_byte(b, 2621440 + p) in
    buf_u64(b, 224) == 1 ? (
      sq(b, buf_set_u64(b, 64, p + 1) + (c == 10 ? buf_set_u64(b, 224, 0) : 0))
    ) : (
      bslice_is_ws(c) == 1 ? (b_wr64(b, 64, p + 1)) : (
        (c == 47 && p + 1 < lim && buf_byte(b, 2621440 + p + 1) == 47) ? (
          sq(b, buf_set_u64(b, 64, p + 2) + buf_set_u64(b, 224, 1))
        ) : b
      )
    )
  );

/// True only while the existing whitespace grammar can advance.
effect(mmap) fn skip_ws_comment_tail_pending(b:int) -> int =
  let p = buf_u64(b, 64) in
  let lim = buf_u64(b, 56) in
  p >= lim ? 0 : (
    buf_u64(b, 224) == 1 ? 1 : (
      let c = buf_byte(b, 2621440 + p) in
      bslice_is_ws(c) == 1 ? 1 : ((c == 47 && p + 1 < lim && buf_byte(b, 2621440 + p + 1) == 47) ? 1 : 0)
    )
  );

/// Advances inside a long exact line comment, reusing the ordinary trivia step otherwise.
effect(mmap) fn skip_ws_comment_tail_step(b:int, i:int) -> int =
  let p = buf_u64(b, 64) in
  let lim = buf_u64(b, 56) in
  (p + 8 <= lim && buf_u64(b, 224) == 1 &&
   swar_has_byte(buf_u64(b, 2621440 + p), 723401728380766730) == 0) ? b_wr64(b, 64, p + 8) :
    w22_gs_o32_backend_3631be_skip_ws_step(b, i);

/// Runs one bounded continuation batch only while trivia remains.
effect(mmap) fn skip_ws_comment_tail_batch(b:int, i:int) -> int =
  skip_ws_comment_tail_pending(b) == 0 ? b : (
    let rem = buf_u64(b, 56) - buf_u64(b, 64) in
    iterate(skip_ws_comment_tail_step, rem > 256 ? 256 : rem, b)
  );

/// Continues only a comment still active after the original finite skip windows.
effect(mmap) fn skip_ws_comment_tail(b:int, lim:int) -> int =
  let rem = lim - buf_u64(b, 64) in
  rem <= 0 ? lim : buf_u64(iterate(skip_ws_comment_tail_batch, (rem + 255) / 256, b), 64);

/// Advances only the existing horizontal-whitespace class; leaves LF/comment semantics unchanged.
effect(mmap) fn skip_ws_hws_tail_step(b:int, i:int) -> int =
  let p = buf_u64(b, 64) in
  let lim = buf_u64(b, 56) in
  (p < lim && bslice_is_hws(buf_byte(b, 2621440 + p)) == 1) ?
    b_wr64(b, 64, p + 1) : b;

/// Runs a finite horizontal-trivia batch while existing horizontal space remains.
effect(mmap) fn skip_ws_hws_tail_batch(b:int, i:int) -> int =
  let p = buf_u64(b, 64) in
  let lim = buf_u64(b, 56) in
  (p >= lim || bslice_is_hws(buf_byte(b, 2621440 + p)) == 0) ? b : (
    let rem = lim - p in
    iterate(skip_ws_hws_tail_step, rem > 256 ? 256 : rem, b)
  );

/// Continues existing horizontal whitespace within the source bound.
effect(mmap) fn skip_ws_hws_tail(b:int, lim:int) -> int =
  let rem = lim - buf_u64(b, 64) in
  rem <= 0 ? lim : buf_u64(iterate(skip_ws_hws_tail_batch, (rem + 255) / 256, b), 64);

/// Skips whitespace and comments byte-by-byte from pos.
effect(mmap) fn skip_ws_slow(b:int, pos:int, lim:int) -> int =
    let rem = lim - pos + 1 in
    let _s = buf_set_u64(b, 64, pos) + buf_set_u64(b, 56, lim) + buf_set_u64(b, 224, 0) in
    let n0 = rem > 8 ? 8 : rem in
    let b0 = iterate(w22_gs_o32_backend_3631be_skip_ws_step, n0, sq(b, _s)) in
    let p0 = buf_u64(b0, 64) in
    (rem > 8 && p0 < lim && (buf_u64(b0, 224) == 1 || buf_byte(b0, 2621440 + p0) == 32 || buf_byte(b0, 2621440 + p0) == 10 || buf_byte(b0, 2621440 + p0) == 13 || buf_byte(b0, 2621440 + p0) == 9 || buf_byte(b0, 2621440 + p0) == 47)) ? (
      let r1 = rem - 8 in
      let n1 = r1 > 56 ? 56 : r1 in
      let b1 = iterate(w22_gs_o32_backend_3631be_skip_ws_step, n1, b0) in
      let p1 = buf_u64(b1, 64) in
      (r1 > 56 && p1 < lim && (buf_u64(b1, 224) == 1 || buf_byte(b1, 2621440 + p1) == 32 || buf_byte(b1, 2621440 + p1) == 10 || buf_byte(b1, 2621440 + p1) == 13 || buf_byte(b1, 2621440 + p1) == 9 || buf_byte(b1, 2621440 + p1) == 47)) ? (
      let r2 = lim - p1 + 1 in
      let n2 = r2 > 256 ? 256 : r2 in
      let b2 = iterate(w22_gs_o32_backend_3631be_skip_ws_step, n2, b1) in
      let p2 = buf_u64(b2, 64) in
      (r2 > 256 && p2 < lim && (buf_u64(b2, 224) == 1 || buf_byte(b2, 2621440 + p2) == 32 || buf_byte(b2, 2621440 + p2) == 10 || buf_byte(b2, 2621440 + p2) == 13 || buf_byte(b2, 2621440 + p2) == 9 || buf_byte(b2, 2621440 + p2) == 47)) ? (
        let r3 = lim - p2 + 1 in
        let n3 = r3 > 2048 ? 2048 : r3 in
        let b3 = iterate(w22_gs_o32_backend_3631be_skip_ws_step, n3, b2) in
        let p3 = buf_u64(b3, 64) in
        (p3 < lim && buf_u64(b3, 224) == 1) ? skip_ws_comment_tail(b3, lim) :
        (p3 < lim && bslice_is_hws(buf_byte(b3, 2621440 + p3)) == 1) ? skip_ws_hws_tail(b3, lim) : p3
      ) : p2
      ) : p1
    ) : p0;

/// Skips whitespace and comments using SWAR fast path.
effect(mmap)
fn w22_gs_o32_backend_3631be_skip_ws(b:int, pos:int, lim:int) -> int =
  pos >= lim ? pos : (
    let c0 = buf_byte(b, 2621440 + pos) in
    (c0 > 47 || (c0 != 32 && c0 != 10 && c0 != 13 && c0 != 9 && c0 != 47)) ? pos : (
      c0 == 47 ? skip_ws_slow(b, pos, lim) : (
        let p1 = pos + 1 in
        p1 >= lim ? p1 : (
          let c1 = buf_byte(b, 2621440 + p1) in
          (c1 > 47 || (c1 != 32 && c1 != 10 && c1 != 13 && c1 != 9 && c1 != 47)) ? p1 : (
            c1 == 47 ? skip_ws_slow(b, p1, lim) : (
              let p2 = p1 + 1 in
              p2 >= lim ? p2 : (
                let c2 = buf_byte(b, 2621440 + p2) in
                (c2 > 47 || (c2 != 32 && c2 != 10 && c2 != 13 && c2 != 9 && c2 != 47)) ? p2 : (
                  c2 == 47 ? skip_ws_slow(b, p2, lim) : (
                    let p3 = p2 + 1 in
                    p3 >= lim ? p3 : (
                      let c3 = buf_byte(b, 2621440 + p3) in
                      (c3 > 47 || (c3 != 32 && c3 != 10 && c3 != 13 && c3 != 9 && c3 != 47)) ? p3 : (
                        c3 == 47 ? skip_ws_slow(b, p3, lim) : (
                          let p4 = p3 + 1 in
                          p4 >= lim ? p4 : (
                            let c4 = buf_byte(b, 2621440 + p4) in
                            (c4 > 47 || (c4 != 32 && c4 != 10 && c4 != 13 && c4 != 9 && c4 != 47)) ? p4 :
                              skip_ws_slow(b, p4, lim)
                          )
                        )
                      )
                    )
                  )
                )
              )
            )
          )
        )
      )
    )
  );

/// Advances one byte while scanning an identifier token.
effect(mmap)
fn w22_gs_o32_backend_3631be_scan_ident_step(b:int, i:int) -> int =
  let p = buf_u64(b, 64) in
  let lim = buf_u64(b, 56) in
  (p < lim && is_ident_cont(buf_byte(b, 2621440 + p)) == 1) ? (b_wr64(b, 64, p + 1)) : b;

/// Returns the end offset of an identifier starting at pos.
effect(mmap)
fn scan_ident_end(b:int, pos:int, lim:int) -> int =
  (pos >= lim || is_ident_cont(buf_byte(b, 2621440 + pos)) == 0) ? pos : (
    let p1 = pos + 1 in
    (p1 >= lim || is_ident_cont(buf_byte(b, 2621440 + p1)) == 0) ? p1 : (
      let p2 = pos + 2 in
      (p2 >= lim || is_ident_cont(buf_byte(b, 2621440 + p2)) == 0) ? p2 : (
        let p3 = pos + 3 in
        (p3 >= lim || is_ident_cont(buf_byte(b, 2621440 + p3)) == 0) ? p3 : (
          let p4 = pos + 4 in
          (p4 >= lim || is_ident_cont(buf_byte(b, 2621440 + p4)) == 0) ? p4 : (
            let p5 = pos + 5 in
            (p5 >= lim || is_ident_cont(buf_byte(b, 2621440 + p5)) == 0) ? p5 : (
              let p6 = pos + 6 in
              (p6 >= lim || is_ident_cont(buf_byte(b, 2621440 + p6)) == 0) ? p6 : (
                let p7 = pos + 7 in
                (p7 >= lim || is_ident_cont(buf_byte(b, 2621440 + p7)) == 0) ? p7 : (
                  let p8 = pos + 8 in
                  (p8 >= lim || is_ident_cont(buf_byte(b, 2621440 + p8)) == 0) ? p8 : (
                    let p9 = pos + 9 in
                    (p9 >= lim || is_ident_cont(buf_byte(b, 2621440 + p9)) == 0) ? p9 : (
                      let p10 = pos + 10 in
                      (p10 >= lim || is_ident_cont(buf_byte(b, 2621440 + p10)) == 0) ? p10 : (
                        let p11 = pos + 11 in
                        (p11 >= lim || is_ident_cont(buf_byte(b, 2621440 + p11)) == 0) ? p11 : (
                          let p12 = pos + 12 in
                          (p12 >= lim || is_ident_cont(buf_byte(b, 2621440 + p12)) == 0) ? p12 : (
                            let p13 = pos + 13 in
                            (p13 >= lim || is_ident_cont(buf_byte(b, 2621440 + p13)) == 0) ? p13 : (
                              let p14 = pos + 14 in
                              (p14 >= lim || is_ident_cont(buf_byte(b, 2621440 + p14)) == 0) ? p14 : (
                                let p15 = pos + 15 in
                                (p15 >= lim || is_ident_cont(buf_byte(b, 2621440 + p15)) == 0) ? p15 : (
                                  let p16 = pos + 16 in
                                  (p16 >= lim || is_ident_cont(buf_byte(b, 2621440 + p16)) == 0) ? p16 : (
                                    let b0 = sq(b, buf_set_u64(b, 64, p16) + buf_set_u64(b, 56, lim)) in
                                    let b1 = iterate(w22_gs_o32_backend_3631be_scan_ident_step, 16, b0) in
                                    let q1 = buf_u64(b1, 64) in
                                    (q1 >= lim || is_ident_cont(buf_byte(b1, 2621440 + q1)) == 0) ? q1 :
                                      buf_u64(iterate(w22_gs_o32_backend_3631be_scan_ident_step, 32, b1), 64)
                                  )
                                )
                              )
                            )
                          )
                        )
                      )
                    )
                  )
                )
              )
            )
          )
        )
      )
    )
  );

/// Advances over one ASCII zero in the leading decimal padding.
effect(mmap) fn dec_skip_zero_step(b:int, _i:int) -> int =
  let p = buf_u64(b, 64) in
  let lim = buf_u64(b, 56) in
  p >= lim ? b : (buf_byte(b, 2621440 + p) == 48 ? b_wr64(b, 64, p + 1) : b);

/// Skips the complete run of zero padding without consuming a nonzero digit or delimiter.
effect(mmap) fn dec_skip_zeros(b:int, pos:int, lim:int) -> int =
  let rem = lim - pos in
  let b1 = iterate(dec_skip_zero_step, rem < 8 ? rem : 8,
    sq(b, buf_set_u64(b, 64, pos) + buf_set_u64(b, 56, lim))) in
  let p1 = buf_u64(b1, 64) in
  p1 >= lim ? p1 : (buf_byte(b1, 2621440 + p1) != 48 ? p1 : (
    let r1 = lim - p1 in
    let b2 = iterate(dec_skip_zero_step, r1 < 56 ? r1 : 56, b1) in
    let p2 = buf_u64(b2, 64) in
    p2 >= lim ? p2 : (buf_byte(b2, 2621440 + p2) != 48 ? p2 : (
      let r2 = lim - p2 in
      let b3 = iterate(dec_skip_zero_step, r2 < 256 ? r2 : 256, b2) in
      let p3 = buf_u64(b3, 64) in
      p3 >= lim ? p3 : (buf_byte(b3, 2621440 + p3) != 48 ? p3 :
        buf_u64(iterate(dec_skip_zero_step, lim - p3, b3), 64))
    ))
  ));

/// Advances one byte while scanning a decimal integer literal.
effect(mmap)
fn scan_num_step(b:int, i:int) -> int =
  let p = buf_u64(b, 64) in
  let lim = buf_u64(b, 56) in
  (p < lim && bslice_is_digit(buf_byte(b, 2621440 + p)) == 1) ? (
    let v = buf_u64(b, 224) * 10 + (buf_byte(b, 2621440 + p) - 48) in
    sq(b, buf_set_u64(b, 64, p + 1) + buf_set_u64(b, 224, v))
  ) : b;

/// Scans up to nineteen significant digits after all decimal zero padding.
effect(mmap) fn dec_scan_padding(b:int, pos:int, lim:int) -> int =
  let p = dec_skip_zeros(b, pos, lim) in
  let rem = lim - p in
  let b0 = sq(b, buf_set_u64(b, 64, p) + buf_set_u64(b, 56, lim) + buf_set_u64(b, 224, 0)) in
  rem <= 0 ? b0 : iterate(scan_num_step, rem < 19 ? rem : 19, b0);

/// Accepts the padded path only for a complete representable signed decimal token.
effect(mmap) fn dec_padding_valid(b:int, lim:int) -> int =
  let p = buf_u64(b, 64) in
  let v = buf_u64(b, 224) in
  let ended = p >= lim ? 1 : (bslice_is_digit(buf_byte(b, 2621440 + p)) == 0 ? 1 : 0) in
  ended == 0 ? 0 : (v >= 0 ? 1 : (
    v != -9223372036854775808 ? 0 : (
      // The minimum signed magnitude is representable only under a direct unary minus.
      let top = buf_u64(b, 144) in
      top <= 0 ? 0 : (
        let o = 212992 + (top - 1) * 8 in
        (buf_byte(b, o) == 1 && bslice_get_u32_le(b, o + 4) == 126) ? 1 : 0
      )
    )
  ));

/// Advances one byte while scanning a hexadecimal integer literal.
effect(mmap)
fn scan_hex_step(b:int, i:int) -> int =
  let p = buf_u64(b, 64) in
  let lim = buf_u64(b, 56) in
  p >= lim ? b : (
    let ch = buf_byte(b, 2621440 + p) in
    let d = (ch >= 48 && ch <= 57) ? (ch - 48) : ((ch >= 97 && ch <= 102) ? (ch - 87) : ((ch >= 65 && ch <= 70) ? (ch - 55) : -1)) in
    d >= 0 ? sq(b, buf_set_u64(b, 64, p + 1) + buf_set_u64(b, 224, buf_u64(b, 224) * 16 + d)) : b
  );

/// Checks if an 8-byte word contains the target byte value.
fn swar_has_byte(w:int, pat:int) -> int =
  let x = w ^ pat in
  (((x - 72340172838076673) & (x ^ -1) & -9187201950435737472) != 0) ? 1 : 0;

/// Advances one SWAR word while searching for a delimiter byte.
effect(mmap)
fn scan_until_char_step(b:int, i:int) -> int =
  let p = buf_u64(b, 64) in
  let lim = buf_u64(b, 56) in
  let ch = buf_u64(b, 224) in
  p >= lim ? b : (
    (p + 8 <= lim && swar_has_byte(buf_u64(b, 2621440 + p), ch * 72340172838076673) == 0) ? b_wr64(b, 64, p + 8) : (
      buf_byte(b, 2621440 + p) != ch ? b_wr64(b, 64, p + 1) : b
    )
  );

/// Scans trailing bytes for a delimiter character.
effect(mmap)
fn scan_until_char_tail(b:int, ch:int, lim:int) -> int =
  let p1 = buf_u64(b, 64) in
  (p1 < lim && buf_byte(b, 2621440 + p1) != ch) ? (
    let r2 = lim - p1 + 1 in
    let b2 = iterate(scan_until_char_step, r2 > 512 ? 512 : r2, b) in
    let p2 = buf_u64(b2, 64) in
    (p2 < lim && buf_byte(b2, 2621440 + p2) != ch) ? (
      let r3 = lim - p2 + 1 in
      let b3 = iterate(scan_until_char_step, r3 > 2048 ? 2048 : r3, b2) in
      let p3 = buf_u64(b3, 64) in
      (p3 < lim && buf_byte(b3, 2621440 + p3) != ch) ? (
        buf_u64(iterate(scan_until_char_step, lim - p3 + 1, b3), 64)
      ) : p3
    ) : p2
  ) : p1;

/// Scans byte-by-byte for a delimiter character.
effect(mmap)
fn scan_until_char_slow(b:int, pos:int, lim:int, ch:int) -> int =
  let rem = lim - pos + 1 in
  let _s = buf_set_u64(b, 64, pos) + buf_set_u64(b, 56, lim) + buf_set_u64(b, 224, ch) in
  let n0 = rem > 32 ? 32 : rem in
  let b0 = iterate(scan_until_char_step, n0, sq(b, _s)) in
  let p0 = buf_u64(b0, 64) in
  (rem > 32 && p0 < lim && buf_byte(b0, 2621440 + p0) != ch) ? (
    let r1 = lim - p0 + 1 in
    let b1 = iterate(scan_until_char_step, r1 > 128 ? 128 : r1, b0) in
    scan_until_char_tail(b1, ch, lim)
  ) : p0;

/// Finds the next occurrence of target byte c starting at pos.
effect(mmap)
fn scan_until_char(b:int, pos:int, lim:int, ch:int) -> int =
  (pos >= lim || buf_byte(b, 2621440 + pos) == ch) ? pos : (
    let p1 = pos + 1 in
    (p1 >= lim || buf_byte(b, 2621440 + p1) == ch) ? p1 : (
      let p2 = pos + 2 in
      (p2 >= lim || buf_byte(b, 2621440 + p2) == ch) ? p2 : (
        let p3 = pos + 3 in
        (p3 >= lim || buf_byte(b, 2621440 + p3) == ch) ? p3 : (
          let p4 = pos + 4 in
          (p4 >= lim || buf_byte(b, 2621440 + p4) == ch) ? p4 : (
            let p5 = pos + 5 in
            (p5 >= lim || buf_byte(b, 2621440 + p5) == ch) ? p5 : (
              let p6 = pos + 6 in
              (p6 >= lim || buf_byte(b, 2621440 + p6) == ch) ? p6 : (
                let p7 = pos + 7 in
                (p7 >= lim || buf_byte(b, 2621440 + p7) == ch) ? p7 : (
                  let p8 = pos + 8 in
                  (p8 >= lim || buf_byte(b, 2621440 + p8) == ch) ? p8 :
                    scan_until_char_slow(b, p8, lim, ch)
                )
              )
            )
          )
        )
      )
    )
  );

/// Advances one token while scanning an expression up to ';'.
effect(mmap)
fn scan_expr_semi_step(b:int, i:int) -> int =
  let p = buf_u64(b, 64) in
  let lim = buf_u64(b, 56) in
  let st = buf_u64(b, 224) in
  (st == 9 || p >= lim) ? b : (
    (st == 0 && p + 8 <= lim &&
     swar_has_byte(buf_u64(b, 2621440 + p), 4268070197446523707) == 0 &&
     swar_has_byte(buf_u64(b, 2621440 + p), 3399988123389603631) == 0 &&
     swar_has_byte(buf_u64(b, 2621440 + p), 2459565876494606882) == 0) ? b_wr64(b, 64, p + 8) : (
    (st == 1 && p + 8 <= lim &&
     swar_has_byte(buf_u64(b, 2621440 + p), 723401728380766730) == 0) ? b_wr64(b, 64, p + 8) : (
    (st == 2 && p + 8 <= lim &&
     swar_has_byte(buf_u64(b, 2621440 + p), 2459565876494606882) == 0 &&
     swar_has_byte(buf_u64(b, 2621440 + p), 6655295901103053916) == 0) ? b_wr64(b, 64, p + 8) : (
    let c = buf_byte(b, 2621440 + p) in
    st == 1 ? (
      sq(b, buf_set_u64(b, 64, p + 1) + (c == 10 ? buf_set_u64(b, 224, 0) : 0))
    ) : (
    st == 2 ? (
      c == 92 ? (b_wr64(b, 64, p + 2)) : (
        sq(b, buf_set_u64(b, 64, p + 1) + (c == 34 ? buf_set_u64(b, 224, 0) : 0))
      )
    ) : (
      c == 59 ? (b_wr64(b, 224, 9)) : (
      (c == 47 && p + 1 < lim && buf_byte(b, 2621440 + p + 1) == 47) ? (
        sq(b, buf_set_u64(b, 64, p + 2) + buf_set_u64(b, 224, 1))
      ) : (
      c == 34 ? (
        sq(b, buf_set_u64(b, 64, p + 1) + buf_set_u64(b, 224, 2))
      ) : (
        b_wr64(b, 64, p + 1)
      )))
    )))))
  );

/// Finds the top-level semicolon terminating an expression.
effect(mmap)
fn scan_expr_semi(b:int, pos:int, lim:int) -> int =
  let _s = buf_set_u64(b, 64, pos) + buf_set_u64(b, 56, lim) + buf_set_u64(b, 224, 0) in
  let _rem = lim - pos + 1 in
  let b1 = iterate(scan_expr_semi_step, _rem > 32 ? 32 : _rem, sq(b, _s)) in
  let p1 = buf_u64(b1, 64) in
  (p1 >= lim || buf_u64(b1, 224) == 9) ? p1 : (
    let _r2 = lim - p1 + 1 in
    let b2 = iterate(scan_expr_semi_step, _r2 > 128 ? 128 : _r2, b1) in
    let p2 = buf_u64(b2, 64) in
    (p2 >= lim || buf_u64(b2, 224) == 9) ? p2 : (
      let _r3 = lim - p2 + 1 in
      let b3 = iterate(scan_expr_semi_step, _r3 > 512 ? 512 : _r3, b2) in
      let p3 = buf_u64(b3, 64) in
      (p3 >= lim || buf_u64(b3, 224) == 9) ? p3 : (
        let _r4 = lim - p3 + 1 in
        let b4 = iterate(scan_expr_semi_step, _r4 > 2048 ? 2048 : _r4, b3) in
        let p4 = buf_u64(b4, 64) in
        (p4 >= lim || buf_u64(b4, 224) == 9) ? p4 :
          buf_u64(iterate(scan_expr_semi_step, lim - p4 + 1, b4), 64)
      )
    )
  );

/// Finds a block statement delimiter outside exact line comments, retaining raw quoted semicolons.
effect(mmap) fn scan_block_semi_step(b:int, i:int) -> int =
  let p = buf_u64(b, 64) in
  let lim = buf_u64(b, 56) in
  let st = buf_u64(b, 224) in
  (p >= lim || st == 9) ? b : (
    st == 1 ? (
      (p + 8 <= lim && swar_has_byte(buf_u64(b, 2621440 + p), 723401728380766730) == 0) ? b_wr64(b, 64, p + 8) : (
        let c = buf_byte(b, 2621440 + p) in
        sq(b, buf_set_u64(b, 64, p + 1) + (c == 10 ? buf_set_u64(b, 224, 0) : 0))
      )
    ) : (
      (p + 8 <= lim && st != 3 &&
       swar_has_byte(buf_u64(b, 2621440 + p), 4268070197446523707) == 0 &&
       swar_has_byte(buf_u64(b, 2621440 + p), 2459565876494606882) == 0 &&
       (st == 0 ? swar_has_byte(buf_u64(b, 2621440 + p), 3399988123389603631) == 0 :
                  swar_has_byte(buf_u64(b, 2621440 + p), 6655295901103053916) == 0)) ? b_wr64(b, 64, p + 8) : (
        let c = buf_byte(b, 2621440 + p) in
        // Preserve the old raw semicolon rule inside quoted and escaped bytes.
        c == 59 ? b_wr64(b, 224, 9) : (
          (st == 0 && c == 47 && p + 1 < lim && buf_byte(b, 2621440 + p + 1) == 47) ? (
            sq(b, buf_set_u64(b, 64, p + 2) + buf_set_u64(b, 224, 1))
          ) : (
            let st2 = st == 3 ? 2 : (st == 2 ? (c == 92 ? 3 : (c == 34 ? 0 : 2)) : (c == 34 ? 2 : 0)) in
            sq(b, buf_set_u64(b, 64, p + 1) + buf_set_u64(b, 224, st2))
          )
        )
      )
    )
  );

/// Uses the existing bounded expression scan windows for block statement delimiters.
effect(mmap) fn scan_block_semi(b:int, pos:int, lim:int) -> int =
  let _s = buf_set_u64(b, 64, pos) + buf_set_u64(b, 56, lim) + buf_set_u64(b, 224, 0) in
  let _rem = lim - pos + 1 in
  let b1 = iterate(scan_block_semi_step, _rem > 32 ? 32 : _rem, sq(b, _s)) in
  let p1 = buf_u64(b1, 64) in
  (p1 >= lim || buf_u64(b1, 224) == 9) ? p1 : (
    let _r2 = lim - p1 + 1 in
    let b2 = iterate(scan_block_semi_step, _r2 > 128 ? 128 : _r2, b1) in
    let p2 = buf_u64(b2, 64) in
    (p2 >= lim || buf_u64(b2, 224) == 9) ? p2 : (
      let _r3 = lim - p2 + 1 in
      let b3 = iterate(scan_block_semi_step, _r3 > 512 ? 512 : _r3, b2) in
      let p3 = buf_u64(b3, 64) in
      (p3 >= lim || buf_u64(b3, 224) == 9) ? p3 : (
        let _r4 = lim - p3 + 1 in
        let b4 = iterate(scan_block_semi_step, _r4 > 2048 ? 2048 : _r4, b3) in
        let p4 = buf_u64(b4, 64) in
        (p4 >= lim || buf_u64(b4, 224) == 9) ? p4 :
          buf_u64(iterate(scan_block_semi_step, lim - p4 + 1, b4), 64)
      )
    )
  );

// Match balanced { ... } starting at '{' (pos), returns offset of matching '}' or lim
/// Updates brace depth, ignoring exact line comments outside existing quoted literals.
effect(mmap) fn match_brace_step(b:int, i:int) -> int =
  let p = buf_u64(b, 64) in
  let lim = buf_u64(b, 56) in
  // Existing temporary word encodes positive depth * 4 plus lexical mode:
  // 0 ordinary, 1 line comment, 2 quoted bytes, 3 escaped quoted byte.
  let state = buf_u64(b, 224) in
  let d = state >> 2 in
  let mode = state & 3 in
  (p >= lim || d == 0) ? b : (
    mode == 1 ? (
      (p + 8 <= lim && swar_has_byte(buf_u64(b, 2621440 + p), 723401728380766730) == 0) ? b_wr64(b, 64, p + 8) : (
        let c = buf_byte(b, 2621440 + p) in
        sq(b, buf_set_u64(b, 64, p + 1) + (c == 10 ? buf_set_u64(b, 224, d * 4) : 0))
      )
    ) : (
      (p + 8 <= lim && mode != 3 &&
       swar_has_byte(buf_u64(b, 2621440 + p), 8897841259083430779) == 0 &&
       swar_has_byte(buf_u64(b, 2621440 + p), 9042521604759584125) == 0 &&
       swar_has_byte(buf_u64(b, 2621440 + p), 2459565876494606882) == 0 &&
       (mode == 0 ? swar_has_byte(buf_u64(b, 2621440 + p), 3399988123389603631) == 0 :
                    swar_has_byte(buf_u64(b, 2621440 + p), 6655295901103053916) == 0)) ? b_wr64(b, 64, p + 8) : (
        let c = buf_byte(b, 2621440 + p) in
        (mode == 0 && c == 47 && p + 1 < lim && buf_byte(b, 2621440 + p + 1) == 47) ? (
          sq(b, buf_set_u64(b, 64, p + 2) + buf_set_u64(b, 224, d * 4 + 1))
        ) : (
          // Retain original raw brace behavior inside quoted bytes; quote
          // state only prevents recognizing quoted // as an actual comment.
          let d2 = c == 123 ? (d + 1) : (c == 125 ? (d - 1) : d) in
          let mode2 = mode == 3 ? 2 : (mode == 2 ? (c == 92 ? 3 : (c == 34 ? 0 : 2)) : (c == 34 ? 2 : 0)) in
          sq(b, buf_set_u64(b, 224, d2 == 0 ? 0 : (d2 * 4 + mode2)) + buf_set_u64(b, 64, d2 == 0 ? p : (p + 1)))
        )
      )
    )
  );

/// Finds the matching closing brace '}' for an opening '{'.
effect(mmap) fn match_brace(b:int, pos:int, lim:int) -> int =
  let b0 = sq(b, buf_set_u64(b, 64, pos + 1) + buf_set_u64(b, 56, lim) + buf_set_u64(b, 224, 4)) in
  let rem = lim - pos + 1 in
  let b1 = iterate(match_brace_step, rem > 32 ? 32 : rem, b0) in
  (buf_u64(b1, 224) == 0 || buf_u64(b1, 64) >= lim) ? buf_u64(b1, 64) : (
    let r2 = lim - buf_u64(b1, 64) + 1 in
    let b2 = iterate(match_brace_step, r2 > 128 ? 128 : r2, b1) in
    (buf_u64(b2, 224) == 0 || buf_u64(b2, 64) >= lim) ? buf_u64(b2, 64) : (
      let r3 = lim - buf_u64(b2, 64) + 1 in
      let b3 = iterate(match_brace_step, r3 > 512 ? 512 : r3, b2) in
      (buf_u64(b3, 224) == 0 || buf_u64(b3, 64) >= lim) ? buf_u64(b3, 64) : (
        let r4 = lim - buf_u64(b3, 64) + 1 in
        let b4 = iterate(match_brace_step, r4 > 2048 ? 2048 : r4, b3) in
        (buf_u64(b4, 224) == 0 || buf_u64(b4, 64) >= lim) ? buf_u64(b4, 64) :
          buf_u64(iterate(match_brace_step, lim - buf_u64(b4, 64) + 1, b4), 64)
      )
    )
  );

// Match balanced ( ... ) starting at '(' (pos), returns offset of matching ')' or lim
/// Updates parenthesis depth, ignoring exact line comments outside existing quoted literals.
effect(mmap) fn match_paren_step(b:int, i:int) -> int =
  let p = buf_u64(b, 64) in
  let lim = buf_u64(b, 56) in
  // Existing temporary word encodes positive depth * 4 plus lexical mode:
  // 0 ordinary, 1 line comment, 2 quoted bytes, 3 escaped quoted byte.
  let state = buf_u64(b, 224) in
  let d = state >> 2 in
  let mode = state & 3 in
  (p >= lim || d == 0) ? b : (
    mode == 1 ? (
      (p + 8 <= lim && swar_has_byte(buf_u64(b, 2621440 + p), 723401728380766730) == 0) ? b_wr64(b, 64, p + 8) : (
        let c = buf_byte(b, 2621440 + p) in
        sq(b, buf_set_u64(b, 64, p + 1) + (c == 10 ? buf_set_u64(b, 224, d * 4) : 0))
      )
    ) : (
      (p + 8 <= lim && mode != 3 &&
       swar_has_byte(buf_u64(b, 2621440 + p), 2893606913523066920) == 0 &&
       swar_has_byte(buf_u64(b, 2621440 + p), 2965947086361143593) == 0 &&
       swar_has_byte(buf_u64(b, 2621440 + p), 2459565876494606882) == 0 &&
       (mode == 0 ? swar_has_byte(buf_u64(b, 2621440 + p), 3399988123389603631) == 0 :
                    swar_has_byte(buf_u64(b, 2621440 + p), 6655295901103053916) == 0)) ? b_wr64(b, 64, p + 8) : (
        let c = buf_byte(b, 2621440 + p) in
        (mode == 0 && c == 47 && p + 1 < lim && buf_byte(b, 2621440 + p + 1) == 47) ? (
          sq(b, buf_set_u64(b, 64, p + 2) + buf_set_u64(b, 224, d * 4 + 1))
        ) : (
          // Retain original raw parenthesis behavior inside quoted bytes; quote
          // state only prevents recognizing quoted // as an actual comment.
          let d2 = c == 40 ? (d + 1) : (c == 41 ? (d - 1) : d) in
          let mode2 = mode == 3 ? 2 : (mode == 2 ? (c == 92 ? 3 : (c == 34 ? 0 : 2)) : (c == 34 ? 2 : 0)) in
          sq(b, buf_set_u64(b, 224, d2 == 0 ? 0 : (d2 * 4 + mode2)) + buf_set_u64(b, 64, d2 == 0 ? p : (p + 1)))
        )
      )
    )
  );

/// Finds the matching closing parenthesis ')' for an opening '('.
effect(mmap) fn match_paren(b:int, pos:int, lim:int) -> int =
  let b0 = sq(b, buf_set_u64(b, 64, pos + 1) + buf_set_u64(b, 56, lim) + buf_set_u64(b, 224, 4)) in
  let rem = lim - pos + 1 in
  let b1 = iterate(match_paren_step, rem > 32 ? 32 : rem, b0) in
  (buf_u64(b1, 224) == 0 || buf_u64(b1, 64) >= lim) ? buf_u64(b1, 64) : (
    let r2 = lim - buf_u64(b1, 64) + 1 in
    let b2 = iterate(match_paren_step, r2 > 128 ? 128 : r2, b1) in
    (buf_u64(b2, 224) == 0 || buf_u64(b2, 64) >= lim) ? buf_u64(b2, 64) : (
      let r3 = lim - buf_u64(b2, 64) + 1 in
      let b3 = iterate(match_paren_step, r3 > 512 ? 512 : r3, b2) in
      (buf_u64(b3, 224) == 0 || buf_u64(b3, 64) >= lim) ? buf_u64(b3, 64) : (
        let r4 = lim - buf_u64(b3, 64) + 1 in
        let b4 = iterate(match_paren_step, r4 > 2048 ? 2048 : r4, b3) in
        (buf_u64(b4, 224) == 0 || buf_u64(b4, 64) >= lim) ? buf_u64(b4, 64) :
          buf_u64(iterate(match_paren_step, lim - buf_u64(b4, 64) + 1, b4), 64)
      )
    )
  );

/// Compares one byte pair of two buffer slices.
effect(mmap)
fn w22_gs_o32_backend_3631be_eq_bytes_step(acc:int, i:int, b:int) -> int =
  acc != 0 ? acc : (buf_byte(b, buf_u64(b, 0) + i) ^ buf_byte(b, buf_u64(b, 8) + i));

/// Checks exact byte equality between a source slice and a keyword literal.
effect(mmap)
fn name_eq(b:int, off1:int, len1:int, off2:int, len2:int) -> int =
  len1 != len2 ? 0 : (
    let a = 2621440 + off1 in
    let c = 2621440 + off2 in
    len1 <= 0 ? 1 : (
    len1 >= 8 ? (
      buf_u64(b, a) != buf_u64(b, c) ? 0 : (
        len1 == 8 ? 1 : (
        len1 <= 16 ? (buf_u64(b, a + len1 - 8) == buf_u64(b, c + len1 - 8) ? 1 : 0) : (
        len1 <= 24 ? (
          (buf_u64(b, a + 8) == buf_u64(b, c + 8) &&
           buf_u64(b, a + len1 - 8) == buf_u64(b, c + len1 - 8)) ? 1 : 0
        ) : (
        len1 <= 32 ? (
          (buf_u64(b, a + 8) == buf_u64(b, c + 8) &&
           buf_u64(b, a + 16) == buf_u64(b, c + 16) &&
           buf_u64(b, a + len1 - 8) == buf_u64(b, c + len1 - 8)) ? 1 : 0
        ) : (
        (buf_u64(b, a + 8) != buf_u64(b, c + 8) ||
         buf_u64(b, a + 16) != buf_u64(b, c + 16)) ? 0 : (
          let _s = buf_set_u64(b, 0, a + 24) + buf_set_u64(b, 8, c + 24) in
          let diff = _s != 999999999 ? iterate(w22_gs_o32_backend_3631be_eq_bytes_step, len1 - 24, 0, b) : 1 in
          diff == 0 ? 1 : 0
        )
      )))))
    ) : (
    len1 >= 4 ? (
      (bslice_get_u32_le(b, a) == bslice_get_u32_le(b, c) && bslice_get_u32_le(b, a + len1 - 4) == bslice_get_u32_le(b, c + len1 - 4)) ? 1 : 0
    ) : (
    buf_byte(b, a) != buf_byte(b, c) ? 0 : (
      len1 == 1 ? 1 : (
      buf_byte(b, a + 1) != buf_byte(b, c + 1) ? 0 : (
        len1 == 2 ? 1 : (buf_byte(b, a + 2) == buf_byte(b, c + 2) ? 1 : 0)
      ))
    )))
  ));

/// Matches a 2-byte keyword token at offset pos.
effect(mmap)
fn is_kw2(b:int, off:int, len:int, c0:int, c1:int) -> int =
  (len == 2 && buf_byte(b, 2621440 + off) == c0 && buf_byte(b, 2621440 + off + 1) == c1) ? 1 : 0;

/// Matches a 3-byte keyword token at offset pos.
effect(mmap)
fn is_kw3(b:int, off:int, len:int, c0:int, c1:int, c2:int) -> int =
  (len == 3 && buf_byte(b, 2621440 + off) == c0 && buf_byte(b, 2621440 + off + 1) == c1 && buf_byte(b, 2621440 + off + 2) == c2) ? 1 : 0;

/// Matches a 4-byte keyword token at offset pos.
effect(mmap)
fn is_kw4(b:int, off:int, len:int, w0:int) -> int =
  (len == 4 && buf_byte(b, 2621440 + off) == (w0 & 255) && buf_byte(b, 2621440 + off + 1) == ((w0 >> 8) & 255) && buf_byte(b, 2621440 + off + 2) == ((w0 >> 16) & 255) && buf_byte(b, 2621440 + off + 3) == ((w0 >> 24) & 255)) ? 1 : 0;

/// Matches a 5-byte keyword token at offset pos.
effect(mmap)
fn is_kw5(b:int, off:int, len:int, w0:int, c4:int) -> int =
  (len == 5 && buf_byte(b, 2621440 + off) == (w0 & 255) && buf_byte(b, 2621440 + off + 1) == ((w0 >> 8) & 255) && buf_byte(b, 2621440 + off + 2) == ((w0 >> 16) & 255) && buf_byte(b, 2621440 + off + 3) == ((w0 >> 24) & 255) && buf_byte(b, 2621440 + off + 4) == c4) ? 1 : 0;

/// Matches a 6-byte keyword token at offset pos.
effect(mmap)
fn is_kw6(b:int, off:int, len:int, w0:int, w1:int) -> int =
  (len == 6 && buf_byte(b, 2621440 + off) == (w0 & 255) && buf_byte(b, 2621440 + off + 1) == ((w0 >> 8) & 255) && buf_byte(b, 2621440 + off + 2) == ((w0 >> 16) & 255) && buf_byte(b, 2621440 + off + 3) == ((w0 >> 24) & 255) && buf_byte(b, 2621440 + off + 4) == (w1 & 255) && buf_byte(b, 2621440 + off + 5) == ((w1 >> 8) & 255)) ? 1 : 0;

/// Matches a 7-byte keyword token at offset pos.
effect(mmap)
fn is_kw7(b:int, off:int, len:int, w0:int, w1:int) -> int =
  (len == 7 && buf_byte(b, 2621440 + off) == (w0 & 255) && buf_byte(b, 2621440 + off + 1) == ((w0 >> 8) & 255) && buf_byte(b, 2621440 + off + 2) == ((w0 >> 16) & 255) && buf_byte(b, 2621440 + off + 3) == ((w0 >> 24) & 255) && buf_byte(b, 2621440 + off + 4) == (w1 & 255) && buf_byte(b, 2621440 + off + 5) == ((w1 >> 8) & 255) && buf_byte(b, 2621440 + off + 6) == ((w1 >> 16) & 255)) ? 1 : 0;

/// Matches an 8-byte keyword token at offset pos.
effect(mmap)
fn is_kw8(b:int, off:int, len:int, w0:int, w1:int) -> int =
  (len == 8 && buf_byte(b, 2621440 + off) == (w0 & 255) && buf_byte(b, 2621440 + off + 1) == ((w0 >> 8) & 255) && buf_byte(b, 2621440 + off + 2) == ((w0 >> 16) & 255) && buf_byte(b, 2621440 + off + 3) == ((w0 >> 24) & 255) && buf_byte(b, 2621440 + off + 4) == (w1 & 255) && buf_byte(b, 2621440 + off + 5) == ((w1 >> 8) & 255) && buf_byte(b, 2621440 + off + 6) == ((w1 >> 16) & 255) && buf_byte(b, 2621440 + off + 7) == ((w1 >> 24) & 255)) ? 1 : 0;

/// Matches a 10-byte keyword token at offset pos.
effect(mmap)
fn is_kw10(b:int, off:int, len:int, w0:int, w1:int) -> int =
  len == 10 ?
  (buf_byte(b, 2621440 + off) == (w0 & 255) && buf_byte(b, 2621440 + off + 1) == ((w0 >> 8) & 255) && buf_byte(b, 2621440 + off + 2) == ((w0 >> 16) & 255) && buf_byte(b, 2621440 + off + 3) == ((w0 >> 24) & 255) &&
   buf_byte(b, 2621440 + off + 4) == ((w0 >> 32) & 255) && buf_byte(b, 2621440 + off + 5) == ((w0 >> 40) & 255) && buf_byte(b, 2621440 + off + 6) == ((w0 >> 48) & 255) && buf_byte(b, 2621440 + off + 7) == ((w0 >> 56) & 255) &&
   buf_byte(b, 2621440 + off + 8) == (w1 & 255) && buf_byte(b, 2621440 + off + 9) == ((w1 >> 8) & 255)) ? 1 : 0 : 0;

/// Maximum ordinary named function parameters handled by the O32 save path.
fn o32_max_params() -> int = 20;
/// Returns the verified arity limit for an ABI role (1=O32 direct, 2=native source, 3=archive admission).
fn o32_abi_role_cap(role:int) -> int =
  role == 1 ? o32_max_params() : (role == 2 ? 18 : (role == 3 ? 64 : (0 - 1)));
/// Returns 1 if nargs is admitted by the specified ABI role contract, 0 otherwise (fail-closed).
fn o32_abi_role_allows(role:int, nargs:int) -> int =
  let cap = o32_abi_role_cap(role) in
  (cap >= 0 && nargs >= 0 && nargs <= cap) ? 1 : 0;
/// Existing frame reservation: 1024 eight-byte locals, then 64 call scratch slots.
fn o32_frame_bytes() -> int = (1024+64)*8;
/// Extra call arguments use the reserved scratch region below all locals.
fn o32_call_scratch_disp(k:int) -> int = 0-(1024*8+(k+1)*8);

/// Parses one function parameter declaration into the parameter table.
effect(mmap)
fn parse_params_step(b:int, i:int) -> int =
  let p = buf_u64(b, 64) in
  let lim = buf_u64(b, 56) in
  let done = buf_u64(b, 224) in
  done != 0 || p >= lim ? b : (
    let p1 = w22_gs_o32_backend_3631be_skip_ws(b, p, lim) in
    p1 >= lim ? b : (
      let c = buf_byte(b, 2621440 + p1) in
      c == 41 ? (
        sq(b, buf_set_u64(b, 64, p1 + 1) + buf_set_u64(b, 224, 1))
      ) : (
        c == 44 ? (b_wr64(b, 64, p1 + 1)) : (
          ((c >= 97 && c <= 122) || (c >= 65 && c <= 90) || c == 95) ? (
            let e_id = scan_ident_end(b, p1, lim) in
            let plen = e_id - p1 in
            let fn_idx = buf_u64(b, 120) in
            let ent = 2097152 + fn_idx * 128 in
            let np = bslice_get_u32_le(b, ent + 12) in
            let _sp = np < o32_abi_role_cap(1) ? (
              bslice_put_u32_le(b, 2320000 + fn_idx * 256 + np * 4, p1) +
              bslice_put_u32_le(b, 2320000 + fn_idx * 256 + 128 + np * 4, plen) +
              bslice_put_u32_le(b, ent + 12, np + 1)
            ) : buf_set_u64(b,72,55) in
            let p2 = _sp != 999999999 ? w22_gs_o32_backend_3631be_skip_ws(b, e_id, lim) : e_id in
            let t_start = (p2 < lim && buf_byte(b, 2621440 + p2) == 58) ? w22_gs_o32_backend_3631be_skip_ws(b, p2 + 1, lim) : p2 in
            let p3 = (p2 < lim && buf_byte(b, 2621440 + p2) == 58) ? scan_ident_end(b, t_start, lim) : p2 in
            let _ir = (np == 0 && p2 < lim && buf_byte(b, 2621440 + p2) == 58 &&
                       is_kw4(b, t_start, p3 - t_start, ((105) & 255) | (((110) & 255) << 8) | (((116) & 255) << 16) | (((115) & 255) << 24)) == 1) ? bslice_put_u32_le(b, ent + 76, 1) : 0 in
            b_wr64(sq(b, _ir), 64, p3)
          ) : (b_wr64(b, 64, p1 + 1))
        )
      )
    )
  );

// Entrypoint priority: main (1) always wins; solve / app_main / entry / main_* fill in if no main seen yet.
/// Records the entry function index if the parsed function is named main.
effect(mmap)
fn maybe_set_entry(b:int, off:int, nlen:int, fn_idx:int) -> int =
  is_kw4(b, off, nlen, ((109) & 255) | (((97) & 255) << 8) | (((105) & 255) << 16) | (((110) & 255) << 24)) == 1 ? buf_set_u64(b, 208, fn_idx) :
  (buf_u64(b, 208) < 0 && (is_kw5(b, off, nlen, ((115) & 255) | (((111) & 255) << 8) | (((108) & 255) << 16) | (((118) & 255) << 24), 101) == 1 ||
                        is_kw8(b, off, nlen, ((97) & 255) | (((112) & 255) << 8) | (((112) & 255) << 16) | (((95) & 255) << 24), ((109) & 255) | (((97) & 255) << 8) | (((105) & 255) << 16) | (((110) & 255) << 24)) == 1 ||
                        is_kw5(b, off, nlen, ((101) & 255) | (((110) & 255) << 8) | (((116) & 255) << 16) | (((114) & 255) << 24), 121) == 1 ||
                        (nlen > 5 && is_kw5(b, off, 5, ((109) & 255) | (((97) & 255) << 8) | (((105) & 255) << 16) | (((110) & 255) << 24), 95) == 1)))
    ? buf_set_u64(b, 208, fn_idx) : 0;

// Pass 1: discover all `fn <name>(...) -> int = <expr>;` OR `= { <stmts> };`
/// Advances to the first real function-body marker, skipping exact line-comment text.
effect(mmap) fn scan_beq_step(b:int, i:int) -> int =
  let p = buf_u64(b, 64) in
  let lim = buf_u64(b, 56) in
  p >= lim ? b : (
    let fast = p + 8 <= lim ? (
      let w = buf_u64(b, 2621440 + p) in
      (swar_has_byte(w, 4412750543122677053) == 0 &&
       swar_has_byte(w, 8897841259083430779) == 0 &&
       swar_has_byte(w, 3399988123389603631) == 0) ? 1 : 0
    ) : 0 in
    fast == 1 ? b_wr64(b, 64, p + 8) : (
      let c = buf_byte(b, 2621440 + p) in
      let pv = p > 0 ? buf_byte(b, 2621440 + p - 1) : 0 in
      let nx = p + 1 < lim ? buf_byte(b, 2621440 + p + 1) : 0 in
      (c == 47 && nx == 47) ? (
        let nl = scan_until_char(b, p + 2, lim, 10) in
        b_wr64(b, 64, nl < lim ? nl + 1 : lim)
      ) : ((c == 123 || (c == 61 && pv != 60 && pv != 62 && pv != 33 && pv != 61 && nx != 61)) ? b : b_wr64(b, 64, p + 1))
    )
  );
/// Checks whether position pos starts a real function-body marker.
effect(mmap) fn is_beq_at(b:int, p:int, lim:int) -> int =
  (p >= lim) ? 1 : (
    let c = buf_byte(b, 2621440 + p) in
    let pv = p > 0 ? buf_byte(b, 2621440 + p - 1) : 0 in
    let nx = p + 1 < lim ? buf_byte(b, 2621440 + p + 1) : 0 in
    (c == 123 || (c == 61 && pv != 60 && pv != 62 && pv != 33 && pv != 61 && nx != 61)) ? 1 : 0
  );

/// Finds the first actual '=' or '{' function-body delimiter.
effect(mmap) fn scan_beq(b:int, pos:int, lim:int) -> int =
  let b0 = sq(b, buf_set_u64(b, 64, pos) + buf_set_u64(b, 56, lim)) in
  let b1 = iterate(scan_beq_step, 16, b0) in
  let p1 = buf_u64(b1, 64) in
  is_beq_at(b1, p1, lim) == 1 ? p1 : (
    let b2 = iterate(scan_beq_step, 48, b1) in
    let p2 = buf_u64(b2, 64) in
    is_beq_at(b2, p2, lim) == 1 ? p2 : (
      let b3 = iterate(scan_beq_step, 192, b2) in
      let p3 = buf_u64(b3, 64) in
      is_beq_at(b3, p3, lim) == 1 ? p3 :
        buf_u64(iterate(scan_beq_step, 768, b3), 64)
    )
  );

/// Whether the effect opener is preceded by existing ordinary whitespace or exact // trivia.
effect(mmap) fn effect_open_trivia_at(b:int, pos:int, lim:int) -> int =
  pos >= lim ? 0 : (
    let c = buf_byte(b, 2621440 + pos) in
    bslice_is_ws(c) == 1 ? 1 : (
      (c == 47 && pos + 1 < lim) ? (buf_byte(b, 2621440 + pos + 1) == 47 ? 1 : 0) : 0
    )
  );

/// Advances over the existing trivia preceding the actual effect annotation opener.
effect(mmap) fn effect_open_trivia_step(b:int, _i:int) -> int =
  let p = buf_u64(b, 64) in
  let lim = buf_u64(b, 56) in
  p >= lim ? b : (
    let c = buf_byte(b, 2621440 + p) in
    bslice_is_ws(c) == 1 ? b_wr64(b, 64, p + 1) : (
      (c == 47 && p + 1 < lim) ? (
        buf_byte(b, 2621440 + p + 1) == 47 ? (
          let nl = scan_until_char(b, p + 2, lim, 10) in
          b_wr64(b, 64, nl < lim ? nl + 1 : lim)
        ) : b
      ) : b
    )
  );

/// Finds the first nontrivia byte following effect without interpreting annotation contents.
effect(mmap) fn effect_open_skip(b:int, pos:int, lim:int) -> int =
  effect_open_trivia_at(b, pos, lim) == 0 ? pos : (
    let rem = lim - pos in
    let b1 = iterate(effect_open_trivia_step, rem < 8 ? rem : 8,
      sq(b, buf_set_u64(b, 64, pos) + buf_set_u64(b, 56, lim))) in
    let p1 = buf_u64(b1, 64) in
    effect_open_trivia_at(b1, p1, lim) == 0 ? p1 : (
      let r1 = lim - p1 in
      let b2 = iterate(effect_open_trivia_step, r1 < 56 ? r1 : 56, b1) in
      let p2 = buf_u64(b2, 64) in
      effect_open_trivia_at(b2, p2, lim) == 0 ? p2 : (
        let r2 = lim - p2 in
        let b3 = iterate(effect_open_trivia_step, r2 < 256 ? r2 : 256, b2) in
        let p3 = buf_u64(b3, 64) in
        effect_open_trivia_at(b3, p3, lim) == 0 ? p3 :
          buf_u64(iterate(effect_open_trivia_step, lim - p3, b3), 64)
      )
    )
  );

/// Parses one top-level function definition into the symbol table.
effect(mmap) fn parse_fns_step(b:int, i:int) -> int =
  let p = buf_u64(b, 176) in
  let lim = buf_u64(b, 168) in
  (buf_u64(b,72) != 0 || p >= lim) ? b : (
    let p1 = w22_gs_o32_backend_3631be_skip_ws(b, p, lim) in
    p1 >= lim ? (b_wr64(b, 176, lim)) : (
      let p1e = (p1 + 6 < lim &&
                 buf_byte(b, 2621440 + p1) == 101 && buf_byte(b, 2621440 + p1 + 1) == 102 &&
                 buf_byte(b, 2621440 + p1 + 2) == 102 && buf_byte(b, 2621440 + p1 + 3) == 101 &&
                 buf_byte(b, 2621440 + p1 + 4) == 99 && buf_byte(b, 2621440 + p1 + 5) == 116) ? (
        let p_open = effect_open_skip(b, p1 + 6, lim) in
        // New path only if an actual '(' follows existing trivia; retain fallback otherwise.
        let p_close_start = p_open < lim ? (buf_byte(b, 2621440 + p_open) == 40 ? p_open + 1 : p1 + 6) : p1 + 6 in
        let prp = scan_until_char(b, p_close_start, lim, 41) in
        prp < lim ? w22_gs_o32_backend_3631be_skip_ws(b, prp + 1, lim) : p1
      ) : p1 in
      let has_eff = p1e != p1 ? 1 : 0 in
      (p1e + 2 < lim &&
       buf_byte(b, 2621440 + p1e) == 102 &&
       buf_byte(b, 2621440 + p1e + 1) == 110 &&
       (bslice_is_ws(buf_byte(b, 2621440 + p1e + 2)) == 1 ||
        (p1e + 3 < lim && buf_byte(b, 2621440 + p1e + 2) == 47 &&
         buf_byte(b, 2621440 + p1e + 3) == 47))) ? (
        let p2 = w22_gs_o32_backend_3631be_skip_ws(b, p1e + 2, lim) in
        let e_nm = scan_ident_end(b, p2, lim) in
        let nlen = e_nm - p2 in
        let fn_idx = buf_u64(b, 48) in
        (nlen <= 0 || fn_idx >= 1040) ? (b_wr64(b, 176, e_nm + 1)) : (
          let ent = 2097152 + fn_idx * 128 in
          let _si = bslice_put_u32_le(b, ent + 0, fn_idx) + bslice_put_u32_le(b, ent + 4, nlen) + bslice_put_u32_le(b, ent + 8, p2) + bslice_put_u32_le(b, ent + 12, 0) + bslice_put_u32_le(b, ent + 72, 0) + bslice_put_u32_le(b, ent + 76, 0) + bslice_put_u32_le(b, ent + 80, has_eff) + buf_set_u64(b, 120, fn_idx) in
          let p3 = _si != 999999999 ? w22_gs_o32_backend_3631be_skip_ws(b, e_nm, lim) : e_nm in
          (p3 < lim && buf_byte(b, 2621440 + p3) == 40) ? (
            let _bp0 = sq(b, buf_set_u64(b, 64, p3 + 1) + buf_set_u64(b, 56, lim) + buf_set_u64(b, 224, 0)) in
            let _bp1 = iterate(parse_params_step, 4, _bp0) in
            let _bp2 = (buf_u64(_bp1, 224) != 0 || buf_u64(_bp1, 64) >= lim) ? _bp1 : iterate(parse_params_step, 12, _bp1) in
            let bp = (buf_u64(_bp2, 224) != 0 || buf_u64(_bp2, 64) >= lim) ? _bp2 : iterate(parse_params_step, 48, _bp2) in
            let p4 = buf_u64(bp, 64) in
            let p_eq = scan_beq(bp, p4, lim) in
            let p_head = p_eq >= lim ? lim : (
              buf_byte(bp, 2621440 + p_eq) == 123 ? p_eq :
                w22_gs_o32_backend_3631be_skip_ws(bp, p_eq + 1, lim)
            ) in
            let pb = p_head in
            (pb < lim && buf_byte(bp, 2621440 + pb) == 123) ? (
              // Block body { ... }
              let p_end = match_brace(bp, pb, lim) in
              let p_after = w22_gs_o32_backend_3631be_skip_ws(bp, p_end + 1, lim) in
              let p_next = (p_after < lim && buf_byte(bp, 2621440 + p_after) == 59) ? (p_after + 1) : (p_end + 1) in
              let _sb = bslice_put_u32_le(bp, ent + 16, pb + 1) + bslice_put_u32_le(bp, ent + 20, p_end - (pb + 1)) + bslice_put_u32_le(bp, ent + 72, 1) in
              let _sm = maybe_set_entry(bp, p2, nlen, fn_idx) in
              let _sn = buf_set_u64(bp, 48, fn_idx + 1) + buf_set_u64(bp, 176, p_next) in
              sq(bp, (_sb + _sm + _sn))
            ) : (
              // Expression body up to ';' (skipping // comments and "..." strings)
              let p_sc = scan_expr_semi(bp, p_eq + 1, lim) in
              (p_eq < lim && p_sc < lim) ? (
                let _sb = bslice_put_u32_le(bp, ent + 16, p_eq + 1) + bslice_put_u32_le(bp, ent + 20, p_sc - (p_eq + 1)) + bslice_put_u32_le(bp, ent + 72, 0) in
                let _sm = maybe_set_entry(bp, p2, nlen, fn_idx) in
                let _sn = buf_set_u64(bp, 48, fn_idx + 1) + buf_set_u64(bp, 176, p_sc + 1) in
                sq(bp, (_sb + _sm + _sn))
              ) : (b_wr64(bp, 176, lim))
            )
          ) : (b_wr64(b, 176, p3 + 1))
        )
      ) : (
        let p_nx = scan_until_char(b, p1, lim, 10) in
        b_wr64(b, 176, p_nx + 1)
      )
    )
  );

// Bounded O(1) open-addressing symbol hash table at 2300000 (4096 * 4B = 16KB).
// Scratch: 2316384 = base slot, 2316392 = fn_idx. Stores fn_idx + 1 (0 = empty).
/// Clears one slot in the symbol hash table.
effect(mmap)
fn sym_zero_step(b:int, i:int) -> int =
  let o = 2300000 + i * 64 in
  sq(b, buf_set_u64(b, o, 0) + buf_set_u64(b, o + 8, 0) + buf_set_u64(b, o + 16, 0) + buf_set_u64(b, o + 24, 0) + buf_set_u64(b, o + 32, 0) + buf_set_u64(b, o + 40, 0) + buf_set_u64(b, o + 48, 0) + buf_set_u64(b, o + 56, 0));

/// Mixes one byte into the FNV-style symbol hash.
effect(mmap)
fn sym_hash_step(acc:int, i:int, b:int) -> int =
  ((acc ^ buf_byte(b, 2621440 + buf_u64(b, 200) + i)) * 16777619) & 4294967295;

/// Mixes a 4-byte chunk into the symbol hash.
effect(mmap)
fn sym_hash_step4(acc:int, i:int, b:int) -> int =
  let p = 2621440 + buf_u64(b, 200) + i * 4 in
  let h1 = ((acc ^ buf_byte(b, p)) * 16777619) & 4294967295 in
  let h2 = ((h1 ^ buf_byte(b, p + 1)) * 16777619) & 4294967295 in
  let h3 = ((h2 ^ buf_byte(b, p + 2)) * 16777619) & 4294967295 in
  ((h3 ^ buf_byte(b, p + 3)) * 16777619) & 4294967295;

/// Mixes trailing 0..3 bytes into the symbol hash.
effect(mmap)
fn sym_hash_tail(b:int, off:int, base:int, len:int, h:int) -> int =
  let rem_len = len - 16 in
  let q = rem_len / 4 in
  let hq = q > 0 ? iterate(sym_hash_step4, q, h, sq(b, buf_set_u64(b, 200, off + 16))) : h in
  let tail_pos = base + 16 + q * 4 in
  let r = rem_len - q * 4 in
  r == 0 ? hq : (
    let t0 = ((hq ^ buf_byte(b, tail_pos)) * 16777619) & 4294967295 in
    r == 1 ? t0 : (
      let t1 = ((t0 ^ buf_byte(b, tail_pos + 1)) * 16777619) & 4294967295 in
      r == 2 ? t1 :
        ((t1 ^ buf_byte(b, tail_pos + 2)) * 16777619) & 4294967295
    )
  );

/// Computes the hash of a function name slice.
effect(mmap)
fn sym_hash(b:int, off:int, len:int) -> int =
  let base = 2621440 + off in
  len <= 0 ? 2166136261 : (
    let h0 = ((2166136261 ^ buf_byte(b, base)) * 16777619) & 4294967295 in
    len == 1 ? h0 : (
      let h1 = ((h0 ^ buf_byte(b, base + 1)) * 16777619) & 4294967295 in
      len == 2 ? h1 : (
        let h2 = ((h1 ^ buf_byte(b, base + 2)) * 16777619) & 4294967295 in
        len == 3 ? h2 : (
          let h3 = ((h2 ^ buf_byte(b, base + 3)) * 16777619) & 4294967295 in
          len == 4 ? h3 : (
            let h4 = ((h3 ^ buf_byte(b, base + 4)) * 16777619) & 4294967295 in
            len == 5 ? h4 : (
              let h5 = ((h4 ^ buf_byte(b, base + 5)) * 16777619) & 4294967295 in
              len == 6 ? h5 : (
                let h6 = ((h5 ^ buf_byte(b, base + 6)) * 16777619) & 4294967295 in
                len == 7 ? h6 : (
                  let h7 = ((h6 ^ buf_byte(b, base + 7)) * 16777619) & 4294967295 in
                  len == 8 ? h7 : (
                    let h8 = ((h7 ^ buf_byte(b, base + 8)) * 16777619) & 4294967295 in
                    len == 9 ? h8 : (
                      let h9 = ((h8 ^ buf_byte(b, base + 9)) * 16777619) & 4294967295 in
                      len == 10 ? h9 : (
                        let h10 = ((h9 ^ buf_byte(b, base + 10)) * 16777619) & 4294967295 in
                        len == 11 ? h10 : (
                          let h11 = ((h10 ^ buf_byte(b, base + 11)) * 16777619) & 4294967295 in
                          len == 12 ? h11 : (
                            let h12 = ((h11 ^ buf_byte(b, base + 12)) * 16777619) & 4294967295 in
                            len == 13 ? h12 : (
                              let h13 = ((h12 ^ buf_byte(b, base + 13)) * 16777619) & 4294967295 in
                              len == 14 ? h13 : (
                                let h14 = ((h13 ^ buf_byte(b, base + 14)) * 16777619) & 4294967295 in
                                len == 15 ? h14 : (
                                  let h15 = ((h14 ^ buf_byte(b, base + 15)) * 16777619) & 4294967295 in
                                  len == 16 ? h15 : sym_hash_tail(b, off, base, len, h15)
                                )
                              )
                            )
                          )
                        )
                      )
                    )
                  )
                )
              )
            )
          )
        )
      )
    )
  );

/// Probes and inserts a symbol index into the hash table.
effect(mmap)
fn sym_insert_step(acc:int, probe:int, b:int) -> int =
  acc != 0 ? acc : (
    let slot = (buf_u64(b, 2316384) + probe) & 4095 in
    let so = 2300000 + slot * 4 in
    bslice_get_u32_le(b, so) == 0 ? (
      sq(1, bslice_put_u32_le(b, so, buf_u64(b, 2316392) + 1))
    ) : 0
  );

/// Assigns a symbol table entry and hash slot for one function.
effect(mmap)
fn assign_sym_step(b:int, i:int) -> int =
  let main_idx = buf_u64(b, 208) in
  let ent = 2097152 + i * 128 in
  let sid = main_idx < 0 ? (i + 1) : (i == main_idx ? 0 : (i < main_idx ? i + 1 : i)) in
  let _ws = bslice_put_u32_le(b, ent + 0, sid) in
  let slot0 = sym_hash(b, bslice_get_u32_le(b, ent + 8), bslice_get_u32_le(b, ent + 4)) & 4095 in
  let so0 = 2300000 + slot0 * 4 in
  bslice_get_u32_le(b, so0) == 0 ? (
    sq(b, (_ws + bslice_put_u32_le(b, so0, i + 1)))
  ) : (
    let _p = _ws + buf_set_u64(b, 2316384, slot0) + buf_set_u64(b, 2316392, i) in
    let r1 = _p != 999999999 ? iterate(sym_insert_step, 64, 0, b) : 0 in
    sq(b, r1 == 0 ? iterate(sym_insert_step, 4096, 0, b) : r1)
  );

/// Probes one slot in the symbol hash table during lookup.
effect(mmap)
fn lookup_sym_step(acc:int, probe:int, b:int) -> int =
  acc != -1 ? acc : (
    let slot = (buf_u64(b, 2316384) + probe) & 4095 in
    let sv = bslice_get_u32_le(b, 2300000 + slot * 4) in
    sv == 0 ? -2 : (
      let ent = 2097152 + (sv - 1) * 128 in
      let len = buf_u64(b, 192) in
      (bslice_get_u32_le(b, ent + 4) == len && name_eq(b, buf_u64(b, 200), len, bslice_get_u32_le(b, ent + 8), len) == 1) ? bslice_get_u32_le(b, ent + 0) : -1
    )
  );

/// Looks up a function symbol index by name slice, or -1.
effect(mmap)
fn lookup_sym(b:int, off:int, len:int) -> int =
  let slot0 = sym_hash(b, off, len) & 4095 in
  let sv0 = bslice_get_u32_le(b, 2300000 + slot0 * 4) in
  sv0 == 0 ? -1 : (
    let ent0 = 2097152 + (sv0 - 1) * 128 in
    (bslice_get_u32_le(b, ent0 + 4) == len && name_eq(b, off, len, bslice_get_u32_le(b, ent0 + 8), len) == 1) ? bslice_get_u32_le(b, ent0 + 0) : (
      let _s = buf_set_u64(b, 200, off) + buf_set_u64(b, 192, len) + buf_set_u64(b, 2316384, (slot0 + 1) & 4095) in
      let r1 = _s != 999999999 ? iterate(lookup_sym_step, 64, -1, b) : -2 in
      let r2 = r1 == -1 ? iterate(lookup_sym_step, 4096, -1, b) : r1 in
      r2 < 0 ? -1 : r2
    )
  );

// Local/param variable table helpers (max 1024 slots at 3809280 + idx*16).
// +8 is compile-time visibility: 0=pending/inactive expression slot, 1=active.
// O(1) bloom filter at 3825984, per-fn epoch at 3825992, 256-slot cache at 3826000
/// Computes the hash of a local variable name slice.
effect(mmap)
fn var_hash(b:int, off:int, len:int) -> int =
  len <= 0 ? 0 : ((buf_byte(b, 2621440 + off) * 33 + buf_byte(b, 2621440 + off + len - 1) * 7 + len) & 255);

/// Probes one slot in the local variable table during lookup.
effect(mmap)
fn lookup_var_step(acc:int, i:int, b:int) -> int =
  acc >= 0 ? acc : (
    let vi = buf_u64(b, 184) - 1 - i in
    let vo = 3809280 + vi * 16 in
    let qlen = buf_u64(b, 192) in
    let vlen = bslice_get_u32_le(b, vo + 4) in
    (buf_u64(b, vo + 8) == 1 && vlen == qlen && name_eq(b, buf_u64(b, 200), qlen, bslice_get_u32_le(b, vo), vlen) == 1) ? vi : -1
  );

/// Looks up a local variable slot index by name slice, or -1.
effect(mmap)
fn lookup_var(b:int, off:int, len:int) -> int =
  let nv = buf_u64(b, 184) in
  nv <= 0 ? -1 : (
    let h = var_hash(b, off, len) in
    let bit = 1 << (h & 63) in
    (buf_u64(b, 3825984) & bit) == 0 ? -1 : (
      let ep = buf_u64(b, 3825992) in
      let ce = buf_u64(b, 3826000 + h * 8) in
      let c_ok = (ce >> 16) == ep ? (
        let ci = (ce & 65535) - 1 in
        let cvo = 3809280 + ci * 16 in
        (ci >= 0 && ci < nv && buf_u64(b, cvo + 8) == 1 && bslice_get_u32_le(b, cvo + 4) == len && name_eq(b, off, len, bslice_get_u32_le(b, cvo), len) == 1) ? ci : -1
      ) : -1 in
      c_ok >= 0 ? c_ok : (
        let _s = buf_set_u64(b, 200, off) + buf_set_u64(b, 192, len) in
        let fi = _s != 999999999 ? iterate(lookup_var_step, nv, -1, b) : -1 in
        fi >= 0 ? sq(fi, buf_set_u64(b, 3826000 + h * 8, (ep << 16) | (fi + 1))) : -1
      )
    )
  );

/// Registers a new local variable or parameter slot in the current frame.
effect(mmap)
fn add_var(b:int, off:int, len:int) -> int =
  let ex = lookup_var(b, off, len) in
  ex >= 0 ? ex : (
    let nv = buf_u64(b, 184) in
    nv >= 1024 ? -1 : (
      let vo = 3809280 + nv * 16 in
      let h = var_hash(b, off, len) in
      let ep = buf_u64(b, 3825992) in
      let bm = buf_u64(b, 3825984) | (1 << (h & 63)) in
      sq(nv, bslice_put_u32_le(b, vo, off) + bslice_put_u32_le(b, vo + 4, len) + buf_set_u64(b, vo + 8, 1) + buf_set_u64(b, 184, nv + 1) + buf_set_u64(b, 3825984, bm) + buf_set_u64(b, 3826000 + h * 8, (ep << 16) | (nv + 1)))
    )
  );

/// Reserves a fresh expression-let slot without making its binder visible to its initializer.
effect(mmap) fn lex_reserve(b:int, off:int, len:int) -> int =
  let nv = buf_u64(b, 184) in
  (nv >= 1024 || len <= 0) ? -1 : (
    let vo = 3809280 + nv * 16 in
    sq(nv, bslice_put_u32_le(b, vo, off) + bslice_put_u32_le(b, vo + 4, len) +
           buf_set_u64(b, vo + 8, 0) + buf_set_u64(b, 184, nv + 1))
  );

/// Makes an initialized lexical expression slot visible and invalidates name-cache entries.
effect(mmap) fn lex_activate(b:int, idx:int) -> int =
  let nv = buf_u64(b, 184) in
  let vo = 3809280 + idx * 16 in
  (idx < 0 || idx >= nv || buf_u64(b, vo + 8) != 0) ? err(b, 49) : (
    let h = var_hash(b, bslice_get_u32_le(b, vo), bslice_get_u32_le(b, vo + 4)) in
    sq(b, buf_set_u64(b, vo + 8, 1) +
          buf_set_u64(b, 3825984, buf_u64(b, 3825984) | (1 << (h & 63))) +
          buf_set_u64(b, 3825992, buf_u64(b, 3825992) + 1))
  );

/// Restores outer visibility when the lexical expression ends; slots unwind LIFO.
effect(mmap) fn lex_release(b:int, idx:int) -> int =
  let nv = buf_u64(b, 184) in
  let vo = 3809280 + idx * 16 in
  (idx < 0 || idx != nv - 1 || buf_u64(b, vo + 8) != 1) ? err(b, 49) : (
    sq(b, buf_set_u64(b, vo + 8, 0) + buf_set_u64(b, 184, idx) +
          buf_set_u64(b, 3825992, buf_u64(b, 3825992) + 1))
  );

/// Binds one parsed function parameter to its frame variable slot.
effect(mmap)
fn init_param_var_step(b:int, i:int) -> int =
  let ent = 2097152 + buf_u64(b, 120) * 128 in
  let vo = 3809280 + i * 16 in
  let st = 2320000 + buf_u64(b, 120) * 256 in
  let po = bslice_get_u32_le(b, st + i * 4) in
  let pl = bslice_get_u32_le(b, st + 128 + i * 4) in
  let h = var_hash(b, po, pl) in
  let ep = buf_u64(b, 3825992) in
  let bm = buf_u64(b, 3825984) | (1 << (h & 63)) in
  sq(b, bslice_put_u32_le(b, vo, po) + bslice_put_u32_le(b, vo + 4, pl) + buf_set_u64(b, vo + 8, 1) + buf_set_u64(b, 3825984, bm) + buf_set_u64(b, 3826000 + h * 8, (ep << 16) | (i + 1)));

// Emit binary op (pops rbx=rhs, rax=lhs; pushes rax)
// Supports + - * & | ^ == ('=') != ('!') < ('<') <= ('L') > ('>') >= ('G')
/// Emits an x86_64 comparison and setcc sequence for operator op.
effect(mmap)
fn emit_cmp(b:int, setcc:int) -> int =
  let pos = buf_u64(b, 128) in
  let o = 262144 + pos in
  sq(b, bslice_put_u32_le(b, o, 961042523) + bslice_put_u32_le(b, o + 4, 3221229528 | ((setcc & 255) << 16)) + bslice_put_u32_le(b, o + 8, 3233156936) + buf_set_byte(b, o + 12, 80) + buf_set_u64(b, 128, pos + 13));

/// Emits x86_64 trap-safety guards for signed idiv (div-by-zero and INT64_MIN / -1) using rdx as scratch.
effect(mmap) fn emit_idiv_guard(b:int) -> int =
  let b1 = emit_b5(b, 72, 133, 219, 117, 2) in        // test rbx, rbx; jne +2
  let b2 = emit_b6(b1, 15, 11, 72, 131, ((251) & 255) | (((255) & 255) << 8)) in  // ud2; cmp rbx, -1
  let b3 = emit_b4(b2, 117, 17, 72, 186) in           // jne +17; movabs rdx, INT64_MIN
  let b4 = emit_b4(b3, 0, 0, 0, 0) in
  let b5 = emit_b4(b4, 0, 0, 0, 128) in
  let b6 = emit_b5(b5, 72, 57, 208, 117, 2) in        // cmp rax, rdx; jne +2
  emit_b2(b6, 15, 11);                                // ud2

/// Emits x86_64 machine code for a binary arithmetic, bitwise, or comparison op.
effect(mmap)
fn emit_binop(b:int, ch:int) -> int =
  ch == 61 ? emit_cmp(b, 148) : (      // == sete (0x94)
  ch == 33 ? emit_cmp(b, 149) : (      // != setne (0x95)
  ch == 60 ? emit_cmp(b, 156) : (      // <  setl (0x9C)
  ch == 76 ? emit_cmp(b, 158) : (      // <= setle (0x9E)
  ch == 62 ? emit_cmp(b, 159) : (      // >  setg (0x9F)
  ch == 71 ? emit_cmp(b, 157) : (      // >= setge (0x9D)
  ch == 83 ? emit_b6(b, 89, 88, 72, 211, ((224) & 255) | (((80) & 255) << 8)) : ( // << shl rax, cl
  ch == 82 ? emit_b6(b, 89, 88, 72, 211, ((248) & 255) | (((80) & 255) << 8)) : ( // >> sar rax, cl
    let b1 = emit_b2(b, 91, 88) in
    let b2 =
      ch == 43 ? emit_b3(b1, 72, 1, 216) : (          // add rax, rbx
      ch == 45 ? emit_b3(b1, 72, 41, 216) : (         // sub rax, rbx
      ch == 42 ? emit_b4(b1, 72, 15, 175, 195) : (    // imul rax, rbx
      ch == 38 ? emit_b3(b1, 72, 33, 216) : (         // and rax, rbx
      ch == 124 ? emit_b3(b1, 72, 9, 216) : (         // or rax, rbx
      ch == 94 ? emit_b3(b1, 72, 49, 216) : (       // xor rax, rbx
      ch == 47 ? emit_b3(emit_idiv_guard(b1), 72, 153, 72) : (       // guard; cqo; rex.w
      ch == 37 ? emit_b3(emit_idiv_guard(b1), 72, 153, 72) : b1
    ))))))) in
    ch == 47 ? emit_b3(b2, 247, 251, 80) : (        // idiv rbx; push rax
    ch == 37 ? emit_b3(b2, 247, 251, 82) : (        // idiv rbx; push rdx
    (ch == 65 || ch == 79) ? emit_b4(emit_b6(emit_b6(emit_b6(b1, 72, 133, 192, 15, ((149) & 255) | (((192) & 255) << 8)), 15, 182, 192, 72, ((133) & 255) | (((219) & 255) << 8)), 15, 149, 195, 15, ((182) & 255) | (((219) & 255) << 8)), ch == 65 ? 33 : 9, 216, 80, 144) :
    emit_u8(b2, 80)
    ))
  ))))))));

/// Emits x86_64 unary negation on rax.
effect(mmap)
fn emit_neg(b:int) -> int =
  emit_b6(b, 88, 72, 247, 216, ((80) & 255) | (((144) & 255) << 8));

/// Emits x86_64 bitwise/logical negation on rax.
effect(mmap)
fn emit_not(b:int) -> int =
  emit_b6(emit_b6(b, 88, 72, 133, 192, ((15) & 255) | (((148) & 255) << 8)), 192, 72, 15, 182, ((192) & 255) | (((80) & 255) << 8));

/// Pops one call argument from the operand stack into its ABI register.
effect(mmap)
fn pop_arg_reg(b:int, reg_idx:int) -> int =
  reg_idx == 0 ? emit_u8(b, 95) : (
  reg_idx == 1 ? emit_u8(b, 94) : (
  reg_idx == 2 ? emit_u8(b, 90) : (
  reg_idx == 3 ? emit_u8(b, 89) : (
  reg_idx == 4 ? emit_b2(b, 65, 88) : (
  reg_idx == 5 ? emit_b2(b, 65, 89) : b
  )))));

/// Pops register arguments in reverse order before a call.
effect(mmap)
fn emit_pop_args_step(b:int, i:int) -> int =
  pop_arg_reg(b, buf_u64(b, 224) - 1 - i);

/// Saves one extra stack-passed call argument into temporary space.
effect(mmap)
fn emit_save_stk_arg_step(b:int, k:int) -> int =
  let disp = o32_call_scratch_disp(k) in
  emit_u32(emit_b4(b,88,72,137,133), disp);

/// Pushes one extra call argument onto the machine stack.
effect(mmap)
fn emit_push_stk_arg_step(b:int, k:int) -> int =
  let disp = o32_call_scratch_disp(k) in
  emit_u32(emit_b2(b, 255, 181), disp);

/// Resolves constant compatibility intrinsics (part C).
fn const_compat_c(h:int) -> int =
  h == 3136916755 ? -102048 :
  h == 1478728420 ? -100640 :
  h == 2907223893 ? -100001 :
  h == 3808140426 ? -100002 :
  h == 3369489458 ? -100004 :
  h == 1675071768 ? -100000 :
  h == 945725634 ? -100001 :
  h == 416407100 ? -100003 :
  h == 375117987 ? -100002 :
  h == 158937951 ? -100000 :
  h == 4011456455 ? -100001 :
  h == 686795016 ? -100024 :
  h == 995385087 ? -160000 :
  h == 979166181 ? -100016 :
  h == 3797343083 ? -102048 :
  h == 2682966121 ? -2197275160 :
  h == 1214046907 ? -100016 :
  h == 3323564614 ? -100001 :
  h == 625727853 ? -100003 :
  h == 760917500 ? -100001 :
  h == 1818195634 ? -100000 :
  h == 3234307999 ? -100003 :
  0;

/// Resolves constant compatibility intrinsics (part A).
fn const_compat_a(h:int) -> int =
  h == 195782784 ? -100012 :
  h == 1723024805 ? -100014 :
  h == 4002277977 ? -100009 :
  h == 747078101 ? -100015 :
  h == 498217419 ? -100002 :
  h == 548468830 ? -100000 :
  h == 3176617944 ? -100064 :
  h == 1706747509 ? -104096 :
  h == 3267595643 ? -100000 :
  h == 1683003145 ? -100012 :
  h == 152279387 ? -100100 :
  h == 2328781950 ? -100001 :
  h == 2789387965 ? -104096 :
  h == 792697882 ? -100128 :
  h == 498430646 ? -100000 :
  h == 4292925303 ? -100064 :
  h == 2165404800 ? -100000 :
  h == 2719742868 ? -100003 :
  h == 3335370162 ? -100001 :
  h == 1277439549 ? -100256 :
  h == 3411936566 ? -100001 :
  h == 4123121675 ? -100032 :
  h == 589668380 ? -100064 :
  h == 4010878972 ? -100064 :
  h == 2703187625 ? -100032 :
  h == 954967069 ? -100128 :
  h == 4155221264 ? -100064 :
  h == 2546590360 ? -100054 :
  h == 1866648886 ? -100092 :
  h == 3308700466 ? -100128 :
  h == 1075750520 ? -104096 :
  h == 1311614459 ? -100001 :
  h == 2173254322 ? -100000 :
  0;

/// Resolves constant compatibility intrinsics (part B).
fn const_compat_b(h:int) -> int =
  h == 2758578145 ? -100064 :
  h == 168454637 ? -100000 :
  h == 3955124914 ? -100004 :
  h == 3075752759 ? -165536 :
  h == 3787429841 ? -100032 :
  h == 2126064679 ? -165536 :
  h == 995936987 ? -100064 :
  h == 1165238359 ? -100001 :
  h == 4127828432 ? -100013 :
  h == 1240383876 ? -100008 :
  h == 3466987822 ? -100256 :
  h == 213996155 ? -100016 :
  h == 1948376476 ? -100288 :
  h == 3331223722 ? -100003 :
  h == 1132150866 ? -100064 :
  h == 3213717427 ? -100128 :
  h == 3346653842 ? -100064 :
  h == 2384318702 ? -100100 :
  h == 341281224 ? -100512 :
  h == 2260699582 ? -100000 :
  h == 2197967458 ? -102048 :
  h == 2726801041 ? -102048 :
  h == 1629669909 ? -165535 :
  h == 2459517117 ? -100002 :
  h == 1243681944 ? -100036 :
  h == 328244352 ? -100002 :
  h == 37271958 ? -100010 :
  h == 288323097 ? -100032 :
  h == 1572613495 ? -100064 :
  h == 1000598172 ? -100032 :
  h == 184108066 ? -100512 :
  h == 712980530 ? -99999 :
  h == 2102588432 ? -100000 :
  h == 2858422607 ? -100030 :
  0;

/// Dispatches secondary builtin function identifiers.
effect(mmap)
fn lookup_builtin2(h:int) -> int =
  h == 2018806498 ? -53 : // k_get_u32_le
  h == 1885027744 ? -53 : // rd_u32_le
  h == 1900011025 ? -54 : // k_put_u32_le
  h == 3781764635 ? -55 : // k_get_u64_le
  h == 2022932949 ? -55 : // rd_u64_le
  h == 2252699624 ? -56 : // k_put_u64_le
  h == 2984284736 ? -56 : // wr_u64_le
  h == 2461167410 ? -57 : // rd_u16_le
  h == 1797692610 ? -58 : // sys_symlink
  h == 2352567293 ? -59 : // bslice_eq_n
  h == 2417662804 ? -60 : // sys_write_i64
  h == 1161625112 ? -10 : // kb
  h == 2066606907 ? -11 : // ksb
  h == 2212156758 ? -61 : // std_json_is_high_surrogate
  h == 4261374306 ? -62 : // std_json_is_low_surrogate
  h == 2174969708 ? -68 : // std_cc20_fail
  h == 3760129830 ? -69 : // bslice_put_u16_le
  h == 3243055130 ? -70 : // bslice_put_u16_le_ret
  h == 375413423 ? -71 : // bslice_put_u16_le_cur
  h == 3352605682 ? -72 : // bslice_move_n
  h == 2076790264 ? -73 : // copy_bytes
  h == 322981423 ? -10 : // bslice_u8
  h == 63108450 ? -72 : // bslice_copy_n
  h == 2236246091 ? -74 : // bslice_write_u8
  h == 3837736329 ? -37 : // k_fx_mmap
  h == 1435388671 ? -1257 : // k_fx_openat
  h == 4129601258 ? -1000 : // k_fx_read
  h == 869082093 ? -1001 : // k_fx_write
  h == 3786274942 ? -1003 : // k_fx_close
  h == 527023438 ? -1057 : // k_fx_fork
  h == 697879978 ? -1059 : // k_fx_execve
  h == 2968821081 ? -1061 : // k_fx_wait4
  h == 3886313308 ? -1293 : // k_fx_pipe2
  h == 1100138247 ? -1033 : // k_fx_dup2
  h == 3804447258 ? -1060 : // k_fx_exit
  h == 1942649263 ? -75 : // cli_envp
  h == 1714916663 ? -1319 : // sys_memfd_create
  h == 286072195 ? -1073 : // k_fx_flock
  h == 2857147151 ? -1074 : // k_fx_fsync
  h == 3927153322 ? -1217 : // k_fx_getdents64
  h == 1908326647 ? -1039 : // k_fx_getpid
  h == 3159188452 ? -1258 : // k_fx_mkdirat
  h == 2997442860 ? -1082 : // k_fx_rename
  h == 2658547792 ? -1266 : // k_fx_symlinkat
  h == 3849787992 ? -1263 : // k_fx_unlinkat
  h == 29337974 ? -1062 : // k_fx_kill
  h == 3209396871 ? -1035 : // k_fx_nanosleep
  -1;

/// Maps a builtin function name slice to its numeric builtin opcode.
fn lookup_builtin(b:int, p1:int, idlen:int) -> int =
  let h = sym_hash(b, p1, idlen) in
  h == 1471461080 ? -2 :
  h == 3549849531 ? -3 :
  h == 2850023348 ? -4 :
  h == 1506205745 ? -5 :
  h == 1455872888 ? -6 :
  h == 1472650507 ? -7 :
  h == 1556538602 ? -8 :
  h == 987215905 ? -9 :
  h == 4002571267 ? -10 :
  h == 3352106658 ? -11 :
  h == 3546203337 ? -12 :
  h == 3470762949 ? -13 :
  h == 3190202204 ? -14 :
  h == 667630371 ? -15 :
  h == 3840936997 ? -16 :
  h == 2059881079 ? -17 :
  h == 4041483750 ? -18 :
  h == 2867831451 ? -19 :
  h == 2313272340 ? -20 :
  h == 3660440132 ? -21 :
  h == 1986362628 ? -22 :
  h == 4101116824 ? -23 :
  h == 3596314511 ? -24 :
  h == 99841201 ? -25 :
  h == 3567676971 ? -26 :
  h == 4214034327 ? -27 :
  h == 3705273515 ? -28 :
  h == 3633213329 ? -29 :
  h == 3238978943 ? -30 :
  h == 3608086561 ? -31 :
  h == 522168419 ? -32 :
  h == 2174323253 ? -33 :
  h == 813502586 ? -34 :
  h == 2301325183 ? -35 :
  h == 1998048113 ? -36 :
  h == 3655209525 ? -10 : // buf_byte
  h == 3985678316 ? -11 : // buf_set_byte
  h == 2927691195 ? -4 : // buf_set_u64
  h == 3153410716 ? -3 : // buf_u64
  h == 3127295859 ? -49 : // cli_argc
  h == 3446070620 ? -50 : // cli_argv
  h == 2020290989 ? -51 : // cli_argv_ptr
  h == 14673699 ? -52 : // cli_argv_byte
  lookup_builtin2(h) != -1 ? lookup_builtin2(h) :
  h == 1149050063 ? -1043 : // sys_accept
  h == 2754557364 ? -1049 : // sys_bind
  h == 1584764500 ? -1090 : // sys_chmod
  h == 2260049293 ? -1228 : // sys_clock_gettime
  h == 1138020337 ? -1003 : // sys_close
  h == 3725013183 ? -1042 : // sys_connect
  h == 1327838046 ? -1033 : // sys_dup2
  h == 382980211 ? -1291 : // sys_epoll_create1
  h == 3525728061 ? -1233 : // sys_epoll_ctl
  h == 2056718421 ? -1232 : // sys_epoll_wait
  h == 695806855 ? -1059 : // sys_execve
  h == 2921056187 ? -1060 : // sys_exit
  h == 1341472895 ? -1231 : // sys_exit_group
  h == 2018695808 ? -1073 : // sys_flock
  h == 978251839 ? -1057 : // sys_fork
  h == 4246600909 ? -1005 : // sys_fstat
  h == 2919795792 ? -1074 : // sys_fsync
  h == 1165312797 ? -1077 : // sys_ftruncate
  h == 636950507 ? -1217 : // sys_getdents64
  h == 153627522 ? -1039 : // sys_getpid
  h == 2707189974 ? -1051 : // sys_getsockname
  h == 3869322 ? -1055 : // sys_getsockopt
  h == 3574921643 ? -1062 : // sys_kill
  h == 2352356900 ? -1050 : // sys_listen
  h == 3590365041 ? -1008 : // sys_lseek
  h == 1416552535 ? -1006 : // sys_lstat
  h == 666704143 ? -1258 : // sys_mkdirat
  h == 2152277394 ? -37 : // sys_mmap_rw
  h == 2827082509 ? -1011 : // sys_munmap
  h == 3935996172 ? -1035 : // sys_nanosleep
  h == 1276332610 ? -1257 : // sys_openat
  h == 2312037359 ? -1293 : // sys_pipe2
  h == 1308220922 ? -1007 : // sys_poll
  h == 4226788127 ? -1000 : // sys_read
  h == 1758738923 ? -1045 : // sys_recvfrom
  h == 1469295009 ? -1082 : // sys_rename
  h == 3928507900 ? -1044 : // sys_sendto
  h == 4002381438 ? -1054 : // sys_setsockopt
  h == 2483596458 ? -1041 : // sys_socket
  h == 2671376033 ? -1004 : // sys_stat
  h == 415396119 ? -1266 : // sys_symlinkat
  h == 152195481 ? -1263 : // sys_unlinkat
  h == 4037369858 ? -3 : // bslice_get_u64_le
  h == 370090673 ? -41 : // bslice_put_u64_le
  h == 703651417 ? -42 : // bslice_put_u64_le_ret
  h == 2516046287 ? -43 : // bslice_get_u32_le
  h == 2025635196 ? -44 : // bslice_put_u32_le
  h == 3424021400 ? -45 : // bslice_put_u32_le_ret
  h == 3779217222 ? -46 : // bslice_cstr_len
  h == 63108450 ? -47 : // bslice_copy_n
  h == 3951259209 ? -48 : // bslice_get_u16_le
  h == 3421806369 ? -1288 : // sys_accept4
  h == 3813692886 ? -38 : // buf_copy
  h == 2426550408 ? -39 : // load_byte
  h == 4220935441 ? -40 : // sys_write_byte
  h == 2164754215 ? -1080 : // sys_chdir
  h == 3011367776 ? -1091 : // sys_fchmod
  h == 3124303777 ? -1079 : // sys_getcwd
  h == 2109486810 ? -1083 : // sys_mkdir
  h == 699948147 ? -1089 : // sys_readlink
  h == 1699205161 ? -1084 : // sys_rmdir
  h == 733664245 ? -1013 : // sys_rt_sigaction
  h == 858801996 ? -1087 : // sys_unlink
  h == 1211073522 ? -1061 : // sys_wait4
  h == 2194446366 ? -1001 : // sys_write
  h == 3190237485 ? -63 : // mem_read_u8
  h == 1519365334 ? -64 : // mem_write_u8
  h == 3997560800 ? -65 : // mem_write_u64
  h == 3446943899 ? -66 : // io_read_stdin
  h == 2678274713 ? -67 : // io_write_stdout
  let ls = lookup_sym(b, p1, idlen) in
  ls >= 0 ? ls :
  let ca = const_compat_a(h) in
  ca != 0 ? ca :
  let cb = const_compat_b(h) in
  cb != 0 ? cb :
  let cc = const_compat_c(h) in
  cc != 0 ? cc : -1;

// Emit position-independent function-pointer trampoline using only E8 <rel32> relocation:
//   call +0; pop rax; add rax, 8; push rax; jmp +6; call target_sid; ret
/// Emits code loading a function address into rax.
effect(mmap)
fn emit_fn_ptr(b:int, target_sid:int) -> int =
  let _fp = buf_u64(b, 128) in
  let _fo = 262144 + _fp in
  let _fw = bslice_put_u32_le(b, _fo, 232) + bslice_put_u32_le(b, _fo + 4, 2202556416) + bslice_put_u32_le(b, _fo + 8, 3947890880) + buf_set_byte(b, _fo + 12, 6) + buf_set_byte(b, _fo + 13, 232) + buf_set_u64(b, 128, _fp + 14) in
  let b5 = sq(b, _fw) in
  let patch_off = _fp + 14 in
  let rc = buf_u64(b5, 136) in
  let _rr = bslice_put_u32_le(b5, 327680 + rc * 8, patch_off) + bslice_put_u32_le(b5, 327680 + rc * 8 + 4, target_sid) + buf_set_u64(b5, 136, rc + 1) in
  let b6 = emit_u32(sq(b5, _rr), 0) in
  emit_u8(b6, 195);

// Emit iterate(fn_ptr, count, acc, [a0, [a1, [a2, [a3]]]]) -> acc
// Calls fn_ptr(acc, i, a0, a1, a2, a3) for i = 0 .. count-1 using callee-saved r12..r15 + stack args.
/// Emits the lowered loop code for the iterate builtin.
effect(mmap)
fn emit_iterate(b:int, nargs:int) -> int =
  let b0 = nargs >= 7 ? emit_b2(b, 65, 91) : b in
  let b1 = nargs >= 6 ? emit_b2(b0, 65, 90) : b0 in
  let b2 = nargs >= 5 ? emit_b2(b1, 65, 89) : b1 in
  let b3 = nargs >= 4 ? emit_b2(b2, 65, 88) : b2 in
  let b4 = emit_b3(b3, 88, 89, 90) in
  let b5 = emit_b5(b4, 83, 65, 84, 65, 85) in
  let b6 = emit_b4(b5, 65, 86, 65, 87) in
  let b7 = emit_b2(b6, 65, 83) in
  let b7b = emit_b6(b7, 65, 82, 65, 81, ((65) & 255) | (((80) & 255) << 8)) in
  let b8 = emit_b6(b7b, 73, 137, 212, 73, ((137) & 255) | (((205) & 255) << 8)) in
  let b9 = emit_b6(b8, 73, 137, 198, 69, ((49) & 255) | (((255) & 255) << 8)) in
  // .loop (len: 3+2+3+3+4+5+5+5+3+3+3+2 = 41 bytes)
  let b10 = emit_b5(b9, 77, 57, 239, 125, 36) in
  let b11 = emit_b6(b10, 76, 137, 247, 76, ((137) & 255) | (((254) & 255) << 8)) in
  let b12 = emit_b4(b11, 72, 139, 20, 36) in
  let b13 = emit_b5(b12, 72, 139, 76, 36, 8) in
  let b14 = emit_b5(b13, 76, 139, 68, 36, 16) in
  let b14b = emit_b5(b14, 76, 139, 76, 36, 24) in
  let b15 = emit_b3(b14b, 65, 255, 212) in
  let b16 = emit_b6(b15, 73, 137, 198, 73, ((255) & 255) | (((199) & 255) << 8)) in
  let b17 = emit_b2(b16, 235, 215) in
  // .done: mov rax, r14; add rsp, 32; pop r15..r12, rbx; push rax
  let b18 = emit_b3(b17, 76, 137, 240) in
  let b19 = emit_b4(b18, 72, 131, 196, 32) in
  let b20 = emit_b6(b19, 65, 95, 65, 94, ((65) & 255) | (((93) & 255) << 8)) in
  emit_b4(b20, 65, 92, 91, 80);

/// Emits x86_64 lowering for secondary extended builtins.
effect(mmap)
fn emit_ext_builtin2(b:int, sid:int) -> int =
  sid == -53 ? emit_b6(b, 94, 95, 139, 4, ((55) & 255) | (((80) & 255) << 8)) :
  sid == -54 ? emit_u8(emit_q(b, -4597833183224963494), 80) :
  sid == -55 ? emit_u8(emit_b6(b, 94, 95, 72, 139, ((4) & 255) | (((55) & 255) << 8)), 80) :
  sid == -56 ? emit_b2(emit_q(b, 3546325811434839642), 192,80) :
  sid == -57 ? emit_u8(emit_b6(b, 94, 95, 15, 183, ((4) & 255) | (((55) & 255) << 8)), 80) :
  sid == -58 ? emit_b2(emit_q(b, 1080863912057397086), 5,80) :
  sid == -59 ? emit_b6(emit_q(emit_q(emit_q(b, 6431525476008287041), 3586555582649289823), -865810986257004352), 166, 117, 2, 176, ((1) & 255) | (((80) & 255) << 8)) :
  sid == -60 ? emit_u8(emit_b6(emit_q(emit_q(emit_q(emit_q(emit_q(emit_q(emit_q(emit_q(emit_q(b, -8266320915851616424), -8842606550496304012), -628250291501368896), -3300857051885159976), -51737783769630904), -1263892441734936370), -3531024390269402043), 2316069074153309894), 7397845320), 15, 5, 72, 131, ((196) & 255) | (((32) & 255) << 8)), 80) :
  sid == -61 ? emit_b4(emit_b6(emit_b6(emit_b6(b, 95, 72, 129, 239, ((0) & 255) | (((216) & 255) << 8)), 0, 0, 72, 129, ((255) & 255) | (((255) & 255) << 8)), 3, 0, 0, 15, ((150) & 255) | (((192) & 255) << 8)), 15, 182, 192, 80) :
  sid == -62 ? emit_b4(emit_b6(emit_b6(emit_b6(b, 95, 72, 129, 239, ((0) & 255) | (((220) & 255) << 8)), 0, 0, 72, 129, ((255) & 255) | (((255) & 255) << 8)), 3, 0, 0, 15, ((150) & 255) | (((192) & 255) << 8)), 15, 182, 192, 80) :
  sid == -63 ? emit_b3(emit_q(emit_q(b, 8502797195974363224), 141519424786178), 65, 0, 80) :
  sid == -64 ? emit_b5(emit_q(emit_q(b, 281471709894745), 150117882462838), 65, 0, 49, 192, 80) :
  sid == -65 ? emit_b6(emit_q(emit_q(b, 281441645123673), 38431539348832886), 0, 65, 0, 49, ((192) & 255) | (((80) & 255) << 8)) :
  sid == -66 ? emit_b5(emit_q(emit_q(emit_q(emit_q(emit_q(emit_q(b, 5198975665420394074), 1586548309679994501), 1546705001320037704), -4683672144196501176), 790273982464), -4555593299217019136), 255, 255, 255, 255, 80) :
  sid == -67 ? emit_b5(emit_q(emit_q(emit_q(emit_q(emit_q(emit_q(b, 5198975665420394074), 1586548309679994501), 1546705001320037704), -4683672144196501176), 1889785610241), -4555593299217019136), 255, 255, 255, 255, 80) :
  sid == -68 ? emit_u8(emit_b6(emit_b6(emit_b6(emit_b6(emit_b6(emit_b6(b, 89, 88, 72, 133, ((192) & 255) | (((116) & 255) << 8)), 29, 72, 199, 128, ((0) & 255) | (((6) & 255) << 8)), 0, 0, 0, 0, ((0) & 255) | (((0) & 255) << 8)), 72, 137, 136, 8, ((6) & 255) | (((0) & 255) << 8)), 0, 72, 199, 128, ((16) & 255) | (((6) & 255) << 8)), 0, 0, 0, 0, ((0) & 255) | (((0) & 255) << 8)), 80) :
  sid == -69 ? emit_b4(emit_b6(b, 89, 91, 88, 102, ((137) & 255) | (((12) & 255) << 8)), 24,49,192,80) :
  sid == -70 ? emit_b2(emit_b6(b, 89, 91, 88, 102, ((137) & 255) | (((12) & 255) << 8)), 24,80) :
  sid == -71 ? emit_b6(emit_b6(b, 89, 91, 88, 102, ((137) & 255) | (((12) & 255) << 8)), 24, 72, 141, 67, ((2) & 255) | (((80) & 255) << 8)) :
  sid == -72 ? emit_b4(emit_b6(emit_b6(emit_b6(emit_b6(emit_b6(emit_b6(emit_b6(b, 89, 91, 94, 90, ((95) & 255) | (((72) & 255) << 8)), 137, 248, 72, 133, ((201) & 255) | (((126) & 255) << 8)), 32, 72, 1, 222, ((72) & 255) | (((1) & 255) << 8)), 215, 72, 57, 247, ((119) & 255) | (((5) & 255) << 8)), 252, 243, 164, 235, ((16) & 255) | (((253) & 255) << 8)), 72, 1, 206, 72, ((255) & 255) | (((206) & 255) << 8)), 72, 1, 207, 72, ((255) & 255) | (((207) & 255) << 8)), 243,164,252,80) :
  sid == -73 ? emit_b4(emit_b6(emit_b6(b, 89, 94, 95, 88, ((72) & 255) | (((137) & 255) << 8)), 200, 72, 133, 201, ((126) & 255) | (((3) & 255) << 8)), 252,243,164,80) :
  sid == -74 ? emit_b4(emit_b6(b, 89, 90, 94, 95, ((136) & 255) | (((12) & 255) << 8)), 23,49,192,80) :
  sid == -75 ? emit_b3(emit_q(emit_q(emit_q(b, 18014957476809544), 327434620545631560), 5516144284509698597), 193,8,81) : // cli_envp
  b;

/// Emits x86_64 lowering for extended runtime builtins.
effect(mmap)
fn emit_ext_builtin(b:int, sid:int, nargs:int) -> int =
  sid == -22 ? emit_b6(emit_b6(emit_b6(b, 89, 91, 88, 72, ((133) & 255) | (((219) & 255) << 8)), 120, 6, 72, 139, ((4) & 255) | (((216) & 255) << 8)), 235, 3, 72, 137, ((200) & 255) | (((80) & 255) << 8)) :
  sid == -23 ? emit_u8(emit_b6(emit_b6(b, 89, 91, 88, 72, ((133) & 255) | (((219) & 255) << 8)), 120, 4, 72, 137, ((12) & 255) | (((216) & 255) << 8)), 80) :
  sid == -24 ? emit_b6(b, 88, 72, 139, 64, ((248) & 255) | (((80) & 255) << 8)) :
  sid == -25 ? emit_b4(b, 88, 137, 192, 80) :
  sid == -26 ? emit_b5(b, 91, 88, 33, 216, 80) :
  sid == -27 ? emit_b5(b, 91, 88, 9, 216, 80) :
  sid == -28 ? emit_b5(b, 91, 88, 49, 216, 80) :
  sid == -29 ? emit_b5(b, 91, 88, 1, 216, 80) :
  sid == -30 ? emit_b5(b, 89, 88, 211, 224, 80) :
  sid == -31 ? emit_b5(b, 89, 88, 211, 232, 80) :
  sid == -32 ? emit_b5(b, 89, 88, 211, 200, 80) :
  sid == -33 ? emit_iterate(b, nargs) :
  sid == -34 ? emit_b5(emit_b6(emit_b6(emit_b6(emit_b6(emit_b6(emit_b6(b, 89, 91, 88, 72, ((133) & 255) | (((192) & 255) << 8)), 126, 16, 72, 133, ((201) & 255) | (((120) & 255) << 8)), 20, 72, 57, 217, ((125) & 255) | (((15) & 255) << 8)), 15, 182, 4, 8, ((235) & 255) | (((16) & 255) << 8)), 72, 199, 192, 111, ((254) & 255) | (((255) & 255) << 8)), 255, 235, 7, 72, ((199) & 255) | (((192) & 255) << 8)), 110, 254, 255, 255, 80) :
  sid == -35 ? emit_b4(emit_b6(b, 91, 88, 72, 57, ((216) & 255) | (((72) & 255) << 8)), 15, 76, 195, 80) :
  sid == -36 ? emit_b4(emit_b6(b, 91, 88, 72, 57, ((216) & 255) | (((72) & 255) << 8)), 15, 79, 195, 80) :
  sid == -38 ? emit_b4(emit_b6(emit_b6(b, 89, 94, 95, 72, ((137) & 255) | (((248) & 255) << 8)), 72, 133, 201, 126, ((3) & 255) | (((252) & 255) << 8)), 243, 164, 80, 144) :
  sid == -39 ? emit_b6(b, 88, 72, 15, 182, ((0) & 255) | (((80) & 255) << 8)) :
  sid == -40 ? emit_b4(emit_b6(emit_b6(emit_b4(b, 89, 95, 81, 72), 137, 230, 186, 1, ((0) & 255) | (((0) & 255) << 8)), 0, 184, 1, 0, ((0) & 255) | (((0) & 255) << 8)), 15, 5, 89, 80) :
  sid == -41 ? emit_b4(emit_b6(b, 89, 91, 88, 72, ((137) & 255) | (((12) & 255) << 8)), 24, 49, 192, 80) :
  sid == -42 ? emit_b2(emit_b6(b, 89, 91, 88, 72, ((137) & 255) | (((12) & 255) << 8)), 24, 80) :
  sid == -43 ? emit_b6(b, 91, 88, 139, 4, ((24) & 255) | (((80) & 255) << 8)) :
  sid == -44 ? emit_b3(emit_b6(b, 89, 91, 88, 137, ((12) & 255) | (((24) & 255) << 8)), 49, 192, 80) :
  sid == -45 ? emit_u8(emit_b6(b, 89, 91, 88, 137, ((12) & 255) | (((24) & 255) << 8)), 80) :
  sid == -46 ? emit_b2(emit_b6(emit_b6(emit_b6(emit_b6(b, 89, 95, 49, 192, ((72) & 255) | (((133) & 255) << 8)), 255, 126, 16, 72, ((57) & 255) | (((200) & 255) << 8)), 125, 11, 128, 60, ((7) & 255) | (((0) & 255) << 8)), 116, 5, 72, 255, ((192) & 255) | (((235) & 255) << 8)), 240, 80) :
  sid == -47 ? emit_b4(emit_b6(emit_b6(emit_b6(b, 89, 91, 94, 90, ((95) & 255) | (((72) & 255) << 8)), 1, 222, 72, 1, ((215) & 255) | (((49) & 255) << 8)), 192, 72, 133, 201, ((126) & 255) | (((3) & 255) << 8)), 252, 243, 164, 80) :
  sid == -48 ? emit_u8(emit_b6(b, 91, 88, 15, 183, ((4) & 255) | (((24) & 255) << 8)), 80) :
  sid == -49 ? emit_u8(emit_q(b, 18014923116546888), 80) :
  (sid == -50 || sid == -51) ? emit_b4(emit_b3(emit_q(emit_q(emit_q(emit_q(b, 2195746183840805211), 18014923117071176), 903895390180030792), -3925652334272544219), 116, 4, 72), 139, 4, 217, 80) :
  sid == -52 ? emit_q(emit_q(emit_q(emit_q(emit_q(emit_q(emit_q(emit_q(emit_q(b, 8708700851959585625), -8410409113174587330), 4127549333370971412), -9068819686196740653), 2266667982354661376), 8417937201451797320), -8848943565180096234), 393165812905309439), 5834564976509386568) :
  emit_u8(emit_u32(emit_b3(emit_u32(emit_b4(b, 72, 139, 132, 36), (nargs >= 3 ? nargs - 3 : 0) * 8), 72, 129, 196), nargs * 8), 80);

/// Emits a direct Linux x86_64 syscall sequence for syscall number nr.
effect(mmap)
fn emit_sys_nr(b:int, nr:int, nargs:int) -> int =
  let b1 = nargs >= 6 ? emit_b2(b, 65, 89) : b in
  let b2 = nargs >= 5 ? emit_b2(b1, 65, 88) : b1 in
  let b3 = nargs >= 4 ? emit_b2(b2, 65, 90) : b2 in
  let b4 = nargs >= 3 ? emit_u8(b3, 90) : b3 in
  let b5 = nargs >= 2 ? emit_u8(b4, 94) : b4 in
  let b6 = nargs >= 1 ? emit_u8(b5, 95) : b5 in
  let b7 = emit_u32(emit_u8(b6, 184), nr) in
  emit_b3(b7, 15, 5, 80);

/// Emits inline x86_64 lowering for sys_mmap_rw.
effect(mmap)
fn emit_mmap_rw(b:int) -> int =
  emit_q(emit_q(emit_q(emit_q(b, 16022188382), -4086735186859738559), -3949298432413270080), 5766031390592207288);

/// Invert assign_sym_step's entry/main numbering for a normal named call.
effect(mmap) fn o32_direct_arity(b:int,sid:int) -> int =
  let mi = buf_u64(b,208) in
  let idx = mi < 0 ? sid-1 : (sid == 0 ? mi : (sid <= mi ? sid-1 : sid)) in
  (sid < 0 || idx < 0 || idx >= buf_u64(b,48)) ? (0-1) : (
    let ent = 2097152 + idx*128 in
    bslice_get_u32_le(b,ent) == sid ? bslice_get_u32_le(b,ent+12) : (0-1)
  );

/// Emits a direct or builtin call with System V AMD64 ABI lowering.
fn w22_gs_o32_backend_3631be_emit_call(b:int, target_sid:int, nargs:int) -> int =
  (target_sid >= 0 && (o32_abi_role_allows(1, nargs) == 0 || o32_direct_arity(b,target_sid) != nargs)) ?
    err(b,55) :
  target_sid == -2 ? emit_u8(emit_u32(emit_b3(b, 72, 141, 133), 0 - 456), 80) : (
  target_sid == -3 ? emit_b4(emit_b3(b, 91, 88, 72), 139, 4, 216, 80) : (
  target_sid == -4 ? emit_b4(emit_b4(b, 89, 91, 88, 72), 137, 12, 216, 81) : (
  target_sid == -5 ? emit_b5(b, 95, 88, 15, 5, 80) : (
  target_sid == -6 ? emit_b6(b, 94, 95, 88, 15, ((5) & 255) | (((80) & 255) << 8)) : (
  target_sid == -7 ? emit_b4(emit_b3(b, 90, 94, 95), 88, 15, 5, 80) : (
  target_sid == -8 ? emit_b5(emit_b4(b, 65, 90, 90, 94), 95, 88, 15, 5, 80) : (
  target_sid == -9 ? emit_u8(emit_u32(emit_b3(b, 72, 199, 192), 4259840), 80) : (
  target_sid == -10 ? emit_b4(emit_b4(b, 91, 88, 72, 15), 182, 4, 24, 80) : (
  target_sid == -11 ? emit_b3(emit_b4(b, 89, 91, 88, 136), 12, 24, 81) : (
  target_sid == -12 ? emit_b3(emit_b4(emit_b4(b, 90, 94, 95, 184), 2, 0, 0, 0), 15, 5, 80) : (
  target_sid == -13 ? emit_b4(emit_b4(b, 90, 94, 95, 49), 192, 15, 5, 80) : (
  target_sid == -14 ? emit_b3(emit_b4(emit_b4(b, 90, 94, 95, 184), 1, 0, 0, 0), 15, 5, 80) : (
  target_sid == -15 ? emit_b4(emit_b5(b, 95, 184, 3, 0, 0), 0, 15, 5, 80) : (
  target_sid == -16 ? emit_b4(emit_b6(emit_b6(b, 95, 72, 49, 192, ((128) & 255) | (((60) & 255) << 8)), 7, 0, 116, 5, ((72) & 255) | (((255) & 255) << 8)), 192, 235, 245, 80) : (
  target_sid == -17 ? emit_u8(emit_b4(emit_b6(emit_b6(b, 94, 95, 137, 242, ((190) & 255) | (((65) & 255) << 8)), 2, 0, 0, 184, ((2) & 255) | (((0) & 255) << 8)), 0, 0, 15, 5), 80) : (
  target_sid == -18 ? emit_b4(emit_b5(emit_b6(emit_b6(b, 91, 88, 129, 227, ((255) & 255) | (((0) & 255) << 8)), 0, 0, 72, 49, ((216) & 255) | (((185) & 255) << 8)), 147, 1, 0, 1, 72), 15, 175, 193, 80) : (
  target_sid == -19 ? emit_b3(emit_b6(b, 91, 88, 72, 49, ((210) & 255) | (((72) & 255) << 8)), 247, 243, 80) : (
  target_sid == -20 ? emit_b3(emit_b6(b, 91, 88, 72, 49, ((210) & 255) | (((72) & 255) << 8)), 247, 243, 82) : (
  target_sid == -21 ? emit_b6(b, 89, 88, 72, 211, ((232) & 255) | (((80) & 255) << 8)) : (
  target_sid == -37 ? emit_mmap_rw(b) : (
  (target_sid <= -1000 && target_sid > -2000) ? emit_sys_nr(b, 0 - 1000 - target_sid, nargs) : (
  target_sid <= -50000 ? (let cv = 0 - 100000 - target_sid in cv < 0 ? emit_u8(emit_b2(emit_u32(emit_u8(b, 184), cv), 72, 152), 80) : emit_u8(emit_u32(emit_u8(b, 184), cv), 80)) : (
  (target_sid <= -22 && target_sid >= -75) ? (target_sid <= -53 ? emit_ext_builtin2(b, target_sid) : emit_ext_builtin(b, target_sid, nargs)) : (
    let n_reg = nargs > 6 ? 6 : nargs in
    let n_stk = nargs > 6 ? (nargs - 6) : 0 in
    let b0 = n_stk > 0 ? iterate(emit_save_stk_arg_step, n_stk, b) : b in
    let b1 = n_reg == 0 ? b0 : (
      n_reg == 1 ? emit_u8(b0, 95) : (
      n_reg == 2 ? emit_b2(b0, 94, 95) : (
      n_reg == 3 ? emit_b3(b0, 90, 94, 95) : (
      n_reg == 4 ? emit_b4(b0, 89, 90, 94, 95) : (
      n_reg == 5 ? emit_b6(b0, 65, 88, 89, 90, ((94) & 255) | (((95) & 255) << 8)) :
      emit_b6(emit_b2(b0, 65, 89), 65, 88, 89, 90, ((94) & 255) | (((95) & 255) << 8))
    ))))) in
    let b1b = n_stk > 0 ? iterate(emit_push_stk_arg_step, n_stk, b1) : b1 in
    let b2 = emit_u8(b1b, 232) in
    let patch_off = buf_u64(b2, 128) in
    let rc = buf_u64(b2, 136) in
    let _rr = bslice_put_u32_le(b2, 327680 + rc * 8, patch_off) + bslice_put_u32_le(b2, 327680 + rc * 8 + 4, target_sid) + buf_set_u64(b2, 136, rc + 1) in
    let b3 = emit_u32(sq(b2, _rr), 0) in
    let b4 = n_stk > 0 ? emit_b4(b3, 72, 131, 196, n_stk * 8) : b3 in
    emit_u8(b4, 80)
  ))))))))))))))))))))))));

// Operator stack helpers: existing 2048 entries (212992..229375).
// Lexical-body markers consume entries until their enclosing delimiter.
/// Pushes an operator and precedence entry onto the shunting-yard stack.
effect(mmap)
fn op_push(b:int, kind:int, prec:int, val:int) -> int =
  let top = buf_u64(b, 144) in
  let o = 212992 + top * 8 in
  sq(b, sb(b, o, kind) + sb(b, o + 1, prec) + bslice_put_u32_le(b, o + 4, val) + buf_set_u64(b, 144, top + 1));

/// Returns the authoritative precedence of an ordinary operator token.
effect(mmap) fn w22_gs_o32_backend_3631be_op_prec(ch:int) -> int =
  (ch == 126 || ch == 78) ? 10 : (
  (ch == 42 || ch == 47 || ch == 37) ? 9 : (
  (ch == 43 || ch == 45) ? 8 : (
  (ch == 83 || ch == 82) ? 7 : (
  (ch == 60 || ch == 76 || ch == 62 || ch == 71) ? 6 : (
  (ch == 61 || ch == 33) ? 5 : (
  ch == 38 ? 4 : (
  ch == 94 ? 3 : (
  ch == 124 ? 2 : (
  ch == 65 ? 1 : (
  ch == 79 ? 0 : -1
  ))))))))));

/// Pops and emits operators with precedence >= current operator.
effect(mmap)
fn op_pop_prec_step(b:int, i:int) -> int =
  let top = buf_u64(b, 144) in
  let min_prec = buf_u64(b, 224) in
  top <= 0 ? b : (
    let o = 212992 + (top - 1) * 8 in
    let kind = buf_byte(b, o) in
    let prec = buf_byte(b, o + 1) in
    (kind == 1 && prec >= min_prec) ? (
      let val = bslice_get_u32_le(b, o + 4) in
      let _pd = buf_set_u64(b, 144, top - 1) in
      let b1 = sq(b, _pd) in
      val == 126 ? emit_neg(b1) : (val == 78 ? emit_not(b1) : emit_binop(b1, val))
    ) : b
  );

/// Pops and emits operators until the matching left parenthesis.
effect(mmap)
fn op_pop_lparen_step(b:int, i:int) -> int =
  let top = buf_u64(b, 144) in
  let stop = buf_u64(b, 224) in
  (top <= 0 || stop != 0) ? b : (
    let o = 212992 + (top - 1) * 8 in
    let kind = buf_byte(b, o) in
    let val = bslice_get_u32_le(b, o + 4) in
    let _pd = buf_set_u64(b, 144, top - 1) in
    let b1 = sq(b, _pd) in
    kind == 2 ? (b_wr64(b1, 224, 1)) : (
      kind == 1 ? (val == 126 ? emit_neg(b1) : (val == 78 ? emit_not(b1) : emit_binop(b1, val))) : (
        kind == 4 ? close_tern(b1) : (kind == 6 ? lex_release(b1, val) : b1)
      )
    )
  );

/// Records a compiler error code and diagnostic location.
effect(mmap)
fn err(b:int, c:int) -> int = b_wr64(b, 72, c);
/// Reads a 64-bit integer slot from compiler state buffer.
effect(mmap)
fn sq(b:int, v:int) -> int = v != 999999999 ? b : b;
/// Updates a compiler state field in the state buffer.
effect(mmap)
fn set_st(b:int, p:int, ex:int) -> int =
  sq(b, (buf_set_u64(b, 176, p) + buf_set_u64(b, 232, ex)));

/// Writes a little-endian 64-bit integer to buffer b at offset o.
effect(mmap)
fn b_wr64(b:int, off:int, val:int) -> int = sq(b, buf_set_u64(b, off, val));
/// Flushes a single pending operator from the expression stack.
effect(mmap)
fn flush_op0(b:int) -> int =
  let _t = buf_u64(b, 144) in
  (_t <= 0 || buf_byte(b, 212992 + (_t - 1) * 8) != 1) ? b : (
    let b1 = op_pop_prec_step(b_wr64(b, 224, 0), 0) in
    let _t2 = buf_u64(b1, 144) in
    (_t2 <= 0 || buf_byte(b1, 212992 + (_t2 - 1) * 8) != 1) ? b1 : iterate(op_pop_prec_step, _t2 < 32 ? _t2 : 32, b1)
  );
/// Closes a ternary '? :' conditional expression and patches jumps.
effect(mmap)
fn close_tern(b:int) -> int =
  let tt = buf_u64(b, 344) - 1 in
  let pe = buf_u64(b, 258048 + tt * 8) in
  buf_set_u64(b, 344, tt) != 999999999 ? patch_rel32(b, pe, buf_u64(b, 128)) : b;

/// Flushes higher-precedence ops and pushes a binary operator.
effect(mmap)
fn push_binop(b:int, prec:int, op:int, next_p:int) -> int =
  let _t = buf_u64(b, 144) in
  let b1 = (_t > 0 && buf_byte(b, 212992 + (_t - 1) * 8) == 1 && buf_byte(b, 212992 + (_t - 1) * 8 + 1) >= prec && buf_set_u64(b, 224, prec) != 999999999) ? (
    let _p1 = op_pop_prec_step(b, 0) in
    let _t2 = buf_u64(_p1, 144) in
    (_t2 > 0 && buf_byte(_p1, 212992 + (_t2 - 1) * 8) == 1 && buf_byte(_p1, 212992 + (_t2 - 1) * 8 + 1) >= prec) ? iterate(op_pop_prec_step, _t2 < 32 ? _t2 : 32, _p1) : _p1
  ) : b in
  let b2 = op_push(b1, 1, prec, op) in
  sq(b2, (buf_set_u64(b2, 176, next_p) + buf_set_u64(b2, 232, 1)));

/// Emits code storing rax into the specified local variable slot.
effect(mmap)
fn emit_store_var(b:int, vidx:int) -> int =
  let disp = 0 - (vidx + 1) * 8 in
  let pos = buf_u64(b, 128) in
  let o = 262144 + pos in
  sq(b, bslice_put_u32_le(b, o, 2240366680) + bslice_put_u32_le(b, o + 4, disp) + buf_set_u64(b, 128, pos + 8));

/// Store a block local with the same full frame displacement as expression
/// bindings. Preserve the existing compact encoding when it is signed-eight-bit.
effect(mmap) fn emit_store_block_var(b:int,vidx:int) -> int =
  vidx < 16 ? emit_b5(b,88,72,137,69,(256-(vidx+1)*8)&255) :
    emit_store_var(b,vidx);

/// Pops operators until the matching ternary ':' token.
effect(mmap)
fn op_pop_colon_step(b:int, i:int) -> int =
  let top = buf_u64(b, 144) in
  top <= 0 ? b : (
    let o = 212992 + (top - 1) * 8 in
    let kind = buf_byte(b, o) in
    kind == 4 ? (
      buf_set_u64(b, 144, top - 1) != 999999999 ? close_tern(b) : b
    ) : b
  );

/// Flushes a complete expression suffix up to its enclosing delimiter, including lexical body scopes.
effect(mmap) fn lex_finish_step(b:int, _i:int) -> int =
  let top = buf_u64(b, 144) in
  (top <= 0 || buf_u64(b, 72) != 0) ? b : (
    let o = 212992 + (top - 1) * 8 in
    let kind = buf_byte(b, o) in
    kind == 1 ? op_pop_prec_step(b_wr64(b, 224, 0), 0) : (
      kind == 4 ? op_pop_colon_step(b, 0) : (
        kind == 6 ? lex_release(b_wr64(b, 144, top - 1), bslice_get_u32_le(b, o + 4)) : b
      )
    )
  );

/// Whether the top expression marker can be completed without crossing the delimiter.
effect(mmap) fn lex_finish_needed(b:int) -> int =
  let top = buf_u64(b, 144) in
  top <= 0 ? 0 : (
    let kind = buf_byte(b, 212992 + (top - 1) * 8) in
    (kind == 1 || kind == 4 || kind == 6) ? 1 : 0
  );

/// Completes the expression suffix before an in, comma or ternary colon.
effect(mmap) fn lex_finish_delimiter(b:int) -> int =
  lex_finish_needed(b) == 0 ? b : (
    let b1 = lex_finish_step(b, 0) in
    let top = buf_u64(b1, 144) in
    lex_finish_needed(b1) == 0 ? b1 : iterate(lex_finish_step, top < 2048 ? top : 2048, b1)
  );

/// Drains all remaining operators on the expression stack.
effect(mmap)
fn op_pop_all_step(b:int, i:int) -> int =
  let top = buf_u64(b, 144) in
  (top <= 0 || buf_u64(b, 72) != 0) ? b : (
    let o = 212992 + (top - 1) * 8 in
    let kind = buf_byte(b, o) in
    let val = bslice_get_u32_le(b, o + 4) in
    let _pd = buf_set_u64(b, 144, top - 1) in
    let b1 = sq(b, _pd) in
    kind == 1 ? (val == 126 ? emit_neg(b1) : (val == 78 ? emit_not(b1) : emit_binop(b1, val))) : (
      kind == 4 ? close_tern(b1) : (kind == 6 ? lex_release(b1, val) : b1)
    )
  );

// Emit position-independent .data string literal bytes starting at pos=p1+1 (after '"')
// Layout: E9 <len:u32> <bytes[0..len-1]> 48 8D 05 <-(len+7):u32> 50
// Uses scalars: 64=pos, 56=lim, 224=done, 200=str_len
/// Copies one decoded byte of a string literal into rodata.
effect(mmap)
fn emit_str_step(b:int, i:int) -> int =
  let done = buf_u64(b, 224) in
  let p = buf_u64(b, 64) in
  let lim = buf_u64(b, 56) in
  (done != 0 || p >= lim) ? b : (
    let c = buf_byte(b, 2621440 + p) in
    c == 34 ? (
      sq(b, buf_set_u64(b, 224, 1) + buf_set_u64(b, 64, p + 1))
    ) : (
      (c == 92 && p + 1 < lim) ? (
        let e = buf_byte(b, 2621440 + p + 1) in
        let ch = e == 110 ? 10 : (e == 116 ? 9 : (e == 114 ? 13 : (e == 48 ? 0 : e))) in
        let b1 = emit_u8(b, ch) in
        sq(b1, buf_set_u64(b1, 64, p + 2) + buf_set_u64(b1, 200, buf_u64(b1, 200) + 1))
      ) : (
        let b1 = emit_u8(b, c) in
        sq(b1, buf_set_u64(b1, 64, p + 1) + buf_set_u64(b1, 200, buf_u64(b1, 200) + 1))
      )
    )
  );

/// Emits a string literal into rodata and loads its address.
effect(mmap)
fn emit_str_lit(b:int, start_after_q:int, lim:int) -> int =
  let b1 = emit_u8(b, 233) in
  let jmp_p = buf_u64(b1, 128) in
  let b2 = emit_u32(b1, 0) in
  let _sn = lim - start_after_q + 1 in
  let _sb0 = sq(b2, buf_set_u64(b2, 64, start_after_q) + buf_set_u64(b2, 56, lim) + buf_set_u64(b2, 224, 0) + buf_set_u64(b2, 200, 0)) in
  let _sb1 = iterate(emit_str_step, _sn > 32 ? 32 : _sn, _sb0) in
  let b3 = (buf_u64(_sb1, 224) != 0 || buf_u64(_sb1, 64) >= lim) ? _sb1 : (
    let _sr2 = lim - buf_u64(_sb1, 64) + 1 in
    let _sb2 = iterate(emit_str_step, _sr2 > 128 ? 128 : _sr2, _sb1) in
    (buf_u64(_sb2, 224) != 0 || buf_u64(_sb2, 64) >= lim) ? _sb2 : (
      let _sr3 = lim - buf_u64(_sb2, 64) + 1 in
      let _sb3 = iterate(emit_str_step, _sr3 > 512 ? 512 : _sr3, _sb2) in
      (buf_u64(_sb3, 224) != 0 || buf_u64(_sb3, 64) >= lim) ? _sb3 :
        iterate(emit_str_step, lim - buf_u64(_sb3, 64) + 1, _sb3)
    )
  ) in
  let b3z = emit_u8(b3, 0) in
  let slen = buf_u64(b3z, 200) + 1 in
  let _pj = bslice_put_u32_le(b3z, 262144 + jmp_p, slen) in
  let b4 = _pj != 999999999 ? emit_u8(emit_u32(emit_b3(b3z, 72, 141, 5), 0 - (slen + 7)), 80) : b3z in
  sq(b4, buf_set_u64(b4, 176, buf_u64(b4, 64)) + buf_set_u64(b4, 232, 0));

/// Compiles one token step of an expression using shunting-yard state.
effect(mmap) fn compile_expr_step(b:int, i:int) -> int =
  let p = buf_u64(b, 176) in
  let lim = buf_u64(b, 168) in
  let err = buf_u64(b, 72) in
  (err != 0 || p >= lim) ? b : (
    let p1 = w22_gs_o32_backend_3631be_skip_ws(b, p, lim) in
    p1 >= lim ? (b_wr64(b, 176, lim)) : (
      let c = buf_byte(b, 2621440 + p1) in
      let c1 = (p1 + 1 < lim) ? buf_byte(b, 2621440 + p1 + 1) : 0 in
      (c >= 48 && c <= 57) ? (
        let is_hex = (c == 48 && (c1 == 120 || c1 == 88)) ? 1 : 0 in
        let padded = (is_hex == 0 && c == 48 && c1 == 48) ? 1 : 0 in
        let bp = padded == 1 ? dec_scan_padding(b, p1, lim) : b in
        let pad_ok = padded == 1 ? dec_padding_valid(bp, lim) : 0 in
        let is_1dig = (is_hex == 0 && (p1 + 1 >= lim || c1 < 48 || c1 > 57)) ? 1 : 0 in
        let b1 = pad_ok == 1 ? bp : (is_1dig == 1 ? sq(b, buf_set_u64(b, 64, p1 + 1) + buf_set_u64(b, 224, c - 48)) : (
          is_hex == 1 ? (
            let _h0 = iterate(scan_hex_step, 8, sq(b, buf_set_u64(b, 64, p1 + 2) + buf_set_u64(b, 56, lim) + buf_set_u64(b, 224, 0))) in
            let _hp = buf_u64(_h0, 64) in
            _hp >= lim ? _h0 : iterate(scan_hex_step, 10, _h0)
          ) : (
            let d0 = c - 48 in
            let d1 = c1 - 48 in
            let v2 = d0 * 10 + d1 in
            let p2 = p1 + 2 in
            (p2 >= lim || bslice_is_digit(buf_byte(b, 2621440 + p2)) == 0) ? sq(b, buf_set_u64(b, 64, p2) + buf_set_u64(b, 224, v2)) : (
              let c2 = buf_byte(b, 2621440 + p2) in
              let v3 = v2 * 10 + (c2 - 48) in
              let p3 = p2 + 1 in
              (p3 >= lim || bslice_is_digit(buf_byte(b, 2621440 + p3)) == 0) ? sq(b, buf_set_u64(b, 64, p3) + buf_set_u64(b, 224, v3)) : (
                let c3 = buf_byte(b, 2621440 + p3) in
                let v4 = v3 * 10 + (c3 - 48) in
                let p4 = p3 + 1 in
                (p4 >= lim || bslice_is_digit(buf_byte(b, 2621440 + p4)) == 0) ? sq(b, buf_set_u64(b, 64, p4) + buf_set_u64(b, 224, v4)) : (
                  let _n0 = sq(b, buf_set_u64(b, 64, p4) + buf_set_u64(b, 56, lim) + buf_set_u64(b, 224, v4)) in
                  iterate(scan_num_step, 16, _n0)
                )
              )
            )
          )
        )) in
        let pe = buf_u64(b1, 64) in
        let val = buf_u64(b1, 224) in
        let _np = buf_u64(b1, 128) in
        let _no = 262144 + _np in
        let b2 = (val >= 0 && val <= 4294967295) ?
          sq(b1, buf_set_byte(b1, _no, 184) + bslice_put_u32_le(b1, _no + 1, val) + buf_set_byte(b1, _no + 5, 80) + buf_set_u64(b1, 128, _np + 6)) :
          sq(b1, buf_set_byte(b1, _no, 72) + buf_set_byte(b1, _no + 1, 184) + bslice_put_u32_le(b1, _no + 2, val & 4294967295) + bslice_put_u32_le(b1, _no + 6, (val >> 32) & 4294967295) + buf_set_byte(b1, _no + 10, 80) + buf_set_u64(b1, 128, _np + 11)) in
        set_st(b2, pe, 0)
      ) : (
        ((c >= 97 && c <= 122) || (c >= 65 && c <= 90) || c == 95) ? (
          let e_id = scan_ident_end(b, p1, lim) in
          let idlen = e_id - p1 in
          let _ce = e_id < lim ? buf_byte(b, 2621440 + e_id) : 0 in
          let p2 = (_ce == 32 || _ce == 9 || _ce == 10 || _ce == 13 || _ce == 47) ? w22_gs_o32_backend_3631be_skip_ws(b, e_id, lim) : e_id in
          is_kw3(b, p1, idlen, 108, 101, 116) == 1 ? (
            let vn_s = p2 in
            let vn_e = scan_ident_end(b, vn_s, lim) in
            let vidx = lex_reserve(b, vn_s, vn_e - vn_s) in
            let eq_p = scan_until_char(b, vn_e, lim, 61) in
            vidx < 0 ? (err(b, 49)) : (
              let b1 = op_push(b, 5, 0, vidx) in
              set_st(b1, eq_p + 1, 1)
            )
          ) : (
          is_kw2(b, p1, idlen, 105, 110) == 1 ? (
            let b1c = lex_finish_delimiter(b) in
            let top = buf_u64(b1c, 144) in
            let o = 212992 + (top - 1) * 8 in
            (top > 0 && buf_byte(b1c, o) == 5) ? (
              let vidx = bslice_get_u32_le(b1c, o + 4) in
              let _pd = buf_set_u64(b1c, 144, top - 1) in
              let b2 = emit_store_var(sq(b1c, _pd), vidx) in
              let b3 = op_push(lex_activate(b2, vidx), 6, 0, vidx) in
              set_st(b3, e_id, 1)
            ) : (err(b1c, 50))
          ) : (
          (p2 < lim && buf_byte(b, 2621440 + p2) == 40) ? (
            let sid = lookup_builtin(b, p1, idlen) in
            sid == -1 ? (err(b, 45)) : (
              let p3 = w22_gs_o32_backend_3631be_skip_ws(b, p2 + 1, lim) in
              (p3 < lim && buf_byte(b, 2621440 + p3) == 41) ? (
                let b1 = w22_gs_o32_backend_3631be_emit_call(b, sid, 0) in
                set_st(b1, p3 + 1, 0)
              ) : (
                let ct = buf_u64(b, 152) in
                let _cf = buf_set_u64(b, 229376 + ct * 16, sid) + buf_set_u64(b, 229376 + ct * 16 + 8, 1) + buf_set_u64(b, 152, ct + 1) in
                let b1 = op_push(sq(b, _cf), 2, 0, 1) in
                set_st(b1, p2 + 1, 1)
              )
            )
          ) : (
            is_kw4(b, p1, idlen, ((116) & 255) | (((114) & 255) << 8) | (((117) & 255) << 16) | (((101) & 255) << 24)) == 1 ? set_st(emit_b2(b, 106, 1), e_id, 0) : (
            is_kw5(b, p1, idlen, ((102) & 255) | (((97) & 255) << 8) | (((108) & 255) << 16) | (((115) & 255) << 24), 101) == 1 ? set_st(emit_b2(b, 106, 0), e_id, 0) : (
            let vidx = lookup_var(b, p1, idlen) in
            vidx < 0 ? (let fsid = lookup_sym(b, p1, idlen) in fsid >= 0 ? set_st(emit_fn_ptr(b, fsid), e_id, 0) : (err(b, 46))) : (
              let disp = 0 - (vidx + 1) * 8 in
              let _vp = buf_u64(b, 128) in
              let _vo = 262144 + _vp in
              let b1 = sq(b, bslice_put_u32_le(b, _vo, 8751944 | ((disp & 255) << 24)) + bslice_put_u32_le(b, _vo + 4, ((disp >> 8) & 16777215) | 1342177280) + buf_set_u64(b, 128, _vp + 8)) in
              set_st(b1, e_id, 0)
            )))))
          )
        ) : (
          c == 34 ? emit_str_lit(b, p1 + 1, lim) : (
          c == 40 ? (
            let b1 = op_push(b, 2, 0, 0) in
            set_st(b1, p1 + 1, 1)
          ) : (
            c == 44 ? (
              let b1c = lex_finish_delimiter(b) in
              let top = buf_u64(b1c, 144) in
              (top > 0 && buf_byte(b1c, 212992 + (top - 1) * 8) == 5) ? (
                let vidx = bslice_get_u32_le(b1c, 212992 + (top - 1) * 8 + 4) in
                let _pd = buf_set_u64(b1c, 144, top - 1) in
                let b2 = op_push(lex_activate(emit_store_var(sq(b1c, _pd), vidx), vidx), 6, 0, vidx) in
                let vn_s = w22_gs_o32_backend_3631be_skip_ws(b2, p1 + 1, lim) in
                let vn_e = scan_ident_end(b2, vn_s, lim) in
                let nv = lex_reserve(b2, vn_s, vn_e - vn_s) in
                let eq_p = scan_until_char(b2, vn_e, lim, 61) in
                nv < 0 ? err(b2, 49) : (
                  let b3 = op_push(b2, 5, 0, nv) in
                  set_st(b3, eq_p + 1, 1)
                )
              ) : (
                let ct = buf_u64(b1c, 152) in
                let _inc = ct > 0 ? buf_set_u64(b1c, 229376 + (ct - 1) * 16 + 8, buf_u64(b1c, 229376 + (ct - 1) * 16 + 8) + 1) : 0 in
                sq(b1c, _inc + buf_set_u64(b1c, 176, p1 + 1) + buf_set_u64(b1c, 232, 1))
              )
            ) : (
              c == 41 ? (
                let _tl = buf_u64(b, 144) in
                let b1 = _tl <= 0 ? b : (
                  buf_byte(b, 212992 + (_tl - 1) * 8) == 2 ? sq(b, buf_set_u64(b, 144, _tl - 1)) : (
                    let _l1 = op_pop_lparen_step(sq(b, buf_set_u64(b, 224, 0)), 0) in
                    let _tl2 = buf_u64(_l1, 144) in
                    (buf_u64(_l1, 224) != 0 || _tl2 <= 0) ? _l1 : (
                      buf_byte(_l1, 212992 + (_tl2 - 1) * 8) == 2 ? sq(_l1, buf_set_u64(_l1, 144, _tl2 - 1)) : iterate(op_pop_lparen_step, _tl2 < 2048 ? _tl2 : 2048, _l1)
                    )
                  )
                ) in
                let top = buf_u64(b1, 144) in
                let was_call = bslice_get_u32_le(b1, 212992 + top * 8 + 4) == 1 ? 1 : 0 in
                let b2 = was_call == 1 ? (
                  let ct = buf_u64(b1, 152) in
                  let sid = buf_u64(b1, 229376 + (ct - 1) * 16) in
                  let nargs = buf_u64(b1, 229376 + (ct - 1) * 16 + 8) in
                  w22_gs_o32_backend_3631be_emit_call(sq(b1, buf_set_u64(b1, 152, ct - 1)), sid, nargs)
                ) : b1 in
                set_st(b2, p1 + 1, 0)
              ) : (
                // Two-char comparisons: == != <= >=
                (c == 61 && c1 == 61) ? push_binop(b, w22_gs_o32_backend_3631be_op_prec(61), 61, p1 + 2) : (
                (c == 33 && c1 == 61) ? push_binop(b, w22_gs_o32_backend_3631be_op_prec(33), 33, p1 + 2) : (
                (c == 60 && c1 == 60) ? push_binop(b, w22_gs_o32_backend_3631be_op_prec(83), 83, p1 + 2) : (
                (c == 62 && c1 == 62) ? push_binop(b, w22_gs_o32_backend_3631be_op_prec(82), 82, p1 + 2) : (
                (c == 60 && c1 == 61) ? push_binop(b, w22_gs_o32_backend_3631be_op_prec(76), 76, p1 + 2) : (
                (c == 62 && c1 == 61) ? push_binop(b, w22_gs_o32_backend_3631be_op_prec(71), 71, p1 + 2) : (
                (c == 38 && c1 == 38) ? push_binop(b, w22_gs_o32_backend_3631be_op_prec(65), 65, p1 + 2) : (
                (c == 124 && c1 == 124) ? push_binop(b, w22_gs_o32_backend_3631be_op_prec(79), 79, p1 + 2) : (
                c == 63 ? (
                  let b1 = flush_op0(b) in
                  let b2 = op_push(b1, 3, 0, 63) in
                  let b3 = emit_b6(b2, 88, 72, 133, 192, ((15) & 255) | (((132) & 255) << 8)) in
                  let pj = buf_u64(b3, 128) in
                  let b4 = emit_u32(b3, 0) in
                  let tt = buf_u64(b4, 344) in
                  sq(b4, buf_set_u64(b4, 258048 + tt * 8, pj) + buf_set_u64(b4, 344, tt + 1) + buf_set_u64(b4, 176, p1 + 1) + buf_set_u64(b4, 232, 1))
                ) : (
                c == 58 ? (
                  let b1c = lex_finish_delimiter(b) in
                  let top = buf_u64(b1c, 144) in
                  (top > 0 && buf_byte(b1c, 212992 + (top - 1) * 8) == 3) ? (
                    let _pd = buf_set_u64(b1c, 144, top - 1) in
                    let tt = buf_u64(b1c, 344) - 1 in
                    let p_else = buf_u64(b1c, 258048 + tt * 8) in
                    let b2 = op_push(sq(b1c, _pd), 4, 0, 58) in
                    let b3 = emit_u8(b2, 233) in
                    let p_end = buf_u64(b3, 128) in
                    let b4 = emit_u32(b3, 0) in
                    patch_rel32(sq(b4, buf_set_u64(b4, 258048 + tt * 8, p_end) + buf_set_u64(b4, 176, p1 + 1) + buf_set_u64(b4, 232, 1)), p_else, buf_u64(b4, 128))
                  ) : (err(b1c, 51))
                ) : (
                // Single-char operators: + - * / % & | ^ < >
                (c == 33 && c1 != 61 && buf_u64(b, 232) == 1) ? set_st(op_push(b, 1, w22_gs_o32_backend_3631be_op_prec(78), 78), p1 + 1, 1) : (
                (c == 43 || c == 45 || c == 42 || c == 47 || c == 37 || c == 38 || c == 124 || c == 94 || c == 60 || c == 62) ? (
                  (c == 45 && buf_u64(b, 232) == 1) ? (
                    let b1 = op_push(b, 1, w22_gs_o32_backend_3631be_op_prec(126), 126) in
                    set_st(b1, p1 + 1, 1)
                  ) : (
                    push_binop(b, w22_gs_o32_backend_3631be_op_prec(c), c, p1 + 1)
                  )
                ) : (err(b, 47)))))))))))))
              )
            )
          )
          )
        )
      )
    )
  );

/// Unrolls up to 16 expression compilation steps per iteration.
effect(mmap)
fn compile_expr_step16(b:int, i:int) -> int =
  (buf_u64(b, 72) != 0 || buf_u64(b, 176) >= buf_u64(b, 168)) ? b :
    iterate(compile_expr_step, 16, b);

// Compile expression slice [start..end) leaving result on top of x86-64 stack
/// Compiles an expression slice [start, end) leaving its value in rax.
effect(mmap)
fn compile_expr_range(b:int, start:int, end_p:int) -> int =
  let lim = end_p - start + 4 in
  let b0 = sq(b, buf_set_u64(b, 144, 0) + buf_set_u64(b, 152, 0) + buf_set_u64(b, 344, 0) + buf_set_u64(b, 176, start) + buf_set_u64(b, 168, end_p) + buf_set_u64(b, 232, 1)) in
  let c1 = lim < 4 ? lim : 4 in
  let b1 = iterate(compile_expr_step, c1, b0) in
  let b2 = (buf_u64(b1, 72) != 0 || buf_u64(b1, 176) >= end_p || lim <= 4) ? b1 : (
    let r2 = lim - 4 in
    let c2 = r2 < 4 ? r2 : 4 in
    let x2 = iterate(compile_expr_step, c2, b1) in
    (buf_u64(x2, 72) != 0 || buf_u64(x2, 176) >= end_p || r2 <= 4) ? x2 : (
      let r3 = r2 - 4 in
      let c3 = r3 < 8 ? r3 : 8 in
      let x3 = iterate(compile_expr_step, c3, x2) in
      (buf_u64(x3, 72) != 0 || buf_u64(x3, 176) >= end_p || r3 <= 8) ? x3 : (
        let r4 = r3 - 8 in
        let c4 = r4 < 16 ? r4 : 16 in
        let x4 = iterate(compile_expr_step, c4, x3) in
        (buf_u64(x4, 72) != 0 || buf_u64(x4, 176) >= end_p || r4 <= 16) ? x4 : (
          let r5 = r4 - 16 in
          let c5 = r5 < 32 ? r5 : 32 in
          let x5 = iterate(compile_expr_step, c5, x4) in
          (buf_u64(x5, 72) != 0 || buf_u64(x5, 176) >= end_p || r5 <= 32) ? x5 : (
            let r6 = r5 - 32 in
            let c6 = r6 < 64 ? r6 : 64 in
            let x6 = iterate(compile_expr_step, c6, x5) in
            (buf_u64(x6, 72) != 0 || buf_u64(x6, 176) >= end_p || r6 <= 64) ? x6 : (
              let r7 = r6 - 64 in
              let chunks = (r7 + 15) / 16 in
              iterate(compile_expr_step16, chunks, x6)
            )
          )
        )
      )
    )
  ) in
  let _ta = buf_u64(b2, 144) in
  _ta <= 0 ? b2 : iterate(op_pop_all_step, _ta < 2048 ? _ta : 2048, b2);

// Patch rel32 at patch_off to target_off: *(patch_off) = target_off - (patch_off + 4)
/// Patches a 32-bit PC-relative displacement at code offset pos.
effect(mmap)
fn patch_rel32(b:int, patch_off:int, target_off:int) -> int =
  sq(b, bslice_put_u32_le(b, 262144 + patch_off, target_off - (patch_off + 4)));

// Statement compiler step inside block body [b[240]..b[248]? wait: scalar 240=stmt_pos, 248=block_end]
/// Compiles one statement (let, if, return, or expression) in a block.
effect(mmap) fn compile_stmt_step(b:int, i:int) -> int =
  let p = buf_u64(b, 240) in
  let blim = buf_u64(b, 248) in
  let err = buf_u64(b, 72) in
  (err != 0 || p >= blim) ? b : (
    let p1 = w22_gs_o32_backend_3631be_skip_ws(b, p, blim) in
    p1 >= blim ? (b_wr64(b, 240, blim)) : (
      let c = buf_byte(b, 2621440 + p1) in
      // Closing brace '}' -> close top control-flow frame (if_then, if_else, or while)
      c == 125 ? (
        let ct = buf_u64(b, 216) in
        ct <= 0 ? (b_wr64(b, 240, p1 + 1)) : (
          let fo = 249856 + (ct - 1) * 16 in
          let kind = bslice_get_u32_le(b, fo) in
          let fp0 = bslice_get_u32_le(b, fo + 4) in
          let fp1 = bslice_get_u32_le(b, fo + 8) in
          let _pop = buf_set_u64(b, 216, ct - 1) in
          let b0 = sq(b, _pop) in
          // kind==3: while loop -> emit jmp rel32 fp0 (loop_start), patch fp1 (je_end) to cur
          kind == 3 ? (
            let b1 = emit_u8(b0, 233) in
            let jp = buf_u64(b1, 128) in
            let b2 = emit_u32(b1, fp0 - (jp + 4)) in
            let end_off = buf_u64(b2, 128) in
            let b3 = patch_rel32(b2, fp1, end_off) in
            b_wr64(b3, 240, p1 + 1)
          ) : (
          // kind==2: if_else -> patch fp0 (jmp_end) to cur
          kind == 2 ? (
            let b1 = patch_rel32(b0, fp0, buf_u64(b0, 128)) in
            b_wr64(b1, 240, p1 + 1)
          ) : (
          // kind==1: if_then -> check if followed by `else {`
          let p2 = w22_gs_o32_backend_3631be_skip_ws(b0, p1 + 1, blim) in
          let e_kw = scan_ident_end(b0, p2, blim) in
          let is_el = is_kw4(b0, p2, e_kw - p2, ((101) & 255) | (((108) & 255) << 8) | (((115) & 255) << 16) | (((101) & 255) << 24)) in
          is_el == 1 ? (
            let p_ob = w22_gs_o32_backend_3631be_skip_ws(b0, e_kw, blim) in
            let b1 = emit_u8(b0, 233) in
            let jmp_p = buf_u64(b1, 128) in
            let b2 = emit_u32(b1, 0) in
            let else_off = buf_u64(b2, 128) in
            let b3 = patch_rel32(b2, fp0, else_off) in
            let ct2 = buf_u64(b3, 216) in
            let fo2 = 249856 + ct2 * 16 in
            sq(b3, bslice_put_u32_le(b3, fo2, 2) + bslice_put_u32_le(b3, fo2 + 4, jmp_p) + buf_set_u64(b3, 216, ct2 + 1) + buf_set_u64(b3, 240, p_ob + 1))
          ) : (
            let b1 = patch_rel32(b0, fp0, buf_u64(b0, 128)) in
            b_wr64(b1, 240, p1 + 1)
          )))
        )
      ) : (
        ((c >= 97 && c <= 122) || (c >= 65 && c <= 90) || c == 95) ? (
          let e_id = scan_ident_end(b, p1, blim) in
          let idlen = e_id - p1 in
          // `let <var> = <expr>;`
          is_kw3(b, p1, idlen, 108, 101, 116) == 1 ? (
            let pv0 = w22_gs_o32_backend_3631be_skip_ws(b, e_id, blim) in
            let ev0 = scan_ident_end(b, pv0, blim) in
            let pv = is_kw3(b, pv0, ev0 - pv0, 109, 117, 116) == 1 ? w22_gs_o32_backend_3631be_skip_ws(b, ev0, blim) : pv0 in
            let ev = scan_ident_end(b, pv, blim) in
            let vidx = add_var(b, pv, ev - pv) in
            let peq = scan_until_char(b, ev, blim, 61) in
            let psc = scan_block_semi(b, peq + 1, blim) in
            (vidx < 0 || peq >= blim || psc >= blim) ? (err(b, 51)) : (
              let b1 = compile_expr_range(b, peq + 1, psc) in
              let b2 = emit_store_block_var(b1,vidx) in
              b_wr64(b2, 240, psc + 1)
            )
          ) : (
          // `return <expr>;`
          is_kw6(b, p1, idlen, ((114) & 255) | (((101) & 255) << 8) | (((116) & 255) << 16) | (((117) & 255) << 24), ((114) & 255) | (((110) & 255) << 8)) == 1 ? (
            let psc = scan_block_semi(b, e_id, blim) in
            psc >= blim ? (err(b, 52)) : (
              let b1 = compile_expr_range(b, e_id, psc) in
              // pop rax; mov rsp, rbp; pop rbp; ret
              let b2 = emit_b6(b1, 88, 72, 137, 236, ((93) & 255) | (((195) & 255) << 8)) in
              b_wr64(b2, 240, psc + 1)
            )
          ) : (
          // `if (<cond>) {`
          is_kw2(b, p1, idlen, 105, 102) == 1 ? (
            let po = w22_gs_o32_backend_3631be_skip_ws(b, e_id, blim) in
            let has_p = (po < blim && buf_byte(b, 2621440 + po) == 40) ? 1 : 0 in
            let pc = has_p == 1 ? match_paren(b, po, blim) : scan_until_char(b, po, blim, 123) in
            let pob = has_p == 1 ? w22_gs_o32_backend_3631be_skip_ws(b, pc + 1, blim) : pc in
            let b1 = compile_expr_range(b, has_p == 1 ? po + 1 : po, pc) in
            // pop rax (58); test rax, rax (48 85 C0); je rel32 (0F 84 00 00 00 00)
            let b2 = emit_b6(b1, 88, 72, 133, 192, ((15) & 255) | (((132) & 255) << 8)) in
            let je_p = buf_u64(b2, 128) in
            let b3 = emit_u32(b2, 0) in
            let ct = buf_u64(b3, 216) in
            let fo = 249856 + ct * 16 in
            sq(b3, bslice_put_u32_le(b3, fo, 1) + bslice_put_u32_le(b3, fo + 4, je_p) + buf_set_u64(b3, 216, ct + 1) + buf_set_u64(b3, 240, pob + 1))
          ) : (
          // `while (<cond>) {`
          is_kw5(b, p1, idlen, ((119) & 255) | (((104) & 255) << 8) | (((105) & 255) << 16) | (((108) & 255) << 24), 101) == 1 ? (
            let po = w22_gs_o32_backend_3631be_skip_ws(b, e_id, blim) in
            let has_p = (po < blim && buf_byte(b, 2621440 + po) == 40) ? 1 : 0 in
            let pc = has_p == 1 ? match_paren(b, po, blim) : scan_until_char(b, po, blim, 123) in
            let pob = has_p == 1 ? w22_gs_o32_backend_3631be_skip_ws(b, pc + 1, blim) : pc in
            let loop_start = buf_u64(b, 128) in
            let b1 = compile_expr_range(b, has_p == 1 ? po + 1 : po, pc) in
            // pop rax; test rax, rax; je rel32
            let b2 = emit_b6(b1, 88, 72, 133, 192, ((15) & 255) | (((132) & 255) << 8)) in
            let je_p = buf_u64(b2, 128) in
            let b3 = emit_u32(b2, 0) in
            let ct = buf_u64(b3, 216) in
            let fo = 249856 + ct * 16 in
            sq(b3, bslice_put_u32_le(b3, fo, 3) + bslice_put_u32_le(b3, fo + 4, loop_start) + bslice_put_u32_le(b3, fo + 8, je_p) + buf_set_u64(b3, 216, ct + 1) + buf_set_u64(b3, 240, pob + 1))
          ) : (
          // Call statement `<fn>(...);` OR Assignment `<var> = <expr>;`
          let peq = w22_gs_o32_backend_3631be_skip_ws(b, e_id, blim) in
          (peq < blim && buf_byte(b, 2621440 + peq) == 40) ? (
            let psc = scan_block_semi(b, peq + 1, blim) in
            psc >= blim ? (err(b, 54)) : (
              let b1 = compile_expr_range(b, p1, psc) in
              let b2 = emit_u8(b1, 88) in
              b_wr64(b2, 240, psc + 1)
            )
          ) : (
            let vidx = lookup_var(b, p1, idlen) in
            let psc = scan_block_semi(b, peq + 1, blim) in
            (vidx < 0 || peq >= blim || buf_byte(b, 2621440 + peq) != 61 || psc >= blim) ? (err(b, 53)) : (
              let b1 = compile_expr_range(b, peq + 1, psc) in
              let b2 = emit_store_block_var(b1,vidx) in
              b_wr64(b2, 240, psc + 1)
            )
          )))))
        ) : (b_wr64(b, 240, p1 + 1))
      )
    )
  );

/// Builds the output .sym symbol table file path.
effect(mmap)
fn build_sym_path(b:int, sid:int) -> int =
  let slen = buf_u64(b, 104) in
  let b1 = memcpy_buf(b, 5120, 4608, slen) in
  let _h =
    buf_set_byte(b1, 5120 + slen + 0, 47) + buf_set_byte(b1, 5120 + slen + 1, 115) +
    buf_set_byte(b1, 5120 + slen + 2, 121) + buf_set_byte(b1, 5120 + slen + 3, 109) +
    buf_set_byte(b1, 5120 + slen + 4, 95) in
  let p1 = _h != 999999999 ? append_dec(b1, 5120 + slen + 5, sid) : 5120 in
  let _t =
    (buf_set_u64(b1, p1, 1852400174) & 0) in
  let _len = buf_set_u64(b1, 224, p1 + 4 - 5120) in
  sq(b1, (_t + _len));

/// Builds the output manifest file path.
effect(mmap)
fn build_manifest_path(b:int) -> int =
  let slen = buf_u64(b, 104) in
  let b1 = memcpy_buf(b, 5120, 4608, slen) in
  let _t =
    (buf_set_u64(b1, 5120 + slen, 8315164890018966831) & 0) +
    (buf_set_u64(b1, 5120 + slen + 8, 215611289204) & 0) in
  sq(b1, _t);

/// Zero-initializes one slot of the stdin parameter frame.
effect(mmap)
fn zero_stdin_slot_step(b:int, i:int) -> int =
  // mov qword ptr [rbp - 256 + i*8], 0  (48 C7 85 <disp32> 00 00 00 00)
  emit_u32(emit_u32(emit_b3(b, 72, 199, 133), (0 - 256) + i * 8), 0);

/// Copies one parsed stdin argument into the entry frame.
effect(mmap)
fn copy_stdin_param_step(b:int, i:int) -> int =
  // mov rax, [rbp - 256 + i*8] (48 8B 85 <disp32>); mov [rbp - (i+1)*8], rax (48 89 85 <disp32>)
  let b1 = emit_u32(emit_b3(b, 72, 139, 133), (0 - 256) + i * 8) in
  emit_u32(emit_b3(b1, 72, 137, 133), 0 - (i + 1) * 8);

/// Emits the fail-closed early exit path for empty stdin input.
effect(mmap)
fn emit_stdin_empty_exit(b:int, nparams:int) -> int =
  // cmp edx, nparams*8 (81 FA <imm32>)
  let b1 = emit_u32(emit_u8(emit_u8(b, 129), 250), nparams * 8) in
  // jne +12 (75 0C); mov eax, 231 (B8 E7 00 00 00); mov edi, 2 (BF 02 00 00 00); syscall (0F 05)
  let b2 = emit_b6(b1, 117, 12, 184, 231, ((0) & 255) | (((0) & 255) << 8)) in
  let b3 = emit_b4(b2, 0, 191, 2, 0) in
  emit_b4(b3, 0, 0, 15, 5);

/// Emits the stdin frame ABI setup prologue for CLI binaries.
effect(mmap)
fn emit_stdin_frame_abi(b:int, nparams:int, fail_empty:int) -> int =
  let b0 = iterate(zero_stdin_slot_step, nparams, b) in
  // lea rsi, [rbp - 256] (48 8D B5 00 FF FF FF)
  let b1 = emit_u32(emit_b3(b0, 72, 141, 181), 0 - 256) in
  // mov edx, nparams * 8 (BA <imm32>)
  let b2 = emit_u32(emit_u8(b1, 186), nparams * 8) in
  // .loop: xor eax,eax (31 C0); xor edi,edi (31 FF); syscall (0F 05); test rax,rax (48 85 C0); jle +8 (7E 08)
  let b3 = emit_b5(emit_b6(b2, 49, 192, 49, 255, ((15) & 255) | (((5) & 255) << 8)), 72, 133, 192, 126, 8) in
  // add rsi,rax (48 01 C6); sub rdx,rax (48 29 C2); jg -19 (7F ED)
  let b4 = emit_b4(emit_b4(b3, 72, 1, 198, 72), 41, 194, 127, 237) in
  let b5 = fail_empty == 1 ? emit_stdin_empty_exit(b4, nparams) : b4 in
  iterate(copy_stdin_param_step, nparams, b5);

/// Emits a little-endian 64-bit immediate value into output code.
effect(mmap)
fn emit_q(b:int, v:int) -> int =
  let pos = buf_u64(b, 128) in
  sq(b, buf_set_u64(b, 262144 + pos, v) + buf_set_u64(b, 128, pos + 8));

/// Emits the region-mode entry prologue for main.
effect(mmap)
fn emit_region_main_prologue(b:int) -> int =
  emit_q(emit_q(emit_q(emit_q(emit_q(emit_q(emit_q(emit_q(emit_q(emit_q(emit_q(emit_q(emit_q(emit_q(emit_q(emit_q(emit_q(emit_q(emit_q(emit_q(emit_q(emit_q(emit_q(emit_q(b, 4031104840), 9598991174984), 5189571734340120832), 5243880225011318917), -1126591186434276823), -323898492573743800), 197890643933069312), 995224453120), -1819092653857831665), -4972201515474008060), 9774937543802883), -271534456832), 10689254082047), 898961279308599040), 65223029759673023), 5195053112587386880), -8264632483530123123), -2123081161939033300), -58054003444760248), 5190537935879406863), 3597672149231912449), 7154265416867073225), 5245291178668100932), -550132633147031041);

/// Emits the scalar-frame epilogue returning rax.
effect(mmap)
fn emit_scalar_frame_epilogue(b:int) -> int =
  emit_q(emit_q(emit_q(emit_q(b, -1834856208339566145), 483785116223674), -8554376175419457536), -8029759185023181332);

/// Emits the region-mode exit epilogue for main.
effect(mmap)
fn emit_region_main_epilogue(b:int) -> int =
  emit_q(emit_q(emit_q(emit_q(emit_q(emit_q(emit_q(emit_q(emit_q(emit_q(b, -548441567794739112), 4128896174493830478), -8556334596654006815), -1230676770986881724), -4519113146737194676), -4683743612436479262), -8842812306359320575), 2974845262683995840), -1402509818641023038), -8029759185026497699);

/// Emits code spilling one register parameter into its frame slot.
effect(mmap)
fn save_param_step(b:int, i:int) -> int =
  let disp = (256 - (i + 1) * 8) & 255 in
  let d32 = 0 - (i + 1) * 8 in
  i == 0 ? emit_b4(b, 72, 137, 125, disp) : (
  i == 1 ? emit_b4(b, 72, 137, 117, disp) : (
  i == 2 ? emit_b4(b, 72, 137, 85, disp) : (
  i == 3 ? emit_b4(b, 72, 137, 77, disp) : (
  i == 4 ? emit_b4(b, 76, 137, 69, disp) : (
  i == 5 ? emit_b4(b, 76, 137, 77, disp) : (
  i < o32_max_params() ? emit_u32(emit_b3(emit_b4(b, 72, 139, 69, 16 + (i - 6) * 8), 72, 137, 133), d32) : b
  ))))));

/// Appends one call-site relocation entry to the relocation table.
effect(mmap)
fn append_reloc_step(b:int, i:int) -> int =
  let roff = bslice_get_u32_le(b, 327680 + i * 8) in
  let rtid = bslice_get_u32_le(b, 327680 + i * 8 + 4) in
  let mp = buf_u64(b, 112) in
  let _s1 = buf_set_byte(b, 393216 + mp, 32) in
  let p1 = _s1 != 999999999 ? append_dec(b, 393216 + mp + 1, roff) : (393216 + mp + 1) in
  let _s2 = buf_set_byte(b, p1, 32) in
  let p2 = _s2 != 999999999 ? append_dec(b, p1 + 1, rtid) : (p1 + 1) in
  b_wr64(b, 112, p2 - 393216);


// Per-module binary slab helpers (arena >= 720000):
//   720000=n_mods, 720008=cur_mod, 720016=slab_payload_len, 720024=slabs_man_len, 720032=slab_nfns
//   720896..721919: mod_end[0..127] (u64)
//   786432..983039: active module slab buffer (16 B hdr + payload)
//   983040..1048575: slabs.o32 manifest buffer (64 KB)
/// Builds the file path for a module .gso32 object slab.
effect(mmap)
fn build_slab_path(b:int, mid:int) -> int =
  let slen = buf_u64(b, 104) in
  let b1 = memcpy_buf(b, 5120, 4608, slen) in
  let _m = buf_set_byte(b1, 5120 + slen + 0, 47) + buf_set_byte(b1, 5120 + slen + 1, 109) in
  let p1 = _m != 999999999 ? append_dec(b1, 5120 + slen + 2, mid) : (5120 + slen + 2) in
  let _t =
    buf_set_byte(b1, p1 + 0, 46) + buf_set_byte(b1, p1 + 1, 111) + buf_set_byte(b1, p1 + 2, 51) +
    (buf_set_u64(b1, p1 + 3, 29490) & 0) in
  let _ln = buf_set_u64(b1, 224, p1 + 5 - 5120) in
  sq(b1, (_t + _ln));

/// Builds the file path for the slabs manifest.
effect(mmap)
fn build_slabs_man_path(b:int) -> int =
  let slen = buf_u64(b, 104) in
  let b1 = memcpy_buf(b, 5120, 4608, slen) in
  let _t =
    (buf_set_u64(b1, 5120 + slen, 8011467653517177647) & 0) +
    (buf_set_u64(b1, 5120 + slen + 8, 12851) & 0) in
  sq(b1, _t);

/// Flushes accumulated code and relocations for the current module slab.
effect(mmap, openat, write, close)
fn flush_mod_slab(b:int, mid:int) -> int =
  let nf = buf_u64(b, 720032) in
  let plen = buf_u64(b, 720016) in
  (mid < 0 || nf <= 0) ? b : (
    let _h =
      buf_set_byte(b, 786432 + 0, 71) + buf_set_byte(b, 786432 + 1, 83) +
      buf_set_byte(b, 786432 + 2, 51) + buf_set_byte(b, 786432 + 3, 83) +
      bslice_put_u32_le(b, 786432 + 4, 1) +
      bslice_put_u32_le(b, 786432 + 8, nf) +
      bslice_put_u32_le(b, 786432 + 12, plen) in
    let b1 = build_slab_path(sq(b, _h), mid) in
    let sp_len = buf_u64(b1, 224) in
    let _w = w22_gs_o32_backend_3631be_write_nofollow(b1, 5120, 786432, 16 + plen, 420) in
    let sm = buf_u64(b1, 720024) in
    let b2 = _w >= 0 ? memcpy_buf(b1, 983040 + sm, 5120, sp_len) : b1 in
    let _up = _w >= 0 ? (buf_set_byte(b2, 983040 + sm + sp_len, 10) + buf_set_u64(b2, 720024, sm + sp_len + 1)) : 0 in
    let _rs = buf_set_u64(b2, 720016, 0) + buf_set_u64(b2, 720032, 0) in
    sq(b2, (_up + _rs))
  );

/// Scans one entry in the loaded modules table for a matching id.
effect(mmap)
fn find_mod_step(b:int, i:int) -> int =
  let rel = buf_u64(b, 720040) in
  let found = buf_u64(b, 720048) in
  found >= 0 ? b : (
    rel < buf_u64(b, 720896 + i * 8) ? (b_wr64(b, 720048, i)) : b
  );

/// Records a compiled function entry in its module slab.
effect(mmap, openat, write, close)
fn append_fn_to_slab(b:int, body_off:int, sid:int, code_len:int, n_rel:int) -> int =
  let rel = body_off in
  let n_mods = buf_u64(b, 720000) in
  let cur_mod0 = buf_u64(b, 720008) in
  let fast_ok = (cur_mod0 >= 0 && cur_mod0 < n_mods && rel < buf_u64(b, 720896 + cur_mod0 * 8) && (cur_mod0 == 0 || rel >= buf_u64(b, 720896 + (cur_mod0 - 1) * 8))) ? 1 : 0 in
  let bf = fast_ok == 1 ? b : (
    iterate(find_mod_step, n_mods, sq(b, buf_set_u64(b, 720040, rel) + buf_set_u64(b, 720048, -1)))
  ) in
  let fmod = fast_ok == 1 ? cur_mod0 : buf_u64(bf, 720048) in
  let tmod = fmod < 0 ? 0 : fmod in
  let cur_mod = cur_mod0 in
  let b1 = (cur_mod >= 0 && tmod != cur_mod) ? flush_mod_slab(bf, cur_mod) : bf in
  let _sm = buf_set_u64(b1, 720008, tmod) in
  let plen = buf_u64(b1, 720016) in
  let need = 12 + code_len + n_rel * 8 in
  (plen + need > 196000) ? b1 : (
    let dst = 786432 + 16 + plen in
    let _hdr = bslice_put_u32_le(b1, dst, sid) + bslice_put_u32_le(b1, dst + 4, code_len) + bslice_put_u32_le(b1, dst + 8, n_rel) in
    let b2 = (_sm + _hdr) != 999999999 ? memcpy_buf(b1, dst + 12, 262144, code_len) : b1 in
    let b3 = n_rel > 0 ? memcpy_buf(b2, dst + 12 + code_len, 327680, n_rel * 8) : b2 in
    sq(b3, buf_set_u64(b3, 720016, plen + need) + buf_set_u64(b3, 720032, buf_u64(b3, 720032) + 1))
  );

/// Compiles one function body and emits its x86_64 code into the slab.
effect(mmap, openat, write, close)
fn emit_fn_step(b:int, fn_idx:int) -> int =
  buf_u64(b, 72) != 0 ? b : (
    let ent = 2097152 + fn_idx * 128 in
    let sid = bslice_get_u32_le(b, ent + 0) in
    let nparams = bslice_get_u32_le(b, ent + 12) in
    let body_off = bslice_get_u32_le(b, ent + 16) in
    let body_len = bslice_get_u32_le(b, ent + 20) in
    let is_blk = bslice_get_u32_le(b, ent + 72) in
    let has_eff = bslice_get_u32_le(b, ent + 80) in
    let is_region_main = (sid == 0 && nparams == 1 && bslice_get_u32_le(b, ent + 76) == 1) ? 1 : 0 in
    let _rst =
      buf_set_u64(b, 120, fn_idx) +
      buf_set_u64(b, 128, 0) +
      buf_set_u64(b, 136, 0) +
      buf_set_u64(b, 144, 0) +
      buf_set_u64(b, 152, 0) +
      buf_set_u64(b, 184, nparams) +
      buf_set_u64(b, 216, 0) +
      buf_set_u64(b, 3825984, 0) +
      buf_set_u64(b, 3825992, buf_u64(b, 3825992) + 1) in
    let bv = iterate(init_param_var_step, nparams, sq(b, _rst)) in
    // Prologue: push rbp; mov rbp, rsp; sub rsp, 8704 (1024 local/param slots + 512 B stack-arg scratch, 16-byte aligned)
    let b1 = emit_u32(emit_b3(emit_b4(bv, 85, 72, 137, 229), 72, 129, 236), o32_frame_bytes()) in
    let b2 = is_region_main == 1 ? emit_region_main_prologue(b1) : ((sid == 0 && nparams > 0 && nparams <= 16 && has_eff == 0) ? emit_stdin_frame_abi(b1, nparams, 1) : iterate(save_param_step, nparams, b1)) in
    let b5 = is_blk == 1 ? (
      let b3 = iterate(compile_stmt_step, body_len + 4, sq(b2, buf_set_u64(b2, 240, body_off) + buf_set_u64(b2, 248, body_off + body_len))) in
      // Fallback epilogue (return 0 if control reaches end without explicit return)
      emit_b4(emit_b4(b3, 49, 192, 72, 137), 236, 93, 195, 144)
    ) : (
      let b3 = compile_expr_range(b2, body_off, body_off + body_len) in
      // Epilogue: region_main writes i32[] to stdout & returns 0; pure scalar main writes <q to stdout; effectful main returns rax as exit code
      is_region_main == 1 ? emit_region_main_epilogue(b3) : ((sid == 0 && nparams > 0 && nparams <= 16 && has_eff == 0) ? emit_scalar_frame_epilogue(b3) : emit_b6(b3, 88, 72, 137, 236, ((93) & 255) | (((195) & 255) << 8)))
    ) in
    buf_u64(b5, 72) != 0 ? b5 : (
      let code_len = buf_u64(b5, 128) in
      let n_rel = buf_u64(b5, 136) in
      let b6 = build_sym_path(b5, sid) in
      let path_len = buf_u64(b6, 224) in
      let wrc = w22_gs_o32_backend_3631be_write_nofollow(b6, 5120, 262144, code_len, 420) in
      wrc < 0 ? (err(b6, 48)) : (
        let b6s = append_fn_to_slab(b6, body_off, sid, code_len, n_rel) in
        let b6p = build_sym_path(b6s, sid) in
        let mp = buf_u64(b6p, 112) in
        let p1 = append_dec(b6p, 393216 + mp, sid) in
        let _s1 = buf_set_byte(b6p, p1, 32) in
        let b7 = _s1 != 999999999 ? memcpy_buf(b6p, p1 + 1, 5120, path_len) : b6p in
        let p2 = p1 + 1 + path_len in
        let _s2 = buf_set_byte(b7, p2, 32) in
        let p3 = _s2 != 999999999 ? append_dec(b7, p2 + 1, n_rel) : (p2 + 1) in
        let b8 = iterate(append_reloc_step, n_rel, sq(b7, buf_set_u64(b7, 112, p3 - 393216))) in
        let mp2 = buf_u64(b8, 112) in
        let _nl = buf_set_byte(b8, 393216 + mp2, 10) +
                  buf_set_u64(b8, 112, mp2 + 1) +
                  buf_set_u64(b8, 80, buf_u64(b8, 80) + n_rel) +
                  buf_set_u64(b8, 88, buf_u64(b8, 88) + code_len) in
        sq(b8, _nl)
      )
    )
  );

/// Emits one function in deterministic module/symbol order.
effect(mmap, openat, write, close)
fn emit_fn_ordered_step(b:int, i:int) -> int =
  let main_idx = buf_u64(b, 208) in
  let idx = main_idx < 0 ? i : (i == 0 ? main_idx : (i <= main_idx ? i - 1 : i)) in
  emit_fn_step(b, idx);

/// Checks whether a module path refers to a top-level repo directory.
effect(mmap)
fn imp_is_top_dir(b:int, off:int, plen:int) -> int =
  let rem = plen - off in
  (rem >= 4 && buf_byte(b, 5632 + off) == 115 && buf_byte(b, 5632 + off + 1) == 116 && buf_byte(b, 5632 + off + 2) == 100 && buf_byte(b, 5632 + off + 3) == 47) ? 1 :
  (rem >= 9 && buf_u64(b, 5632 + off) == 8315171517136730213 && buf_u64(b, 5632 + off + 1) == 3419188058521428344) ? 1 :
  (rem >= 6 && buf_byte(b, 5632 + off) == 116 && buf_byte(b, 5632 + off + 1) == 111 && buf_byte(b, 5632 + off + 2) == 111 && buf_byte(b, 5632 + off + 3) == 108 && buf_byte(b, 5632 + off + 4) == 115 && buf_byte(b, 5632 + off + 5) == 47) ? 1 :
  (rem >= 6 && buf_byte(b, 5632 + off) == 116 && buf_byte(b, 5632 + off + 1) == 101 && buf_byte(b, 5632 + off + 2) == 115 && buf_byte(b, 5632 + off + 3) == 116 && buf_byte(b, 5632 + off + 4) == 115 && buf_byte(b, 5632 + off + 5) == 47) ? 1 :
  (rem >= 5 && buf_byte(b, 5632 + off) == 97 && buf_byte(b, 5632 + off + 1) == 112 && buf_byte(b, 5632 + off + 2) == 112 && buf_byte(b, 5632 + off + 3) == 115 && buf_byte(b, 5632 + off + 4) == 47) ? 1 :
  (rem >= 12 && buf_u64(b, 5632 + off) == 8386109769549901417 && buf_u64(b, 5632 + off + 4) == 3417791665935577703) ? 1 : 0;

/// Walks upward one path component looking for the repository root.
effect(mmap)
fn imp_find_root_step(b:int, j:int) -> int =
  let found = buf_u64(b, 3802240) in
  found > 0 ? b : (
    let plen = buf_u64(b, 3802232) in
    j >= plen ? b : (
      let at_seg = (j > 0 && buf_byte(b, 5632 + j - 1) == 47) ? 1 : 0 in
      (at_seg == 1 && imp_is_top_dir(b, j, plen) == 1) ? (
        let bc = memcpy_buf(b, 3802248, 5632, j) in
        b_wr64(bc, 3802240, j)
      ) : b
    )
  );

/// Initializes the repository root buffer for import resolution.
effect(mmap)
fn imp_seed_root(b:int, plen:int) -> int =
  let _s = buf_set_u64(b, 3802232, plen) + buf_set_u64(b, 3802240, 0) in
  iterate(imp_find_root_step, plen > 460 ? 460 : plen, sq(b, _s));

/// Loads one imported .gs module file into the module table.
effect(mmap)
fn load_mod_step(b:int, i:int) -> int =
  let err = buf_u64(b, 72) in
  err != 0 ? b : (
    let b1 = w22_gs_o32_backend_3631be_copy_argv_z(b, 3 + i, 5632, 480) in
    let plen = bslice_cstr_len(b1 + 5632, 480) in
    let b1r0 = i == 0 ? imp_seed_root(b1, plen) : b1 in
    let b1r = i == 0 ? imp_save_entry_dir(b1r0) : b1r0 in
    let mh = imp_hash_buf(b1r, 5632, plen) in
    let n_seen = buf_u64(b1r, 3801208) in
    let _sh = n_seen < 128 ? (buf_set_u64(b1r, 3801216 + n_seen * 8, mh) + buf_set_u64(b1r, 3801208, n_seen + 1)) : 0 in
    let cur = buf_u64(b1r, 56) in
    let avail = 1048576 - cur in
    avail <= 0 ? (err(b1r, 49)) : (
      let n = w22_gs_o32_backend_3631be_read_nofollow(sq(b1r, _sh), 5632, 2621440 + cur, avail) in
      n <= 0 ? (err(b1r, 50)) : (
        let end_off = cur + n + 1 in
        sq(b1r, buf_set_byte(b1r, 2621440 + cur + n, 10) + buf_set_u64(b1r, 56, end_off) + buf_set_u64(b1r, 720896 + i * 8, end_off))
      )
    )
  );

/// Prints the compilation summary line after emitting object slabs.
effect(mmap, write, clock_gettime)
fn print_emit_summary(b:int, nfns:int, nrel:int, nbytes:int, t0:int) -> int =
  let t1 = w22_gs_o32_backend_3631be_now_us(b) in
  let dt = t1 >= t0 ? (t1 - t0) : 0 in
  let _w0 = sys_write(1, "O32_EMIT fns=", 13) in
  let p1 = append_dec(b, 3000, nfns) in
  let _w1 = sys_write(sq(1, _w0), b + 3000, p1 - 3000) in
  let _w2 = sys_write(sq(1, _w1), " relocs=", 8) in
  let p2 = append_dec(b, 3000, nrel) in
  let _w3 = sys_write(sq(1, _w2), b + 3000, p2 - 3000) in
  let _w4 = sys_write(sq(1, _w3), " bytes=", 7) in
  let p3 = append_dec(b, 3000, nbytes) in
  let _w5 = sys_write(sq(1, _w4), b + 3000, p3 - 3000) in
  let _w6 = sys_write(sq(1, _w5), " emit_us=", 9) in
  let p4 = append_dec(b, 3000, dt) in
  let _w7 = sys_write(sq(1, _w6), b + 3000, p4 - 3000) in
  sq(0, sys_write(sq(1, _w7), "\n", 1));


// Persistent content-addressed emit cache (.o32c) in free arena tail:
//   3669952..3669999 : hash scratch (+0=base_off, +8=h, +16=c, +24=n_tail_base, +32=h_src, +40=c_src)
//   3670016..3801151 : .o32c record buffer (64 B hdr + <=131072 B manifest.o32)
/// Mixes a 64-bit word into the CAS source hash state.
effect(mmap)
fn cas_mix_h(h:int, w:int) -> int =
  (h ^ w) * 1099511628211;

/// Mixes a single byte into the CAS source hash state.
effect(mmap)
fn cas_mix_c(c:int, w:int) -> int =
  ((c * 1315423911) + w + 1) ^ ((c >> 17) & 140737488355327);

/// Hashes one 8-byte chunk of source data for the CAS key.
effect(mmap)
fn cas_hash_q_step(b:int, i:int) -> int =
  let base_off = buf_u64(b, 3669952) in
  let h = buf_u64(b, 3669960) in
  let c = buf_u64(b, 3669968) in
  let w = buf_u64(b, base_off + i * 8) in
  sq(b, buf_set_u64(b, 3669960, cas_mix_h(h, w)) + buf_set_u64(b, 3669968, cas_mix_c(c, w)));

/// Hashes one trailing byte of source data for the CAS key.
effect(mmap)
fn cas_hash_b_step(b:int, i:int) -> int =
  let base_off = buf_u64(b, 3669976) in
  let h = buf_u64(b, 3669960) in
  let c = buf_u64(b, 3669968) in
  let w = buf_byte(b, base_off + i) in
  sq(b, buf_set_u64(b, 3669960, cas_mix_h(h, w)) + buf_set_u64(b, 3669968, cas_mix_c(c, w)));

/// Hashes a byte range [pos, end) into the CAS source key.
effect(mmap)
fn cas_hash_range(b:int, off:int, nbytes:int) -> int =
  let nq = nbytes >> 3 in
  let nb = nbytes & 7 in
  let b1 = nq > 0 ? iterate(cas_hash_q_step, nq, sq(b, buf_set_u64(b, 3669952, off))) : b in
  nb > 0 ? iterate(cas_hash_b_step, nb, sq(b1, buf_set_u64(b1, 3669976, off + (nq << 3)))) : b1;

/// Includes one loaded module buffer in the composite CAS key.
effect(mmap)
fn cas_hash_mod_step(b:int, i:int) -> int =
  let h = buf_u64(b, 3669960) in
  let c = buf_u64(b, 3669968) in
  let me = buf_u64(b, 720896 + i * 8) in
  sq(b, buf_set_u64(b, 3669960, cas_mix_h(h, me)) + buf_set_u64(b, 3669968, cas_mix_c(c, me)));

/// Computes the composite content-addressed key across entry and deps.
effect(mmap)
fn cas_compute_src_key(b:int, n_mods:int, src_len:int) -> int =
  let h0 = cas_mix_h(cas_mix_h(1127363407, n_mods), src_len) in
  let c0 = cas_mix_c(cas_mix_c(1, n_mods), src_len) in
  let b1 = sq(b, buf_set_u64(b, 3669960, h0) + buf_set_u64(b, 3669968, c0)) in
  let b2 = n_mods > 0 ? iterate(cas_hash_mod_step, n_mods, b1) : b1 in
  let b3 = src_len > 0 ? cas_hash_range(b2, 2621440, src_len) : b2 in
  sq(b3, buf_set_u64(b3, 3669984, buf_u64(b3, 3669960)) + buf_set_u64(b3, 3669992, buf_u64(b3, 3669968)));

/// Formats one nibble of the CAS key as lowercase hexadecimal.
effect(mmap)
fn cas_hex_step(b:int, i:int) -> int =
  let dst = buf_u64(b, 3669952) in
  let v = buf_u64(b, 3669960) in
  let nib = (v >> (60 - i * 4)) & 15 in
  let ch = nib < 10 ? (48 + nib) : (87 + nib) in
  sq(b, sb(b, dst + i, ch));

/// Builds the cache file path for a given CAS key.
effect(mmap)
fn build_cas_path(b:int, h_src:int) -> int =
  let clen = buf_u64(b, 96) in
  let b1 = memcpy_buf(b, 5120, 4096, clen) in
  let _p =
    buf_set_byte(b1, 5120 + clen + 0, 47) +
    buf_set_byte(b1, 5120 + clen + 1, 99) +
    buf_set_byte(b1, 5120 + clen + 2, 95) +
    buf_set_u64(b1, 3669952, 5120 + clen + 3) +
    buf_set_u64(b1, 3669960, h_src) in
  let b2 = iterate(cas_hex_step, 16, sq(b1, _p)) in
  let _t =
    (buf_set_u64(b2, 5120 + clen + 19, 426043993902) & 0) in
  sq(b2, _t);

/// Records a CAS cache lookup/store verification marker.
effect(mmap)
fn cas_record_chk(b:int, man_len:int) -> int =
  let b1 = sq(b, buf_set_u64(b, 3669960, 1127363407) + buf_set_u64(b, 3669968, 1)) in
  let b2 = cas_hash_range(b1, 3670016, 56) in
  let b3 = man_len > 0 ? cas_hash_range(b2, 3670080, man_len) : b2 in
  buf_u64(b3, 3669960) ^ buf_u64(b3, 3669968);

/// Compiler cache record epoch: frame stores, call ABI, lexical visibility, fn trivia, decimal padding, header body markers, effect opener trivia, quoted import spacing, block brace line-comment scanning, long line-comment continuation, block statement semicolon trivia, predicate parenthesis comment scanning, operator binding ranks, bounded horizontal trivia continuation, and bounded LF and mixed-trivia continuation changed.
/// Old records are misses, not executable output of the corrected backend.
fn o32_cas_format_epoch() -> int = 16;

/// Attempts to reuse a cached object slab bundle on exact CAS key match.
effect(mmap, openat, read, write, close)
fn cas_try_hit(b:int, h_src:int, c_src:int) -> int =
  let b1 = build_cas_path(b, h_src) in
  let rd = w22_gs_o32_backend_3631be_read_nofollow(b1, 5120, 3670016, 131136) in
  rd < 64 ? 0 : (
    let magic = bslice_get_u32_le(b1, 3670016) in
    let ver = bslice_get_u32_le(b1, 3670020) in
    let sh = buf_u64(b1, 3670024) in
    let sc = buf_u64(b1, 3670032) in
    let man_len = buf_u64(b1, 3670064) in
    let stored_chk = buf_u64(b1, 3670072) in
    (magic != 1127363407 || ver != o32_cas_format_epoch() || sh != h_src || sc != c_src || man_len < 0 || man_len > 131072 || (64 + man_len) != rd) ? 0 : (
      let got_chk = cas_record_chk(b1, man_len) in
      got_chk != stored_chk ? 0 : (
        let b2 = man_len > 0 ? memcpy_buf(b1, 393216, 3670080, man_len) : b1 in
        let b3 = build_manifest_path(b2) in
        let wrm = w22_gs_o32_backend_3631be_write_nofollow(b3, 5120, 393216, man_len, 420) in
        wrm < 0 ? 0 : 1
      )
    )
  );

/// Stores compiled object slab outputs into the CAS cache directory.
effect(mmap, openat, write, close)
fn cas_store(b:int, h_src:int, c_src:int, nr_pair:int, nbytes:int, man_len:int) -> int =
  let nfns = nr_pair >> 32 in
  let nrel = nr_pair & 4294967295 in
  (man_len < 0 || man_len > 131072) ? 0 : (
    let _h =
      bslice_put_u32_le(b, 3670016, 1127363407) +
      bslice_put_u32_le(b, 3670020, o32_cas_format_epoch()) +
      buf_set_u64(b, 3670024, h_src) +
      buf_set_u64(b, 3670032, c_src) +
      buf_set_u64(b, 3670040, nfns) +
      buf_set_u64(b, 3670048, nrel) +
      buf_set_u64(b, 3670056, nbytes) +
      buf_set_u64(b, 3670064, man_len) in
    let b1 = man_len > 0 ? memcpy_buf(sq(b, _h), 3670080, 393216, man_len) : sq(b, _h) in
    let chk = cas_record_chk(b1, man_len) in
    let b2 = build_cas_path(sq(b1, buf_set_u64(b1, 3670072, chk)), h_src) in
    let _w = w22_gs_o32_backend_3631be_write_nofollow(b2, 5120, 3670016, 64 + man_len, 420) in
    _w >= 0 ? 1 : 0
  );

/// Prints the emit summary annotated with CAS hit/miss status.
effect(mmap, write, clock_gettime)
fn print_emit_summary_cas(b:int, nfns:int, nrel:int, nbytes:int, t0:int, is_hit:int) -> int =
  let t1 = w22_gs_o32_backend_3631be_now_us(b) in
  let dt = t1 >= t0 ? (t1 - t0) : 0 in
  let _w0 = sys_write(1, "O32_EMIT fns=", 13) in
  let p1 = append_dec(b, 3000, nfns) in
  let _w1 = sys_write(sq(1, _w0), b + 3000, p1 - 3000) in
  let _w2 = sys_write(sq(1, _w1), " relocs=", 8) in
  let p2 = append_dec(b, 3000, nrel) in
  let _w3 = sys_write(sq(1, _w2), b + 3000, p2 - 3000) in
  let _w4 = sys_write(sq(1, _w3), " bytes=", 7) in
  let p3 = append_dec(b, 3000, nbytes) in
  let _w5 = sys_write(sq(1, _w4), b + 3000, p3 - 3000) in
  let _w6 = sys_write(sq(1, _w5), " emit_us=", 9) in
  let p4 = append_dec(b, 3000, dt) in
  let _w7 = sys_write(sq(1, _w6), b + 3000, p4 - 3000) in
  let _w8 = is_hit == 1 ? sys_write(sq(1, _w7), " cache=hit\n", 11) : sys_write(sq(1, _w7), " cache=miss\n", 12) in
  sq(0, _w8);

// Transitive import closure (arena >= 3801200):
//   3801200=imp_scan_pos, 3801208=imp_n_seen, 3801216..3802239=imp_seen_hashes[128]
/// Computes a fast hash over a module path buffer.
effect(mmap)
fn imp_hash_buf(b:int, off:int, n:int) -> int =
  let _s = buf_set_u64(b, 3669960, 1469598103934665603) + buf_set_u64(b, 3669968, 2862933555777941757) in
  let b1 = cas_hash_range(sq(b, _s), off, n) in
  buf_u64(b1, 3669960);

/// Checks one entry of the seen-imports table for a hash match.
effect(mmap)
fn imp_seen_has_step(b:int, i:int) -> int =
  let h = buf_u64(b, 3801192) in
  buf_u64(b, 3801216 + i * 8) == h ? b_wr64(b, 3801184, 1) : b;

/// Returns 1 if an import path hash has already been processed.
effect(mmap)
fn imp_seen_has(b:int, h:int) -> int =
  let n = buf_u64(b, 3801208) in
  let _s = buf_set_u64(b, 3801192, h) + buf_set_u64(b, 3801184, 0) in
  let b1 = iterate(imp_seen_has_step, n, sq(b, _s)) in
  buf_u64(b1, 3801184);

/// Skips one whitespace byte while scanning import directives.
effect(mmap)
fn imp_skip_ws_step(b:int, i:int) -> int =
  let p = buf_u64(b, 3801160) in
  let lim = buf_u64(b, 3801168) in
  p >= lim ? b : (
    let c = buf_byte(b, 2621440 + p) in
    (c == 32 || c == 9) ? b_wr64(b, 3801160, p + 1) : b
  );

/// Advances past spaces and tabs in a module directive line.
effect(mmap)
fn imp_skip_ws(b:int, p:int, lim:int) -> int =
  let b1 = iterate(imp_skip_ws_step, 16, sq(b, buf_set_u64(b, 3801160, p) + buf_set_u64(b, 3801168, lim))) in
  buf_u64(b1, 3801160);

/// Skips one byte until end-of-line in import scanning.
effect(mmap)
fn imp_skip_eol_step(b:int, i:int) -> int =
  let p = buf_u64(b, 3801160) in
  let lim = buf_u64(b, 3801168) in
  let done = buf_u64(b, 3801152) in
  (done != 0 || p >= lim) ? b : (
    (p + 8 <= lim && swar_has_byte(buf_u64(b, 2621440 + p), 723401728380766730) == 0) ? b_wr64(b, 3801160, p + 8) : (
      buf_byte(b, 2621440 + p) == 10 ? sq(b, buf_set_u64(b, 3801160, p + 1) + buf_set_u64(b, 3801152, 1)) : b_wr64(b, 3801160, p + 1)
    )
  );

/// Advances to the next line offset after scanning a directive.
effect(mmap)
fn imp_skip_eol(b:int, p:int, lim:int) -> int =
  let rem = lim - p in
  let step_n = rem > 256 ? 256 : (rem + 1) in
  let b0 = sq(b, buf_set_u64(b, 3801160, p) + buf_set_u64(b, 3801168, lim) + buf_set_u64(b, 3801152, 0)) in
  let b1 = iterate(imp_skip_eol_step, step_n > 32 ? 32 : step_n, b0) in
  (buf_u64(b1, 3801152) != 0 || buf_u64(b1, 3801160) >= lim || step_n <= 32) ? buf_u64(b1, 3801160) : (
    let r2 = step_n - 32 in
    let b2 = iterate(imp_skip_eol_step, r2 > 96 ? 96 : r2, b1) in
    (buf_u64(b2, 3801152) != 0 || buf_u64(b2, 3801160) >= lim || r2 <= 96) ? buf_u64(b2, 3801160) :
      buf_u64(iterate(imp_skip_eol_step, r2 - 96, b2), 3801160)
  );

/// Copies one character of an imported module path token.
effect(mmap)
fn imp_copy_tok_step(b:int, i:int) -> int =
  let p = buf_u64(b, 3801160) in
  let lim = buf_u64(b, 3801168) in
  let dst = buf_u64(b, 3801176) in
  let done = buf_u64(b, 3801152) in
  (done != 0 || p >= lim || dst >= 470) ? b : (
    let c = buf_byte(b, 2621440 + p) in
    (c == 34 || c == 59 || c == 32 || c == 9 || c == 13 || c == 10) ? b_wr64(b, 3801152, 1) : (
      sq(b, sb(b, 5632 + dst, c) + buf_set_u64(b, 3801160, p + 1) + buf_set_u64(b, 3801176, dst + 1))
    )
  );

/// Confirms a nonempty closed quoted token with the existing bounded token scanner.
effect(mmap) fn imp_gap_closed_quote(b:int, opener:int, lim:int) -> int =
  let _s = buf_set_u64(b, 3801160, opener + 1) + buf_set_u64(b, 3801168, lim) +
           buf_set_u64(b, 3801176, 0) + buf_set_u64(b, 3801152, 0) in
  let bt = iterate(imp_copy_tok_step, 470, sq(b, _s)) in
  let end = buf_u64(bt, 3801160) in
  (buf_u64(bt, 3801176) > 0 && end < lim) ? (buf_byte(bt, 2621440 + end) == 34 ? 1 : 0) : 0;

/// Checks whether the current line starts with an import keyword.
effect(mmap)
fn imp_match_kw(b:int, p:int, lim:int) -> int =
  p + 7 > lim ? 0 : (
  buf_byte(b, 2621440 + p) != 105 ? 0 : (
  buf_byte(b, 2621440 + p + 1) != 109 ? 0 : (
  buf_byte(b, 2621440 + p + 2) != 112 ? 0 : (
  buf_byte(b, 2621440 + p + 3) != 111 ? 0 : (
  buf_byte(b, 2621440 + p + 4) != 114 ? 0 : (
  buf_byte(b, 2621440 + p + 5) != 116 ? 0 : (
  (buf_byte(b, 2621440 + p + 6) == 32 || buf_byte(b, 2621440 + p + 6) == 9) ? 1 : 0)))))));

/// Checks whether an import path targets std/slice.gs.
effect(mmap)
fn imp_is_std_slice(b:int, plen:int) -> int =
  plen != 12 ? 0 : (
  buf_byte(b, 5632) != 115 ? 0 : (
  buf_byte(b, 5633) != 116 ? 0 : (
  buf_byte(b, 5634) != 100 ? 0 : (
  buf_byte(b, 5635) != 47 ? 0 : (
  buf_byte(b, 5636) != 115 ? 0 : (
  buf_byte(b, 5637) != 108 ? 0 : (
  buf_byte(b, 5638) != 105 ? 0 : (
  buf_byte(b, 5639) != 99 ? 0 : (
  buf_byte(b, 5640) != 101 ? 0 : (
  buf_byte(b, 5641) != 46 ? 0 : (
  buf_byte(b, 5642) != 103 ? 0 : (
  buf_byte(b, 5643) != 115 ? 0 : 1))))))))))));

/// Scans backward one byte looking for the last '/' in a path.
effect(mmap)
fn imp_dir_scan_step(b:int, i:int) -> int =
  let c = buf_byte(b, 5632 + i) in
  c == 47 ? b_wr64(b, 3803504, i + 1) : b;

/// Extracts and saves the directory prefix of the entry source file.
effect(mmap)
fn imp_save_entry_dir(b:int) -> int =
  let plen = bslice_cstr_len(b + 5632, 480) in
  let b0 = b_wr64(b, 3803504, 0) in
  let b1 = plen > 0 ? iterate(imp_dir_scan_step, plen, b0) : b0 in
  let dlen = buf_u64(b1, 3803504) in
  dlen > 0 ? memcpy_buf(b1, 3803512, 5632, dlen) : b1;

/// Builds a sibling module path relative to the entry directory.
effect(mmap)
fn imp_build_sib_path(b:int, dlen:int, flen:int) -> int =
  let b1 = memcpy_buf(b, 3804024, 3803512, dlen) in
  let b2 = memcpy_buf(b1, 3804024 + dlen, 5632, flen) in
  sq(b2, buf_set_byte(b2, 3804024 + dlen + flen, 0));

/// Appends a newly resolved module entry to the load queue.
effect(mmap, openat, read, close)
fn imp_append_loaded(b:int, h:int, n_seen:int, n_mods:int, cur:int, n:int) -> int =
  let end_off = cur + n + 1 in
  sq(b,
    buf_set_u64(b, 3801216 + n_seen * 8, h) +
    buf_set_u64(b, 3801208, n_seen + 1) +
    buf_set_byte(b, 2621440 + cur + n, 10) +
    buf_set_u64(b, 56, end_off) +
    buf_set_u64(b, 720896 + n_mods * 8, end_off) +
    buf_set_u64(b, 720000, n_mods + 1));

/// Attempts to resolve an import relative to the entry file directory.
effect(mmap, openat, read, close)
fn auto_imp_try_sib(b:int, flen:int, n_seen:int, n_mods:int, cur:int, avail:int) -> int =
  let dlen = buf_u64(b, 3803504) in
  (dlen <= 0 || dlen + flen >= 470) ? b_wr64(b, 72, 1) : (
    let bp = imp_build_sib_path(b, dlen, flen) in
    let h = imp_hash_buf(bp, 3804024, dlen + flen) in
    imp_seen_has(bp, h) == 1 ? bp : (
      let n = w22_gs_o32_backend_3631be_read_nofollow(bp, 3804024, 2621440 + cur, avail) in
      n <= 0 ? b_wr64(bp, 72, 1) : imp_append_loaded(bp, h, n_seen, n_mods, cur, n)
    )
  );

/// Attempts to load an auto-discovered module from candidate paths.
effect(mmap, openat, read, close)
fn auto_imp_try_load(b:int, plen:int) -> int =
  let has_ext = (plen >= 3 && buf_byte(b, 5632 + plen - 3) == 46 && buf_byte(b, 5632 + plen - 2) == 103 && buf_byte(b, 5632 + plen - 1) == 115) ? 1 : 0 in
  let flen = has_ext == 1 ? plen : (plen + 3) in
  let _ex = has_ext == 1 ? buf_set_byte(b, 5632 + plen, 0) : ((buf_set_u64(b, 5632 + plen, 7563054) & 0)) in
  let b1 = sq(b, _ex) in
  (imp_is_std_slice(b1, flen) < 0) ? b1 : (
    let h = imp_hash_buf(b1, 5632, flen) in
    let n_seen = buf_u64(b1, 3801208) in
    let n_mods = buf_u64(b1, 720000) in
    (imp_seen_has(b1, h) == 1 || n_seen >= 128 || n_mods >= 128) ? b1 : (
      let cur = buf_u64(b1, 56) in
      let avail = 1048576 - cur in
      avail <= 16 ? b1 : (
        let n0 = w22_gs_o32_backend_3631be_read_nofollow(b1, 5632, 2621440 + cur, avail) in
        let rlen = buf_u64(b1, 3802240) in
        let n = (n0 <= 0 && rlen > 0 && buf_byte(b1, 5632) != 47 && (rlen + flen) < 478) ? (
          let br = memcpy_buf(b1, 3802760, 3802248, rlen) in
          let br2 = memcpy_buf(br, 3802760 + rlen, 5632, flen + 1) in
          w22_gs_o32_backend_3631be_read_nofollow(br2, 3802760, 2621440 + cur, avail)
        ) : n0 in
        n > 0 ? imp_append_loaded(b1, h, n_seen, n_mods, cur, n) :
          auto_imp_try_sib(b1, flen, n_seen, n_mods, cur, avail)
      )
    )
  );

/// Scans one source line for automatic import directives.
effect(mmap, openat, read, close) fn auto_imp_line_step(b:int, i:int) -> int =
  let p0 = buf_u64(b, 3801200) in
  let lim = buf_u64(b, 56) in
  (p0 >= lim || buf_u64(b, 72) != 0) ? b : (
    let at_sol = (p0 == 0 || buf_byte(b, 2621440 + p0 - 1) == 10) ? 1 : 0 in
    let p1 = (at_sol == 1 && (buf_byte(b, 2621440 + p0) == 32 || buf_byte(b, 2621440 + p0) == 9)) ? imp_skip_ws(b, p0, lim) : p0 in
    let is_imp = at_sol == 1 ? imp_match_kw(b, p1, lim) : 0 in
    let p_next = imp_skip_eol(b, p0, lim) in
    is_imp == 0 ? b_wr64(b, 3801200, p_next) : (
      let p2_old = imp_skip_ws(b, p1 + 7, lim) in
      // Only a column-zero quoted import may consume the second 16-space gap window.
      // Keep the original cursor for indented, unquoted or beyond-bound spellings.
      let p2_more = (p1 == p0 && p2_old < lim) ? (
        let c = buf_byte(b, 2621440 + p2_old) in
        (c == 32 || c == 9) ? imp_skip_ws(b, p2_old, lim) : p2_old
      ) : p2_old in
      let p2 = (p2_more > p2_old && p2_more < lim) ? (
        buf_byte(b, 2621440 + p2_more) == 34 ? (imp_gap_closed_quote(b, p2_more, lim) == 1 ? p2_more : p2_old) : p2_old
      ) : p2_old in
      let p3a = (p2 < lim && buf_byte(b, 2621440 + p2) == 34) ? (p2 + 1) : p2 in
      let p3 = (p3a + 2 < lim && buf_byte(b, 2621440 + p3a) == 46 && buf_byte(b, 2621440 + p3a + 1) == 47) ? (p3a + 2) : p3a in
      let _s = buf_set_u64(b, 3801160, p3) + buf_set_u64(b, 3801168, lim) + buf_set_u64(b, 3801176, 0) + buf_set_u64(b, 3801152, 0) in
      let _bt1 = iterate(imp_copy_tok_step, 32, sq(b, _s)) in
      let _bt2 = (buf_u64(_bt1, 3801152) != 0 || buf_u64(_bt1, 3801160) >= lim || buf_u64(_bt1, 3801176) >= 470) ? _bt1 : iterate(imp_copy_tok_step, 64, _bt1) in
      let bt = (buf_u64(_bt2, 3801152) != 0 || buf_u64(_bt2, 3801160) >= lim || buf_u64(_bt2, 3801176) >= 470) ? _bt2 : iterate(imp_copy_tok_step, 364, _bt2) in
      let plen = buf_u64(bt, 3801176) in
      let bl = plen > 0 ? auto_imp_try_load(bt, plen) : bt in
      b_wr64(bl, 3801200, p_next)
    )
  );

/// Recursively resolves automatic module imports for the entry file.
effect(mmap, openat, read, close)
fn auto_imp_resolve(b:int) -> int =
  let _s = buf_set_u64(b, 3801200, 0) in
  let b1 = iterate(auto_imp_line_step, 64, sq(b, _s)) in
  let b2 = buf_u64(b1, 3801200) >= buf_u64(b1, 56) ? b1 : iterate(auto_imp_line_step, 192, b1) in
  let b3 = buf_u64(b2, 3801200) >= buf_u64(b2, 56) ? b2 : iterate(auto_imp_line_step, 768, b2) in
  let b4 = buf_u64(b3, 3801200) >= buf_u64(b3, 56) ? b3 : iterate(auto_imp_line_step, 3072, b3) in
  buf_u64(b4, 3801200) >= buf_u64(b4, 56) ? b4 : iterate(auto_imp_line_step, 12288, b4);

/// Implements the emit subcommand compiling .gs sources into .gso32 slabs.
effect(mmap, openat, mkdir, read, write, close, clock_gettime, exit)
fn cmd_emit(b:int, n_mods:int, is_lib:int) -> int =
  let t0 = w22_gs_o32_backend_3631be_now_us(b) in
  let b0 = b_wr64(b, 160, t0) in
  let cdir_len = bslice_cstr_len(b0 + 4096, 480) in
  let _mk1 = sys_mkdir(b0 + 4096, 493) in
  let b1 = memcpy_buf(b0, 4608, 4096, cdir_len) in
  let _sc =
    (buf_set_u64(b1, 4608 + cdir_len, 1667593007) & 0) in
  let _mk2 = _sc != 999999999 ? sys_mkdir(b1 + 4608, 493) : -1 in
  let sec_len = cdir_len + 4 in
  let _in =
    buf_set_u64(b1, 48, 0) + buf_set_u64(b1, 56, 0) + buf_set_u64(b1, 72, 0) +
    buf_set_u64(b1, 80, 0) + buf_set_u64(b1, 88, 0) + buf_set_u64(b1, 96, cdir_len) +
    buf_set_u64(b1, 104, sec_len) + buf_set_u64(b1, 112, 0) + buf_set_u64(b1, 208, -1) +
    buf_set_u64(b1, 720000, n_mods) + buf_set_u64(b1, 720008, -1) +
    buf_set_u64(b1, 720016, 0) + buf_set_u64(b1, 720024, 0) + buf_set_u64(b1, 720032, 0) +
    buf_set_u64(b1, 3801208, 0) + buf_set_u64(b1, 3802240, 0) + buf_set_u64(b1, 3803504, 0) in
  let b2l = (_mk1 + _mk2 + _in) != 999999999 ? iterate(load_mod_step, n_mods, b1) : b1 in
  let b2 = buf_u64(b2l, 72) == 0 ? auto_imp_resolve(b2l) : b2l in
  buf_u64(b2, 72) != 0 ? (
    sq(2, sys_write(1, "O32_EMIT_ERR=MOD_IO\n", 20))
  ) : (
    let eff_mods = buf_u64(b2, 720000) in
    let src_len = buf_u64(b2, 56) in
    let bh = cas_compute_src_key(b2, eff_mods, src_len) in
    let h_src = buf_u64(bh, 3669984) in
    let c_src = buf_u64(bh, 3669992) in
    let hit = is_lib == 0 ? cas_try_hit(bh, h_src, c_src) : 0 in
    hit == 1 ? (
      print_emit_summary_cas(bh, buf_u64(bh, 3670040), buf_u64(bh, 3670048), buf_u64(bh, 3670056), buf_u64(bh, 160), 1)
    ) : (
      let bp0 = sq(bh, buf_set_u64(bh, 176, 0) + buf_set_u64(bh, 168, src_len)) in
      let bp1 = iterate(parse_fns_step, 16, bp0) in
      let bp2 = buf_u64(bp1, 176) >= src_len ? bp1 : iterate(parse_fns_step, 48, bp1) in
      let bp3 = buf_u64(bp2, 176) >= src_len ? bp2 : iterate(parse_fns_step, 192, bp2) in
      let bp4 = buf_u64(bp3, 176) >= src_len ? bp3 : iterate(parse_fns_step, 512, bp3) in
      let bp5 = buf_u64(bp4, 176) >= src_len ? bp4 : iterate(parse_fns_step, 1024, bp4) in
      let b3 = buf_u64(bp5, 176) >= src_len ? bp5 : iterate(parse_fns_step, 2304, bp5) in
      let nfns = buf_u64(b3, 48) in
      let main_idx = buf_u64(b3, 208) in
      (buf_u64(b3,72) == 55) ? (
        sq(55,sys_write(1,"O32_EMIT_ERR=ARITY\n",19))
      ) :
      (nfns <= 0 || (is_lib == 0 && main_idx < 0)) ? (
        sq(3, sys_write(1, "O32_EMIT_ERR=NO_MAIN_OR_FNS\n", 28))
      ) : (
        let b3z = iterate(sym_zero_step, 256, b3) in
        let b4 = iterate(assign_sym_step, nfns, b3z) in
        let b5 = iterate(emit_fn_ordered_step, nfns, b4) in
        let err = buf_u64(b5, 72) in
        err != 0 ? (
          err == 55 ? sq(55,sys_write(1,"O32_EMIT_ERR=ARITY\n",19)) :
          err == 45 ? sq(45,sys_write(1,"O32_EMIT_ERR=UNRESOLVED\n",24)) :
            let _wc0 = sys_write(1, "O32_EMIT_ERR=CODEGEN ", 21) in
            let _wcp = append_dec(b5, 3000, err) in
            let _wc1 = sys_write(sq(1, _wc0), b5 + 3000, _wcp - 3000) in
            sq(err, sys_write(sq(1, _wc1), "\n", 1))
        ) : (
          let b5f = flush_mod_slab(b5, buf_u64(b5, 720008)) in
          let b5s = build_slabs_man_path(b5f) in
          let sm_len = buf_u64(b5s, 720024) in
          let _ws = sm_len > 0 ? w22_gs_o32_backend_3631be_write_nofollow(b5s, 5120, 983040, sm_len, 420) : 0 in
          let b6 = build_manifest_path(sq(b5s, _ws)) in
          let man_len = buf_u64(b6, 112) in
          let wrm = w22_gs_o32_backend_3631be_write_nofollow(b6, 5120, 393216, man_len, 420) in
          wrm < 0 ? (
            sq(4, sys_write(1, "O32_EMIT_ERR=MANIFEST_IO\n", 25))
          ) : (
            let _cs = is_lib == 0 ? cas_store(b6, h_src, c_src, ((nfns) << 32) | ((buf_u64(b6, 80)) & 4294967295), buf_u64(b6, 88), man_len) : 0 in
            print_emit_summary_cas(sq(b6, _cs), nfns, buf_u64(b6, 80), buf_u64(b6, 88), buf_u64(b6, 160), 0)
          )
        )
      )
    )
  );

/// Entry point for the pure-GS zero-libc GSO32 x86_64 backend CLI.
effect(mmap, openat, mkdir, read, write, close, clock_gettime, exit)
fn main() -> int =
  let b0 = sys_mmap_rw(4194304) in
  let argc = cli_argc() in
  argc < 4 ? (
    let _w = sys_write(1, "O32_BACKEND_USAGE emit <cache_dir> <mod1.gs> [mod2.gs ...]\n", 59) in
    sys_exit(sq(2, _w))
  ) : (
    let b1 = w22_gs_o32_backend_3631be_copy_argv_z(b0, 1, 2560, 32) in
    let is_emit = ((buf_u64(b1, 2560) & 1099511627775) == 1953066341) ? 1 : 0 in
    let is_lib = (buf_u64(b1, 2560) == 7091318030753951077 &&
                  buf_byte(b1, 2568) == 0) ? 1 : 0 in
    (is_emit == 1 || is_lib == 1) ? (
      let b2 = w22_gs_o32_backend_3631be_copy_argv_z(b1, 2, 4096, 480) in
      let n_mods = argc - 3 in
      sys_exit(cmd_emit(b2, n_mods > 128 ? 128 : n_mods, is_lib))
    ) : (
      let _w = sys_write(1, "O32_EMIT_ERR=BAD_CMD\n", 21) in
      sys_exit(sq(2, _w))
    )
  );
