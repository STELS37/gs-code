// Pure-GS RFC 5802 / RFC 7677 SCRAM-SHA-256 Engine (ABI v1)
// Reuses std/sha256, std/hmac, std/pbkdf2, std/base64 (NO duplicated crypto!).
// All `ints`-returning `let` bindings are strictly single-use (parameter-passing
// after mutation) so PBKDF2 / HMAC / SHA-256 execute exactly ONCE each.
//
// Region layout (8192 i32 words minimum):
//   s[0..2047]    : std/sha256 + std/hmac scratch (s[96..127]=digest, s[192..194]=ok/err/len)
//   s[2048..2303] : password bytes (max 256B)
//   s[2304..2559] : salt bytes (max 256B)
//   s[2560..2591] : SaltedPassword (32B)
//   s[2592..2623] : ClientKey (32B)
//   s[2624..2655] : StoredKey (32B)
//   s[2656..2687] : ServerKey (32B)
//   s[2688..2719] : ClientSignature (32B)
//   s[2720..2751] : ClientProof (32B)
//   s[2752..2783] : ServerSignature (32B)
//   s[2784..2815] : Decoded server-final signature (32B)
//   s[2816..2847] : "Client Key" / "Server Key" label (10B)
//   s[2848..3487] : AuthMessage (max 640B)
//   s[3488..4095] : std/pbkdf2 scratch
//   s[4096..8191] : caller protocol buffers
import std/binary
import std/sha256
import std/hmac
import std/pbkdf2
import std/base64
import "./pg_wire_proto.gs"

fn pg_b64_enc_triple_at(s:ints, k:int, src:int, dst:int) -> ints =
  let b0 = ints_get(s, src + k * 3, 0) & 255 in
  let b1 = ints_get(s, src + k * 3 + 1, 0) & 255 in
  let b2 = ints_get(s, src + k * 3 + 2, 0) & 255 in
  let o = dst + k * 4 in
  let c0 = std_base64_enc_char(b0 / 4, 0) in
  let c1 = std_base64_enc_char((b0 % 4) * 16 + b1 / 16, 0) in
  let c2 = std_base64_enc_char((b1 % 16) * 4 + b2 / 64, 0) in
  let c3 = std_base64_enc_char(b2 % 64, 0) in
  ints_set(ints_set(ints_set(ints_set(s, o, c0), o + 1, c1), o + 2, c2), o + 3, c3);

fn pg_b64_enc_tail(s:ints, bi:int, bo:int, rem:int, out_len:int, meta:int) -> ints =
  rem == 0 ? pg_ok(s, meta, out_len, out_len) :
  let b0 = ints_get(s, bi, 0) & 255 in
  rem == 1 ?
    pg_ok(ints_set(ints_set(ints_set(ints_set(s,
      bo, std_base64_enc_char(b0 / 4, 0)),
      bo + 1, std_base64_enc_char((b0 % 4) * 16, 0)),
      bo + 2, 61), bo + 3, 61), meta, out_len, out_len) :
  let b1 = ints_get(s, bi + 1, 0) & 255 in
    pg_ok(ints_set(ints_set(ints_set(ints_set(s,
      bo, std_base64_enc_char(b0 / 4, 0)),
      bo + 1, std_base64_enc_char((b0 % 4) * 16 + b1 / 16, 0)),
      bo + 2, std_base64_enc_char((b1 % 16) * 4, 0)),
      bo + 3, 61), meta, out_len, out_len);

fn pg_b64_encode_at(s:ints, src:int, in_len:int, dst:int, max_out:int, meta:int) -> ints =
  let out_len = std_base64_enc_len(in_len, 1) in
  (in_len < 0 || out_len > max_out) ? pg_fail(s, meta, 1) :
  let triples = in_len / 3 in
  let rem = in_len % 3 in
  pg_b64_enc_tail(
    triples == 0 ? s : iterate(pg_b64_enc_triple_at, triples, s, src, dst),
    src + triples * 3, dst + triples * 4, rem, out_len, meta);

fn pg_b64_dec_quad_at(s:ints, k:int, src:int, dst:int, meta:int) -> ints =
  ints_get(s, meta + 1, 0) != 0 ? s :
  let i = src + k * 4 in
  let o = dst + k * 3 in
  let d0 = std_base64_dec_char(ints_get(s, i, 0), 0) in
  let d1 = std_base64_dec_char(ints_get(s, i + 1, 0), 0) in
  let d2 = std_base64_dec_char(ints_get(s, i + 2, 0), 0) in
  let d3 = std_base64_dec_char(ints_get(s, i + 3, 0), 0) in
  (d0 < 0 || d1 < 0 || d2 < 0 || d3 < 0) ? ints_set(s, meta + 1, 3) :
  ints_set(ints_set(ints_set(s,
    o, d0 * 4 + d1 / 16),
    o + 1, (d1 % 16) * 16 + d2 / 4),
    o + 2, (d2 % 4) * 64 + d3);

fn pg_b64_dec_tail(s:ints, bi:int, bo:int, rem:int, out_len:int, meta:int) -> ints =
  ints_get(s, meta + 1, 0) != 0 ? pg_fail(s, meta, 3) :
  rem == 0 ? pg_ok(s, meta, out_len, out_len) :
  let d0 = std_base64_dec_char(ints_get(s, bi, 0), 0) in
  let d1 = std_base64_dec_char(ints_get(s, bi + 1, 0), 0) in
  (d0 < 0 || d1 < 0) ? pg_fail(s, meta, 3) :
  rem == 2 ? (
    std_base64_canonical_pad2_ok(d1) == 0 ? pg_fail(s, meta, 4) :
    pg_ok(ints_set(s, bo, d0 * 4 + d1 / 16), meta, out_len, out_len)
  ) : (
    let d2 = std_base64_dec_char(ints_get(s, bi + 2, 0), 0) in
    d2 < 0 ? pg_fail(s, meta, 3) :
    std_base64_canonical_pad1_ok(d2) == 0 ? pg_fail(s, meta, 4) :
    pg_ok(ints_set(ints_set(s, bo, d0 * 4 + d1 / 16), bo + 1, (d1 % 16) * 16 + d2 / 4), meta, out_len, out_len)
  );

fn pg_b64_dec_iter(s:ints, quads:int, src:int, dst:int, bi:int, bo:int, rem:int, out_len:int, meta:int) -> ints =
  pg_b64_dec_tail(
    quads == 0 ? s : iterate(pg_b64_dec_quad_at, quads, s, src, dst, meta),
    bi, bo, rem, out_len, meta);

fn pg_b64_decode_at(s:ints, src:int, in_len:int, dst:int, max_out:int, meta:int) -> ints =
  (in_len < 0 || (in_len % 4) != 0) ? pg_fail(s, meta, 4) :
  in_len == 0 ? pg_ok(s, meta, 0, 0) :
  let c1 = ints_get(s, src + in_len - 1, 0) in
  let c2 = ints_get(s, src + in_len - 2, 0) in
  let pad = c1 == 61 ? (c2 == 61 ? 2 : 1) : 0 in
  let out_len = (in_len / 4) * 3 - pad in
  out_len > max_out ? pg_fail(s, meta, 1) :
  let eff_len = in_len - pad in
  let quads = eff_len / 4 in
  let rem = eff_len % 4 in
  pg_b64_dec_iter(ints_set(s, meta + 1, 0), quads, src, dst, src + quads * 4, dst + quads * 3, rem, out_len, meta);

fn pg_scram_write_client_key_label(s:ints) -> ints =
  ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s,
    2816, 67), 2817, 108), 2818, 105), 2819, 101), 2820, 110),
    2821, 116), 2822, 32), 2823, 75), 2824, 101), 2825, 121);

fn pg_scram_write_server_key_label(s:ints) -> ints =
  ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s,
    2816, 83), 2817, 101), 2818, 114), 2819, 118), 2820, 101),
    2821, 114), 2822, 32), 2823, 75), 2824, 101), 2825, 121);

fn pg_scram_xor32_step(s:ints, i:int, a:int, b:int, dst:int) -> ints =
  ints_set(s, dst + i, u32_xor(u32(ints_get(s, a + i, 0)), u32(ints_get(s, b + i, 0))) & 255);

fn pg_scram_esc_user_step(st:ints, i:int, user_off:int, meta:int) -> ints =
  let cur = ints_get(st, meta + 3, 0) in
  let ch = pg_get_u8(st, user_off + i) in
  ch == 61 ? ints_set(ints_set(ints_set(ints_set(st, cur, 61), cur + 1, 51), cur + 2, 68), meta + 3, cur + 3) :
  ch == 44 ? ints_set(ints_set(ints_set(ints_set(st, cur, 61), cur + 1, 50), cur + 2, 67), meta + 3, cur + 3) :
  ints_set(ints_set(st, cur, ch), meta + 3, cur + 1);

fn pg_scram_cf_finish(s:ints, cnonce_off:int, cnonce_len:int, out:int, meta:int) -> ints =
  let p = ints_get(s, meta + 3, 0) in
  let total = (p + 3 + cnonce_len) - out in
  ints_set(ints_set(
    pg_ok(
      pg_copy_bytes(ints_set(ints_set(ints_set(s, p, 44), p + 1, 114), p + 2, 61), cnonce_off, p + 3, cnonce_len),
      meta, total, total),
    meta + 4, out + 3), meta + 5, total - 3);

fn pg_scram_build_client_first(s:ints, user_off:int, user_len:int, cnonce_off:int, cnonce_len:int, out:int, max_len:int, meta:int) -> ints =
  (user_len <= 0 || cnonce_len <= 0 || out < 0 || 7 + user_len * 3 + 3 + cnonce_len > max_len) ?
    pg_fail(s, meta, 1) :
  pg_scram_cf_finish(
    iterate(pg_scram_esc_user_step, user_len,
      ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s,
        out, 110), out + 1, 44), out + 2, 44), out + 3, 110), out + 4, 61), meta + 3, out + 5),
      user_off, meta),
    cnonce_off, cnonce_len, out, meta);

fn pg_find_byte_step(pos:int, i:int, s:ints, start:int, target:int) -> int =
  pos >= 0 ? pos : (pg_get_u8(s, start + i) == target ? (start + i) : -1);

fn pg_find_byte(s:ints, start:int, limit:int, target:int) -> int =
  (start < 0 || limit <= start || limit > ints_len(s)) ? -1 :
  iterate(pg_find_byte_step, limit - start, -1, s, start, target);

fn pg_parse_uint_step(acc:int, i:int, s:ints, start:int) -> int =
  acc < 0 ? -1 :
  let ch = pg_get_u8(s, start + i) in
  (ch < 48 || ch > 57) ? -1 :
  let next = acc * 10 + (ch - 48) in
  next > 1000000 ? -1 : next;

fn pg_scram_sf_after_b64(s:ints, iters:int, rn_off:int, rn_len:int, meta:int) -> ints =
  ints_get(s, meta, 0) != 1 ? s :
  let salt_len = ints_get(s, meta + 2, 0) in
  salt_len <= 0 ? pg_fail(s, meta, 4) :
  ints_set(ints_set(pg_ok(s, meta, salt_len, iters), meta + 4, rn_off), meta + 5, rn_len);

fn pg_scram_parse_server_first(s:ints, sf_off:int, sf_len:int, cnonce_off:int, cnonce_len:int, meta:int) -> ints =
  let limit = sf_off + sf_len in
  (sf_len < 10 || cnonce_len <= 0 || sf_off < 0 || limit > ints_len(s)) ? pg_fail(s, meta, 2) :
  (pg_get_u8(s, sf_off) != 114 || pg_get_u8(s, sf_off + 1) != 61) ? pg_fail(s, meta, 3) :
  let c1 = pg_find_byte(s, sf_off + 2, limit, 44) in
  c1 < 0 ? pg_fail(s, meta, 2) :
  let rn_off = sf_off + 2 in
  let rn_len = c1 - rn_off in
  (rn_len < cnonce_len || pg_bytes_eq(s, rn_off, cnonce_off, cnonce_len) != 1) ? pg_fail(s, meta, 6) :
  (c1 + 3 >= limit || pg_get_u8(s, c1 + 1) != 115 || pg_get_u8(s, c1 + 2) != 61) ? pg_fail(s, meta, 3) :
  let c2 = pg_find_byte(s, c1 + 3, limit, 44) in
  c2 < 0 ? pg_fail(s, meta, 2) :
  let s_off = c1 + 3 in
  let s_len = c2 - s_off in
  (c2 + 3 >= limit || pg_get_u8(s, c2 + 1) != 105 || pg_get_u8(s, c2 + 2) != 61) ? pg_fail(s, meta, 3) :
  let i_off = c2 + 3 in
  let i_len = limit - i_off in
  let iters = i_len > 0 ? iterate(pg_parse_uint_step, i_len, 0, s, i_off) : -1 in
  iters < 1 ? pg_fail(s, meta, 4) :
  pg_scram_sf_after_b64(pg_b64_decode_at(s, s_off, s_len, 2304, 256, meta), iters, rn_off, rn_len, meta);

// ---- Helper guards ensuring every crypto call executes EXACTLY ONCE ----
fn pg_scram_after_pbkdf2(s:ints, cfwop_len:int, auth_len:int, meta:int) -> ints =
  ints_get(s, 192, 0) != 1 ? pg_fail(s, meta, 4) :
  ints_set(ints_set(ints_set(s, meta, 1), meta + 17, cfwop_len), meta + 18, auth_len);

fn pg_scram_copy_digest(s:ints, dst:int, meta:int) -> ints =
  ints_get(s, 192, 0) != 1 ? pg_fail(s, meta, 4) :
  pg_copy_bytes(s, 96, dst, 32);

fn pg_scram_step_auth_and_salted(s:ints, out:int, meta:int) -> ints =
  let pw_len = ints_get(s, meta + 8, 0) in
  let salt_len = ints_get(s, meta + 9, 0) in
  let iters = ints_get(s, meta + 10, 0) in
  let bare_off = ints_get(s, meta + 11, 0) in
  let bare_len = ints_get(s, meta + 12, 0) in
  let sf_off = ints_get(s, meta + 13, 0) in
  let sf_len = ints_get(s, meta + 14, 0) in
  let rn_off = ints_get(s, meta + 15, 0) in
  let rn_len = ints_get(s, meta + 16, 0) in
  let cfwop_len = 9 + rn_len in
  let auth_len = bare_len + 1 + sf_len + 1 + cfwop_len in
  pg_scram_after_pbkdf2(
    std_pbkdf2_sha256_run(
      pg_copy_bytes(
        ints_set(
          pg_copy_bytes(
            ints_set(
              pg_copy_bytes(
                pg_copy_bytes(
                  ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s,
                    out, 99), out + 1, 61), out + 2, 98), out + 3, 105), out + 4, 119),
                    out + 5, 115), out + 6, 44), out + 7, 114), out + 8, 61),
                  rn_off, out + 9, rn_len),
                bare_off, 2848, bare_len),
              2848 + bare_len, 44),
            sf_off, 2848 + bare_len + 1, sf_len),
          2848 + bare_len + 1 + sf_len, 44),
        out, 2848 + bare_len + 1 + sf_len + 1, cfwop_len),
      2048, pw_len, 2304, salt_len, iters, 2560, 32),
    cfwop_len, auth_len, meta);

fn pg_scram_step_client_proof(s:ints, auth_len:int, meta:int) -> ints =
  let s_ck = pg_scram_copy_digest(std_hmac_sha256_run(pg_scram_write_client_key_label(s), 2560, 32, 2816, 10), 2592, meta) in
  let s_sk = pg_scram_copy_digest(std_sha256_digest_bytes_run(s_ck, 2592, 32), 2624, meta) in
  let s_cs = pg_scram_copy_digest(std_hmac_sha256_run(s_sk, 2624, 32, 2848, auth_len), 2688, meta) in
  iterate(pg_scram_xor32_step, 32, s_cs, 2592, 2688, 2720);

fn pg_scram_step_server_sig(s:ints, auth_len:int, meta:int) -> ints =
  let s_sv = pg_scram_copy_digest(std_hmac_sha256_run(pg_scram_write_server_key_label(s), 2560, 32, 2816, 10), 2656, meta) in
  pg_scram_copy_digest(std_hmac_sha256_run(s_sv, 2656, 32, 2848, auth_len), 2752, meta);

fn pg_scram_step_encode_proof(s:ints, out:int, cfwop_len:int, meta:int) -> ints =
  let p_off = out + cfwop_len in
  let dst = p_off + 3 in
  let b30 = ints_get(s, 2750, 0) & 255 in
  let b31 = ints_get(s, 2751, 0) & 255 in
  let tot = cfwop_len + 47 in
  pg_ok(
    ints_set(
      ints_set(
        ints_set(
          ints_set(
            iterate(pg_b64_enc_triple_at, 10,
              ints_set(ints_set(ints_set(s, p_off, 44), p_off + 1, 112), p_off + 2, 61),
              2720, dst),
            p_off + 43, std_base64_enc_char(b30 / 4, 0)),
          p_off + 44, std_base64_enc_char((b30 % 4) * 16 + b31 / 16, 0)),
        p_off + 45, std_base64_enc_char((b31 % 16) * 4, 0)),
      p_off + 46, 61),
    meta, tot, tot);

fn pg_scram_final_s4(s:ints, out:int, cfwop_len:int, meta:int) -> ints =
  (ints_get(s, meta, 0) == 0 && ints_get(s, meta + 1, 0) == 4) ? s :
  pg_scram_step_encode_proof(s, out, cfwop_len, meta);

fn pg_scram_final_s3(s:ints, out:int, cfwop_len:int, auth_len:int, meta:int) -> ints =
  (ints_get(s, meta, 0) == 0 && ints_get(s, meta + 1, 0) == 4) ? s :
  pg_scram_final_s4(pg_scram_step_server_sig(s, auth_len, meta), out, cfwop_len, meta);

fn pg_scram_final_s2(s:ints, out:int, cfwop_len:int, auth_len:int, meta:int) -> ints =
  (ints_get(s, meta, 0) == 0 && ints_get(s, meta + 1, 0) == 4) ? s :
  pg_scram_final_s3(pg_scram_step_client_proof(s, auth_len, meta), out, cfwop_len, auth_len, meta);

fn pg_scram_compute_final(s:ints, out:int, max_out:int, meta:int) -> ints =
  let cfwop_len = 9 + ints_get(s, meta + 16, 0) in
  let auth_len = ints_get(s, meta + 12, 0) + 1 + ints_get(s, meta + 14, 0) + 1 + cfwop_len in
  (auth_len > 640 || cfwop_len + 47 > max_out || ints_get(s, meta + 8, 0) <= 0 ||
   ints_get(s, meta + 9, 0) <= 0 || ints_get(s, meta + 10, 0) < 1) ? pg_fail(s, meta, 1) :
  pg_scram_final_s2(pg_scram_step_auth_and_salted(s, out, meta), out, cfwop_len, auth_len, meta);

fn pg_scram_sf_verify_after(s:ints, expected_sig_off:int, meta:int) -> ints =
  ints_get(s, meta, 0) != 1 ? s :
  ints_get(s, meta + 2, 0) != 32 ? pg_fail(s, meta, 4) :
  std_hmac_ct_eq_32(s, 2784, expected_sig_off) == 1 ?
    pg_ok(s, meta, 32, 1) : pg_fail(s, meta, 6);

fn pg_scram_verify_server_final(s:ints, sf_off:int, sf_len:int, expected_sig_off:int, meta:int) -> ints =
  (sf_len < 46 || sf_off < 0 || sf_off + sf_len > ints_len(s)) ? pg_fail(s, meta, 2) :
  (pg_get_u8(s, sf_off) != 118 || pg_get_u8(s, sf_off + 1) != 61) ? pg_fail(s, meta, 3) :
  sf_len - 2 != 44 ? pg_fail(s, meta, 4) :
  pg_scram_sf_verify_after(pg_b64_decode_at(s, sf_off + 2, 44, 2784, 32, meta), expected_sig_off, meta);
