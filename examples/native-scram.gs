// A PostgreSQL login application expressed entirely in GS.
// Supply a complete backend frame as a borrowed byte window. For the
// native pg_receive result, base and n are receiver header words 1 and 2.
// The caller sends the returned byte span and retains s for the next frame.
// Credentials are prepared bytes; nonce and binding belong to the actual
// connection. The static packed literal is the PostgreSQL binding name
// "tls-server-end-point", not a credential or a fixed connection value.
// State phase 5 means the server signature and AuthenticationOk both passed.
import std/scram

fn native_scram_login(s:ints,frame:ints,base:int,n:int,user:ints,userBytes:int,password:ints,passwordBytes:int,
  nonce:ints,nonceBytes:int,binding:ints,bindingBytes:int,maxIterations:int,bindingMode:int)->ints
  ensures ints_len(result)==ints_len(s)
  = pg_scram_step_range(s,frame,base,n,user,userBytes,nonce,nonceBytes,
      ints(762539124,1987208563,1697477221,1882023022,1953393007),bindingBytes==0?0:20,
      binding,bindingBytes,password,passwordBytes,maxIterations,bindingMode);
fn native_scram_authenticated(s:ints)->bool =
  ints_get(s,0,0)==1&&ints_get(s,3,0)==5;
