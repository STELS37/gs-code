// Pure-GS Zero-Libc SSH-2 Ed25519 Hostkey/Userauth, Channel Mux & SFTP v3 Gate
// Region ABI: --ordinal -1 --regions 1 --scalars 0 --geo 16384,0,0 --bool-mask 0 --region-result
// Memory: 0..4999 ed25519-pure-gs | 6000..6511 auth | 7000..7511 chan | 8000..8511 sftp | 10000..10255 tmp | 16000..16063 summary

import std/binary
import "../ed25519-pure-gs/ed25519_sha512.gs"
import "../ed25519-pure-gs/ed25519_core.gs"

fn u32be_put(s:ints, o:int, v:int) -> ints =
  ints_set(ints_set(ints_set(ints_set(s, o, (v >> 24) & 255), o+1, (v >> 16) & 255), o+2, (v >> 8) & 255), o+3, v & 255);

fn u32be_get(s:ints, o:int) -> int =
  ((ints_get(s, o, 0) & 255) << 24) | ((ints_get(s, o+1, 0) & 255) << 16) |
  ((ints_get(s, o+2, 0) & 255) << 8) | (ints_get(s, o+3, 0) & 255);

fn cp_step(s:ints, i:int, src:int, dst:int) -> ints = ints_set(s, dst+i, ints_get(s, src+i, 0) & 255);
fn cp(s:ints, src:int, dst:int, n:int) -> ints = n <= 0 ? s : iterate(cp_step, n, s, src, dst);

fn eq_step(s:ints, i:int, a:int, b:int) -> ints =
  (ints_get(s, a+i, 0) & 255) != (ints_get(s, b+i, 0) & 255) ? ints_set(s, 16010, 0) : s;
fn eq_bytes(s:ints, a:int, b:int, n:int) -> ints =
  n <= 0 ? ints_set(s, 16010, 1) : iterate(eq_step, n, ints_set(s, 16010, 1), a, b);

fn z_step(s:ints, i:int, o:int) -> ints = ints_set(s, o+i, 0);
fn ff_step(s:ints, i:int, o:int) -> ints = ints_set(s, o+i, 255);
fn flip1(s:ints, o:int) -> ints = ints_set(s, o, (ints_get(s, o, 0) & 255) ^ 1);

fn rec(s:ints, id:int, cat:int, ok:int) -> ints =
  ok == 1 ? ints_set(s, 16019 + id, 1) : ints_set(ints_set(s, cat, 0), 16019 + id, 0);

// ASCII tags
fn w_ed_name(s:ints, o:int) -> ints =
  let a = ints_set(ints_set(ints_set(ints_set(s, o, 115), o+1, 115), o+2, 104), o+3, 45) in
  let b = ints_set(ints_set(ints_set(ints_set(a, o+4, 101), o+5, 100), o+6, 50), o+7, 53) in
  ints_set(ints_set(ints_set(b, o+8, 53), o+9, 49), o+10, 57);

fn is_ed_name(s:ints, o:int) -> int =
  (ints_get(s, o, 0) & 255) == 115 && (ints_get(s, o+1, 0) & 255) == 115 &&
  (ints_get(s, o+2, 0) & 255) == 104 && (ints_get(s, o+3, 0) & 255) == 45 &&
  (ints_get(s, o+4, 0) & 255) == 101 && (ints_get(s, o+5, 0) & 255) == 100 &&
  (ints_get(s, o+6, 0) & 255) == 50 && (ints_get(s, o+7, 0) & 255) == 53 &&
  (ints_get(s, o+8, 0) & 255) == 53 && (ints_get(s, o+9, 0) & 255) == 49 &&
  (ints_get(s, o+10, 0) & 255) == 57 ? 1 : 0;

// ssh-ed25519 wire blobs (RFC 8709)
fn enc_pk_blob(s:ints, pk:int, o:int) -> ints =
  cp(u32be_put(w_ed_name(u32be_put(s, o, 11), o+4), o+15, 32), pk, o+19, 32);

fn parse_pk_blob(s:ints, b:int, blen:int, pk_out:int, r:int) -> ints =
  blen == 51 && u32be_get(s, b) == 11 && is_ed_name(s, b+4) == 1 && u32be_get(s, b+15) == 32
    ? ints_set(cp(s, b+19, pk_out, 32), r, 1) : ints_set(s, r, 0);

fn enc_sig_blob(s:ints, sig:int, o:int) -> ints =
  cp(u32be_put(w_ed_name(u32be_put(s, o, 11), o+4), o+15, 64), sig, o+19, 64);

fn parse_sig_blob(s:ints, b:int, blen:int, sig_out:int, r:int) -> ints =
  blen == 83 && u32be_get(s, b) == 11 && is_ed_name(s, b+4) == 1 && u32be_get(s, b+15) == 64
    ? ints_set(cp(s, b+19, sig_out, 64), r, 1) : ints_set(s, r, 0);

fn verify_wire(s:ints, pkb:int, pkl:int, msg:int, ml:int, sg:int, sgl:int, r:int) -> ints =
  let s0 = parse_pk_blob(s, pkb, pkl, 10020, 10001) in
  ints_get(s0, 10001, 0) != 1 ? ints_set(s0, r, 0) :
  let s1 = parse_sig_blob(s0, sg, sgl, 10060, 10002) in
  ints_get(s1, 10002, 0) != 1 ? ints_set(s1, r, 0) :
  ed25519_verify(s1, 10020, msg, ml, 10060, r);

// RFC 4252 §7 userauth signed payload (146 B)
fn build_ua(s:ints, sess:int, pkb:int, o:int) -> ints =
  let a = ints_set(cp(u32be_put(s, o, 32), sess, o+4, 32), o+36, 50) in
  let b = ints_set(ints_set(ints_set(u32be_put(a, o+37, 3), o+41, 111), o+42, 112), o+43, 115) in
  let c = u32be_put(b, o+44, 14) in
  let d = ints_set(ints_set(ints_set(ints_set(c, o+48, 115), o+49, 115), o+50, 104), o+51, 45) in
  let e = ints_set(ints_set(ints_set(ints_set(d, o+52, 99), o+53, 111), o+54, 110), o+55, 110) in
  let f = ints_set(ints_set(ints_set(ints_set(e, o+56, 101), o+57, 99), o+58, 116), o+59, 105) in
  let g = u32be_put(ints_set(ints_set(f, o+60, 111), o+61, 110), o+62, 9) in
  let h = ints_set(ints_set(ints_set(ints_set(g, o+66, 112), o+67, 117), o+68, 98), o+69, 108) in
  let i = ints_set(ints_set(ints_set(ints_set(h, o+70, 105), o+71, 99), o+72, 107), o+73, 101) in
  let j = w_ed_name(u32be_put(ints_set(ints_set(i, o+74, 121), o+75, 1), o+76, 11), o+80) in
  cp(u32be_put(j, o+91, 51), pkb, o+95, 51);

fn seed_step(s:ints, i:int, o:int) -> ints = ints_set(s, o+i, (i*17+93) & 255);
fn h_step(s:ints, i:int, o:int) -> ints = ints_set(s, o+i, (i*31+11) & 255);

// Channel Mux (RFC 4254)
// slot 0..3 at 7000 + slot*16: +0 active, +1 lid, +2 rid, +3 lwin, +4 rwin, +5 mpkt, +6 eof, +8 closed, +10 tx
fn ch_b(sl:int) -> int = 7000 + sl*16;
fn ch_find_step(s:ints, sl:int, lid:int) -> ints =
  ints_get(s, 10010, -1) != -1 ? s :
  let b = ch_b(sl) in
  (ints_get(s, b, 0) == 1 || ints_get(s, b+8, 0) == 1) && ints_get(s, b+1, -1) == lid ? ints_set(s, 10010, sl) : s;
fn ch_find(s:ints, lid:int) -> ints = iterate(ch_find_step, 4, ints_set(s, 10010, -1), lid);

fn ch_open(s:ints, lid:int, lwin:int, mpkt:int, r:int) -> ints =
  let b = ch_b(0) in
  let s0 = iterate(z_step, 16, s, b) in
  ints_set(ints_set(ints_set(ints_set(ints_set(s0, b, 1), b+1, lid), b+3, lwin), b+5, mpkt), r, 1);

fn ch_confirm(s:ints, lid:int, rid:int, rwin:int, mpkt:int, r:int) -> ints =
  let s0 = ch_find(s, lid) in
  let sl = ints_get(s0, 10010, -1) in
  sl < 0 ? ints_set(s0, r, 0) :
  let b = ch_b(sl) in
  ints_get(s0, b, 0) != 1 || ints_get(s0, b+8, 0) != 0 ? ints_set(s0, r, 0) :
  ints_set(ints_set(ints_set(ints_set(s0, b+2, rid), b+4, rwin), b+5, mpkt), r, 1);

fn ch_win_adj(s:ints, lid:int, delta:int, r:int) -> ints =
  let s0 = ch_find(s, lid) in
  let sl = ints_get(s0, 10010, -1) in
  sl < 0 ? ints_set(s0, r, 0) :
  let b = ch_b(sl) in
  ints_get(s0, b, 0) != 1 || ints_get(s0, b+8, 0) != 0 ? ints_set(s0, r, 0) :
  ints_set(ints_set(s0, b+4, ints_get(s0, b+4, 0) + delta), r, 1);

fn ch_data(s:ints, lid:int, dlen:int, r:int) -> ints =
  let s0 = ch_find(s, lid) in
  let sl = ints_get(s0, 10010, -1) in
  sl < 0 ? ints_set(s0, r, 0) :
  let b = ch_b(sl) in
  let rw = ints_get(s0, b+4, 0) in
  let mp = ints_get(s0, b+5, 0) in
  ints_get(s0, b, 0) != 1 || ints_get(s0, b+8, 0) != 0 || dlen > mp || dlen > rw ? ints_set(s0, r, 0) :
  ints_set(ints_set(ints_set(s0, b+4, rw - dlen), b+10, ints_get(s0, b+10, 0) + dlen), r, 1);

fn ch_eof(s:ints, lid:int, r:int) -> ints =
  let s0 = ch_find(s, lid) in
  let sl = ints_get(s0, 10010, -1) in
  sl < 0 ? ints_set(s0, r, 0) : ints_set(ints_set(s0, ch_b(sl)+6, 1), r, 1);

fn ch_close(s:ints, lid:int, r:int) -> ints =
  let s0 = ch_find(s, lid) in
  let sl = ints_get(s0, 10010, -1) in
  sl < 0 ? ints_set(s0, r, 0) : ints_set(ints_set(ints_set(s0, ch_b(sl)+8, 1), ch_b(sl), 0), r, 1);

// SFTP v3 codec & guards (max_pkt=65536)
fn path_scan_step(s:ints, i:int, p:int, plen:int) -> ints =
  let c0 = ints_get(s, p+i, 0) & 255 in
  let c1 = i+1 < plen ? (ints_get(s, p+i+1, 0) & 255) : 0 in
  let c2 = i+2 < plen ? (ints_get(s, p+i+2, 0) & 255) : 0 in
  let c3 = i+3 < plen ? (ints_get(s, p+i+3, 0) & 255) : 0 in
  let bad = (i == 0 && c0 == 46 && c1 == 46 && (plen == 2 || c2 == 47)) ||
            (c0 == 47 && c1 == 46 && c2 == 46 && (i+3 == plen || c3 == 47)) ? 1 : 0 in
  bad == 1 ? ints_set(s, 10011, 0) : s;

fn check_path(s:ints, p:int, plen:int) -> ints =
  plen <= 0 || plen > 4096 ? ints_set(s, 10011, 0) :
  iterate(path_scan_step, plen, ints_set(s, 10011, 1), p, plen);

fn sftp_dec_hdr(s:ints, buf:int, blen:int) -> ints =
  blen < 9 ? ints_set(s, 8500, 0) :
  let plen = u32be_get(s, buf) in
  plen < 5 || plen > 65536 || blen < 4 + plen ? ints_set(s, 8500, 0) :
  ints_set(ints_set(ints_set(ints_set(s, 8500, 1), 8501, ints_get(s, buf+4, 0) & 255), 8502, u32be_get(s, buf+5)), 8503, plen);

fn sftp_enc_iv(s:ints, o:int, pt:int, ver:int) -> ints =
  u32be_put(ints_set(u32be_put(s, o, 5), o+4, pt), o+5, ver);

fn sftp_enc_open(s:ints, o:int, id:int, p:int, pl:int, pf:int) -> ints =
  let a = u32be_put(ints_set(u32be_put(s, o, 17+pl), o+4, 3), o+5, id) in
  let b = cp(u32be_put(a, o+9, pl), p, o+13, pl) in
  u32be_put(u32be_put(b, o+13+pl, pf), o+17+pl, 0);

fn sftp_dec_open(s:ints, buf:int, blen:int) -> ints =
  let s0 = sftp_dec_hdr(s, buf, blen) in
  ints_get(s0, 8500, 0) != 1 || ints_get(s0, 8501, 0) != 3 ? ints_set(s0, 8500, 0) :
  let pl = u32be_get(s0, buf+9) in
  ints_get(s0, 8503, 0) < 17+pl ? ints_set(s0, 8500, 0) :
  let s1 = check_path(s0, buf+13, pl) in
  ints_get(s1, 10011, 0) != 1 ? ints_set(s1, 8500, 0) :
  ints_set(ints_set(s1, 8504, pl), 8505, u32be_get(s1, buf+13+pl));

fn sftp_enc_rw(s:ints, o:int, pt:int, id:int, hl:int, rlen:int) -> ints =
  let a = u32be_put(ints_set(u32be_put(s, o, 21+hl), o+4, pt), o+5, id) in
  let b = ints_set(ints_set(u32be_put(a, o+9, hl), o+13, 104), o+14, 48) in
  u32be_put(u32be_put(u32be_put(b, o+13+hl, 0), o+17+hl, 0), o+21+hl, rlen);

fn sftp_enc_close(s:ints, o:int, id:int) -> ints =
  let a = u32be_put(ints_set(u32be_put(s, o, 11), o+4, 4), o+5, id) in
  ints_set(ints_set(u32be_put(a, o+9, 2), o+13, 104), o+14, 48);

fn sftp_enc_status(s:ints, o:int, id:int, code:int) -> ints =
  let a = u32be_put(ints_set(u32be_put(s, o, 17), o+4, 101), o+5, id) in
  u32be_put(u32be_put(u32be_put(a, o+9, code), o+13, 0), o+17, 0);

// === TESTS ===
fn t_hk_pos(s:ints) -> ints =
  let s0 = ed25519_pubkey(iterate(h_step, 32, iterate(seed_step, 32, s, 6000), 6128), 6000, 6032) in
  let s1 = ed25519_sign(s0, 6000, 6032, 6128, 32, 6064) in
  let s2 = parse_pk_blob(enc_pk_blob(s1, 6032, 6200), 6200, 51, 10020, 10003) in
  let s3 = eq_bytes(s2, 6032, 10020, 32) in
  let s4 = rec(s3, 1, 16004, ints_get(s3, 10003, 0) == 1 && ints_get(s3, 16010, 0) == 1 ? 1 : 0) in
  let s5 = parse_sig_blob(enc_sig_blob(s4, 6064, 6260), 6260, 83, 10060, 10003) in
  let s6 = eq_bytes(s5, 6064, 10060, 64) in
  let s7 = rec(s6, 2, 16004, ints_get(s6, 10003, 0) == 1 && ints_get(s6, 16010, 0) == 1 ? 1 : 0) in
  let s8 = verify_wire(s7, 6200, 51, 6128, 32, 6260, 83, 16011) in
  let s9 = rec(s8, 3, 16004, ints_get(s8, 16011, 0) == 1 ? 1 : 0) in
  let s10 = ed25519_sign(build_ua(s9, 6128, 6200, 6350), 6000, 6032, 6350, 146, 6064) in
  let s11 = verify_wire(enc_sig_blob(s10, 6064, 6260), 6200, 51, 6350, 146, 6260, 83, 16011) in
  rec(s11, 4, 16004, ints_get(s11, 16011, 0) == 1 ? 1 : 0);

fn t_hk_neg(s:ints) -> ints =
  let s1 = verify_wire(flip1(s, 6128), 6200, 51, 6128, 32, 6260, 83, 16011) in
  let s2 = rec(flip1(s1, 6128), 5, 16007, ints_get(s1, 16011, 0) == 0 ? 1 : 0) in
  let s3 = verify_wire(flip1(s2, 6279), 6200, 51, 6350, 146, 6260, 83, 16011) in
  let s4 = rec(flip1(s3, 6279), 6, 16007, ints_get(s3, 16011, 0) == 0 ? 1 : 0) in
  let s5 = parse_pk_blob(u32be_put(s4, 6200, 7), 6200, 51, 10020, 16011) in
  let s6 = rec(s5, 7, 16007, ints_get(s5, 16011, 0) == 0 ? 1 : 0) in
  let s7 = parse_sig_blob(s6, 6260, 82, 10060, 16011) in
  let t1 = ints_get(s7, 16011, 0) == 0 ? 1 : 0 in
  let s8 = verify_wire(iterate(ff_step, 32, enc_pk_blob(s7, 6032, 6200), 6311), 6200, 51, 6350, 146, 6260, 83, 16011) in
  rec(s8, 8, 16007, t1 == 1 && ints_get(s8, 16011, 0) == 0 ? 1 : 0);

fn t_ch_a(s:ints) -> ints =
  let s1 = ch_open(s, 10, 65536, 16384, 16011) in
  let s2 = rec(s1, 9, 16005, ints_get(s1, 16011, 0) == 1 && ints_get(s1, 7001, 0) == 10 ? 1 : 0) in
  let s3 = ch_confirm(s2, 10, 42, 32768, 8192, 16011) in
  let s4 = rec(s3, 10, 16005, ints_get(s3, 16011, 0) == 1 && ints_get(s3, 7004, 0) == 32768 ? 1 : 0) in
  let s5 = ch_win_adj(s4, 10, 4096, 16011) in
  let s6 = rec(s5, 11, 16005, ints_get(s5, 16011, 0) == 1 && ints_get(s5, 7004, 0) == 36864 ? 1 : 0) in
  let s7 = ch_data(s6, 10, 16, 16011) in
  rec(s7, 12, 16005, ints_get(s7, 16011, 0) == 1 && ints_get(s7, 7004, 0) == 36848 && ints_get(s7, 7010, 0) == 16 ? 1 : 0);

fn t_ch_b(s:ints) -> ints =
  let s1 = ch_data(s, 10, 40000, 16011) in
  let s2 = rec(s1, 15, 16007, ints_get(s1, 16011, 0) == 0 ? 1 : 0) in
  let s3 = ch_data(s2, 10, 9000, 16011) in
  let s4 = rec(s3, 16, 16007, ints_get(s3, 16011, 0) == 0 ? 1 : 0) in
  let s5 = ch_win_adj(s4, 999, 1024, 16011) in
  let s6 = rec(s5, 17, 16007, ints_get(s5, 16011, 0) == 0 ? 1 : 0) in
  let s7 = ch_eof(s6, 10, 16011) in
  let s8 = rec(s7, 13, 16005, ints_get(s7, 16011, 0) == 1 && ints_get(s7, 7006, 0) == 1 ? 1 : 0) in
  let s9 = ch_close(s8, 10, 16011) in
  let s10 = rec(s9, 14, 16005, ints_get(s9, 16011, 0) == 1 && ints_get(s9, 7008, 0) == 1 ? 1 : 0) in
  let s11 = ch_data(s10, 10, 4, 16011) in
  rec(s11, 18, 16007, ints_get(s11, 16011, 0) == 0 ? 1 : 0);

fn w_safe(s:ints, o:int) -> ints =
  ints_set(ints_set(ints_set(ints_set(ints_set(s, o, 47), o+1, 116), o+2, 109), o+3, 112), o+4, 97);
fn w_tr_mid(s:ints, o:int) -> ints =
  ints_set(ints_set(ints_set(ints_set(ints_set(s, o, 47), o+1, 97), o+2, 47), o+3, 46), o+4, 46);
fn w_tr_lead(s:ints, o:int) -> ints =
  ints_set(ints_set(ints_set(ints_set(s, o, 46), o+1, 46), o+2, 47), o+3, 120);

fn t_sftp_a(s:ints) -> ints =
  let s1 = sftp_dec_hdr(sftp_enc_iv(s, 8000, 1, 3), 8000, 9) in
  let s2 = rec(s1, 19, 16006, ints_get(s1, 8500, 0) == 1 && ints_get(s1, 8501, 0) == 1 && ints_get(s1, 8502, 0) == 3 ? 1 : 0) in
  let s3 = sftp_dec_hdr(sftp_enc_iv(s2, 8000, 2, 3), 8000, 9) in
  let s4 = rec(s3, 20, 16006, ints_get(s3, 8500, 0) == 1 && ints_get(s3, 8501, 0) == 2 && ints_get(s3, 8502, 0) == 3 ? 1 : 0) in
  let s5 = sftp_dec_open(sftp_enc_open(w_safe(s4, 8400), 8000, 1, 8400, 5, 1), 8000, 26) in
  let s6 = rec(s5, 21, 16006, ints_get(s5, 8500, 0) == 1 && ints_get(s5, 8502, 0) == 1 && ints_get(s5, 8504, 0) == 5 ? 1 : 0) in
  let s7 = sftp_dec_hdr(sftp_enc_rw(s6, 8000, 5, 2, 2, 1024), 8000, 27) in
  let s8 = rec(s7, 22, 16006, ints_get(s7, 8500, 0) == 1 && ints_get(s7, 8501, 0) == 5 && ints_get(s7, 8502, 0) == 2 ? 1 : 0) in
  let s9 = sftp_dec_hdr(sftp_enc_rw(s8, 8000, 6, 3, 2, 10), 8000, 27) in
  rec(s9, 23, 16006, ints_get(s9, 8500, 0) == 1 && ints_get(s9, 8501, 0) == 6 && ints_get(s9, 8502, 0) == 3 ? 1 : 0);

fn t_sftp_b(s:ints) -> ints =
  let s1 = sftp_dec_hdr(sftp_enc_close(s, 8000, 4), 8000, 15) in
  let s2 = rec(s1, 24, 16006, ints_get(s1, 8500, 0) == 1 && ints_get(s1, 8501, 0) == 4 && ints_get(s1, 8502, 0) == 4 ? 1 : 0) in
  let s3 = sftp_dec_hdr(sftp_enc_status(s2, 8000, 4, 0), 8000, 21) in
  let st_ok = ints_get(s3, 8500, 0) == 1 && ints_get(s3, 8501, 0) == 101 && u32be_get(s3, 8009) == 0 ? 1 : 0 in
  let s4 = sftp_dec_hdr(u32be_put(ints_set(u32be_put(s3, 8000, 13), 8004, 103), 8005, 2), 8000, 17) in
  let dt_ok = ints_get(s4, 8500, 0) == 1 && ints_get(s4, 8501, 0) == 103 ? 1 : 0 in
  let s5 = rec(s4, 25, 16006, st_ok == 1 && dt_ok == 1 ? 1 : 0) in
  let s6 = sftp_dec_open(sftp_enc_open(w_tr_mid(s5, 8450), 8000, 5, 8450, 5, 1), 8000, 26) in
  let bm = ints_get(s6, 8500, 0) == 0 ? 1 : 0 in
  let s7 = sftp_dec_open(sftp_enc_open(w_tr_lead(s6, 8450), 8000, 6, 8450, 4, 1), 8000, 25) in
  let s8 = rec(s7, 26, 16007, bm == 1 && ints_get(s7, 8500, 0) == 0 ? 1 : 0) in
  let s9 = sftp_dec_hdr(u32be_put(s8, 8000, 65537), 8000, 65541) in
  let s10 = rec(s9, 27, 16007, ints_get(s9, 8500, 0) == 0 ? 1 : 0) in
  let s11 = sftp_dec_hdr(sftp_enc_status(s10, 8000, 4, 0), 8000, 12) in
  let tr1 = ints_get(s11, 8500, 0) == 0 ? 1 : 0 in
  let s12 = sftp_dec_hdr(u32be_put(s11, 8000, 3), 8000, 12) in
  rec(s12, 28, 16007, tr1 == 1 && ints_get(s12, 8500, 0) == 0 ? 1 : 0);

fn g_fin_step(s:ints, i:int) -> ints =
  let f = ints_get(s, 16020 + i, 0) in
  f == 1 ? ints_set(s, 16001, ints_get(s, 16001, 0) + 1) :
    ints_set(s, 16003, ints_get(s, 16003, 0) == 0 ? i + 1 : ints_get(s, 16003, 0));

fn g_fin(s:ints) -> ints =
  let s0 = iterate(g_fin_step, 28, ints_set(ints_set(ints_set(s, 16001, 0), 16002, 28), 16003, 0)) in
  ints_set(s0, 16000, ints_get(s0, 16001, 0) == 28 && ints_get(s0, 16002, 0) == 28 && ints_get(s0, 16003, 0) == 0 ? 1 : 0);

fn main(s:ints) -> ints =
  let s0 = ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s,
    16000, 0), 16001, 0), 16002, 0), 16003, 0), 16004, 1), 16005, 1), 16006, 1), 16007, 1) in
  g_fin(t_sftp_b(t_sftp_a(t_ch_b(t_ch_a(t_hk_neg(t_hk_pos(s0)))))));
