// std/kafka_api_hdr.gs — Apache Kafka Request Frame Header Contract (Pure-GS)
// Validates msg_size >= 8 (api_key + api_ver + corr_id), msg_size <= 104857600 (100 MiB),
// api_key in 0..80, api_ver >= 0, and avail >= 4 + msg_size.

fn kafka_max_msg() -> int = 104857600;
fn kafka_ok() -> int = 0;
fn kafka_err_len() -> int = -1;
fn kafka_err_key() -> int = -2;
fn kafka_err_ver() -> int = -3;

fn kafka_validate(msg_size: int, api_key: int, api_ver: int, avail: int) -> int =
  (msg_size < 8 || msg_size > kafka_max_msg() || avail < 4 + msg_size) ? kafka_err_len() :
  ((api_key < 0 || api_key > 80) ? kafka_err_key() :
  (api_ver < 0 ? kafka_err_ver() : kafka_ok()));
