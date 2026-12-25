// std/amqp_frame_hdr.gs — AMQP 0-9-1 7-Byte Frame Header Contract (Pure-GS)
// Validates frame_type in {1=METHOD,2=HEADER,3=BODY,8=HEARTBEAT},
// frame_end==0xCE (206), heartbeat must have channel==0 & size==0, avail >= 8 + size.

import std/hdr_status
fn amqp_hdr_len() -> int = 7;
fn amqp_frame_end() -> int = 206;

fn amqp_validate(ftype: int, channel: int, size: int, fend: int, avail: int) -> int =
  (ftype != 1 && ftype != 2 && ftype != 3 && ftype != 8) ? gs_hdr_err1() :
  ((ftype == 8 && (channel != 0 || size != 0)) ? gs_hdr_err4() :
  ((size < 0 || avail < amqp_hdr_len() + size + 1) ? gs_hdr_err2() :
  (fend != amqp_frame_end() ? gs_hdr_err3() : gs_hdr_ok())));
