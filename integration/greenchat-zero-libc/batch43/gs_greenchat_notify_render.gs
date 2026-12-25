// Pure-GS zero-libc replacement of gs_greenchat_notify_render.c (batch43)
fn nr_norm_mode(code: int) -> int =
  (code == 1 || code == 2 || code == 3) ? code : 1;

fn nr_norm_stored_mode(code: int) -> int =
  (code == 4) ? 1 : ((code == 1 || code == 2 || code == 3) ? code : 3);

fn check_render_hidden() -> int =
  let hidden = 1 in
  let has_t = 1 in
  let has_b = 1 in
  let has_cid = 1 in
  let kind = 1 in
  let eff = (hidden == 1) ? 3 : nr_norm_mode(1) in
  let is_call = (kind == 1) ? 1 : 0 in
  let use_t = (eff != 3 && has_t == 1) ? 1 : 0 in
  let use_b = (eff == 1 && has_b == 1) ? 1 : 0 in
  let gbody = (kind >= 1 && kind <= 4) ? kind : 0 in
  let has_tag = (is_call == 0 && has_cid == 1) ? 1 : 0 in
  (eff == 3 && use_t == 0 && use_b == 0 && gbody == 1 && is_call == 1 && has_tag == 0) ? 1 : 0;

fn gs_greenchat_notify_render_main() -> int =
  let ok =
    ((nr_norm_mode(0) == 1) ? 1 : 0) +
    ((nr_norm_mode(2) == 2) ? 1 : 0) +
    ((nr_norm_stored_mode(0) == 3) ? 1 : 0) +
    ((nr_norm_stored_mode(4) == 1) ? 1 : 0) +
    check_render_hidden()
  in
  (ok == 5) ? 0 : 1;
