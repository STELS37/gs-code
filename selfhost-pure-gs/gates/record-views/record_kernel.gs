// Pure-GS kernel using declarative record/view/bitfield projections (zero manual indices).
import "./schema_packet.gs"

fn rv_process(buf: ints) -> ints =
  let magic = PacketHdr::get_magic(buf) in
  let cap = PacketHdr::get_cap_mask(buf) in
  let prio = PacketHdr::get_priority(buf) in
  let urg = PacketHdr::get_urgent(buf) in
  let seq = PacketHdr::get_seq(buf) in
  let p0 = PacketHdr::payload_get(buf, 0) in
  let p1 = PacketHdr::payload_get(buf, 1) in
  let p2 = PacketHdr::payload_get(buf, 2) in
  let p3 = PacketHdr::payload_get(buf, 3) in
  let slot_base = PacketHdr::words in
  let skey = SlotEntry::get_key(buf, slot_base) in
  let sval = SlotEntry::get_val(buf, slot_base) in
  let new_prio = prio + 1 + urg in
  let new_cap = cap ^ 255 in
  let b1 = PacketHdr::set_priority(buf, new_prio) in
  let b2 = PacketHdr::set_cap_mask(b1, new_cap) in
  let b3 = PacketHdr::set_urgent(b2, 1) in
  let b4 = PacketHdr::set_seq(b3, seq + 1) in
  let sum = p0 + p1 + p2 + p3 + skey + sval in
  let b5 = PacketHdr::payload_set(b4, 0, sum) in
  let b6 = PacketHdr::payload_set(b5, 1, PacketHdr::extract_priority(PacketHdr::pack_priority(0, 42))) in
  let b7 = SlotEntry::set_key(b6, slot_base, magic) in
  SlotEntry::set_val(b7, slot_base, sum + new_prio);
