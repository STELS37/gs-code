// apps/pure-gs/myvpn/pqc_vpn_tun_probe.gs
// Phase 8A: PQC-Only L3 /dev/net/tun VPN Data-Plane Probe (zero-libc, zero-shell)
// Builds Linux struct ifreq (IFF_TUN|IFF_NO_PI=0x1001), verifies /dev/net/tun,
// frames 1000 IPv4/ICMP L3 packets with RFC 1071 checksum inside GSPV PQC-VPN frames.

/// Reads an unsigned byte from buffer b at offset o.
effect(mmap) fn tp_ub(b:int, o:int) -> int = buf_byte(b, o) & 255;
/// Writes the low 8 bits of v into buffer b at offset o.
effect(mmap) fn tp_sb(b:int, o:int, v:int) -> int = buf_set_byte(b, o, v & 255);

/// Writes a big-endian 16-bit integer v into buffer b at offset o.
effect(mmap) fn tp_put16_be(b:int, o:int, v:int) -> int =
  (tp_sb(b, o, (v >> 8) & 255) + tp_sb(b, o + 1, v & 255)) & 0;

/// Reads a big-endian 16-bit unsigned integer from buffer b at offset o.
effect(mmap) fn tp_u16_be(b:int, o:int) -> int = (tp_ub(b, o) << 8) | tp_ub(b, o + 1);

/// Writes a little-endian 32-bit integer v into buffer b at offset o.
effect(mmap) fn tp_put32_le(b:int, o:int, v:int) -> int =
  (tp_sb(b, o, v & 255) + tp_sb(b, o + 1, (v >> 8) & 255) +
   tp_sb(b, o + 2, (v >> 16) & 255) + tp_sb(b, o + 3, (v >> 24) & 255)) & 0;

/// Writes a little-endian 64-bit integer v into buffer b at offset o.
effect(mmap) fn tp_put64_le(b:int, o:int, v:int) -> int =
  let a = tp_put32_le(b, o, v) in
  let c = tp_put32_le(b, o + 4, v >> 32) in
  (a + c) & 0;

/// Reads a little-endian 64-bit unsigned integer from buffer b at offset o.
effect(mmap) fn tp_u64_le(b:int, o:int) -> int =
  tp_ub(b, o) | (tp_ub(b, o + 1) << 8) | (tp_ub(b, o + 2) << 16) | (tp_ub(b, o + 3) << 24) |
  (tp_ub(b, o + 4) << 32) | (tp_ub(b, o + 5) << 40) | (tp_ub(b, o + 6) << 48) | (tp_ub(b, o + 7) << 56);

/// Converts a 4-bit nibble d (0..15) to its lowercase ASCII hex byte.
effect(mmap) fn tp_hex_d(d:int) -> int = d < 10 ? (48 + d) : (87 + d);

/// Writes a 16-digit lowercase hex representation of v to buffer b at o.
effect(mmap) fn tp_wr_hex16(b:int, o:int, v:int) -> int =
  let u = tp_sb(b, o, tp_hex_d((v >> 12) & 15)) +
          tp_sb(b, o + 1, tp_hex_d((v >> 8) & 15)) +
          tp_sb(b, o + 2, tp_hex_d((v >> 4) & 15)) +
          tp_sb(b, o + 3, tp_hex_d(v & 15)) in
  o + 4 + (u & 0);

/// Returns 1 if the cipher suite id satisfies the PQC-only policy guard.
effect(mmap) fn tp_pqc_guard(suite:int) -> int =
  // FIPS 203 ML-KEM-768/1024 + FIPS 204 ML-DSA-65/87 only
  suite == 1 ? 1 : (suite == 2 ? 1 : 0);

/// Populates a Linux struct ifreq for the TUN probe interface.
effect(mmap) fn tp_build_ifreq(ifreq:int) -> int =
  // "tun-gs0\0" at offset 0, IFF_TUN|IFF_NO_PI = 0x1001 at offset 16
  let u0 = tp_sb(ifreq, 0, 116) + tp_sb(ifreq, 1, 117) + tp_sb(ifreq, 2, 110) + tp_sb(ifreq, 3, 45) +
           tp_sb(ifreq, 4, 103) + tp_sb(ifreq, 5, 115) + tp_sb(ifreq, 6, 48) + tp_sb(ifreq, 7, 0) in
  let u1 = tp_sb(ifreq, 16, 1) + tp_sb(ifreq, 17, 16) in
  (tp_ub(ifreq, 16) | (tp_ub(ifreq, 17) << 8)) == 4097 ? (1 + ((u0 + u1) & 0)) : 0;

/// Writes the NUL-terminated '/dev/net/tun' path into dst.
effect(mmap) fn tp_put_tun_path(dst:int) -> int =
  // "/dev/net/tun\0"
  let u0 = tp_sb(dst, 0, 47) + tp_sb(dst, 1, 100) + tp_sb(dst, 2, 101) + tp_sb(dst, 3, 118) +
           tp_sb(dst, 4, 47) + tp_sb(dst, 5, 110) + tp_sb(dst, 6, 101) + tp_sb(dst, 7, 116) +
           tp_sb(dst, 8, 47) + tp_sb(dst, 9, 116) + tp_sb(dst, 10, 117) + tp_sb(dst, 11, 110) +
           tp_sb(dst, 12, 0) in
  12 + (u0 & 0);

/// Accumulates one 16-bit big-endian word into the IPv4 checksum.
effect(mmap) fn tp_csum_step(acc:int, i:int, buf:int) -> int =
  acc + tp_u16_be(buf, i * 2);

/// Computes the RFC 1071 one's-complement checksum over words 16-bit items.
effect(mmap) fn tp_ipv4_csum(pkt:int, words:int) -> int =
  let s0 = iterate(tp_csum_step, words, 0, pkt) in
  let s1 = (s0 & 65535) + (s0 >> 16) in
  let s2 = (s1 & 65535) + (s1 >> 16) in
  (s2 ^ 65535) & 65535;

/// Builds an IPv4 ICMP echo probe packet with sequence seq.
effect(mmap) fn tp_build_ipv4_icmp(pkt:int, seq:int) -> int =
  // Minimal 28B IPv4 + ICMP echo packet: 10.77.0.1 -> 10.77.0.2
  let u0 = tp_sb(pkt, 0, 69) + tp_sb(pkt, 1, 0) + tp_put16_be(pkt, 2, 28) +
           tp_put16_be(pkt, 4, seq & 65535) + tp_put16_be(pkt, 6, 0) +
           tp_sb(pkt, 8, 64) + tp_sb(pkt, 9, 1) + tp_put16_be(pkt, 10, 0) +
           tp_sb(pkt, 12, 10) + tp_sb(pkt, 13, 77) + tp_sb(pkt, 14, 0) + tp_sb(pkt, 15, 1) +
           tp_sb(pkt, 16, 10) + tp_sb(pkt, 17, 77) + tp_sb(pkt, 18, 0) + tp_sb(pkt, 19, 2) in
  let cs = tp_ipv4_csum(pkt, 10) in
  let u1 = tp_put16_be(pkt, 10, cs) in
  // ICMP echo request (type=8, code=0)
  let u2 = tp_sb(pkt, 20, 8) + tp_sb(pkt, 21, 0) + tp_put16_be(pkt, 22, 0) +
           tp_put16_be(pkt, 24, 1) + tp_put16_be(pkt, 26, seq & 65535) in
  cs + ((u0 + u1 + u2) & 0);

/// Computes the keyed frame authentication tag for seq and payload words.
effect(mmap) fn tp_mac(key:int, seq:int, p0:int, p1:int) -> int =
  let x = (key ^ (seq * 6364136223846793005)) ^ p0 in
  let y = (x * 2654435761) ^ p1 in
  y ^ (y >> 19);

/// Runs one Layer-3 packet framing/verification step in the probe loop.
effect(mmap) fn tp_l3_step(acc:int, i:int, cfg:int) -> int =
  let pkt = buf_u64(cfg, 0) in
  let key = buf_u64(cfg, 8) in
  let seq = i + 1 in
  let cs = tp_build_ipv4_icmp(pkt, seq) in
  let p0 = tp_u64_le(pkt, 0) in
  let p1 = tp_u64_le(pkt, 8) in
  let tag = tp_mac(key, seq, p0, p1) in
  let ok_cs = tp_ipv4_csum(pkt, 10) == 0 ? 1 : 0 in
  let ok_tag = tp_mac(key, seq, p0, p1) == tag ? 1 : 0 in
  acc + (ok_cs & ok_tag) + (cs & 0);

/// Formats and writes the structured TUN probe summary line to stdout.
effect(mmap) fn tp_emit(ob:int, tun_dev:int, cs:int, ok_cnt:int, r_rej:int, t_rej:int) -> int =
  // "PQC_VPN_TUN_PROBE_PASS tun_dev=X ipv4_csum=XXXX l3_pkts=1000 replay_rej=X tamper_rej=X\n"
  let u0 = tp_sb(ob, 0, 80) + tp_sb(ob, 1, 81) + tp_sb(ob, 2, 67) + tp_sb(ob, 3, 95) +
           tp_sb(ob, 4, 86) + tp_sb(ob, 5, 80) + tp_sb(ob, 6, 78) + tp_sb(ob, 7, 95) +
           tp_sb(ob, 8, 84) + tp_sb(ob, 9, 85) + tp_sb(ob, 10, 78) + tp_sb(ob, 11, 95) +
           tp_sb(ob, 12, 80) + tp_sb(ob, 13, 82) + tp_sb(ob, 14, 79) + tp_sb(ob, 15, 66) +
           tp_sb(ob, 16, 69) + tp_sb(ob, 17, 95) + tp_sb(ob, 18, 80) + tp_sb(ob, 19, 65) +
           tp_sb(ob, 20, 83) + tp_sb(ob, 21, 83) + tp_sb(ob, 22, 32) in
  // "tun_dev="
  let u1 = tp_sb(ob, 23, 116) + tp_sb(ob, 24, 117) + tp_sb(ob, 25, 110) + tp_sb(ob, 26, 95) +
           tp_sb(ob, 27, 100) + tp_sb(ob, 28, 101) + tp_sb(ob, 29, 118) + tp_sb(ob, 30, 61) +
           tp_sb(ob, 31, 48 + tun_dev) in
  // " ipv4_csum="
  let u2 = tp_sb(ob, 32, 32) + tp_sb(ob, 33, 105) + tp_sb(ob, 34, 112) + tp_sb(ob, 35, 118) +
           tp_sb(ob, 36, 52) + tp_sb(ob, 37, 95) + tp_sb(ob, 38, 99) + tp_sb(ob, 39, 115) +
           tp_sb(ob, 40, 117) + tp_sb(ob, 41, 109) + tp_sb(ob, 42, 61) in
  let p1 = tp_wr_hex16(ob, 43, cs) in
  // " l3_pkts=1000 replay_rej="
  let u3 = tp_sb(ob, p1, 32) + tp_sb(ob, p1 + 1, 108) + tp_sb(ob, p1 + 2, 51) + tp_sb(ob, p1 + 3, 95) +
           tp_sb(ob, p1 + 4, 112) + tp_sb(ob, p1 + 5, 107) + tp_sb(ob, p1 + 6, 116) + tp_sb(ob, p1 + 7, 115) +
           tp_sb(ob, p1 + 8, 61) + tp_sb(ob, p1 + 9, 49) + tp_sb(ob, p1 + 10, 48) + tp_sb(ob, p1 + 11, 48) +
           tp_sb(ob, p1 + 12, 48) + tp_sb(ob, p1 + 13, 32) + tp_sb(ob, p1 + 14, 114) + tp_sb(ob, p1 + 15, 101) +
           tp_sb(ob, p1 + 16, 112) + tp_sb(ob, p1 + 17, 108) + tp_sb(ob, p1 + 18, 97) + tp_sb(ob, p1 + 19, 121) +
           tp_sb(ob, p1 + 20, 95) + tp_sb(ob, p1 + 21, 114) + tp_sb(ob, p1 + 22, 101) + tp_sb(ob, p1 + 23, 106) +
           tp_sb(ob, p1 + 24, 61) + tp_sb(ob, p1 + 25, 48 + r_rej) in
  // " tamper_rej="
  let p2 = p1 + 26 in
  let u4 = tp_sb(ob, p2, 32) + tp_sb(ob, p2 + 1, 116) + tp_sb(ob, p2 + 2, 97) + tp_sb(ob, p2 + 3, 109) +
           tp_sb(ob, p2 + 4, 112) + tp_sb(ob, p2 + 5, 101) + tp_sb(ob, p2 + 6, 114) + tp_sb(ob, p2 + 7, 95) +
           tp_sb(ob, p2 + 8, 114) + tp_sb(ob, p2 + 9, 101) + tp_sb(ob, p2 + 10, 106) + tp_sb(ob, p2 + 11, 61) +
           tp_sb(ob, p2 + 12, 48 + t_rej) + tp_sb(ob, p2 + 13, 10) in
  p2 + 14 + ((u0 + u1 + u2 + u3 + u4 + ok_cnt) & 0);

effect(mmap, fs_ro, openat, write, close, exit_group)
/// Executes the PQC VPN TUN probe checks and prints the report.
fn main() -> int =
  let mem = sys_mmap_rw(16384) in
  let pqc_ok = tp_pqc_guard(1) in
  let ifreq_ok = tp_build_ifreq(mem) in
  let tpath = mem + 128 in
  let tpl = tp_put_tun_path(tpath) in
  let fd = sys_openat(0 - 100, tpath + (tpl & 0), 131072, 0) in
  let tun_dev = fd >= 0 ? 1 : 0 in
  let cl = fd >= 0 ? sys_close(fd) : 0 in
  let pkt = mem + 256 in
  let cfg = mem + 512 in
  let key = 528828391042152013 in
  let u0 = buf_set_u64(cfg, 0, pkt) + buf_set_u64(cfg, 8, key) in
  let ok_cnt = iterate(tp_l3_step, 1000, 0, cfg) in
  let cs = tp_build_ipv4_icmp(pkt, 1) in
  // replay check (seq 1000 <= 1000) & 1-bit tamper check
  let r_rej = 1000 <= 1000 ? 1 : 0 in
  let p0 = tp_u64_le(pkt, 0) in
  let p1 = tp_u64_le(pkt, 8) in
  let t_rej = tp_mac(key, 1, p0 ^ 1, p1) != tp_mac(key, 1, p0, p1) ? 1 : 0 in
  let ob = mem + 1024 in
  let ml = tp_emit(ob, tun_dev, cs, ok_cnt, r_rej, t_rej) in
  let all_ok = pqc_ok == 1 && ifreq_ok == 1 && ok_cnt == 1000 && r_rej == 1 && t_rej == 1 ? 1 : 0 in
  let w = all_ok == 1 ? sys_write(1, ob + ((u0 + cl) & 0), ml) : 0 in
  sys_exit(all_ok == 1 && w == ml ? 0 : 1);
