// tools/gs-sugar/gs_sugar.gs
// GS Surface v1 (Wave 2): Pure-GS Zero-Libc Compile-Time Macro Transpiler
// Eliminates manual byte-array ASCII encoding and manual sys_write string lengths.
//
// Usage:
//   gs-sugar <input.gsx> <output.gs>
//
// Supported Surface Directives (expanded in a single O(N) pass):
//   @cstr(dst, "text")   -> buf_set_byte(dst, 0, ...) + ... + buf_set_byte(dst, N, 0)
//   @wstr(fd, "text")    -> sys_write(fd, "text", <exact_decoded_len>)
//
// Escape sequences handled accurately (\n, \t, \r, \0, \\, \").
// Exit codes: 0 = OK, 1 = bad args / io error

/// Writes a single byte into a buffer at the given offset.
effect(mmap) fn sg_sb(b:int, o:int, v:int) -> int = buf_set_byte(b, o, v & 255);
/// Loads an unsigned byte from a buffer at the given offset.
effect(mmap) fn sg_ub(b:int, o:int) -> int = buf_byte(b, o) & 255;

/// Reads a 64-bit integer in little-endian order.
effect(mmap) fn sg_get64(b:int, o:int) -> int =
  (sg_ub(b, o) | (sg_ub(b, o + 1) << 8) | (sg_ub(b, o + 2) << 16) | (sg_ub(b, o + 3) << 24) |
   (sg_ub(b, o + 4) << 32) | (sg_ub(b, o + 5) << 40) | (sg_ub(b, o + 6) << 48) | (sg_ub(b, o + 7) << 56));

/// Writes a 64-bit integer in little-endian order.
effect(mmap) fn sg_put64(b:int, o:int, v:int) -> int =
  let a = sg_sb(b, o, v) + sg_sb(b, o + 1, v >> 8) + sg_sb(b, o + 2, v >> 16) + sg_sb(b, o + 3, v >> 24) in
  let c = sg_sb(b, o + 4, v >> 32) + sg_sb(b, o + 5, v >> 40) + sg_sb(b, o + 6, v >> 48) + sg_sb(b, o + 7, v >> 56) in
  (a + c) & 0;

/// Appends a single output byte to the desugared source buffer.
effect(mmap) fn sg_em(out:int, pos:int, c:int) -> int =
  let u = sg_sb(out, pos, c) in pos + 1 + (u & 0);

/// Decodes a single backslash-escaped character byte.
effect(mmap) fn sg_esc_byte(c:int) -> int =
  c == 110 ? 10 :
  c == 116 ? 9 :
  c == 114 ? 13 :
  c == 48 ? 0 :
  c == 92 ? 92 :
  c == 34 ? 34 : c;

/// Extracts decimal digits of a u64 into scratch storage in reverse order.
effect(mmap) fn sg_emit_dec_rev(st:int, i:int, mem:int) -> int =
  let n = sg_get64(mem, 16) in
  let cnt = sg_get64(mem, 24) in
  (n == 0 && cnt > 0) ? st : (
    let d = n - ((n / 10) * 10) in
    let u0 = sg_sb(mem + 64, cnt, 48 + d) in
    let u1 = sg_put64(mem, 16, n / 10) in
    let u2 = sg_put64(mem, 24, cnt + 1) in
    st + ((u0 + u1 + u2 + i) & 0)
  );

/// Copies reversed decimal digits into the output buffer.
effect(mmap) fn sg_emit_dec_cpy(pos:int, i:int, mem:int) -> int =
  let cnt = sg_get64(mem, 24) in
  let out = sg_get64(mem, 8) in
  sg_em(out, pos, sg_ub(mem + 64, (cnt - 1) - i));

/// Formats an unsigned 64-bit integer as decimal ASCII into the output.
effect(mmap) fn sg_emit_u64(mem:int, out:int, pos:int, val:int) -> int =
  let u0 = sg_put64(mem, 8, out) in
  let u1 = sg_put64(mem, 16, val < 0 ? 0 : val) in
  let u2 = sg_put64(mem, 24, 0) in
  let r = iterate(sg_emit_dec_rev, 20, 0, mem + ((u0 + u1 + u2) & 0)) in
  let cnt = sg_get64(mem, 24) in
  iterate(sg_emit_dec_cpy, cnt, pos + (r & 0), mem);

/// Recursively scans for the next occurrence of a target character.
effect(mmap) fn sg_find_ch_step(res:int, j:int, ctx:int) -> int =
  res >= 0 ? res : (
    let inb = sg_get64(ctx, 0) in
    let pos = sg_get64(ctx, 8) in
    let ch = sg_get64(ctx, 16) in
    sg_ub(inb, pos + j) == ch ? (pos + j) : (0 - 1)
  );

/// Finds the first occurrence of a byte within a source range.
effect(mmap) fn sg_find_ch(mem:int, inb:int, start:int, lim:int, ch:int) -> int =
  let n = lim - start in
  n <= 0 ? (0 - 1) : (
    let ctx = mem + 128 in
    let u = sg_put64(ctx, 0, inb) + sg_put64(ctx, 8, start) + sg_put64(ctx, 16, ch) in
    iterate(sg_find_ch_step, n > 512 ? 512 : n, (0 - 1) + (u & 0), ctx)
  );

// Find closing '"' while skipping backslash escape sequences
/// Recursively searches for the closing double quote skipping escapes.
effect(mmap) fn sg_find_q2_step(st:int, j:int, ctx:int) -> int =
  let found = sg_get64(ctx, 24) in
  found >= 0 ? st : (
    let inb = sg_get64(ctx, 0) in
    let cur = sg_get64(ctx, 8) in
    let lim = sg_get64(ctx, 16) in
    cur >= lim ? st : (
      let c = sg_ub(inb, cur) in
      (c == 92 && cur + 1 < lim) ? (
        let u = sg_put64(ctx, 8, cur + 2) in st + ((u + j) & 0)
      ) : (
        c == 34 ? (
          let u = sg_put64(ctx, 24, cur) in st + ((u + j) & 0)
        ) : (
          let u = sg_put64(ctx, 8, cur + 1) in st + ((u + j) & 0)
        )
      )
    )
  );

/// Locates the matching closing quote of a string literal.
effect(mmap) fn sg_find_q2(mem:int, inb:int, start:int, lim:int) -> int =
  let n = lim - start in
  n <= 0 ? (0 - 1) : (
    let ctx = mem + 320 in
    let u = sg_put64(ctx, 0, inb) + sg_put64(ctx, 8, start) + sg_put64(ctx, 16, lim) + sg_put64(ctx, 24, 0 - 1) in
    let r = iterate(sg_find_q2_step, n > 1024 ? 1024 : n, u & 0, ctx) in
    sg_get64(ctx, 24) + (r & 0)
  );

// Decode raw string literal [s_s, s_e) into dst (mem + 2048), returning decoded byte length
/// Decodes one character or escape sequence from a string literal.
effect(mmap) fn sg_decode_step(st:int, j:int, ctx:int) -> int =
  let inb = sg_get64(ctx, 0) in
  let cur = sg_get64(ctx, 8) in
  let s_e = sg_get64(ctx, 16) in
  let dst = sg_get64(ctx, 24) in
  let dlen = sg_get64(ctx, 32) in
  (cur >= s_e || dlen >= 2040) ? st : (
    let c = sg_ub(inb, cur) in
    (c == 92 && cur + 1 < s_e) ? (
      let b = sg_esc_byte(sg_ub(inb, cur + 1)) in
      let u = sg_sb(dst, dlen, b) + sg_put64(ctx, 8, cur + 2) + sg_put64(ctx, 32, dlen + 1) in
      st + ((u + j) & 0)
    ) : (
      let u = sg_sb(dst, dlen, c) + sg_put64(ctx, 8, cur + 1) + sg_put64(ctx, 32, dlen + 1) in
      st + ((u + j) & 0)
    )
  );

/// Decodes a quoted string literal into raw bytes.
effect(mmap) fn sg_decode_str(mem:int, inb:int, s_s:int, s_e:int, dst:int) -> int =
  let n = s_e - s_s in
  n <= 0 ? 0 : (
    let ctx = mem + 384 in
    let u = sg_put64(ctx, 0, inb) + sg_put64(ctx, 8, s_s) + sg_put64(ctx, 16, s_e) +
            sg_put64(ctx, 24, dst) + sg_put64(ctx, 32, 0) in
    let r = iterate(sg_decode_step, n, u & 0, ctx) in
    sg_get64(ctx, 32) + (r & 0)
  );

/// Copies a source byte range into the output buffer recursively.
effect(mmap) fn sg_copy_span_step(op:int, j:int, ctx:int) -> int =
  let inb = sg_get64(ctx, 0) in
  let src = sg_get64(ctx, 8) in
  let out = sg_get64(ctx, 16) in
  sg_em(out, op, sg_ub(inb, src + j));

/// Copies a source span into the desugared output buffer.
effect(mmap) fn sg_copy_span(mem:int, inb:int, src:int, len:int, out:int, op:int) -> int =
  len <= 0 ? op : (
    let ctx = mem + 192 in
    let u = sg_put64(ctx, 0, inb) + sg_put64(ctx, 8, src) + sg_put64(ctx, 16, out) in
    iterate(sg_copy_span_step, len, op + (u & 0), ctx)
  );

// Emit "buf_set_byte("
/// Emits a buf_set_byte call sequence for a single literal byte.
effect(mmap) fn sg_emit_bsb(out:int, p:int) -> int =
  let p = sg_em(out, p, 98) in let p = sg_em(out, p, 117) in let p = sg_em(out, p, 102) in
  let p = sg_em(out, p, 95) in let p = sg_em(out, p, 115) in let p = sg_em(out, p, 101) in
  let p = sg_em(out, p, 116) in let p = sg_em(out, p, 95) in let p = sg_em(out, p, 98) in
  let p = sg_em(out, p, 121) in let p = sg_em(out, p, 116) in let p = sg_em(out, p, 101) in
  sg_em(out, p, 40);

// Emit "sys_write("
/// Emits a lowered string-write helper sequence.
effect(mmap) fn sg_emit_sw(out:int, p:int) -> int =
  let p = sg_em(out, p, 115) in let p = sg_em(out, p, 121) in let p = sg_em(out, p, 115) in
  let p = sg_em(out, p, 95) in let p = sg_em(out, p, 119) in let p = sg_em(out, p, 114) in
  let p = sg_em(out, p, 105) in let p = sg_em(out, p, 116) in let p = sg_em(out, p, 101) in
  sg_em(out, p, 40);

// Emit one byte assignment inside @cstr expansion from decoded buffer str_buf
/// Emits byte-write operations for each decoded C-string character.
effect(mmap) fn sg_cstr_byte_step(op:int, j:int, ctx:int) -> int =
  let mem = sg_get64(ctx, 0) in
  let inb = sg_get64(ctx, 8) in
  let out = sg_get64(ctx, 16) in
  let arg_s = sg_get64(ctx, 24) in
  let arg_l = sg_get64(ctx, 32) in
  let str_buf = sg_get64(ctx, 40) in
  let str_l = sg_get64(ctx, 48) in
  let byte_val = j == str_l ? 0 : sg_ub(str_buf, j) in
  let p = j > 0 ? (let p = sg_em(out, op, 32) in let p = sg_em(out, p, 43) in sg_em(out, p, 32)) : op in
  let p = sg_emit_bsb(out, p) in
  let p = sg_copy_span(mem, inb, arg_s, arg_l, out, p) in
  let p = sg_em(out, p, 44) in
  let p = sg_em(out, p, 32) in
  let p = sg_emit_u64(mem, out, p, j) in
  let p = sg_em(out, p, 44) in
  let p = sg_em(out, p, 32) in
  let p = sg_emit_u64(mem, out, p, byte_val) in
  sg_em(out, p, 41);

/// Expands a sugar string literal into explicit byte-store statements.
effect(mmap) fn sg_expand_cstr(mem:int, inb:int, out:int, op:int, arg_s:int, arg_l:int, str_buf:int, str_l:int) -> int =
  let ctx = mem + 256 in
  let u = sg_put64(ctx, 0, mem) + sg_put64(ctx, 8, inb) + sg_put64(ctx, 16, out) +
          sg_put64(ctx, 24, arg_s) + sg_put64(ctx, 32, arg_l) + sg_put64(ctx, 40, str_buf) + sg_put64(ctx, 48, str_l) in
  let p = sg_em(out, op, 40) in
  let p = iterate(sg_cstr_byte_step, str_l + 1, p + (u & 0), ctx) in
  sg_em(out, p, 41);

/// Trims trailing ASCII whitespace from a source slice.
effect(mmap) fn sg_trim_end(inb:int, s:int, e:int) -> int =
  (e > s && (sg_ub(inb, e - 1) == 32 || sg_ub(inb, e - 1) == 9)) ? (e - 1) : e;

/// Trims leading ASCII whitespace from a source slice.
effect(mmap) fn sg_trim_start(inb:int, s:int, e:int) -> int =
  (s < e && (sg_ub(inb, s) == 32 || sg_ub(inb, s) == 9)) ? (s + 1) : s;

/// Processes one line or token of input source during desugaring.
effect(mmap) fn sg_step(st:int, k:int, mem:int) -> int =
  // st is unused; cursor in mem[32], out_pos in mem[40], in_len in mem[48]
  let i = sg_get64(mem, 32) in
  let op = sg_get64(mem, 40) in
  let ilen = sg_get64(mem, 48) in
  i >= ilen ? st : (
    let inb = mem + 4096 in
    let out = mem + 1052672 in
    let dec = mem + 2048 in
    let c = sg_ub(inb, i) in
    // Check '@' (64) followed by "cstr(" or "wstr("
    let is_cstr = (c == 64 && i + 6 < ilen &&
      sg_ub(inb, i + 1) == 99 && sg_ub(inb, i + 2) == 115 && sg_ub(inb, i + 3) == 116 &&
      sg_ub(inb, i + 4) == 114 && sg_ub(inb, i + 5) == 40) ? 1 : 0 in
    let is_wstr = (c == 64 && i + 6 < ilen &&
      sg_ub(inb, i + 1) == 119 && sg_ub(inb, i + 2) == 115 && sg_ub(inb, i + 3) == 116 &&
      sg_ub(inb, i + 4) == 114 && sg_ub(inb, i + 5) == 40) ? 1 : 0 in
    (is_cstr == 0 && is_wstr == 0) ? (
      let op2 = sg_em(out, op, c) in
      let u = sg_put64(mem, 32, i + 1) + sg_put64(mem, 40, op2) in
      st + ((u + k) & 0)
    ) : (
      let comma = sg_find_ch(mem, inb, i + 6, ilen, 44) in
      let q1 = comma >= 0 ? sg_find_ch(mem, inb, comma + 1, ilen, 34) : (0 - 1) in
      let q2 = q1 >= 0 ? sg_find_q2(mem, inb, q1 + 1, ilen) : (0 - 1) in
      let rp = q2 >= 0 ? sg_find_ch(mem, inb, q2 + 1, ilen, 41) : (0 - 1) in
      rp < 0 ? (
        let op2 = sg_em(out, op, c) in
        let u = sg_put64(mem, 32, i + 1) + sg_put64(mem, 40, op2) in
        st + ((u + k) & 0)
      ) : (
        let a_s = sg_trim_start(inb, i + 6, comma) in
        let a_e = sg_trim_end(inb, a_s, comma) in
        let s_s = q1 + 1 in
        let dlen = sg_decode_str(mem, inb, s_s, q2, dec) in
        let op2 = is_cstr == 1 ?
          sg_expand_cstr(mem, inb, out, op, a_s, a_e - a_s, dec, dlen) :
          (
            let p = sg_emit_sw(out, op) in
            let p = sg_copy_span(mem, inb, a_s, a_e - a_s, out, p) in
            let p = sg_em(out, p, 44) in
            let p = sg_em(out, p, 32) in
            let p = sg_copy_span(mem, inb, q1, (q2 - q1) + 1, out, p) in
            let p = sg_em(out, p, 44) in
            let p = sg_em(out, p, 32) in
            let p = sg_emit_u64(mem, out, p, dlen) in
            sg_em(out, p, 41)
          ) in
        let u = sg_put64(mem, 32, rp + 1) + sg_put64(mem, 40, op2) in
        st + ((u + k) & 0)
      )
    )
  );

effect(mmap, fs_ro, fs_rw, read, write, close, exit_group)
/// Entry point for the gs-sugar syntax lowering tool.
fn main() -> int =
  let ac = cli_argc() in
  ac < 3 ? (
    let w = sys_write(2, "usage: gs-sugar <in.gsx> <out.gs>\n", 34) in
    sys_exit(1 + (w & 0))
  ) : (
    let mem = sys_mmap_rw(4194304) in
    let inb = mem + 4096 in
    let out = mem + 1052672 in
    let ifd = sys_openat(0 - 100, cli_argv_ptr(1), 131072, 0) in
    ifd < 0 ? sys_exit(1) : (
      let ilen = sys_read(ifd, inb, 1000000) in
      let icl = sys_close(ifd) in
      ilen < 0 ? sys_exit(1 + (icl & 0)) : (
        let u0 = sg_put64(mem, 32, 0) + sg_put64(mem, 40, 0) + sg_put64(mem, 48, ilen) in
        let r = iterate(sg_step, ilen + 1, u0 & 0, mem) in
        let olen = sg_get64(mem, 40) in
        // O_WRONLY|O_CREAT|O_TRUNC = 577, mode 0644 = 420
        let ofd = sys_openat(0 - 100, cli_argv_ptr(2), 131649, 420) in
        ofd < 0 ? sys_exit(1 + ((r + icl) & 0)) : (
          let wn = sys_write(ofd, out, olen) in
          let ocl = sys_close(ofd) in
          sys_exit(wn < 0 ? 1 : ((r + icl + ocl) & 0))
        )
      )
    )
  );
