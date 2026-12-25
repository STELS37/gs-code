// Shared cross-module record & view schemas for Pillar 1 zero-cost lowering proof.
record PacketHdr {
  magic: int;
  meta: int;
  cap_mask: bits(meta, 0..15);
  priority: bits(meta, 16..23);
  urgent: bits(meta, 24..24);
  seq: int;
  payload: int[4];
};

view SlotEntry {
  key: int;
  val: int;
};
