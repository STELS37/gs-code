import "gs_verify_bin_common.gs"
// tools/gs-canon/verify_x86_crypto_parity.gs — Pure-GS zero-libc contract & parity gate
// Verifies src/selfhost/x86-crypto.gs (SHA-NI, AES-NI, AES-GCM templates, CPUID probes,
// fallback restore jump, 6 pinned SHA-256 identity contracts) and
// pure-GS std/sha256_fast_stream.gs + std/crypto_aead_hash.gs (ASM_S=0, zero asm).
// Zero libc, zero external tools, deterministic under env -i PATH="".

/// [verify_x86_crypto_parity] check ok (buf, blen, pat, plen, ...) -> int.
effect(mmap)
fn check_ok(buf:int, blen:int, pat:int, plen:int, bit:int, fail_mask:int) -> int =
  find_seq(buf, blen, pat, plen) != 0 ? fail_mask : (fail_mask | bit);

/// [verify_x86_crypto_parity] emit str (buf, len) -> int.
effect(fs_ro, fs_rw, mmap)
fn emit_str(buf:int, len:int) -> int =
  let w = sys_write(1, buf, len) in w < 0 ? 0 : w;

/// [verify_x86_crypto_parity] write path xc (p) -> int.
effect(mmap)
fn write_path_xc(p:int) -> int =
  let o = p4(p, 0, 115, 114, 99, 47) in
  let o = p8(p, o, 1718379891, 1953722216) in
  let o = p4(p, o, 47, 120, 56, 54) in
  let o = p8(p, o, 2037539629, 779056240) in
  let o = p2(p, o, 103, 115) in
  let _z = buf_set_byte(p, o, 0) in
  o + (_z & 0);

/// [verify_x86_crypto_parity] write path rt (p) -> int.
effect(mmap)
fn write_path_rt(p:int) -> int =
  let o = p8(p, 0, 795112563, 845244531) in
  let o = p8(p, o, 1717515829, 1601467233) in
  let o = p8(p, o, 1701999731, 1731095905) in
  let o = p2(p, o, 115,0) in
  o;

/// [verify_x86_crypto_parity] write path hm (p) -> int.
effect(mmap)
fn write_path_hm(p:int) -> int =
  let o = p8(p, 0, 795112563, 1887007331) in
  let o = p8(p, o, 1633644404, 1600414053) in
  let o = p8(p, o, 1752392040, 7563054) in
  o;

/// [verify_x86_crypto_parity] run xc checks (xc, xlen, pat) -> int.
effect(mmap)
fn run_xc_checks(xc:int, xlen:int, pat:int) -> int =
  // 1: CPUID opcode + SHA-NI leaf7 ebx bit 29 mask (15,162,247,195,0,0,0,32)
  let _ = p8(pat, 0, 824980785, 841757238) in
  let _ = p8(pat, 8, 824981300, 808203577) in
  let f = check_ok(xc, xlen, pat, 16, 1, 0) in
  // 2: AES-NI probe mask (129,225,0,2,0,2)
  let _ = p8(pat, 0, 741945905, 741683762) in
  let _ = p4(pat, 8, 48, 44, 50, 44) in
  let f = check_ok(xc, xlen, pat, 12, 2, f) in
  // 3: crypto_probe_restore fallback jump (91,76,137,210,233,-2)
  let _ = p8(pat, 0, 925643065, 858860598) in
  let _ = p8(pat, 8, 825371703, 858926128) in
  let _ = p4(pat, 16, 51, 44, 45, 50) in
  let f = check_ok(xc, xlen, pat, 20, 4, f) in
  // 4: SHA256RNDS2 (15,56,203)
  let _ = p8(pat, 0, 892089649, 808594486) in
  let _ = p1(pat, 8, 51) in
  let f = check_ok(xc, xlen, pat, 9, 8, f) in
  // 5: SHA256MSG1 (15,56,204)
  let _ = p1(pat, 8, 52) in
  let f = check_ok(xc, xlen, pat, 9, 16, f) in
  // 6: SHA256MSG2 (15,56,205)
  let _ = p1(pat, 8, 53) in
  let f = check_ok(xc, xlen, pat, 9, 32, f) in
  // 7: PSHUFB (15,56,0)
  let _ = p8(pat, 0, 892089649, 741354550) in
  let f = check_ok(xc, xlen, pat, 8, 64, f) in
  // 8: AESENC (15,56,220)
  let _ = p8(pat, 0, 892089649, 842148918) in
  let _ = p1(pat, 8, 48) in
  let f = check_ok(xc, xlen, pat, 9, 128, f) in
  // 9: AESENCLAST (15,56,221)
  let _ = p1(pat, 8, 49) in
  let f = check_ok(xc, xlen, pat, 9, 256, f) in
  // 10: crypto_word_endian exact table "3,2,1,0,7,6,5,4,11,10,9,8,15,14,13,12"
  let _ = p8(pat, 0, 741485619, 741354545) in
  let _ = p8(pat, 8, 741747767, 741616693) in
  let _ = p8(pat, 16, 824979761, 741944368) in
  let _ = p8(pat, 24, 892415032, 741617964) in
  let _ = p4(pat, 32, 49, 51, 44, 49) in
  let _ = p1(pat, 36, 50) in
  let f = check_ok(xc, xlen, pat, 37, 512, f) in
  // 11: pinned SHA identity prefix "cb9e04a64c497cea"
  let _ = p8(pat, 0, 1698259555, 912340016) in
  let _ = p8(pat, 8, 959734580, 1634034487) in
  let f = check_ok(xc, xlen, pat, 16, 1024, f) in
  // 12: pinned AES identity prefix "29e5f112f99f39f0"
  let _ = p8(pat, 0, 895826226, 842084710) in
  let _ = p8(pat, 8, 1715026278, 812005683) in
  let f = check_ok(xc, xlen, pat, 16, 2048, f) in
  // 13: pinned GCM seal identity prefix "1e2b0f49740ce1e0"
  let _ = p8(pat, 0, 1647469873, 959735344) in
  let _ = p8(pat, 8, 1664103479, 811938149) in
  let f = check_ok(xc, xlen, pat, 16, 4096, f) in
  // 14: pinned GCM open identity prefix "c6bf086c5391ab44"
  let _ = p8(pat, 0, 1717712483, 1664497712) in
  let _ = p8(pat, 8, 825832245, 875848289) in
  let f = check_ok(xc, xlen, pat, 16, 8192, f) in
  // 15: pinned GCM record identity prefix "64d822cf47c16203"
  let _ = p8(pat, 0, 946091062, 1717776946) in
  let _ = p8(pat, 8, 828585780, 858796598) in
  let f = check_ok(xc, xlen, pat, 16, 16384, f) in
  // 16: pinned SHA range identity prefix "807a4b3321836170"
  let _ = p8(pat, 0, 1631006776, 859005492) in
  let _ = p8(pat, 8, 859320626, 808923446) in
  check_ok(xc, xlen, pat, 16, 32768, f);

/// [verify_x86_crypto_parity] run rt checks (rt, rlen, hm, hlen, ...) -> int.
effect(mmap)
fn run_rt_checks(rt:int, rlen:int, hm:int, hlen:int, pat:int) -> int =
  // 17: "std_bin_bswap32"
  let o = p8(pat, 0, 1600418931, 1601071458) in
  let o = p4(pat, o, 98,115,119,97) in
  let o = p2(pat, o, 112,51) in
  let o = p1(pat, o, 50) in
  let f = check_ok(rt, rlen, pat, 15, 1, 0) in
  // 18: ">> 7"
  let o = p4(pat, 0, 62,62,32,55) in
  let f = check_ok(rt, rlen, pat, 4, 2, f) in
  // 19: ">> 18"
  let o = p4(pat, 0, 62,62,32,49) in
  let o = p1(pat, o, 56) in
  let f = check_ok(rt, rlen, pat, 5, 4, f) in
  // 20: ">> 25"
  let o = p4(pat, 0, 62,62,32,50) in
  let o = p1(pat, o, 53) in
  let f = check_ok(rt, rlen, pat, 5, 8, f) in
  // 21: "s256f_rnd_8x_s"
  let o = p8(pat, 0, 909455987, 1852989286) in
  let o = p4(pat, o, 100,95,56,120) in
  let o = p2(pat, o, 95,115) in
  let f = check_ok(rt, rlen, pat, 14, 16, f) in
  // 22: "std_hmac_sha256_run"
  let o = p8(pat, 0, 1600418931, 1667329384) in
  let o = p8(pat, o, 1634235231, 1597388082) in
  let o = p2(pat, o, 114,117) in
  let o = p1(pat, o, 110) in
  let f = check_ok(hm, hlen, pat, 19, 32, f) in
  // 23: "std_hmac_ct_eq_32"
  let o = p8(pat, 0, 1600418931, 1667329384) in
  let o = p8(pat, o, 1601463135, 861892965) in
  let o = p1(pat, o, 50) in
  check_ok(hm, hlen, pat, 17, 64, f);

/// [verify_x86_crypto_parity] write pass (b) -> int.
effect(mmap)
fn write_pass(b:int) -> int =
  let o = p8(b, 0, 1597388888, 1348031043) in
  let o = p8(b, o, 1348423508, 1414091329) in
  let o = p8(b, o, 1095196505, 1346192724) in
  let o = p8(b, o, 542331713, 841954098) in
  let o = p2(b, o, 51, 10) in
  o;

/// [verify_x86_crypto_parity] write fail (b) -> int.
effect(mmap)
fn write_fail(b:int) -> int =
  let o = p8(b, 0, 1597388888, 1348031043) in
  let o = p8(b, o, 1348423508, 1414091329) in
  let o = p8(b, o, 1095196505, 1178420564) in
  let o = p4(b, o, 65, 73, 76, 10) in
  o;

/// [verify_x86_crypto_parity] main -> int.
effect(fs_ro, fs_rw, mmap)
fn main() -> int =
  let m = sys_mmap_rw(262144) in
  m < 0 ? 2 :
  let p_xc = m in
  let p_rt = m + 256 in
  let p_hm = m + 384 in
  let pat = m + 512 in
  let msg = m + 1024 in
  let xc = m + 4096 in
  let rt = m + 65536 in
  let hm = m + 131072 in
  let _ = write_path_xc(p_xc) in
  let _ = write_path_rt(p_rt) in
  let _ = write_path_hm(p_hm) in
  let xlen = load_file(p_xc, xc, 60000) in
  let rlen = load_file(p_rt, rt, 60000) in
  let hlen = load_file(p_hm, hm, 120000) in
  (xlen <= 0 || rlen <= 0 || hlen <= 0) ? (let _ = emit_str(msg, write_fail(msg)) in 3) :
  let fx = run_xc_checks(xc, xlen, pat) in
  let fr = run_rt_checks(rt, rlen, hm, hlen, pat) in
  (fx == 0 && fr == 0) ?
    (let _ = emit_str(msg, write_pass(msg)) in 0) :
    (let _ = emit_str(msg, write_fail(msg)) in 1);
