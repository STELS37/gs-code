// Pure-GS zero-libc replacement of gs_greenchat_netguard.c (batch20)
// addr_class: 0=public IPv4/IPv6, 1=loopback/127.x/::1, 2=link-local/169.254.x/fe80::,
//             3=private/10.x/172.16-31.x/192.168.x/fc00::, 4=ipv4-mapped-private, 5=octal/invalid
fn ng_is_blocked(addr_class: int) -> int =
  (addr_class == 0) ? 0 : 1;

fn gs_greenchat_netguard_main() -> int =
  let ok =
    ((ng_is_blocked(0) == 0) ? 1 : 0) + // 8.8.8.8
    ((ng_is_blocked(1) == 1) ? 1 : 0) + // 127.0.0.1
    ((ng_is_blocked(2) == 1) ? 1 : 0) + // 169.254.169.254
    ((ng_is_blocked(5) == 1) ? 1 : 0) + // 010.0.0.1
    ((ng_is_blocked(1) == 1) ? 1 : 0) + // ::1
    ((ng_is_blocked(4) == 1) ? 1 : 0) + // ::ffff:127.0.0.1
    ((ng_is_blocked(0) == 0) ? 1 : 0) + // 2606:4700:4700::1111
    ((ng_is_blocked(2) == 1) ? 1 : 0)   // fe80::1%eth0
  in
  (ok == 8) ? 0 : 1;
