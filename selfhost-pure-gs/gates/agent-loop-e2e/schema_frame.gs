// Pillar 1 + Pillar 2 Agent Loop E2E: Zero-cost record/view/bitfield schema.

record FrameHdr {
  magic: int;
  flags: int;
  ver: bits(flags, 0..3);
  kind: bits(flags, 4..7);
  seq: int;
  payload_len: int;
};
