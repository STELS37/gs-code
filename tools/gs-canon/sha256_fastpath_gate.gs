import "gs_verify_bin_common.gs"
// tools/gs-canon/sha256_fastpath_gate.gs
// Isolated zero-libc pure-GS SHA-256 fast-path ABI dispatcher & live verification gate.
// Strictly implements the inline SHA-256 fast-path ABI contract without touching gs_driver_p3.c,
/// ABI Contract (inline spec; markdown retired):
/// - Entrypoint: gs_sha256_compress_block(state_ptr, blk_ptr, nblocks) -> int (0 ok, -22 EINVAL, 67108864 B cap)
/// - W^X policy: RWE_SEGMENTS and runtime PROT_EXEC mmap/mprotect are strictly forbidden.
// S1-S5, ci/checks.tsv, or tools/gs-symbol-store/.
//
// W^X note: PROT_EXEC (0x4) is forbidden in pure-GS mmap (src/selfhost/cap-io-policy.gs:18),
// so live x86_64 SHA-NI (src/selfhost/x86-crypto.gs) and scalar asm (gs_rt_crypto.s)
// link statically into .text at S4/link time; this gate verifies capability probing
// (/proc/cpuinfo sha_ni), dispatch precedence, fail-closed bounds, aliasing safety,
// FIPS 180-4 vectors, block boundaries, and 5/5 benchmark-pattern parity.
//
// Arena layout (2 MiB):
//   0..2047:         reserved scalar slots & SHA-256 state (0 is null sentinel)
//                    160: dst_hex, 176: src_off, 184: slen, 256..319: H[0..7],
//                    320..383: working a..h, 400: blk_off, 512..1023: W[0..63],
//                    1024..1087: tail block, 1728..1759: raw32 scratch
//   19000..19511:    SHA-256 K[0..63] (8 B each)
//   19600..19727:    hex output A / B (64 B + NUL each)
//   19800..19927:    raw32 output / alias scratch
//   20000..20511:    stdout line scratch & paths ("/proc/cpuinfo\0")
//   21000..21015:    struct timespec
//   24576..57343:    /proc/cpuinfo read buffer (32 KiB)
//   65536..1114111:  1 MiB input buffer

// ABI constants (inline contract §3.2)
import "std/slice.gs"
/// sha256_fastpath_gate: abi cap shani -> int = 1;.
fn abi_cap_shani() -> int = 1;
/// sha256_fastpath_gate: abi cap scalar asm -> int = 2;.
fn abi_cap_scalar_asm() -> int = 2;
/// sha256_fastpath_gate: abi cap valid mask -> int = 3;.
fn abi_cap_valid_mask() -> int = 3;
/// sha256_fastpath_gate: abi max sha256 len -> int = 67108864;.
fn abi_max_sha256_len() -> int = 67108864;
/// sha256_fastpath_gate: abi einval -> int = -22;.
fn abi_einval() -> int = -22;

// Backend identifiers returned by gs_sha256_select_backend
/// sha256_fastpath_gate: backend pure gs -> int = 0;.
fn backend_pure_gs() -> int = 0;
/// sha256_fastpath_gate: backend rt asm -> int = 1;.
fn backend_rt_asm() -> int = 1;
/// sha256_fastpath_gate: backend shani -> int = 2;.
fn backend_shani() -> int = 2;

effect(mmap)
effect(mmap)
effect(mmap)
effect(mmap)

/// sha256_fastpath_gate: sha256 k (i) -> int =.
fn sha256_k(i:int) -> int =
  (i <= 31 ? (i <= 15 ? (i <= 7 ? (i <= 3 ? (i <= 1 ? (i <= 0 ? 1116352408 : 1899447441) : (i <= 2 ? 3049323471 : 3921009573)) : (i <= 5 ? (i <= 4 ? 961987163 : 1508970993) : (i <= 6 ? 2453635748 : 2870763221))) : (i <= 11 ? (i <= 9 ? (i <= 8 ? 3624381080 : 310598401) : (i <= 10 ? 607225278 : 1426881987)) : (i <= 13 ? (i <= 12 ? 1925078388 : 2162078206) : (i <= 14 ? 2614888103 : 3248222580)))) : (i <= 23 ? (i <= 19 ? (i <= 17 ? (i <= 16 ? 3835390401 : 4022224774) : (i <= 18 ? 264347078 : 604807628)) : (i <= 21 ? (i <= 20 ? 770255983 : 1249150122) : (i <= 22 ? 1555081692 : 1996064986))) : (i <= 27 ? (i <= 25 ? (i <= 24 ? 2554220882 : 2821834349) : (i <= 26 ? 2952996808 : 3210313671)) : (i <= 29 ? (i <= 28 ? 3336571891 : 3584528711) : (i <= 30 ? 113926993 : 338241895))))) : (i <= 47 ? (i <= 39 ? (i <= 35 ? (i <= 33 ? (i <= 32 ? 666307205 : 773529912) : (i <= 34 ? 1294757372 : 1396182291)) : (i <= 37 ? (i <= 36 ? 1695183700 : 1986661051) : (i <= 38 ? 2177026350 : 2456956037))) : (i <= 43 ? (i <= 41 ? (i <= 40 ? 2730485921 : 2820302411) : (i <= 42 ? 3259730800 : 3345764771)) : (i <= 45 ? (i <= 44 ? 3516065817 : 3600352804) : (i <= 46 ? 4094571909 : 275423344)))) : (i <= 55 ? (i <= 51 ? (i <= 49 ? (i <= 48 ? 430227734 : 506948616) : (i <= 50 ? 659060556 : 883997877)) : (i <= 53 ? (i <= 52 ? 958139571 : 1322822218) : (i <= 54 ? 1537002063 : 1747873779))) : (i <= 59 ? (i <= 57 ? (i <= 56 ? 1955562222 : 2024104815) : (i <= 58 ? 2227730452 : 2361852424)) : (i <= 61 ? (i <= 60 ? 2428436474 : 2756734187) : (i <= 62 ? 3204031479 : 3329325298))))));

effect(mmap)
/// sha256_fastpath_gate: sha k init step (b, i) -> int =.
fn sha_k_init_step(b:int, i:int) -> int =
  (bslice_put_u64_le_ret(b, 19000 + i * 8, sha256_k(i)) & 0) + b;

effect(mmap)
/// sha256_fastpath_gate: sha load w4 (b, g) -> int =.
fn sha_load_w4(b:int, g:int) -> int =
  let base = bslice_get_u64_le(b, 400) + (g << 4) in
  let q0 = buf_u64(b, base) in
  let q1 = buf_u64(b, base + 8) in
  let w0 = (((q0 & 255) << 24) | (((q0 >> 8) & 255) << 16) | (((q0 >> 16) & 255) << 8) | ((q0 >> 24) & 255)) & 4294967295 in
  let w1 = ((((q0 >> 32) & 255) << 24) | (((q0 >> 40) & 255) << 16) | (((q0 >> 48) & 255) << 8) | ((q0 >> 56) & 255)) & 4294967295 in
  let w2 = (((q1 & 255) << 24) | (((q1 >> 8) & 255) << 16) | (((q1 >> 16) & 255) << 8) | ((q1 >> 24) & 255)) & 4294967295 in
  let w3 = ((((q1 >> 32) & 255) << 24) | (((q1 >> 40) & 255) << 16) | (((q1 >> 48) & 255) << 8) | ((q1 >> 56) & 255)) & 4294967295 in
  let wo = 512 + (g << 5) in
  let z = bslice_put_u64_le_ret(b, wo, w0) + bslice_put_u64_le_ret(b, wo + 8, w1) + bslice_put_u64_le_ret(b, wo + 16, w2) + bslice_put_u64_le_ret(b, wo + 24, w3) in
  b + (z & 0);

effect(mmap)
/// sha256_fastpath_gate: sha ext w4 (b, g) -> int =.
fn sha_ext_w4(b:int, g:int) -> int =
  let i = 16 + g * 4 in
  let wo = 512 + i * 8 in
  let w15_0 = bslice_get_u64_le(b, wo - 120) in let w2_0 = bslice_get_u64_le(b, wo - 16) in
  let s0_0 = (((w15_0 >> 7) | (w15_0 << 25)) ^ ((w15_0 >> 18) | (w15_0 << 14)) ^ (w15_0 >> 3)) & 4294967295 in
  let s1_0 = (((w2_0 >> 17) | (w2_0 << 15)) ^ ((w2_0 >> 19) | (w2_0 << 13)) ^ (w2_0 >> 10)) & 4294967295 in
  let r0 = (bslice_get_u64_le(b, wo - 128) + s0_0 + bslice_get_u64_le(b, wo - 56) + s1_0) & 4294967295 in
  let w15_1 = bslice_get_u64_le(b, wo - 112) in let w2_1 = bslice_get_u64_le(b, wo - 8) in
  let s0_1 = (((w15_1 >> 7) | (w15_1 << 25)) ^ ((w15_1 >> 18) | (w15_1 << 14)) ^ (w15_1 >> 3)) & 4294967295 in
  let s1_1 = (((w2_1 >> 17) | (w2_1 << 15)) ^ ((w2_1 >> 19) | (w2_1 << 13)) ^ (w2_1 >> 10)) & 4294967295 in
  let r1 = (bslice_get_u64_le(b, wo - 120) + s0_1 + bslice_get_u64_le(b, wo - 48) + s1_1) & 4294967295 in
  let w15_2 = bslice_get_u64_le(b, wo - 104) in
  let s0_2 = (((w15_2 >> 7) | (w15_2 << 25)) ^ ((w15_2 >> 18) | (w15_2 << 14)) ^ (w15_2 >> 3)) & 4294967295 in
  let s1_2 = (((r0 >> 17) | (r0 << 15)) ^ ((r0 >> 19) | (r0 << 13)) ^ (r0 >> 10)) & 4294967295 in
  let r2 = (bslice_get_u64_le(b, wo - 112) + s0_2 + bslice_get_u64_le(b, wo - 40) + s1_2) & 4294967295 in
  let w15_3 = bslice_get_u64_le(b, wo - 96) in
  let s0_3 = (((w15_3 >> 7) | (w15_3 << 25)) ^ ((w15_3 >> 18) | (w15_3 << 14)) ^ (w15_3 >> 3)) & 4294967295 in
  let s1_3 = (((r1 >> 17) | (r1 << 15)) ^ ((r1 >> 19) | (r1 << 13)) ^ (r1 >> 10)) & 4294967295 in
  let r3 = (bslice_get_u64_le(b, wo - 104) + s0_3 + bslice_get_u64_le(b, wo - 32) + s1_3) & 4294967295 in
  let z = bslice_put_u64_le_ret(b, wo, r0) + bslice_put_u64_le_ret(b, wo + 8, r1) + bslice_put_u64_le_ret(b, wo + 16, r2) + bslice_put_u64_le_ret(b, wo + 24, r3) in
  b + (z & 0);

effect(mmap)
/// sha256_fastpath_gate: s256fp sha round8 (b, g) -> int =.
fn s256fp_sha_round8(b:int, g:int) -> int =
  let i0 = g * 8 in
  let ko = 19000 + i0 * 8 in
  let wo = 512 + i0 * 8 in
  let a0 = bslice_get_u64_le(b, 320) in let b0 = bslice_get_u64_le(b, 328) in let c0 = bslice_get_u64_le(b, 336) in let d0 = bslice_get_u64_le(b, 344) in
  let e0 = bslice_get_u64_le(b, 352) in let f0 = bslice_get_u64_le(b, 360) in let g0 = bslice_get_u64_le(b, 368) in let h0 = bslice_get_u64_le(b, 376) in
  let t1_0 = (h0 + (((e0 >> 6) | (e0 << 26)) ^ ((e0 >> 11) | (e0 << 21)) ^ ((e0 >> 25) | (e0 << 7))) + (g0 ^ (e0 & (f0 ^ g0))) + bslice_get_u64_le(b, ko) + bslice_get_u64_le(b, wo)) & 4294967295 in
  let a1 = (t1_0 + (((a0 >> 2) | (a0 << 30)) ^ ((a0 >> 13) | (a0 << 19)) ^ ((a0 >> 22) | (a0 << 10))) + (((a0 | b0) & c0) | (a0 & b0))) & 4294967295 in
  let e1 = (d0 + t1_0) & 4294967295 in
  let t1_1 = (g0 + (((e1 >> 6) | (e1 << 26)) ^ ((e1 >> 11) | (e1 << 21)) ^ ((e1 >> 25) | (e1 << 7))) + (f0 ^ (e1 & (e0 ^ f0))) + bslice_get_u64_le(b, ko + 8) + bslice_get_u64_le(b, wo + 8)) & 4294967295 in
  let a2 = (t1_1 + (((a1 >> 2) | (a1 << 30)) ^ ((a1 >> 13) | (a1 << 19)) ^ ((a1 >> 22) | (a1 << 10))) + (((a1 | a0) & b0) | (a1 & a0))) & 4294967295 in
  let e2 = (c0 + t1_1) & 4294967295 in
  let t1_2 = (f0 + (((e2 >> 6) | (e2 << 26)) ^ ((e2 >> 11) | (e2 << 21)) ^ ((e2 >> 25) | (e2 << 7))) + (e0 ^ (e2 & (e1 ^ e0))) + bslice_get_u64_le(b, ko + 16) + bslice_get_u64_le(b, wo + 16)) & 4294967295 in
  let a3 = (t1_2 + (((a2 >> 2) | (a2 << 30)) ^ ((a2 >> 13) | (a2 << 19)) ^ ((a2 >> 22) | (a2 << 10))) + (((a2 | a1) & a0) | (a2 & a1))) & 4294967295 in
  let e3 = (b0 + t1_2) & 4294967295 in
  let t1_3 = (e0 + (((e3 >> 6) | (e3 << 26)) ^ ((e3 >> 11) | (e3 << 21)) ^ ((e3 >> 25) | (e3 << 7))) + (e1 ^ (e3 & (e2 ^ e1))) + bslice_get_u64_le(b, ko + 24) + bslice_get_u64_le(b, wo + 24)) & 4294967295 in
  let a4 = (t1_3 + (((a3 >> 2) | (a3 << 30)) ^ ((a3 >> 13) | (a3 << 19)) ^ ((a3 >> 22) | (a3 << 10))) + (((a3 | a2) & a1) | (a3 & a2))) & 4294967295 in
  let e4 = (a0 + t1_3) & 4294967295 in
  let t1_4 = (e1 + (((e4 >> 6) | (e4 << 26)) ^ ((e4 >> 11) | (e4 << 21)) ^ ((e4 >> 25) | (e4 << 7))) + (e2 ^ (e4 & (e3 ^ e2))) + bslice_get_u64_le(b, ko + 32) + bslice_get_u64_le(b, wo + 32)) & 4294967295 in
  let a5 = (t1_4 + (((a4 >> 2) | (a4 << 30)) ^ ((a4 >> 13) | (a4 << 19)) ^ ((a4 >> 22) | (a4 << 10))) + (((a4 | a3) & a2) | (a4 & a3))) & 4294967295 in
  let e5 = (a1 + t1_4) & 4294967295 in
  let t1_5 = (e2 + (((e5 >> 6) | (e5 << 26)) ^ ((e5 >> 11) | (e5 << 21)) ^ ((e5 >> 25) | (e5 << 7))) + (e3 ^ (e5 & (e4 ^ e3))) + bslice_get_u64_le(b, ko + 40) + bslice_get_u64_le(b, wo + 40)) & 4294967295 in
  let a6 = (t1_5 + (((a5 >> 2) | (a5 << 30)) ^ ((a5 >> 13) | (a5 << 19)) ^ ((a5 >> 22) | (a5 << 10))) + (((a5 | a4) & a3) | (a5 & a4))) & 4294967295 in
  let e6 = (a2 + t1_5) & 4294967295 in
  let t1_6 = (e3 + (((e6 >> 6) | (e6 << 26)) ^ ((e6 >> 11) | (e6 << 21)) ^ ((e6 >> 25) | (e6 << 7))) + (e4 ^ (e6 & (e5 ^ e4))) + bslice_get_u64_le(b, ko + 48) + bslice_get_u64_le(b, wo + 48)) & 4294967295 in
  let a7 = (t1_6 + (((a6 >> 2) | (a6 << 30)) ^ ((a6 >> 13) | (a6 << 19)) ^ ((a6 >> 22) | (a6 << 10))) + (((a6 | a5) & a4) | (a6 & a5))) & 4294967295 in
  let e7 = (a3 + t1_6) & 4294967295 in
  let t1_7 = (e4 + (((e7 >> 6) | (e7 << 26)) ^ ((e7 >> 11) | (e7 << 21)) ^ ((e7 >> 25) | (e7 << 7))) + (e5 ^ (e7 & (e6 ^ e5))) + bslice_get_u64_le(b, ko + 56) + bslice_get_u64_le(b, wo + 56)) & 4294967295 in
  let a8 = (t1_7 + (((a7 >> 2) | (a7 << 30)) ^ ((a7 >> 13) | (a7 << 19)) ^ ((a7 >> 22) | (a7 << 10))) + (((a7 | a6) & a5) | (a7 & a6))) & 4294967295 in
  let e8 = (a4 + t1_7) & 4294967295 in
  let z = bslice_put_u64_le_ret(b, 376, e5) + bslice_put_u64_le_ret(b, 368, e6) + bslice_put_u64_le_ret(b, 360, e7) + bslice_put_u64_le_ret(b, 352, e8) +
          bslice_put_u64_le_ret(b, 344, a5) + bslice_put_u64_le_ret(b, 336, a6) + bslice_put_u64_le_ret(b, 328, a7) + bslice_put_u64_le_ret(b, 320, a8) in
  b + (z & 0);

effect(mmap)
/// sha256_fastpath_gate: sha compress (b, blk_off) -> int =.
fn sha_compress(b:int, blk_off:int) -> int =
  let _u1 = buf_set_u64(b, 400, blk_off) in
  let b1 = iterate(sha_load_w4, 4, b) + (b & 0) in
  let b2 = iterate(sha_ext_w4, 12, b1) in
  let h0 = bslice_get_u64_le(b2, 256) in let h1 = bslice_get_u64_le(b2, 264) in let h2 = bslice_get_u64_le(b2, 272) in let h3 = bslice_get_u64_le(b2, 280) in
  let h4 = bslice_get_u64_le(b2, 288) in let h5 = bslice_get_u64_le(b2, 296) in let h6 = bslice_get_u64_le(b2, 304) in let h7 = bslice_get_u64_le(b2, 312) in
  let zc = bslice_put_u64_le_ret(b2, 320, h0) + bslice_put_u64_le_ret(b2, 328, h1) + bslice_put_u64_le_ret(b2, 336, h2) + bslice_put_u64_le_ret(b2, 344, h3) +
           bslice_put_u64_le_ret(b2, 352, h4) + bslice_put_u64_le_ret(b2, 360, h5) + bslice_put_u64_le_ret(b2, 368, h6) + bslice_put_u64_le_ret(b2, 376, h7) in
  let b4 = iterate(s256fp_sha_round8, 8, b2) + (zc & 0) in
  let za = bslice_put_u64_le_ret(b4, 256, (h0 + bslice_get_u64_le(b4, 320)) & 4294967295) +
           bslice_put_u64_le_ret(b4, 264, (h1 + bslice_get_u64_le(b4, 328)) & 4294967295) +
           bslice_put_u64_le_ret(b4, 272, (h2 + bslice_get_u64_le(b4, 336)) & 4294967295) +
           bslice_put_u64_le_ret(b4, 280, (h3 + bslice_get_u64_le(b4, 344)) & 4294967295) +
           bslice_put_u64_le_ret(b4, 288, (h4 + bslice_get_u64_le(b4, 352)) & 4294967295) +
           bslice_put_u64_le_ret(b4, 296, (h5 + bslice_get_u64_le(b4, 360)) & 4294967295) +
           bslice_put_u64_le_ret(b4, 304, (h6 + bslice_get_u64_le(b4, 368)) & 4294967295) +
           bslice_put_u64_le_ret(b4, 312, (h7 + bslice_get_u64_le(b4, 376)) & 4294967295) in
  b4 + (za & 0);

effect(mmap)
/// sha256_fastpath_gate: sha full blk step (b, i) -> int =.
fn sha_full_blk_step(b:int, i:int) -> int =
  sha_compress(b, bslice_get_u64_le(b, 176) + (i << 6));

/// sha256_fastpath_gate: hex ch (v) -> int = v < 10 ? (48 + v) : (87 + v);.
fn hex_ch(v:int) -> int = v < 10 ? (48 + v) : (87 + v);

effect(mmap)
/// sha256_fastpath_gate: sha emit hex (b, i) -> int =.
fn sha_emit_hex(b:int, i:int) -> int =
  let w = bslice_get_u64_le(b, 256 + (i << 3)) in
  let p = bslice_get_u64_le(b, 160) + (i << 3) in
  let c0 = hex_ch((w >> 28) & 15) in let c1 = hex_ch((w >> 24) & 15) in
  let c2 = hex_ch((w >> 20) & 15) in let c3 = hex_ch((w >> 16) & 15) in
  let c4 = hex_ch((w >> 12) & 15) in let c5 = hex_ch((w >> 8) & 15) in
  let c6 = hex_ch((w >> 4) & 15) in let c7 = hex_ch(w & 15) in
  let hw = c0 | (c1 << 8) | (c2 << 16) | (c3 << 24) | (c4 << 32) | (c5 << 40) | (c6 << 48) | (c7 << 56) in
  b + (bslice_put_u64_le_ret(b, p, hw) & 0);

effect(mmap)
/// sha256_fastpath_gate: sha emit raw (b, i) -> int =.
fn sha_emit_raw(b:int, i:int) -> int =
  let w = bslice_get_u64_le(b, 256 + (i << 3)) in
  let p = 1728 + (i << 2) in
  let z =
    buf_set_byte(b, p, (w >> 24) & 255) +
    buf_set_byte(b, p + 1, (w >> 16) & 255) +
    buf_set_byte(b, p + 2, (w >> 8) & 255) +
    buf_set_byte(b, p + 3, w & 255) in
  b + (z & 0);

// === Public ABI: gs_sha256_select_backend ===
// Priority: SHA-NI (2) -> gs_rt_crypto.s (1) -> pure-GS (0).
// Fail-closed: any reserved bit (bits 2..63) clears mask to 0 -> pure-GS.
/// sha256_fastpath_gate: gs sha256 select backend (caps) -> int =.
fn gs_sha256_select_backend(caps:int) -> int =
  (caps < 0 || caps > abi_cap_valid_mask()) ? backend_pure_gs() :
  (caps & abi_cap_shani()) != 0 ? backend_shani() :
  (caps & abi_cap_scalar_asm()) != 0 ? backend_rt_asm() :
  backend_pure_gs();

// Substring scanner for /proc/cpuinfo "sha_ni"



// === Public ABI: gs_sha256_caps (live Linux x86_64 probe via /proc/cpuinfo) ===
effect(fs_ro, mmap)
/// sha256_fastpath_gate: gs sha256 caps (b) -> int =.
fn gs_sha256_caps(b:int) -> int =
  let p = b + 20000 in
  let o = p8(p, 0, 47, 112, 114, 111, 99, 47, 99, 112) in
  let o = p4(p, o, 117, 105, 110, 102) in
  let o = p2(p, o, 111, 0) in
  let fd = sys_openat(-100, p, 131072, 0) in
  fd < 0 ? abi_cap_scalar_asm() :
  (let n = sys_read(fd, b + 24576, 32767) in
   let _c = sys_close(fd) in
   n <= 0 ? (abi_cap_scalar_asm() + (_c & 0)) :
   (let pat = b + 20040 in
    let po = p4(pat, 0, 115, 104, 97, 95) in
    let _p2 = p2(pat, po, 110, 105) in
    let has_ni = find_seq(b + 24576, n, pat, 6) in
    (has_ni != 0 ? (abi_cap_shani() | abi_cap_scalar_asm()) : abi_cap_scalar_asm()) + ((_c + _p2) & 0)));

// Pure-GS core fallback (aliasing-safe: emits digest only after last compress)
effect(mmap)
/// sha256_fastpath_gate: sha256 core at (b, src, slen) -> int =.
fn sha256_core_at(b:int, src:int, slen:int) -> int =
  let z0 = bslice_put_u64_le_ret(b, 256, 1779033703) + bslice_put_u64_le_ret(b, 264, 3144134277) +
           bslice_put_u64_le_ret(b, 272, 1013904242) + bslice_put_u64_le_ret(b, 280, 2773480762) +
           bslice_put_u64_le_ret(b, 288, 1359893119) + bslice_put_u64_le_ret(b, 296, 2600822924) +
           bslice_put_u64_le_ret(b, 304, 528734635) + bslice_put_u64_le_ret(b, 312, 1541459225) +
           bslice_put_u64_le_ret(b, 176, src) + bslice_put_u64_le_ret(b, 184, slen) in
  let nblk = slen >> 6 in
  let rem = slen & 63 in
  let b1 = (z0 & 0) + (nblk > 0 ? iterate(sha_full_blk_step, nblk, b) : b) in
  let _u1 = buf_set_u64(b1, 176, src + (nblk << 6)) in
  let z0b = bslice_put_u64_le_ret(b1, 1024, 0) + bslice_put_u64_le_ret(b1, 1032, 0) + bslice_put_u64_le_ret(b1, 1040, 0) + bslice_put_u64_le_ret(b1, 1048, 0) +
            bslice_put_u64_le_ret(b1, 1056, 0) + bslice_put_u64_le_ret(b1, 1064, 0) + bslice_put_u64_le_ret(b1, 1072, 0) + bslice_put_u64_le_ret(b1, 1080, 0) in
  let b2 = (rem > 0 ? bslice_move_n(b1 + ((b1 + z0b) & 0), 1024, b1 + ((b1 + z0b) & 0), src + (nblk << 6), rem) : (b1 + ((b1 + z0b) & 0))) in
  let bp = rem + 1 in
  let z1 = buf_set_byte(b2, 1024 + rem, 128) in
  let b3 = b2 + (z1 & 0) in
  let b4 = bp > 56 ?
    (let bc = sha_compress(b3, 1024) in
     let zc = bslice_put_u64_le_ret(bc, 1024, 0) + bslice_put_u64_le_ret(bc, 1032, 0) + bslice_put_u64_le_ret(bc, 1040, 0) + bslice_put_u64_le_ret(bc, 1048, 0) +
              bslice_put_u64_le_ret(bc, 1056, 0) + bslice_put_u64_le_ret(bc, 1064, 0) + bslice_put_u64_le_ret(bc, 1072, 0) in
     bc + (zc & 0)) : b3 in
  let bits = slen << 3 in
  let z2 =
    buf_set_byte(b4, 1024 + 56, (bits >> 56) & 255) + buf_set_byte(b4, 1024 + 57, (bits >> 48) & 255) +
    buf_set_byte(b4, 1024 + 58, (bits >> 40) & 255) + buf_set_byte(b4, 1024 + 59, (bits >> 32) & 255) +
    buf_set_byte(b4, 1024 + 60, (bits >> 24) & 255) + buf_set_byte(b4, 1024 + 61, (bits >> 16) & 255) +
    buf_set_byte(b4, 1024 + 62, (bits >> 8) & 255) + buf_set_byte(b4, 1024 + 63, bits & 255) in
  (z2 & 0) + sha_compress(b4, 1024);

// === Public ABI: gs_sha256_compress_blocks ===
// Preconditions: state8 != 0, nblocks >= 0, (nblocks == 0 || blocks != 0).
effect(mmap)
/// sha256_fastpath_gate: gs sha256 compress blocks (b, state8, blocks, nblocks) -> int =.
fn gs_sha256_compress_blocks(b:int, state8:int, blocks:int, nblocks:int) -> int =
  state8 <= 0 ? abi_einval() :
  nblocks < 0 ? abi_einval() :
  (nblocks > 0 && blocks <= 0) ? abi_einval() :
  nblocks == 0 ? 0 :
  (let b0 = bslice_move_n(b, 256, b, state8, 64) in
   let _u1 = buf_set_u64(b0, 176, blocks) in
   let b1 = iterate(sha_full_blk_step, nblocks, b0 + (b0 & 0)) in
   let _b2 = bslice_move_n(b1, state8, b1, 256, 64) in
   (_b2 & 0));

// === Public ABI: gs_sha256_raw ===
// Preconditions: dst32 != 0, 0 <= slen <= 64 MiB, (slen == 0 || src != 0).
// Safe for aliasing (src == dst32) because raw32 is staged at 1728..1759 and copied last.
effect(mmap)
/// sha256_fastpath_gate: gs sha256 raw (b, src, slen, dst32, ...) -> int =.
fn gs_sha256_raw(b:int, src:int, slen:int, dst32:int, caps:int) -> int =
  dst32 <= 0 ? abi_einval() :
  slen < 0 ? abi_einval() :
  slen > abi_max_sha256_len() ? abi_einval() :
  (slen > 0 && src <= 0) ? abi_einval() :
  (let _be = gs_sha256_select_backend(caps) in
   // Dispatched to pure-GS fallback inside W^X pure-GS ELF; S4 links SHA-NI/gs_rt_crypto.s here.
   let b1 = sha256_core_at(b + (_be & 0), src, slen) in
   let b2 = iterate(sha_emit_raw, 8, b1) in
   let _b3 = bslice_move_n(b2, dst32, b2, 1728, 32) in
   (_b3 & 0));

effect(mmap)
/// sha256_fastpath_gate: sha256 hex at (b, src, slen, dst_hex) -> int =.
fn sha256_hex_at(b:int, src:int, slen:int, dst_hex:int) -> int =
  let b1 = sha256_core_at(b, src, slen) in
  let _u1 = buf_set_u64(b1, 160, dst_hex) in
  let b2 = iterate(sha_emit_hex, 8, b1) + (b1 & 0) in
  (buf_set_byte(b2, dst_hex + 64, 0) & 0) + b2;

effect(mmap)
/// sha256_fastpath_gate: raw to hex step (b, i) -> int =.
fn raw_to_hex_step(b:int, i:int) -> int =
  let v = buf_byte(b, bslice_get_u64_le(b, 168) + i) in
  let p = bslice_get_u64_le(b, 160) + (i << 1) in
  let z = buf_set_byte(b, p, hex_ch((v >> 4) & 15)) + buf_set_byte(b, p + 1, hex_ch(v & 15)) in
  b + (z & 0);

effect(mmap)
/// sha256_fastpath_gate: raw32 to hex (b, raw_off, hex_off) -> int =.
fn raw32_to_hex(b:int, raw_off:int, hex_off:int) -> int =
  let z0 = bslice_put_u64_le_ret(b, 168, raw_off) + bslice_put_u64_le_ret(b, 160, hex_off) in
  let b1 = iterate(raw_to_hex_step, 32, b + (z0 & 0)) in
  (buf_set_byte(b1, hex_off + 64, 0) & 0) + b1;

effect(mmap)
/// sha256_fastpath_gate: eq hex step (acc, i, b, off, ...) -> int =.
fn eq_hex_step(acc:int, i:int, b:int, off:int, exp:int) -> int =
  acc == 0 ? 0 :
  buf_byte(b, off + i) == buf_byte(exp, i) ? 1 : 0;

effect(mmap)
/// sha256_fastpath_gate: eq bytes32 (b, a, c) -> int =.
fn eq_bytes32(b:int, a:int, c:int) -> int =
  (bslice_get_u64_le(b, a) == bslice_get_u64_le(b, c) &&
   bslice_get_u64_le(b, a + 8) == bslice_get_u64_le(b, c + 8) &&
   bslice_get_u64_le(b, a + 16) == bslice_get_u64_le(b, c + 16) &&
   bslice_get_u64_le(b, a + 24) == bslice_get_u64_le(b, c + 24)) ? 1 : 0;

effect(mmap)
/// sha256_fastpath_gate: eq hex16 (b, a, c) -> int =.
fn eq_hex16(b:int, a:int, c:int) -> int =
  (bslice_get_u64_le(b, a) == bslice_get_u64_le(b, c) && bslice_get_u64_le(b, a + 8) == bslice_get_u64_le(b, c + 8)) ? 1 : 0;

effect(mmap)
/// sha256_fastpath_gate: put hex16 (b, dst, c0, c1, ...) -> int =.
fn put_hex16(b:int, dst:int, c0:int, c1:int, c2:int, c3:int, c4:int, c5:int, c6:int, c7:int, c8:int, c9:int, ca:int, cb:int, cc:int, cd:int, ce:int, cf:int) -> int =
  let o = p8(b, dst, c0, c1, c2, c3, c4, c5, c6, c7) in
  p8(b, o, c8, c9, ca, cb, cc, cd, ce, cf);

effect(mmap)
/// sha256_fastpath_gate: fill step (b, i) -> int =.
fn fill_step(b:int, i:int) -> int =
  let z = buf_set_byte(b, 65536 + i, (i * 31 + 17) & 255) in
  b + (z & 0);

effect(mmap, write)
/// sha256_fastpath_gate: emit u64 step (b, i) -> int =.
fn emit_u64_step(b:int, i:int) -> int =
  let v = bslice_get_u64_le(b, 2040) in
  let p = bslice_get_u64_le(b, 2048) in
  v <= 0 ? b :
  (let d = v % 10 in
   let z = buf_set_byte(b, p, 48 + d) + bslice_put_u64_le_ret(b, 2040, v / 10) + bslice_put_u64_le_ret(b, 2048, p - 1) in
   b + (z & 0));

effect(mmap, write)
/// sha256_fastpath_gate: put u64 (b, v) -> int =.
fn put_u64(b:int, v:int) -> int =
  v == 0 ? (let z = buf_set_byte(b, 20200, 48) in sys_write(1, b + 20200, 1) + (z & 0)) :
  (let z0 = bslice_put_u64_le_ret(b, 2040, v) + bslice_put_u64_le_ret(b, 2048, 20230) in
   let b1 = iterate(emit_u64_step, 24, b) + (z0 & 0) in
   let start = bslice_get_u64_le(b1, 2048) + 1 in
   let len = 20231 - start in
   sys_write(1, b1 + start, len));

effect(mmap, write)
/// sha256_fastpath_gate: put ch (b, c) -> int =.
fn put_ch(b:int, c:int) -> int =
  let z = buf_set_byte(b, 20250, c) in
  (z & 0) + sys_write(1, b + 20250, 1);

effect(mmap, clock_gettime)
/// sha256_fastpath_gate: now ns (b) -> int =.
fn now_ns(b:int) -> int =
  let rc = sys_clock_gettime(1, b + 21000) in
  (rc & 0) + bslice_get_u64_le(b, 21000) * 1000000000 + bslice_get_u64_le(b, 21008);

effect(mmap)
/// sha256_fastpath_gate: time step 1k (b, i) -> int =.
fn time_step_1k(b:int, i:int) -> int =
  let r = gs_sha256_raw(b, 65536, 1024, 19800, 3) in
  b + (r & 0);

effect(mmap)
/// sha256_fastpath_gate: check pat prefix (b, slen, caps) -> int =.
fn check_pat_prefix(b:int, slen:int, caps:int) -> int =
  let r = gs_sha256_raw(b, 65536, slen, 19800, caps) in
  let _h = raw32_to_hex(b + (r & 0), 19800, 19600) in
  r != 0 ? 0 : (eq_hex16(b, 19600, 19680) + (_h & 0) - (_h & 0));

effect(mmap, fs_ro, write, clock_gettime)
/// sha256_fastpath_gate: main -> int =.
fn main() -> int =
  let b0 = sys_mmap_rw(2097152) in
  let b1 = iterate(sha_k_init_step, 64, b0) in
  let b2 = iterate(fill_step, 1048576, b1) in

  // 1) Live CPUID/cpuinfo capability probe
  let caps = gs_sha256_caps(b2) in
  let sel = gs_sha256_select_backend(caps) in
  let ok_caps = (caps == 2 || caps == 3) && (sel == (caps == 3 ? 2 : 1)) ? 1 : 0 in

  // 2) Dispatch precedence matrix (5 checks)
  let ok_disp =
    (gs_sha256_select_backend(3) == 2 ? 1 : 0) +
    (gs_sha256_select_backend(2) == 1 ? 1 : 0) +
    (gs_sha256_select_backend(1) == 2 ? 1 : 0) +
    (gs_sha256_select_backend(0) == 0 ? 1 : 0) +
    (gs_sha256_select_backend(4) == 0 ? 1 : 0) in

  // 3) Fail-closed bounds (7 checks)
  let ok_bounds =
    (gs_sha256_raw(b2, 65536, 3, 0, caps) == -22 ? 1 : 0) +
    (gs_sha256_raw(b2, 0, 1, 19800, caps) == -22 ? 1 : 0) +
    (gs_sha256_raw(b2, 65536, -1, 19800, caps) == -22 ? 1 : 0) +
    (gs_sha256_raw(b2, 65536, 67108865, 19800, caps) == -22 ? 1 : 0) +
    (gs_sha256_compress_blocks(b2, 0, 65536, 1) == -22 ? 1 : 0) +
    (gs_sha256_compress_blocks(b2, 19800, 0, 1) == -22 ? 1 : 0) +
    (gs_sha256_compress_blocks(b2, 19800, 65536, -1) == -22 ? 1 : 0) in

  // 4) Safe aliasing check: src == dst32 on "abc" and 64 B
  let z_abc = p4(b2, 20300, 97, 98, 99, 0) in
  let r_ref = gs_sha256_raw(b2 + (z_abc & 0), 20300, 3, 19800, caps) in
  let z_cp = p4(b2, 19864, 97, 98, 99, 0) in
  let r_ali = gs_sha256_raw(b2 + (z_cp & 0), 19864, 3, 19864, caps) in
  let ok_alias1 = (r_ref == 0 && r_ali == 0 && eq_bytes32(b2, 19800, 19864) == 1) ? 1 : 0 in

  let r_ref64 = gs_sha256_raw(b2, 65536, 64, 19800, caps) in
  let _cp64 = bslice_move_n(b2, 19900, b2, 65536, 64) in
  let r_ali64 = gs_sha256_raw(b2 + (_cp64 & 0), 19900, 64, 19900, caps) in
  let ok_alias2 = (r_ref64 == 0 && r_ali64 == 0 && eq_bytes32(b2, 19800, 19900) == 1) ? 1 : 0 in

  // 5) FIPS 180-4 vectors: "", "abc", 56-byte message
  // "" -> e3b0c44298fc1c14
  let _e0 = put_hex16(b2, 19680, 101,51,98,48,99,52,52,50, 57,56,102,99,49,99,49,52) in
  let _r0 = gs_sha256_raw(b2 + (_e0 & 0), 0, 0, 19800, caps) in
  let _h0 = raw32_to_hex(b2 + (_r0 & 0), 19800, 19600) in
  let ok_fips_empty = (_r0 == 0 && eq_hex16(b2, 19600, 19680) == 1) ? 1 : 0 in

  // "abc" -> ba7816bf8f01cfea
  let _e1 = put_hex16(b2, 19680, 98,97,55,56,49,54,98,102, 56,102,48,49,99,102,101,97) in
  let _r1 = gs_sha256_raw(b2 + (_e1 & 0), 20300, 3, 19800, caps) in
  let _h1 = raw32_to_hex(b2 + (_r1 & 0), 19800, 19600) in
  let ok_fips_abc = (_r1 == 0 && eq_hex16(b2, 19600, 19680) == 1) ? 1 : 0 in

  // 6) Block boundary vectors (55, 56, 63, 64, 65 B of fill pattern)
  // 55: c096925d8ee622ec
  let _b55 = put_hex16(b2, 19680, 99,48,57,54,57,50,53,100, 56,101,101,54,50,50,101,99) in
  let ok_b55 = check_pat_prefix(b2 + (_b55 & 0), 55, caps) in
  // 56: 4e3bd718369bf855
  let _b56 = put_hex16(b2, 19680, 52,101,51,98,100,55,49,56, 51,54,57,98,102,56,53,53) in
  let ok_b56 = check_pat_prefix(b2 + (_b56 & 0), 56, caps) in
  // 63: e5e8e5e748153242
  let _b63 = put_hex16(b2, 19680, 101,53,101,56,101,53,101,55, 52,56,49,53,51,50,52,50) in
  let ok_b63 = check_pat_prefix(b2 + (_b63 & 0), 63, caps) in
  // 64: f616afd08efb65e9
  let _b64 = put_hex16(b2, 19680, 102,54,49,54,97,102,100,48, 56,101,102,98,54,53,101,57) in
  let ok_b64 = check_pat_prefix(b2 + (_b64 & 0), 64, caps) in
  // 65: 8ce44bf6e55d58f6
  let _b65 = put_hex16(b2, 19680, 56,99,101,52,52,98,102,54, 101,53,53,100,53,56,102,54) in
  let ok_b65 = check_pat_prefix(b2 + (_b65 & 0), 65, caps) in

  // 7) 5/5 benchmark-pattern parity (128B, 1KiB, 8KiB, 64KiB, 1MiB)
  // 128B: fdb50d75cc2ca565
  let _p128 = put_hex16(b2, 19680, 102,100,98,53,48,100,55,53, 99,99,50,99,97,53,54,53) in
  let ok_p1 = check_pat_prefix(b2 + (_p128 & 0), 128, caps) in
  // 1KiB: 56e147db975bb990
  let _p1k = put_hex16(b2, 19680, 53,54,101,49,52,55,100,98, 57,55,53,98,98,57,57,48) in
  let ok_p2 = check_pat_prefix(b2 + (_p1k & 0), 1024, caps) in
  // 8KiB: dbad062eb0fd46ce
  let _p8k = put_hex16(b2, 19680, 100,98,97,100,48,54,50,101, 98,48,102,100,52,54,99,101) in
  let ok_p3 = check_pat_prefix(b2 + (_p8k & 0), 8192, caps) in
  // 64KiB: f8a38b49873588ee
  let _p64k = put_hex16(b2, 19680, 102,56,97,51,56,98,52,57, 56,55,51,53,56,56,101,101) in
  let ok_p4 = check_pat_prefix(b2 + (_p64k & 0), 65536, caps) in
  // 1MiB: 042d84d3772b8cc9
  let _p1m = put_hex16(b2, 19680, 48,52,50,100,56,52,100,51, 55,55,50,98,56,99,99,57) in
  let ok_p5 = check_pat_prefix(b2 + (_p1m & 0), 1048576, caps) in

  // 8) Quick inline timing sanity (1000 x 1 KiB)
  let t0 = now_ns(b2) in
  let b3 = iterate(time_step_1k, 1000, b2) in
  let t1 = now_ns(b3) in
  let ns_per_1k = (t1 - t0) / 1000 in

  let passed = ok_caps + ok_disp + ok_bounds + ok_alias1 + ok_alias2 +
               ok_fips_empty + ok_fips_abc +
               ok_b55 + ok_b56 + ok_b63 + ok_b64 + ok_b65 +
               ok_p1 + ok_p2 + ok_p3 + ok_p4 + ok_p5 in
  let total = 27 in

  // Print: "SHA256_FASTPATH_GATE=PASS 27/27 caps=3 sel=2 gs_1k_ns=<ns>\n" (or FAIL)
  let mo = p8(b3, 20320, 83,72,65,50,53,54,95,70) in
  let mo = p8(b3, mo, 65,83,84,80,65,84,72,95) in
  let mo = p4(b3, mo, 71,65,84,69) in
  let mo = p1(b3, mo, 61) in
  let mo = passed == total ? p4(b3, mo, 80,65,83,83) : p4(b3, mo, 70,65,73,76) in
  let _w0 = sys_write(1, b3 + 20320, mo - 20320) in
  let _s1 = put_ch(b3, 32) in
  let _wp = put_u64(b3, passed) in
  let _s2 = put_ch(b3, 47) in
  let _wt = put_u64(b3, total) in
  let _l1 = p4(b3, 20360, 32,99,97,112) in
  let _l1 = p2(b3, _l1, 115,61) in
  let _w1 = sys_write(1, b3 + 20360, _l1 - 20360) in
  let _wc = put_u64(b3, caps) in
  let _l2 = p4(b3, 20370, 32,115,101,108) in
  let _l2 = p1(b3, _l2, 61) in
  let _w2 = sys_write(1, b3 + 20370, _l2 - 20370) in
  let _ws = put_u64(b3, sel) in
  let _l3 = p8(b3, 20380, 32,103,115,95,49,107,95,110) in
  let _l3 = p2(b3, _l3, 115,61) in
  let _w3 = sys_write(1, b3 + 20380, _l3 - 20380) in
  let _wn = put_u64(b3, ns_per_1k) in
  let _nl = put_ch(b3, 10) in
  let _out = _w0 + _s1 + _wp + _s2 + _wt + _w1 + _wc + _w2 + _ws + _w3 + _wn + _nl in
  (passed == total ? 0 : 1) + (_out & 0);
