// Pure-GS replacement for native_dns_contract_gate.c (C-FREEZE: zero C).
// Validates RFC 1035 DNS wire-packet header & bounded QNAME label chain.
// Frame ABI v1 (--ordinal -1 --regions 1 --scalars 0 --geo 64,0,0,0,0,0,0,0 --region-result):
//   buf[0]=pkt_len, buf[1..pkt_len]=raw packet bytes (up to 60 bytes)
//   out[0]=0 OK / 1 err (code in out[1]: 1=short, 2=bad_label, 3=truncated_q)
//   out[2]=qr, out[3]=opcode, out[4]=rcode, out[5]=qd, out[6]=an

fn dns_err(buf: ints, code: int) -> ints =
  ints_set(ints_set(buf, 0, 1), 1, code);

fn dns_u16(buf: ints, off: int) -> int =
  (ints_get(buf, off, 0) & 255) * 256 + (ints_get(buf, off + 1, 0) & 255);

// Step through one DNS label starting at pos (relative to buf[1..]).
// Returns next_pos, or -1 on bad label/truncation, or 0-negated-end encoded as (pos + 1000) when zero terminator reached.
fn dns_lstep(buf: ints, pos: int, n: int) -> int =
  pos >= 1000 ? pos :
  (pos < 0 || pos >= n ? -1 :
   (let lb = ints_get(buf, 1 + pos, -1) in
    lb == 0 ? (pos + 1 + 1000) :
    (lb > 63 || (lb & 192) != 0 ? -1 :
     ((pos + 1 + lb >= n) ? -1 : (pos + 1 + lb)))));

fn dns_lstep8(buf: ints, pos: int, n: int) -> int =
  let p1 = dns_lstep(buf, pos, n) in
  let p2 = dns_lstep(buf, p1, n) in
  let p3 = dns_lstep(buf, p2, n) in
  let p4 = dns_lstep(buf, p3, n) in
  let p5 = dns_lstep(buf, p4, n) in
  let p6 = dns_lstep(buf, p5, n) in
  let p7 = dns_lstep(buf, p6, n) in
  dns_lstep(buf, p7, n);

fn native_dns_contract_gate(buf: ints) -> ints =
  let n = ints_get(buf, 0, -1) in
  (n < 12 || n > 60) ? dns_err(buf, 1) :
  (let flags = dns_u16(buf, 3) in
   let qr = (flags >> 15) & 1 in
   let opcode = (flags >> 11) & 15 in
   let rcode = flags & 15 in
   let qd = dns_u16(buf, 5) in
   let an = dns_u16(buf, 7) in
   let q_ok = qd == 0 ? 1 :
     (let e = dns_lstep8(buf, 12, n) in
      (e < 1000) ? 0 :
      (((e - 1000) + 4 <= n) ? 1 : 0)) in
   q_ok != 1 ? dns_err(buf, 2) :
   (let b0 = ints_set(buf, 0, 0) in
    let b1 = ints_set(b0, 1, 0) in
    let b2 = ints_set(b1, 2, qr) in
    let b3 = ints_set(b2, 3, opcode) in
    let b4 = ints_set(b3, 4, rcode) in
    let b5 = ints_set(b4, 5, qd) in
    ints_set(b5, 6, an)));
