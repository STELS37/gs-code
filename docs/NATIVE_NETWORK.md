# GS-owned network address and DNS primitives

`src/stdlib/net-address.gs` and `src/stdlib/dns.gs` implement numeric address conversion, DNS query construction, packet decompression, response matching and incremental DNS-over-TCP framing. They compose with the existing `src/stdlib/wire.gs` byte operations. Protocol behavior lives in GS, not in the build script or a host-language DNS package.

The same GS functions run in the semantic evaluator and checked Linux x86-64 executables. The current build adapter uses the existing Node-based toolchain. The resulting executables run without Node, libc, a dynamic linker or an interpreter. This module is a protocol layer, not a replacement for the socket scheduler, a recursive resolver or DNSSEC signature verification.

## Source APIs

All byte regions use packed little-endian u32 words. A byte count is distinct from the region's word count. DNS numeric fields and binary IP addresses use network byte order.

| Function | Result |
| --- | --- |
| `net_address(s,input,n,operation,family)` | Operation 0 parses numeric text to 4/16 network-order bytes; 1 formats binary input; 2 normalizes text. Family 4/6 is used for operation 1. |
| `dns_query(s,name,n,id,qtype)` | One-question IN query with recursion desired. A is type 1, AAAA is type 28. |
| `dns_decode(s,input,n)` | Expanded packet with the same header counts and record order. |
| `dns_response(s,input,query,n,queryN)` | Expanded packet accepted against the original one-question query, with a distinct truncation outcome. |
| `dns_response_envelope(s,input,query,n,queryN)` | Compact outcome envelope suitable for a process boundary. |
| `dns_tcp_init(s)` | Initializes persistent framing state. |
| `dns_tcp_feed(s,input,n)` | Consumes bytes up to the first complete frame and retains partial input state. |
| `dns_tcp_decode(s,input,n)` | Initializes and feeds a single chunk. |
| `dns_tcp_encode(s,input,n)` | Prefixes a DNS message with its two-byte TCP length. |

The first three words of a completed output region are status, output byte offset and output byte count. Address outputs start at byte 128. DNS query and TCP state outputs start at byte 192. A decoder reserves 48 metadata words and two words per input byte before its expanded output.

The public functions preserve `ints_len(s)`. The native proof checks this extent contract. It is not a claim that the whole DNS protocol or the compiler has been formally proven correct.

### Outcomes and capacity

Status 1 means complete. Status 2 means malformed data, 3 means insufficient caller-owned capacity, and 4 means invalid argument geometry. DNS response status 5 denotes a matching truncated response; status 6 denotes a response that does not match the query. TCP parsing additionally uses status 0 for incomplete input.

A failed operation publishes output count zero. Its caller can provide a larger region and repeat from retained input after a capacity outcome. For DNS decoding, the region size is:

```
48 + 2 * packetBytes + ceil(expandedOutputBudget / 4) words
```

Expanded packets can be larger than their compressed input. The caller selects the output budget; a compressed packet is not assumed to fit its expanded representation. An expanded inspection result can also exceed the maximum TCP message length, in which case it needs compression or another representation before transmission.

`dns_response_envelope` emits an eight-byte little-endian header: application status u32, payload length u32, then a fully accepted expanded packet. Non-success DNS outcomes contain the header only. This preserves the difference between truncation, mismatch and malformed data without exporting scratch space or partially decoded records. The region's outer status is 1 when this envelope was successfully produced.

### Numeric addresses

IPv4 uses four decimal octets. IPv6 accepts expanded and compressed forms and an embedded IPv4 suffix. Canonical output uses lowercase hex, the first longest zero run of length at least two, and mixed decimal notation for IPv4-mapped addresses. Brackets, interface zones and CIDR prefixes belong to endpoint/URI configuration rather than this numeric-address conversion API.

The implementation does not call a host address parser. Tests compare its outputs with independent fixtures, `net.isIP` admission and URL IPv6 serialization, including every IPv4 byte and all 256 patterns of zero/nonzero IPv6 hextets.

### DNS names and records

The query convenience API takes dotted byte labels, with an optional final dot; empty input or `.` selects the root. It preserves label case and bytes. IDNA conversion and zone-file escape notation are separate presentation transformations. Wire limits are 63 bytes per label and 255 bytes for an expanded name including its root terminator.

The decoder records each completed name's label boundaries and expanded suffixes. A compression pointer reuses a previously validated suffix instead of recursively chasing arbitrary offsets. Pointer aliases and references to names in earlier RDATA are supported. Forward pointers, loops, pointers into an unrecognized binary payload and pointers into the middle of a label are rejected. Work is bounded by actual packet/record sizes and the protocol's expanded-name limit.

The decoder expands owner names and embedded names in NS, MD, MF, CNAME, SOA, MB, MG, MR, PTR, MINFO, MX, RP, AFSDB, RT, PX, SRV, NAPTR, KX, DNAME, SIG/RRSIG, NXT/NSEC and SVCB/HTTPS layouts as applicable. HINFO and TXT character-string lengths are checked; IN A and AAAA payload sizes are checked. CHAOS A's name/address layout is handled separately. Unknown record data is retained byte-for-byte. These structural checks do not authenticate records or validate DNSSEC signatures.

Names retain their original case in expanded output. Response matching folds only ASCII letters and checks the transaction ID, response bit, opcode, question name, type and class. DNS RCODE values remain in the header, including valid negative responses. A matched response is not automatically an answer containing a usable address.

Peer address and port validation, unpredictable transaction IDs, retransmission scheduling and cache policy belong to the transport/resolver using these functions. The loopback integration test verifies the peer in its transport harness and passes all protocol processing through native GS executables.

### TCP framing

TCP has no message boundaries. `dns_tcp_feed` accepts prefix and payload splits at any byte and stops before a following frame in the same chunk. Metadata word 8 reports bytes consumed from the current chunk; word 9 reports bytes consumed for the whole frame. Word 2 remains zero until the complete payload arrives. A completed state consumes zero bytes on another feed; initialize the next state and pass the remaining chunk bytes for the next message.

The framing layer accepts DNS payload lengths 12 through 65535. It does not itself authenticate or decode the payload; pass a complete response through `dns_response` or `dns_response_envelope`.

## Native bundle

```sh
node scripts/build-native-network.mjs /tmp/gs-network
```

The builder creates one content-addressed directory with nine ELF programs, captured GS sources and a manifest containing source and image hashes and independent executable-verifier results. It writes into a temporary directory and publishes the complete directory with a rename. A repeated identical build reuses the verified result. A changed or corrupted existing artifact is detected rather than silently attributed to the manifest. Temporary staging files are cleaned on failure.

The executable input frame follows the existing checked region ABI: u64 little-endian region word counts, then u64 scalar arguments in declaration order, then packed region data in declaration order. A zero-owned entry omits the initial output region's data. Borrowed input is padded to complete u32 words; the separate byte-length scalar excludes padding.

For example, `dns-query.elf` receives five u64 values: output capacity in words, name input words, name bytes, transaction ID and query type; these are followed by the padded name bytes. `dns-response-envelope.elf` receives output words, response words, query words, response bytes and query bytes, followed by both padded input regions.

Most entries output their declared byte span. `dns-tcp-init.elf` outputs the complete initialized state. `dns-tcp-feed.elf` accepts and returns the complete state, allowing incremental calls across a process boundary. Its input includes the owned state bytes before the borrowed chunk. The manifest records this distinction. In-process GS callers can retain the owned region directly instead of serializing it.

Raw-span entries use the existing process ABI: exit 0 for a successful span, exit 2 for input/output or truncated-frame failures, and exit 3 for admission, representation or rejected output-span outcomes. Allocation and isolation failures use exits 4 and 5 respectively; each executable manifest records the complete mapping. Use the envelope entry when application outcome codes are needed. A successful envelope process can carry a non-success DNS status in its eight-byte header.

## Application and verification

`examples/native-dns.gs` selects A/AAAA from an application address family and exposes the compact response outcome. Its functions are compiled and executed as standalone checked programs by the integration tests.

```sh
node --test --test-concurrency=1 \
  test/native-wire.test.mjs \
  test/native-net-address.test.mjs \
  test/native-dns.test.mjs \
  test/native-dns-stream.test.mjs \
  test/native-network-bundle.test.mjs
```

Coverage includes address normalization, binary round trips, name suffix caching, compressed RDATA, malformed lengths and pointers, mismatched replies, matching truncated replies, byte-wise TCP input, pipelined input, full 65535-byte TCP payloads, caller-capacity failures, executable tampering, bundle idempotence and a real loopback UDP-to-TCP exchange. The loopback servers and OS sockets are test fixtures; query construction, framing, incremental payload assembly and response verification execute in GS-produced ELF programs with an empty `PATH`.

Protocol references: RFC 1035 (message format and TCP framing), RFC 5952 (IPv6 representation), RFC 3597 (unknown types and compression), RFC 5452 (response matching), and RFC 9267 (DNS parser failure patterns).
