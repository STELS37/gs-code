// Standalone Pure-GS Zero-Libc Unified SSH-2 Transport + Auth + Channel Mux + SFTP v3 Session Gate
// Combines:
//   - RFC 4253 SSH-2 binary packet framing + banner exchange
//   - curve25519-sha256 KEX (tls13_x25519.gs, read-only) + std/sha256
//   - Real ssh-ed25519 hostkey & RFC 4252 §7 userauth (ed25519-pure-gs, read-only)
//   - chacha20-poly1305@openssh.com AEAD sealed transport (std/chacha20 + std/poly1305, read-only)
//   - RFC 4254 channel mux + SFTP v3 framing codec
//   - Seccomp effect contract (EF_NET_TCP | EF_TIME = 72, deny unauthorized masks)
//
// Region ABI: --ordinal -1 --regions 1 --scalars 0 --geo 20480,0,0 --bool-mask 0 --region-result
//
// Single-call-site AEAD architecture:
//   All sealed E2E session packets (including tag tamper and seq mismatch negatives)
//   flow through ONE `ssh_aead_seal` + ONE `ssh_aead_open` inside `iterate(pkt_step, 13, s)`
//   to stay well within `gs_driver_p3.elf` S3 projector capacity while executing real
//   end-to-end ChaCha20-Poly1305 on every packet.
//
// Disjoint workspace layout:
//   s[0..4999]     : shared scratch for ed25519-pure-gs and std/{sha256,chacha20,poly1305} (sequential)
//   s[8000..8511]  : reserved for tls13_x25519.gs
//   s[10000..10255]: SSH-2 version banner buffer
//   s[10300..10811]: raw RFC 4253 binary packet buffer
//   s[10820..11331]: packet payload staging buffer
//   s[11340..11851]: AEAD sealed packet buffer
//   s[11860..12371]: AEAD opened packet buffer
//   s[12380..12891]: unpacked payload output buffer
//   s[12900..12931]: Alice (client) X25519 privkey (32 B)
//   s[12932..12963]: Alice (client) X25519 pubkey Q_C (32 B)
//   s[12964..12995]: Bob (server) X25519 privkey (32 B)
//   s[12996..13027]: Bob (server) X25519 pubkey Q_S (32 B)
//   s[13028..13059]: Alice shared secret K_A (32 B)
//   s[13060..13091]: Bob shared secret K_B (32 B)
//   s[13092..13123]: Exchange hash H (32 B) / session_id
//   s[13124..13155]: K_enc (32 B)
//   s[13156..13187]: K_len (32 B)
//   s[13188..13199]: AEAD 12-byte nonce
//   s[13200..13231]: Poly1305 OTK (32 B)
//   s[13232..13263]: Poly1305 tag scratch (32 B)
//   s[13264..13295]: 32-byte zero buffer
//   s[13300..13331]: Host Ed25519 seed (32 B)
//   s[13332..13363]: Host Ed25519 pubkey (32 B)
//   s[13364..13427]: Host Ed25519 signature (64 B)
//   s[13430..13480]: Host Ed25519 pubkey wire blob (51 B)
//   s[13500..13582]: Host Ed25519 sig wire blob (83 B)
//   s[13600..13631]: Client Ed25519 seed (32 B)
//   s[13632..13663]: Client Ed25519 pubkey (32 B)
//   s[13664..13727]: Client Ed25519 signature (64 B)
//   s[13730..13780]: Client Ed25519 pubkey wire blob (51 B)
//   s[13800..13882]: Client Ed25519 sig wire blob (83 B)
//   s[13900..14045]: RFC 4252 §7 userauth signed payload (146 B)
//   s[14050..14160]: wire blob parse temp (pk_out @ 14050, sig_out @ 14090)
//   s[14200..14255]: session state, status words & channel slot 0
//   s[14300..14555]: SFTP v3 wire frame buffer
//   s[14560..14623]: SFTP path buffer
//   s[14700..14899]: tamper / step scratch (14700=pay_off, 14701=pay_len, 14702=seal_seq, 14703=open_seq, 14704=flip_tag, 14705=diff_flag, 14706=wu_ok)
//   s[20000..20047]: Gate output summary & per-test PASS flags (1..28)

import std/binary
import std/sha256
import std/chacha20
import std/poly1305
import "../tls13-pure-gs/x25519-1rtt/tls13_x25519.gs"
import "../ed25519-pure-gs/ed25519_sha512.gs"
import "../ed25519-pure-gs/ed25519_core.gs"

// --- Byte & buffer helpers ---
fn u_u8(s:ints, o:int) -> int = ints_get(s, o, 0) & 255;
fn u_w8(s:ints, o:int, v:int) -> ints = ints_set(s, o, v & 255);
fn u_w4(s:ints, o:int, a:int, b:int, c:int, d:int) -> ints =
  u_w8(u_w8(u_w8(u_w8(s, o, a), o + 1, b), o + 2, c), o + 3, d);
fn u_w8b(s:ints, o:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int, h:int) -> ints =
  u_w4(u_w4(s, o, a, b, c, d), o + 4, e, f, g, h);

fn u_cp_step(s:ints, i:int, src:int, dst:int) -> ints = ints_set(s, dst + i, ints_get(s, src + i, 0) & 255);
fn u_cp(s:ints, src:int, dst:int, n:int) -> ints = n <= 0 ? s : iterate(u_cp_step, n, s, src, dst);

fn u_z_step(s:ints, i:int, dst:int) -> ints = ints_set(s, dst + i, 0);
fn u_zero(s:ints, dst:int, n:int) -> ints = n <= 0 ? s : iterate(u_z_step, n, s, dst);

fn u_fill_step(s:ints, i:int, dst:int, val:int) -> ints = ints_set(s, dst + i, val & 255);
fn u_fill(s:ints, dst:int, n:int, val:int) -> ints = n <= 0 ? s : iterate(u_fill_step, n, s, dst, val);

fn u_be32_put(s:ints, o:int, v:int) -> ints =
  u_w4(s, o, (v >> 24) & 255, (v >> 16) & 255, (v >> 8) & 255, v & 255);

fn u_be32_get(s:ints, o:int) -> int =
  ((u_u8(s, o) << 24) | (u_u8(s, o + 1) << 16) | (u_u8(s, o + 2) << 8) | u_u8(s, o + 3)) & 4294967295;

fn u_flip1(s:ints, off:int) -> ints = ints_set(s, off, (ints_get(s, off, 0) & 255) ^ 1);

fn u_ct_eq_step(s:ints, i:int, a:int, b:int) -> ints =
  ints_set(s, 14224, ints_get(s, 14224, 0) | ((ints_get(s, a + i, 0) & 255) ^ (ints_get(s, b + i, 0) & 255)));
fn u_ct_eq(s:ints, a:int, b:int, n:int) -> ints =
  let s0 = ints_set(s, 14224, 0) in
  n <= 0 ? s0 : iterate(u_ct_eq_step, n, s0, a, b);

fn u_nz_step(s:ints, i:int, off:int) -> ints =
  ints_set(s, 14224, ints_get(s, 14224, 0) | (ints_get(s, off + i, 0) & 255));
fn u_nz(s:ints, off:int, n:int) -> ints =
  let s0 = ints_set(s, 14224, 0) in
  n <= 0 ? s0 : iterate(u_nz_step, n, s0, off);

fn u_st_ok(s:ints, out_len:int, pad_len:int) -> ints =
  ints_set(ints_set(ints_set(ints_set(s, 14220, 1), 14221, 0), 14222, out_len), 14223, pad_len);
fn u_st_err(s:ints, code:int) -> ints =
  ints_set(ints_set(ints_set(ints_set(s, 14220, 0), 14221, code), 14222, 0), 14223, 0);

fn g_rec(s:ints, id:int, grp:int, ok:int) -> ints =
  ok == 1 ? ints_set(s, 20019 + id, 1) : ints_set(ints_set(s, grp, 0), 20019 + id, 0);

fn g_rec_ph(s:ints, id:int, grp:int, slot:int, ph:int) -> ints =
  let ok = ints_get(s, slot, 0) == 1 ? 1 : 0 in
  let s1 = ok == 1 ? ints_set(s, 14200, ph) : s in
  g_rec(s1, id, grp, ok);

fn g_rec_neg(s:ints, id:int, slot:int, flip_off:int) -> ints =
  let ok = ints_get(s, slot, 0) == 0 ? 1 : 0 in
  let s1 = flip_off >= 0 ? u_flip1(s, flip_off) : s in
  g_rec(s1, id, 20008, ok);

// --- RFC 4253 §4.2 Banner Parser ---
fn ssh_parse_banner(s:ints, off:int, len:int) -> ints =
  (len < 10 || len > 255) ? u_st_err(s, 2) :
  u_u8(s, off + len - 1) != 10 ? u_st_err(s, 2) :
  (u_u8(s, off) == 83 && u_u8(s, off + 1) == 83 && u_u8(s, off + 2) == 72 && u_u8(s, off + 3) == 45 &&
   u_u8(s, off + 4) == 50 && u_u8(s, off + 5) == 46 && u_u8(s, off + 6) == 48 && u_u8(s, off + 7) == 45)
    ? u_st_ok(s, len, 0) : u_st_err(s, 1);

// --- RFC 4253 §6 Binary Packet Framing ---
fn ssh_pad_len(payload_len:int) -> int =
  let rem = (5 + payload_len) % 8 in
  let raw = rem == 0 ? 8 : (8 - rem) in
  raw < 4 ? (raw + 8) : raw;

fn ssh_pack_pkt(s:ints, pay_off:int, pay_len:int, out_off:int) -> ints =
  (pay_len < 0 || pay_len > 34990) ? u_st_err(s, 5) :
  let pad_len = ssh_pad_len(pay_len) in
  let pkt_len = 1 + pay_len + pad_len in
  let s0 = u_be32_put(s, out_off, pkt_len) in
  let s1 = u_w8(s0, out_off + 4, pad_len) in
  let s2 = u_cp(s1, pay_off, out_off + 5, pay_len) in
  let s3 = u_fill(s2, out_off + 5 + pay_len, pad_len, 165) in
  u_st_ok(s3, 4 + pkt_len, pad_len);

fn ssh_unpack_pkt(s:ints, pkt_off:int, avail_len:int, pay_out_off:int) -> ints =
  avail_len < 12 ? u_st_err(s, 5) :
  let pkt_len = u_be32_get(s, pkt_off) in
  (pkt_len > 35000 || pkt_len < 5 || (4 + pkt_len) > avail_len) ? u_st_err(s, 5) :
  ((4 + pkt_len) % 8 != 0) ? u_st_err(s, 4) :
  let pad_len = u_u8(s, pkt_off + 4) in
  (pad_len < 4 || pad_len >= pkt_len) ? u_st_err(s, 3) :
  let pay_len = pkt_len - 1 - pad_len in
  u_st_ok(u_cp(s, pkt_off + 5, pay_out_off, pay_len), pay_len, pad_len);

// --- chacha20-poly1305@openssh.com AEAD ---
fn ssh_set_nonce(s:ints, nonce_off:int, seq:int) -> ints =
  u_be32_put(u_zero(s, nonce_off, 8), nonce_off + 8, seq);

fn ssh_aead_seal(s:ints, k_enc_off:int, k_len_off:int, seq:int, pkt_off:int, total_len:int, out_off:int) -> ints =
  let pkt_len = total_len - 4 in
  (pkt_len < 5 || pkt_len > 480) ? u_st_err(s, 5) :
  let s0 = ssh_set_nonce(s, 13188, seq) in
  let s1 = std_chacha20_xor_run(s0, k_len_off, 32, 0, 13188, 12, pkt_off, 4, out_off) in
  let s2 = u_zero(s1, 13264, 32) in
  let s3 = std_chacha20_xor_run(s2, k_enc_off, 32, 0, 13188, 12, 13264, 32, 13200) in
  let s4 = std_chacha20_xor_run(s3, k_enc_off, 32, 1, 13188, 12, pkt_off + 4, pkt_len, out_off + 4) in
  let s5 = std_poly1305_mac_run(s4, 13200, 32, out_off, total_len) in
  u_st_ok(u_cp(s5, 96, out_off + total_len, 16), total_len + 16, 0);

fn ssh_aead_open(s:ints, k_enc_off:int, k_len_off:int, seq:int, sealed_off:int, sealed_len:int, out_off:int) -> ints =
  sealed_len < 25 ? u_st_err(s, 5) :
  let total_len = sealed_len - 16 in
  let pkt_len = total_len - 4 in
  (pkt_len < 5 || pkt_len > 480) ? u_st_err(s, 5) :
  let s0 = ssh_set_nonce(s, 13188, seq) in
  let s1 = u_zero(s0, 13264, 32) in
  let s2 = std_chacha20_xor_run(s1, k_enc_off, 32, 0, 13188, 12, 13264, 32, 13200) in
  let s3 = std_poly1305_mac_run(s2, 13200, 32, sealed_off, total_len) in
  let s4 = u_cp(s3, 96, 13232, 16) in
  let s5 = u_ct_eq(s4, 13232, sealed_off + total_len, 16) in
  ints_get(s5, 14224, 0) != 0 ? u_st_err(s5, 6) :
  let s6 = std_chacha20_xor_run(s5, k_len_off, 32, 0, 13188, 12, sealed_off, 4, out_off) in
  u_st_ok(std_chacha20_xor_run(s6, k_enc_off, 32, 1, 13188, 12, sealed_off + 4, pkt_len, out_off + 4), total_len, 0);

// --- ssh-ed25519 wire blobs (RFC 8709) ---
fn w_ed_name(s:ints, o:int) -> ints =
  let a = u_w4(s, o, 115, 115, 104, 45) in
  let b = u_w4(a, o + 4, 101, 100, 50, 53) in
  u_w8(u_w8(u_w8(b, o + 8, 53), o + 9, 49), o + 10, 57);

fn is_ed_name(s:ints, o:int) -> int =
  u_u8(s, o) == 115 && u_u8(s, o + 1) == 115 && u_u8(s, o + 2) == 104 && u_u8(s, o + 3) == 45 &&
  u_u8(s, o + 4) == 101 && u_u8(s, o + 5) == 100 && u_u8(s, o + 6) == 50 && u_u8(s, o + 7) == 53 &&
  u_u8(s, o + 8) == 53 && u_u8(s, o + 9) == 49 && u_u8(s, o + 10) == 57 ? 1 : 0;

fn enc_pk_blob(s:ints, pk:int, o:int) -> ints =
  u_cp(u_be32_put(w_ed_name(u_be32_put(s, o, 11), o + 4), o + 15, 32), pk, o + 19, 32);

fn parse_pk_blob(s:ints, b:int, blen:int, pk_out:int, r:int) -> ints =
  blen == 51 && u_be32_get(s, b) == 11 && is_ed_name(s, b + 4) == 1 && u_be32_get(s, b + 15) == 32
    ? ints_set(u_cp(s, b + 19, pk_out, 32), r, 1) : ints_set(s, r, 0);

fn enc_sig_blob(s:ints, sig:int, o:int) -> ints =
  u_cp(u_be32_put(w_ed_name(u_be32_put(s, o, 11), o + 4), o + 15, 64), sig, o + 19, 64);

fn parse_sig_blob(s:ints, b:int, blen:int, sig_out:int, r:int) -> ints =
  blen == 83 && u_be32_get(s, b) == 11 && is_ed_name(s, b + 4) == 1 && u_be32_get(s, b + 15) == 64
    ? ints_set(u_cp(s, b + 19, sig_out, 64), r, 1) : ints_set(s, r, 0);

fn verify_wire(s:ints, pkb:int, pkl:int, msg:int, ml:int, sg:int, sgl:int, r:int) -> ints =
  let s0 = parse_pk_blob(s, pkb, pkl, 14050, 14225) in
  ints_get(s0, 14225, 0) != 1 ? ints_set(s0, r, 0) :
  let s1 = parse_sig_blob(s0, sg, sgl, 14090, 14225) in
  ints_get(s1, 14225, 0) != 1 ? ints_set(s1, r, 0) :
  ed25519_verify(s1, 14050, msg, ml, 14090, r);

// RFC 4252 §7 userauth signed payload (146 B)
fn build_ua(s:ints, sess:int, pkb:int, o:int) -> ints =
  let a = u_w8(u_cp(u_be32_put(s, o, 32), sess, o + 4, 32), o + 36, 50) in
  let b = u_w8(u_w8(u_w8(u_be32_put(a, o + 37, 3), o + 41, 111), o + 42, 112), o + 43, 115) in
  let c = u_be32_put(b, o + 44, 14) in
  let d = u_w4(c, o + 48, 115, 115, 104, 45) in
  let e = u_w4(d, o + 52, 99, 111, 110, 110) in
  let f = u_w4(e, o + 56, 101, 99, 116, 105) in
  let g = u_be32_put(u_w8(u_w8(f, o + 60, 111), o + 61, 110), o + 62, 9) in
  let h = u_w4(g, o + 66, 112, 117, 98, 108) in
  let i = u_w4(h, o + 70, 105, 99, 107, 101) in
  let j = w_ed_name(u_be32_put(u_w8(u_w8(i, o + 74, 121), o + 75, 1), o + 76, 11), o + 80) in
  u_cp(u_be32_put(j, o + 91, 51), pkb, o + 95, 51);

fn ua_check_phase(s:ints, r:int) -> ints =
  ints_get(s, 14200, 0) < 3 ? ints_set(s, r, 0) : ints_set(s, r, 1);

// --- Channel Mux (RFC 4254) slot 0 at 14240..14255 ---
fn ch_open(s:ints, lid:int, lwin:int, mpkt:int, r:int) -> ints =
  let s0 = u_zero(s, 14240, 16) in
  ints_set(ints_set(ints_set(ints_set(ints_set(s0, 14240, 1), 14241, lid), 14243, lwin), 14245, mpkt), r, 1);

fn ch_confirm(s:ints, lid:int, rid:int, rwin:int, mpkt:int, r:int) -> ints =
  ints_get(s, 14240, 0) != 1 || ints_get(s, 14241, -1) != lid || ints_get(s, 14248, 0) != 0 ? ints_set(s, r, 0) :
  ints_set(ints_set(ints_set(ints_set(s, 14242, rid), 14244, rwin), 14245, mpkt), r, 1);

fn ch_data(s:ints, lid:int, dlen:int, r:int) -> ints =
  let rw = ints_get(s, 14244, 0) in
  let mp = ints_get(s, 14245, 0) in
  ints_get(s, 14240, 0) != 1 || ints_get(s, 14241, -1) != lid || ints_get(s, 14248, 0) != 0 || dlen > mp || dlen > rw
    ? ints_set(s, r, 0) :
  ints_set(ints_set(ints_set(s, 14244, rw - dlen), 14250, ints_get(s, 14250, 0) + dlen), r, 1);

fn ch_eof(s:ints, lid:int, r:int) -> ints =
  ints_get(s, 14240, 0) != 1 || ints_get(s, 14241, -1) != lid ? ints_set(s, r, 0) :
  ints_set(ints_set(s, 14246, 1), r, 1);

fn ch_close(s:ints, lid:int, r:int) -> ints =
  ints_get(s, 14240, 0) != 1 || ints_get(s, 14241, -1) != lid ? ints_set(s, r, 0) :
  ints_set(ints_set(ints_set(s, 14248, 1), 14240, 0), r, 1);

// --- SFTP v3 codec & path traversal guard ---
fn path_scan_step(s:ints, i:int, p:int, plen:int) -> ints =
  let c0 = u_u8(s, p + i) in
  let c1 = i + 1 < plen ? u_u8(s, p + i + 1) : 0 in
  let c2 = i + 2 < plen ? u_u8(s, p + i + 2) : 0 in
  let c3 = i + 3 < plen ? u_u8(s, p + i + 3) : 0 in
  let bad = (i == 0 && c0 == 46 && c1 == 46 && (plen == 2 || c2 == 47)) ||
            (c0 == 47 && c1 == 46 && c2 == 46 && (i + 3 == plen || c3 == 47)) ? 1 : 0 in
  bad == 1 ? ints_set(s, 14227, 0) : s;

fn check_path(s:ints, p:int, plen:int) -> ints =
  plen <= 0 || plen > 4096 ? ints_set(s, 14227, 0) :
  iterate(path_scan_step, plen, ints_set(s, 14227, 1), p, plen);

fn sftp_dec_hdr(s:ints, buf:int, blen:int) -> ints =
  blen < 9 ? ints_set(s, 14228, 0) :
  let plen = u_be32_get(s, buf) in
  plen < 5 || plen > 65536 || blen < 4 + plen ? ints_set(s, 14228, 0) :
  ints_set(ints_set(ints_set(ints_set(s, 14228, 1), 14229, u_u8(s, buf + 4)), 14230, u_be32_get(s, buf + 5)), 14231, plen);

fn sftp_enc_iv(s:ints, o:int, pt:int, ver:int) -> ints =
  u_be32_put(u_w8(u_be32_put(s, o, 5), o + 4, pt), o + 5, ver);

fn sftp_enc_open(s:ints, o:int, id:int, p:int, pl:int, pf:int) -> ints =
  let a = u_be32_put(u_w8(u_be32_put(s, o, 17 + pl), o + 4, 3), o + 5, id) in
  let b = u_cp(u_be32_put(a, o + 9, pl), p, o + 13, pl) in
  u_be32_put(u_be32_put(b, o + 13 + pl, pf), o + 17 + pl, 0);

fn sftp_dec_open(s:ints, buf:int, blen:int) -> ints =
  let s0 = sftp_dec_hdr(s, buf, blen) in
  ints_get(s0, 14228, 0) != 1 || ints_get(s0, 14229, 0) != 3 ? ints_set(s0, 14228, 0) :
  let pl = u_be32_get(s0, buf + 9) in
  ints_get(s0, 14231, 0) < 17 + pl ? ints_set(s0, 14228, 0) :
  let s1 = check_path(s0, buf + 13, pl) in
  ints_get(s1, 14227, 0) != 1 ? ints_set(s1, 14228, 0) :
  ints_set(ints_set(s1, 14232, pl), 14233, u_be32_get(s1, buf + 13 + pl));

fn sftp_enc_rw(s:ints, o:int, pt:int, id:int, hl:int, rlen:int) -> ints =
  let a = u_be32_put(u_w8(u_be32_put(s, o, 21 + hl), o + 4, pt), o + 5, id) in
  let b = u_w8(u_w8(u_be32_put(a, o + 9, hl), o + 13, 104), o + 14, 48) in
  u_be32_put(u_be32_put(u_be32_put(b, o + 13 + hl, 0), o + 17 + hl, 0), o + 21 + hl, rlen);

fn sftp_enc_close(s:ints, o:int, id:int) -> ints =
  let a = u_be32_put(u_w8(u_be32_put(s, o, 11), o + 4, 4), o + 5, id) in
  u_w8(u_w8(u_be32_put(a, o + 9, 2), o + 13, 104), o + 14, 48);

fn sftp_enc_status(s:ints, o:int, id:int, code:int) -> ints =
  let a = u_be32_put(u_w8(u_be32_put(s, o, 17), o + 4, 101), o + 5, id) in
  u_be32_put(u_be32_put(u_be32_put(a, o + 9, code), o + 13, 0), o + 17, 0);

fn ef_allow(mask:int) -> int =
  (mask & 72) == mask && (mask & 7) == 0 && mask <= 504 ? 1 : 0;

// --- Deterministic test vectors ---
fn load_rfc7748_keys(s:ints) -> ints =
  let a0 = u_w8b(u_w8b(u_w8b(u_w8b(s,
    12900, 119, 7, 109, 10, 190, 102, 59, 64),
    12908, 255, 224, 151, 90, 53, 212, 23, 18),
    12916, 125, 194, 153, 220, 186, 200, 189, 222),
    12924, 179, 206, 240, 220, 61, 32, 160, 116) in
  u_w8b(u_w8b(u_w8b(u_w8b(a0,
    12964, 93, 171, 2, 126, 229, 136, 140, 153),
    12972, 233, 236, 119, 255, 14, 191, 91, 16),
    12980, 190, 117, 134, 83, 191, 88, 113, 12),
    12988, 123, 122, 106, 126, 61, 79, 23, 113);

fn hseed_step(s:ints, i:int, o:int) -> ints = ints_set(s, o + i, (i * 17 + 93) & 255);
fn cseed_step(s:ints, i:int, o:int) -> ints = ints_set(s, o + i, (i * 23 + 41) & 255);
fn w_safe_path(s:ints, o:int) -> ints = u_w8(u_w8(u_w4(s, o, 47, 116, 109, 112), o + 4, 47), o + 5, 97);
fn w_tr_lead(s:ints, o:int) -> ints = u_w4(s, o, 46, 46, 47, 120);
fn w_tr_mid(s:ints, o:int) -> ints = u_w8(u_w4(s, o, 47, 97, 47, 46), o + 4, 46);

// === PHASE 1: Banner, KEXINIT, Negative Pre-KEX Userauth ===
fn t_banner_kexinit(s:ints) -> ints =
  let c1 = u_w4(u_w8b(u_w8b(s,
    10000, 83, 83, 72, 45, 50, 46, 48, 45),
    10008, 80, 117, 114, 101, 71, 83, 95, 49),
    10016, 46, 48, 13, 10) in
  let r1c = ssh_parse_banner(c1, 10000, 20) in
  let ok1c = ints_get(r1c, 14220, 0) == 1 && ints_get(r1c, 14222, 0) == 20 ? 1 : 0 in
  let s1 = u_w4(u_w8b(u_w8b(r1c,
    10000, 83, 83, 72, 45, 50, 46, 48, 45),
    10008, 79, 112, 101, 110, 83, 83, 72, 95),
    10016, 57, 46, 54, 10) in
  let r1s = ssh_parse_banner(s1, 10000, 20) in
  let t1 = (ok1c == 1 && ints_get(r1s, 14220, 0) == 1 && ints_get(r1s, 14222, 0) == 20) ? 1 : 0 in
  let g1 = g_rec(t1 == 1 ? ints_set(r1s, 14200, 1) : r1s, 1, 20005, t1) in
  let n20 = ua_check_phase(g1, 14225) in
  let g20 = g_rec(n20, 20, 20008, ints_get(n20, 14225, 0) == 0 ? 1 : 0) in
  let k0 = u_fill(u_w8(g20, 10820, 20), 10821, 16, 66) in
  let k1 = ssh_pack_pkt(k0, 10820, 17, 10300) in
  let klen = ints_get(k1, 14222, 0) in
  let kpad = ints_get(k1, 14223, 0) in
  let k2 = ssh_unpack_pkt(k1, 10300, klen, 12380) in
  let k3 = u_ct_eq(k2, 10820, 12380, 17) in
  let t2 = (ints_get(k3, 14220, 0) == 1 && (klen % 8) == 0 && kpad >= 4 &&
            ints_get(k3, 14222, 0) == 17 && u_u8(k3, 12380) == 20 &&
            ints_get(k3, 14224, 0) == 0) ? 1 : 0 in
  g_rec(k3, 2, 20005, t2);

// === PHASE 2: Pure linear X25519 chain ===
fn t_kex_a(s:ints) -> ints =
  let s0 = load_rfc7748_keys(s) in
  let s1 = tls13_x25519_base(s0, 12900, 12932, 14203) in
  let s2 = tls13_x25519_base(s1, 12964, 12996, 14207) in
  let s3 = tls13_x25519_scalarmult(s2, 12900, 12996, 13028, 14211) in
  tls13_x25519_scalarmult(s3, 12964, 12932, 13060, 14215);

fn t_kex_b(s4:ints) -> ints =
  let t3 = (ints_get(s4, 14203, 0) == 1 && ints_get(s4, 14204, 0) == 0 &&
            ints_get(s4, 14207, 0) == 1 && ints_get(s4, 14208, 0) == 0) ? 1 : 0 in
  let g3 = g_rec(s4, 3, 20006, t3) in
  let c4 = u_ct_eq(g3, 13028, 13060, 32) in
  let t4 = (ints_get(c4, 14211, 0) == 1 && ints_get(c4, 14212, 0) == 0 &&
            ints_get(c4, 14215, 0) == 1 && ints_get(c4, 14216, 0) == 0 &&
            ints_get(c4, 14224, 0) == 0) ? 1 : 0 in
  let g4 = g_rec(c4, 4, 20006, t4) in
  let h0 = u_cp(u_cp(u_cp(g4, 12932, 256, 32), 12996, 288, 32), 13028, 320, 32) in
  let h1 = std_sha256_digest_bytes_run(h0, 256, 96) in
  let h2 = u_cp(h1, 96, 13092, 32) in
  let e0 = u_w8(u_cp(u_cp(h2, 13028, 256, 32), 13092, 288, 32), 320, 67) in
  let e1 = std_sha256_digest_bytes_run(e0, 256, 65) in
  let e2 = u_cp(e1, 96, 13124, 32) in
  let l0 = u_w8(u_cp(u_cp(e2, 13028, 256, 32), 13092, 288, 32), 320, 68) in
  let l1 = std_sha256_digest_bytes_run(l0, 256, 65) in
  let l2 = u_cp(l1, 96, 13156, 32) in
  let z1 = u_nz(l2, 13092, 32) in
  let hnz = ints_get(z1, 14224, 0) in
  let z2 = u_nz(z1, 13124, 32) in
  let kenz = ints_get(z2, 14224, 0) in
  let z3 = u_nz(z2, 13156, 32) in
  let klnz = ints_get(z3, 14224, 0) in
  let z4 = u_ct_eq(z3, 13124, 13156, 32) in
  let t5 = (hnz != 0 && kenz != 0 && klnz != 0 && ints_get(z4, 14224, 0) != 0) ? 1 : 0 in
  let g5 = g_rec(t5 == 1 ? ints_set(z4, 14200, 2) : z4, 5, 20006, t5) in
  let n21 = ua_check_phase(g5, 14225) in
  g_rec(n21, 21, 20008, ints_get(n21, 14225, 0) == 0 ? 1 : 0);

// === PHASE 3: Real ssh-ed25519 Hostkey & Client Userauth Sign + Negatives ===
fn t_hostkey_and_prep_ua(s:ints) -> ints =
  // Host keygen/sign/verify over H (strictly linear single-use ints)
  let hs = iterate(hseed_step, 32, s, 13300) in
  let hp = ed25519_pubkey(hs, 13300, 13332) in
  let hsig = ed25519_sign(hp, 13300, 13332, 13092, 32, 13364) in
  let hwb = enc_sig_blob(enc_pk_blob(hsig, 13332, 13430), 13364, 13500) in
  let g6 = g_rec_ph(verify_wire(hwb, 13430, 51, 13092, 32, 13500, 83, 14225), 6, 20006, 14225, 3) in
  // 22. Substituted hostkey
  let g22 = g_rec_neg(verify_wire(u_flip1(g6, 13449), 13430, 51, 13092, 32, 13500, 83, 14225), 22, 14225, 13449) in
  // 23. Tampered hostkey signature
  let g23 = g_rec_neg(verify_wire(u_flip1(g22, 13519), 13430, 51, 13092, 32, 13500, 83, 14225), 23, 14225, 13519) in
  // Prepare client userauth key & signature (verified after AEAD round-trip in step 3)
  let cs = iterate(cseed_step, 32, g23, 13600) in
  let cpk = ed25519_pubkey(cs, 13600, 13632) in
  let cpb = enc_pk_blob(cpk, 13632, 13730) in
  let ua = build_ua(cpb, 13092, 13730, 13900) in
  let csig = ed25519_sign(ua, 13600, 13632, 13900, 146, 13664) in
  let cwb = enc_sig_blob(csig, 13664, 13800) in
  // 7. MSG_NEWKEYS (type=21)
  let n0 = u_w8(cwb, 10820, 21) in
  let n1 = ssh_pack_pkt(n0, 10820, 1, 10300) in
  let nlen = ints_get(n1, 14222, 0) in
  let n2 = ssh_unpack_pkt(n1, 10300, nlen, 12380) in
  let t7 = (ints_get(n2, 14220, 0) == 1 && (nlen % 8) == 0 && u_u8(n2, 12380) == 21) ? 1 : 0 in
  let s7 = ints_set(n2, 14225, t7) in
  g_rec_ph(s7, 7, 20005, 14225, 4);

// === PHASE 4..7: Single-call-site AEAD loop over all 13 session steps ===
fn prep_pkt(s:ints, step:int) -> ints =
  step == 0 ?
    // 8. AEAD sanity (seq=0)
    let p = u_w8b(u_w8b(s, 10820, 104, 101, 108, 108, 111, 32, 115, 115), 10828, 104, 50, 45, 101, 50, 101, 0, 0) in
    ints_set(ints_set(ints_set(ints_set(ints_set(p, 14700, 10820), 14701, 14), 14702, 0), 14703, 0), 14704, 0) :
  step == 1 ?
    // 24. Tag tamper (seq=0, flip last byte)
    ints_set(ints_set(ints_set(ints_set(ints_set(s, 14700, 10820), 14701, 14), 14702, 0), 14703, 0), 14704, 1) :
  step == 2 ?
    // 25. Seq mismatch (seal seq=0, open seq=1)
    ints_set(ints_set(ints_set(ints_set(ints_set(s, 14700, 10820), 14701, 14), 14702, 0), 14703, 1), 14704, 0) :
  step == 3 ?
    // 9. USERAUTH_REQUEST (146 B, seq=1)
    ints_set(ints_set(ints_set(ints_set(ints_set(s, 14700, 13900), 14701, 146), 14702, 1), 14703, 1), 14704, 0) :
  step == 4 ?
    // 10. CHANNEL_OPEN (90, seq=2)
    let p = u_be32_put(u_w8(s, 10820, 90), 10821, 10) in
    ints_set(ints_set(ints_set(ints_set(ints_set(p, 14700, 10820), 14701, 5), 14702, 2), 14703, 2), 14704, 0) :
  step == 5 ?
    // 11. SFTP FXP_INIT (1, v3, seq=3)
    let p = sftp_enc_iv(s, 14300, 1, 3) in
    ints_set(ints_set(ints_set(ints_set(ints_set(p, 14700, 14300), 14701, 9), 14702, 3), 14703, 3), 14704, 0) :
  step == 6 ?
    // 12. SFTP FXP_OPEN (3, "/tmp/a", seq=4)
    let p = sftp_enc_open(w_safe_path(s, 14560), 14300, 1, 14560, 6, 1) in
    ints_set(ints_set(ints_set(ints_set(ints_set(p, 14700, 14300), 14701, 27), 14702, 4), 14703, 4), 14704, 0) :
  step == 7 ?
    // 13. SFTP FXP_WRITE (6, seq=5)
    let p = sftp_enc_rw(s, 14300, 6, 2, 2, 10) in
    ints_set(ints_set(ints_set(ints_set(ints_set(p, 14700, 14300), 14701, 27), 14702, 5), 14703, 5), 14704, 0) :
  step == 8 ?
    // 14. SFTP FXP_READ (5, seq=6)
    let p = sftp_enc_rw(s, 14300, 5, 3, 2, 1024) in
    ints_set(ints_set(ints_set(ints_set(ints_set(p, 14700, 14300), 14701, 27), 14702, 6), 14703, 6), 14704, 0) :
  step == 9 ?
    // 15. SFTP FXP_CLOSE (4, seq=7)
    let p = sftp_enc_close(s, 14300, 4) in
    ints_set(ints_set(ints_set(ints_set(ints_set(p, 14700, 14300), 14701, 15), 14702, 7), 14703, 7), 14704, 0) :
  step == 10 ?
    // 16. CHANNEL_EOF (96, seq=8)
    let p = u_be32_put(u_w8(s, 10820, 96), 10821, 10) in
    ints_set(ints_set(ints_set(ints_set(ints_set(p, 14700, 10820), 14701, 5), 14702, 8), 14703, 8), 14704, 0) :
  step == 11 ?
    // 17. CHANNEL_CLOSE (97, seq=9)
    let p = u_be32_put(u_w8(s, 10820, 97), 10821, 10) in
    ints_set(ints_set(ints_set(ints_set(ints_set(p, 14700, 10820), 14701, 5), 14702, 9), 14703, 9), 14704, 0) :
    // 18. MSG_DISCONNECT (1, reason=11, seq=10)
    let p = u_be32_put(u_w8(s, 10820, 1), 10821, 11) in
    ints_set(ints_set(ints_set(ints_set(ints_set(p, 14700, 10820), 14701, 5), 14702, 10), 14703, 10), 14704, 0);

fn check_wr_ok(s:ints, aead_ok:int) -> ints =
  let d1 = sftp_dec_hdr(s, 12380, 27) in
  let ok_h = (aead_ok == 1 && ints_get(d1, 14228, 0) == 1 && ints_get(d1, 14229, 0) == 6 && ints_get(d1, 14230, 0) == 2) ? 1 : 0 in
  let cd = ch_data(d1, 10, 27, 14225) in
  let ok13 = (ok_h == 1 && ints_get(cd, 14225, 0) == 1 && ints_get(cd, 14250, 0) >= 54) ? 1 : 0 in
  g_rec(cd, 13, 20007, ok13);

fn check_ch_close_fin(cc:ints, b_ok:int) -> ints =
  let r_ok = ints_get(cc, 14707, 0) in
  let cl_ok = ints_get(cc, 14248, 0) in
  let c_ok = (b_ok == 1 && r_ok == 1 && cl_ok == 1) ? 1 : 0 in
  let prev_ph = ints_get(cc, 14200, 0) in
  let next_ph = c_ok == 1 ? 11 : prev_ph in
  let g17 = g_rec(ints_set(cc, 14200, next_ph), 17, 20005, c_ok) in
  let pc = ch_data(g17, 10, 4, 14225) in
  g_rec(pc, 27, 20008, ints_get(pc, 14706, 0) == 1 && ints_get(pc, 14225, 0) == 0 ? 1 : 0);

fn check_ch_close(s:ints, aead_ok:int) -> ints =
  let b0 = u_u8(s, 12380) in
  let b_ok = (aead_ok == 1 && b0 == 97) ? 1 : 0 in
  check_ch_close_fin(ch_close(s, 10, 14707), b_ok);

fn check_pkt(s:ints, step:int) -> ints =
  let aead_ok = ints_get(s, 14220, 0) in
  let aead_err = ints_get(s, 14221, 0) in
  let diff = ints_get(s, 14705, 0) in
  step == 0 ?
    g_rec(s, 8, 20006, aead_ok == 1 && diff == 1 ? 1 : 0) :
  step == 1 ?
    g_rec(s, 24, 20008, aead_ok == 0 && aead_err == 6 ? 1 : 0) :
  step == 2 ?
    g_rec(s, 25, 20008, aead_ok == 0 && aead_err == 6 ? 1 : 0) :
  step == 3 ?
    let ph = ua_check_phase(s, 14225) in
    let ph_ok = ints_get(ph, 14225, 0) in
    let uv = verify_wire(ph, 13730, 51, 12380, 146, 13800, 83, 14225) in
    let ok9 = (aead_ok == 1 && ph_ok == 1 && ints_get(uv, 14225, 0) == 1) ? 1 : 0 in
    g_rec(ok9 == 1 ? ints_set(uv, 14200, 5) : uv, 9, 20005, ok9) :
  step == 4 ?
    let co = ch_confirm(ch_open(s, 10, 65536, 16384, 14225), 10, 42, 32768, 8192, 14225) in
    let ok10 = (aead_ok == 1 && u_u8(co, 12380) == 90 && ints_get(co, 14225, 0) == 1 && ints_get(co, 14244, 0) == 32768) ? 1 : 0 in
    g_rec(ok10 == 1 ? ints_set(co, 14200, 6) : co, 10, 20005, ok10) :
  step == 5 ?
    let d1 = sftp_dec_hdr(s, 12380, 9) in
    let ok11a = ints_get(d1, 14228, 0) == 1 && ints_get(d1, 14229, 0) == 1 && ints_get(d1, 14230, 0) == 3 ? 1 : 0 in
    let d2 = sftp_dec_hdr(sftp_enc_iv(d1, 14300, 2, 3), 14300, 9) in
    let ok11 = (aead_ok == 1 && ok11a == 1 && ints_get(d2, 14228, 0) == 1 && ints_get(d2, 14229, 0) == 2 && ints_get(d2, 14230, 0) == 3) ? 1 : 0 in
    g_rec(ok11 == 1 ? ints_set(d2, 14200, 7) : d2, 11, 20007, ok11) :
  step == 6 ?
    let d1 = sftp_dec_open(s, 12380, 27) in
    let cd = ch_data(d1, 10, 27, 14225) in
    let ok12 = (aead_ok == 1 && ints_get(cd, 14228, 0) == 1 && ints_get(cd, 14230, 0) == 1 && ints_get(cd, 14232, 0) == 6 && ints_get(cd, 14225, 0) == 1) ? 1 : 0 in
    g_rec(ok12 == 1 ? ints_set(cd, 14200, 8) : cd, 12, 20007, ok12) :
  step == 7 ?
    check_wr_ok(s, aead_ok) :
  step == 8 ?
    let d1 = sftp_dec_hdr(s, 12380, 27) in
    let ok14a = ints_get(d1, 14228, 0) == 1 && ints_get(d1, 14229, 0) == 5 && ints_get(d1, 14230, 0) == 3 ? 1 : 0 in
    let fd = sftp_dec_hdr(u_be32_put(u_w8(u_be32_put(d1, 14300, 13), 14304, 103), 14305, 3), 14300, 17) in
    let ok14 = (aead_ok == 1 && ok14a == 1 && ints_get(fd, 14228, 0) == 1 && ints_get(fd, 14229, 0) == 103) ? 1 : 0 in
    g_rec(fd, 14, 20007, ok14) :
  step == 9 ?
    let d1 = sftp_dec_hdr(s, 12380, 15) in
    let ok15a = ints_get(d1, 14228, 0) == 1 && ints_get(d1, 14229, 0) == 4 && ints_get(d1, 14230, 0) == 4 ? 1 : 0 in
    let st = sftp_dec_hdr(sftp_enc_status(d1, 14300, 4, 0), 14300, 21) in
    let ok15 = (aead_ok == 1 && ok15a == 1 && ints_get(st, 14228, 0) == 1 && ints_get(st, 14229, 0) == 101 && u_be32_get(st, 14309) == 0) ? 1 : 0 in
    g_rec(ok15 == 1 ? ints_set(st, 14200, 9) : st, 15, 20007, ok15) :
  step == 10 ?
    // 27a. Channel window underflow before EOF
    let wu = ch_data(s, 10, 40000, 14225) in
    let wu_s = ints_set(wu, 14706, ints_get(wu, 14225, 0) == 0 ? 1 : 0) in
    let ce = ch_eof(wu_s, 10, 14225) in
    let ok16 = (aead_ok == 1 && u_u8(ce, 12380) == 96 && ints_get(ce, 14225, 0) == 1 && ints_get(ce, 14246, 0) == 1) ? 1 : 0 in
    g_rec(ok16 == 1 ? ints_set(ce, 14200, 10) : ce, 16, 20005, ok16) :
  step == 11 ?
    check_ch_close(s, aead_ok) :
    let ok18 = (aead_ok == 1 && u_u8(s, 12380) == 1 && u_be32_get(s, 12381) == 11) ? 1 : 0 in
    g_rec(ok18 == 1 ? ints_set(s, 14200, 12) : s, 18, 20005, ok18);

// SINGLE static call site for ssh_aead_seal & ssh_aead_open
fn session_pkt_step(s:ints, step:int) -> ints =
  let pr = prep_pkt(s, step) in
  let pay_off = ints_get(pr, 14700, 10820) in
  let pay_len = ints_get(pr, 14701, 5) in
  let seal_seq = ints_get(pr, 14702, 0) in
  let open_seq = ints_get(pr, 14703, 0) in
  let flip_tag = ints_get(pr, 14704, 0) in
  let p = ssh_pack_pkt(pr, pay_off, pay_len, 10300) in
  let pkt_tot = ints_get(p, 14222, 0) in
  let se = ssh_aead_seal(p, 13124, 13156, seal_seq, 10300, pkt_tot, 11340) in
  let seal_len = ints_get(se, 14222, 0) in
  let df = u_ct_eq(se, 10300, 11340, pkt_tot) in
  let df_s = ints_set(df, 14705, ints_get(df, 14224, 0) != 0 ? 1 : 0) in
  let tm = flip_tag == 1 ? u_flip1(df_s, 11340 + seal_len - 1) : df_s in
  let op = ssh_aead_open(tm, 13124, 13156, open_seq, 11340, seal_len, 11860) in
  let un = ints_get(op, 14220, 0) == 1 ? ssh_unpack_pkt(op, 11860, pkt_tot, 12380) : op in
  check_pkt(un, step);

fn t_sftp_neg_and_seccomp(s:ints) -> ints =
  // 26. SFTP path traversal ("/a/.." and "../x")
  let p26a = sftp_dec_open(sftp_enc_open(w_tr_mid(s, 14560), 14300, 5, 14560, 5, 1), 14300, 26) in
  let bm = ints_get(p26a, 14228, 0) == 0 ? 1 : 0 in
  let p26b = sftp_dec_open(sftp_enc_open(w_tr_lead(p26a, 14560), 14300, 6, 14560, 4, 1), 14300, 25) in
  let g26 = g_rec(p26b, 26, 20008, bm == 1 && ints_get(p26b, 14228, 0) == 0 ? 1 : 0) in
  // 19. Seccomp allow: EF_NET_TCP(64) | EF_TIME(8) = 72
  let ef_mask = 64 | 8 in
  let g19 = g_rec(ints_set(g26, 20004, ef_mask), 19, 20006, ef_allow(ef_mask)) in
  // 28. Seccomp deny: EF_PROC(256), EF_FS_RW(32), EF_NET_TCP|EF_PROC(320)
  g_rec(g19, 28, 20008, ef_allow(256) == 0 && ef_allow(32) == 0 && ef_allow(320) == 0 ? 1 : 0);

fn g_fin_step(s:ints, i:int) -> ints =
  ints_get(s, 20020 + i, 0) == 1
    ? ints_set(s, 20001, ints_get(s, 20001, 0) + 1)
    : ints_set(s, 20003, ints_get(s, 20003, 0) == 0 ? i + 1 : ints_get(s, 20003, 0));

fn g_fin(s:ints) -> ints =
  let s0 = iterate(g_fin_step, 28, ints_set(ints_set(ints_set(s, 20001, 0), 20002, 28), 20003, 0)) in
  ints_set(ints_set(s0, 20000, ints_get(s0, 20001, 0) == 28 && ints_get(s0, 20002, 0) == 28 && ints_get(s0, 20003, 0) == 0 ? 1 : 0), 20479, 0);

fn main(s:ints) -> ints =
  let s0 = ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s,
    14200, 0), 14201, 0), 20000, 0), 20001, 0), 20002, 28), 20003, 0), 20005, 1), 20006, 1), 20007, 1) in
  let s1 = ints_set(s0, 20008, 1) in
  let s2 = t_hostkey_and_prep_ua(t_kex_b(t_kex_a(t_banner_kexinit(s1)))) in
  let s3 = iterate(session_pkt_step, 13, s2) in
  g_fin(t_sftp_neg_and_seccomp(s3));
