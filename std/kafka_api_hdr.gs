// std/kafka_api_hdr.gs — Apache Kafka Request Frame Header Contract (Pure-GS)
// Validates msg_size >= 8 (api_key + api_ver + corr_id), msg_size <= 104857600 (100 MiB),
// api_key in 0..80, api_ver >= 0, and avail >= 4 + msg_size.

import std/hdr_status
fn kafka_max_msg() -> int = 104857600;

fn kafka_validate(msg_size: int, api_key: int, api_ver: int, avail: int) -> int =
  (msg_size < 8 || msg_size > kafka_max_msg() || avail < 4 + msg_size) ? gs_hdr_err1() :
  ((api_key < 0 || api_key > 80) ? gs_hdr_err2() :
  (api_ver < 0 ? gs_hdr_err3() : gs_hdr_ok()));
