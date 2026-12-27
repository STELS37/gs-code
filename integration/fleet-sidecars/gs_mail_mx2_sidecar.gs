// Pure zero-libc gs-mail-mx2 inbound policy guard sidecar.
/// Evaluate mail MX2 relay acceptance from SPF, DKIM, rate, queue, TLS, and auth flags.
fn w32_mail_mx2_s_7_solve(spf_ok:int, dkim_ok:int, rate_ok:int, queue_depth:int, tls_ok:int, auth_err:int) -> int =
  auth_err != 0 ? 10 :
  tls_ok == 0 ? 11 :
  queue_depth > 1000 ? 12 :
  rate_ok == 0 ? 2 :
  spf_ok == 1 ? (dkim_ok == 1 ? 0 : 1) :
  3;
