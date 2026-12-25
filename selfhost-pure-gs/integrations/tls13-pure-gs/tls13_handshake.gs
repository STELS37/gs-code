// Pure-GS Zero-Libc Minimal TLS 1.3 ClientHello Encoder & ServerHello Parser
// RFC 8446 §4.1.2-4.1.3. Strict single-use linear `ints` passing.

fn th_u8(s:ints, o:int) -> int = ints_get(s, o, 0) & 255;
fn th_w8(s:ints, o:int, v:int) -> ints = ints_set(s, o, v & 255);
fn th_w16(s:ints, o:int, v:int) -> ints =
  th_w8(th_w8(s, o, (v >> 8) & 255), o + 1, v & 255);
fn th_w24(s:ints, o:int, v:int) -> ints =
  th_w8(th_w8(th_w8(s, o, (v >> 16) & 255), o + 1, (v >> 8) & 255), o + 2, v & 255);
fn th_u16(s:ints, o:int) -> int = (th_u8(s, o) << 8) | th_u8(s, o + 1);
fn th_u24(s:ints, o:int) -> int = (th_u8(s, o) << 16) | (th_u8(s, o + 1) << 8) | th_u8(s, o + 2);
fn th_copy_step(s:ints, i:int, src:int, dst:int) -> ints =
  ints_set(s, dst + i, ints_get(s, src + i, 0) & 255);
fn th_copy(s:ints, src:int, dst:int, n:int) -> ints =
  n <= 0 ? s : iterate(th_copy_step, n, s, src, dst);

// Encode TLS 1.3 ClientHello handshake message (zero session_id, cipher=0x1303,
// extensions: supported_versions=0x0304, signature_algorithms, key_share=x25519).
// Outputs at s[out_off..]; writes status_off[0]=1, [1]=0, [2]=total_handshake_len (108 B).
// Layout:
//   0..3   : msg_type=1, len=104 (3B)
//   4..5   : legacy_version = 0x0303
//   6..37  : random (32B)
//   38     : legacy_session_id len = 0
//   39..42 : cipher_suites len=2, 0x1303 (TLS_CHACHA20_POLY1305_SHA256)
//   43..44 : legacy_compression_methods len=1, 0x00
//   45..46 : extensions_len = 61
//   47..53 : supported_versions (0x002b, len=3, list_len=2, 0x0304) [7B]
//   54..67 : signature_algorithms (0x000d, len=10, list_len=8, 0x0403, 0x0804, 0x0807, 0x0503) [14B]
//   68..107: key_share (0x0033, len=36, client_shares_len=34, group=0x001d, key_len=32, pubkey[32]) [40B]?
//   WAIT: 7 + 14 + 42 = 63! Let's compute exact offsets cleanly:
//     key_share ext: type(2) + ext_len(2, 38) + list_len(2, 36) + group(2, 0x001d) + key_len(2, 32) + pubkey(32) = 42B
//     total extensions = 7 + 14 + 42 = 63B
//     total body = 2 + 32 + 1 + 4 + 2 + 2 + 63 = 106B
//     total handshake = 4 + 106 = 110B
fn tls13_encode_client_hello(s:ints, rand_off:int, x25519_pub_off:int, out_off:int, status_off:int) -> ints =
  let s0 = th_w24(th_w8(s, out_off, 1), out_off + 1, 106) in
  let s1 = th_w16(s0, out_off + 4, 771) in                       // 0x0303
  let s2 = th_copy(s1, rand_off, out_off + 6, 32) in             // random
  let s3 = th_w8(s2, out_off + 38, 0) in                         // session_id_len = 0
  let s4 = th_w16(th_w16(s3, out_off + 39, 2), out_off + 41, 4867) in // 0x1303
  let s5 = th_w8(th_w8(s4, out_off + 43, 1), out_off + 44, 0) in // compression = [0]
  let s6 = th_w16(s5, out_off + 45, 63) in                       // extensions_len = 63
  // supported_versions (7B): 0x002b, 0x0003, 0x02, 0x0304
  let s7 = th_w16(th_w8(th_w16(th_w16(s6, out_off + 47, 43), out_off + 49, 3), out_off + 51, 2), out_off + 52, 772) in
  // signature_algorithms (14B): 0x000d, 0x000a, 0x0008, 0x0403, 0x0804, 0x0807, 0x0503
  let s8 = th_w16(th_w16(th_w16(s7, out_off + 54, 13), out_off + 56, 10), out_off + 58, 8) in
  let s9 = th_w16(th_w16(th_w16(th_w16(s8, out_off + 60, 1027), out_off + 62, 2052), out_off + 64, 2055), out_off + 66, 1283) in
  // key_share (42B): 0x0033, 0x0026, 0x0024, 0x001d, 0x0020, pubkey[32]
  let s10 = th_w16(th_w16(th_w16(s9, out_off + 68, 51), out_off + 70, 38), out_off + 72, 36) in
  let s11 = th_w16(th_w16(s10, out_off + 74, 29), out_off + 76, 32) in
  let s12 = th_copy(s11, x25519_pub_off, out_off + 78, 32) in
  ints_set(ints_set(ints_set(s12, status_off, 1), status_off + 1, 0), status_off + 2, 110);

// Wrap a handshake message in a TLSPlaintext record (type=22, legacy_version=0x0301).
fn tls13_wrap_plaintext_record(s:ints, rec_type:int, legacy_ver:int, body_off:int, body_len:int, out_off:int) -> ints =
  let s0 = th_w16(th_w16(th_w8(s, out_off, rec_type), out_off + 1, legacy_ver), out_off + 3, body_len) in
  th_copy(s0, body_off, out_off + 5, body_len);

// Scan ServerHello extensions sequentially (bounded by ext_end).
// state slots at status_off:
//   [0]=ok, [1]=err(0=ok,1=trunc,2=bad_type,3=bad_ver,4=bad_comp,5=missing_sv)
//   [2]=cipher_suite, [3]=selected_version, [4]=key_share_group, [5]=key_share_off, [6]=key_share_len
//   [7]=cursor, [8]=ext_end
fn th_sh_ext_ks(s:ints, elen:int, voff:int, status_off:int) -> ints =
  elen < 4 ? ints_set(ints_set(s, status_off, 0), status_off + 1, 1) :
  let grp = th_u16(s, voff) in
  let klen = th_u16(s, voff + 2) in
  (4 + klen > elen) ? ints_set(ints_set(s, status_off, 0), status_off + 1, 1) :
  ints_set(ints_set(ints_set(s, status_off + 4, grp), status_off + 5, voff + 4), status_off + 6, klen);

fn th_sh_ext_sv(s:ints, elen:int, voff:int, status_off:int) -> ints =
  elen != 2 ? ints_set(ints_set(s, status_off, 0), status_off + 1, 3) :
  ints_set(s, status_off + 3, th_u16(s, voff));

fn th_sh_ext_apply(s:ints, etype:int, elen:int, voff:int, status_off:int) -> ints =
  etype == 43 ? th_sh_ext_sv(s, elen, voff, status_off) :
  etype == 51 ? th_sh_ext_ks(s, elen, voff, status_off) : s;

fn th_sh_ext_step(s:ints, _i:int, status_off:int) -> ints =
  let cur = ints_get(s, status_off + 7, 0) in
  let end = ints_get(s, status_off + 8, 0) in
  ints_get(s, status_off + 1, 0) != 0 ? s :
  cur >= end ? s :
  cur + 4 > end ? ints_set(ints_set(s, status_off, 0), status_off + 1, 1) :
  let etype = th_u16(s, cur) in
  let elen = th_u16(s, cur + 2) in
  let voff = cur + 4 in
  let nxt = voff + elen in
  nxt > end ? ints_set(ints_set(s, status_off, 0), status_off + 1, 1) :
  th_sh_ext_apply(ints_set(s, status_off + 7, nxt), etype, elen, voff, status_off);

fn th_sh_finish(s:ints, status_off:int) -> ints =
  ints_get(s, status_off + 1, 0) != 0 ? s :
  let sv = ints_get(s, status_off + 3, 0) in
  sv == 0 ? ints_set(ints_set(s, status_off, 0), status_off + 1, 5) :
  sv != 772 ? ints_set(ints_set(s, status_off, 0), status_off + 1, 3) : // must be 0x0304
  ints_set(s, status_off, 1);

fn th_sh_parse_body(s:ints, sh_off:int, msg_end:int, status_off:int) -> ints =
  let sid_len = th_u8(s, sh_off + 38) in
  let after_sid = sh_off + 39 + sid_len in
  (sid_len > 32 || after_sid + 5 > msg_end) ? ints_set(ints_set(s, status_off, 0), status_off + 1, 1) :
  let cipher = th_u16(s, after_sid) in
  let comp = th_u8(s, after_sid + 2) in
  let ext_len = th_u16(s, after_sid + 3) in
  let ext_start = after_sid + 5 in
  let ext_end = ext_start + ext_len in
  comp != 0 ? ints_set(ints_set(s, status_off, 0), status_off + 1, 4) :
  ext_end > msg_end ? ints_set(ints_set(s, status_off, 0), status_off + 1, 1) :
  let s0 = ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s,
    status_off + 1, 0), status_off + 2, cipher), status_off + 3, 0),
    status_off + 4, 0), status_off + 5, 0), status_off + 7, ext_start), status_off + 8, ext_end) in
  th_sh_finish(iterate(th_sh_ext_step, 16, s0, status_off), status_off);

// Parse TLS 1.3 ServerHello handshake message (fail-closed).
fn tls13_parse_server_hello(s:ints, sh_off:int, sh_len:int, status_off:int) -> ints =
  let s0 = ints_set(ints_set(s, status_off, 0), status_off + 1, 1) in
  sh_len < 42 ? s0 :
  let mtype = th_u8(s0, sh_off) in
  let mlen = th_u24(s0, sh_off + 1) in
  let lver = th_u16(s0, sh_off + 4) in
  mtype != 2 ? ints_set(s0, status_off + 1, 2) :
  mlen + 4 > sh_len ? ints_set(s0, status_off + 1, 1) :
  lver != 771 ? ints_set(s0, status_off + 1, 3) :
  th_sh_parse_body(s0, sh_off, sh_off + 4 + mlen, status_off);
