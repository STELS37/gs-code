import std/tls_record_hdr
import std/vlan_8021q_hdr

// Arena v2 expansion (965_tlsrec_vlan_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  tls_rec_hdr_len() + vlan_tpid_dot1q() + a + b;
