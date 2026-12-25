// Pure-GS zero-libc replacement of gs_greenchat_social_content.c (batch31)
fn clamp_dim(x: int) -> int = (x < 0) ? 0 : ((x > 100000) ? 100000 : x);

// returns err_code (0 = ok, 1..17 = error)
fn check_media_err(
  sub: int, alen: int, kind: int, fid_ok: int,
  w_ok: int, w_raw: int, h_ok: int, h_raw: int,
  d_pres: int, d_ok: int, dur: int, p_pres: int, p_ok: int
) -> int =
  let w = clamp_dim(w_raw) in
  let h = clamp_dim(h_raw) in
  (sub == 1 && alen != 1) ? 1 :
  ((sub == 2 && alen != 1) ? 2 :
  ((kind != 1 && kind != 2) ? 3 :
  ((fid_ok != 1) ? 4 :
  ((w_ok != 1 || w <= 0) ? 5 :
  ((w > 16384) ? 6 :
  ((h_ok != 1 || h <= 0) ? 7 :
  ((h > 16384) ? 8 :
  ((20 * w < h || w > 20 * h) ? 9 :
  ((kind == 2 && (d_pres != 1 || d_ok != 1 || dur <= 0)) ? 10 :
  ((kind == 1 && d_pres == 1) ? 11 :
  ((p_pres == 1 && p_ok != 1) ? 12 :
  ((kind == 1 && p_pres == 1) ? 13 :
  ((sub == 1 && kind != 2) ? 14 :
  ((sub == 1 && dur > 180000) ? 15 :
  ((sub == 1 && p_pres != 1) ? 16 :
  ((sub == 2 && kind == 2 && dur > 60000) ? 17 : 0))))))))))))))));

fn check_audience(aud: int, o_ok: int, oid: int, v_ok: int, vid: int, f_ok: int, fol: int, not_blk: int) -> int =
  (o_ok == 1 && oid > 0 && v_ok == 1 && vid > 0 && (aud == 1 || aud == 2) &&
   f_ok == 1 && not_blk == 1 && (oid == vid || aud == 1 || fol == 1)) ? 1 : 0;

fn story_ttl_valid(c_ok: int, c_at: int) -> int =
  (c_ok == 1 && c_at >= 0 && c_at <= 9007199254654591) ? 1 : 0;

fn story_ttl_exp(c_ok: int, c_at: int) -> int =
  (story_ttl_valid(c_ok, c_at) == 1) ? (c_at + 86400) : 0;

fn story_ttl_active(c_ok: int, c_at: int, n_ok: int, now: int) -> int =
  (story_ttl_valid(c_ok, c_at) == 1 && n_ok == 1 && story_ttl_exp(c_ok, c_at) > now) ? 1 : 0;

fn gs_greenchat_social_content_main() -> int =
  let ok =
    ((check_media_err(1, 1, 2, 1, 1, 1080, 1, 1920, 1, 1, 30000, 1, 1) == 0) ? 1 : 0) +
    ((check_media_err(1, 1, 2, 1, 1, 1080, 1, 1920, 1, 1, 200000, 1, 1) == 15) ? 1 : 0) +
    ((check_audience(2, 1, 10, 1, 20, 1, 0, 1) == 0) ? 1 : 0) +
    ((check_audience(2, 1, 10, 1, 20, 1, 1, 1) == 1) ? 1 : 0) +
    ((story_ttl_valid(1, 1000) == 1 && story_ttl_exp(1, 1000) == 87400 && story_ttl_active(1, 1000, 1, 87399) == 1) ? 1 : 0)
  in
  (ok == 5) ? 0 : 1;
