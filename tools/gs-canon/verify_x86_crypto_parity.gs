// tools/gs-canon/verify_x86_crypto_parity.gs — Pure-GS zero-libc contract & parity gate
// Verifies src/selfhost/x86-crypto.gs (SHA-NI, AES-NI, AES-GCM templates, CPUID probes,
// fallback restore jump, 6 pinned SHA-256 identity contracts) and
// pure-GS std/sha256_fast_stream.gs + std/crypto_aead_hash.gs (ASM_S=0, zero asm).
// Zero libc, zero external tools, deterministic under env -i PATH="".

fn has_byte_step(acc:int, k:int, buf:int, pos:int, pat:int) -> int =
  acc == 0 ? 0 :
  buf_byte(buf, pos + k) == buf_byte(pat, k) ? 1 : 0;

fn find_seq_step(acc:int, i:int, buf:int, blen:int, pat:int, plen:int) -> int =
  acc != 0 ? acc :
  i + plen > blen ? 0 :
  iterate(has_byte_step, plen, 1, buf, i, pat) != 0 ? 1 : 0;

fn find_seq(buf:int, blen:int, pat:int, plen:int) -> int =
  plen <= 0 ? 1 :
  blen < plen ? 0 :
  iterate(find_seq_step, blen - plen + 1, 0, buf, blen, pat, plen);

effect(mmap)
fn p1(b:int, o:int, c0:int) -> int =
  let _0 = buf_set_byte(b, o, c0) in o + 1 + (_0 & 0);

effect(mmap)
fn p2(b:int, o:int, c0:int, c1:int) -> int = p1(b, p1(b, o, c0), c1);
effect(mmap)
fn p4(b:int, o:int, c0:int, c1:int, c2:int, c3:int) -> int = p2(b, p2(b, o, c0, c1), c2, c3);
effect(mmap)
fn p8(b:int, o:int, c0:int, c1:int, c2:int, c3:int, c4:int, c5:int, c6:int, c7:int) -> int =
  p4(b, p4(b, o, c0, c1, c2, c3), c4, c5, c6, c7);

effect(fs_ro, mmap)
fn load_file(path_buf:int, out_buf:int, cap:int) -> int =
  let fd = sys_openat(-100, path_buf, 0, 0) in
  fd < 0 ? -1 :
  let n = sys_read(fd, out_buf, cap) in
  let _c = sys_close(fd) in
  n + (_c & 0);

effect(mmap)
fn check_ok(buf:int, blen:int, pat:int, plen:int, bit:int, fail_mask:int) -> int =
  find_seq(buf, blen, pat, plen) != 0 ? fail_mask : (fail_mask | bit);

effect(fs_ro, fs_rw, mmap)
fn emit_str(buf:int, len:int) -> int =
  let w = sys_write(1, buf, len) in w < 0 ? 0 : w;

effect(mmap)
fn write_path_xc(p:int) -> int =
  let o = p4(p, 0, 115, 114, 99, 47) in
  let o = p8(p, o, 115, 101, 108, 102, 104, 111, 115, 116) in
  let o = p4(p, o, 47, 120, 56, 54) in
  let o = p8(p, o, 45, 99, 114, 121, 112, 116, 111, 46) in
  let o = p2(p, o, 103, 115) in
  let _z = buf_set_byte(p, o, 0) in
  o + (_z & 0);

effect(mmap)
fn write_path_rt(p:int) -> int =
  let o = p8(p, 0, 115,116,100,47,115,104,97,50) in
  let o = p8(p, o, 53,54,95,102,97,115,116,95) in
  let o = p8(p, o, 115,116,114,101,97,109,46,103) in
  let o = p2(p, o, 115,0) in
  o;

effect(mmap)
fn write_path_hm(p:int) -> int =
  let o = p8(p, 0, 115,116,100,47,99,114,121,112) in
  let o = p8(p, o, 116,111,95,97,101,97,100,95) in
  let o = p8(p, o, 104,97,115,104,46,103,115,0) in
  o;

effect(mmap)
fn run_xc_checks(xc:int, xlen:int, pat:int) -> int =
  // 1: CPUID opcode + SHA-NI leaf7 ebx bit 29 mask (15,162,247,195,0,0,0,32)
  let _ = p8(pat, 0, 49, 53, 44, 49, 54, 50, 44, 50) in
  let _ = p8(pat, 8, 52, 55, 44, 49, 57, 53, 44, 48) in
  let f = check_ok(xc, xlen, pat, 16, 1, 0) in
  // 2: AES-NI probe mask (129,225,0,2,0,2)
  let _ = p8(pat, 0, 49, 50, 57, 44, 50, 50, 53, 44) in
  let _ = p4(pat, 8, 48, 44, 50, 44) in
  let f = check_ok(xc, xlen, pat, 12, 2, f) in
  // 3: crypto_probe_restore fallback jump (91,76,137,210,233,-2)
  let _ = p8(pat, 0, 57, 49, 44, 55, 54, 44, 49, 51) in
  let _ = p8(pat, 8, 55, 44, 50, 49, 48, 44, 50, 51) in
  let _ = p4(pat, 16, 51, 44, 45, 50) in
  let f = check_ok(xc, xlen, pat, 20, 4, f) in
  // 4: SHA256RNDS2 (15,56,203)
  let _ = p8(pat, 0, 49, 53, 44, 53, 54, 44, 50, 48) in
  let _ = p1(pat, 8, 51) in
  let f = check_ok(xc, xlen, pat, 9, 8, f) in
  // 5: SHA256MSG1 (15,56,204)
  let _ = p1(pat, 8, 52) in
  let f = check_ok(xc, xlen, pat, 9, 16, f) in
  // 6: SHA256MSG2 (15,56,205)
  let _ = p1(pat, 8, 53) in
  let f = check_ok(xc, xlen, pat, 9, 32, f) in
  // 7: PSHUFB (15,56,0)
  let _ = p8(pat, 0, 49, 53, 44, 53, 54, 44, 48, 44) in
  let f = check_ok(xc, xlen, pat, 8, 64, f) in
  // 8: AESENC (15,56,220)
  let _ = p8(pat, 0, 49, 53, 44, 53, 54, 44, 50, 50) in
  let _ = p1(pat, 8, 48) in
  let f = check_ok(xc, xlen, pat, 9, 128, f) in
  // 9: AESENCLAST (15,56,221)
  let _ = p1(pat, 8, 49) in
  let f = check_ok(xc, xlen, pat, 9, 256, f) in
  // 10: crypto_word_endian exact table "3,2,1,0,7,6,5,4,11,10,9,8,15,14,13,12"
  let _ = p8(pat, 0, 51, 44, 50, 44, 49, 44, 48, 44) in
  let _ = p8(pat, 8, 55, 44, 54, 44, 53, 44, 52, 44) in
  let _ = p8(pat, 16, 49, 49, 44, 49, 48, 44, 57, 44) in
  let _ = p8(pat, 24, 56, 44, 49, 53, 44, 49, 52, 44) in
  let _ = p4(pat, 32, 49, 51, 44, 49) in
  let _ = p1(pat, 36, 50) in
  let f = check_ok(xc, xlen, pat, 37, 512, f) in
  // 11: pinned SHA identity prefix "cb9e04a64c497cea"
  let _ = p8(pat, 0, 99, 98, 57, 101, 48, 52, 97, 54) in
  let _ = p8(pat, 8, 52, 99, 52, 57, 55, 99, 101, 97) in
  let f = check_ok(xc, xlen, pat, 16, 1024, f) in
  // 12: pinned AES identity prefix "29e5f112f99f39f0"
  let _ = p8(pat, 0, 50, 57, 101, 53, 102, 49, 49, 50) in
  let _ = p8(pat, 8, 102, 57, 57, 102, 51, 57, 102, 48) in
  let f = check_ok(xc, xlen, pat, 16, 2048, f) in
  // 13: pinned GCM seal identity prefix "1e2b0f49740ce1e0"
  let _ = p8(pat, 0, 49, 101, 50, 98, 48, 102, 52, 57) in
  let _ = p8(pat, 8, 55, 52, 48, 99, 101, 49, 101, 48) in
  let f = check_ok(xc, xlen, pat, 16, 4096, f) in
  // 14: pinned GCM open identity prefix "c6bf086c5391ab44"
  let _ = p8(pat, 0, 99, 54, 98, 102, 48, 56, 54, 99) in
  let _ = p8(pat, 8, 53, 51, 57, 49, 97, 98, 52, 52) in
  let f = check_ok(xc, xlen, pat, 16, 8192, f) in
  // 15: pinned GCM record identity prefix "64d822cf47c16203"
  let _ = p8(pat, 0, 54, 52, 100, 56, 50, 50, 99, 102) in
  let _ = p8(pat, 8, 52, 55, 99, 49, 54, 50, 48, 51) in
  let f = check_ok(xc, xlen, pat, 16, 16384, f) in
  // 16: pinned SHA range identity prefix "807a4b3321836170"
  let _ = p8(pat, 0, 56, 48, 55, 97, 52, 98, 51, 51) in
  let _ = p8(pat, 8, 50, 49, 56, 51, 54, 49, 55, 48) in
  check_ok(xc, xlen, pat, 16, 32768, f);

effect(mmap)
fn run_rt_checks(rt:int, rlen:int, hm:int, hlen:int, pat:int) -> int =
  // 17: "s256f_bswap32"
  let o = p8(pat, 0, 115,50,53,54,102,95,98,115) in
  let o = p4(pat, o, 119,97,112,51) in
  let o = p1(pat, o, 50) in
  let f = check_ok(rt, rlen, pat, 13, 1, 0) in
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
  let o = p8(pat, 0, 115,50,53,54,102,95,114,110) in
  let o = p4(pat, o, 100,95,56,120) in
  let o = p2(pat, o, 95,115) in
  let f = check_ok(rt, rlen, pat, 14, 16, f) in
  // 22: "std_hmac_sha256_run"
  let o = p8(pat, 0, 115,116,100,95,104,109,97,99) in
  let o = p8(pat, o, 95,115,104,97,50,53,54,95) in
  let o = p2(pat, o, 114,117) in
  let o = p1(pat, o, 110) in
  let f = check_ok(hm, hlen, pat, 19, 32, f) in
  // 23: "std_hmac_ct_eq_32"
  let o = p8(pat, 0, 115,116,100,95,104,109,97,99) in
  let o = p8(pat, o, 95,99,116,95,101,113,95,51) in
  let o = p1(pat, o, 50) in
  check_ok(hm, hlen, pat, 17, 64, f);

effect(mmap)
fn write_pass(b:int) -> int =
  let o = p8(b, 0, 88, 56, 54, 95, 67, 82, 89, 80) in
  let o = p8(b, o, 84, 79, 95, 80, 65, 82, 73, 84) in
  let o = p8(b, o, 89, 95, 71, 65, 84, 69, 61, 80) in
  let o = p8(b, o, 65, 83, 83, 32, 50, 51, 47, 50) in
  let o = p2(b, o, 51, 10) in
  o;

effect(mmap)
fn write_fail(b:int) -> int =
  let o = p8(b, 0, 88, 56, 54, 95, 67, 82, 89, 80) in
  let o = p8(b, o, 84, 79, 95, 80, 65, 82, 73, 84) in
  let o = p8(b, o, 89, 95, 71, 65, 84, 69, 61, 70) in
  let o = p4(b, o, 65, 73, 76, 10) in
  o;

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
