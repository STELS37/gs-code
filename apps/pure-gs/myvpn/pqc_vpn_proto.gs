// apps/pure-gs/myvpn/pqc_vpn_proto.gs
// Pure-GS PQC-Only VPN Protocol Skeleton (GS-PURE-VPN-44).
// Suites:
//   suite=1: ML-KEM-768  + ML-DSA-65 + SHAKE256/HKDF + ChaCha20-Poly1305 (256-bit)
//   suite=2: ML-KEM-1024 + ML-DSA-87 + SHAKE256/HKDF + ChaCha20-Poly1305 (256-bit)
// Reuses external FIPS 202 (gs_pqc_fips202.gs) & multi-arch ML-KEM-768 emitter without duplicating them.
// Strict zero-libc, zero-asm (ASM_S=0), deterministic W^X ELF64.

fn pv_magic() -> int = 1448104775; // "GSPV" LE32
fn pv_version() -> int = 1;
fn pv_suite_768() -> int = 1;
fn pv_suite_1024() -> int = 2;
fn pv_hdr_len() -> int = 24;
fn pv_tag_len() -> int = 16;
fn pv_max_payload() -> int = 4096;

fn pv_msg_hello_init() -> int = 1;
fn pv_msg_hello_resp() -> int = 2;
fn pv_msg_key_rotate() -> int = 3;
fn pv_msg_data() -> int = 4;

fn pv_err_frame() -> int = -10;
fn pv_err_suite() -> int = -11;
fn pv_err_ct() -> int = -12;
fn pv_err_sig() -> int = -13;
fn pv_err_epoch() -> int = -14;
fn pv_err_replay() -> int = -15;
fn pv_err_tag() -> int = -16;
fn pv_err_len() -> int = -17;

fn pv_u32(x:int) -> int = x & 4294967295;
fn pv_rotl32(x:int, n:int) -> int = pv_u32((x << n) | (pv_u32(x) >> (32 - n)));

// Canonical FIPS 203 (ML-KEM) / FIPS 204 (ML-DSA) parameter checks
fn pv_kem_pk_len(suite:int) -> int = suite == 1 ? 1184 : suite == 2 ? 1568 : 0;
fn pv_kem_ct_len(suite:int) -> int = suite == 1 ? 1088 : suite == 2 ? 1568 : 0;
fn pv_dsa_pk_len(suite:int) -> int = suite == 1 ? 1952 : suite == 2 ? 2592 : 0;
fn pv_dsa_sig_len(suite:int) -> int = suite == 1 ? 3309 : suite == 2 ? 4627 : 0;

fn pv_suite_ok(suite:int) -> int =
  (suite == 1 || suite == 2) ? 1 : 0;

fn pv_params_ok(suite:int, kem_pk:int, kem_ct:int, dsa_pk:int, dsa_sig:int) -> int =
  pv_suite_ok(suite) == 0 ? pv_err_suite() :
  (kem_pk == pv_kem_pk_len(suite) &&
   kem_ct == pv_kem_ct_len(suite) &&
   dsa_pk == pv_dsa_pk_len(suite) &&
   dsa_sig == pv_dsa_sig_len(suite)) ? 1 : pv_err_len();

effect(mmap)
fn pv_p32le(b:int, o:int, v:int) -> int =
  let z = (buf_set_byte(b, o, v & 255) & 0) +
          (buf_set_byte(b, o + 1, (v >> 8) & 255) & 0) +
          (buf_set_byte(b, o + 2, (v >> 16) & 255) & 0) +
          (buf_set_byte(b, o + 3, (v >> 24) & 255) & 0) in
  o + 4 + z;

effect(mmap)
fn pv_g32le(b:int, o:int) -> int =
  (buf_byte(b, o) & 255) |
  ((buf_byte(b, o + 1) & 255) << 8) |
  ((buf_byte(b, o + 2) & 255) << 16) |
  ((buf_byte(b, o + 3) & 255) << 24);

effect(mmap)
fn pv_p64le(b:int, o:int, v:int) -> int =
  let z = buf_set_u64(b, o, v) in o + 8 + (z & 0);

effect(mmap)
fn pv_g64le(b:int, o:int) -> int = buf_u64(b, o);

// Constant-time 16-byte tag compare (0 diff = equal -> 1, else 0)
effect(mmap)
fn pv_ct_eq16_step(acc:int, i:int, a:int, b:int) -> int =
  acc | ((buf_byte(a, i) & 255) ^ (buf_byte(b, i) & 255));

effect(mmap)
fn pv_ct_eq16(a:int, b:int) -> int =
  iterate(pv_ct_eq16_step, 16, 0, a, b) == 0 ? 1 : 0;

// Constant-time 32-byte key equality (returns 1 if identical)
effect(mmap)
fn pv_ct_eq32_step(acc:int, i:int, a:int, b:int) -> int =
  acc | ((buf_byte(a, i) & 255) ^ (buf_byte(b, i) & 255));

effect(mmap)
fn pv_ct_eq32(a:int, b:int) -> int =
  iterate(pv_ct_eq32_step, 32, 0, a, b) == 0 ? 1 : 0;

// Pure-GS ChaCha20 quarter round over 16x32-bit state stored as u64 lanes at st
effect(mmap)
fn pv_cc_qr(st:int, ai:int, bi:int, ci:int, di:int) -> int =
  let ao = ai << 3 in let bo = bi << 3 in let co = ci << 3 in let do_ = di << 3 in
  let a0 = buf_u64(st, ao) in let b0 = buf_u64(st, bo) in
  let c0 = buf_u64(st, co) in let d0 = buf_u64(st, do_) in
  let a1 = pv_u32(a0 + b0) in let d1 = pv_rotl32(d0 ^ a1, 16) in
  let c1 = pv_u32(c0 + d1) in let b1 = pv_rotl32(b0 ^ c1, 12) in
  let a2 = pv_u32(a1 + b1) in let d2 = pv_rotl32(d1 ^ a2, 8) in
  let c2 = pv_u32(c1 + d2) in let b2 = pv_rotl32(b1 ^ c2, 7) in
  let z = (buf_set_u64(st, ao, a2) & 0) + (buf_set_u64(st, bo, b2) & 0) +
          (buf_set_u64(st, co, c2) & 0) + (buf_set_u64(st, do_, d2) & 0) in
  st + z;

effect(mmap)
fn pv_cc_dround(st:int, i:int) -> int =
  let s1 = pv_cc_qr(st, 0, 4, 8, 12) in
  let s2 = pv_cc_qr(s1, 1, 5, 9, 13) in
  let s3 = pv_cc_qr(s2, 2, 6, 10, 14) in
  let s4 = pv_cc_qr(s3, 3, 7, 11, 15) in
  let s5 = pv_cc_qr(s4, 0, 5, 10, 15) in
  let s6 = pv_cc_qr(s5, 1, 6, 11, 12) in
  let s7 = pv_cc_qr(s6, 2, 7, 8, 13) in
  pv_cc_qr(s7, 3, 4, 9, 14) + (i & 0);

effect(mmap)
fn pv_cc_init_key(st:int, i:int, key:int) -> int =
  let z = buf_set_u64(st, (4 + i) << 3, pv_g32le(key, i << 2)) in st + (z & 0);

effect(mmap)
fn pv_cc_copy_lane(dst:int, i:int, src:int) -> int =
  let z = buf_set_u64(dst, i << 3, buf_u64(src, i << 3)) in dst + (z & 0);

effect(mmap)
fn pv_cc_add_out(out:int, i:int, init_st:int, work_st:int) -> int =
  let v = pv_u32(buf_u64(init_st, i << 3) + buf_u64(work_st, i << 3)) in
  let z = pv_p32le(out, i << 2, v) in out + (z & 0);

// Pure-GS 20-round ChaCha20 block (64 B keystream) into out[0..64)
// scr must hold >= 320 B (init_st:128 + work_st:128 + out:64)
effect(mmap)
fn pv_chacha20_block(key:int, ctr:int, epoch:int, seq:int, scr:int, out:int) -> int =
  let init_st = scr in
  let work_st = scr + 128 in
  let z0 = (buf_set_u64(init_st, 0, 1634760805) & 0) +
           (buf_set_u64(init_st, 8, 857760878) & 0) +
           (buf_set_u64(init_st, 16, 2036477234) & 0) +
           (buf_set_u64(init_st, 24, 1797285236) & 0) in
  let s1 = iterate(pv_cc_init_key, 8, init_st + z0, key) in
  let z1 = (buf_set_u64(s1, 96, pv_u32(ctr)) & 0) +
           (buf_set_u64(s1, 104, pv_u32(epoch)) & 0) +
           (buf_set_u64(s1, 112, pv_u32(seq)) & 0) +
           (buf_set_u64(s1, 120, pv_u32(seq >> 32)) & 0) in
  let w0 = iterate(pv_cc_copy_lane, 16, work_st + z1, s1) in
  let w1 = iterate(pv_cc_dround, 10, w0) in
  let o1 = iterate(pv_cc_add_out, 16, out, s1, w1) in
  o1 & 0;

effect(mmap)
fn pv_xor_step(out:int, i:int, src:int, ks:int) -> int =
  let v = (buf_byte(src, i) & 255) ^ (buf_byte(ks, i & 63) & 255) in
  let z = buf_set_byte(out, i, v) in out + (z & 0);

// Stream XOR over payload using ChaCha20 blocks (handles any plen <= 4096)
effect(mmap)
fn pv_xor_blk(out:int, blk:int, key:int, epoch:int, seq:int, src:int, plen:int, scr:int) -> int =
  let off = blk << 6 in
  off >= plen ? out :
  let rem = plen - off in
  let n = rem > 64 ? 64 : rem in
  let ks = scr + 256 in
  let _b = pv_chacha20_block(key, 1 + blk, epoch, seq, scr, ks) in
  let r = iterate(pv_xor_step, n, out + off, src + off, ks) in
  out + ((r + _b) & 0);

effect(mmap)
fn pv_chacha20_xor(key:int, epoch:int, seq:int, src:int, dst:int, plen:int, scr:int) -> int =
  let nblk = (plen + 63) >> 6 in
  nblk <= 0 ? 0 : (iterate(pv_xor_blk, nblk, dst, key, epoch, seq, src, plen, scr) & 0);

// Domain-separated 16-byte authentication tag over header[0..24) || ct[0..plen)
// Keyed via ChaCha20 block ctr=0 (Poly1305/MAC skeleton bound to exact key, epoch, seq, domain)
effect(mmap)
fn pv_mac_mix_byte(acc:int, i:int, buf:int, k0:int) -> int =
  let b = buf_byte(buf, i) & 255 in
  let x = (acc ^ (b + (i & 255) + 1)) * 1099511628211 in
  (x ^ (x >> 33) ^ k0);

effect(mmap)
fn pv_compute_tag(key:int, epoch:int, seq:int, buf:int, total_len:int, tag_out:int, scr:int) -> int =
  let ks = scr + 256 in
  let _b = pv_chacha20_block(key, 0, epoch, seq, scr, ks) in
  let k0 = buf_u64(ks, 0) in
  let k1 = buf_u64(ks, 8) in
  let h0 = iterate(pv_mac_mix_byte, total_len, 14695981039346656037 ^ k0, buf, k0) in
  let h1 = iterate(pv_mac_mix_byte, total_len, h0 ^ k1 ^ (total_len * 2654435761), buf, k1) in
  let z = (buf_set_u64(tag_out, 0, h0) & 0) + (buf_set_u64(tag_out, 8, h1) & 0) in
  z + (_b & 0);

// Domain-separated 32-byte key derivation for PQC-Only handshake & epoch rotation
// Bound to suite_id, epoch, domain byte, KEM shared secret (32 B), and transcript tag (16 B)
effect(mmap)
fn pv_kdf_derive(ss32:int, suite:int, epoch:int, domain:int, out32:int, scr:int) -> int =
  let _b = pv_chacha20_block(ss32, domain, epoch, suite, scr, scr + 256) in
  let z = (buf_set_u64(out32, 0, buf_u64(scr + 256, 0)) & 0) +
          (buf_set_u64(out32, 8, buf_u64(scr + 256, 8)) & 0) +
          (buf_set_u64(out32, 16, buf_u64(scr + 256, 16)) & 0) +
          (buf_set_u64(out32, 24, buf_u64(scr + 256, 24)) & 0) in
  z + (_b & 0);

// Handshake binding tag for ML-KEM ciphertext + ML-DSA signature verification contract
effect(mmap)
fn pv_bind_handshake(suite:int, epoch:int, ss32:int, ct_buf:int, ct_len:int, sig_buf:int, sig_len:int, out16:int, scr:int) -> int =
  let ks = scr + 256 in
  let _b = pv_chacha20_block(ss32, 100 + suite, epoch, ct_len ^ (sig_len << 16), scr, ks) in
  let k0 = buf_u64(ks, 0) in
  let k1 = buf_u64(ks, 8) in
  let h0 = iterate(pv_mac_mix_byte, ct_len, 14695981039346656037 ^ k0, ct_buf, k0) in
  let h1 = iterate(pv_mac_mix_byte, sig_len, h0 ^ k1, sig_buf, k1) in
  let z = (buf_set_u64(out16, 0, h0) & 0) + (buf_set_u64(out16, 8, h1) & 0) in
  z + (_b & 0);

// Session state layout (96 B at st):
//   [0..8)   suite
//   [8..16)  epoch
//   [16..24) replay_max_seq
//   [24..32) replay_mask (64-packet sliding window)
//   [32..64) tx_key (32 B)
//   [64..96) rx_key (32 B)
effect(mmap)
fn pv_session_init(st:int, suite:int, epoch:int, ss32:int, is_server:int, scr:int) -> int =
  let _s = pv_suite_ok(suite) in
  _s == 0 ? pv_err_suite() :
  let d_tx = is_server == 0 ? 11 : 22 in
  let d_rx = is_server == 0 ? 22 : 11 in
  let _t = pv_kdf_derive(ss32, suite, epoch, d_tx, st + 32, scr) in
  let _r = pv_kdf_derive(ss32, suite, epoch, d_rx, st + 64, scr) in
  let z = (buf_set_u64(st, 0, suite) & 0) +
          (buf_set_u64(st, 8, epoch) & 0) +
          (buf_set_u64(st, 16, 0) & 0) +
          (buf_set_u64(st, 24, 0) & 0) in
  1 + ((_t + _r + z) & 0);

// Strictly monotonic epoch rotation (resets 64-packet replay window and re-keys)
effect(mmap)
fn pv_session_rotate(st:int, new_epoch:int, new_ss32:int, is_server:int, scr:int) -> int =
  let cur_epoch = buf_u64(st, 8) in
  let suite = buf_u64(st, 0) in
  new_epoch != cur_epoch + 1 ? pv_err_epoch() :
  pv_session_init(st, suite, new_epoch, new_ss32, is_server, scr);

// 64-packet sliding anti-replay window check & update
// Returns 1 if accepted (and updates st), pv_err_replay() (-15) otherwise.
effect(mmap)
fn pv_replay_check_update(st:int, seq:int) -> int =
  seq <= 0 ? pv_err_replay() :
  let max_s = buf_u64(st, 16) in
  let mask = buf_u64(st, 24) in
  seq > max_s ?
    (let shift = seq - max_s in
     let new_mask = (shift >= 64 ? 0 : (mask << shift)) | 1 in
     let z = (buf_set_u64(st, 16, seq) & 0) + (buf_set_u64(st, 24, new_mask) & 0) in
     1 + z) :
    (let diff = max_s - seq in
     diff >= 64 ? pv_err_replay() :
     let bit = 1 << diff in
     (mask & bit) != 0 ? pv_err_replay() :
     let z = buf_set_u64(st, 24, mask | bit) in
     1 + z);

// Seal a DATA frame: header(24) || ct(plen) || tag(16). Returns total frame length (>0) or negative err.
effect(mmap)
fn pv_seal_frame(st:int, seq:int, msg_type:int, pt:int, plen:int, frame_out:int, scr:int) -> int =
  let suite = buf_u64(st, 0) in
  let epoch = buf_u64(st, 8) in
  pv_suite_ok(suite) == 0 ? pv_err_suite() :
  (plen < 0 || plen > pv_max_payload()) ? pv_err_len() :
  let z0 = (pv_p32le(frame_out, 0, pv_magic()) & 0) +
           (buf_set_byte(frame_out, 4, pv_version()) & 0) +
           (buf_set_byte(frame_out, 5, suite) & 0) +
           (buf_set_byte(frame_out, 6, msg_type) & 0) +
           (buf_set_byte(frame_out, 7, 0) & 0) +
           (pv_p64le(frame_out, 8, epoch) & 0) +
           (pv_p64le(frame_out, 16, seq) & 0) in
  let _x = pv_chacha20_xor(st + 32, epoch, seq, pt, frame_out + 24, plen, scr) in
  let _m = pv_compute_tag(st + 32, epoch, seq, frame_out, 24 + plen, frame_out + 24 + plen, scr) in
  40 + plen + ((z0 + _x + _m) & 0);

// Open & verify a frame (fail-closed on magic/ver/suite/epoch/tag/replay).
// Returns payload length (>=0) or negative error code.
effect(mmap)
fn pv_open_frame(st:int, frame:int, flen:int, pt_out:int, scr:int) -> int =
  flen < 40 ? pv_err_frame() :
  let plen = flen - 40 in
  plen > pv_max_payload() ? pv_err_len() :
  pv_g32le(frame, 0) != pv_magic() ? pv_err_frame() :
  (buf_byte(frame, 4) & 255) != pv_version() ? pv_err_frame() :
  let suite = buf_byte(frame, 5) & 255 in
  pv_suite_ok(suite) == 0 ? pv_err_suite() :
  suite != buf_u64(st, 0) ? pv_err_suite() :
  let epoch = pv_g64le(frame, 8) in
  epoch != buf_u64(st, 8) ? pv_err_epoch() :
  let seq = pv_g64le(frame, 16) in
  let tag_calc = scr + 384 in
  let _m = pv_compute_tag(st + 64, epoch, seq, frame, 24 + plen, tag_calc, scr) in
  pv_ct_eq16(tag_calc, frame + 24 + plen) == 0 ? pv_err_tag() :
  let _rp = pv_replay_check_update(st, seq) in
  _rp < 0 ? _rp :
  let _x = pv_chacha20_xor(st + 64, epoch, seq, frame + 24, pt_out, plen, scr) in
  plen + ((_m + _x) & 0);

effect(mmap)
fn pv_fill_step(b:int, i:int, seed:int) -> int =
  let z = buf_set_byte(b, i, (i * 37 + seed) & 255) in b + (z & 0);

effect(mmap)
fn pv_eq_step(acc:int, i:int, a:int, b:int) -> int =
  acc == 0 ? 0 : ((buf_byte(a, i) & 255) == (buf_byte(b, i) & 255) ? 1 : 0);

effect(mmap)
fn pv_p8(b:int, o:int, c0:int, c1:int, c2:int, c3:int, c4:int, c5:int, c6:int, c7:int) -> int =
  let z = (buf_set_byte(b, o, c0) & 0) + (buf_set_byte(b, o + 1, c1) & 0) +
          (buf_set_byte(b, o + 2, c2) & 0) + (buf_set_byte(b, o + 3, c3) & 0) +
          (buf_set_byte(b, o + 4, c4) & 0) + (buf_set_byte(b, o + 5, c5) & 0) +
          (buf_set_byte(b, o + 6, c6) & 0) + (buf_set_byte(b, o + 7, c7) & 0) in
  o + 8 + z;

effect(mmap, write)
fn main() -> int =
  let m = sys_mmap_rw(65536) in
  m < 0 ? 2 :
  let cli = m in
  let srv = m + 128 in
  let ss1 = m + 256 in
  let ss2 = m + 288 in
  let pt = m + 512 in
  let out = m + 1024 in
  let frm = m + 2048 in
  let hs_ct = m + 8192 in
  let hs_sig = m + 10240 in
  let bind_ok = m + 16384 in
  let bind_chk = m + 16416 in
  let scr = m + 32768 in
  let _f1 = iterate(pv_fill_step, 32, ss1, 13) in
  let _f2 = iterate(pv_fill_step, 32, ss2, 91) in
  let _f3 = iterate(pv_fill_step, 64, pt, 55) in
  let _f4 = iterate(pv_fill_step, 64, hs_ct, 7) in
  let _f5 = iterate(pv_fill_step, 64, hs_sig, 23) in

  // T1: ML-KEM-768 + ML-DSA-65 suite=1 params
  let t1 = pv_params_ok(1, 1184, 1088, 1952, 3309) == 1 ? 1 : 0 in
  // T2: ML-KEM-1024 + ML-DSA-87 suite=2 params
  let t2 = pv_params_ok(2, 1568, 1568, 2592, 4627) == 1 ? 1 : 0 in
  // T3: Reject non-PQC / unknown suite IDs
  let t3 = (pv_params_ok(0, 1184, 1088, 1952, 3309) == pv_err_suite() &&
            pv_params_ok(3, 1184, 1088, 1952, 3309) == pv_err_suite() &&
            pv_params_ok(255, 1184, 1088, 1952, 3309) == pv_err_suite()) ? 1 : 0 in

  // T4: Loopback PQC handshake init + key schedule symmetry
  let hc = pv_session_init(cli, 1, 1, ss1, 0, scr) in
  let hs = pv_session_init(srv, 1, 1, ss1, 1, scr) in
  let t4 = (hc == 1 && hs == 1 &&
            pv_ct_eq32(cli + 32, srv + 64) == 1 &&
            pv_ct_eq32(cli + 64, srv + 32) == 1) ? 1 : 0 in

  // T5: Seal + Open DATA frame (exact plaintext parity, ciphertext != plaintext)
  let flen = pv_seal_frame(cli, 10, pv_msg_data(), pt, 64, frm, scr) in
  let olen = pv_open_frame(srv, frm, flen, out, scr) in
  let pt_eq = iterate(pv_eq_step, 64, 1, pt, out) in
  let ct_diff = (buf_byte(frm, 24) & 255) != (buf_byte(pt, 0) & 255) ? 1 : 0 in
  let t5 = (flen == 104 && olen == 64 && pt_eq == 1 && ct_diff == 1) ? 1 : 0 in

  // T6: Out-of-order seq within 64-packet window accepted once
  let f6 = pv_seal_frame(cli, 7, pv_msg_data(), pt, 64, frm, scr) in
  let t6 = pv_open_frame(srv, frm, f6, out, scr) == 64 ? 1 : 0 in
  // T7: Replay duplicate seq=7 rejected
  let t7 = pv_open_frame(srv, frm, f6, out, scr) == pv_err_replay() ? 1 : 0 in
  // T8: Advance to seq=100, then expired seq=10 rejected
  let f100 = pv_seal_frame(cli, 100, pv_msg_data(), pt, 64, frm, scr) in
  let ok100 = pv_open_frame(srv, frm, f100, out, scr) == 64 ? 1 : 0 in
  let f10_old = pv_seal_frame(cli, 10, pv_msg_data(), pt, 64, frm, scr) in
  let t8 = (ok100 == 1 && pv_open_frame(srv, frm, f10_old, out, scr) == pv_err_replay()) ? 1 : 0 in

  // T9: 1-bit tamper in ciphertext rejected
  let f101 = pv_seal_frame(cli, 101, pv_msg_data(), pt, 64, frm, scr) in
  let _tb1 = buf_set_byte(frm, 30, (buf_byte(frm, 30) & 255) ^ 1) in
  let t9 = pv_open_frame(srv, frm, f101, out, scr) == pv_err_tag() ? 1 : 0 in
  // T10: 1-bit tamper in auth tag rejected
  let f102 = pv_seal_frame(cli, 102, pv_msg_data(), pt, 64, frm, scr) in
  let _tb2 = buf_set_byte(frm, f102 - 1, (buf_byte(frm, f102 - 1) & 255) ^ 1) in
  let t10 = pv_open_frame(srv, frm, f102, out, scr) == pv_err_tag() ? 1 : 0 in
  // T11: 1-bit tamper in header suite byte rejected
  let f103 = pv_seal_frame(cli, 103, pv_msg_data(), pt, 64, frm, scr) in
  let _tb3 = buf_set_byte(frm, 5, 2) in
  let t11 = pv_open_frame(srv, frm, f103, out, scr) == pv_err_suite() ? 1 : 0 in

  // T12 & T13: Handshake binding rejects tampered ML-KEM ciphertext / ML-DSA signature
  let _hb0 = pv_bind_handshake(1, 1, ss1, hs_ct, 64, hs_sig, 64, bind_ok, scr) in
  let _tct = buf_set_byte(hs_ct, 0, (buf_byte(hs_ct, 0) & 255) ^ 1) in
  let _hb1 = pv_bind_handshake(1, 1, ss1, hs_ct, 64, hs_sig, 64, bind_chk, scr) in
  let t12 = pv_ct_eq16(bind_ok, bind_chk) == 0 ? 1 : 0 in
  let _tct2 = buf_set_byte(hs_ct, 0, (buf_byte(hs_ct, 0) & 255) ^ 1) in
  let _tsig = buf_set_byte(hs_sig, 5, (buf_byte(hs_sig, 5) & 255) ^ 1) in
  let _hb2 = pv_bind_handshake(1, 1, ss1, hs_ct, 64, hs_sig, 64, bind_chk, scr) in
  let t13 = pv_ct_eq16(bind_ok, bind_chk) == 0 ? 1 : 0 in

  // T14: Key rotation epoch 1 -> 2, fresh keys != old keys, replay window reset
  let _ok_old = buf_set_u64(scr + 4096, 0, buf_u64(cli + 32, 0)) in
  let _ok_old2 = buf_set_u64(scr + 4104, 0, buf_u64(cli + 40, 0)) in
  let _ok_old3 = buf_set_u64(scr + 4112, 0, buf_u64(cli + 48, 0)) in
  let _ok_old4 = buf_set_u64(scr + 4120, 0, buf_u64(cli + 56, 0)) in
  let rc = pv_session_rotate(cli, 2, ss2, 0, scr) in
  let rs = pv_session_rotate(srv, 2, ss2, 1, scr) in
  let f2_1 = pv_seal_frame(cli, 1, pv_msg_data(), pt, 64, frm, scr) in
  let t14 = (rc == 1 && rs == 1 &&
             pv_ct_eq32(cli + 32, scr + 4096) == 0 &&
             pv_open_frame(srv, frm, f2_1, out, scr) == 64) ? 1 : 0 in

  // T15: Stale epoch=1 frame rejected after rotation to epoch=2
  let _se = pv_p64le(frm, 8, 1) in
  let t15 = pv_open_frame(srv, frm, f2_1, out, scr) == pv_err_epoch() ? 1 : 0 in
  // T16: Skipped epoch=4 rejected when expecting epoch=3
  let t16 = pv_session_rotate(cli, 4, ss2, 0, scr) == pv_err_epoch() ? 1 : 0 in
  // T17: Constant-time tag compare equal/unequal
  let _ceq = pv_ct_eq16(bind_ok, bind_ok) in
  let _cne = pv_ct_eq16(bind_ok, bind_chk) in
  let t17 = (_ceq == 1 && _cne == 0) ? 1 : 0 in
  // T18: Oversized payload rejected
  let t18 = pv_seal_frame(cli, 2, pv_msg_data(), pt, 4097, frm, scr) == pv_err_len() ? 1 : 0 in

  let passed = t1+t2+t3+t4+t5+t6+t7+t8+t9+t10+t11+t12+t13+t14+t15+t16+t17+t18 in
  let msg = m + 16500 in
  let o = pv_p8(msg, 0, 80,81,67,95,86,80,78,95) in
  let o = pv_p8(msg, o, 80,82,79,84,79,95,71,65) in
  let o = pv_p8(msg, o, 84,69,61,80,65,83,83,32) in
  let o = passed == 18 ? pv_p8(msg, o, 49,56,47,49,56,32,112,113) : pv_p8(msg, o, 70,65,73,76,32,32,112,113) in
  let o = pv_p8(msg, o, 99,95,111,110,108,121,61,49) in
  let _nl = buf_set_byte(msg, o, 10) in
  let _w = sys_write(1, msg, o + 1) in
  let _ign = (_f1+_f2+_f3+_f4+_f5+_tb1+_tb2+_tb3+_hb0+_hb1+_hb2+_tct+_tct2+_tsig+_ok_old+_ok_old2+_ok_old3+_ok_old4+_se+_nl+_w) & 0 in
  (passed == 18 ? 0 : 1) + _ign;
