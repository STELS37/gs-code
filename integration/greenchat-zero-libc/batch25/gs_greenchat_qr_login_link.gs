// Pure-GS zero-libc replacement of gs_greenchat_qr_login_link.c (batch25)
// pfx_tag: 0=none, 1=verified(len 48), 2=deep(len 20), 3=legacy(http/https+#/auth/qr/)
fn parse_qr_kind(mode: int, len: int, pfx_tag: int, has_hex96: int, trailing_ok: int) -> int =
  (mode == 0 && len == 96 && has_hex96 != 0) ? 1 :
  ((len == 144 && pfx_tag == 1 && has_hex96 != 0) ? 2 :
  ((mode == 1) ? 0 :
  (((len == 116 || (len == 117 && trailing_ok != 0)) && pfx_tag == 2 && has_hex96 != 0) ? 3 :
  ((pfx_tag == 3 && has_hex96 != 0 && trailing_ok != 0) ? 4 : 0))));

fn gs_greenchat_qr_login_link_main() -> int =
  let ok =
    ((parse_qr_kind(0, 96, 0, 1, 0) == 1) ? 1 : 0) +
    ((parse_qr_kind(1, 96, 0, 1, 0) == 0) ? 1 : 0) +
    ((parse_qr_kind(0, 38, 0, 0, 0) == 0) ? 1 : 0) +
    ((parse_qr_kind(0, 144, 1, 1, 0) == 2) ? 1 : 0) +
    ((parse_qr_kind(0, 116, 2, 1, 0) == 3) ? 1 : 0) +
    ((parse_qr_kind(0, 130, 3, 1, 1) == 4) ? 1 : 0)
  in
  (ok == 6) ? 0 : 1;
