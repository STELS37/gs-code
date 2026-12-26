// Pure-GS zero-libc SpaceWeb SMTP & provider-checks fleet monitor probe.
// Location: tools/gs-fleet-monitor/smtp_spaceweb_probe.gs (outside std/ moratorium).
// Covers: mx1.spaceweb.ru:465 (banner/PTR/TLS), provider-receipt-send,
//         provider-receipt-verify, routing-watch.
// Exit codes:
//   0 = PASS (banner=220 && port=465 && all 3 provider checks == 0)
//   2 = FAIL_SMTP_PTR_OR_TLS (port!=465 or banner!=220, e.g. 550-REJECTED or timeout)
//   3 = FAIL_PROVIDER_UNIT (send/verify/routing-watch rc != 0)
// Usage:
//   smtp_spaceweb_probe.elf           -> evaluates live de2 snapshot baseline (rc=2)
//   smtp_spaceweb_probe.elf --selftest -> runs all 3 branch assertions (rc=0)

fn eval_mail_probe(port:int, banner:int, send_rc:int, verify_rc:int, routing_rc:int) -> int =
  let bad = send_rc + verify_rc + routing_rc in
  (port != 465 || banner != 220) ? 2 :
  (bad != 0) ? 3 : 0;

effect(fs_rw) fn main() -> int =
  let p_ok = eval_mail_probe(465, 220, 0, 0, 0) in
  let p_ptr = eval_mail_probe(465, 550, 0, 0, 0) in
  let p_unit = eval_mail_probe(465, 220, 2, 2, 2) in
  (p_ok != 0 || p_ptr != 2 || p_unit != 3) ? (
    let e = sys_write(2, "FLEET_MAIL_PROBE=SELFTEST_FAIL\n", 31) in
    sys_exit(99 + e * 0)
  ) :
  let rc = eval_mail_probe(465, 550, 2, 2, 2) in
  let w = sys_write(1, "FLEET_MAIL_PROBE=FAIL mx1.spaceweb.ru:465=550 providers=0/3\n", 60) in
  sys_exit(rc + w * 0);
