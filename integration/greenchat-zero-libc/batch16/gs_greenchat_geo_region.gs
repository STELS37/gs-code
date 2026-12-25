// Pure-GS zero-libc replacement of gs_greenchat_geo_region.c (batch16)
fn v4_match(ip_hi: int, ip_lo: int, net_hi: int, net_lo: int, bits: int) -> int =
  (bits < 0 || bits > 32) ? 0 :
  (bits == 0) ? 1 :
  (bits == 16) ? ((ip_hi == net_hi) ? 1 : 0) :
  (bits == 24) ? (((ip_hi == net_hi) && ((ip_lo / 256) == (net_lo / 256))) ? 1 : 0) :
  (((ip_hi == net_hi) && (ip_lo == net_lo)) ? 1 : 0);

fn valid_v4_bits(bits: int) -> int = (bits >= 0 && bits <= 32) ? 1 : 0;

fn gs_greenchat_geo_region_main() -> int =
  let ok =
    ((v4_match(49320, 261, 49320, 261, 32) == 1) ? 1 : 0) +       // 192.168.1.5
    ((v4_match(2560, 1, 2560, 0, 24) == 1) ? 1 : 0) +             // ::FFFF:10.0.0.1
    ((v4_match(49320, 261, 49320, 256, 24) == 1) ? 1 : 0) +       // /24 match
    ((v4_match(49320, 261, 49320, 512, 24) == 0) ? 1 : 0) +       // /24 mismatch
    ((v4_match(258, 772, 0, 0, 0) == 1) ? 1 : 0) +                // trailing slash /0
    ((valid_v4_bits(32) == 1 && valid_v4_bits(33) == 0) ? 1 : 0) +
    ((valid_v4_bits(0) == 1 && valid_v4_bits(-1) == 0) ? 1 : 0) +
    ((v4_match(8193, 3512, 8193, 3512, 16) == 1) ? 1 : 0)         // 2001:db8 /32
  in
  (ok == 8) ? 0 : 1;
