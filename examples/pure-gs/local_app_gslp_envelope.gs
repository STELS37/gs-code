// Fixture-local GSLP envelope checks shared by the two offline summary apps.
/// Return 0 or existing status after checking readable supplied bytes; kind/max_version must be 1 or 2.
effect(mmap) fn las_gslp_header_status(p:int,n:int,kind:int,max_version:int)->int =
  n<8 ? 5 :
  (buf_byte(p,0)!=71 || buf_byte(p,1)!=83 || buf_byte(p,2)!=76 || buf_byte(p,3)!=80) ? 5 :
  buf_byte(p,4)!=kind ? 10 :
  let version=buf_byte(p,5)&255 in
  (version!=1 && version!=2) || version>max_version ? 9 :
  n!=(version==1 ? 24 : 32) ? 5 :
  let flags=(buf_byte(p,6)&255)+((buf_byte(p,7)&255)<<8) in
  (version==1 ? flags!=0 : flags!=0 && flags!=3) ? 5 : 0;

/// Accept known pair flags3 or unknown flags0 with both u32 placeholders zero.
fn las_gslp_presence_ok(flags:int,a:int,b:int)->bool =
  flags==3 || (flags==0 && a==0 && b==0);

/// Read the unsigned little-endian word at o from exactly four caller-supplied readable bytes.
effect(mmap) fn las_gslp_u32(p:int,o:int)->int =
  (buf_byte(p,o)&255) | ((buf_byte(p,o+1)&255)<<8) |
  ((buf_byte(p,o+2)&255)<<16) | ((buf_byte(p,o+3)&255)<<24);

/// Store the low 32 bits of v in exactly four caller-supplied writable bytes; return zero.
effect(mmap) fn las_gslp_put32(p:int,o:int,v:int)->int =
  let a=buf_set_byte(p,o,v&255) in let b=buf_set_byte(p,o+1,(v>>8)&255) in
  let c=buf_set_byte(p,o+2,(v>>16)&255) in let d=buf_set_byte(p,o+3,(v>>24)&255) in
  (a+b+c+d)&0;

/// Emit two little-endian words: the ASCII GSLP magic, then kind, schema, low flags and zero; return zero.
effect(mmap) fn las_gslp_write_header(out:int,kind:int,version:int,flags:int)->int =
  let a=las_gslp_put32(out,0,1347179335) in
  let fields=(kind&255)|((version&255)<<8)|((flags&255)<<16) in
  let b=las_gslp_put32(out,4,fields) in (a+b)&0;
