// Pillar 1 + Pillar 2 Agent Loop E2E Service Kernel.
// Combines cross-module record/view/bitfield projections, static effect(...)
// annotations, and symbol-level gs query / gs patch transactional editing.

import "./schema_frame.gs"

fn score_frame(ver: int, kind: int, seq: int, plen: int) -> int =
  ver * 1000 + kind * 100 + seq * 10 + plen;

fn process_frame(frame: ints) -> ints =
  let magic = FrameHdr::get_magic(frame) in
  let ver = FrameHdr::get_ver(frame) in
  let kind = FrameHdr::get_kind(frame) in
  let seq = FrameHdr::get_seq(frame) in
  let plen = FrameHdr::get_payload_len(frame) in
  let ok = magic == 4417 ? 1 : 0 in
  let sc = ok == 1 ? score_frame(ver, kind, seq, plen) : -1 in
  let out1 = ints_set(frame, 0, ok) in
  let out2 = ints_set(out1, 1, ver) in
  let out3 = ints_set(out2, 2, kind) in
  ints_set(out3, 3, sc);

effect(stdin, stdout) fn effect_main(frame: ints) -> ints =
  process_frame(frame);
