// Consolidated pure-GS domain module: std/png_raster.gs
// Members: std/png-decode.gs, std/png.gs, std/raster-image.gs

// === begin std/png-decode.gs ===
// Canonical GS Standard Library: std/png-decode (ABI v1)
// Scalar contract facade matching src/stdlib/png_bundle.gs (no duplicated engine).
import "std/fs_path_archive.gs"

/// [png raster] std png dec workspace words. Params: (scanline_words). Returns: int (negative/non-zero signals contract error).
fn std_png_dec_workspace_words(scanline_words:int) -> int =
  std_compression_workspace_words() + std_max(0, scanline_words);
// === end std/png-decode.gs ===

// === begin std/png.gs ===
// Canonical GS Standard Library: std/png (ABI v1)
// Scalar contract facade matching src/stdlib/png_bundle.gs (no duplicated engine).


/// [png raster] std png row stride. Params: (width, bpp). Returns: int (negative/non-zero signals contract error).
fn std_png_row_stride(width:int, bpp:int) -> int =
  1 + std_max(0, width) * std_max(1, bpp);
// === end std/png.gs ===

// === begin std/raster-image.gs ===
// Canonical GS Standard Library: std/raster-image (ABI v1)
// Scalar contract facade matching src/stdlib/png_bundle.gs (no duplicated engine).

/// [png raster] std raster buffer bytes. Params: (width, height). Returns: int (negative/non-zero signals contract error).
fn std_raster_buffer_bytes(width:int, height:int) -> int =
  std_max(0, width) * std_max(0, height) * 4;
// === end std/raster-image.gs ===

/// [raster] Restored public zero-arg const getter (Wave 4, from dfaee189).
fn std_raster_rgba_bytes() -> int = 4;

/// Restored Wave 6 (29d335895): PNG signature length in bytes.
fn std_png_sig_bytes() -> int = 8;

/// Restored Wave 7 (93a6d8904): PNG IHDR chunk length in bytes.
fn std_png_ihdr_bytes() -> int = 13;
/// Restored Wave 7 (29d335895): PNG decode ok status code.
fn std_png_dec_status_ok() -> int = 1;
/// Restored Wave 7 (dfaee1897): PNG decode bad signature status code.
fn std_png_dec_status_bad_sig() -> int = 2;

// Opt-in checked scalar geometry. These helpers describe local byte counts only:
// no PNG format validation, allocation, buffer access, parsing or decoding.

/// Exact row byte count 1+width*bpp (one leading metadata byte), if it fits capacity.
/// width>=0, bpp>0, capacity>=1; invalid or insufficient capacity returns -1.
/// width zero still needs one byte. Guard the product before multiplication.
fn std_png_row_stride_checked_v1(width:int,bpp:int,capacity:int)->int =
  width<0 || bpp<=0 || capacity<1 ? -1 :
  width>(capacity-1)/bpp ? -1 : 1+width*bpp;

/// Exact ordinary RGBA byte count width*height*4 if it fits nonnegative capacity.
/// Negative dimensions/capacity or insufficient capacity return -1.
/// Either zero dimension returns 0 (valid empty size). Guard product before multiplication.
fn std_raster_rgba_bytes_checked_v1(width:int,height:int,capacity:int)->int =
  width<0 || height<0 || capacity<0 ? -1 :
  width==0 || height==0 ? 0 :
  width>(capacity/4)/height ? -1 : width*height*4;
