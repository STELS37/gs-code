// Compose with src/stdlib/wire.gs and src/stdlib/dns.gs.
// Application policy selects A for IPv4 and AAAA for IPv6. The transport
// supplies its transaction ID and the raw bytes it received from its peer.
import std/dns

fn lookup_query(output:ints,hostname:ints,bytes:int,id:int,family:int)->ints
  ensures ints_len(result)==ints_len(output)
  = dns_query(output,hostname,bytes,id,family==4 ? 1 : family==6 ? 28 : 0);

// The result is an eight-byte outcome header and, on status 1, a complete
// expanded DNS packet. Status 5 requests a TCP retry, while status 6 means
// that the response does not belong to this query. No partial record data
// is published for either outcome.
fn lookup_reply(output:ints,packet:ints,query:ints,bytes:int,queryBytes:int)->ints
  ensures ints_len(result)==ints_len(output)
  = dns_response_envelope(output,packet,query,bytes,queryBytes);
