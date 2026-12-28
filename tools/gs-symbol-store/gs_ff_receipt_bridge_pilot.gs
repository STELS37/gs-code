// GS-SWARM-FF-RECEIPT-BRIDGE narrow read-only toy evidence verifier.
// The observer is supplied by an independent fixture harness. This is NOT
// authentication, lease authority, Git mutation, remote confirmation or release.
// GFR1 fixed ASCII newline frame (1153 bytes): fence_claim=16, fence_obs=16, checks=1, phase=1, parents=1, base=40, candidate=40, tree=40, source=64, projection=64, gate=64, seed=64, elf=64, assertion=64, pre=40, obs_candidate=40, obs_parent=40, obs_tree=40, post=40, obs_source=64, obs_projection=64, obs_gate=64, obs_seed=64, obs_elf=64, obs_assertion=64.
// OIDs are local toy SHA1 Git object identities; other digests are SHA256.
// Return 0=local-ref-confirmed, 1=candidate-only, 2=malformed,
// 3=stale predecessor, 4=evidence mismatch, 5=checks incomplete,
// 6=ref unconfirmed, 7=fence mismatch, 8=wrong parent topology.
/// Validate lowercase hexadecimal byte.
fn ff_hex(v:int)->int=(v>=48&&v<=57)||(v>=97&&v<=102)?1:0;
/// Validate exact bytes within the bounded newline-delimited evidence field.
effect(mmap) fn ff_hex_step(ok:int,i:int,b:int)->int=ok==1&&ff_hex(buf_byte(b,i))==1?1:0;
/// Require at least one nonzero digit for concrete identity.
effect(mmap) fn ff_nz_step(ok:int,i:int,b:int)->int=ok==1||buf_byte(b,i)!=48?1:0;
/// Require canonical field spelling; permit all-zero only for absent ref.
effect(mmap) fn ff_field(p:int,off:int,n:int,z:int)->int=
  let b=p+off in
  buf_byte(b,n)==10&&iterate(ff_hex_step,n,1,b)==1&&(z==1||iterate(ff_nz_step,n,0,b)==1)?1:0;
/// Compare one exact byte from independent claim and observation.
effect(mmap) fn ff_eq_step(ok:int,i:int,a:int,b:int)->int=ok==1&&buf_byte(a,i)==buf_byte(b,i)?1:0;
/// Compare exact identity fields.
effect(mmap) fn ff_eq(a:int,b:int,n:int)->int=iterate(ff_eq_step,n,1,a,b);
/// Verify shape and all canonical identity fields before interpreting any status.
effect(mmap) fn ff_shape(p:int,n:int)->int=
  n==1153&&buf_byte(p,0)==71&&buf_byte(p,1)==70&&buf_byte(p,2)==82&&buf_byte(p,3)==49&&buf_byte(p,4)==10&&
  ff_hex(buf_byte(p,39))==1&&buf_byte(p,40)==10&&
  (buf_byte(p,41)==48||buf_byte(p,41)==49)&&buf_byte(p,42)==10&&
  buf_byte(p,43)>=48&&buf_byte(p,43)<=57&&buf_byte(p,44)==10&&
  ff_field(p,5,16,0)==1&&
  ff_field(p,22,16,0)==1&&
  ff_field(p,45,40,0)==1&&
  ff_field(p,86,40,0)==1&&
  ff_field(p,127,40,0)==1&&
  ff_field(p,168,64,0)==1&&
  ff_field(p,233,64,0)==1&&
  ff_field(p,298,64,0)==1&&
  ff_field(p,363,64,0)==1&&
  ff_field(p,428,64,0)==1&&
  ff_field(p,493,64,0)==1&&
  ff_field(p,558,40,0)==1&&
  ff_field(p,599,40,0)==1&&
  ff_field(p,640,40,0)==1&&
  ff_field(p,681,40,0)==1&&
  ff_field(p,722,40,1)==1&&
  ff_field(p,763,64,0)==1&&
  ff_field(p,828,64,0)==1&&
  ff_field(p,893,64,0)==1&&
  ff_field(p,958,64,0)==1&&
  ff_field(p,1023,64,0)==1&&
  ff_field(p,1088,64,0)==1?1:0;
/// Distinguish candidate verification from actual local-ref confirmation.
effect(mmap) fn ff_verify(p:int,n:int)->int=
  ff_shape(p,n)!=1?2:
  !(ff_eq(p+5,p+22,16)==1)?7:
  !(ff_eq(p+45,p+558,40)==1)?3:
  buf_byte(p,43)!=49||!(ff_eq(p+45,p+640,40)==1)||(ff_eq(p+45,p+86,40)==1)?8:
  !(ff_eq(p+86,p+599,40)==1&&
    ff_eq(p+127,p+681,40)==1&&
    ff_eq(p+168,p+763,64)==1&&
    ff_eq(p+233,p+828,64)==1&&
    ff_eq(p+298,p+893,64)==1&&
    ff_eq(p+363,p+958,64)==1&&
    ff_eq(p+428,p+1023,64)==1&&
    ff_eq(p+493,p+1088,64)==1)?4:
  buf_byte(p,39)!=102?5:
  buf_byte(p,41)==48?
    iterate(ff_nz_step,40,0,p+722)==0?1:6:
  ff_eq(p+86,p+722,40)==1?0:6;
/// Read bounded inert evidence bytes; no paths or commands accepted.
effect(read,mmap) fn ff_read(n:int,i:int,p:int)->int=
  n<0||n>=1154?n:
  let got=sys_read(0,p+n,1154-n) in got<0?-1:n+got;
/// Standalone evidence verifier. Exit codes describe only the fixture observation.
effect(read,mmap,exit) fn main()->int=
  cli_argc()!=1?sys_exit(2):
  let p=sys_mmap_rw(4096) in p<=0?sys_exit(2):
  let n=iterate(ff_read,32,0,p) in
  sys_exit(ff_verify(p,n));
