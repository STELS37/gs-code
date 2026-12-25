// Pure-GS zero-libc replacement of gs_greenchat_conference_auth.c (batch34)
// host_tag: 1=localhost, 2=*.localhost, 3=[::1], 4=127.x.y.z (dots=2, digs 1..3), 0=other
fn is_loopback(host_tag: int) -> int =
  (host_tag >= 1 && host_tag <= 4) ? 1 : 0;

fn check_url(valid: int, kind: int, proto: int, creds: int, host_tag: int) -> int =
  let lp = is_loopback(host_tag) in
  (valid == 1 && creds == 0 && (
    (kind == 0) ? (proto == 1 || (proto == 2 && lp == 1)) :
                  (proto == 3 || (proto == 4 && lp == 1))
  )) ? 1 : 0;

fn check_ttl_code(fok: int, nok: int, tok: int, raw: int) -> int =
  let ttl = (raw < 30) ? 30 : raw in
  (fok != 1) ? 1 :
  ((nok != 1) ? 2 :
  ((tok != 1) ? 3 :
  ((ttl > 900) ? 4 : 0)));

fn gs_greenchat_conference_auth_main() -> int =
  let ok =
    ((is_loopback(1) == 1) ? 1 : 0) +
    ((is_loopback(2) == 1) ? 1 : 0) +
    ((is_loopback(3) == 1) ? 1 : 0) +
    ((is_loopback(4) == 1) ? 1 : 0) +
    ((is_loopback(0) == 0) ? 1 : 0) +
    ((check_url(1, 0, 2, 0, 4) == 1) ? 1 : 0) +
    ((check_url(1, 0, 2, 0, 0) == 0) ? 1 : 0) +
    ((check_ttl_code(1, 1, 1, 120) == 0) ? 1 : 0) +
    ((check_ttl_code(1, 1, 1, 901) == 4) ? 1 : 0)
  in
  (ok == 9) ? 0 : 1;
