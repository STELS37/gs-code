// slteshka_gateway_http.gs — zero-libc pure-GS gateway (Java parity, multi-upstream, SIGTERM drain)
/// Reads a 32-bit little-endian unsigned integer from buffer `b` at offset `o`.
effect(mmap) fn gh_ub(b:int, o:int) -> int = buf_byte(b, o) & 255;
effect(mmap) fn gh_sb(b:int, o:int, v:int) -> int = buf_set_byte(b, o, v & 255);
effect(mmap) fn gh_u32_le(b:int, o:int) -> int =
gh_ub(b, o) | (gh_ub(b, o + 1) << 8) | (gh_ub(b, o + 2) << 16) | (gh_ub(b, o + 3) << 24);
/// Reads a 32-bit big-endian unsigned integer from buffer `b` at offset `o`.
effect(mmap) fn gh_u32_be(b:int, o:int) -> int =
(gh_ub(b, o) << 24) | (gh_ub(b, o + 1) << 16) | (gh_ub(b, o + 2) << 8) | gh_ub(b, o + 3);
/// Writes a 32-bit little-endian integer `v` into buffer `b` at offset `o`.
effect(mmap) fn gh_p16_le(b:int, o:int, v:int) -> int = gh_sb(b, o, v) + gh_sb(b, o + 1, v >> 8);
effect(mmap) fn gh_p16_be(b:int, o:int, v:int) -> int = gh_sb(b, o, v >> 8) + gh_sb(b, o + 1, v);
effect(mmap) fn gh_p32_le(b:int, o:int, v:int) -> int =
gh_sb(b, o, v) + gh_sb(b, o + 1, v >> 8) + gh_sb(b, o + 2, v >> 16) + gh_sb(b, o + 3, v >> 24);
/// Writes a 32-bit big-endian integer `v` into buffer `b` at offset `o`.
effect(mmap) fn gh_p32_be(b:int, o:int, v:int) -> int =
gh_sb(b, o, v >> 24) + gh_sb(b, o + 1, v >> 16) + gh_sb(b, o + 2, v >> 8) + gh_sb(b, o + 3, v);
/// Masks integer `x` to an unsigned 32-bit value.
fn gh_u32(x:int) -> int = x & 4294967295;
/// Performs a 32-bit right rotation of `x` by `n` bits.
fn gh_rotr(x:int, n:int) -> int = gh_u32((gh_u32(x) >> n) | (gh_u32(x) << (32 - n)));
/// Converts an ASCII uppercase byte to lowercase.
fn gh_lower(c:int) -> int = (c >= 65 && c <= 90) ? (c + 32) : c;
/// Returns 1 if ASCII byte `c` is a decimal digit (`0`–`9`).
fn gh_is_digit(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;
/// Iteration step that copies byte `i` from `src` to `dst` via `cfg`.
effect(mmap) fn gh_zero_s(acc:int, i:int, dst:int) -> int = acc + (gh_sb(dst, i, 0) & 0);
effect(mmap) fn gh_zero(dst:int, n:int) -> int = iterate(gh_zero_s, n, 0, dst);
effect(mmap) fn gh_copy_s(acc:int, i:int, cfg:int) -> int =
let dst = buf_u64(cfg, 0) in
let src = buf_u64(cfg, 8) in
acc + (gh_sb(dst, i, gh_ub(src, i)) & 0);
/// Copies `n` bytes from `src` to `dst` using scratch config `cfg`.
effect(mmap) fn gh_copy(dst:int, src:int, n:int, cfg:int) -> int =
let _u = buf_set_u64(cfg, 0, dst) + buf_set_u64(cfg, 8, src) in
iterate(gh_copy_s, n, 0 + (_u & 0), cfg);
/// Iteration step accumulating XOR differences across 32 bytes for constant-time comparison.
effect(mmap) fn gh_ct_eq32_s(acc:int, i:int, cfg:int) -> int =
let a = buf_u64(cfg, 0) in
let b = buf_u64(cfg, 8) in
acc | (gh_ub(a, i) ^ gh_ub(b, i));
/// Compares two 32-byte buffers in constant time; returns 1 if equal.
effect(mmap) fn gh_ct_eq32(a:int, b:int, cfg:int) -> int =
let _u = buf_set_u64(cfg, 0, a) + buf_set_u64(cfg, 8, b) in
iterate(gh_ct_eq32_s, 32, 0 + (_u & 0), cfg) == 0 ? 1 : 0;
/// Returns 1 if byte `c` is permitted in an `X-Request-Id` header value.
fn gh_rid_char_ok(c:int) -> int =
(c >= 65 && c <= 90) ? 1 :
(c >= 97 && c <= 122) ? 1 :
(c >= 48 && c <= 57) ? 1 :
(c == 46 || c == 95 || c == 58 || c == 45) ? 1 : 0;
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
let v0 = gh_b64u_val(gh_ub(src, q)) in
let v1 = gh_b64u_val(gh_ub(src, q + 1)) in
let v2 = gh_b64u_val(gh_ub(src, q + 2)) in
let v3 = gh_b64u_val(gh_ub(src, q + 3)) in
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
let v0 = gh_b64u_val(gh_ub(src, 40)) in
let v1 = gh_b64u_val(gh_ub(src, 41)) in
let v2 = gh_b64u_val(gh_ub(src, 42)) in
(v0 < 0 || v1 < 0 || v2 < 0) ? (0 - 1) : (
let w = (v0 << 12) | (v1 << 6) | v2 in
let _u2 = gh_sb(dst, 30, w >> 10) + gh_sb(dst, 31, w >> 2) in
32 + (_u2 & 0)
)
)
);
/// Returns the SHA-256 round constant `K[i]` for rounds 0..31.
fn gh_k_lo(i:int) -> int =
i == 0 ? 1116352408 : i == 1 ? 1899447441 : i == 2 ? 3049323471 : i == 3 ? 3921009573 :
i == 4 ? 961987163 : i == 5 ? 1508970993 : i == 6 ? 2453635748 : i == 7 ? 2870763221 :
i == 8 ? 3624381080 : i == 9 ? 310598401 : i == 10 ? 607225278 : i == 11 ? 1426881987 :
i == 12 ? 1925078388 : i == 13 ? 2162078206 : i == 14 ? 2614888103 : i == 15 ? 3248222580 :
i == 16 ? 3835390401 : i == 17 ? 4022224774 : i == 18 ? 264347078 : i == 19 ? 604807628 :
i == 20 ? 770255983 : i == 21 ? 1249150122 : i == 22 ? 1555081692 : i == 23 ? 1996064986 :
i == 24 ? 2554220882 : i == 25 ? 2821834349 : i == 26 ? 2952996808 : i == 27 ? 3210313671 :
i == 28 ? 3336571891 : i == 29 ? 3584528711 : i == 30 ? 113926993 : 338241895;
/// Returns the SHA-256 round constant `K[i]` for rounds 32..63.
fn gh_k_hi(i:int) -> int =
i == 32 ? 666307205 : i == 33 ? 773529912 : i == 34 ? 1294757372 : i == 35 ? 1396182291 :
i == 36 ? 1695183700 : i == 37 ? 1986661051 : i == 38 ? 2177026350 : i == 39 ? 2456956037 :
i == 40 ? 2730485921 : i == 41 ? 2820302411 : i == 42 ? 3259730800 : i == 43 ? 3345764771 :
i == 44 ? 3516065817 : i == 45 ? 3600352804 : i == 46 ? 4094571909 : i == 47 ? 275423344 :
i == 48 ? 430227734 : i == 49 ? 506948616 : i == 50 ? 659060556 : i == 51 ? 883997877 :
i == 52 ? 958139571 : i == 53 ? 1322822218 : i == 54 ? 1537002063 : i == 55 ? 1747873779 :
i == 56 ? 1955562222 : i == 57 ? 2024104815 : i == 58 ? 2227730452 : i == 59 ? 2361852424 :
i == 60 ? 2428436474 : i == 61 ? 2756734187 : i == 62 ? 3204031479 : 3329325298;
/// Returns the SHA-256 round constant `K[i]` for round index `i`.
fn gh_k(i:int) -> int = i < 32 ? gh_k_lo(i) : gh_k_hi(i);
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
let _u1 = gh_sb(pad, rem, 128) in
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
acc + (gh_sb(dst, i, gh_ub(kbuf, i) ^ x) & 0);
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
gh_ub(p, start + i) == 46 ? (start + i) : (0 - 1)
);
/// Verifies an HS256-signed JWT token against `key` using HMAC-SHA256.
effect(mmap) fn gh_verify_jwt_hs256(tok:int, tlen:int, key:int, klen:int, mem:int) -> int =
let cfg = mem + 39680 in
let _u1 = buf_set_u64(cfg, 0, tok) + buf_set_u64(cfg, 8, 0) in
let d1 = tlen > 10 ? iterate(gh_find_dot_s, tlen, (0 - 1) + (_u1 & 0), cfg) : (0 - 1) in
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
gh_ct_eq32(dec_sig, calc_sig, cfg) + (_h & 0)
)
)
);
/// Validates HTTP `Content-Length` and `Transfer-Encoding` framing constraints.
fn gh_check_framing(has_cl:int, has_te:int, cl_count:int, cl_val:int, max_body:int) -> int =
(has_cl != 0 && has_te != 0) ? 400 :
(cl_count > 1) ? 400 :
(has_cl != 0 && cl_val < 0) ? 400 :
(has_cl != 0 && cl_val > max_body) ? 413 : 0;
/// Iteration step parsing a non-negative ASCII decimal integer.
effect(mmap) fn gh_parse_int_s(acc:int, i:int, buf:int) -> int =
let val = acc >> 1 in
let stop = acc & 1 in
stop != 0 ? acc : (
let c = gh_ub(buf, i) in
gh_is_digit(c) == 1 ? (((val * 10 + (c - 48)) << 1) | 0) : ((val << 1) | 1)
);
/// Parses a leading non-negative decimal integer from `buf[0..maxn]`.
effect(mmap) fn gh_parse_int(buf:int, maxn:int) -> int =
(iterate(gh_parse_int_s, maxn, 0, buf)) >> 1;
/// Iteration step searching for byte `ch` inside `buf`.
effect(mmap) fn gh_find_ch_s(acc:int, i:int, cfg:int) -> int =
acc >= 0 ? acc : (
let buf = buf_u64(cfg, 0) in
let ch = buf_u64(cfg, 8) in
gh_ub(buf, i) == ch ? i : (0 - 1)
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
(l >= 16 && gh_ub(p, 0) == 47 && gh_ub(p, 1) == 97 && gh_ub(p, 2) == 99 &&
gh_ub(p, 10) == 104 && gh_ub(p, 15) == 104) ? 99 :
(l >= 25 && gh_ub(p, 0) == 47 && gh_ub(p, 1) == 97 && gh_ub(p, 5) == 115 &&
gh_ub(p, 11) == 45 && gh_ub(p, 16) == 112 && gh_ub(p, 24) == 108) ? 98 :
(l >= 9 && gh_ub(p, 0) == 47 && gh_ub(p, 1) == 115 && gh_ub(p, 2) == 108 &&
gh_ub(p, 3) == 116 && gh_ub(p, 4) == 45 && gh_ub(p, 5) == 97 &&
gh_ub(p, 6) == 112 && gh_ub(p, 7) == 105 && gh_ub(p, 8) == 47) ? 2 :
(l >= 18 && gh_ub(p, 0) == 47 && gh_ub(p, 1) == 97 && gh_ub(p, 5) == 110 &&
gh_ub(p, 6) == 111 && gh_ub(p, 7) == 116 && gh_ub(p, 8) == 105 &&
gh_ub(p, 9) == 102 && gh_ub(p, 17) == 47) ? 25 :
(l >= 17 && gh_ub(p, 0) == 47 && gh_ub(p, 5) == 117 && gh_ub(p, 10) == 108 &&
gh_ub(p, 11) == 111 && gh_ub(p, 12) == 103) ? 20 :
(l >= 19 && gh_ub(p, 0) == 47 && gh_ub(p, 5) == 118 && gh_ub(p, 6) == 49 &&
gh_ub(p, 8) == 97 && gh_ub(p, 9) == 105) ? 1 :
(l >= 18 && gh_ub(p, 0) == 47 && gh_ub(p, 5) == 118 && gh_ub(p, 6) == 49 &&
gh_ub(p, 8) == 115 && gh_ub(p, 14) == 45 && gh_ub(p, 15) == 111) ? 3 :
(l >= 25 && gh_ub(p, 0) == 47 && gh_ub(p, 5) == 118 && gh_ub(p, 6) == 49 &&
gh_ub(p, 8) == 99 && gh_ub(p, 17) == 45 && gh_ub(p, 18) == 102) ? 15 :
(l >= 23 && gh_ub(p, 0) == 47 && gh_ub(p, 5) == 116 && gh_ub(p, 14) == 45 &&
gh_ub(p, 19) == 115 && gh_ub(p, 22) == 110) ? 50 :
(l >= 26 && gh_ub(p, 0) == 47 && gh_ub(p, 1) == 97 && gh_ub(p, 2) == 112 && gh_ub(p, 3) == 105 && gh_ub(p, 4) == 47 && gh_ub(p, 5) == 116 && gh_ub(p, 6) == 114 && gh_ub(p, 7) == 97 && gh_ub(p, 8) == 110 && gh_ub(p, 9) == 115 && gh_ub(p, 10) == 112 && gh_ub(p, 11) == 111 && gh_ub(p, 12) == 114 && gh_ub(p, 13) == 116 && gh_ub(p, 14) == 45 && gh_ub(p, 15) == 97 && gh_ub(p, 16) == 99 && gh_ub(p, 17) == 99 && gh_ub(p, 18) == 111 && gh_ub(p, 19) == 117 && gh_ub(p, 20) == 110 && gh_ub(p, 21) == 116 && gh_ub(p, 22) == 105 && gh_ub(p, 23) == 110 && gh_ub(p, 24) == 103 && gh_ub(p, 25) == 47) ? 30 :
(l >= 34 && gh_ub(p, 0) == 47 && gh_ub(p, 1) == 97 && gh_ub(p, 2) == 112 && gh_ub(p, 3) == 105 && gh_ub(p, 4) == 47 && gh_ub(p, 5) == 119 && gh_ub(p, 6) == 111 && gh_ub(p, 7) == 114 && gh_ub(p, 8) == 107 && gh_ub(p, 9) == 84 && gh_ub(p, 10) == 97 && gh_ub(p, 11) == 98 && gh_ub(p, 12) == 108 && gh_ub(p, 13) == 101 && gh_ub(p, 14) == 47 && gh_ub(p, 15) == 116 && gh_ub(p, 16) == 114 && gh_ub(p, 17) == 97 && gh_ub(p, 18) == 110 && gh_ub(p, 19) == 115 && gh_ub(p, 20) == 112 && gh_ub(p, 21) == 111 && gh_ub(p, 22) == 114 && gh_ub(p, 23) == 116 && gh_ub(p, 24) == 65 && gh_ub(p, 25) == 99 && gh_ub(p, 26) == 99 && gh_ub(p, 27) == 111 && gh_ub(p, 28) == 117 && gh_ub(p, 29) == 110 && gh_ub(p, 30) == 116 && gh_ub(p, 31) == 105 && gh_ub(p, 32) == 110 && gh_ub(p, 33) == 103) ? 30 :
(l >= 21 && gh_ub(p, 0) == 47 && gh_ub(p, 1) == 116 && gh_ub(p, 2) == 114 && gh_ub(p, 3) == 97 && gh_ub(p, 4) == 110 && gh_ub(p, 5) == 115 && gh_ub(p, 6) == 112 && gh_ub(p, 7) == 111 && gh_ub(p, 8) == 114 && gh_ub(p, 9) == 116 && gh_ub(p, 10) == 65 && gh_ub(p, 11) == 99 && gh_ub(p, 12) == 99 && gh_ub(p, 13) == 111 && gh_ub(p, 14) == 117 && gh_ub(p, 15) == 110 && gh_ub(p, 16) == 116 && gh_ub(p, 17) == 105 && gh_ub(p, 18) == 110 && gh_ub(p, 19) == 103 && gh_ub(p, 20) == 47) ? 30 :
(l >= 15 && gh_ub(p, 0) == 47 && gh_ub(p, 1) == 97 && gh_ub(p, 2) == 112 && gh_ub(p, 3) == 105 && gh_ub(p, 4) == 47 && gh_ub(p, 5) == 108 && gh_ub(p, 6) == 111 && gh_ub(p, 7) == 103 && gh_ub(p, 8) == 105 && gh_ub(p, 9) == 115 && gh_ub(p, 10) == 116 && gh_ub(p, 11) == 105 && gh_ub(p, 12) == 99 && gh_ub(p, 13) == 115 && gh_ub(p, 14) == 47) ? 35 :
(l >= 11 && gh_ub(p, 0) == 47 && gh_ub(p, 1) == 108 && gh_ub(p, 2) == 111 && gh_ub(p, 3) == 103 && gh_ub(p, 4) == 105 && gh_ub(p, 5) == 115 && gh_ub(p, 6) == 116 && gh_ub(p, 7) == 105 && gh_ub(p, 8) == 99 && gh_ub(p, 9) == 115 && gh_ub(p, 10) == 47) ? 35 :
(l >= 10 && gh_ub(p, 0) == 47 && gh_ub(p, 1) == 97 && gh_ub(p, 2) == 112 && gh_ub(p, 3) == 105 && gh_ub(p, 4) == 47 && gh_ub(p, 5) == 111 && gh_ub(p, 6) == 110 && gh_ub(p, 7) == 101 && gh_ub(p, 8) == 99 && gh_ub(p, 9) == 47) ? 40 :
(l >= 13 && gh_ub(p, 0) == 47 && gh_ub(p, 1) == 97 && gh_ub(p, 2) == 112 && gh_ub(p, 3) == 105 && gh_ub(p, 4) == 47 && gh_ub(p, 5) == 118 && (gh_ub(p, 6) == 49 || gh_ub(p, 6) == 50) && gh_ub(p, 7) == 47 && gh_ub(p, 8) == 111 && gh_ub(p, 9) == 110 && gh_ub(p, 10) == 101 && gh_ub(p, 11) == 99 && gh_ub(p, 12) == 47) ? 40 :
(l >= 10 && gh_ub(p, 0) == 47 && gh_ub(p, 1) == 97 && gh_ub(p, 2) == 112 && gh_ub(p, 3) == 105 && gh_ub(p, 4) == 47 && gh_ub(p, 5) == 109 && gh_ub(p, 6) == 97 && gh_ub(p, 7) == 105 && gh_ub(p, 8) == 108 && gh_ub(p, 9) == 47) ? 45 :
(l >= 13 && gh_ub(p, 0) == 47 && gh_ub(p, 1) == 97 && gh_ub(p, 2) == 112 && gh_ub(p, 3) == 105 && gh_ub(p, 4) == 47 && gh_ub(p, 5) == 118 && gh_ub(p, 6) == 49 && gh_ub(p, 7) == 47 && gh_ub(p, 8) == 109 && gh_ub(p, 9) == 97 && gh_ub(p, 10) == 105 && gh_ub(p, 11) == 108 && gh_ub(p, 12) == 47) ? 45 :
(l >= 21 && gh_ub(p, 0) == 47 && gh_ub(p, 1) == 97 && gh_ub(p, 2) == 112 && gh_ub(p, 3) == 105 && gh_ub(p, 4) == 47 && gh_ub(p, 5) == 99 && gh_ub(p, 6) == 108 && gh_ub(p, 7) == 105 && gh_ub(p, 8) == 101 && gh_ub(p, 9) == 110 && gh_ub(p, 10) == 116 && gh_ub(p, 11) == 45 && gh_ub(p, 12) == 114 && gh_ub(p, 13) == 101 && gh_ub(p, 14) == 113 && gh_ub(p, 15) == 117 && gh_ub(p, 16) == 101 && gh_ub(p, 17) == 115 && gh_ub(p, 18) == 116 && gh_ub(p, 19) == 115 && gh_ub(p, 20) == 47) ? 50 :
(l >= 24 && gh_ub(p, 0) == 47 && gh_ub(p, 1) == 97 && gh_ub(p, 2) == 112 && gh_ub(p, 3) == 105 && gh_ub(p, 4) == 47 && gh_ub(p, 5) == 118 && gh_ub(p, 6) == 49 && gh_ub(p, 7) == 47 && gh_ub(p, 8) == 99 && gh_ub(p, 9) == 108 && gh_ub(p, 10) == 105 && gh_ub(p, 11) == 101 && gh_ub(p, 12) == 110 && gh_ub(p, 13) == 116 && gh_ub(p, 14) == 45 && gh_ub(p, 15) == 114 && gh_ub(p, 16) == 101 && gh_ub(p, 17) == 113 && gh_ub(p, 18) == 117 && gh_ub(p, 19) == 101 && gh_ub(p, 20) == 115 && gh_ub(p, 21) == 116 && gh_ub(p, 22) == 115 && gh_ub(p, 23) == 47) ? 50 :
(l >= 18 && gh_ub(p, 0) == 47 && gh_ub(p, 1) == 97 && gh_ub(p, 2) == 112 && gh_ub(p, 3) == 105 && gh_ub(p, 4) == 47 && gh_ub(p, 5) == 105 && gh_ub(p, 6) == 110 && gh_ub(p, 7) == 116 && gh_ub(p, 8) == 101 && gh_ub(p, 9) == 103 && gh_ub(p, 10) == 114 && gh_ub(p, 11) == 97 && gh_ub(p, 12) == 116 && gh_ub(p, 13) == 105 && gh_ub(p, 14) == 111 && gh_ub(p, 15) == 110 && gh_ub(p, 16) == 115 && gh_ub(p, 17) == 47) ? 55 :
(l >= 21 && gh_ub(p, 0) == 47 && gh_ub(p, 1) == 97 && gh_ub(p, 2) == 112 && gh_ub(p, 3) == 105 && gh_ub(p, 4) == 47 && gh_ub(p, 5) == 118 && gh_ub(p, 6) == 49 && gh_ub(p, 7) == 47 && gh_ub(p, 8) == 105 && gh_ub(p, 9) == 110 && gh_ub(p, 10) == 116 && gh_ub(p, 11) == 101 && gh_ub(p, 12) == 103 && gh_ub(p, 13) == 114 && gh_ub(p, 14) == 97 && gh_ub(p, 15) == 116 && gh_ub(p, 16) == 105 && gh_ub(p, 17) == 111 && gh_ub(p, 18) == 110 && gh_ub(p, 19) == 115 && gh_ub(p, 20) == 47) ? 55 :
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
rid == 15 ? (p_fin > 0 ? p_fin : dflt) :
rid == 20 ? (p_id > 0 ? p_id : dflt) :
rid == 25 ? (p_notif > 0 ? p_notif : dflt) :
rid == 30 ? (p_ta > 0 ? p_ta : dflt) :
rid == 35 ? (p_log > 0 ? p_log : dflt) :
rid == 40 ? (p_onec > 0 ? p_onec : dflt) :
rid == 45 ? (p_mail > 0 ? p_mail : dflt) :
rid == 50 ? (p_cr > 0 ? p_cr : dflt) :
rid == 55 ? (p_ia > 0 ? p_ia : dflt) :
dflt;
/// Iteration step verifying every byte of `X-Request-Id` is allowed.
effect(mmap) fn gh_hdr_rid_scan_s(acc:int, i:int, p:int) -> int =
gh_rid_char_ok(gh_ub(p, i)) == 1 ? acc : 1;
/// Parses a single HTTP header line and updates request state in `mem`.
effect(mmap) fn gh_scan_hdr_line(line:int, llen:int, mem:int) -> int =
let cfg = mem + 39680 in
let st = mem + 41216 in
let rid_buf = mem + 32768 in
let tok_buf = mem + 33792 in
(llen >= 15 && gh_lower(gh_ub(line, 0)) == 99 && gh_lower(gh_ub(line, 1)) == 111 && gh_lower(gh_ub(line, 8)) == 108 && gh_ub(line, 7) == 45 && gh_ub(line, 14) == 58 ? 1 : 0) == 1 ? (
let vp = line + 15 in
let s0 = gh_ub(vp, 0) == 32 ? 1 : 0 in
let clv = gh_parse_int(vp + s0, llen - 15 - s0) in
let cc = buf_u64(st, 72) in
buf_set_u64(st, 64, 1) + buf_set_u64(st, 72, cc + 1) + buf_set_u64(st, 80, clv)
) :
(llen >= 18 && gh_lower(gh_ub(line, 0)) == 116 && gh_lower(gh_ub(line, 1)) == 114 && gh_ub(line, 8) == 45 && gh_lower(gh_ub(line, 9)) == 101 && gh_ub(line, 17) == 58 ? 1 : 0) == 1 ? buf_set_u64(st, 88, 1) :
(llen >= 13 && gh_lower(gh_ub(line, 0)) == 120 && gh_ub(line, 1) == 45 && gh_lower(gh_ub(line, 2)) == 114 && gh_lower(gh_ub(line, 9)) == 45 && gh_lower(gh_ub(line, 10)) == 105 && gh_lower(gh_ub(line, 11)) == 100 && gh_ub(line, 12) == 58 ? 1 : 0) == 1 ? (
let s0 = gh_ub(line + 13, 0) == 32 ? 1 : 0 in
let vlen = llen - 13 - s0 in
let bad = (vlen > 0 && vlen <= 128) ? iterate(gh_hdr_rid_scan_s, vlen, 0, line + 13 + s0) : 1 in
bad == 0 ? (gh_copy(rid_buf, line + 13 + s0, vlen, cfg) + buf_set_u64(st, 96, 1) + buf_set_u64(st, 104, vlen)) : 0
) :
(llen >= 21 && gh_lower(gh_ub(line, 0)) == 97 && gh_lower(gh_ub(line, 1)) == 117 && gh_lower(gh_ub(line, 13)) == 58 && gh_lower(gh_ub(line, 15)) == 98 && gh_lower(gh_ub(line, 16)) == 101 && gh_lower(gh_ub(line, 20)) == 114 ? 1 : 0) == 1 ? (
let s0 = gh_ub(line + 21, 0) == 32 ? 1 : 0 in
let vlen = llen - 21 - s0 in
(vlen > 10 && vlen <= 960) ? (gh_copy(tok_buf, line + 21 + s0, vlen, cfg) + buf_set_u64(st, 112, 1) + buf_set_u64(st, 120, vlen)) : 0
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
let raw_len = (rel > 0 && gh_ub(req, pos + rel - 1) == 13) ? (rel - 1) : rel in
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

/// Configures send/receive socket timeouts on file descriptor `fd`.
effect(net_tcp, mmap) fn gh_set_sock_timeo(fd:int, tv:int, secs:int, usecs:int) -> int =
let u0 = buf_set_u64(tv, 0, secs) in
let u1 = buf_set_u64(tv, 8, usecs) in
let r1 = sys_setsockopt(fd, 1, 20, tv + ((u0 + u1) & 0), 16) in
let r2 = sys_setsockopt(fd, 1, 21, tv + ((u0 + u1) & 0), 16) in
(r1 + r2) & 0;
/// Iteration step writing remaining bytes of a buffer to `fd`.
effect(net_tcp, write, mmap)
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
let _i = gh_sb(sa_up, 4, 127) + gh_sb(sa_up, 5, 0) + gh_sb(sa_up, 6, 0) + gh_sb(sa_up, 7, 1) in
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
  let _c1 = gh_sb(up_resp, hdr_split + 0, 88) + gh_sb(up_resp, hdr_split + 1, 45) + gh_sb(up_resp, hdr_split + 2, 82) + gh_sb(up_resp, hdr_split + 3, 101) + gh_sb(up_resp, hdr_split + 4, 113) + gh_sb(up_resp, hdr_split + 5, 117) + gh_sb(up_resp, hdr_split + 6, 101) + gh_sb(up_resp, hdr_split + 7, 115) + gh_sb(up_resp, hdr_split + 8, 116) + gh_sb(up_resp, hdr_split + 9, 45) + gh_sb(up_resp, hdr_split + 10, 73) + gh_sb(up_resp, hdr_split + 11, 100) + gh_sb(up_resp, hdr_split + 12, 58) + gh_sb(up_resp, hdr_split + 13, 32) in
  let o2 = hdr_split + 14 in
  let _c2 = rid_ok == 1 ? gh_copy(up_resp + o2, rid_buf, rid_len, cfg) : (gh_sb(up_resp, o2 + 0, 103) + gh_sb(up_resp, o2 + 1, 119) + gh_sb(up_resp, o2 + 2, 45) + gh_sb(up_resp, o2 + 3, 49) + gh_sb(up_resp, o2 + 4, 51) + gh_sb(up_resp, o2 + 5, 50) + gh_sb(up_resp, o2 + 6, 52) + gh_sb(up_resp, o2 + 7, 54) + gh_sb(up_resp, o2 + 8, 49) + gh_sb(up_resp, o2 + 9, 45) + gh_sb(up_resp, o2 + 10, 103) + gh_sb(up_resp, o2 + 11, 101) + gh_sb(up_resp, o2 + 12, 110)) in
  let o3 = o2 + r_w in
  let _c3 = gh_sb(up_resp, o3 + 0, 13) + gh_sb(up_resp, o3 + 1, 10) + gh_sb(up_resp, o3 + 2, 88) + gh_sb(up_resp, o3 + 3, 45) + gh_sb(up_resp, o3 + 4, 71) + gh_sb(up_resp, o3 + 5, 97) + gh_sb(up_resp, o3 + 6, 116) + gh_sb(up_resp, o3 + 7, 101) + gh_sb(up_resp, o3 + 8, 119) + gh_sb(up_resp, o3 + 9, 97) + gh_sb(up_resp, o3 + 10, 121) + gh_sb(up_resp, o3 + 11, 45) + gh_sb(up_resp, o3 + 12, 69) + gh_sb(up_resp, o3 + 13, 110) + gh_sb(up_resp, o3 + 14, 103) + gh_sb(up_resp, o3 + 15, 105) + gh_sb(up_resp, o3 + 16, 110) + gh_sb(up_resp, o3 + 17, 101) + gh_sb(up_resp, o3 + 18, 58) + gh_sb(up_resp, o3 + 19, 32) + gh_sb(up_resp, o3 + 20, 103) + gh_sb(up_resp, o3 + 21, 115) + gh_sb(up_resp, o3 + 22, 45) + gh_sb(up_resp, o3 + 23, 122) + gh_sb(up_resp, o3 + 24, 101) + gh_sb(up_resp, o3 + 25, 114) + gh_sb(up_resp, o3 + 26, 111) + gh_sb(up_resp, o3 + 27, 45) + gh_sb(up_resp, o3 + 28, 108) + gh_sb(up_resp, o3 + 29, 105) + gh_sb(up_resp, o3 + 30, 98) + gh_sb(up_resp, o3 + 31, 99) + gh_sb(up_resp, o3 + 32, 13) + gh_sb(up_resp, o3 + 33, 10) in
  let o4 = o3 + 34 in
  let _c4 = is_rw == 1 ? (gh_sb(up_resp, o4 + 0, 88) + gh_sb(up_resp, o4 + 1, 45) + gh_sb(up_resp, o4 + 2, 71) + gh_sb(up_resp, o4 + 3, 97) + gh_sb(up_resp, o4 + 4, 116) + gh_sb(up_resp, o4 + 5, 101) + gh_sb(up_resp, o4 + 6, 119) + gh_sb(up_resp, o4 + 7, 97) + gh_sb(up_resp, o4 + 8, 121) + gh_sb(up_resp, o4 + 9, 45) + gh_sb(up_resp, o4 + 10, 82) + gh_sb(up_resp, o4 + 11, 101) + gh_sb(up_resp, o4 + 12, 119) + gh_sb(up_resp, o4 + 13, 114) + gh_sb(up_resp, o4 + 14, 105) + gh_sb(up_resp, o4 + 15, 116) + gh_sb(up_resp, o4 + 16, 101) + gh_sb(up_resp, o4 + 17, 58) + gh_sb(up_resp, o4 + 18, 32) + gh_sb(up_resp, o4 + 19, 47) + gh_sb(up_resp, o4 + 20, 97) + gh_sb(up_resp, o4 + 21, 112) + gh_sb(up_resp, o4 + 22, 105) + gh_sb(up_resp, o4 + 23, 47) + gh_sb(up_resp, o4 + 24, 13) + gh_sb(up_resp, o4 + 25, 10)) : 0 in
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
(sp1 == 4 && gh_ub(req, 0) == 80 && gh_ub(req, 1) == 79 && gh_ub(req, 2) == 83 && gh_ub(req, 3) == 84) ? 1 : 0;
/// Returns 1 if the HTTP request method slice is `HEAD`.
effect(mmap) fn gh_is_head(req:int, sp1:int) -> int =
(sp1 == 4 && gh_ub(req, 0) == 72 && gh_ub(req, 1) == 69 && gh_ub(req, 2) == 65 && gh_ub(req, 3) == 68) ? 1 : 0;
/// Returns 1 if the HTTP request method slice is `OPTIONS`.
effect(mmap) fn gh_is_opt(req:int, sp1:int) -> int =
(sp1 == 7 && gh_ub(req, 0) == 79 && gh_ub(req, 1) == 80 && gh_ub(req, 2) == 84 && gh_ub(req, 3) == 73 &&
gh_ub(req, 4) == 79 && gh_ub(req, 5) == 78 && gh_ub(req, 6) == 83) ? 1 : 0;
/// Reads, validates, authenticates, routes, and proxies one HTTP client connection.
effect(net_tcp, read, write, close, mmap)
fn gh_handle_conn(cfd:int, mem:int) -> int =
let req = mem in
let st = mem + 41216 in
let cfg = mem + 39680 in
let sec = mem + 41472 in
let tv = mem + 41152 in
let _cto = gh_set_sock_timeo(cfd, tv, 1, 0) in
let rlen = sys_read(cfd, req + (_cto & 0), 16384) in
rlen <= 4 ? sys_close(cfd) : (
let _uz = gh_zero(st + 64, 64) in
let sp1 = gh_find_ch(req, rlen, 32, cfg) in
let sp2 = sp1 >= 0 ? gh_find_ch(req + sp1 + 1, rlen - sp1 - 1, 32, cfg) : (0 - 1) in
let nl0 = gh_find_ch(req, rlen, 10, cfg) in
let path = req + sp1 + 1 in
let plen = sp2 > 0 ? sp2 : 0 in
let _hcfg = mem + 39808 in
let _uh = buf_set_u64(_hcfg, 0, req) + buf_set_u64(_hcfg, 8, rlen) + buf_set_u64(_hcfg, 16, mem) in
let _hs = nl0 >= 0 ? iterate(gh_hdr_loop_s, 64, nl0 + 1 + ((_uz + _uh) & 0), _hcfg) : 0 in
let fr = gh_check_framing(buf_u64(st, 64), buf_u64(st, 88), buf_u64(st, 72), buf_u64(st, 80), 16777216) in
let rid = gh_match_route(path, gh_path_nqs(path, plen, cfg)) in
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
rid == 50 ? 200 :
rid == 0 ? 404 :
(rid == 15 && gh_is_post(req, sp1) == 1) ? 405 :
jwt_ok == 0 ? 401 :
200 in
let rflags = is_rw | (gh_is_head(req, sp1) << 1) | ((gh_is_opt(req, sp1) == 1 && code == 403) ? 4 : 0) in
let _sw =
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
/// Iteration step accepting one client socket and dispatching `gh_handle_conn`.
effect(net_tcp, read, write, close, mmap)
fn gh_accept_step(acc:int, i:int, sctx:int) -> int =
buf_u64(sctx, 16) != 0 ? acc : (
let lfd = buf_u64(sctx, 0) in
let mem = buf_u64(sctx, 8) in
let cfd = sys_accept(lfd, 0, 0) in
cfd == (0 - 4) ? (
let _d = buf_set_u64(sctx, 16, 1) in
acc + (_d & 0) + (i & 0)
) :
cfd < 0 ? acc : (
let _h = gh_handle_conn(cfd, mem) in
acc + 1 + ((_h + i) & 0)
)
);
/// Binds, listens, and serves up to `max_req` HTTP connections on `port`.
effect(net_tcp, read, write, close, mmap, proc)
fn gh_serve(mem:int, port:int, max_req:int) -> int =
let sa = mem + 40960 in
let sctx = mem + 41216 in
let opt = mem + 41024 in
let _sig = gh_ignore_sigpipe(mem + 40832) in
let _f = gh_p16_le(sa, 0, 2) in
let _p = gh_p16_be(sa, 2, port) in
let _i = gh_sb(sa, 4, 127) + gh_sb(sa, 5, 0) + gh_sb(sa, 6, 0) + gh_sb(sa, 7, 1) in
let lfd = sys_socket(2, 1, 0 + ((_sig + _f + _p + _i) & 0)) in
let _o = gh_p32_le(opt, 0, 1) in
let _so = lfd >= 0 ? sys_setsockopt(lfd, 1, 2, opt + (_o & 0), 4) : 0 in
let br = lfd >= 0 ? sys_bind(lfd, sa, 16 + (_so & 0)) : (0 - 1) in
let lr = br == 0 ? sys_listen(lfd, 64) : (0 - 1) in
lr != 0 ? (
let _w = sys_write(2, "GW_HTTP_BIND_FAIL\n", 18) in
2 + (_w & 0)
) : (
let _s0 = buf_set_u64(sctx, 0, lfd) + buf_set_u64(sctx, 8, mem) + buf_set_u64(sctx, 16, 0) in
let _wr = sys_write(1, "GW_HTTP_READY\n", 14) in
let _ac = iterate(gh_accept_step, max_req, 0 + ((_s0 + _wr) & 0), sctx) in
let _cl = sys_close(lfd) in
let _dw = buf_u64(sctx, 16) != 0 ? sys_write(1, "GW_HTTP_DRAIN_OK\n", 17) : 0 in
(_ac >= 0 && _cl == 0) ? (0 + (_dw & 0)) : 1
);
/// Runs embedded self-tests for Base64url, SHA-256, HMAC, JWT, framing, and routing.
effect(mmap) fn gh_selftest(mem:int) -> int =
let ctx = mem + 38912 in
let pad = mem + 39424 in
let cfg = mem + 39680 in
let src = mem + 32000 in
let out = mem + 35840 in
let _ua = gh_sb(src, 0, 97) + gh_sb(src, 1, 98) + gh_sb(src, 2, 99) in
let _h = gh_sha256(src, 3 + (_ua & 0), out, ctx, pad, cfg) in
let t1 = (gh_ub(out, 0) == 186 && gh_ub(out, 1) == 120 && gh_ub(out, 2) == 22 && gh_ub(out, 3) == 191) ? 1 : 0 in
let t2 = gh_check_framing(1, 1, 1, 10, 16777216) == 400 ? 1 : 0 in
let t3 = gh_check_framing(1, 0, 2, 10, 16777216) == 400 ? 1 : 0 in
let t4 = gh_check_framing(1, 0, 1, 20000000, 16777216) == 413 ? 1 : 0 in
let t5 = gh_rid_char_ok(65) == 1 && gh_rid_char_ok(13) == 0 && gh_rid_char_ok(10) == 0 ? 1 : 0 in
let t6 = gh_b64u_val(65) == 0 && gh_b64u_val(97) == 26 && gh_b64u_val(45) == 62 && gh_b64u_val(95) == 63 ? 1 : 0 in
let _mu = buf_set_u64(mem + 41216, 40, 18096) + buf_set_u64(mem + 41216, 48, 18106) + buf_set_u64(mem + 41216, 56, 18107) + buf_set_u64(mem + 41216, 128, 18108) in
let t7 = (gh_route_upstream_port(1, mem + 41216) == 18096 && gh_route_upstream_port(15, mem + 41216) == 18106 && gh_route_upstream_port(20, mem + 41216) == 18107 && gh_route_upstream_port(25, mem + 41216) == 18108) ? 1 : 0 in
let _mz = buf_set_u64(mem + 41216, 128, 0) in
let t8 = gh_route_upstream_port(25, mem + 41216) == 18096 ? 1 : 0 in
let _pq0 = gh_sb(src, 0, 47) + gh_sb(src, 1, 97) + gh_sb(src, 2, 112) + gh_sb(src, 3, 105) + gh_sb(src, 4, 47) + gh_sb(src, 5, 118) + gh_sb(src, 6, 49) + gh_sb(src, 7, 47) in
let _pq8 = gh_sb(src, 8, 97) + gh_sb(src, 9, 105) + gh_sb(src, 10, 45) + gh_sb(src, 11, 109) + gh_sb(src, 12, 97) + gh_sb(src, 13, 110) + gh_sb(src, 14, 97) + gh_sb(src, 15, 103) in
let _pq16 = gh_sb(src, 16, 101) + gh_sb(src, 17, 114) + gh_sb(src, 18, 115) + gh_sb(src, 19, 63) + gh_sb(src, 20, 112) + gh_sb(src, 21, 97) + gh_sb(src, 22, 103) + gh_sb(src, 23, 101) in
let _pq24 = gh_sb(src, 24, 61) + gh_sb(src, 25, 49) in
let _pqa = _pq0 + _pq8 + _pq16 + _pq24 in
let t9 = (gh_path_nqs(src + (_pqa & 0), 26, cfg) == 19 && gh_match_route(src, 19) == 1) ? 1 : 0 in
let _ph0 = gh_sb(src, 0, 47) + gh_sb(src, 1, 97) + gh_sb(src, 2, 99) + gh_sb(src, 3, 116) + gh_sb(src, 4, 117) + gh_sb(src, 5, 97) + gh_sb(src, 6, 116) + gh_sb(src, 7, 111) in
let _ph8 = gh_sb(src, 8, 114) + gh_sb(src, 9, 47) + gh_sb(src, 10, 104) + gh_sb(src, 11, 101) + gh_sb(src, 12, 97) + gh_sb(src, 13, 108) + gh_sb(src, 14, 116) + gh_sb(src, 15, 104) in
let _pha = _ph0 + _ph8 in
let t10 = (gh_match_route(src + (_pha & 0), 16) == 99 && gh_match_route(src, 12) == 0) ? 1 : 0 in
let _pta = gh_sb(src, 0, 47) + gh_sb(src, 1, 97) + gh_sb(src, 2, 112) + gh_sb(src, 3, 105) + gh_sb(src, 4, 47) + gh_sb(src, 5, 116) + gh_sb(src, 6, 114) + gh_sb(src, 7, 97) + gh_sb(src, 8, 110) + gh_sb(src, 9, 115) + gh_sb(src, 10, 112) + gh_sb(src, 11, 111) + gh_sb(src, 12, 114) + gh_sb(src, 13, 116) + gh_sb(src, 14, 45) + gh_sb(src, 15, 97) + gh_sb(src, 16, 99) + gh_sb(src, 17, 99) + gh_sb(src, 18, 111) + gh_sb(src, 19, 117) + gh_sb(src, 20, 110) + gh_sb(src, 21, 116) + gh_sb(src, 22, 105) + gh_sb(src, 23, 110) + gh_sb(src, 24, 103) + gh_sb(src, 25, 47) + gh_sb(src, 26, 112) + gh_sb(src, 27, 97) + gh_sb(src, 28, 103) + gh_sb(src, 29, 101) in
let t11 = gh_match_route(src + (_pta & 0), 30) == 30 ? 1 : 0 in
let _plg = gh_sb(src, 0, 47) + gh_sb(src, 1, 97) + gh_sb(src, 2, 112) + gh_sb(src, 3, 105) + gh_sb(src, 4, 47) + gh_sb(src, 5, 108) + gh_sb(src, 6, 111) + gh_sb(src, 7, 103) + gh_sb(src, 8, 105) + gh_sb(src, 9, 115) + gh_sb(src, 10, 116) + gh_sb(src, 11, 105) + gh_sb(src, 12, 99) + gh_sb(src, 13, 115) + gh_sb(src, 14, 47) + gh_sb(src, 15, 104) + gh_sb(src, 16, 101) + gh_sb(src, 17, 97) + gh_sb(src, 18, 108) + gh_sb(src, 19, 116) + gh_sb(src, 20, 104) in
let t12_m = gh_match_route(src + (_plg & 0), 21) == 35 ? 1 : 0 in
let _mt = buf_set_u64(mem + 41216, 136, 18889) + buf_set_u64(mem + 41216, 144, 18890) in
let t12_p = (gh_route_upstream_port(30, mem + 41216) == 18889 && gh_route_upstream_port(35, mem + 41216) == 18890) ? 1 : 0 in
let t12 = (t12_m == 1 && t12_p == 1) ? 1 : 0 in
let _po = gh_sb(src, 0, 47) + gh_sb(src, 1, 97) + gh_sb(src, 2, 112) + gh_sb(src, 3, 105) + gh_sb(src, 4, 47) + gh_sb(src, 5, 111) + gh_sb(src, 6, 110) + gh_sb(src, 7, 101) + gh_sb(src, 8, 99) + gh_sb(src, 9, 47) + gh_sb(src, 10, 115) + gh_sb(src, 11, 116) + gh_sb(src, 12, 97) + gh_sb(src, 13, 116) + gh_sb(src, 14, 117) + gh_sb(src, 15, 115) in
let t13_m1 = gh_match_route(src + (_po & 0), 16) == 40 ? 1 : 0 in
let _pov = gh_sb(src, 0, 47) + gh_sb(src, 1, 97) + gh_sb(src, 2, 112) + gh_sb(src, 3, 105) + gh_sb(src, 4, 47) + gh_sb(src, 5, 118) + gh_sb(src, 6, 49) + gh_sb(src, 7, 47) + gh_sb(src, 8, 111) + gh_sb(src, 9, 110) + gh_sb(src, 10, 101) + gh_sb(src, 11, 99) + gh_sb(src, 12, 47) + gh_sb(src, 13, 115) + gh_sb(src, 14, 116) + gh_sb(src, 15, 97) + gh_sb(src, 16, 116) + gh_sb(src, 17, 117) + gh_sb(src, 18, 115) in
let t13_m2 = gh_match_route(src + (_pov & 0), 19) == 40 ? 1 : 0 in
let _mo1 = buf_set_u64(mem + 41216, 152, 18891) in
let t13_p1 = gh_route_upstream_port(40, mem + 41216 + (_mo1 & 0)) == 18891 ? 1 : 0 in
let _mo0 = buf_set_u64(mem + 41216, 152, 0) in
let t13_p2 = gh_route_upstream_port(40, mem + 41216 + (_mo0 & 0)) == 18096 ? 1 : 0 in
let t13 = (t13_m1 == 1 && t13_m2 == 1 && t13_p1 == 1 && t13_p2 == 1) ? 1 : 0 in
let _pm = gh_sb(src, 0, 47) + gh_sb(src, 1, 97) + gh_sb(src, 2, 112) + gh_sb(src, 3, 105) + gh_sb(src, 4, 47) + gh_sb(src, 5, 109) + gh_sb(src, 6, 97) + gh_sb(src, 7, 105) + gh_sb(src, 8, 108) + gh_sb(src, 9, 47) + gh_sb(src, 10, 115) + gh_sb(src, 11, 116) + gh_sb(src, 12, 97) + gh_sb(src, 13, 116) + gh_sb(src, 14, 117) + gh_sb(src, 15, 115) in
let t14_m1 = gh_match_route(src + (_pm & 0), 16) == 45 ? 1 : 0 in
let _pmv = gh_sb(src, 0, 47) + gh_sb(src, 1, 97) + gh_sb(src, 2, 112) + gh_sb(src, 3, 105) + gh_sb(src, 4, 47) + gh_sb(src, 5, 118) + gh_sb(src, 6, 49) + gh_sb(src, 7, 47) + gh_sb(src, 8, 109) + gh_sb(src, 9, 97) + gh_sb(src, 10, 105) + gh_sb(src, 11, 108) + gh_sb(src, 12, 47) + gh_sb(src, 13, 115) + gh_sb(src, 14, 116) + gh_sb(src, 15, 97) + gh_sb(src, 16, 116) + gh_sb(src, 17, 117) + gh_sb(src, 18, 115) in
let t14_m2 = gh_match_route(src + (_pmv & 0), 19) == 45 ? 1 : 0 in
let _mm1 = buf_set_u64(mem + 41216, 160, 18895) in
let t14_p1 = gh_route_upstream_port(45, mem + 41216 + (_mm1 & 0)) == 18895 ? 1 : 0 in
let _mm0 = buf_set_u64(mem + 41216, 160, 0) in
let t14_p2 = gh_route_upstream_port(45, mem + 41216 + (_mm0 & 0)) == 18096 ? 1 : 0 in
let t14 = (t14_m1 == 1 && t14_m2 == 1 && t14_p1 == 1 && t14_p2 == 1) ? 1 : 0 in
let _pcr = gh_sb(src, 0, 47) + gh_sb(src, 1, 97) + gh_sb(src, 2, 112) + gh_sb(src, 3, 105) + gh_sb(src, 4, 47) + gh_sb(src, 5, 99) + gh_sb(src, 6, 108) + gh_sb(src, 7, 105) + gh_sb(src, 8, 101) + gh_sb(src, 9, 110) + gh_sb(src, 10, 116) + gh_sb(src, 11, 45) + gh_sb(src, 12, 114) + gh_sb(src, 13, 101) + gh_sb(src, 14, 113) + gh_sb(src, 15, 117) + gh_sb(src, 16, 101) + gh_sb(src, 17, 115) + gh_sb(src, 18, 116) + gh_sb(src, 19, 115) + gh_sb(src, 20, 47) + gh_sb(src, 21, 105) + gh_sb(src, 22, 116) + gh_sb(src, 23, 101) + gh_sb(src, 24, 109) + gh_sb(src, 25, 115) in
let t15_m1 = gh_match_route(src + (_pcr & 0), 26) == 50 ? 1 : 0 in
let _pcrv = gh_sb(src, 0, 47) + gh_sb(src, 1, 97) + gh_sb(src, 2, 112) + gh_sb(src, 3, 105) + gh_sb(src, 4, 47) + gh_sb(src, 5, 118) + gh_sb(src, 6, 49) + gh_sb(src, 7, 47) + gh_sb(src, 8, 99) + gh_sb(src, 9, 108) + gh_sb(src, 10, 105) + gh_sb(src, 11, 101) + gh_sb(src, 12, 110) + gh_sb(src, 13, 116) + gh_sb(src, 14, 45) + gh_sb(src, 15, 114) + gh_sb(src, 16, 101) + gh_sb(src, 17, 113) + gh_sb(src, 18, 117) + gh_sb(src, 19, 101) + gh_sb(src, 20, 115) + gh_sb(src, 21, 116) + gh_sb(src, 22, 115) + gh_sb(src, 23, 47) + gh_sb(src, 24, 105) + gh_sb(src, 25, 116) + gh_sb(src, 26, 101) + gh_sb(src, 27, 109) + gh_sb(src, 28, 115) in
let t15_m2 = gh_match_route(src + (_pcrv & 0), 29) == 50 ? 1 : 0 in
let _mcr1 = buf_set_u64(mem + 41216, 168, 18892) in
let t15_p1 = gh_route_upstream_port(50, mem + 41216 + (_mcr1 & 0)) == 18892 ? 1 : 0 in
let _mcr0 = buf_set_u64(mem + 41216, 168, 0) in
let t15_p2 = gh_route_upstream_port(50, mem + 41216 + (_mcr0 & 0)) == 18096 ? 1 : 0 in
let t15 = (t15_m1 == 1 && t15_m2 == 1 && t15_p1 == 1 && t15_p2 == 1) ? 1 : 0 in
let _pia = gh_sb(src, 0, 47) + gh_sb(src, 1, 97) + gh_sb(src, 2, 112) + gh_sb(src, 3, 105) + gh_sb(src, 4, 47) + gh_sb(src, 5, 105) + gh_sb(src, 6, 110) + gh_sb(src, 7, 116) + gh_sb(src, 8, 101) + gh_sb(src, 9, 103) + gh_sb(src, 10, 114) + gh_sb(src, 11, 97) + gh_sb(src, 12, 116) + gh_sb(src, 13, 105) + gh_sb(src, 14, 111) + gh_sb(src, 15, 110) + gh_sb(src, 16, 115) + gh_sb(src, 17, 47) + gh_sb(src, 18, 115) + gh_sb(src, 19, 116) + gh_sb(src, 20, 97) + gh_sb(src, 21, 116) + gh_sb(src, 22, 117) + gh_sb(src, 23, 115) in
let t16_m1 = gh_match_route(src + (_pia & 0), 24) == 55 ? 1 : 0 in
let _piav = gh_sb(src, 0, 47) + gh_sb(src, 1, 97) + gh_sb(src, 2, 112) + gh_sb(src, 3, 105) + gh_sb(src, 4, 47) + gh_sb(src, 5, 118) + gh_sb(src, 6, 49) + gh_sb(src, 7, 47) + gh_sb(src, 8, 105) + gh_sb(src, 9, 110) + gh_sb(src, 10, 116) + gh_sb(src, 11, 101) + gh_sb(src, 12, 103) + gh_sb(src, 13, 114) + gh_sb(src, 14, 97) + gh_sb(src, 15, 116) + gh_sb(src, 16, 105) + gh_sb(src, 17, 111) + gh_sb(src, 18, 110) + gh_sb(src, 19, 115) + gh_sb(src, 20, 47) + gh_sb(src, 21, 115) + gh_sb(src, 22, 116) + gh_sb(src, 23, 97) + gh_sb(src, 24, 116) + gh_sb(src, 25, 117) + gh_sb(src, 26, 115) in
let t16_m2 = gh_match_route(src + (_piav & 0), 27) == 55 ? 1 : 0 in
let _mia1 = buf_set_u64(mem + 41216, 176, 18896) in
let t16_p1 = gh_route_upstream_port(55, mem + 41216 + (_mia1 & 0)) == 18896 ? 1 : 0 in
let _mia0 = buf_set_u64(mem + 41216, 176, 0) in
let t16_p2 = gh_route_upstream_port(55, mem + 41216 + (_mia0 & 0)) == 18096 ? 1 : 0 in
let t16 = (t16_m1 == 1 && t16_m2 == 1 && t16_p1 == 1 && t16_p2 == 1) ? 1 : 0 in
let ok = t1 + t2 + t3 + t4 + t5 + t6 + t7 + t8 + t9 + t10 + t11 + t12 + t13 + t14 + t15 + t16 + ((_h + _mu + _mz + _mt) & 0) in
ok == 16 ? 0 : (10 + ok);
/// Iteration step finding the NUL terminator of a C string.
effect(mmap) fn gh_cstr_len_s(acc:int, i:int, p:int) -> int =
acc >= 0 ? acc : (gh_ub(p, i) == 0 ? i : (0 - 1));
/// Returns the length of a NUL-terminated C string up to 128 bytes.
effect(mmap) fn gh_cstr_len(p:int) -> int =
let r = iterate(gh_cstr_len_s, 128, (0 - 1), p) in
r < 0 ? 0 : r;

/// Initializes gateway memory, runs self-test or CLI flags, and starts the HTTP server.
effect(net_tcp, openat, read, write, close, mmap, exit_group, proc)
fn main() -> int =
let mem = sys_mmap_rw(131072) in
let cfg = mem + 39680 in
let st = mem + 41216 in
let sec = mem + 41472 in
let argc = cli_argc() in
(argc >= 2 && (gh_ub(cli_argv_ptr(1), 0) == 45 && gh_ub(cli_argv_ptr(1), 1) == 45 && gh_ub(cli_argv_ptr(1), 2) == 115 && gh_ub(cli_argv_ptr(1), 3) == 101 && gh_ub(cli_argv_ptr(1), 4) == 108 && gh_ub(cli_argv_ptr(1), 5) == 102 && gh_ub(cli_argv_ptr(1), 10) == 0 ? 1 : 0) == 1) ? (
let rc = gh_selftest(mem) in
let _w = sys_write(1, rc == 0 ? "GW_HTTP_SELFTEST_OK checks=16\n" : "GW_HTTP_SELFTEST_FAIL\n", rc == 0 ? 30 : 22) in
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
let _cs = sl > 0 ? gh_copy(sec, sp, sl, cfg) : 0 in
let _sl = buf_set_u64(st, 32, sl) in
let _up = buf_set_u64(st, 40, up0) + buf_set_u64(st, 48, up1) + buf_set_u64(st, 56, up2) + buf_set_u64(st, 128, up3) + buf_set_u64(st, 136, up4) + buf_set_u64(st, 144, up5) + buf_set_u64(st, 152, up6) + buf_set_u64(st, 160, up7) + buf_set_u64(st, 168, up8) + buf_set_u64(st, 176, up9) in
let rc = gh_serve(mem, port, max_req) in
sys_exit(rc + ((_cs + _sl + _up) & 0))
);
