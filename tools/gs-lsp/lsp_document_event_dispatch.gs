import "tools/gs-lsp/lsp_jsonrpc_frame.gs"
import "tools/gs-lsp/lsp_document_event_parser.gs"

/// Parse exactly one local framed document event; a framing failure invalidates any old ready token.
effect(mmap) fn lre_parse_single(p:int,f:int,buf:int,n:int)->int =
  p<=0 || f<=0 ? 33 :
  let q=lrp_put(lrp_put(p,14,0),3,0) in
  let fr=lrf_single(f,buf,n) in fr!=0 ? fr+(lrp_put(q,3,fr)&0) :
  lrp_parse_body(q,lrf_get(f,0),lrf_get(f,1));

/// Parse the next complete frame in a local byte stream, retaining the exact next offset.
effect(mmap) fn lre_parse_next(p:int,f:int,buf:int,n:int,off:int)->int =
  p<=0 || f<=0 ? 33 :
  let q=lrp_put(lrp_put(p,14,0),3,0) in
  let fr=lrf_next(f,buf,n,off) in fr!=0 ? fr+(lrp_put(q,3,fr)&0) :
  lrp_parse_body(q,lrf_get(f,0),lrf_get(f,1));
