// Compose with the registered stdlib/compression.gs source module.
// The caller supplies an owned arena of 2048 workspace words plus output
// capacity and a borrowed little-endian packed byte region. Status lives
// in word 0; words 1 and 2 identify the successfully published byte span.
fn gzip_compress(output:ints,bytes:ints,length:int)->ints
  ensures ints_len(result)==ints_len(output)
  = compression_deflate(output,bytes,length,2);
fn gzip_expand(output:ints,bytes:ints,length:int)->ints
  ensures ints_len(result)==ints_len(output)
  = compression_inflate(output,bytes,length,2);
fn zlib_uncompressed(output:ints,bytes:ints,length:int)->ints
  ensures ints_len(result)==ints_len(output)
  = compression_store(output,bytes,length,1);
