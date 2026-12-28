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
