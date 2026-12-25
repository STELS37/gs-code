// Canonical GS Standard Library: std/elf-http (ABI v1)
// Scalar contract facade matching src/selfhost/elf-http.gs (no duplicated engine).
import std/elf

fn std_elf_http_default_port() -> int = 8080;
fn std_elf_http_max_header_bytes() -> int = 8192;

