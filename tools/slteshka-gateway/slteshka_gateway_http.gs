import "std/slice.gs"
import "std/sha256.gs"
// slteshka_gateway_http.gs — zero-libc pure-GS gateway (Java parity, multi-upstream, SIGTERM drain)
/// Reads a 32-bit little-endian unsigned integer from buffer `b` at offset `o`.
effect(mmap) fn gh_ub(b:int, o:int) -> int = buf_byte(b, o) & 255;
/// Writes byte v into buffer b at offset o.
effect(mmap) fn gh_sb(b:int, o:int, v:int) -> int = buf_set_byte(b, o, v & 255);
/// Reads a 32-bit little-endian integer from buffer b at offset o.
effect(mmap) fn gh_u32_le(b:int, o:int) -> int =
buf_byte(b, o) | (buf_byte(b, o + 1) << 8) | (buf_byte(b, o + 2) << 16) | (buf_byte(b, o + 3) << 24);
/// Reads a 32-bit big-endian unsigned integer from buffer `b` at offset `o`.
effect(mmap) fn gh_u32_be(b:int, o:int) -> int =
(buf_byte(b, o) << 24) | (buf_byte(b, o + 1) << 16) | (buf_byte(b, o + 2) << 8) | buf_byte(b, o + 3);
/// Writes a 32-bit little-endian integer `v` into buffer `b` at offset `o`.
effect(mmap) fn gh_p16_le(b:int, o:int, v:int) -> int = gh_sb(b, o, v) + gh_sb(b, o + 1, v >> 8);
/// Writes a 16-bit big-endian integer v into buffer b at offset o.
effect(mmap) fn gh_p16_be(b:int, o:int, v:int) -> int = gh_sb(b, o, v >> 8) + gh_sb(b, o + 1, v);
/// Writes a 32-bit little-endian integer v into buffer b at offset o.
effect(mmap) fn gh_p32_le(b:int, o:int, v:int) -> int =
gh_sb(b, o, v) + gh_sb(b, o + 1, v >> 8) + gh_sb(b, o + 2, v >> 16) + gh_sb(b, o + 3, v >> 24);
/// Writes a 32-bit big-endian integer `v` into buffer `b` at offset `o`.
effect(mmap) fn gh_p32_be(b:int, o:int, v:int) -> int =
gh_sb(b, o, v >> 24) + gh_sb(b, o + 1, v >> 16) + gh_sb(b, o + 2, v >> 8) + gh_sb(b, o + 3, v);
/// Masks integer `x` to an unsigned 32-bit value.
fn gh_u32(x:int) -> int = x & 4294967295;
/// Performs a 32-bit right rotation of `x` by `n` bits.
fn gh_rotr(x:int, n:int) -> int = gh_u32((gh_u32(x) >> n) | (gh_u32(x) << (32 - n)));
/// Returns 1 if ASCII byte `c` is a decimal digit (`0`–`9`).
/// Iteration step that copies byte `i` from `src` to `dst` via `cfg`.
effect(mmap) fn gh_zero_s(acc:int, i:int, dst:int) -> int = acc + (buf_set_byte(dst, i, 0) & 0);
/// Zero-fills n bytes starting at destination buffer dst.
effect(mmap) fn gh_zero(dst:int, n:int) -> int = iterate(gh_zero_s, n, 0, dst);
/// Copies one byte during gateway HTTP buffer copy iteration.
effect(mmap) fn gh_copy_s(acc:int, i:int, cfg:int) -> int =
let dst = buf_u64(cfg, 0) in
let src = buf_u64(cfg, 8) in
acc + (gh_sb(dst, i, buf_byte(src, i)) & 0);
/// Copies `n` bytes from `src` to `dst` using scratch config `cfg`.
effect(mmap) fn gh_copy(dst:int, src:int, n:int, cfg:int) -> int =
let _u = buf_set_u64(cfg, 0, dst) + buf_set_u64(cfg, 8, src) in
iterate(gh_copy_s, n, 0 + (_u & 0), cfg);
/// Iteration step accumulating XOR differences across 32 bytes for constant-time comparison.
effect(mmap) fn gh_ct_eq32_s(acc:int, i:int, cfg:int) -> int =
let a = buf_u64(cfg, 0) in
let b = buf_u64(cfg, 8) in
acc | (buf_byte(a, i) ^ buf_byte(b, i));
/// Compares two 32-byte buffers in constant time; returns 1 if equal.
effect(mmap) fn gh_ct_eq32(a:int, b:int, cfg:int) -> int =
let _u = buf_set_u64(cfg, 0, a) + buf_set_u64(cfg, 8, b) in
iterate(gh_ct_eq32_s, 32, 0 + (_u & 0), cfg) == 0 ? 1 : 0;
/// Decodes a single Base64url character to its 6-bit value, or -1 if invalid.
fn gh_b64u_val(c:int) -> int =
(c >= 65 && c <= 90) ? (c - 65) :
(c >= 97 && c <= 122) ? (c - 71) :
(c >= 48 && c <= 57) ? (c + 4) :
(c == 45) ? 62 :
(c == 95) ? 63 : (0 - 1);
/// Iteration step decoding one 4-character Base64url block into `dst`.
effect(mmap) fn gh_b64u_dec32_s(acc:int, i:int, cfg:int) -> int =
acc < 0 ? acc : (
let src = buf_u64(cfg, 0) in
let dst = buf_u64(cfg, 8) in
let q = i * 4 in
let o = i * 3 in
let v0 = gh_b64u_val(buf_byte(src, q)) in
let v1 = gh_b64u_val(buf_byte(src, q + 1)) in
let v2 = gh_b64u_val(buf_byte(src, q + 2)) in
let v3 = gh_b64u_val(buf_byte(src, q + 3)) in
(v0 < 0 || v1 < 0 || v2 < 0 || v3 < 0) ? (0 - 1) : (
let w = (v0 << 18) | (v1 << 12) | (v2 << 6) | v3 in
let _u = gh_sb(dst, o, w >> 16) + gh_sb(dst, o + 1, w >> 8) + gh_sb(dst, o + 2, w) in
acc + (_u & 0)
)
);
/// Decodes a 43-character Base64url string into 32 raw bytes in `dst`.
effect(mmap) fn gh_b64u_dec32(src:int, slen:int, dst:int, cfg:int) -> int =
slen != 43 ? (0 - 1) : (
let _u = buf_set_u64(cfg, 0, src) + buf_set_u64(cfg, 8, dst) in
let r = iterate(gh_b64u_dec32_s, 10, 0 + (_u & 0), cfg) in
r < 0 ? (0 - 1) : (
let v0 = gh_b64u_val(buf_byte(src, 40)) in
let v1 = gh_b64u_val(buf_byte(src, 41)) in
let v2 = gh_b64u_val(buf_byte(src, 42)) in
(v0 < 0 || v1 < 0 || v2 < 0) ? (0 - 1) : (
let w = (v0 << 12) | (v1 << 6) | v2 in
let _u2 = gh_sb(dst, 30, w >> 10) + gh_sb(dst, 31, w >> 2) in
32 + (_u2 & 0)
)
)
);
/// Returns the SHA-256 round constant `K[i]` for round index `i`.
fn gh_k(i:int) -> int = i < 32 ? std_sha256_k_lo(i) : std_sha256_k_hi(i);
/// Initializes the SHA-256 state words in `ctx`.
effect(mmap) fn gh_sha_init_s(ctx:int) -> int =
gh_p32_le(ctx, 0, 1779033703) + gh_p32_le(ctx, 4, 3144134277) +
gh_p32_le(ctx, 8, 1013904242) + gh_p32_le(ctx, 12, 2773480762) +
gh_p32_le(ctx, 16, 1359893119) + gh_p32_le(ctx, 20, 2600822924) +
gh_p32_le(ctx, 24, 528734635) + gh_p32_le(ctx, 28, 1541459225);
/// Iteration step loading 64-byte block words into the message schedule `w`.
effect(mmap) fn gh_sha_load_s(acc:int, i:int, cfg:int) -> int =
let blk = buf_u64(cfg, 0) in
let w = buf_u64(cfg, 8) in
acc + (gh_p32_le(w, i * 4, gh_u32_be(blk, i * 4)) & 0);
/// Iteration step expanding SHA-256 message schedule words 16..63.
effect(mmap) fn gh_sha_exp_s(acc:int, i:int, w:int) -> int =
let idx = i + 16 in
let w15 = gh_u32_le(w, (idx - 15) * 4) in
let w2 = gh_u32_le(w, (idx - 2) * 4) in
let s0 = gh_rotr(w15, 7) ^ gh_rotr(w15, 18) ^ (w15 >> 3) in
let s1 = gh_rotr(w2, 17) ^ gh_rotr(w2, 19) ^ (w2 >> 10) in
let val = gh_u32(gh_u32_le(w, (idx - 16) * 4) + s0 + gh_u32_le(w, (idx - 7) * 4) + s1) in
acc + (gh_p32_le(w, idx * 4, val) & 0);
/// Iteration step executing one SHA-256 compression round.
effect(mmap) fn gh_sha_rnd_s(acc:int, i:int, ctx:int) -> int =
let tv = ctx + 64 in
let w = ctx + 128 in
let a = gh_u32_le(tv, 0) in
let b = gh_u32_le(tv, 4) in
let c = gh_u32_le(tv, 8) in
let d = gh_u32_le(tv, 12) in
let e = gh_u32_le(tv, 16) in
let f = gh_u32_le(tv, 20) in
let g = gh_u32_le(tv, 24) in
let h = gh_u32_le(tv, 28) in
let S1 = gh_rotr(e, 6) ^ gh_rotr(e, 11) ^ gh_rotr(e, 25) in
let ch = (e & f) ^ ((gh_u32(4294967295 ^ e)) & g) in
let t1 = gh_u32(h + S1 + ch + gh_k(i) + gh_u32_le(w, i * 4)) in
let S0 = gh_rotr(a, 2) ^ gh_rotr(a, 13) ^ gh_rotr(a, 22) in
let maj = (a & b) ^ (a & c) ^ (b & c) in
let t2 = gh_u32(S0 + maj) in
let _u =
gh_p32_le(tv, 28, g) + gh_p32_le(tv, 24, f) + gh_p32_le(tv, 20, e) +
gh_p32_le(tv, 16, gh_u32(d + t1)) + gh_p32_le(tv, 12, c) + gh_p32_le(tv, 8, b) +
gh_p32_le(tv, 4, a) + gh_p32_le(tv, 0, gh_u32(t1 + t2)) in
acc + (_u & 0);
/// Iteration step adding working variables back into the SHA-256 digest state.
effect(mmap) fn gh_sha_acc_s(acc:int, i:int, ctx:int) -> int =
let tv = ctx + 64 in
let nv = gh_u32(gh_u32_le(ctx, i * 4) + gh_u32_le(tv, i * 4)) in
acc + (gh_p32_le(ctx, i * 4, nv) & 0);
/// Compresses one 64-byte block `blk` into SHA-256 state `ctx`.
effect(mmap) fn gh_sha_compress(ctx:int, blk:int, cfg:int) -> int =
let tv = ctx + 64 in
let w = ctx + 128 in
let _u0 = buf_set_u64(cfg, 0, blk) + buf_set_u64(cfg, 8, w) in
let _u1 = iterate(gh_sha_load_s, 16, 0 + (_u0 & 0), cfg) in
let _u2 = iterate(gh_sha_exp_s, 48, 0 + (_u1 & 0), w) in
let _u3 = gh_copy(tv, ctx, 32, cfg) in
let _u4 = iterate(gh_sha_rnd_s, 64, 0 + ((_u2 + _u3) & 0), ctx) in
iterate(gh_sha_acc_s, 8, 0 + (_u4 & 0), ctx);
/// Iteration step serializing SHA-256 state words to big-endian digest bytes.
effect(mmap) fn gh_sha_out_s(acc:int, i:int, cfg:int) -> int =
let ctx = buf_u64(cfg, 0) in
let out = buf_u64(cfg, 8) in
acc + (gh_p32_be(out, i * 4, gh_u32_le(ctx, i * 4)) & 0);
/// Iteration step compressing full 64-byte input blocks into `ctx`.
effect(mmap) fn gh_sha_blk_s(acc:int, i:int, cfg:int) -> int =
let ctx = buf_u64(cfg, 0) in
let src = buf_u64(cfg, 8) in
let scfg = buf_u64(cfg, 16) in
acc + (gh_sha_compress(ctx, src + i * 64, scfg) & 0);
/// Computes the SHA-256 digest of `src[0..slen]` into 32-byte buffer `out`.
effect(mmap) fn gh_sha256(src:int, slen:int, out:int, ctx:int, pad:int, cfg:int) -> int =
let _ui = gh_sha_init_s(ctx) in
let nfull = slen / 64 in
let _u0 = buf_set_u64(cfg, 0, ctx) + buf_set_u64(cfg, 8, src) + buf_set_u64(cfg, 16, cfg + 32) in
let _ub = iterate(gh_sha_blk_s, nfull, 0 + ((_ui + _u0) & 0), cfg) in
let rem = slen - nfull * 64 in
let _uz = gh_zero(pad, 128) in
let _uc = rem > 0 ? gh_copy(pad, src + nfull * 64, rem, cfg + 32) : 0 in
let _u1 = buf_set_byte(pad, rem, 128) in
let tlen = rem < 56 ? 64 : 128 in
let bl = slen * 8 in
let _ul = gh_p32_be(pad, tlen - 4, bl) + gh_p32_be(pad, tlen - 8, bl >> 32) in
let _up1 = gh_sha_compress(ctx, pad, cfg + 32) in
let _up2 = tlen == 128 ? gh_sha_compress(ctx, pad + 64, cfg + 32) : 0 in
let _uo0 = buf_set_u64(cfg, 0, ctx) + buf_set_u64(cfg, 8, out) in
let _uo = iterate(gh_sha_out_s, 8, 0 + ((_ub + _uz + _uc + _u1 + _ul + _up1 + _up2 + _uo0) & 0), cfg) in
32 + (_uo & 0);
/// Iteration step XORing key buffer bytes with an HMAC pad constant.
effect(mmap) fn gh_xor_pad_s(acc:int, i:int, cfg:int) -> int =
let kbuf = buf_u64(cfg, 0) in
let dst = buf_u64(cfg, 8) in
let x = buf_u64(cfg, 16) in
acc + (gh_sb(dst, i, buf_byte(kbuf, i) ^ x) & 0);
/// Computes HMAC-SHA256 of `msg[0..mlen]` under `key[0..klen]` into `out`.
effect(mmap) fn gh_hmac_sha256(key:int, klen:int, msg:int, mlen:int, out:int, mem:int) -> int =
let kbuf = mem + 36864 in
let ipad = mem + 36928 in
let opad = mem + 37056 in
let inner = mem + 37184 in
let ctx = mem + 38912 in
let pad = mem + 39424 in
let cfg = mem + 39680 in
let msgbuf = mem + 37312 in
let _uz = gh_zero(kbuf, 64) in
let _uk = klen <= 64 ? gh_copy(kbuf, key, klen, cfg) : gh_sha256(key, klen, kbuf, ctx, pad, cfg) in
let _ui0 = buf_set_u64(cfg, 0, kbuf) + buf_set_u64(cfg, 8, ipad) + buf_set_u64(cfg, 16, 54) in
let _ui = iterate(gh_xor_pad_s, 64, 0 + ((_uz + _uk + _ui0) & 0), cfg) in
let _uo0 = buf_set_u64(cfg, 0, kbuf) + buf_set_u64(cfg, 8, opad) + buf_set_u64(cfg, 16, 92) in
let _uo = iterate(gh_xor_pad_s, 64, 0 + (_uo0 & 0), cfg) in
let _mc1 = gh_copy(msgbuf, ipad, 64, cfg) in
let cmlen = mlen <= 1024 ? mlen : 1024 in
let _mc2 = cmlen > 0 ? gh_copy(msgbuf + 64, msg, cmlen, cfg) : 0 in
let _ih = gh_sha256(msgbuf, 64 + cmlen, inner, ctx, pad, cfg) in
let _oc1 = gh_copy(msgbuf, opad, 64, cfg) in
let _oc2 = gh_copy(msgbuf + 64, inner, 32, cfg) in
let _oh = gh_sha256(msgbuf, 96, out, ctx, pad, cfg) in
32 + ((_ui + _uo + _mc1 + _mc2 + _ih + _oc1 + _oc2 + _oh) & 0);
/// Iteration step searching for the next `.` separator in a JWT string.
effect(mmap) fn gh_find_dot_s(acc:int, i:int, cfg:int) -> int =
acc >= 0 ? acc : (
let p = buf_u64(cfg, 0) in
let start = buf_u64(cfg, 8) in
buf_byte(p, start + i) == 46 ? (start + i) : (0 - 1)
);
/// Returns 1 if ASCII byte `c` is JSON whitespace (` `, `\t`, `\n`, `\r`).
fn gh_is_ws(c:int) -> int = (c == 32 || c == 9 || c == 10 || c == 13) ? 1 : 0;
/// Returns current Unix epoch seconds from `CLOCK_REALTIME`, or -1 on error.
effect(clock_gettime, mmap) fn gh_now_epoch(ts:int) -> int =
let _z = buf_set_u64(ts, 0, 0) + buf_set_u64(ts, 8, 0) in
let r = sys_clock_gettime(0, ts + (_z & 0)) in
r == 0 ? buf_u64(ts, 0) : (0 - 1);
/// Decodes an unpadded Base64url string `src[0..slen]` into `dst[0..max_out]`; returns decoded len or -1.
effect(mmap) fn gh_b64u_dec_var(src:int, slen:int, dst:int, max_out:int, cfg:int) -> int =
(slen <= 0 || (slen & 3) == 1) ? (0 - 1) : (
let nfull = slen / 4 in
let rem = slen - nfull * 4 in
let out_len = nfull * 3 + (rem == 2 ? 1 : rem == 3 ? 2 : 0) in
out_len > max_out ? (0 - 1) : (
let _u = buf_set_u64(cfg, 0, src) + buf_set_u64(cfg, 8, dst) in
let r = nfull > 0 ? iterate(gh_b64u_dec32_s, nfull, 0 + (_u & 0), cfg) : (0 + (_u & 0)) in
r < 0 ? (0 - 1) : (
rem == 0 ? out_len : (
rem == 2 ? (
let v0 = gh_b64u_val(gh_ub(src, nfull * 4)) in
let v1 = gh_b64u_val(gh_ub(src, nfull * 4 + 1)) in
(v0 < 0 || v1 < 0) ? (0 - 1) : (
let _s = gh_sb(dst, nfull * 3, (v0 << 2) | (v1 >> 4)) in
out_len + (_s & 0)
)
) : (
let v0 = gh_b64u_val(gh_ub(src, nfull * 4)) in
let v1 = gh_b64u_val(gh_ub(src, nfull * 4 + 1)) in
let v2 = gh_b64u_val(gh_ub(src, nfull * 4 + 2)) in
(v0 < 0 || v1 < 0 || v2 < 0) ? (0 - 1) : (
let w = (v0 << 12) | (v1 << 6) | v2 in
let _s = gh_sb(dst, nfull * 3, w >> 10) + gh_sb(dst, nfull * 3 + 1, w >> 2) in
out_len + (_s & 0)
)
)
)
)
)
);
/// Iteration step advancing index past JSON whitespace inside `buf`.
effect(mmap) fn gh_json_skip_ws_s(pos:int, i:int, jcfg:int) -> int =
let js = buf_u64(jcfg, 0) in
let jlen = buf_u64(jcfg, 8) in
pos >= jlen ? pos : (gh_is_ws(gh_ub(js, pos)) == 1 ? (pos + 1 + (i & 0)) : pos);
/// Iteration step parsing a non-negative JSON integer value starting at `pos`.
effect(mmap) fn gh_json_num_s(acc:int, i:int, jcfg:int) -> int =
let stop = acc & 1 in
stop != 0 ? acc : (
let js = buf_u64(jcfg, 0) in
let jlen = buf_u64(jcfg, 8) in
let pos = (acc >> 1) & 65535 in
let val = acc >> 17 in
pos >= jlen ? (acc | 1) : (
let c = gh_ub(js, pos) in
bslice_is_digit(c) == 1 ? (((val * 10 + (c - 48)) << 17) | ((pos + 1) << 1) | 0) : (acc | 1)
)
);
/// Iteration step scanning top-level JSON object for 3-char numeric claim `(c0,c1,c2)`.
effect(mmap) fn gh_json_claim_s(acc:int, i:int, jctx:int) -> int =
let st = buf_u64(jctx, 64) in
let skip_to = buf_u64(jctx, 80) in
(st == (0 - 2) || i < skip_to) ? acc : (
let js = buf_u64(jctx, 0) in
let jlen = buf_u64(jctx, 8) in
let depth = buf_u64(jctx, 40) in
let in_str = buf_u64(jctx, 48) in
let esc = buf_u64(jctx, 56) in
let ch = gh_ub(js, i) in
in_str == 1 ? (
  esc == 1 ? (buf_set_u64(jctx, 56, 0) & 0) :
  ch == 92 ? (buf_set_u64(jctx, 56, 1) & 0) :
  ch == 34 ? (buf_set_u64(jctx, 48, 0) & 0) : acc
) : (
  ch == 123 ? (buf_set_u64(jctx, 40, depth + 1) & 0) :
  ch == 125 ? (buf_set_u64(jctx, 40, depth - 1) & 0) :
  ch == 34 ? (
    let c0 = buf_u64(jctx, 16) in
    let c1 = buf_u64(jctx, 24) in
    let c2 = buf_u64(jctx, 32) in
    (depth == 1 && i + 5 < jlen && gh_ub(js, i + 1) == c0 && gh_ub(js, i + 2) == c1 && gh_ub(js, i + 3) == c2 && gh_ub(js, i + 4) == 34) ? (
      let p0 = iterate(gh_json_skip_ws_s, 16, i + 5, jctx) in
      (p0 >= jlen || gh_ub(js, p0) != 58) ? (buf_set_u64(jctx, 64, (0 - 2)) & 0) : (
        let p1 = iterate(gh_json_skip_ws_s, 16, p0 + 1, jctx) in
        (p1 >= jlen || bslice_is_digit(gh_ub(js, p1)) == 0) ? (buf_set_u64(jctx, 64, (0 - 2)) & 0) : (
          let nres = iterate(gh_json_num_s, 20, (p1 << 1), jctx) in
          let p2 = (nres >> 1) & 65535 in
          let nval = nres >> 17 in
          let end_ch = p2 < jlen ? gh_ub(js, p2) : 0 in
          let end_ok = (end_ch == 44 || end_ch == 125 || gh_is_ws(end_ch) == 1) ? 1 : 0 in
          (end_ok == 0 || st == 0) ? (buf_set_u64(jctx, 64, (0 - 2)) & 0) : (
            (buf_set_u64(jctx, 64, 0) + buf_set_u64(jctx, 72, nval) + buf_set_u64(jctx, 80, p2)) & 0
          )
        )
      )
    ) : (buf_set_u64(jctx, 48, 1) & 0)
  ) : acc
)
);
/// Finds top-level 3-char numeric claim `(c0,c1,c2)`: returns `>=0`, `-1` (absent), or `-2` (invalid/dup).
effect(mmap) fn gh_json_find_claim3(js:int, jlen:int, c0:int, c1:int, c2:int, jctx:int) -> int =
let _i = buf_set_u64(jctx, 0, js) + buf_set_u64(jctx, 8, jlen) + buf_set_u64(jctx, 16, c0) + buf_set_u64(jctx, 24, c1) + buf_set_u64(jctx, 32, c2) + buf_set_u64(jctx, 40, 0) + buf_set_u64(jctx, 48, 0) + buf_set_u64(jctx, 56, 0) + buf_set_u64(jctx, 64, (0 - 1)) + buf_set_u64(jctx, 72, 0) + buf_set_u64(jctx, 80, 0) in
let _r = iterate(gh_json_claim_s, jlen, 0 + (_i & 0), jctx) in
let st = buf_u64(jctx + (_r & 0), 64) in
st == 0 ? buf_u64(jctx, 72) : st;
/// Verifies HS256 JWT signature AND fail-closed `exp` (and optional `nbf`) claim against `now_sec`.
effect(mmap) fn gh_verify_jwt_hs256_at(tok:int, tlen:int, key:int, klen:int, now_sec:int, mem:int) -> int =
now_sec <= 0 ? 0 : (
let cfg = mem + 39680 in
let _u1 = buf_set_u64(cfg, 0, tok) + buf_set_u64(cfg, 8, 0) in
let d1 = (klen > 0 && tlen > 10) ? iterate(gh_find_dot_s, tlen, (0 - 1) + (_u1 & 0), cfg) : (0 - 1) in
d1 <= 0 ? 0 : (
let _u2 = buf_set_u64(cfg, 0, tok) + buf_set_u64(cfg, 8, d1 + 1) in
let rem = tlen - d1 - 1 in
let d2 = rem > 2 ? iterate(gh_find_dot_s, rem, (0 - 1) + (_u2 & 0), cfg) : (0 - 1) in
d2 <= d1 + 1 ? 0 : (
let sig_off = d2 + 1 in
let sig_len = tlen - sig_off in
let dec_sig = mem + 34816 in
let calc_sig = mem + 35840 in
let dl = gh_b64u_dec32(tok + sig_off, sig_len, dec_sig, cfg) in
dl != 32 ? 0 : (
let _h = gh_hmac_sha256(key, klen, tok, d2, calc_sig, mem) in
let sig_ok = gh_ct_eq32(dec_sig, calc_sig, cfg) + (_h & 0) in
sig_ok != 1 ? 0 : (
let pay_buf = mem + 46080 in
let jctx = mem + 47168 in
let pay_slen = d2 - d1 - 1 in
let jlen = gh_b64u_dec_var(tok + d1 + 1, pay_slen, pay_buf, 768, cfg) in
jlen <= 2 ? 0 : (
let exp_v = gh_json_find_claim3(pay_buf, jlen, 101, 120, 112, jctx) in
(exp_v < 0 || now_sec >= exp_v) ? 0 : (
let nbf_v = gh_json_find_claim3(pay_buf, jlen, 110, 98, 102, jctx) in
nbf_v == (0 - 2) ? 0 : (
(nbf_v >= 0 && now_sec < nbf_v) ? 0 : 1
)
)
)
)
)
)
)
);
/// Verifies an HS256-signed JWT token against `key` using HMAC-SHA256 and live `CLOCK_REALTIME` `exp`/`nbf`.
effect(clock_gettime, mmap) fn gh_verify_jwt_hs256(tok:int, tlen:int, key:int, klen:int, mem:int) -> int =
gh_verify_jwt_hs256_at(tok, tlen, key, klen, gh_now_epoch(mem + 47104), mem);
/// Iteration step parsing a non-negative ASCII decimal integer.
effect(mmap) fn gh_parse_int_s(acc:int, i:int, buf:int) -> int =
let val = acc >> 1 in
let stop = acc & 1 in
stop != 0 ? acc : (
let c = buf_byte(buf, i) in
bslice_is_digit(c) == 1 ? (((val * 10 + (c - 48)) << 1) | 0) : ((val << 1) | 1)
);
/// Parses a leading non-negative decimal integer from `buf[0..maxn]`.
effect(mmap) fn gh_parse_int(buf:int, maxn:int) -> int =
(iterate(gh_parse_int_s, maxn, 0, buf)) >> 1;
/// Iteration step searching for byte `ch` inside `buf`.
effect(mmap) fn gh_find_ch_s(acc:int, i:int, cfg:int) -> int =
acc >= 0 ? acc : (
let buf = buf_u64(cfg, 0) in
let ch = buf_u64(cfg, 8) in
buf_byte(buf, i) == ch ? i : (0 - 1)
);
/// Finds the first occurrence of byte `ch` in `buf[0..n]`, or -1.
effect(mmap) fn gh_find_ch(buf:int, n:int, ch:int, cfg:int) -> int =
let _u = buf_set_u64(cfg, 0, buf) + buf_set_u64(cfg, 8, ch) in
n <= 0 ? (0 - 1) : iterate(gh_find_ch_s, n, (0 - 1) + (_u & 0), cfg);




/// Returns the length of request path `p` excluding any query string.
effect(mmap) fn gh_path_nqs(p:int, l:int, cfg:int) -> int =
let q = gh_find_ch(p, l, 63, cfg) in
q >= 0 ? q : l;
/// Matches a request path against known gateway routes and returns its route ID.
effect(mmap) fn gh_match_route(p:int, l:int) -> int =
(l >= 16 && buf_byte(p, 0) == 47 && buf_byte(p, 1) == 97 && buf_byte(p, 2) == 99 &&
buf_byte(p, 10) == 104 && buf_byte(p, 15) == 104) ? 99 :
(l >= 25 && buf_byte(p, 0) == 47 && buf_byte(p, 1) == 97 && buf_byte(p, 5) == 115 &&
buf_byte(p, 11) == 45 && buf_byte(p, 16) == 112 && buf_byte(p, 24) == 108) ? 98 :
(l >= 9 && buf_u64(p, 0) == 7597679419228713775 && buf_byte(p, 8) == 47) ? 2 :
(l >= 18 && buf_byte(p, 0) == 47 && buf_byte(p, 1) == 97 && buf_byte(p, 5) == 110 &&
buf_byte(p, 6) == 111 && buf_byte(p, 7) == 116 && buf_byte(p, 8) == 105 &&
buf_byte(p, 9) == 102 && buf_byte(p, 17) == 47) ? 25 :
(l >= 17 && buf_byte(p, 0) == 47 && buf_byte(p, 5) == 117 && buf_byte(p, 10) == 108 &&
buf_byte(p, 11) == 111 && buf_byte(p, 12) == 103) ? 20 :
(l >= 19 && buf_byte(p, 0) == 47 && buf_byte(p, 5) == 118 && buf_byte(p, 6) == 49 &&
buf_byte(p, 8) == 97 && buf_byte(p, 9) == 105) ? 1 :
(l >= 18 && buf_byte(p, 0) == 47 && buf_byte(p, 5) == 118 && buf_byte(p, 6) == 49 &&
buf_byte(p, 8) == 115 && buf_byte(p, 14) == 45 && buf_byte(p, 15) == 111) ? 3 :
(l >= 25 && buf_byte(p, 0) == 47 && buf_byte(p, 5) == 118 && buf_byte(p, 6) == 49 &&
buf_byte(p, 8) == 99 && buf_byte(p, 17) == 45 && buf_byte(p, 18) == 102) ? 15 :
(l >= 23 && buf_byte(p, 0) == 47 && buf_byte(p, 5) == 116 && buf_byte(p, 14) == 45 &&
buf_byte(p, 19) == 115 && buf_byte(p, 22) == 110) ? 50 :
(l >= 26 && buf_u64(p, 0) == 7021802516005282095 && buf_u64(p, 8) == 7002381030475723630 && buf_u64(p, 16) == 7956018234492150627 && (buf_u64(p, 24) & 65535) == 12135) ? 30 :
(l >= 34 && buf_u64(p, 0) == 8245940488254808367 && buf_u64(p, 8) == 8372021748486460523 && buf_u64(p, 16) == 8390891584508289394 && buf_u64(p, 24) == 7598819921939882817 && (buf_u64(p, 32) & 65535) == 26478) ? 30 :
(l >= 21 && buf_u64(p, 0) == 8030045053520081967 && buf_u64(p, 8) == 7959390389104899186 && (buf_u64(p, 16) & 1099511627775) == 203598752116) ? 30 :
(l >= 15 && buf_u64(p, 0) == 7453294859209695535 && (buf_u64(p, 8) & 72057594037927935) == 13356194713596777) ? 35 :
(l >= 11 && buf_u64(p, 0) == 7598825367824985135 && (buf_u64(p, 8) & 16777215) == 3109731) ? 35 :
(l >= 10 && buf_u64(p, 0) == 7308901494692012335 && (buf_u64(p, 8) & 65535) == 12131) ? 40 :
(l >= 13 && (buf_u64(p, 0) & 281474976710655) == 129946004513071 && (buf_byte(p, 6) == 49 || buf_byte(p, 6) == 50) && (buf_u64(p, 7) & 281474976710655) == 52103950004015) ? 40 :
(l >= 10 && buf_u64(p, 0) == 7593470497123229999 && (buf_u64(p, 8) & 65535) == 12140) ? 45 :
(l >= 13 && buf_u64(p, 0) == 3400629139645948207 && (buf_u64(p, 8) & 1099511627775) == 203682308461) ? 45 :
(l >= 21 && buf_u64(p, 0) == 7596555726750769455 && buf_u64(p, 8) == 8462656715869154917 && (buf_u64(p, 16) & 1099511627775) == 203800474469) ? 50 :
(l >= 24 && buf_u64(p, 0) == 3400629139645948207 && buf_u64(p, 8) == 8227360111772396643 && buf_u64(p, 16) == 3419204581076595045) ? 50 :
(l >= 18 && buf_u64(p, 0) == 8389758808191164719 && buf_u64(p, 8) == 7957695015158966117 && (buf_u64(p, 16) & 65535) == 12147) ? 55 :
(l >= 21 && buf_u64(p, 0) == 3400629139645948207 && buf_u64(p, 8) == 8386109769549901417 && (buf_u64(p, 16) & 1099511627775) == 203800080233) ? 55 :
(l >= 20 && buf_u64(p, 0) == 7882532104065540399 && buf_u64(p, 8) == 8028915850846105193 && (buf_u64(p, 16) & 4294967295) == 1936024953) ? 60 :
(l >= 11 && buf_u64(p, 0) == 3400629139645948207 && (buf_u64(p, 8) & 16777215) == 3109480) ? 60 :
0;
/// Maps a matched route ID to its configured upstream TCP port in `st`.
effect(mmap) fn gh_route_upstream_port(rid:int, st:int) -> int =
let dflt = buf_u64(st, 40) in
let p_fin = buf_u64(st, 48) in
let p_id = buf_u64(st, 56) in
let p_notif = buf_u64(st, 128) in
let p_ta = buf_u64(st, 136) in
let p_log = buf_u64(st, 144) in
let p_onec = buf_u64(st, 152) in
let p_mail = buf_u64(st, 160) in
let p_cr = buf_u64(st, 168) in
let p_ia = buf_u64(st, 176) in
let p_ai = buf_u64(st, 184) in
let p_hr = buf_u64(st, 192) in
rid == 1 ? (p_ai > 0 ? p_ai : dflt) :
rid == 15 ? (p_fin > 0 ? p_fin : dflt) :
rid == 20 ? (p_id > 0 ? p_id : dflt) :
rid == 25 ? (p_notif > 0 ? p_notif : dflt) :
rid == 30 ? (p_ta > 0 ? p_ta : dflt) :
rid == 35 ? (p_log > 0 ? p_log : dflt) :
rid == 40 ? (p_onec > 0 ? p_onec : dflt) :
rid == 45 ? (p_mail > 0 ? p_mail : dflt) :
rid == 50 ? (p_cr > 0 ? p_cr : dflt) :
rid == 55 ? (p_ia > 0 ? p_ia : dflt) :
rid == 60 ? (p_hr > 0 ? p_hr : dflt) :
dflt;
/// Iteration step decoding two hex chars into byte `i` of `dst`.
effect(mmap) fn gh_hex_dec32_s(acc:int, i:int, cfg:int) -> int =
acc < 0 ? acc : (
let src = buf_u64(cfg, 0) in
let dst = buf_u64(cfg, 8) in
let hi = bslice_hex_nib(buf_byte(src, i * 2)) in
let lo = bslice_hex_nib(buf_byte(src, i * 2 + 1)) in
(hi < 0 || lo < 0) ? (0 - 1) : (
let _u = gh_sb(dst, i, (hi << 4) | lo) in
acc + (_u & 0)
)
);
/// Decodes a 64-char hex SHA-256 string into 32 raw bytes in `dst`; returns 32 or -1.
effect(mmap) fn gh_hex_dec32(src:int, slen:int, dst:int, cfg:int) -> int =
slen != 64 ? (0 - 1) : (
let _u = buf_set_u64(cfg, 0, src) + buf_set_u64(cfg, 8, dst) in
let r = iterate(gh_hex_dec32_s, 32, 0 + (_u & 0), cfg) in
r < 0 ? (0 - 1) : 32
);
/// Returns 1 if ASCII byte `c` matches `[0-9a-fA-F-]`.
fn gh_is_uuid_char(c:int) -> int =
((c >= 48 && c <= 57) || (c >= 97 && c <= 102) || (c >= 65 && c <= 70) || c == 45) ? 1 : 0;
/// Iteration step validating UUID segment characters.
effect(mmap) fn gh_uuid_seg_s(acc:int, i:int, p:int) -> int =
gh_is_uuid_char(buf_byte(p, i)) == 1 ? acc : 1;
/// Returns 1 if `p[0..len]` is a non-empty `[0-9a-fA-F-]+` segment.
effect(mmap) fn gh_is_uuid(p:int, len:int) -> int =
(len > 0 && iterate(gh_uuid_seg_s, len, 0, p) == 0) ? 1 : 0;
/// Matches `X-Slteshka-Client-Requests-Telegram-Token:` (42 B).
effect(mmap) fn gh_hdr_cr_tg(p:int) -> int =
(bslice_to_lower(buf_byte(p, 0)) == 120 && buf_byte(p, 1) == 45 && bslice_to_lower(buf_byte(p, 2)) == 115 && bslice_to_lower(buf_byte(p, 3)) == 108 && bslice_to_lower(buf_byte(p, 4)) == 116 && bslice_to_lower(buf_byte(p, 5)) == 101 && bslice_to_lower(buf_byte(p, 6)) == 115 && bslice_to_lower(buf_byte(p, 7)) == 104 && bslice_to_lower(buf_byte(p, 8)) == 107 && bslice_to_lower(buf_byte(p, 9)) == 97 && buf_byte(p, 10) == 45 && bslice_to_lower(buf_byte(p, 11)) == 99 && bslice_to_lower(buf_byte(p, 12)) == 108 && bslice_to_lower(buf_byte(p, 13)) == 105 && bslice_to_lower(buf_byte(p, 14)) == 101 && bslice_to_lower(buf_byte(p, 15)) == 110 && bslice_to_lower(buf_byte(p, 16)) == 116 && buf_byte(p, 17) == 45 && bslice_to_lower(buf_byte(p, 18)) == 114 && bslice_to_lower(buf_byte(p, 19)) == 101 && bslice_to_lower(buf_byte(p, 20)) == 113 && bslice_to_lower(buf_byte(p, 21)) == 117 && bslice_to_lower(buf_byte(p, 22)) == 101 && bslice_to_lower(buf_byte(p, 23)) == 115 && bslice_to_lower(buf_byte(p, 24)) == 116 && bslice_to_lower(buf_byte(p, 25)) == 115 && buf_byte(p, 26) == 45 && bslice_to_lower(buf_byte(p, 27)) == 116 && bslice_to_lower(buf_byte(p, 28)) == 101 && bslice_to_lower(buf_byte(p, 29)) == 108 && bslice_to_lower(buf_byte(p, 30)) == 101 && bslice_to_lower(buf_byte(p, 31)) == 103 && bslice_to_lower(buf_byte(p, 32)) == 114 && bslice_to_lower(buf_byte(p, 33)) == 97 && bslice_to_lower(buf_byte(p, 34)) == 109 && buf_byte(p, 35) == 45 && bslice_to_lower(buf_byte(p, 36)) == 116 && bslice_to_lower(buf_byte(p, 37)) == 111 && bslice_to_lower(buf_byte(p, 38)) == 107 && bslice_to_lower(buf_byte(p, 39)) == 101 && bslice_to_lower(buf_byte(p, 40)) == 110 && buf_byte(p, 41) == 58) ? 1 : 0;
/// Matches `X-Slteshka-Client-Requests-Service-Token:` (41 B).
effect(mmap) fn gh_hdr_cr_svc(p:int) -> int =
(bslice_to_lower(buf_byte(p, 0)) == 120 && buf_byte(p, 1) == 45 && bslice_to_lower(buf_byte(p, 2)) == 115 && bslice_to_lower(buf_byte(p, 3)) == 108 && bslice_to_lower(buf_byte(p, 4)) == 116 && bslice_to_lower(buf_byte(p, 5)) == 101 && bslice_to_lower(buf_byte(p, 6)) == 115 && bslice_to_lower(buf_byte(p, 7)) == 104 && bslice_to_lower(buf_byte(p, 8)) == 107 && bslice_to_lower(buf_byte(p, 9)) == 97 && buf_byte(p, 10) == 45 && bslice_to_lower(buf_byte(p, 11)) == 99 && bslice_to_lower(buf_byte(p, 12)) == 108 && bslice_to_lower(buf_byte(p, 13)) == 105 && bslice_to_lower(buf_byte(p, 14)) == 101 && bslice_to_lower(buf_byte(p, 15)) == 110 && bslice_to_lower(buf_byte(p, 16)) == 116 && buf_byte(p, 17) == 45 && bslice_to_lower(buf_byte(p, 18)) == 114 && bslice_to_lower(buf_byte(p, 19)) == 101 && bslice_to_lower(buf_byte(p, 20)) == 113 && bslice_to_lower(buf_byte(p, 21)) == 117 && bslice_to_lower(buf_byte(p, 22)) == 101 && bslice_to_lower(buf_byte(p, 23)) == 115 && bslice_to_lower(buf_byte(p, 24)) == 116 && bslice_to_lower(buf_byte(p, 25)) == 115 && buf_byte(p, 26) == 45 && bslice_to_lower(buf_byte(p, 27)) == 115 && bslice_to_lower(buf_byte(p, 28)) == 101 && bslice_to_lower(buf_byte(p, 29)) == 114 && bslice_to_lower(buf_byte(p, 30)) == 118 && bslice_to_lower(buf_byte(p, 31)) == 105 && bslice_to_lower(buf_byte(p, 32)) == 99 && bslice_to_lower(buf_byte(p, 33)) == 101 && buf_byte(p, 34) == 45 && bslice_to_lower(buf_byte(p, 35)) == 116 && bslice_to_lower(buf_byte(p, 36)) == 111 && bslice_to_lower(buf_byte(p, 37)) == 107 && bslice_to_lower(buf_byte(p, 38)) == 101 && bslice_to_lower(buf_byte(p, 39)) == 110 && buf_byte(p, 40) == 58) ? 1 : 0;
/// Matches `X-Real-IP:` (10 B).
effect(mmap) fn gh_hdr_real_ip(p:int) -> int =
(bslice_to_lower(buf_byte(p, 0)) == 120 && buf_byte(p, 1) == 45 && bslice_to_lower(buf_byte(p, 2)) == 114 && bslice_to_lower(buf_byte(p, 3)) == 101 && bslice_to_lower(buf_byte(p, 4)) == 97 && bslice_to_lower(buf_byte(p, 5)) == 108 && buf_byte(p, 6) == 45 && bslice_to_lower(buf_byte(p, 7)) == 105 && bslice_to_lower(buf_byte(p, 8)) == 112 && buf_byte(p, 9) == 58) ? 1 : 0;
/// Matches `10.66.1.2` (9 B).
effect(mmap) fn gh_ip_10_66_1_2(p:int) -> int =
(buf_u64(p, 0) == 3328492409975615537 && (buf_u64(p, 8) & 255) == 50) ? 1 : 0;
/// Matches `/api/client-requests` (20 B).
effect(mmap) fn gh_pfx_api_cr(p:int) -> int =
(buf_u64(p, 0) == 7596555726750769455 && buf_u64(p, 8) == 8462656715869154917 && (buf_u64(p, 16) & 4294967295) == 1937011557) ? 1 : 0;
/// Matches `/slt-api/client-requests` (24 B).
effect(mmap) fn gh_pfx_slt_cr(p:int) -> int =
(buf_u64(p, 0) == 7597679419228713775 && buf_u64(p, 8) == 3275364210844656431 && buf_u64(p, 16) == 8319401291259405682) ? 1 : 0;
/// Matches `/internal/telegram` (18 B).
effect(mmap) fn gh_sub_int_tg(p:int) -> int =
(buf_u64(p, 0) == 7020674649187838255 && buf_u64(p, 8) == 8243669159157968748 && (buf_u64(p, 16) & 65535) == 28001) ? 1 : 0;
/// Matches `/internal/telegram/events/claim` (31 B).
effect(mmap) fn gh_sub_tg_claim(p:int) -> int =
(buf_u64(p, 0) == 7020674649187838255 && buf_u64(p, 8) == 8243669159157968748 && buf_u64(p, 16) == 8389754715015966049 && (buf_u64(p, 24) & 72057594037927935) == 30796639612645235) ? 1 : 0;
/// Matches `/internal/telegram/items/` (25 B).
effect(mmap) fn gh_sub_tg_items(p:int) -> int =
(buf_u64(p, 0) == 7020674649187838255 && buf_u64(p, 8) == 8243669159157968748 && buf_u64(p, 16) == 8317415637478501729 && (buf_u64(p, 24) & 255) == 47) ? 1 : 0;
/// Matches `/binding` (8 B).
effect(mmap) fn gh_suf_binding(p:int) -> int =
(buf_u64(p, 0) == 7453010313414795823) ? 1 : 0;
/// Matches `/internal/telegram/events/` (26 B).
effect(mmap) fn gh_sub_tg_events(p:int) -> int =
(buf_u64(p, 0) == 7020674649187838255 && buf_u64(p, 8) == 8243669159157968748 && buf_u64(p, 16) == 8389754715015966049 && (buf_u64(p, 24) & 65535) == 12147) ? 1 : 0;
/// Matches `/ack` (4 B).
effect(mmap) fn gh_suf_ack(p:int) -> int =
((buf_u64(p, 0) & 4294967295) == 1801675055) ? 1 : 0;
/// Matches `/retry` (6 B).
effect(mmap) fn gh_suf_retry(p:int) -> int =
((buf_u64(p, 0) & 281474976710655) == 133532486038063) ? 1 : 0;
/// Matches `/dead` (5 B).
effect(mmap) fn gh_suf_dead(p:int) -> int =
((buf_u64(p, 0) & 1099511627775) == 431130764335) ? 1 : 0;
/// Matches `/items/duplicate-check` (22 B).
effect(mmap) fn gh_sub_dup_chk(p:int) -> int =
(buf_u64(p, 0) == 7219115641388951855 && buf_u64(p, 8) == 7310575174727528565 && (buf_u64(p, 16) & 281474976710655) == 118074647274285) ? 1 : 0;
/// Matches `/projects` (9 B).
effect(mmap) fn gh_sub_projects(p:int) -> int =
(buf_u64(p, 0) == 8386658438904705071 && (buf_u64(p, 8) & 255) == 115) ? 1 : 0;
/// Matches `/projects/` (10 B).
effect(mmap) fn gh_sub_projects_sl(p:int) -> int =
(buf_u64(p, 0) == 8386658438904705071 && (buf_u64(p, 8) & 65535) == 12147) ? 1 : 0;
/// Matches `/items` (6 B).
effect(mmap) fn gh_suf_items(p:int) -> int =
((buf_u64(p, 0) & 281474976710655) == 126913690757423) ? 1 : 0;
/// Matches `/items/` (7 B).
effect(mmap) fn gh_sub_items_sl(p:int) -> int =
((buf_u64(p, 0) & 72057594037927935) == 13356237596158255) ? 1 : 0;
/// Matches `/offers` (7 B).
effect(mmap) fn gh_suf_offers(p:int) -> int =
((buf_u64(p, 0) & 72057594037927935) == 32495402156977967) ? 1 : 0;
/// Matches `/offers/` (8 B).
effect(mmap) fn gh_sub_offers_sl(p:int) -> int =
(buf_u64(p, 0) == 3419202321939590959) ? 1 : 0;
/// Matches `/verify` (7 B).
effect(mmap) fn gh_suf_verify(p:int) -> int =
((buf_u64(p, 0) & 72057594037927935) == 34171075258840623) ? 1 : 0;
/// Matches `/reservations` (13 B).
effect(mmap) fn gh_suf_reserv(p:int) -> int =
(buf_u64(p, 0) == 7022926448984158767 && (buf_u64(p, 8) & 1099511627775) == 495774034292) ? 1 : 0;
/// Matches `/reservations/` (14 B).
effect(mmap) fn gh_sub_reserv_sl(p:int) -> int =
(buf_u64(p, 0) == 7022926448984158767 && (buf_u64(p, 8) & 281474976710655) == 52172820539764) ? 1 : 0;
/// Matches `/release` (8 B).
effect(mmap) fn gh_suf_release(p:int) -> int =
(buf_u64(p, 0) == 7310293708390625839) ? 1 : 0;
/// Returns the suffix offset after `/api/client-requests` or `/slt-api/client-requests`, or -1.
effect(mmap) fn gh_cr_sub_off(p:int, plen:int) -> int =
(plen >= 20 && gh_pfx_api_cr(p) == 1 && (plen == 20 || buf_byte(p, 20) == 47)) ? 20 :
(plen >= 24 && gh_pfx_slt_cr(p) == 1 && (plen == 24 || buf_byte(p, 24) == 47)) ? 24 :
(0 - 1);
/// Returns 1 if path is a client-requests internal Telegram machine path.
effect(mmap) fn gh_is_cr_tg_path(p:int, plen:int) -> int =
let off = gh_cr_sub_off(p, plen) in
off < 0 ? 0 : (
let slen = plen - off in
(slen >= 18 && gh_sub_int_tg(p + off) == 1 && (slen == 18 || buf_byte(p + off, 18) == 47)) ? 1 : 0
);
/// Returns 1 if `(meth, path)` is permitted for the Telegram client-requests machine token.
effect(mmap) fn gh_is_cr_tg_op(meth:int, p:int, plen:int) -> int =
let off = gh_cr_sub_off(p, plen) in
off < 0 ? 0 : (
let sub = p + off in
let slen = plen - off in
(meth == 2 && slen == 31 && gh_sub_tg_claim(sub) == 1) ? 1 :
(meth == 3 && slen > 33 && gh_sub_tg_items(sub) == 1 && gh_suf_binding(sub + slen - 8) == 1 && gh_is_uuid(sub + 25, slen - 33) == 1) ? 1 :
(meth == 2 && slen > 30 && gh_sub_tg_events(sub) == 1 && gh_suf_ack(sub + slen - 4) == 1 && gh_is_uuid(sub + 26, slen - 30) == 1) ? 1 :
(meth == 2 && slen > 32 && gh_sub_tg_events(sub) == 1 && gh_suf_retry(sub + slen - 6) == 1 && gh_is_uuid(sub + 26, slen - 32) == 1) ? 1 :
(meth == 2 && slen > 31 && gh_sub_tg_events(sub) == 1 && gh_suf_dead(sub + slen - 5) == 1 && gh_is_uuid(sub + 26, slen - 31) == 1) ? 1 :
0
);
/// Returns 1 if `(meth, path)` is permitted for the Sales client-requests machine token.
effect(mmap) fn gh_is_cr_sales_op(meth:int, p:int, plen:int) -> int =
let off = gh_cr_sub_off(p, plen) in
off < 0 ? 0 : (
let sub = p + off in
let slen = plen - off in
(meth == 2 && slen == 22 && gh_sub_dup_chk(sub) == 1) ? 1 :
(meth == 2 && slen == 9 && gh_sub_projects(sub) == 1) ? 1 :
(meth == 2 && slen > 16 && gh_sub_projects_sl(sub) == 1 && gh_suf_items(sub + slen - 6) == 1 && gh_is_uuid(sub + 10, slen - 16) == 1) ? 1 :
((meth == 1 || meth == 4) && slen > 7 && gh_sub_items_sl(sub) == 1 && gh_is_uuid(sub + 7, slen - 7) == 1) ? 1 :
0
);
/// Returns 1 if `(meth, path)` is permitted for the Logistics client-requests machine token.
effect(mmap) fn gh_is_cr_log_op(meth:int, p:int, plen:int) -> int =
let off = gh_cr_sub_off(p, plen) in
off < 0 ? 0 : (
let sub = p + off in
let slen = plen - off in
(meth == 2 && slen > 14 && gh_sub_items_sl(sub) == 1 && gh_suf_offers(sub + slen - 7) == 1 && gh_is_uuid(sub + 7, slen - 14) == 1) ? 1 :
(meth == 2 && slen > 15 && gh_sub_offers_sl(sub) == 1 && gh_suf_verify(sub + slen - 7) == 1 && gh_is_uuid(sub + 8, slen - 15) == 1) ? 1 :
(meth == 2 && slen > 21 && gh_sub_offers_sl(sub) == 1 && gh_suf_reserv(sub + slen - 13) == 1 && gh_is_uuid(sub + 8, slen - 21) == 1) ? 1 :
(meth == 2 && slen > 22 && gh_sub_reserv_sl(sub) == 1 && gh_suf_release(sub + slen - 8) == 1 && gh_is_uuid(sub + 14, slen - 22) == 1) ? 1 :
0
);
/// Evaluates gateway-level auth for route `rid==50` matching `JwtAuthenticationGlobalFilter.java`.
effect(mmap) fn gh_cr_auth_code(meth:int, p:int, plen:int, jwt_ok:int, mem:int) -> int =
let ctx = mem + 38912 in
let pad = mem + 39424 in
let cfg = mem + 39680 in
let out = mem + 35840 in
let tg_buf = mem + 42000 in
let svc_buf = mem + 42256 in
let rip_buf = mem + 42512 in
let st_cr = mem + 42752 in
let cr_cfg = mem + 42880 in
let has_tg = buf_u64(st_cr, 0) in
let tg_len = buf_u64(st_cr, 8) in
let has_svc = buf_u64(st_cr, 16) in
let svc_len = buf_u64(st_cr, 24) in
let has_rip = buf_u64(st_cr, 32) in
let rip_len = buf_u64(st_cr, 40) in
let peer_ip = buf_u64(st_cr, 48) in
let tg_ok = buf_u64(cr_cfg, 96) in
let sales_ok = buf_u64(cr_cfg, 104) in
let log_ok = buf_u64(cr_cfg, 112) in
let trusted_px = buf_u64(cr_cfg, 120) in
let is_tg_p = gh_is_cr_tg_path(p, plen) in
let px_ok = (trusted_px != 0 && peer_ip == trusted_px) ? 1 : 0 in
let rip_ok = (has_rip == 1 && rip_len == 9 && gh_ip_10_66_1_2(rip_buf) == 1) ? 1 : 0 in
(has_tg == 1 && tg_len > 0 && is_tg_p == 1) ? (
  (tg_ok == 0 || px_ok == 0 || rip_ok == 0) ? 401 : (
    let _h = gh_sha256(tg_buf, tg_len, out, ctx, pad, cfg) in
    let tm = gh_ct_eq32(out + (_h & 0), cr_cfg, cfg) in
    tm == 0 ? 401 : (gh_is_cr_tg_op(meth, p, plen) == 1 ? 200 : 403)
  )
) :
(has_svc == 1 && svc_len > 0 && is_tg_p == 0) ? (
  (px_ok == 0 || rip_ok == 0) ? 401 : (
    let _h = gh_sha256(svc_buf, svc_len, out, ctx, pad, cfg) in
    let sm = (sales_ok == 1 && gh_ct_eq32(out + (_h & 0), cr_cfg + 32, cfg) == 1) ? 1 : 0 in
    let lm = (log_ok == 1 && gh_ct_eq32(out + (_h & 0), cr_cfg + 64, cfg) == 1) ? 1 : 0 in
    sm == 1 ? (gh_is_cr_sales_op(meth, p, plen) == 1 ? 200 : 403) :
    lm == 1 ? (gh_is_cr_log_op(meth, p, plen) == 1 ? 200 : 403) :
    401
  )
) :
(jwt_ok == 1 ? 200 : 401);
/// Iteration step verifying every byte of `X-Request-Id` is allowed.
effect(mmap) fn gh_hdr_rid_scan_s(acc:int, i:int, p:int) -> int =
bslice_rid_char_ok(buf_byte(p, i)) == 1 ? acc : 1;
/// Matches `content-length:` (15 B, case-insensitive).
effect(mmap) fn gh_hdr_cl(p:int) -> int =
(bslice_to_lower(buf_byte(p, 0)) == 99 && bslice_to_lower(buf_byte(p, 1)) == 111 && bslice_to_lower(buf_byte(p, 2)) == 110 && bslice_to_lower(buf_byte(p, 3)) == 116 && bslice_to_lower(buf_byte(p, 4)) == 101 && bslice_to_lower(buf_byte(p, 5)) == 110 && bslice_to_lower(buf_byte(p, 6)) == 116 && buf_byte(p, 7) == 45 && bslice_to_lower(buf_byte(p, 8)) == 108 && bslice_to_lower(buf_byte(p, 9)) == 101 && bslice_to_lower(buf_byte(p, 10)) == 110 && bslice_to_lower(buf_byte(p, 11)) == 103 && bslice_to_lower(buf_byte(p, 12)) == 116 && bslice_to_lower(buf_byte(p, 13)) == 104 && buf_byte(p, 14) == 58) ? 1 : 0;
/// Matches `transfer-encoding:` (18 B, case-insensitive).
effect(mmap) fn gh_hdr_te(p:int) -> int =
(bslice_to_lower(buf_byte(p, 0)) == 116 && bslice_to_lower(buf_byte(p, 1)) == 114 && bslice_to_lower(buf_byte(p, 2)) == 97 && bslice_to_lower(buf_byte(p, 3)) == 110 && bslice_to_lower(buf_byte(p, 4)) == 115 && bslice_to_lower(buf_byte(p, 5)) == 102 && bslice_to_lower(buf_byte(p, 6)) == 101 && bslice_to_lower(buf_byte(p, 7)) == 114 && buf_byte(p, 8) == 45 && bslice_to_lower(buf_byte(p, 9)) == 101 && bslice_to_lower(buf_byte(p, 10)) == 110 && bslice_to_lower(buf_byte(p, 11)) == 99 && bslice_to_lower(buf_byte(p, 12)) == 111 && bslice_to_lower(buf_byte(p, 13)) == 100 && bslice_to_lower(buf_byte(p, 14)) == 105 && bslice_to_lower(buf_byte(p, 15)) == 110 && bslice_to_lower(buf_byte(p, 16)) == 103 && buf_byte(p, 17) == 58) ? 1 : 0;
/// Matches `x-request-id:` (13 B, case-insensitive).
effect(mmap) fn gh_hdr_rid(p:int) -> int =
(bslice_to_lower(buf_byte(p, 0)) == 120 && buf_byte(p, 1) == 45 && bslice_to_lower(buf_byte(p, 2)) == 114 && bslice_to_lower(buf_byte(p, 3)) == 101 && bslice_to_lower(buf_byte(p, 4)) == 113 && bslice_to_lower(buf_byte(p, 5)) == 117 && bslice_to_lower(buf_byte(p, 6)) == 101 && bslice_to_lower(buf_byte(p, 7)) == 115 && bslice_to_lower(buf_byte(p, 8)) == 116 && buf_byte(p, 9) == 45 && bslice_to_lower(buf_byte(p, 10)) == 105 && bslice_to_lower(buf_byte(p, 11)) == 100 && buf_byte(p, 12) == 58) ? 1 : 0;
/// Matches `authorization: bearer ` (22 B, case-insensitive).
effect(mmap) fn gh_hdr_auth_bearer(p:int) -> int =
(bslice_to_lower(buf_byte(p, 0)) == 97 && bslice_to_lower(buf_byte(p, 1)) == 117 && bslice_to_lower(buf_byte(p, 2)) == 116 && bslice_to_lower(buf_byte(p, 3)) == 104 && bslice_to_lower(buf_byte(p, 4)) == 111 && bslice_to_lower(buf_byte(p, 5)) == 114 && bslice_to_lower(buf_byte(p, 6)) == 105 && bslice_to_lower(buf_byte(p, 7)) == 122 && bslice_to_lower(buf_byte(p, 8)) == 97 && bslice_to_lower(buf_byte(p, 9)) == 116 && bslice_to_lower(buf_byte(p, 10)) == 105 && bslice_to_lower(buf_byte(p, 11)) == 111 && bslice_to_lower(buf_byte(p, 12)) == 110 && buf_byte(p, 13) == 58 && buf_byte(p, 14) == 32 && bslice_to_lower(buf_byte(p, 15)) == 98 && bslice_to_lower(buf_byte(p, 16)) == 101 && bslice_to_lower(buf_byte(p, 17)) == 97 && bslice_to_lower(buf_byte(p, 18)) == 114 && bslice_to_lower(buf_byte(p, 19)) == 101 && bslice_to_lower(buf_byte(p, 20)) == 114 && buf_byte(p, 21) == 32) ? 1 : 0;
/// Matches `idempotency-key:` (16 B, case-insensitive).
effect(mmap) fn gh_hdr_idem_key(p:int) -> int =
(bslice_to_lower(gh_ub(p, 0)) == 105 && bslice_to_lower(gh_ub(p, 1)) == 100 && bslice_to_lower(gh_ub(p, 2)) == 101 && bslice_to_lower(gh_ub(p, 3)) == 109 && bslice_to_lower(gh_ub(p, 4)) == 112 && bslice_to_lower(gh_ub(p, 5)) == 111 && bslice_to_lower(gh_ub(p, 6)) == 116 && bslice_to_lower(gh_ub(p, 7)) == 101 && bslice_to_lower(gh_ub(p, 8)) == 110 && bslice_to_lower(gh_ub(p, 9)) == 99 && bslice_to_lower(gh_ub(p, 10)) == 121 && gh_ub(p, 11) == 45 && bslice_to_lower(gh_ub(p, 12)) == 107 && bslice_to_lower(gh_ub(p, 13)) == 101 && bslice_to_lower(gh_ub(p, 14)) == 121 && gh_ub(p, 15) == 58) ? 1 : 0;
/// Matches `x-idempotency-key:` (18 B, case-insensitive).
effect(mmap) fn gh_hdr_x_idem_key(p:int) -> int =
(bslice_to_lower(gh_ub(p, 0)) == 120 && gh_ub(p, 1) == 45 && gh_hdr_idem_key(p + 2) == 1) ? 1 : 0;
/// Converts a 4-bit nibble `0..15` to lowercase ASCII hex.
fn gh_hex_nibble(n:int) -> int = (n & 15) < 10 ? (48 + (n & 15)) : (87 + (n & 15));
/// Formats the first 8 bytes of `src` as 16 lowercase hex chars into `dst`.
effect(mmap) fn gh_fmt_hex16_s(acc:int, i:int, cfg:int) -> int =
let src = buf_u64(cfg, 0) in
let dst = buf_u64(cfg, 8) in
let b = gh_ub(src, i) in
acc + ((gh_sb(dst, i * 2, gh_hex_nibble(b >> 4)) + gh_sb(dst, i * 2 + 1, gh_hex_nibble(b))) & 0);
/// Formats 8 raw bytes at `src` into 16 lowercase hex characters at `dst`.
effect(mmap) fn gh_fmt_hex16(src:int, dst:int, cfg:int) -> int =
let _u = buf_set_u64(cfg, 0, src) + buf_set_u64(cfg, 8, dst) in
16 + (iterate(gh_fmt_hex16_s, 8, 0 + (_u & 0), cfg) & 0);
/// Computes SHA-256 hashes for idempotency key, path, and receipt identity into `mem`.
effect(mmap) fn gh_idem_compute(kbuf:int, klen:int, meth:int, path:int, plen:int, mem:int) -> int =
let ctx = mem + 38912 in
let pad = mem + 39424 in
let cfg = mem + 39680 in
let imsg = mem + 47552 in
let khash = mem + 47808 in
let rhash = mem + 47872 in
let cklen = klen <= 128 ? klen : 128 in
let cplen = plen <= 127 ? plen : 127 in
let _h1 = gh_sha256(kbuf, cklen, khash, ctx, pad, cfg) in
let _h2 = gh_sha256(path, cplen, rhash, ctx, pad, cfg) in
let phash = buf_u64(rhash, 0) in
let _c0 = gh_copy(imsg, kbuf, cklen, cfg) in
let _cm = gh_sb(imsg, cklen, meth) in
let _c1 = cplen > 0 ? gh_copy(imsg + cklen + 1, path, cplen, cfg) : 0 in
let _h3 = gh_sha256(imsg, cklen + 1 + cplen, rhash, ctx, pad, cfg) in
phash + ((_h1 + _h2 + _c0 + _cm + _c1 + _h3) & 0);
/// Iteration step scanning the 64-slot idempotency receipt table for `khash`.
effect(mmap) fn gh_idem_lookup_s(acc:int, i:int, icfg:int) -> int =
acc != 0 ? acc : (
let mem = buf_u64(icfg, 0) in
let khash = buf_u64(icfg, 8) in
let meth = buf_u64(icfg, 16) in
let phash = buf_u64(icfg, 24) in
let now_sec = buf_u64(icfg, 32) in
let slot = mem + 48128 + i * 96 in
let code = buf_u64(slot, 80) in
code == 0 ? 0 : (
let ts_sec = buf_u64(slot, 88) in
(now_sec < ts_sec || now_sec - ts_sec > 300) ? 0 : (
let km = gh_ct_eq32(slot, khash, mem + 39680) in
km == 0 ? 0 : (
(buf_u64(slot, 64) == meth && buf_u64(slot, 72) == phash) ? (
let _cp = gh_copy(mem + 47872, slot + 32, 32, mem + 39680) in
code + (_cp & 0)
) : 409
)
)
)
);
/// Looks up an idempotency receipt: returns `0` (miss), cached HTTP code (`200`), or `409` (conflict).
effect(mmap) fn gh_idem_lookup(khash:int, meth:int, phash:int, now_sec:int, mem:int) -> int =
let icfg = mem + 47168 in
let _u = buf_set_u64(icfg, 0, mem) + buf_set_u64(icfg, 8, khash) + buf_set_u64(icfg, 16, meth) + buf_set_u64(icfg, 24, phash) + buf_set_u64(icfg, 32, now_sec) in
iterate(gh_idem_lookup_s, 64, 0 + (_u & 0), icfg);
/// Records a completed idempotency receipt into the 64-slot bounded ring table in `mem`.
effect(mmap) fn gh_idem_store(meth:int, phash:int, code:int, now_sec:int, mem:int) -> int =
let ist = mem + 47424 in
let cur = buf_u64(ist, 16) & 63 in
let slot = mem + 48128 + cur * 96 in
let cfg = mem + 39680 in
let _c0 = gh_copy(slot, mem + 47808, 32, cfg) in
let _c1 = gh_copy(slot + 32, mem + 47872, 32, cfg) in
let _m = buf_set_u64(slot, 64, meth) + buf_set_u64(slot, 72, phash) + buf_set_u64(slot, 80, code) + buf_set_u64(slot, 88, now_sec) in
let _nx = buf_set_u64(ist, 16, (cur + 1) & 63) in
(_c0 + _c1 + _m + _nx) & 0;
/// Parses a single HTTP header line and updates request state in `mem`.
effect(mmap) fn gh_scan_hdr_line(line:int, llen:int, mem:int) -> int =
let cfg = mem + 39680 in
let st = mem + 41216 in
let rid_buf = mem + 32768 in
let tok_buf = mem + 33792 in
(llen >= 15 && gh_hdr_cl(line) == 1) ? (
let vp = line + 15 in
let s0 = buf_byte(vp, 0) == 32 ? 1 : 0 in
let clv = gh_parse_int(vp + s0, llen - 15 - s0) in
let cc = buf_u64(st, 72) in
buf_set_u64(st, 64, 1) + buf_set_u64(st, 72, cc + 1) + buf_set_u64(st, 80, clv)
) :
(llen >= 18 && gh_hdr_te(line) == 1) ? buf_set_u64(st, 88, 1) :
(llen >= 13 && gh_hdr_rid(line) == 1) ? (
let s0 = buf_byte(line + 13, 0) == 32 ? 1 : 0 in
let vlen = llen - 13 - s0 in
let bad = (vlen > 0 && vlen <= 128) ? iterate(gh_hdr_rid_scan_s, vlen, 0, line + 13 + s0) : 1 in
bad == 0 ? (gh_copy(rid_buf, line + 13 + s0, vlen, cfg) + buf_set_u64(st, 96, 1) + buf_set_u64(st, 104, vlen)) : 0
) :
(llen >= 22 && gh_hdr_auth_bearer(line) == 1) ? (
let vlen = llen - 22 in
(vlen > 10 && vlen <= 960) ? (gh_copy(tok_buf, line + 22, vlen, cfg) + buf_set_u64(st, 112, 1) + buf_set_u64(st, 120, vlen)) : 0
) :
(llen >= 42 && gh_hdr_cr_tg(line) == 1) ? (
let s0 = buf_byte(line + 42, 0) == 32 ? 1 : 0 in
let vlen = llen - 42 - s0 in
(vlen > 0 && vlen <= 255) ? (gh_copy(mem + 42000, line + 42 + s0, vlen, cfg) + buf_set_u64(mem + 42752, 0, 1) + buf_set_u64(mem + 42752, 8, vlen)) : 0
) :
(llen >= 41 && gh_hdr_cr_svc(line) == 1) ? (
let s0 = buf_byte(line + 41, 0) == 32 ? 1 : 0 in
let vlen = llen - 41 - s0 in
(vlen > 0 && vlen <= 255) ? (gh_copy(mem + 42256, line + 41 + s0, vlen, cfg) + buf_set_u64(mem + 42752, 16, 1) + buf_set_u64(mem + 42752, 24, vlen)) : 0
) :
(llen >= 10 && gh_hdr_real_ip(line) == 1) ? (
let s0 = buf_byte(line + 10, 0) == 32 ? 1 : 0 in
let vlen = llen - 10 - s0 in
(vlen > 0 && vlen <= 127) ? (gh_copy(mem + 42512, line + 10 + s0, vlen, cfg) + buf_set_u64(mem + 42752, 32, 1) + buf_set_u64(mem + 42752, 40, vlen)) : 0
) :
(llen >= 16 && gh_hdr_idem_key(line) == 1) ? (
let s0 = gh_ub(line + 16, 0) == 32 ? 1 : 0 in
let vlen = llen - 16 - s0 in
let bad = (vlen > 0 && vlen <= 128) ? iterate(gh_hdr_rid_scan_s, vlen, 0, line + 16 + s0) : 1 in
bad == 0 ? (gh_copy(mem + 47296, line + 16 + s0, vlen, cfg) + buf_set_u64(mem + 47424, 0, 1) + buf_set_u64(mem + 47424, 8, vlen)) : 0
) :
(llen >= 18 && gh_hdr_x_idem_key(line) == 1) ? (
let s0 = gh_ub(line + 18, 0) == 32 ? 1 : 0 in
let vlen = llen - 18 - s0 in
let bad = (vlen > 0 && vlen <= 128) ? iterate(gh_hdr_rid_scan_s, vlen, 0, line + 18 + s0) : 1 in
bad == 0 ? (gh_copy(mem + 47296, line + 18 + s0, vlen, cfg) + buf_set_u64(mem + 47424, 0, 1) + buf_set_u64(mem + 47424, 8, vlen)) : 0
) : 0;
/// Iteration step scanning all HTTP request headers until the blank line.
effect(mmap) fn gh_hdr_loop_s(pos:int, i:int, cfg_h:int) -> int =
let req = buf_u64(cfg_h, 0) in
let rlen = buf_u64(cfg_h, 8) in
let mem = buf_u64(cfg_h, 16) in
let cfg = mem + 39680 in
pos >= rlen ? pos : (
let rel = gh_find_ch(req + pos, rlen - pos, 10, cfg) in
rel < 0 ? rlen : (
let raw_len = (rel > 0 && buf_byte(req, pos + rel - 1) == 13) ? (rel - 1) : rel in
raw_len == 0 ? rlen : (
let _s = gh_scan_hdr_line(req + pos, raw_len, mem) in
pos + rel + 1 + ((_s + i) & 0)
)
)
);
/// Writes an HTTP/1.1 response with status `code` and optional `X-Request-Id` header.
effect(write, mmap) fn gh_send_resp(cfd:int, code:int, rid_buf:int, rid_len:int, rid_ok:int, flags:int) -> int =
  let _w0 =
    code == 200 ? sys_write(cfd, "HTTP/1.1 200 OK\r\nContent-Type: application/vnd.spring-boot.actuator.v3+json\r\nContent-Length: 49\r\nConnection: close\r\nX-Gateway-Engine: gs-zero-libc\r\nX-Request-Id: ", 162) :
    code == 400 ? sys_write(cfd, "HTTP/1.1 400 Bad Request\r\nContent-Type: application/json\r\nContent-Length: 32\r\nConnection: close\r\nX-Gateway-Engine: gs-zero-libc\r\nX-Request-Id: ", 143) :
    code == 401 ? sys_write(cfd, "HTTP/1.1 401 Unauthorized\r\nContent-Length: 0\r\nConnection: close\r\nX-Gateway-Engine: gs-zero-libc\r\nX-Request-Id: ", 111) :
    (code == 403 && ((flags >> 2) & 1) == 1) ? sys_write(cfd, "HTTP/1.1 403 Forbidden\r\nVary: Access-Control-Request-Headers\r\nContent-Length: 0\r\nConnection: close\r\nX-Gateway-Engine: gs-zero-libc\r\nX-Request-Id: ", 146) :
    code == 403 ? sys_write(cfd, "HTTP/1.1 403 Forbidden\r\nContent-Type: application/json\r\nContent-Length: 22\r\nConnection: close\r\nX-Gateway-Engine: gs-zero-libc\r\nX-Request-Id: ", 141) :
    code == 404 ? sys_write(cfd, "HTTP/1.1 404 Not Found\r\nContent-Type: application/json\r\nContent-Length: 46\r\nConnection: close\r\nX-Gateway-Engine: gs-zero-libc\r\nX-Request-Id: ", 141) :
    code == 405 ? sys_write(cfd, "HTTP/1.1 405 Method Not Allowed\r\nContent-Type: application/json\r\nContent-Length: 31\r\nConnection: close\r\nX-Gateway-Engine: gs-zero-libc\r\nX-Request-Id: ", 150) :
    code == 502 ? sys_write(cfd, "HTTP/1.1 502 Bad Gateway\r\nContent-Type: application/json\r\nContent-Length: 42\r\nConnection: close\r\nX-Gateway-Engine: gs-zero-libc\r\nX-Request-Id: ", 143) :
    code == 504 ? sys_write(cfd, "HTTP/1.1 504 Gateway Timeout\r\nContent-Type: application/json\r\nContent-Length: 46\r\nConnection: close\r\nX-Gateway-Engine: gs-zero-libc\r\nX-Request-Id: ", 147) :
    sys_write(cfd, "HTTP/1.1 413 Payload Too Large\r\nContent-Type: application/json\r\nContent-Length: 30\r\nConnection: close\r\nX-Gateway-Engine: gs-zero-libc\r\nX-Request-Id: ", 149) in
  let _w1 = rid_ok == 1 ? sys_write(cfd, rid_buf, rid_len) : sys_write(cfd, "gw-132461-gen", 13) in
  let _w2 = (flags & 1) == 1 ? sys_write(cfd, "\r\nX-Gateway-Rewrite: /api/\r\n\r\n", 30) : sys_write(cfd, "\r\n\r\n", 4) in
  let _w3 =
    (((flags >> 1) & 1) == 1 || code == 401 || (code == 403 && ((flags >> 2) & 1) == 1)) ? 0 :
    code == 200 ? sys_write(cfd, "{\"status\":\"UP\",\"groups\":[\"liveness\",\"readiness\"]}", 49) :
    code == 400 ? sys_write(cfd, "{\"error\":\"bad_framing_rfc9112\"}\n", 32) :
    code == 403 ? sys_write(cfd, "{\"error\":\"forbidden\"}\n", 22) :
    code == 404 ? sys_write(cfd, "{\"error\":\"route_not_found\",\"failClosed\":true}\n", 46) :
    code == 405 ? sys_write(cfd, "{\"error\":\"method_not_allowed\"}\n", 31) :
    code == 502 ? sys_write(cfd, "{\"error\":\"bad_gateway\",\"failClosed\":true}\n", 42) :
    code == 504 ? sys_write(cfd, "{\"error\":\"gateway_timeout\",\"failClosed\":true}\n", 46) :
    sys_write(cfd, "{\"error\":\"payload_too_large\"}\n", 30) in
  (_w0 + _w1 + _w2 + _w3) & 0;
/// Writes an idempotent replay (200) or conflict (409) HTTP/1.1 response with receipt header.
effect(write, mmap) fn gh_send_idem_resp(cfd:int, code:int, rid_buf:int, rid_len:int, rid_ok:int, hex_buf:int) -> int =
  let _w0 = code == 409 ?
    sys_write(cfd, "HTTP/1.1 409 Conflict\r\nContent-Type: application/json\r\nContent-Length: 42\r\nConnection: close\r\nX-Gateway-Engine: gs-zero-libc\r\nX-Idempotency-Receipt: ", 149) :
    sys_write(cfd, "HTTP/1.1 200 OK\r\nContent-Type: application/json\r\nContent-Length: 61\r\nConnection: close\r\nX-Gateway-Engine: gs-zero-libc\r\nX-Idempotent-Replay: true\r\nX-Idempotency-Receipt: ", 170) in
  let _wh = sys_write(cfd, hex_buf, 16) in
  let _wr = sys_write(cfd, "\r\nX-Request-Id: ", 16) in
  let _w1 = rid_ok == 1 ? sys_write(cfd, rid_buf, rid_len) : sys_write(cfd, "gw-132461-gen", 13) in
  let _w2 = sys_write(cfd, "\r\n\r\n", 4) in
  let _w3 = code == 409 ?
    sys_write(cfd, "{\"error\":\"idempotency_conflict\",\"rc\":409}\n", 42) : (
      sys_write(cfd, "{\"idempotentReplay\":true,\"receipt\":\"", 36) +
      sys_write(cfd, hex_buf, 16) +
      sys_write(cfd, "\",\"s\":1}\n", 9)
    ) in
  (_w0 + _wh + _wr + _w1 + _w2 + _w3) & 0;

/// Configures send/receive socket timeouts on file descriptor `fd`.
effect(net_tcp, mmap) fn gh_set_sock_timeo(fd:int, tv:int, secs:int, usecs:int) -> int =
let u0 = buf_set_u64(tv, 0, secs) in
let u1 = buf_set_u64(tv, 8, usecs) in
let r1 = sys_setsockopt(fd, 1, 20, tv + ((u0 + u1) & 0), 16) in
let r2 = sys_setsockopt(fd, 1, 21, tv + ((u0 + u1) & 0), 16) in
(r1 + r2) & 0;
/// Iteration step writing remaining bytes of a buffer to `fd`.
effect(net_tcp, write, mmap)
/// Writes remaining buffer slice bytes to fd during write-all loop.
fn gh_write_all_step(acc:int, i:int, wctx:int) -> int =
let err = buf_u64(wctx, 32) in
let off = buf_u64(wctx, 24) in
let total = buf_u64(wctx, 16) in
(err != 0 || off >= total) ? acc : (
let fd = buf_u64(wctx, 0) in
let buf = buf_u64(wctx, 8) in
let nw = sys_write(fd, buf + off, total - off) in
nw > 0 ? (
let _o = buf_set_u64(wctx, 24, off + nw) in
acc + nw + (_o & 0) + (i & 0)
) :
(nw == (0 - 4) || nw == (0 - 11)) ? acc : (
let _e = buf_set_u64(wctx, 32, 1) in
acc + (_e & 0)
)
);
/// Writes all `len` bytes from `buf` to `fd` using loop context `wctx`.
effect(net_tcp, write, mmap)
/// Writes all len bytes from buf to fd using context wctx.
fn gh_write_all(fd:int, buf:int, len:int, wctx:int) -> int =
len <= 0 ? 0 : (
let _init = buf_set_u64(wctx, 0, fd) + buf_set_u64(wctx, 8, buf) + buf_set_u64(wctx, 16, len) + buf_set_u64(wctx, 24, 0) + buf_set_u64(wctx, 32, 0) in
let _n = iterate(gh_write_all_step, 32, 0 + (_init & 0), wctx) in
let err = buf_u64(wctx, 32) in
let off = buf_u64(wctx, 24) in
(err == 0 && off == len) ? (off + (_n & 0)) : (0 - 1)
);
/// Iteration step pumping upstream response bytes back to the client socket.
effect(net_tcp, read, write, mmap)
/// Transfers one chunk between client and upstream proxy sockets.
fn gh_proxy_pump_step(acc:int, i:int, pctx:int) -> int =
let done = buf_u64(pctx, 24) in
done != 0 ? acc : (
let ufd = buf_u64(pctx, 0) in
let cfd = buf_u64(pctx, 8) in
let buf = buf_u64(pctx, 16) in
let nr = sys_read(ufd, buf, 16384) in
nr == (0 - 11) || nr == (0 - 110) ? (
let _d = buf_set_u64(pctx, 24, 2) in
acc + (_d & 0) + (i & 0)
) :
nr <= 0 ? (
let _d = buf_set_u64(pctx, 24, 1) in
acc + (_d & 0)
) : (
let wf = gh_write_all(cfd, buf, nr, pctx + 32) in
wf < 0 ? (
let _d = buf_set_u64(pctx, 24, 1) in
acc + (_d & 0)
) : (acc + wf)
)
);
/// Connects to the upstream port, forwards the request, and streams the response.
effect(net_tcp, read, write, close, mmap)
/// Forwards an HTTP request to upstream port and streams the response back.
fn gh_proxy_upstream(cfd:int, req:int, rlen:int, nl0:int, mem:int, up_port:int, rid_buf:int, rid_len:int, rid_ok:int, is_rw:int) -> int =
let sa_up = mem + 41088 in
let tv = mem + 41152 in
let up_resp = mem + 16384 in
let pctx = mem + 39936 in
let ufd = sys_socket(2, 1, 0) in
ufd < 0 ? 502 : (
let _to = gh_set_sock_timeo(ufd, tv, 1, 0) in
let _f = gh_p16_le(sa_up, 0, 2) in
let _p = gh_p16_be(sa_up, 2, up_port) in
let _i = buf_set_byte(sa_up, 4, 127) + buf_set_byte(sa_up, 5, 0) + buf_set_byte(sa_up, 6, 0) + buf_set_byte(sa_up, 7, 1) in
let cr = sys_connect(ufd, sa_up + ((_to + _f + _p + _i) & 0), 16) in
cr < 0 ? (
let _cl = sys_close(ufd) in
(cr == (0 - 110) || cr == (0 - 11)) ? (504 + (_cl & 0)) : (502 + (_cl & 0))
) : (
let hdr_split = (nl0 >= 0 && nl0 < rlen) ? (nl0 + 1) : rlen in
let wctx = pctx + 32 in
let cfg = mem + 39680 in
let r_w = rid_ok == 1 ? rid_len : 13 in
let rw_w = is_rw == 1 ? 26 : 0 in
let tail_w = rlen - hdr_split in
let req_tot = hdr_split + 14 + r_w + 34 + rw_w + tail_w in
let _w0 = req_tot <= 16384 ? (
  let _c0 = gh_copy(up_resp, req, hdr_split, cfg) in
  let _c1 = (buf_set_u64(up_resp, hdr_split + 0, 8315181416901127512) & 0) + buf_set_byte(up_resp, hdr_split + 8, 116) + buf_set_byte(up_resp, hdr_split + 9, 45) + buf_set_byte(up_resp, hdr_split + 10, 73) + buf_set_byte(up_resp, hdr_split + 11, 100) + buf_set_byte(up_resp, hdr_split + 12, 58) + buf_set_byte(up_resp, hdr_split + 13, 32) in
  let o2 = hdr_split + 14 in
  let _c2 = rid_ok == 1 ? gh_copy(up_resp + o2, rid_buf, rid_len, cfg) : ((buf_set_u64(up_resp, o2 + 0, 3905801972286846823) & 0) + buf_set_byte(up_resp, o2 + 8, 49) + buf_set_byte(up_resp, o2 + 9, 45) + buf_set_byte(up_resp, o2 + 10, 103) + buf_set_byte(up_resp, o2 + 11, 101) + buf_set_byte(up_resp, o2 + 12, 110)) in
  let o3 = o2 + r_w in
  let _c3 = (buf_set_u64(up_resp, o3 + 0, 7310575053460474381) & 0) + (buf_set_u64(up_resp, o3 + 8, 7595160539978359159) & 0) + (buf_set_u64(up_resp, o3 + 16, 8803819733338711406) & 0) + (buf_set_u64(up_resp, o3 + 24, 7161402270812172901) & 0) + buf_set_byte(up_resp, o3 + 32, 13) + buf_set_byte(up_resp, o3 + 33, 10) in
  let o4 = o3 + 34 in
  let _c4 = is_rw == 1 ? ((buf_set_u64(up_resp, o4 + 0, 7023193694430244184) & 0) + (buf_set_u64(up_resp, o4 + 8, 8388361638080818553) & 0) + (buf_set_u64(up_resp, o4 + 16, 3416385355042011749) & 0) + buf_set_byte(up_resp, o4 + 24, 13) + buf_set_byte(up_resp, o4 + 25, 10)) : 0 in
  let o5 = o4 + rw_w in
  let _c5 = tail_w > 0 ? gh_copy(up_resp + o5, req + hdr_split, tail_w, cfg) : 0 in
  gh_write_all(ufd, up_resp + ((_c0 + _c1 + _c2 + _c3 + _c4 + _c5) & 0), req_tot, wctx)
) : (
  let _a = gh_write_all(ufd, req, hdr_split, wctx) in
  let _b = sys_write(ufd, "X-Request-Id: ", 14) in
  let _c = rid_ok == 1 ? sys_write(ufd, rid_buf, rid_len) : sys_write(ufd, "gw-132461-gen", 13) in
  let _d = sys_write(ufd, "\r\nX-Gateway-Engine: gs-zero-libc\r\n", 34) in
  let _e = is_rw == 1 ? sys_write(ufd, "X-Gateway-Rewrite: /api/\r\n", 26) : 0 in
  let _f = tail_w > 0 ? gh_write_all(ufd, req + hdr_split, tail_w, wctx) : 0 in
  (_a < 0 || _f < 0) ? (0 - 1) : (_a + _b + _c + _d + _e + _f)
) in
_w0 < 0 ? (
let _cl = sys_close(ufd) in
502 + (_cl & 0)
) : (
let _pc = buf_set_u64(pctx, 0, ufd) + buf_set_u64(pctx, 8, cfd) + buf_set_u64(pctx, 16, up_resp) + buf_set_u64(pctx, 24, 0) in
let total = iterate(gh_proxy_pump_step, 16, 0 + ((_w0 + _pc) & 0), pctx) in
let timed_out = buf_u64(pctx, 24) == 2 ? 1 : 0 in
let _cl = sys_close(ufd) in
(total == 0 && timed_out == 1) ? (504 + (_cl & 0)) :
total <= 0 ? (502 + (_cl & 0)) :
(_cl & 0)
)
)
);
/// Returns 1 if the HTTP request method slice is `POST`.
effect(mmap) fn gh_is_post(req:int, sp1:int) -> int =
(sp1 == 4 && (buf_u64(req, 0) & 4294967295) == 1414745936) ? 1 : 0;
/// Returns 1 if the HTTP request method slice is `HEAD`.
effect(mmap) fn gh_is_head(req:int, sp1:int) -> int =
(sp1 == 4 && (buf_u64(req, 0) & 4294967295) == 1145128264) ? 1 : 0;
/// Returns 1 if the HTTP request method slice is `OPTIONS`.
effect(mmap) fn gh_is_opt(req:int, sp1:int) -> int =
(sp1 == 7 && (buf_u64(req, 0) & 72057594037927935) == 23448525506629711) ? 1 : 0;
/// Returns 1 if the HTTP request method slice is `GET`.
effect(mmap) fn gh_is_get(req:int, sp1:int) -> int =
(sp1 == 3 && buf_byte(req, 0) == 71 && buf_byte(req, 1) == 69 && buf_byte(req, 2) == 84) ? 1 : 0;
/// Returns 1 if the HTTP request method slice is `PUT`.
effect(mmap) fn gh_is_put(req:int, sp1:int) -> int =
(sp1 == 3 && buf_byte(req, 0) == 80 && buf_byte(req, 1) == 85 && buf_byte(req, 2) == 84) ? 1 : 0;
/// Returns 1 if the HTTP request method slice is `PATCH`.
effect(mmap) fn gh_is_patch(req:int, sp1:int) -> int =
(sp1 == 5 && buf_byte(req, 0) == 80 && buf_byte(req, 1) == 65 && buf_byte(req, 2) == 84 && buf_byte(req, 3) == 67 && buf_byte(req, 4) == 72) ? 1 : 0;
/// Reads, validates, authenticates, routes, and proxies one HTTP client connection.
effect(net_tcp, read, write, close, mmap, clock_gettime)
/// Handles one accepted gateway HTTP client connection end to end.
fn gh_handle_conn(cfd:int, mem:int) -> int =
let req = mem in
let st = mem + 41216 in
let cfg = mem + 39680 in
let sec = mem + 41472 in
let tv = mem + 41152 in
let _cto = gh_set_sock_timeo(cfd, tv, 1, 0) in
let rlen = sys_read(cfd, req + (_cto & 0), 16384) in
rlen <= 4 ? sys_close(cfd) : (
let _uz = gh_zero(st + 64, 64) + gh_zero(mem + 42752, 48) + buf_set_u64(mem + 47424, 0, 0) + buf_set_u64(mem + 47424, 8, 0) in
let sp1 = gh_find_ch(req, rlen, 32, cfg) in
let sp2 = sp1 >= 0 ? gh_find_ch(req + sp1 + 1, rlen - sp1 - 1, 32, cfg) : (0 - 1) in
let nl0 = gh_find_ch(req, rlen, 10, cfg) in
let path = req + sp1 + 1 in
let plen = sp2 > 0 ? sp2 : 0 in
let _hcfg = mem + 39808 in
let _uh = buf_set_u64(_hcfg, 0, req) + buf_set_u64(_hcfg, 8, rlen) + buf_set_u64(_hcfg, 16, mem) in
let _hs = nl0 >= 0 ? iterate(gh_hdr_loop_s, 64, nl0 + 1 + ((_uz + _uh) & 0), _hcfg) : 0 in
let fr = bslice_http_check_framing(buf_u64(st, 64), buf_u64(st, 88), buf_u64(st, 72), buf_u64(st, 80), 16777216) in
let path_l = gh_path_nqs(path, plen, cfg) in
let rid = gh_match_route(path, path_l) in
let meth = gh_is_get(req, sp1) == 1 ? 1 : gh_is_post(req, sp1) == 1 ? 2 : gh_is_put(req, sp1) == 1 ? 3 : gh_is_patch(req, sp1) == 1 ? 4 : 0 in
let is_rw = rid == 2 ? 1 : 0 in
let up_port = gh_route_upstream_port(rid, st) in
let jwt_ok = buf_u64(st, 112) == 1 ? gh_verify_jwt_hs256(mem + 33792, buf_u64(st, 120), sec, buf_u64(st, 32), mem) : 0 in
let rid_ok = buf_u64(st, 96) in
let rid_len = buf_u64(st, 104) in
let code =
fr != 0 ? fr :
rid == 99 ? 200 :
(gh_is_opt(req, sp1) == 1 && rid != 0) ? 403 :
rid == 20 ? 200 :
rid == 50 ? gh_cr_auth_code(meth, path, path_l, jwt_ok, mem) :
rid == 0 ? 404 :
(rid == 15 && gh_is_post(req, sp1) == 1) ? 405 :
jwt_ok == 0 ? 401 :
200 in
let rflags = is_rw | (gh_is_head(req, sp1) << 1) | ((gh_is_opt(req, sp1) == 1 && code == 403) ? 4 : 0) in
let has_idem = (code == 200 && rid != 99 && up_port > 0 && meth >= 2 && meth <= 4 && buf_u64(mem + 47424, 0) == 1) ? 1 : 0 in
let _sw =
has_idem == 1 ? (
  let now_s = gh_now_epoch(mem + 47104) in
  let phash = gh_idem_compute(mem + 47296, buf_u64(mem + 47424, 8), meth, path, path_l, mem) in
  let hit = gh_idem_lookup(mem + 47808, meth, phash, now_s, mem) in
  hit != 0 ? (
    let _fh = gh_fmt_hex16(mem + 47872, mem + 47488, cfg) in
    gh_send_idem_resp(cfd, hit, mem + 32768, rid_len, rid_ok, mem + 47488 + (_fh & 0))
  ) : (
    let prc = gh_proxy_upstream(cfd, req, rlen, nl0, mem, up_port, mem + 32768, rid_len, rid_ok, is_rw + (_hs & 0)) in
    prc == 0 ? gh_idem_store(meth, phash, 200, now_s, mem) :
    gh_send_resp(cfd, prc, mem + 32768, rid_len, rid_ok, rflags)
  )
) :
(code == 200 && rid != 99 && up_port > 0) ? (
let prc = gh_proxy_upstream(cfd, req, rlen, nl0, mem, up_port, mem + 32768, rid_len, rid_ok, is_rw + (_hs & 0)) in
prc != 0 ? gh_send_resp(cfd, prc, mem + 32768, rid_len, rid_ok, rflags) : 0
) : gh_send_resp(cfd, code, mem + 32768, rid_len, rid_ok, rflags + (_hs & 0)) in
sys_close(cfd + (_sw & 0))
);
/// Installs `SIG_IGN` for `SIGPIPE` to prevent abrupt termination on closed sockets.
effect(mmap, proc) fn gh_ignore_sigpipe(act:int) -> int =
let a = (buf_set_u64(act, 0, 1) + buf_set_u64(act, 8, 0) + buf_set_u64(act, 16, 0) + buf_set_u64(act, 24, 0)) & 0 in
sys_rt_sigaction(13, act + a, 0, 8);
/// Returns slot base address inside `mem` for concurrent connection index `idx` (0..63).
effect(mmap) fn gh_ep_slot_base(mem:int, idx:int) -> int =
mem + 131072 + idx * 36864;

/// Finds a free connection slot index (0..63), or -1 if all slots are busy.
effect(mmap) fn gh_ep_find_free_s(acc:int, i:int, mem:int) -> int =
acc >= 0 ? acc : (
buf_u64(gh_ep_slot_base(mem, i) + 32768, 0) == 0 ? i : (0 - 1)
);
/// Scans all 64 epoll connection slots via `gh_ep_find_free_s` and returns the first free slot index (0..63), or -1 if all are busy.
effect(mmap) fn gh_ep_find_free(mem:int) -> int =
iterate(gh_ep_find_free_s, 64, 0 - 1, mem);

/// Packs a 12-byte Linux x86_64 `struct epoll_event` at `ev`.
effect(mmap) fn gh_ep_put_ev(ev:int, events:int, data:int) -> int =
(gh_p32_le(ev, 0, events) + buf_set_u64(ev, 4, data)) & 0;

/// Adds, modifies, or deletes an fd on `ep` using scratch `ev`.
effect(net_tcp, mmap) fn gh_ep_ctl(ep:int, op:int, fd:int, events:int, data:int, ev:int) -> int =
op == 2 ? sys_epoll_ctl(ep, 2, fd, 0) : (
let _p = gh_ep_put_ev(ev, events, data) in
sys_epoll_ctl(ep, op, fd, ev + (_p & 0))
);

/// Iteration step scanning `buf[0..n]` for HTTP header terminator (`\r\n\r\n` or `\n\n`).
effect(mmap) fn gh_hdr_end_s(acc:int, i:int, hcfg:int) -> int =
acc > 0 ? acc : (
let buf = buf_u64(hcfg, 0) in
let n = buf_u64(hcfg, 8) in
(i + 3 < n && buf_byte(buf, i) == 13 && buf_byte(buf, i + 1) == 10 && buf_byte(buf, i + 2) == 13 && buf_byte(buf, i + 3) == 10) ? (i + 4) :
(i + 1 < n && buf_byte(buf, i) == 10 && buf_byte(buf, i + 1) == 10) ? (i + 2) : 0
);
/// Scans `buf[0..n]` using scratch `hcfg` and returns the byte offset right after `\r\n\r\n` or `\n\n`, or 0 if incomplete.
effect(mmap) fn gh_hdr_end(buf:int, n:int, hcfg:int) -> int =
n < 4 ? 0 : (
let _u = buf_set_u64(hcfg, 0, buf) + buf_set_u64(hcfg, 8, n) in
iterate(gh_hdr_end_s, n, 0 + (_u & 0), hcfg)
);

/// Closes a concurrent slot's sockets, records idempotency receipt if eligible, and frees the slot.
effect(net_tcp, write, close, mmap)
/// Closes slot sockets, stores idempotency receipt, and frees slot.
fn gh_ep_close_slot(epctx:int, idx:int, err_code:int) -> int =
let ep = buf_u64(epctx, 0) in
let mem = buf_u64(epctx, 16) in
let sb = gh_ep_slot_base(mem, idx) in
let sm = sb + 32768 in
let state = buf_u64(sm, 0) in
state == 0 ? 0 : (
let cfd = buf_u64(sm, 8) in
let ufd = buf_u64(sm, 16) in
let resp_total = buf_u64(sm, 56) in
let has_idem = buf_u64(sm, 64) in
let meth = buf_u64(sm, 72) in
let rid_len = buf_u64(sm, 80) in
let rid_ok = buf_u64(sm, 88) in
let rflags = buf_u64(sm, 104) in
let start_s = buf_u64(sm, 48) in
let phash = buf_u64(sm, 120) in
let _du = ufd >= 0 ? (sys_epoll_ctl(ep, 2, ufd, 0) + sys_close(ufd)) : 0 in
let _id = (err_code == 0 && has_idem == 1 && resp_total > 0) ? (
  let _ck = gh_copy(mem + 47808, sm + 128, 32, mem + 39680) in
  let _cr = gh_copy(mem + 47872, sm + 160, 32, mem + 39680) in
  gh_idem_store(meth, phash, 200, start_s, mem + ((_ck + _cr) & 0))
) : 0 in
let _er = (err_code != 0 && cfd >= 0) ? gh_send_resp(cfd, err_code, sb + 32960, rid_len, rid_ok, rflags) : 0 in
let _dc = ((state == 1 || state == 5) && cfd >= 0) ? sys_epoll_ctl(ep, 2, cfd, 0) : 0 in
let _cc = cfd >= 0 ? sys_close(cfd) : 0 in
let _fz = buf_set_u64(sm, 0, 0) + buf_set_u64(sm, 8, 0 - 1) + buf_set_u64(sm, 16, 0 - 1) + buf_set_u64(sm, 320, 0) + buf_set_u64(sm, 328, 0) + buf_set_u64(sm, 336, 0) in
let act = buf_u64(epctx, 48) in
let nact = act > 0 ? (act - 1) : 0 in
let _da = buf_set_u64(epctx, 48, nact) in
let _rl = (nact < 64 && buf_u64(epctx, 64) == 1 && buf_u64(epctx, 24) == 0) ? (
  buf_set_u64(epctx, 64, 0) + gh_ep_ctl(ep, 1, buf_u64(epctx, 8), 1, 128, mem + 66560)
) : 0 in
(_du + _id + _er + _dc + _cc + _fz + _da + _rl) & 0
);

/// Builds rewritten upstream HTTP request bytes into `dst` (up to 16384 B).
effect(mmap) fn gh_build_up_req(dst:int, req:int, rlen:int, nl0:int, cfg:int, rid_buf:int, rid_len:int, rid_ok:int, is_rw:int) -> int =
let hdr_split = (nl0 >= 0 && nl0 < rlen) ? (nl0 + 1) : rlen in
let r_w = rid_ok == 1 ? rid_len : 13 in
let rw_w = is_rw == 1 ? 26 : 0 in
let tail_w = rlen - hdr_split in
let req_tot = hdr_split + 14 + r_w + 34 + rw_w + tail_w in
req_tot > 16384 ? (0 - 1) : (
  let _c0 = gh_copy(dst, req, hdr_split, cfg) in
  let _c1 = (buf_set_u64(dst, hdr_split + 0, 8315181416901127512) & 0) + buf_set_byte(dst, hdr_split + 8, 116) + buf_set_byte(dst, hdr_split + 9, 45) + buf_set_byte(dst, hdr_split + 10, 73) + buf_set_byte(dst, hdr_split + 11, 100) + buf_set_byte(dst, hdr_split + 12, 58) + buf_set_byte(dst, hdr_split + 13, 32) in
  let o2 = hdr_split + 14 in
  let _c2 = rid_ok == 1 ? gh_copy(dst + o2, rid_buf, rid_len, cfg) : ((buf_set_u64(dst, o2 + 0, 3905801972286846823) & 0) + buf_set_byte(dst, o2 + 8, 49) + buf_set_byte(dst, o2 + 9, 45) + buf_set_byte(dst, o2 + 10, 103) + buf_set_byte(dst, o2 + 11, 101) + buf_set_byte(dst, o2 + 12, 110)) in
  let o3 = o2 + r_w in
  let _c3 = (buf_set_u64(dst, o3 + 0, 7310575053460474381) & 0) + (buf_set_u64(dst, o3 + 8, 7595160539978359159) & 0) + (buf_set_u64(dst, o3 + 16, 8803819733338711406) & 0) + (buf_set_u64(dst, o3 + 24, 7161402270812172901) & 0) + buf_set_byte(dst, o3 + 32, 13) + buf_set_byte(dst, o3 + 33, 10) in
  let o4 = o3 + 34 in
  let _c4 = is_rw == 1 ? ((buf_set_u64(dst, o4 + 0, 7023193694430244184) & 0) + (buf_set_u64(dst, o4 + 8, 8388361638080818553) & 0) + (buf_set_u64(dst, o4 + 16, 3416385355042011749) & 0) + buf_set_byte(dst, o4 + 24, 13) + buf_set_byte(dst, o4 + 25, 10)) : 0 in
  let o5 = o4 + rw_w in
  let _c5 = tail_w > 0 ? gh_copy(dst + o5, req + hdr_split, tail_w, cfg) : 0 in
  req_tot + ((_c0 + _c1 + _c2 + _c3 + _c4 + _c5) & 0)
);

/// Non-blocking write loop step sending buffered upstream request bytes.
effect(net_tcp, write, mmap)
/// Step writing buffered upstream request bytes non-blocking.
fn gh_ep_up_write_s(acc:int, i:int, wctx:int) -> int =
buf_u64(wctx, 24) != 0 ? acc : (
let ufd = buf_u64(wctx, 0) in
let buf = buf_u64(wctx, 8) in
let rem = buf_u64(wctx, 16) - acc in
rem <= 0 ? (let _d = buf_set_u64(wctx, 24, 1) in acc + (_d & 0)) : (
let nw = sys_write(ufd, buf + acc, rem) in
nw > 0 ? (acc + nw + (i & 0)) :
(nw == (0 - 4) || nw == (0 - 11)) ? (let _d = buf_set_u64(wctx, 24, 2) in acc + (_d & 0)) :
(let _d = buf_set_u64(wctx, 24, 3) in acc + (_d & 0))
)
);

/// Flushes buffered upstream request; transitions slot to `UP_READ` (state 4) or waits on `EPOLLOUT`.
effect(net_tcp, write, close, mmap)
/// Flushes upstream request or registers EPOLLOUT on slot.
fn gh_ep_up_write(epctx:int, idx:int, is_add:int) -> int =
let ep = buf_u64(epctx, 0) in
let mem = buf_u64(epctx, 16) in
let ev = mem + 66560 in
let sb = gh_ep_slot_base(mem, idx) in
let sm = sb + 32768 in
let ufd = buf_u64(sm, 16) in
let wlen = buf_u64(sm, 32) in
let woff = buf_u64(sm, 40) in
let wctx = mem + 39936 in
let _wi = buf_set_u64(wctx, 0, ufd) + buf_set_u64(wctx, 8, sb + 16384) + buf_set_u64(wctx, 16, wlen) + buf_set_u64(wctx, 24, 0) in
let noff = iterate(gh_ep_up_write_s, 16, woff + (_wi & 0), wctx) in
let stw = buf_u64(wctx, 24) in
let _uo = buf_set_u64(sm, 40, noff) in
stw == 3 ? gh_ep_close_slot(epctx, idx, 502) :
noff >= wlen ? (
  let _ns = buf_set_u64(sm, 0, 4) in
  let _ec = gh_ep_ctl(ep, is_add == 1 ? 1 : 3, ufd, 1, (idx << 1) | 1, ev) in
  (_ns + _ec + _uo) & 0
) : (
  let _ns = buf_set_u64(sm, 0, 3) in
  let _ec = gh_ep_ctl(ep, is_add == 1 ? 1 : 3, ufd, 4, (idx << 1) | 1, ev) in
  (_ns + _ec + _uo) & 0
);

/// Completes non-blocking upstream `connect()` by checking `SO_ERROR`.
effect(net_tcp, write, close, mmap)
/// Checks SO_ERROR to complete non-blocking upstream connect.
fn gh_ep_up_connect(epctx:int, idx:int) -> int =
let mem = buf_u64(epctx, 16) in
let sb = gh_ep_slot_base(mem, idx) in
let sm = sb + 32768 in
let ufd = buf_u64(sm, 16) in
let so_err = mem + 66624 in
let _si = buf_set_u64(so_err, 0, 0) + buf_set_u64(so_err, 8, 4) in
let gr = sys_getsockopt(ufd, 1, 4, so_err + (_si & 0), so_err + 8) in
(gr < 0 || gh_u32_le(so_err, 0) != 0) ? gh_ep_close_slot(epctx, idx, 502) :
gh_ep_up_write(epctx, idx, 0);

/// Non-blocking write step draining buffered response bytes to client socket (`CLI_WRITE`).
effect(net_tcp, write, mmap)
/// Step writing buffered response bytes non-blocking to client socket.
fn gh_ep_cli_write_s(acc:int, i:int, wctx:int) -> int =
buf_u64(wctx, 24) != 0 ? acc : (
let cfd = buf_u64(wctx, 0) in
let buf = buf_u64(wctx, 8) in
let rem = buf_u64(wctx, 16) - acc in
rem <= 0 ? (let _d = buf_set_u64(wctx, 24, 1) in acc + (_d & 0)) : (
let nw = sys_write(cfd, buf + acc, rem) in
nw > 0 ? (acc + nw + (i & 0)) :
(nw == (0 - 4) || nw == (0 - 11)) ? (let _d = buf_set_u64(wctx, 24, 2) in acc + (_d & 0)) :
(let _d = buf_set_u64(wctx, 24, 3) in acc + (_d & 0))
)
);

/// Transitions a concurrent slot into `CLI_WRITE` (state 5) when client socket returns EAGAIN/partial.
effect(net_tcp, close, mmap)
/// Parks remaining response chunk in slot buffer and arms EPOLLOUT on client socket.
fn gh_ep_enter_cli_write(epctx:int, idx:int, wlen:int, woff:int, eof_flag:int) -> int =
let ep = buf_u64(epctx, 0) in
let mem = buf_u64(epctx, 16) in
let ev = mem + 66560 in
let sm = gh_ep_slot_base(mem, idx) + 32768 in
let cfd = buf_u64(sm, 8) in
let ufd = buf_u64(sm, 16) in
let _du = ufd >= 0 ? (
  eof_flag == 1 ? (sys_epoll_ctl(ep, 2, ufd, 0) + sys_close(ufd) + buf_set_u64(sm, 16, 0 - 1)) :
  sys_epoll_ctl(ep, 2, ufd, 0)
) : 0 in
let _st = buf_set_u64(sm, 0, 5) + buf_set_u64(sm, 320, wlen) + buf_set_u64(sm, 328, woff) + buf_set_u64(sm, 336, eof_flag) in
let _ec = gh_ep_ctl(ep, 1, cfd, 4, idx << 1, ev) in
_ec < 0 ? gh_ep_close_slot(epctx, idx, 0) : ((_du + _st + _ec) & 0);

/// Handles writable client socket event (`CLI_WRITE`, state 5).
effect(net_tcp, write, close, mmap)
/// Flushes buffered response bytes to slow client or returns slot to UP_READ.
fn gh_ep_cli_write(epctx:int, idx:int) -> int =
let ep = buf_u64(epctx, 0) in
let mem = buf_u64(epctx, 16) in
let ev = mem + 66560 in
let sb = gh_ep_slot_base(mem, idx) in
let sm = sb + 32768 in
let cfd = buf_u64(sm, 8) in
let ufd = buf_u64(sm, 16) in
let wlen = buf_u64(sm, 320) in
let woff = buf_u64(sm, 328) in
let eof_flag = buf_u64(sm, 336) in
let wctx = mem + 39936 in
let _wi = buf_set_u64(wctx, 0, cfd) + buf_set_u64(wctx, 8, sb + 16384) + buf_set_u64(wctx, 16, wlen) + buf_set_u64(wctx, 24, 0) in
let noff = iterate(gh_ep_cli_write_s, 16, woff + (_wi & 0), wctx) in
let stw = buf_u64(wctx, 24) in
let _uo = buf_set_u64(sm, 328, noff) in
stw == 3 ? gh_ep_close_slot(epctx, idx, 0) :
noff < wlen ? (_uo & 0) :
(
  let _dc = sys_epoll_ctl(ep, 2, cfd, 0) in
  (eof_flag == 1 || ufd < 0) ? gh_ep_close_slot(epctx, idx, 0 + ((_dc + _uo) & 0)) : (
    let _st = buf_set_u64(sm, 0, 4) + buf_set_u64(sm, 320, 0) + buf_set_u64(sm, 328, 0) + buf_set_u64(sm, 336, 0) in
    let _eu = gh_ep_ctl(ep, 1, ufd, 1, (idx << 1) | 1, ev) in
    _eu < 0 ? gh_ep_close_slot(epctx, idx, 0) : ((_dc + _st + _eu + _uo) & 0)
  )
);

/// Iteration step draining non-blocking upstream response chunks to client socket with `CLI_WRITE` fallback.
effect(net_tcp, read, write, mmap)
/// Step streaming upstream response chunks to client socket non-blocking.
fn gh_ep_up_read_s(acc:int, i:int, pctx:int) -> int =
buf_u64(pctx, 24) != 0 ? acc : (
let ufd = buf_u64(pctx, 0) in
let cfd = buf_u64(pctx, 8) in
let buf = buf_u64(pctx, 16) in
let nr = sys_read(ufd, buf, 16384) in
(nr == (0 - 4) || nr == (0 - 11)) ? (let _d = buf_set_u64(pctx, 24, 2) in acc + (_d & 0) + (i & 0)) :
nr == 0 ? (let _d = buf_set_u64(pctx, 24, 1) in acc + (_d & 0)) :
nr < 0 ? (let _d = buf_set_u64(pctx, 24, 3) in acc + (_d & 0)) : (
  let wctx = pctx + 48 in
  let _wi = buf_set_u64(wctx, 0, cfd) + buf_set_u64(wctx, 8, buf) + buf_set_u64(wctx, 16, nr) + buf_set_u64(wctx, 24, 0) in
  let nw = iterate(gh_ep_cli_write_s, 16, 0 + (_wi & 0), wctx) in
  let stw = buf_u64(wctx, 24) in
  stw == 3 ? (let _d = buf_set_u64(pctx, 24, 4) in acc + (_d & 0)) :
  nw < nr ? (
    let _d = buf_set_u64(pctx, 24, 5) + buf_set_u64(pctx, 32, nr) + buf_set_u64(pctx, 40, nw) in
    acc + nr + (_d & 0)
  ) : (acc + nr)
)
);

/// Handles readable upstream socket event (`UP_READ`).
effect(net_tcp, read, write, close, mmap)
/// Handles readable upstream socket event for concurrent slot.
fn gh_ep_up_read(epctx:int, idx:int) -> int =
let mem = buf_u64(epctx, 16) in
let sb = gh_ep_slot_base(mem, idx) in
let sm = sb + 32768 in
let ufd = buf_u64(sm, 16) in
let cfd = buf_u64(sm, 8) in
let prev = buf_u64(sm, 56) in
let pctx = mem + 39936 in
let _pi = buf_set_u64(pctx, 0, ufd) + buf_set_u64(pctx, 8, cfd) + buf_set_u64(pctx, 16, sb + 16384) + buf_set_u64(pctx, 24, 0) + buf_set_u64(pctx, 32, 0) + buf_set_u64(pctx, 40, 0) in
let got = iterate(gh_ep_up_read_s, 8, 0 + (_pi & 0), pctx) in
let total = prev + got in
let _ut = buf_set_u64(sm, 56, total) in
let why = buf_u64(pctx, 24) in
why == 2 ? (_ut & 0) :
why == 5 ? gh_ep_enter_cli_write(epctx, idx, buf_u64(pctx, 32), buf_u64(pctx, 40), 0 + (_ut & 0)) :
why == 1 ? gh_ep_close_slot(epctx, idx, total > 0 ? 0 : 502) :
why == 3 ? gh_ep_close_slot(epctx, idx, total > 0 ? 0 : 502) :
why == 4 ? gh_ep_close_slot(epctx, idx, 0) :
(_ut & 0);

/// Parses a completed client HTTP request, enforces auth/idempotency, and responds or starts non-blocking upstream proxy.
effect(net_tcp, read, write, close, mmap, clock_gettime)
/// Validates auth/idempotency and replies or opens upstream socket.
fn gh_ep_process_req(epctx:int, idx:int) -> int =
let ep = buf_u64(epctx, 0) in
let mem = buf_u64(epctx, 16) in
let ev = mem + 66560 in
let sb = gh_ep_slot_base(mem, idx) in
let sm = sb + 32768 in
let req = sb in
let rlen = buf_u64(sm, 24) in
let cfd = buf_u64(sm, 8) in
let st = mem + 41216 in
let cfg = mem + 39680 in
let sec = mem + 41472 in
let _pip = buf_set_u64(mem + 42752, 48, buf_u64(sm, 112)) in
let _uz = gh_zero(st + 64, 64) + gh_zero(mem + 42752, 48) + buf_set_u64(mem + 47424, 0, 0) + buf_set_u64(mem + 47424, 8, 0) in
let sp1 = gh_find_ch(req, rlen, 32, cfg) in
let sp2 = sp1 >= 0 ? gh_find_ch(req + sp1 + 1, rlen - sp1 - 1, 32, cfg) : (0 - 1) in
let nl0 = gh_find_ch(req, rlen, 10, cfg) in
let path = req + sp1 + 1 in
let plen = sp2 > 0 ? sp2 : 0 in
let _hcfg = mem + 39808 in
let _uh = buf_set_u64(_hcfg, 0, req) + buf_set_u64(_hcfg, 8, rlen) + buf_set_u64(_hcfg, 16, mem) in
let _hs = nl0 >= 0 ? iterate(gh_hdr_loop_s, 64, nl0 + 1 + ((_pip + _uz + _uh) & 0), _hcfg) : 0 in
let fr = bslice_http_check_framing(buf_u64(st, 64), buf_u64(st, 88), buf_u64(st, 72), buf_u64(st, 80), 16777216) in
let path_l = gh_path_nqs(path, plen, cfg) in
let rid = gh_match_route(path, path_l) in
let meth = gh_is_get(req, sp1) == 1 ? 1 : gh_is_post(req, sp1) == 1 ? 2 : gh_is_put(req, sp1) == 1 ? 3 : gh_is_patch(req, sp1) == 1 ? 4 : 0 in
let is_rw = rid == 2 ? 1 : 0 in
let up_port = gh_route_upstream_port(rid, st) in
let jwt_ok = buf_u64(st, 112) == 1 ? gh_verify_jwt_hs256(mem + 33792, buf_u64(st, 120), sec, buf_u64(st, 32), mem) : 0 in
let rid_ok = buf_u64(st, 96) in
let rid_len = buf_u64(st, 104) in
let code =
fr != 0 ? fr :
rid == 99 ? 200 :
(gh_is_opt(req, sp1) == 1 && rid != 0) ? 403 :
rid == 20 ? 200 :
rid == 50 ? gh_cr_auth_code(meth, path, path_l, jwt_ok, mem) :
rid == 0 ? 404 :
(rid == 15 && gh_is_post(req, sp1) == 1) ? 405 :
jwt_ok == 0 ? 401 :
200 in
let rflags = is_rw | (gh_is_head(req, sp1) << 1) | ((gh_is_opt(req, sp1) == 1 && code == 403) ? 4 : 0) in
let has_idem = (code == 200 && rid != 99 && up_port > 0 && meth >= 2 && meth <= 4 && buf_u64(mem + 47424, 0) == 1) ? 1 : 0 in
let _crid = rid_ok == 1 ? gh_copy(sb + 32960, mem + 32768, rid_len <= 128 ? rid_len : 128, cfg) : 0 in
let _sm0 = buf_set_u64(sm, 80, rid_len <= 128 ? rid_len : 128) + buf_set_u64(sm, 88, rid_ok) + buf_set_u64(sm, 96, is_rw) + buf_set_u64(sm, 104, rflags) + buf_set_u64(sm, 72, meth) + buf_set_u64(sm, 64, 0) in
let _dc = sys_epoll_ctl(ep, 2, cfd, 0) in
let _st_det = buf_set_u64(sm, 0, 2) in
(code == 200 && rid != 99 && up_port > 0) ? (
  let now_s = gh_now_epoch(mem + 47104) in
  let phash = has_idem == 1 ? gh_idem_compute(mem + 47296, buf_u64(mem + 47424, 8), meth, path, path_l, mem) : 0 in
  let hit = has_idem == 1 ? gh_idem_lookup(mem + 47808, meth, phash, now_s, mem) : 0 in
  hit != 0 ? (
    let _fh = gh_fmt_hex16(mem + 47872, mem + 47488, cfg) in
    let _sr = gh_send_idem_resp(cfd, hit, sb + 32960, rid_len, rid_ok, mem + 47488 + (_fh & 0)) in
    gh_ep_close_slot(epctx, idx, 0 + ((_sr + _hs + _crid + _sm0 + _dc + _st_det) & 0))
  ) : (
    let _si = has_idem == 1 ? (
      buf_set_u64(sm, 64, 1) +
      buf_set_u64(sm, 120, phash) +
      buf_set_u64(sm, 48, now_s) +
      gh_copy(sm + 128, mem + 47808, 32, cfg) +
      gh_copy(sm + 160, mem + 47872, 32, cfg)
    ) : buf_set_u64(sm, 48, now_s) in
    let wlen = gh_build_up_req(sb + 16384, req, rlen, nl0, cfg, sb + 32960, rid_len, rid_ok, is_rw) in
    wlen < 0 ? gh_ep_close_slot(epctx, idx, 502 + ((_si + _hs + _crid + _sm0 + _dc + _st_det) & 0)) : (
      let ufd = sys_socket(2, 2049, 0) in
      ufd < 0 ? gh_ep_close_slot(epctx, idx, 502) : (
        let sa_up = mem + 41088 in
        let _f = gh_p16_le(sa_up, 0, 2) in
        let _p = gh_p16_be(sa_up, 2, up_port) in
        let _i = buf_set_byte(sa_up, 4, 127) + buf_set_byte(sa_up, 5, 0) + buf_set_byte(sa_up, 6, 0) + buf_set_byte(sa_up, 7, 1) in
        let cr = sys_connect(ufd, sa_up + ((_f + _p + _i) & 0), 16) in
        (cr == 0 || cr == (0 - 115)) ? (
          let _su = buf_set_u64(sm, 16, ufd) + buf_set_u64(sm, 32, wlen) + buf_set_u64(sm, 40, 0) + buf_set_u64(sm, 56, 0) in
          cr == 0 ? gh_ep_up_write(epctx, idx, 1 + ((_su + _si) & 0)) : (
            let _ec = gh_ep_ctl(ep, 1, ufd, 4, (idx << 1) | 1, ev) in
            (_su + _si + _ec) & 0
          )
        ) : (
          let _cu = sys_close(ufd) in
          gh_ep_close_slot(epctx, idx, (cr == (0 - 110) || cr == (0 - 11)) ? 504 : 502 + (_cu & 0))
        )
      )
    )
  )
) : (
  let _sr = gh_send_resp(cfd, code, sb + 32960, rid_len, rid_ok, rflags + ((_hs + _crid + _sm0 + _dc + _st_det) & 0)) in
  gh_ep_close_slot(epctx, idx, 0 + (_sr & 0))
);

/// Handles readable client socket event (`CLI_READ`).
effect(net_tcp, read, write, close, mmap, clock_gettime)
/// Reads non-blocking client HTTP request bytes until header end.
fn gh_ep_cli_read(epctx:int, idx:int) -> int =
let mem = buf_u64(epctx, 16) in
let sb = gh_ep_slot_base(mem, idx) in
let sm = sb + 32768 in
let cfd = buf_u64(sm, 8) in
let rlen = buf_u64(sm, 24) in
let rem = 16384 - rlen in
rem <= 0 ? gh_ep_process_req(epctx, idx) : (
let nr = sys_read(cfd, sb + rlen, rem) in
(nr == (0 - 4) || nr == (0 - 11)) ? 0 :
nr <= 0 ? gh_ep_close_slot(epctx, idx, 0) : (
let nrlen = rlen + nr in
let _ur = buf_set_u64(sm, 24, nrlen) in
let he = gh_hdr_end(sb, nrlen + (_ur & 0), mem + 39808) in
(he > 0 || nrlen >= 16384) ? (
  nrlen <= 4 ? gh_ep_close_slot(epctx, idx, 0) : gh_ep_process_req(epctx, idx)
) : 0
)
);

/// Accepts up to 64 pending non-blocking client connections into free slots.
effect(net_tcp, read, write, close, mmap, clock_gettime)
/// Accepts pending non-blocking client connections into free slots.
fn gh_ep_accept_s(acc:int, i:int, epctx:int) -> int =
let ep = buf_u64(epctx, 0) in
let lfd = buf_u64(epctx, 8) in
(buf_u64(epctx, 24) != 0 || buf_u64(epctx, 32) >= buf_u64(epctx, 40)) ? acc :
buf_u64(epctx, 48) >= 64 ? (
  let _pl = buf_u64(epctx, 64) == 0 ? (sys_epoll_ctl(ep, 2, lfd, 0) + buf_set_u64(epctx, 64, 1)) : 0 in
  acc + (_pl & 0)
) : (
let mem = buf_u64(epctx, 16) in
let sa_cli = mem + 42640 in
let sa_clen = mem + 42656 in
let _sa0 = gh_zero(sa_cli, 16) + buf_set_u64(sa_clen, 0, 16) in
let cfd = sys_accept4(lfd, sa_cli + (_sa0 & 0), sa_clen, 2048) in
cfd == (0 - 4) ? (let _d = buf_set_u64(epctx, 24, 1) in acc + (_d & 0) + (i & 0)) :
cfd < 0 ? acc : (
let idx = gh_ep_find_free(mem) in
idx < 0 ? (let _cl = sys_close(cfd) in acc + (_cl & 0)) : (
let sb = gh_ep_slot_base(mem, idx) in
let sm = sb + 32768 in
let now_s = buf_u64(epctx, 56) in
let _si =
  buf_set_u64(sm, 0, 1) +
  buf_set_u64(sm, 8, cfd) +
  buf_set_u64(sm, 16, 0 - 1) +
  buf_set_u64(sm, 24, 0) +
  buf_set_u64(sm, 32, 0) +
  buf_set_u64(sm, 40, 0) +
  buf_set_u64(sm, 48, now_s) +
  buf_set_u64(sm, 56, 0) +
  buf_set_u64(sm, 64, 0) +
  buf_set_u64(sm, 112, gh_u32_le(sa_cli, 4)) in
let _ea = gh_ep_ctl(ep, 1, cfd, 1, idx << 1, mem + 66560) in
let nact = buf_u64(epctx, 48) + 1 in
let _ia = buf_set_u64(epctx, 32, buf_u64(epctx, 32) + 1) + buf_set_u64(epctx, 48, nact) in
let _pl = (nact >= 64 && buf_u64(epctx, 64) == 0) ? (sys_epoll_ctl(ep, 2, lfd, 0) + buf_set_u64(epctx, 64, 1)) : 0 in
acc + 1 + ((_si + _ea + _ia + _pl) & 0)
)
)
);

/// Iteration step sweeping timed-out concurrent slots (>2s deadline).
effect(net_tcp, write, close, mmap)
/// Closes concurrent slots exceeding the 2s deadline.
fn gh_ep_sweep_s(acc:int, i:int, epctx:int) -> int =
let mem = buf_u64(epctx, 16) in
let sm = gh_ep_slot_base(mem, i) + 32768 in
let state = buf_u64(sm, 0) in
state == 0 ? acc : (
let now_s = buf_u64(epctx, 56) in
let start_s = buf_u64(sm, 48) in
(now_s < start_s || now_s - start_s < 2) ? acc : (
let resp_total = buf_u64(sm, 56) in
let ec = (state == 2 || state == 3 || (state == 4 && resp_total == 0)) ? 504 : 0 in
let _cl = gh_ep_close_slot(epctx, i, ec) in
acc + 1 + (_cl & 0)
)
);

/// Iteration step dispatching one ready epoll event.
effect(net_tcp, read, write, close, mmap, clock_gettime)
/// Dispatches one ready epoll event to accept or slot handler.
fn gh_ep_dispatch_s(acc:int, i:int, epctx:int) -> int =
let mem = buf_u64(epctx, 16) in
let e = mem + 65536 + i * 12 in
let ev_mask = gh_u32_le(e, 0) in
let ev_data = buf_u64(e, 4) in
ev_data == 128 ? (
  let _na = iterate(gh_ep_accept_s, 64, 0, epctx) in
  acc + (_na & 0)
) : (
  let idx = ev_data >> 1 in
  let is_up = ev_data & 1 in
  (idx < 0 || idx >= 64) ? acc : (
    let sm = gh_ep_slot_base(mem, idx) + 32768 in
    let state = buf_u64(sm, 0) in
    state == 0 ? acc :
    (is_up == 0 && state == 1) ? (
      let _r = gh_ep_cli_read(epctx, idx) in
      acc + (_r & 0)
    ) :
    (is_up == 0 && state == 5) ? (
      let _w = ((ev_mask & 24) != 0 && (ev_mask & 4) == 0) ? gh_ep_close_slot(epctx, idx, 0) : gh_ep_cli_write(epctx, idx) in
      acc + (_w & 0)
    ) :
    (is_up == 1 && state == 2) ? (
      let _c = gh_ep_up_connect(epctx, idx) in
      acc + (_c & 0)
    ) :
    (is_up == 1 && state == 3) ? (
      let _w = gh_ep_up_write(epctx, idx, 0) in
      acc + (_w & 0)
    ) :
    (is_up == 1 && state == 4) ? (
      let _r = gh_ep_up_read(epctx, idx) in
      acc + (_r & 0)
    ) :
    ((ev_mask & 24) != 0) ? (
      let _cl = gh_ep_close_slot(epctx, idx, 0) in
      acc + (_cl & 0)
    ) : acc
  )
);

/// Single tick of the non-blocking `epoll` gateway event loop.
effect(net_tcp, read, write, close, mmap, clock_gettime)
/// Runs one epoll_wait tick and timeout sweep for gateway loop.
fn gh_ep_loop_s(acc:int, i:int, epctx:int) -> int =
let drain = buf_u64(epctx, 24) in
let accepted = buf_u64(epctx, 32) in
let max_req = buf_u64(epctx, 40) in
let active = buf_u64(epctx, 48) in
((drain != 0 || accepted >= max_req) && active == 0) ? acc : (
let ep = buf_u64(epctx, 0) in
let mem = buf_u64(epctx, 16) in
let tmo = active > 0 ? 200 : 1000 in
let nev = sys_epoll_wait(ep, mem + 65536, 64, tmo) in
nev == (0 - 4) ? (let _d = buf_set_u64(epctx, 24, 1) in acc + (_d & 0) + (i & 0)) : (
let now_s = gh_now_epoch(mem + 47104) in
let _un = buf_set_u64(epctx, 56, now_s) in
let _nd = nev > 0 ? iterate(gh_ep_dispatch_s, nev, 0 + (_un & 0), epctx) : 0 in
let _sw = buf_u64(epctx, 48) > 0 ? iterate(gh_ep_sweep_s, 64, 0, epctx) : 0 in
acc + (nev > 0 ? nev : 0) + ((_nd + _sw) & 0)
)
);

/// Binds, listens, and serves up to `max_req` HTTP connections concurrently via non-blocking `epoll`.
effect(net_tcp, read, write, close, mmap, proc, clock_gettime)
fn gh_serve(mem:int, port:int, max_req:int) -> int =
let sa = mem + 40960 in
let epctx = mem + 66688 in
let opt = mem + 41024 in
let _sig = gh_ignore_sigpipe(mem + 40832) in
let _f = gh_p16_le(sa, 0, 2) in
let _p = gh_p16_be(sa, 2, port) in
let _i = buf_set_byte(sa, 4, 127) + buf_set_byte(sa, 5, 0) + buf_set_byte(sa, 6, 0) + buf_set_byte(sa, 7, 1) in
let lfd = sys_socket(2, 2049, 0 + ((_sig + _f + _p + _i) & 0)) in
let _o = gh_p32_le(opt, 0, 1) in
let _so = lfd >= 0 ? sys_setsockopt(lfd, 1, 2, opt + (_o & 0), 4) : 0 in
let br = lfd >= 0 ? sys_bind(lfd, sa, 16 + (_so & 0)) : (0 - 1) in
let lr = br == 0 ? sys_listen(lfd, 256) : (0 - 1) in
let ep = lr == 0 ? sys_epoll_create1(524288) : (0 - 1) in
let _ea = ep >= 0 ? gh_ep_ctl(ep, 1, lfd, 1, 128, mem + 66560) : (0 - 1) in
(lr != 0 || ep < 0 || _ea < 0) ? (
let _ce = ep >= 0 ? sys_close(ep) : 0 in
let _cl = lfd >= 0 ? sys_close(lfd) : 0 in
let _w = sys_write(2, "GW_HTTP_BIND_FAIL\n", 18) in
2 + ((_ce + _cl + _w) & 0)
) : (
let _s0 =
  buf_set_u64(epctx, 0, ep) +
  buf_set_u64(epctx, 8, lfd) +
  buf_set_u64(epctx, 16, mem) +
  buf_set_u64(epctx, 24, 0) +
  buf_set_u64(epctx, 32, 0) +
  buf_set_u64(epctx, 40, max_req) +
  buf_set_u64(epctx, 48, 0) +
  buf_set_u64(epctx, 56, gh_now_epoch(mem + 47104)) +
  buf_set_u64(epctx, 64, 0) in
let _wr = sys_write(1, "GW_HTTP_READY\n", 14) in
let _ac = iterate(gh_ep_loop_s, max_req * 4 + 128, 0 + ((_s0 + _wr) & 0), epctx) in
let _cl = sys_close(lfd) in
let _ce = sys_close(ep) in
let _dw = buf_u64(epctx, 24) != 0 ? sys_write(1, "GW_HTTP_DRAIN_OK\n", 17) : 0 in
(_ac >= 0 && _cl == 0 && _ce == 0) ? (0 + (_dw & 0)) : 1
);
/// Runs embedded self-tests for Base64url, SHA-256, HMAC, JWT, framing, and routing.
effect(mmap) fn gh_selftest(mem:int) -> int =
let ctx = mem + 38912 in
let pad = mem + 39424 in
let cfg = mem + 39680 in
let src = mem + 32000 in
let out = mem + 35840 in
let _ua = buf_set_byte(src, 0, 97) + buf_set_byte(src, 1, 98) + buf_set_byte(src, 2, 99) in
let _h = gh_sha256(src, 3 + (_ua & 0), out, ctx, pad, cfg) in
let t1 = ((buf_u64(out, 0) & 4294967295) == 3205920954) ? 1 : 0 in
let t2 = bslice_http_check_framing(1, 1, 1, 10, 16777216) == 400 ? 1 : 0 in
let t3 = bslice_http_check_framing(1, 0, 2, 10, 16777216) == 400 ? 1 : 0 in
let t4 = bslice_http_check_framing(1, 0, 1, 20000000, 16777216) == 413 ? 1 : 0 in
let t5 = bslice_rid_char_ok(65) == 1 && bslice_rid_char_ok(13) == 0 && bslice_rid_char_ok(10) == 0 ? 1 : 0 in
let t6 = gh_b64u_val(65) == 0 && gh_b64u_val(97) == 26 && gh_b64u_val(45) == 62 && gh_b64u_val(95) == 63 ? 1 : 0 in
let _mu = buf_set_u64(mem + 41216, 40, 18096) + buf_set_u64(mem + 41216, 48, 18106) + buf_set_u64(mem + 41216, 56, 18107) + buf_set_u64(mem + 41216, 128, 18108) in
let t7 = (gh_route_upstream_port(1, mem + 41216) == 18096 && gh_route_upstream_port(15, mem + 41216) == 18106 && gh_route_upstream_port(20, mem + 41216) == 18107 && gh_route_upstream_port(25, mem + 41216) == 18108) ? 1 : 0 in
let _mz = buf_set_u64(mem + 41216, 128, 0) in
let t8 = gh_route_upstream_port(25, mem + 41216) == 18096 ? 1 : 0 in
let _pq0 = (buf_set_u64(src, 0, 3400629139645948207) & 0) in
let _pq8 = (buf_set_u64(src, 8, 7449356623370086753) & 0) in
let _pq16 = (buf_set_u64(src, 16, 7306916055160681061) & 0) in
let _pq24 = buf_set_byte(src, 24, 61) + buf_set_byte(src, 25, 49) in
let _pqa = _pq0 + _pq8 + _pq16 + _pq24 in
let t9 = (gh_path_nqs(src + (_pqa & 0), 26, cfg) == 19 && gh_match_route(src, 19) == 1) ? 1 : 0 in
let _ph0 = (buf_set_u64(src, 0, 8031151192600174895) & 0) in
let _ph8 = (buf_set_u64(src, 8, 7526760042811895666) & 0) in
let _pha = _ph0 + _ph8 in
let t10 = (gh_match_route(src + (_pha & 0), 16) == 99 && gh_match_route(src, 12) == 0) ? 1 : 0 in
let _pta = (buf_set_u64(src, 0, 7021802516005282095) & 0) + (buf_set_u64(src, 8, 7002381030475723630) & 0) + (buf_set_u64(src, 16, 7956018234492150627) & 0) + buf_set_byte(src, 24, 103) + buf_set_byte(src, 25, 47) + buf_set_byte(src, 26, 112) + buf_set_byte(src, 27, 97) + buf_set_byte(src, 28, 103) + buf_set_byte(src, 29, 101) in
let t11 = gh_match_route(src + (_pta & 0), 30) == 30 ? 1 : 0 in
let _plg = (buf_set_u64(src, 0, 7453294859209695535) & 0) + (buf_set_u64(src, 8, 7507345974658102121) & 0) + buf_set_byte(src, 16, 101) + buf_set_byte(src, 17, 97) + buf_set_byte(src, 18, 108) + buf_set_byte(src, 19, 116) + buf_set_byte(src, 20, 104) in
let t12_m = gh_match_route(src + (_plg & 0), 21) == 35 ? 1 : 0 in
let _mt = buf_set_u64(mem + 41216, 136, 18889) + buf_set_u64(mem + 41216, 144, 18890) in
let t12_p = (gh_route_upstream_port(30, mem + 41216) == 18889 && gh_route_upstream_port(35, mem + 41216) == 18890) ? 1 : 0 in
let t12 = (t12_m == 1 && t12_p == 1) ? 1 : 0 in
let _po = (buf_set_u64(src, 0, 7308901494692012335) & 0) + (buf_set_u64(src, 8, 8319683848551214947) & 0) in
let t13_m1 = gh_match_route(src + (_po & 0), 16) == 40 ? 1 : 0 in
let _pov = (buf_set_u64(src, 0, 3400629139645948207) & 0) + (buf_set_u64(src, 8, 7022364366345694831) & 0) + buf_set_byte(src, 16, 116) + buf_set_byte(src, 17, 117) + buf_set_byte(src, 18, 115) in
let t13_m2 = gh_match_route(src + (_pov & 0), 19) == 40 ? 1 : 0 in
let _mo1 = buf_set_u64(mem + 41216, 152, 18891) in
let t13_p1 = gh_route_upstream_port(40, mem + 41216 + (_mo1 & 0)) == 18891 ? 1 : 0 in
let _mo0 = buf_set_u64(mem + 41216, 152, 0) in
let t13_p2 = gh_route_upstream_port(40, mem + 41216 + (_mo0 & 0)) == 18096 ? 1 : 0 in
let t13 = (t13_m1 == 1 && t13_m2 == 1 && t13_p1 == 1 && t13_p2 == 1) ? 1 : 0 in
let _pm = (buf_set_u64(src, 0, 7593470497123229999) & 0) + (buf_set_u64(src, 8, 8319683848551214956) & 0) in
let t14_m1 = gh_match_route(src + (_pm & 0), 16) == 45 ? 1 : 0 in
let _pmv = (buf_set_u64(src, 0, 3400629139645948207) & 0) + (buf_set_u64(src, 8, 7022364366496948589) & 0) + buf_set_byte(src, 16, 116) + buf_set_byte(src, 17, 117) + buf_set_byte(src, 18, 115) in
let t14_m2 = gh_match_route(src + (_pmv & 0), 19) == 45 ? 1 : 0 in
let _mm1 = buf_set_u64(mem + 41216, 160, 18895) in
let t14_p1 = gh_route_upstream_port(45, mem + 41216 + (_mm1 & 0)) == 18895 ? 1 : 0 in
let _mm0 = buf_set_u64(mem + 41216, 160, 0) in
let t14_p2 = gh_route_upstream_port(45, mem + 41216 + (_mm0 & 0)) == 18096 ? 1 : 0 in
let t14 = (t14_m1 == 1 && t14_m2 == 1 && t14_p1 == 1 && t14_p2 == 1) ? 1 : 0 in
let _pcr = (buf_set_u64(src, 0, 7596555726750769455) & 0) + (buf_set_u64(src, 8, 8462656715869154917) & 0) + (buf_set_u64(src, 16, 7310583747650548581) & 0) + buf_set_byte(src, 24, 109) + buf_set_byte(src, 25, 115) in
let t15_m1 = gh_match_route(src + (_pcr & 0), 26) == 50 ? 1 : 0 in
let _pcrv = (buf_set_u64(src, 0, 3400629139645948207) & 0) + (buf_set_u64(src, 8, 8227360111772396643) & 0) + (buf_set_u64(src, 16, 3419204581076595045) & 0) + buf_set_byte(src, 24, 105) + buf_set_byte(src, 25, 116) + buf_set_byte(src, 26, 101) + buf_set_byte(src, 27, 109) + buf_set_byte(src, 28, 115) in
let t15_m2 = gh_match_route(src + (_pcrv & 0), 29) == 50 ? 1 : 0 in
let _mcr1 = buf_set_u64(mem + 41216, 168, 18892) in
let t15_p1 = gh_route_upstream_port(50, mem + 41216 + (_mcr1 & 0)) == 18892 ? 1 : 0 in
let _mcr0 = buf_set_u64(mem + 41216, 168, 0) in
let t15_p2 = gh_route_upstream_port(50, mem + 41216 + (_mcr0 & 0)) == 18096 ? 1 : 0 in
let t15 = (t15_m1 == 1 && t15_m2 == 1 && t15_p1 == 1 && t15_p2 == 1) ? 1 : 0 in
let _pia = (buf_set_u64(src, 0, 8389758808191164719) & 0) + (buf_set_u64(src, 8, 7957695015158966117) & 0) + (buf_set_u64(src, 16, 8319683848551214963) & 0) in
let t16_m1 = gh_match_route(src + (_pia & 0), 24) == 55 ? 1 : 0 in
let _piav = (buf_set_u64(src, 0, 3400629139645948207) & 0) + (buf_set_u64(src, 8, 8386109769549901417) & 0) + (buf_set_u64(src, 16, 7022364366614720361) & 0) + buf_set_byte(src, 24, 116) + buf_set_byte(src, 25, 117) + buf_set_byte(src, 26, 115) in
let t16_m2 = gh_match_route(src + (_piav & 0), 27) == 55 ? 1 : 0 in
let _mia1 = buf_set_u64(mem + 41216, 176, 18896) in
let t16_p1 = gh_route_upstream_port(55, mem + 41216 + (_mia1 & 0)) == 18896 ? 1 : 0 in
let _mia0 = buf_set_u64(mem + 41216, 176, 0) in
let t16_p2 = gh_route_upstream_port(55, mem + 41216 + (_mia0 & 0)) == 18096 ? 1 : 0 in
let t16 = (t16_m1 == 1 && t16_m2 == 1 && t16_p1 == 1 && t16_p2 == 1) ? 1 : 0 in
let _pai = (buf_set_u64(src, 0, 3400629139645948207) & 0) + (buf_set_u64(src, 8, 7449356623370086753) & 0) + buf_set_byte(src, 16, 101) + buf_set_byte(src, 17, 114) + buf_set_byte(src, 18, 115) in
let t17_m = gh_match_route(src + (_pai & 0), 19) == 1 ? 1 : 0 in
let _mai1 = buf_set_u64(mem + 41216, 184, 18897) in
let t17_p1 = gh_route_upstream_port(1, mem + 41216 + (_mai1 & 0)) == 18897 ? 1 : 0 in
let _mai0 = buf_set_u64(mem + 41216, 184, 0) in
let t17_p2 = gh_route_upstream_port(1, mem + 41216 + (_mai0 & 0)) == 18096 ? 1 : 0 in
let t17 = (t17_m == 1 && t17_p1 == 1 && t17_p2 == 1) ? 1 : 0 in
let _phr = (buf_set_u64(src, 0, 7882532104065540399) & 0) + (buf_set_u64(src, 8, 8028915850846105193) & 0) + buf_set_byte(src, 16, 121) + buf_set_byte(src, 17, 101) + buf_set_byte(src, 18, 101) + buf_set_byte(src, 19, 115) in
let t18_m1 = gh_match_route(src + (_phr & 0), 20) == 60 ? 1 : 0 in
let _phrv = (buf_set_u64(src, 0, 3400629139645948207) & 0) + (buf_set_u64(src, 8, 8463496752512594536) & 0) + buf_set_byte(src, 16, 115) in
let t18_m2 = gh_match_route(src + (_phrv & 0), 17) == 60 ? 1 : 0 in
let _mhr1 = buf_set_u64(mem + 41216, 192, 18894) in
let t18_p1 = gh_route_upstream_port(60, mem + 41216 + (_mhr1 & 0)) == 18894 ? 1 : 0 in
let _mhr0 = buf_set_u64(mem + 41216, 192, 0) in
let t18_p2 = gh_route_upstream_port(60, mem + 41216 + (_mhr0 & 0)) == 18096 ? 1 : 0 in
let t18 = (t18_m1 == 1 && t18_m2 == 1 && t18_p1 == 1 && t18_p2 == 1) ? 1 : 0 in
let tg_buf = mem + 42000 in
let svc_buf = mem + 42256 in
let rip_buf = mem + 42512 in
let st_cr = mem + 42752 in
let cr_cfg = mem + 42880 in
let tp = mem + 43072 in
let _w19a = ((buf_set_u64(tp, 0, 7377518724610744674) & 0) + (buf_set_u64(tp, 8, 7018128170539836984) & 0) + (buf_set_u64(tp, 16, 7306017496223723828) & 0) + (buf_set_u64(tp, 24, 3689066236800492597) & 0) + (buf_set_u64(tp, 32, 3702294477532049506) & 0) + (buf_set_u64(tp, 40, 7149852773204440633) & 0) + (buf_set_u64(tp, 48, 3546134345682072674) & 0) + (buf_set_u64(tp, 56, 7233120961911861862) & 0)) in
let _hc19 = gh_hex_dec32(tp + (_w19a & 0), 64, src + 64, cfg) in
let _w19u = ((buf_set_u64(tp + 128, 0, 4050765991979987505) & 0) + (buf_set_u64(tp + 128, 8, 3616721677975695661) & 0) + (buf_set_u64(tp + 128, 16, 3257284721162138675) & 0) + (buf_set_u64(tp + 128, 24, 4050765991979987505) & 0) + buf_set_byte(tp + 128, 32, 57) + buf_set_byte(tp + 128, 33, 97) + buf_set_byte(tp + 128, 34, 98) + buf_set_byte(tp + 128, 35, 99)) in
let _w19b = (buf_set_byte(tp + 192, 0, 49) + buf_set_byte(tp + 192, 1, 50) + buf_set_byte(tp + 192, 2, 51) + buf_set_byte(tp + 192, 3, 47) + buf_set_byte(tp + 192, 4, 52) + buf_set_byte(tp + 192, 5, 53) + buf_set_byte(tp + 192, 6, 54)) in
let t19 = (_hc19 == 32 && gh_ct_eq32(out, src + 64, cfg) == 1 && gh_hex_dec32(tp, 4, src + 64, cfg) == (0 - 1) && gh_is_uuid(tp + 128 + (_w19u & 0), 36) == 1 && gh_is_uuid(tp + 192 + (_w19b & 0), 7) == 0) ? 1 : 0 in
let _zcr = gh_zero(st_cr, 64) + gh_zero(cr_cfg, 128) in
let _wp20 = ((buf_set_u64(tp, 0, 7596555726750769455) & 0) + (buf_set_u64(tp, 8, 8462656715869154917) & 0) + (buf_set_u64(tp, 16, 8030604434657801061) & 0) + buf_set_byte(tp, 24, 106) + buf_set_byte(tp, 25, 101) + buf_set_byte(tp, 26, 99) + buf_set_byte(tp, 27, 116) + buf_set_byte(tp, 28, 115)) in
let t20 = (gh_cr_auth_code(2, tp + ((_zcr + _wp20) & 0), 29, 0, mem) == 401 && gh_cr_auth_code(2, tp, 29, 1, mem) == 200) ? 1 : 0 in
let _tgc = (buf_set_byte(tg_buf, 0, 116) + buf_set_byte(tg_buf, 1, 103) + buf_set_byte(tg_buf, 2, 45) + buf_set_byte(tg_buf, 3, 116) + buf_set_byte(tg_buf, 4, 111) + buf_set_byte(tg_buf, 5, 107)) + gh_sha256(tg_buf, 6, cr_cfg, ctx, pad, cfg) + buf_set_u64(cr_cfg, 96, 1) + buf_set_u64(cr_cfg, 120, 17352970) in
let _tgs = ((buf_set_u64(rip_buf, 0, 3328492409975615537) & 0) + buf_set_byte(rip_buf, 8, 50)) + buf_set_u64(st_cr, 0, 1) + buf_set_u64(st_cr, 8, 6) + buf_set_u64(st_cr, 32, 1) + buf_set_u64(st_cr, 40, 9) + buf_set_u64(st_cr, 48, 17352970) in
let _wpcl = ((buf_set_u64(tp, 0, 7596555726750769455) & 0) + (buf_set_u64(tp, 8, 8462656715869154917) & 0) + (buf_set_u64(tp, 16, 8389758808359203685) & 0) + (buf_set_u64(tp, 24, 7310520237666759269) & 0) + (buf_set_u64(tp, 32, 7291166587034756460) & 0) + (buf_set_u64(tp, 40, 7810138351711708534) & 0) + buf_set_byte(tp, 48, 97) + buf_set_byte(tp, 49, 105) + buf_set_byte(tp, 50, 109)) in
let _wpbn = ((buf_set_u64(tp + 128, 0, 7596555726750769455) & 0) + (buf_set_u64(tp + 128, 8, 8462656715869154917) & 0) + (buf_set_u64(tp + 128, 16, 8389758808359203685) & 0) + (buf_set_u64(tp + 128, 24, 7310520237666759269) & 0) + (buf_set_u64(tp + 128, 32, 7579396963186468204) & 0) + (buf_set_u64(tp + 128, 40, 3689065124639630708) & 0) + (buf_set_u64(tp + 128, 48, 3616721695222936884) & 0) + (buf_set_u64(tp + 128, 56, 3257284721162138675) & 0) + (buf_set_u64(tp + 128, 64, 3689065114988917297) & 0) + (buf_set_u64(tp + 128, 72, 7089010202065122612) & 0) + (buf_set_u64(tp + 128, 80, 7956000642103914339) & 0) + buf_set_byte(tp + 128, 88, 103)) in
let t21 = (gh_cr_auth_code(2, tp + ((_tgc + _tgs + _wpcl) & 0), 51, 0, mem) == 200 && gh_cr_auth_code(3, tp + 128 + (_wpbn & 0), 89, 0, mem) == 200 && gh_cr_auth_code(1, tp, 51, 0, mem) == 403) ? 1 : 0 in
let _np = buf_set_u64(st_cr, 48, 16777343) in
let t22_a = gh_cr_auth_code(2, tp, 51, 0, mem + (_np & 0)) == 401 ? 1 : 0 in
let _nr = buf_set_u64(st_cr, 48, 17352970) + buf_set_byte(rip_buf, 8, 57) in
let t22_b = gh_cr_auth_code(2, tp, 51, 0, mem + (_nr & 0)) == 401 ? 1 : 0 in
let _nt = buf_set_byte(rip_buf, 8, 50) + buf_set_byte(tg_buf, 0, 120) in
let t22_c = gh_cr_auth_code(2, tp, 51, 0, mem + (_nt & 0)) == 401 ? 1 : 0 in
let t22 = (t22_a == 1 && t22_b == 1 && t22_c == 1) ? 1 : 0 in
let _sv0 = gh_zero(st_cr, 64) + ((buf_set_u64(rip_buf, 0, 3328492409975615537) & 0) + buf_set_byte(rip_buf, 8, 50)) + buf_set_u64(st_cr, 32, 1) + buf_set_u64(st_cr, 40, 9) + buf_set_u64(st_cr, 48, 17352970) in
let _sv1 = (buf_set_byte(svc_buf, 0, 115) + buf_set_byte(svc_buf, 1, 97) + buf_set_byte(svc_buf, 2, 108) + buf_set_byte(svc_buf, 3, 101) + buf_set_byte(svc_buf, 4, 115) + buf_set_byte(svc_buf, 5, 45) + buf_set_byte(svc_buf, 6, 116)) + gh_sha256(svc_buf, 7, cr_cfg + 32, ctx, pad, cfg) + buf_set_u64(cr_cfg, 104, 1) in
let _sv2 = (buf_set_byte(svc_buf, 0, 108) + buf_set_byte(svc_buf, 1, 111) + buf_set_byte(svc_buf, 2, 103) + buf_set_byte(svc_buf, 3, 105) + buf_set_byte(svc_buf, 4, 115) + buf_set_byte(svc_buf, 5, 45) + buf_set_byte(svc_buf, 6, 116)) + gh_sha256(svc_buf, 7, cr_cfg + 64, ctx, pad, cfg) + buf_set_u64(cr_cfg, 112, 1) in
let _sv3 = (buf_set_byte(svc_buf, 0, 115) + buf_set_byte(svc_buf, 1, 97) + buf_set_byte(svc_buf, 2, 108) + buf_set_byte(svc_buf, 3, 101) + buf_set_byte(svc_buf, 4, 115) + buf_set_byte(svc_buf, 5, 45) + buf_set_byte(svc_buf, 6, 116)) + buf_set_u64(st_cr, 16, 1) + buf_set_u64(st_cr, 24, 7) in
let _wppr = ((buf_set_u64(tp + 256, 0, 7596555726750769455) & 0) + (buf_set_u64(tp + 256, 8, 8462656715869154917) & 0) + (buf_set_u64(tp + 256, 16, 8030604434657801061) & 0) + buf_set_byte(tp + 256, 24, 106) + buf_set_byte(tp + 256, 25, 101) + buf_set_byte(tp + 256, 26, 99) + buf_set_byte(tp + 256, 27, 116) + buf_set_byte(tp + 256, 28, 115)) in
let _wpof = ((buf_set_u64(tp + 320, 0, 7597679419228713775) & 0) + (buf_set_u64(tp + 320, 8, 3275364210844656431) & 0) + (buf_set_u64(tp + 320, 16, 8319401291259405682) & 0) + (buf_set_u64(tp + 320, 24, 3544178345454627119) & 0) + (buf_set_u64(tp + 320, 32, 3258415036362928946) & 0) + (buf_set_u64(tp + 320, 40, 3689065114988917297) & 0) + (buf_set_u64(tp + 320, 48, 3543545876300508468) & 0) + (buf_set_u64(tp + 320, 56, 4123106164818064178) & 0) + (buf_set_u64(tp + 320, 64, 7306640073177653857) & 0) + buf_set_byte(tp + 320, 72, 114) + buf_set_byte(tp + 320, 73, 115)) in
let _wpvf = ((buf_set_u64(tp + 448, 0, 7596555726750769455) & 0) + (buf_set_u64(tp + 448, 8, 8462656715869154917) & 0) + (buf_set_u64(tp + 448, 16, 7378707289084293989) & 0) + (buf_set_u64(tp + 448, 24, 3761405300615377509) & 0) + (buf_set_u64(tp + 448, 32, 3689065115056289333) & 0) + (buf_set_u64(tp + 448, 40, 3543545876300508468) & 0) + (buf_set_u64(tp + 448, 48, 3761405300577678130) & 0) + (buf_set_u64(tp + 448, 56, 7161393255856682549) & 0) + buf_set_byte(tp + 448, 64, 47) + buf_set_byte(tp + 448, 65, 118) + buf_set_byte(tp + 448, 66, 101) + buf_set_byte(tp + 448, 67, 114) + buf_set_byte(tp + 448, 68, 105) + buf_set_byte(tp + 448, 69, 102) + buf_set_byte(tp + 448, 70, 121)) in
let t23_a = (gh_cr_auth_code(2, tp + 256 + ((_sv0 + _sv1 + _sv2 + _sv3 + _wppr) & 0), 29, 0, mem) == 200 && gh_cr_auth_code(2, tp + 320 + (_wpof & 0), 74, 0, mem) == 403 && gh_cr_auth_code(2, tp, 51, 0, mem) == 401) ? 1 : 0 in
let _sv4 = (buf_set_byte(svc_buf, 0, 108) + buf_set_byte(svc_buf, 1, 111) + buf_set_byte(svc_buf, 2, 103) + buf_set_byte(svc_buf, 3, 105) + buf_set_byte(svc_buf, 4, 115) + buf_set_byte(svc_buf, 5, 45) + buf_set_byte(svc_buf, 6, 116)) in
let t23_b = (gh_cr_auth_code(2, tp + 448 + ((_sv4 + _wpvf) & 0), 71, 0, mem) == 200 && gh_cr_auth_code(2, tp + 256, 29, 0, mem) == 403) ? 1 : 0 in
let t23 = (t23_a == 1 && t23_b == 1) ? 1 : 0 in
let _un = buf_set_u64(cr_cfg, 112, 0) in
let t24 = gh_cr_auth_code(2, tp + 448, 71, 0, mem + (_un & 0)) == 401 ? 1 : 0 in
let _sp_a = buf_set_byte(src, 0, 65) + buf_set_byte(src, 1, 117) + buf_set_byte(src, 2, 88) + buf_set_byte(src, 3, 88) + buf_set_byte(src, 4, 88) + buf_set_byte(src, 5, 88) + buf_set_byte(src, 6, 88) + buf_set_byte(src, 7, 88) + buf_set_byte(src, 8, 88) + buf_set_byte(src, 9, 88) + buf_set_byte(src, 10, 88) + buf_set_byte(src, 11, 88) + buf_set_byte(src, 12, 88) + buf_set_byte(src, 13, 58) + buf_set_byte(src, 14, 32) + buf_set_byte(src, 15, 66) + buf_set_byte(src, 16, 69) + buf_set_byte(src, 17, 88) + buf_set_byte(src, 18, 88) + buf_set_byte(src, 19, 88) + buf_set_byte(src, 20, 114) + buf_set_byte(src, 21, 32) in
let _sp_ok = buf_set_byte(src + 32, 0, 97) + buf_set_byte(src + 32, 1, 117) + buf_set_byte(src + 32, 2, 116) + buf_set_byte(src + 32, 3, 104) + buf_set_byte(src + 32, 4, 111) + buf_set_byte(src + 32, 5, 114) + buf_set_byte(src + 32, 6, 105) + buf_set_byte(src + 32, 7, 122) + buf_set_byte(src + 32, 8, 97) + buf_set_byte(src + 32, 9, 116) + buf_set_byte(src + 32, 10, 105) + buf_set_byte(src + 32, 11, 111) + buf_set_byte(src + 32, 12, 110) + buf_set_byte(src + 32, 13, 58) + buf_set_byte(src + 32, 14, 32) + buf_set_byte(src + 32, 15, 98) + buf_set_byte(src + 32, 16, 101) + buf_set_byte(src + 32, 17, 97) + buf_set_byte(src + 32, 18, 114) + buf_set_byte(src + 32, 19, 101) + buf_set_byte(src + 32, 20, 114) + buf_set_byte(src + 32, 21, 32) in
let _sp_cl = buf_set_byte(src + 64, 0, 67) + buf_set_byte(src + 64, 1, 111) + buf_set_byte(src + 64, 2, 88) + buf_set_byte(src + 64, 3, 88) + buf_set_byte(src + 64, 4, 88) + buf_set_byte(src + 64, 5, 88) + buf_set_byte(src + 64, 6, 88) + buf_set_byte(src + 64, 7, 45) + buf_set_byte(src + 64, 8, 76) + buf_set_byte(src + 64, 9, 88) + buf_set_byte(src + 64, 10, 88) + buf_set_byte(src + 64, 11, 88) + buf_set_byte(src + 64, 12, 88) + buf_set_byte(src + 64, 13, 88) + buf_set_byte(src + 64, 14, 58) in
let _sp_te = buf_set_byte(src + 96, 0, 84) + buf_set_byte(src + 96, 1, 114) + buf_set_byte(src + 96, 2, 88) + buf_set_byte(src + 96, 3, 88) + buf_set_byte(src + 96, 4, 88) + buf_set_byte(src + 96, 5, 88) + buf_set_byte(src + 96, 6, 88) + buf_set_byte(src + 96, 7, 88) + buf_set_byte(src + 96, 8, 45) + buf_set_byte(src + 96, 9, 69) + buf_set_byte(src + 96, 10, 88) + buf_set_byte(src + 96, 11, 88) + buf_set_byte(src + 96, 12, 88) + buf_set_byte(src + 96, 13, 88) + buf_set_byte(src + 96, 14, 88) + buf_set_byte(src + 96, 15, 88) + buf_set_byte(src + 96, 16, 88) + buf_set_byte(src + 96, 17, 58) in
let _sp_ri = buf_set_byte(src + 128, 0, 88) + buf_set_byte(src + 128, 1, 45) + buf_set_byte(src + 128, 2, 82) + buf_set_byte(src + 128, 3, 88) + buf_set_byte(src + 128, 4, 88) + buf_set_byte(src + 128, 5, 88) + buf_set_byte(src + 128, 6, 88) + buf_set_byte(src + 128, 7, 88) + buf_set_byte(src + 128, 8, 88) + buf_set_byte(src + 128, 9, 45) + buf_set_byte(src + 128, 10, 73) + buf_set_byte(src + 128, 11, 100) + buf_set_byte(src + 128, 12, 58) in
let t25 = (gh_hdr_auth_bearer(src + (_sp_a & 0)) == 0 && gh_hdr_auth_bearer(src + 32 + (_sp_ok & 0)) == 1 && gh_hdr_cl(src + 64 + (_sp_cl & 0)) == 0 && gh_hdr_te(src + 96 + (_sp_te & 0)) == 0 && gh_hdr_rid(src + 128 + (_sp_ri & 0)) == 0) ? 1 : 0 in
let _tk = buf_set_byte(src + 160, 0, 97) + buf_set_byte(src + 160, 1, 97) + buf_set_byte(src + 160, 2, 97) + buf_set_byte(src + 160, 3, 46) + buf_set_byte(src + 160, 4, 98) + buf_set_byte(src + 160, 5, 98) + buf_set_byte(src + 160, 6, 98) + buf_set_byte(src + 160, 7, 46) + buf_set_byte(src + 160, 8, 99) + buf_set_byte(src + 160, 9, 99) + buf_set_byte(src + 160, 10, 99) in
let t26 = gh_verify_jwt_hs256(src + 160 + (_tk & 0), 11, src, 0, mem) == 0 ? 1 : 0 in
let _jk = gh_sb(mem + 41472, 0, 116) + gh_sb(mem + 41472, 1, 101) + gh_sb(mem + 41472, 2, 115) + gh_sb(mem + 41472, 3, 116) + gh_sb(mem + 41472, 4, 45) + gh_sb(mem + 41472, 5, 115) + gh_sb(mem + 41472, 6, 101) + gh_sb(mem + 41472, 7, 99) + gh_sb(mem + 41472, 8, 114) + gh_sb(mem + 41472, 9, 101) + gh_sb(mem + 41472, 10, 116) + gh_sb(mem + 41472, 11, 45) + gh_sb(mem + 41472, 12, 49) + gh_sb(mem + 41472, 13, 51) + gh_sb(mem + 41472, 14, 57) + gh_sb(mem + 41472, 15, 51) + gh_sb(mem + 41472, 16, 56) + gh_sb(mem + 41472, 17, 48) in
let _j1 = gh_sb(mem + 33792, 0, 101) + gh_sb(mem + 33792, 1, 121) + gh_sb(mem + 33792, 2, 74) + gh_sb(mem + 33792, 3, 104) + gh_sb(mem + 33792, 4, 98) + gh_sb(mem + 33792, 5, 71) + gh_sb(mem + 33792, 6, 99) + gh_sb(mem + 33792, 7, 105) + gh_sb(mem + 33792, 8, 79) + gh_sb(mem + 33792, 9, 105) + gh_sb(mem + 33792, 10, 74) + gh_sb(mem + 33792, 11, 73) + gh_sb(mem + 33792, 12, 85) + gh_sb(mem + 33792, 13, 122) + gh_sb(mem + 33792, 14, 73) + gh_sb(mem + 33792, 15, 49) + gh_sb(mem + 33792, 16, 78) + gh_sb(mem + 33792, 17, 105) + gh_sb(mem + 33792, 18, 73) + gh_sb(mem + 33792, 19, 115) + gh_sb(mem + 33792, 20, 73) + gh_sb(mem + 33792, 21, 110) + gh_sb(mem + 33792, 22, 82) + gh_sb(mem + 33792, 23, 53) + gh_sb(mem + 33792, 24, 99) + gh_sb(mem + 33792, 25, 67) + gh_sb(mem + 33792, 26, 73) + gh_sb(mem + 33792, 27, 54) + gh_sb(mem + 33792, 28, 73) + gh_sb(mem + 33792, 29, 107) + gh_sb(mem + 33792, 30, 112) + gh_sb(mem + 33792, 31, 88) + gh_sb(mem + 33792, 32, 86) + gh_sb(mem + 33792, 33, 67) + gh_sb(mem + 33792, 34, 74) + gh_sb(mem + 33792, 35, 57) + gh_sb(mem + 33792, 36, 46) + gh_sb(mem + 33792, 37, 101) + gh_sb(mem + 33792, 38, 121) + gh_sb(mem + 33792, 39, 74) + gh_sb(mem + 33792, 40, 122) + gh_sb(mem + 33792, 41, 100) + gh_sb(mem + 33792, 42, 87) + gh_sb(mem + 33792, 43, 73) + gh_sb(mem + 33792, 44, 105) + gh_sb(mem + 33792, 45, 79) + gh_sb(mem + 33792, 46, 105) + gh_sb(mem + 33792, 47, 74) + gh_sb(mem + 33792, 48, 49) + gh_sb(mem + 33792, 49, 77) + gh_sb(mem + 33792, 50, 83) + gh_sb(mem + 33792, 51, 73) + gh_sb(mem + 33792, 52, 115) + gh_sb(mem + 33792, 53, 73) + gh_sb(mem + 33792, 54, 109) + gh_sb(mem + 33792, 55, 53) + gh_sb(mem + 33792, 56, 105) + gh_sb(mem + 33792, 57, 90) + gh_sb(mem + 33792, 58, 105) + gh_sb(mem + 33792, 59, 73) + gh_sb(mem + 33792, 60, 54) + gh_sb(mem + 33792, 61, 77) + gh_sb(mem + 33792, 62, 84) + gh_sb(mem + 33792, 63, 65) + gh_sb(mem + 33792, 64, 119) + gh_sb(mem + 33792, 65, 77) + gh_sb(mem + 33792, 66, 67) + gh_sb(mem + 33792, 67, 119) + gh_sb(mem + 33792, 68, 105) + gh_sb(mem + 33792, 69, 90) + gh_sb(mem + 33792, 70, 88) + gh_sb(mem + 33792, 71, 104) + gh_sb(mem + 33792, 72, 119) + gh_sb(mem + 33792, 73, 73) + gh_sb(mem + 33792, 74, 106) + gh_sb(mem + 33792, 75, 111) + gh_sb(mem + 33792, 76, 121) + gh_sb(mem + 33792, 77, 77) + gh_sb(mem + 33792, 78, 68) + gh_sb(mem + 33792, 79, 65) + gh_sb(mem + 33792, 80, 119) + gh_sb(mem + 33792, 81, 102) + gh_sb(mem + 33792, 82, 81) + gh_sb(mem + 33792, 83, 46) + gh_sb(mem + 33792, 84, 45) + gh_sb(mem + 33792, 85, 97) + gh_sb(mem + 33792, 86, 98) + gh_sb(mem + 33792, 87, 50) + gh_sb(mem + 33792, 88, 88) + gh_sb(mem + 33792, 89, 45) + gh_sb(mem + 33792, 90, 81) + gh_sb(mem + 33792, 91, 56) + gh_sb(mem + 33792, 92, 65) + gh_sb(mem + 33792, 93, 112) + gh_sb(mem + 33792, 94, 51) + gh_sb(mem + 33792, 95, 70) + gh_sb(mem + 33792, 96, 116) + gh_sb(mem + 33792, 97, 103) + gh_sb(mem + 33792, 98, 56) + gh_sb(mem + 33792, 99, 86) + gh_sb(mem + 33792, 100, 81) + gh_sb(mem + 33792, 101, 68) + gh_sb(mem + 33792, 102, 67) + gh_sb(mem + 33792, 103, 76) + gh_sb(mem + 33792, 104, 81) + gh_sb(mem + 33792, 105, 112) + gh_sb(mem + 33792, 106, 52) + gh_sb(mem + 33792, 107, 87) + gh_sb(mem + 33792, 108, 56) + gh_sb(mem + 33792, 109, 104) + gh_sb(mem + 33792, 110, 71) + gh_sb(mem + 33792, 111, 89) + gh_sb(mem + 33792, 112, 100) + gh_sb(mem + 33792, 113, 109) + gh_sb(mem + 33792, 114, 65) + gh_sb(mem + 33792, 115, 69) + gh_sb(mem + 33792, 116, 55) + gh_sb(mem + 33792, 117, 112) + gh_sb(mem + 33792, 118, 83) + gh_sb(mem + 33792, 119, 71) + gh_sb(mem + 33792, 120, 102) + gh_sb(mem + 33792, 121, 111) + gh_sb(mem + 33792, 122, 55) + gh_sb(mem + 33792, 123, 75) + gh_sb(mem + 33792, 124, 51) + gh_sb(mem + 33792, 125, 108) + gh_sb(mem + 33792, 126, 77) in
let t27 = gh_verify_jwt_hs256_at(mem + 33792 + ((_jk + _j1) & 0), 127, mem + 41472, 18, 1500, mem) == 1 ? 1 : 0 in
let t28 = (gh_verify_jwt_hs256_at(mem + 33792, 127, mem + 41472, 18, 2000, mem) == 0 && gh_verify_jwt_hs256_at(mem + 33792, 127, mem + 41472, 18, 999, mem) == 0 && gh_verify_jwt_hs256_at(mem + 33792, 127, mem + 41472, 18, 2500, mem) == 0) ? 1 : 0 in
let _j2 = gh_sb(mem + 33792, 0, 101) + gh_sb(mem + 33792, 1, 121) + gh_sb(mem + 33792, 2, 74) + gh_sb(mem + 33792, 3, 104) + gh_sb(mem + 33792, 4, 98) + gh_sb(mem + 33792, 5, 71) + gh_sb(mem + 33792, 6, 99) + gh_sb(mem + 33792, 7, 105) + gh_sb(mem + 33792, 8, 79) + gh_sb(mem + 33792, 9, 105) + gh_sb(mem + 33792, 10, 74) + gh_sb(mem + 33792, 11, 73) + gh_sb(mem + 33792, 12, 85) + gh_sb(mem + 33792, 13, 122) + gh_sb(mem + 33792, 14, 73) + gh_sb(mem + 33792, 15, 49) + gh_sb(mem + 33792, 16, 78) + gh_sb(mem + 33792, 17, 105) + gh_sb(mem + 33792, 18, 73) + gh_sb(mem + 33792, 19, 115) + gh_sb(mem + 33792, 20, 73) + gh_sb(mem + 33792, 21, 110) + gh_sb(mem + 33792, 22, 82) + gh_sb(mem + 33792, 23, 53) + gh_sb(mem + 33792, 24, 99) + gh_sb(mem + 33792, 25, 67) + gh_sb(mem + 33792, 26, 73) + gh_sb(mem + 33792, 27, 54) + gh_sb(mem + 33792, 28, 73) + gh_sb(mem + 33792, 29, 107) + gh_sb(mem + 33792, 30, 112) + gh_sb(mem + 33792, 31, 88) + gh_sb(mem + 33792, 32, 86) + gh_sb(mem + 33792, 33, 67) + gh_sb(mem + 33792, 34, 74) + gh_sb(mem + 33792, 35, 57) + gh_sb(mem + 33792, 36, 46) + gh_sb(mem + 33792, 37, 101) + gh_sb(mem + 33792, 38, 121) + gh_sb(mem + 33792, 39, 74) + gh_sb(mem + 33792, 40, 122) + gh_sb(mem + 33792, 41, 100) + gh_sb(mem + 33792, 42, 87) + gh_sb(mem + 33792, 43, 73) + gh_sb(mem + 33792, 44, 105) + gh_sb(mem + 33792, 45, 79) + gh_sb(mem + 33792, 46, 105) + gh_sb(mem + 33792, 47, 74) + gh_sb(mem + 33792, 48, 49) + gh_sb(mem + 33792, 49, 77) + gh_sb(mem + 33792, 50, 83) + gh_sb(mem + 33792, 51, 74) + gh_sb(mem + 33792, 52, 57) + gh_sb(mem + 33792, 53, 46) + gh_sb(mem + 33792, 54, 116) + gh_sb(mem + 33792, 55, 54) + gh_sb(mem + 33792, 56, 56) + gh_sb(mem + 33792, 57, 87) + gh_sb(mem + 33792, 58, 70) + gh_sb(mem + 33792, 59, 122) + gh_sb(mem + 33792, 60, 117) + gh_sb(mem + 33792, 61, 75) + gh_sb(mem + 33792, 62, 81) + gh_sb(mem + 33792, 63, 71) + gh_sb(mem + 33792, 64, 121) + gh_sb(mem + 33792, 65, 89) + gh_sb(mem + 33792, 66, 110) + gh_sb(mem + 33792, 67, 73) + gh_sb(mem + 33792, 68, 68) + gh_sb(mem + 33792, 69, 71) + gh_sb(mem + 33792, 70, 72) + gh_sb(mem + 33792, 71, 89) + gh_sb(mem + 33792, 72, 97) + gh_sb(mem + 33792, 73, 109) + gh_sb(mem + 33792, 74, 85) + gh_sb(mem + 33792, 75, 87) + gh_sb(mem + 33792, 76, 82) + gh_sb(mem + 33792, 77, 116) + gh_sb(mem + 33792, 78, 109) + gh_sb(mem + 33792, 79, 104) + gh_sb(mem + 33792, 80, 116) + gh_sb(mem + 33792, 81, 95) + gh_sb(mem + 33792, 82, 107) + gh_sb(mem + 33792, 83, 56) + gh_sb(mem + 33792, 84, 76) + gh_sb(mem + 33792, 85, 107) + gh_sb(mem + 33792, 86, 82) + gh_sb(mem + 33792, 87, 100) + gh_sb(mem + 33792, 88, 110) + gh_sb(mem + 33792, 89, 48) + gh_sb(mem + 33792, 90, 121) + gh_sb(mem + 33792, 91, 68) + gh_sb(mem + 33792, 92, 106) + gh_sb(mem + 33792, 93, 77) + gh_sb(mem + 33792, 94, 115) + gh_sb(mem + 33792, 95, 107) + gh_sb(mem + 33792, 96, 65) in
let t29a = gh_verify_jwt_hs256_at(mem + 33792 + (_j2 & 0), 97, mem + 41472, 18, 1500, mem) == 0 ? 1 : 0 in
let _j3 = gh_sb(mem + 33792, 0, 101) + gh_sb(mem + 33792, 1, 121) + gh_sb(mem + 33792, 2, 74) + gh_sb(mem + 33792, 3, 104) + gh_sb(mem + 33792, 4, 98) + gh_sb(mem + 33792, 5, 71) + gh_sb(mem + 33792, 6, 99) + gh_sb(mem + 33792, 7, 105) + gh_sb(mem + 33792, 8, 79) + gh_sb(mem + 33792, 9, 105) + gh_sb(mem + 33792, 10, 74) + gh_sb(mem + 33792, 11, 73) + gh_sb(mem + 33792, 12, 85) + gh_sb(mem + 33792, 13, 122) + gh_sb(mem + 33792, 14, 73) + gh_sb(mem + 33792, 15, 49) + gh_sb(mem + 33792, 16, 78) + gh_sb(mem + 33792, 17, 105) + gh_sb(mem + 33792, 18, 73) + gh_sb(mem + 33792, 19, 115) + gh_sb(mem + 33792, 20, 73) + gh_sb(mem + 33792, 21, 110) + gh_sb(mem + 33792, 22, 82) + gh_sb(mem + 33792, 23, 53) + gh_sb(mem + 33792, 24, 99) + gh_sb(mem + 33792, 25, 67) + gh_sb(mem + 33792, 26, 73) + gh_sb(mem + 33792, 27, 54) + gh_sb(mem + 33792, 28, 73) + gh_sb(mem + 33792, 29, 107) + gh_sb(mem + 33792, 30, 112) + gh_sb(mem + 33792, 31, 88) + gh_sb(mem + 33792, 32, 86) + gh_sb(mem + 33792, 33, 67) + gh_sb(mem + 33792, 34, 74) + gh_sb(mem + 33792, 35, 57) + gh_sb(mem + 33792, 36, 46) + gh_sb(mem + 33792, 37, 101) + gh_sb(mem + 33792, 38, 121) + gh_sb(mem + 33792, 39, 74) + gh_sb(mem + 33792, 40, 122) + gh_sb(mem + 33792, 41, 100) + gh_sb(mem + 33792, 42, 87) + gh_sb(mem + 33792, 43, 73) + gh_sb(mem + 33792, 44, 105) + gh_sb(mem + 33792, 45, 79) + gh_sb(mem + 33792, 46, 105) + gh_sb(mem + 33792, 47, 74) + gh_sb(mem + 33792, 48, 49) + gh_sb(mem + 33792, 49, 77) + gh_sb(mem + 33792, 50, 83) + gh_sb(mem + 33792, 51, 73) + gh_sb(mem + 33792, 52, 115) + gh_sb(mem + 33792, 53, 73) + gh_sb(mem + 33792, 54, 109) + gh_sb(mem + 33792, 55, 86) + gh_sb(mem + 33792, 56, 52) + gh_sb(mem + 33792, 57, 99) + gh_sb(mem + 33792, 58, 67) + gh_sb(mem + 33792, 59, 73) + gh_sb(mem + 33792, 60, 54) + gh_sb(mem + 33792, 61, 73) + gh_sb(mem + 33792, 62, 106) + gh_sb(mem + 33792, 63, 73) + gh_sb(mem + 33792, 64, 119) + gh_sb(mem + 33792, 65, 77) + gh_sb(mem + 33792, 66, 68) + gh_sb(mem + 33792, 67, 65) + gh_sb(mem + 33792, 68, 105) + gh_sb(mem + 33792, 69, 102) + gh_sb(mem + 33792, 70, 81) + gh_sb(mem + 33792, 71, 46) + gh_sb(mem + 33792, 72, 52) + gh_sb(mem + 33792, 73, 101) + gh_sb(mem + 33792, 74, 88) + gh_sb(mem + 33792, 75, 82) + gh_sb(mem + 33792, 76, 45) + gh_sb(mem + 33792, 77, 101) + gh_sb(mem + 33792, 78, 73) + gh_sb(mem + 33792, 79, 56) + gh_sb(mem + 33792, 80, 51) + gh_sb(mem + 33792, 81, 51) + gh_sb(mem + 33792, 82, 70) + gh_sb(mem + 33792, 83, 80) + gh_sb(mem + 33792, 84, 98) + gh_sb(mem + 33792, 85, 110) + gh_sb(mem + 33792, 86, 109) + gh_sb(mem + 33792, 87, 72) + gh_sb(mem + 33792, 88, 119) + gh_sb(mem + 33792, 89, 117) + gh_sb(mem + 33792, 90, 83) + gh_sb(mem + 33792, 91, 102) + gh_sb(mem + 33792, 92, 67) + gh_sb(mem + 33792, 93, 49) + gh_sb(mem + 33792, 94, 49) + gh_sb(mem + 33792, 95, 65) + gh_sb(mem + 33792, 96, 67) + gh_sb(mem + 33792, 97, 85) + gh_sb(mem + 33792, 98, 78) + gh_sb(mem + 33792, 99, 76) + gh_sb(mem + 33792, 100, 85) + gh_sb(mem + 33792, 101, 89) + gh_sb(mem + 33792, 102, 106) + gh_sb(mem + 33792, 103, 45) + gh_sb(mem + 33792, 104, 112) + gh_sb(mem + 33792, 105, 51) + gh_sb(mem + 33792, 106, 82) + gh_sb(mem + 33792, 107, 88) + gh_sb(mem + 33792, 108, 122) + gh_sb(mem + 33792, 109, 45) + gh_sb(mem + 33792, 110, 118) + gh_sb(mem + 33792, 111, 100) + gh_sb(mem + 33792, 112, 70) + gh_sb(mem + 33792, 113, 78) + gh_sb(mem + 33792, 114, 99) in
let t29b = gh_verify_jwt_hs256_at(mem + 33792 + (_j3 & 0), 115, mem + 41472, 18, 1500, mem) == 0 ? 1 : 0 in
let _j4 = gh_sb(mem + 33792, 0, 101) + gh_sb(mem + 33792, 1, 121) + gh_sb(mem + 33792, 2, 74) + gh_sb(mem + 33792, 3, 104) + gh_sb(mem + 33792, 4, 98) + gh_sb(mem + 33792, 5, 71) + gh_sb(mem + 33792, 6, 99) + gh_sb(mem + 33792, 7, 105) + gh_sb(mem + 33792, 8, 79) + gh_sb(mem + 33792, 9, 105) + gh_sb(mem + 33792, 10, 74) + gh_sb(mem + 33792, 11, 73) + gh_sb(mem + 33792, 12, 85) + gh_sb(mem + 33792, 13, 122) + gh_sb(mem + 33792, 14, 73) + gh_sb(mem + 33792, 15, 49) + gh_sb(mem + 33792, 16, 78) + gh_sb(mem + 33792, 17, 105) + gh_sb(mem + 33792, 18, 73) + gh_sb(mem + 33792, 19, 115) + gh_sb(mem + 33792, 20, 73) + gh_sb(mem + 33792, 21, 110) + gh_sb(mem + 33792, 22, 82) + gh_sb(mem + 33792, 23, 53) + gh_sb(mem + 33792, 24, 99) + gh_sb(mem + 33792, 25, 67) + gh_sb(mem + 33792, 26, 73) + gh_sb(mem + 33792, 27, 54) + gh_sb(mem + 33792, 28, 73) + gh_sb(mem + 33792, 29, 107) + gh_sb(mem + 33792, 30, 112) + gh_sb(mem + 33792, 31, 88) + gh_sb(mem + 33792, 32, 86) + gh_sb(mem + 33792, 33, 67) + gh_sb(mem + 33792, 34, 74) + gh_sb(mem + 33792, 35, 57) + gh_sb(mem + 33792, 36, 46) + gh_sb(mem + 33792, 37, 101) + gh_sb(mem + 33792, 38, 121) + gh_sb(mem + 33792, 39, 74) + gh_sb(mem + 33792, 40, 108) + gh_sb(mem + 33792, 41, 101) + gh_sb(mem + 33792, 42, 72) + gh_sb(mem + 33792, 43, 65) + gh_sb(mem + 33792, 44, 105) + gh_sb(mem + 33792, 45, 79) + gh_sb(mem + 33792, 46, 106) + gh_sb(mem + 33792, 47, 107) + gh_sb(mem + 33792, 48, 53) + gh_sb(mem + 33792, 49, 79) + gh_sb(mem + 33792, 50, 84) + gh_sb(mem + 33792, 51, 107) + gh_sb(mem + 33792, 52, 115) + gh_sb(mem + 33792, 53, 73) + gh_sb(mem + 33792, 54, 109) + gh_sb(mem + 33792, 55, 86) + gh_sb(mem + 33792, 56, 52) + gh_sb(mem + 33792, 57, 99) + gh_sb(mem + 33792, 58, 67) + gh_sb(mem + 33792, 59, 73) + gh_sb(mem + 33792, 60, 54) + gh_sb(mem + 33792, 61, 77) + gh_sb(mem + 33792, 62, 84) + gh_sb(mem + 33792, 63, 85) + gh_sb(mem + 33792, 64, 119) + gh_sb(mem + 33792, 65, 77) + gh_sb(mem + 33792, 66, 72) + gh_sb(mem + 33792, 67, 48) + gh_sb(mem + 33792, 68, 46) + gh_sb(mem + 33792, 69, 78) + gh_sb(mem + 33792, 70, 116) + gh_sb(mem + 33792, 71, 56) + gh_sb(mem + 33792, 72, 51) + gh_sb(mem + 33792, 73, 77) + gh_sb(mem + 33792, 74, 103) + gh_sb(mem + 33792, 75, 51) + gh_sb(mem + 33792, 76, 81) + gh_sb(mem + 33792, 77, 120) + gh_sb(mem + 33792, 78, 57) + gh_sb(mem + 33792, 79, 80) + gh_sb(mem + 33792, 80, 102) + gh_sb(mem + 33792, 81, 120) + gh_sb(mem + 33792, 82, 53) + gh_sb(mem + 33792, 83, 67) + gh_sb(mem + 33792, 84, 105) + gh_sb(mem + 33792, 85, 120) + gh_sb(mem + 33792, 86, 119) + gh_sb(mem + 33792, 87, 98) + gh_sb(mem + 33792, 88, 74) + gh_sb(mem + 33792, 89, 48) + gh_sb(mem + 33792, 90, 97) + gh_sb(mem + 33792, 91, 56) + gh_sb(mem + 33792, 92, 83) + gh_sb(mem + 33792, 93, 121) + gh_sb(mem + 33792, 94, 105) + gh_sb(mem + 33792, 95, 109) + gh_sb(mem + 33792, 96, 102) + gh_sb(mem + 33792, 97, 119) + gh_sb(mem + 33792, 98, 88) + gh_sb(mem + 33792, 99, 97) + gh_sb(mem + 33792, 100, 121) + gh_sb(mem + 33792, 101, 50) + gh_sb(mem + 33792, 102, 56) + gh_sb(mem + 33792, 103, 56) + gh_sb(mem + 33792, 104, 56) + gh_sb(mem + 33792, 105, 83) + gh_sb(mem + 33792, 106, 110) + gh_sb(mem + 33792, 107, 119) + gh_sb(mem + 33792, 108, 103) + gh_sb(mem + 33792, 109, 113) + gh_sb(mem + 33792, 110, 103) + gh_sb(mem + 33792, 111, 85) in
let t29c = gh_verify_jwt_hs256_at(mem + 33792 + (_j4 & 0), 112, mem + 41472, 18, 1500, mem) == 0 ? 1 : 0 in
let t29 = (t29a == 1 && t29b == 1 && t29c == 1) ? 1 : 0 in
let _iz = gh_zero(mem + 48128, 6144) + buf_set_u64(mem + 47424, 16, 0) in
let _ik = gh_sb(mem + 47296, 0, 105) + gh_sb(mem + 47296, 1, 107) + gh_sb(mem + 47296, 2, 45) + gh_sb(mem + 47296, 3, 49) + gh_sb(mem + 47296, 4, 51) + gh_sb(mem + 47296, 5, 57) + gh_sb(mem + 47296, 6, 51) + gh_sb(mem + 47296, 7, 56) + gh_sb(mem + 47296, 8, 48) in
let _ip = gh_sb(mem + 32000, 0, 47) + gh_sb(mem + 32000, 1, 97) + gh_sb(mem + 32000, 2, 112) + gh_sb(mem + 32000, 3, 105) + gh_sb(mem + 32000, 4, 47) + gh_sb(mem + 32000, 5, 118) + gh_sb(mem + 32000, 6, 49) + gh_sb(mem + 32000, 7, 47) + gh_sb(mem + 32000, 8, 97) + gh_sb(mem + 32000, 9, 105) + gh_sb(mem + 32000, 10, 47) + gh_sb(mem + 32000, 11, 114) + gh_sb(mem + 32000, 12, 117) + gh_sb(mem + 32000, 13, 110) in
let ph30 = gh_idem_compute(mem + 47296 + ((_iz + _ik) & 0), 9, 2, mem + 32000 + (_ip & 0), 14, mem) in
let miss30 = gh_idem_lookup(mem + 47808, 2, ph30, 1500, mem) in
let _st30 = gh_idem_store(2, ph30, 200, 1500, mem) in
let hit30 = gh_idem_lookup(mem + 47808, 2, ph30, 1505 + (_st30 & 0), mem) in
let cfl30 = gh_idem_lookup(mem + 47808, 3, ph30, 1505, mem) in
let ttl30 = gh_idem_lookup(mem + 47808, 2, ph30, 1900, mem) in
let t30 = (miss30 == 0 && hit30 == 200 && cfl30 == 409 && ttl30 == 0) ? 1 : 0 in
let ok = t1 + t2 + t3 + t4 + t5 + t6 + t7 + t8 + t9 + t10 + t11 + t12 + t13 + t14 + t15 + t16 + t17 + t18 + t19 + t20 + t21 + t22 + t23 + t24 + t25 + t26 + t27 + t28 + t29 + t30 + ((_h + _mu + _mz + _mt) & 0) in
ok == 30 ? 0 : (10 + ok);
/// Iteration step finding the NUL terminator of a C string.
effect(mmap) fn gh_cstr_len_s(acc:int, i:int, p:int) -> int =
acc >= 0 ? acc : (buf_byte(p, i) == 0 ? i : (0 - 1));
/// Returns the length of a NUL-terminated C string up to 128 bytes.
effect(mmap) fn gh_cstr_len(p:int) -> int =
let r = iterate(gh_cstr_len_s, 128, (0 - 1), p) in
r < 0 ? 0 : r;

/// Initializes gateway memory, runs self-test or CLI flags, and starts the HTTP server.
effect(net_tcp, openat, read, write, close, mmap, exit_group, proc, clock_gettime)
/// CLI entry point starting the slteshka gateway HTTP server.
fn main() -> int =
let mem = sys_mmap_rw(2752512) in
let cfg = mem + 39680 in
let st = mem + 41216 in
let sec = mem + 41472 in
let argc = cli_argc() in
(argc >= 2 && (buf_byte(cli_argv_ptr(1), 0) == 45 && buf_byte(cli_argv_ptr(1), 1) == 45 && buf_byte(cli_argv_ptr(1), 2) == 115 && buf_byte(cli_argv_ptr(1), 3) == 101 && buf_byte(cli_argv_ptr(1), 4) == 108 && buf_byte(cli_argv_ptr(1), 5) == 102 && buf_byte(cli_argv_ptr(1), 10) == 0 ? 1 : 0) == 1) ? (
let rc = gh_selftest(mem) in
let _w = sys_write(1, rc == 0 ? "GW_HTTP_SELFTEST_OK checks=30\n" : "GW_HTTP_SELFTEST_FAIL\n", rc == 0 ? 30 : 22) in
sys_exit(rc + (_w & 0))
) : (
let port = argc >= 2 ? gh_parse_int(cli_argv_ptr(1), 6) : 18094 in
let max_req = argc >= 3 ? gh_parse_int(cli_argv_ptr(2), 8) : 12 in
let sp = argc >= 4 ? cli_argv_ptr(3) : sec in
let sl = argc >= 4 ? gh_cstr_len(sp) : 0 in
let up0 = argc >= 5 ? gh_parse_int(cli_argv_ptr(4), 6) : 0 in
let up1 = argc >= 6 ? gh_parse_int(cli_argv_ptr(5), 6) : 0 in
let up2 = argc >= 7 ? gh_parse_int(cli_argv_ptr(6), 6) : 0 in
let up3 = argc >= 8 ? gh_parse_int(cli_argv_ptr(7), 6) : 0 in
let up4 = argc >= 9 ? gh_parse_int(cli_argv_ptr(8), 6) : 0 in
let up5 = argc >= 10 ? gh_parse_int(cli_argv_ptr(9), 6) : 0 in
let up6 = argc >= 11 ? gh_parse_int(cli_argv_ptr(10), 6) : 0 in
let up7 = argc >= 12 ? gh_parse_int(cli_argv_ptr(11), 6) : 0 in
let up8 = argc >= 13 ? gh_parse_int(cli_argv_ptr(12), 6) : 0 in
let up9 = argc >= 14 ? gh_parse_int(cli_argv_ptr(13), 6) : 0 in
let up10 = argc >= 15 ? gh_parse_int(cli_argv_ptr(14), 6) : 0 in
let up11 = argc >= 16 ? gh_parse_int(cli_argv_ptr(15), 6) : 0 in
let _cs = sl > 0 ? gh_copy(sec, sp, sl, cfg) : 0 in
let _sl = buf_set_u64(st, 32, sl) in
let cr_cfg = mem + 42880 in
let _crz = gh_zero(cr_cfg, 128) + buf_set_u64(cr_cfg, 120, 17352970) in
let tg_hex_ok = (argc >= 17 && gh_hex_dec32(cli_argv_ptr(16), gh_cstr_len(cli_argv_ptr(16)), cr_cfg, cfg) == 32) ? 1 : 0 in
let sa_hex_ok = (argc >= 18 && gh_hex_dec32(cli_argv_ptr(17), gh_cstr_len(cli_argv_ptr(17)), cr_cfg + 32, cfg) == 32) ? 1 : 0 in
let lo_hex_ok = (argc >= 19 && gh_hex_dec32(cli_argv_ptr(18), gh_cstr_len(cli_argv_ptr(18)), cr_cfg + 64, cfg) == 32) ? 1 : 0 in
let _crk = buf_set_u64(cr_cfg, 96, tg_hex_ok) + buf_set_u64(cr_cfg, 104, sa_hex_ok) + buf_set_u64(cr_cfg, 112, lo_hex_ok) in
let _up = buf_set_u64(st, 40, up0) + buf_set_u64(st, 48, up1) + buf_set_u64(st, 56, up2) + buf_set_u64(st, 128, up3) + buf_set_u64(st, 136, up4) + buf_set_u64(st, 144, up5) + buf_set_u64(st, 152, up6) + buf_set_u64(st, 160, up7) + buf_set_u64(st, 168, up8) + buf_set_u64(st, 176, up9) + buf_set_u64(st, 184, up10) + buf_set_u64(st, 192, up11) in
let rc = gh_serve(mem, port, max_req) in
sys_exit(rc + ((_cs + _sl + _crz + _crk + _up) & 0))
);
