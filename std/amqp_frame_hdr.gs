// std/amqp_frame_hdr.gs — AMQP 0-9-1 7-Byte Frame Header Contract (Pure-GS)
// Validates frame_type in {1=METHOD,2=HEADER,3=BODY,8=HEARTBEAT},
// frame_end==0xCE (206), heartbeat must have channel==0 & size==0, avail >= 8 + size.

fn amqp_hdr_len() -> int = 7;
fn amqp_frame_end() -> int = 206;
fn amqp_ok() -> int = 0;
fn amqp_err_type() -> int = -1;
fn amqp_err_len() -> int = -2;
fn amqp_err_end() -> int = -3;
fn amqp_err_hb() -> int = -4;

fn amqp_validate(ftype: int, channel: int, size: int, fend: int, avail: int) -> int =
  (ftype != 1 && ftype != 2 && ftype != 3 && ftype != 8) ? amqp_err_type() :
  ((ftype == 8 && (channel != 0 || size != 0)) ? amqp_err_hb() :
  ((size < 0 || avail < amqp_hdr_len() + size + 1) ? amqp_err_len() :
  (fend != amqp_frame_end() ? amqp_err_end() : amqp_ok())));
