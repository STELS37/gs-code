// Pure-GS zero-libc TLS 1.3 CertificateVerify & X.509 signature-policy verifier (ABI v1).
// Mirrors the fail-closed algorithm-matching and framing contracts in gs_https_fetch.elf.

fn cv_scheme_to_sig(scheme:int) -> int =
  scheme == 2055 ? 1 : (
  scheme == 1027 ? 2 : (
  scheme == 2052 ? 4 : (
  scheme == 2053 ? 5 : (
  scheme == 2054 ? 6 : 0))));

fn cv_sig_required_pub(sig_alg:int) -> int =
  sig_alg == 1 ? 1 : (
  sig_alg == 2 ? 2 : (
  sig_alg == 3 ? 2 : (
  sig_alg >= 4 ? (sig_alg <= 9 ? 3 : 0) : 0)));

fn cv_sig_matches_pub(sig_alg:int, pub_alg:int) -> int =
  cv_sig_required_pub(sig_alg) == 0 ? 0 : (cv_sig_required_pub(sig_alg) == pub_alg ? 1 : 0);

fn cv_len_ok(sig_alg:int, sig_len:int) -> int =
  sig_alg == 1 ? (sig_len == 64 ? 1 : 0) : (
  sig_alg == 2 ? (sig_len >= 64 ? (sig_len <= 72 ? 1 : 0) : 0) : (
  sig_alg >= 4 ? (sig_alg <= 6 ? (sig_len >= 64 ? (sig_len <= 512 ? 1 : 0) : 0) : 0) : 0));

fn cv_check_policy(msg_type:int, body_len:int, scheme:int, sig_len:int, leaf_pub_alg:int) -> int =
  msg_type != 15 ? 0 : (
  body_len != sig_len + 4 ? 0 : (
  cv_sig_matches_pub(cv_scheme_to_sig(scheme), leaf_pub_alg) == 0 ? 0 :
  cv_len_ok(cv_scheme_to_sig(scheme), sig_len)));

fn app_main(tag:int) -> int =
  cv_check_policy(15, 68, 2055, 64, 1)
  + cv_check_policy(15, 75, 1027, 71, 2)
  + cv_check_policy(15, 260, 2052, 256, 3)
  + (1 - cv_check_policy(15, 68, 1027, 64, 1))
  + (1 - cv_check_policy(15, 260, 2055, 256, 3))
  + (1 - cv_check_policy(15, 68, 2055, 63, 1))
  + (1 - cv_check_policy(11, 68, 2055, 64, 1))
  + (1 - cv_check_policy(15, 68, 1283, 64, 2))
  + cv_sig_matches_pub(7, 3)
  + (1 - cv_sig_matches_pub(7, 1))
  + (tag - tag);
