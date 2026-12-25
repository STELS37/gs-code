// Canonical GS Standard Library: std/raster-image (ABI v1)
// Scalar contract facade matching src/stdlib/raster-image.gs (no duplicated engine).
import std/binary

fn std_raster_rgba_bytes() -> int = 4;

fn std_raster_buffer_bytes(width:int, height:int) -> int =
  std_max(0, width) * std_max(0, height) * std_raster_rgba_bytes();
