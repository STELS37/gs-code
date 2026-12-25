// Canonical GS Standard Library: std/aes-gcm (ABI v1)
// Scalar contract facade matching src/selfhost/aes-gcm.gs (no duplicated engine).
import std/sha256

fn std_gcm_header_words() -> int = 104;
fn std_gcm_record_bytes() -> int = 65536;
fn std_gcm_tag_bytes() -> int = 16;
fn std_gcm_key_schedule_words() -> int = 60;

fn std_gcm_sealed_bytes(plaintext_bytes:int) -> int =
  std_max(0, plaintext_bytes) + std_gcm_tag_bytes();
