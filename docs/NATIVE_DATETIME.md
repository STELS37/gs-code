# GS-owned datetime and clock runtime

The calendar, timestamp parser, formatting, deadline decisions and retry policy
are authored in `src/stdlib/datetime.gs`. The Linux clock instruction templates
and operation plan are authored in `src/selfhost/elf-clock.gs`, composed with the
existing `src/selfhost/elf.gs` protocol. `examples/native-deadline.gs` is an
executable scheduling slice, not a JavaScript implementation of that policy.

The build produces eleven calendar, HTTP-date and scheduling ELF programs,
eleven matching Wasm modules, and four Linux clock ELF programs. The ELF target is Linux x86-64.
The Wasm calendar kernels have no function imports; their single import is
`env.memory`. Clock acquisition and waiting are Linux-specific in this slice.

## Build and run

From the project root:

```sh
node scripts/build-native-datetime.mjs /tmp/gs-datetime
/tmp/gs-datetime/gs-clock-calendar-input.elf |
  /tmp/gs-datetime/gs-datetime-timespec.elf
```

The second command obtains the current kernel realtime clock and prints UTC as
`YYYY-MM-DDTHH:MM:SS.nnnnnnnnnZ`. Both processes are native GS-owned ELF images.
A shell connects the pipe; it does not implement the clock or calendar logic.
The nine digits preserve the kernel timespec value, rather than asserting a
physical clock accuracy of one nanosecond. No trailing newline is added.

The bootstrap builder still uses Node.js and the current GS compiler modules.
The resulting ELF images do not load Node.js, an interpreter, libc or a dynamic
linker. This slice does not claim completion of whole-compiler self-hosting.

`manifest.json` records source and artifact hashes, entry names, memory layout,
scalar admission domains, runtime properties and replay status. The builder
compiles and independently replays all images before writing output files;
individual files are replaced atomically and the manifest is published last.
Reproduction means equality to the current source-driven compiler output, not a
proof about the Linux kernel or arbitrary application integration.

To build the existing resident request protocol instead of one-shot calendar
processes, supply its arena size in bytes:

```sh
node scripts/build-native-datetime.mjs /tmp/gs-datetime-resident 65536
```

The four clock executables remain one-shot. The direct clock-to-calendar pipe
uses the one-shot build because the resident formatter has framed output.

## Calendar and timestamp semantics

Dates use the proleptic Gregorian calendar with astronomical year zero. The
four-digit year representation covers 0000 through 9999. Negative Unix epochs,
century leap-year rules and UTC offset crossings use Euclidean day division.
The environment's locale and `TZ` setting do not participate in calculations.

`dt_parse(state, input)` consumes ASCII timestamp bytes represented as `ints`.
It recognizes the RFC 3339 core timestamp syntax, including lowercase `t`/`z`,
numeric offsets and decimal fractions. It rejects nonexistent dates, 24-hour
clock overflow, missing delimiters and unconsumed trailing bytes. RFC 9557
bracketed annotations and IANA timezone rules are separate future integrations;
this module implements fixed numeric offsets rather than a timezone database.

Fractions can have more than nine digits. The state retains the input span and
length, the first nine digits scaled to nanoseconds, and whether any later digit
is nonzero. Callers retaining exact lexical fractions also retain that input.
`dt_unix_millis_floor` explicitly floors to milliseconds, including before 1970;
`dt_millis_exact` reports whether that conversion preserved the complete instant.
The deadline example uses this distinction so that a submillisecond deadline is
not reported due at the beginning of its containing millisecond.

The spelling of `Z`, `+00:00` and `-00:00` is preserved separately from offset
arithmetic. Consumers can apply the local-offset interpretation described in
RFC 3339 and its update RFC 9557 without losing the original form.

### Parsed state

The parser uses 16 integer cells. Cells after the header remain caller-owned.

| Cell | Meaning |
| --- | --- |
| 0 | Semantic status |
| 1 | UTC day relative to 1970-01-01 |
| 2 | UTC second within that day |
| 3 | Nanoseconds from the first nine fractional digits |
| 4 | Signed numeric offset in minutes |
| 5 | Offset spelling: 0 numeric, 1 `Z`/`z`, 2 `-00:00` |
| 6, 7 | Fraction start and digit count in the original input |
| 8 | Nonzero fractional tail beyond nine digits |
| 9 | Leap-second label marker |
| 10..15 | Local year, month, day, hour, minute, second |

Statuses are `1` complete, `2` syntax, `3` range, `4` insufficient workspace,
and `5` leap label awaiting UTC-day adjustment data. Errors clear the available
header cells so a reused buffer cannot expose a previous successful timestamp.
An empty buffer is reported as status 4 by `dt_status`.

A `:60` label must map to the end of a UTC day. It remains status 5 until the
caller supplies that day's actual announced leap adjustment to
`dt_resolve_leap(state, adjustment)`. The adjustment may be -1, 0 or +1. Positive
and negative leap validation is independent of a hardcoded, aging date table.
Even a confirmed leap label is not silently mapped to a duplicate POSIX second.
`dt_unix_millis_floor` returns the sentinel `-9007199254740991` for an invalid
state or leap label; callers can inspect status and marker before conversion.

### Formatting and civil projection

`dt_civil(state, millis, offset)` converts a POSIX millisecond instant to local
civil fields at a fixed offset while retaining its UTC day and second.

`dt_format_utc(state, millis)` writes 24 ASCII characters with three fractional
digits. Its workspace has at least 32 cells. `dt_format_timespec(state, seconds,
nanoseconds)` writes 30 characters with nine fractional digits and uses at least
38 cells; the packaged target reserves 40. The formatting header is status at
cell 0, output start at cell 1, and output character count at cell 2. Payload
begins at cell 8. The ordinary native `outputSlice` projection emits those cells
as bytes, so applications need no second string formatter.

## HTTP date and retry policy

The HTTP-date projection uses the same Gregorian calendar and parsed-state
layout. `dt_http_parse(state, input, now)` accepts IMF-fixdate, RFC 850
and asctime wire forms (RFC 9110 section 5.6.7). It validates the weekday,
date, time, delimiters and case; the HTTP year range is 1900–9999 following
the Internet Message Format calendar semantics. RFC 850 uses the caller's
reference UTC millisecond instant to select the two-digit year, including the
month/day/time boundary at fifty years. There is no implicit host clock.
For a reference anniversary on February 29, the comparison is by the
civil month/day/time tuple. A leap-second label keeps status 5 and the
existing leap evidence requirement rather than becoming a duplicate epoch.

`dt_http_format(state, millis)` emits the 29-byte IMF-fixdate spelling.
It floors the POSIX instant to seconds, uses the existing output span
header at cells 0–2 and starts the ASCII payload at cell 8. It uses a
37-cell workspace and shares the same civil projection as RFC 3339.

`dt_http_retry_after(state, input, now, cap)` implements the wire
`Retry-After` field (RFC 9110 section 10.2.3): nonempty decimal
delay-seconds or HTTP-date. It returns the same date status/header and
a millisecond delay at cell 16, clamped to [0, cap]. Decimal inputs use
one saturating scan and do not accept a malformed suffix after reaching
the cap. For decimal input the date fields are zeroed. On malformed,
unrepresentable or unresolved leap input the delay is zero and the status
distinguishes the result from an accepted zero delay. The source works
with GS integers; the packaged s32 cell target admits a signed 32-bit cap.
It does not implement JSON body-level retry metadata or transport header
extraction.

This is the native alternative for the header-date calculation in
GreenChat `clients/sdk/bot-api/src/client.js::retryAfterMs`. Its current
JavaScript fallback accepts additional numeric and date spellings; the GS
operation follows the HTTP wire grammar. The caller-supplied cap preserves
the 60,000 ms policy for conforming header values. The production SDK was
not modified.

## Scheduling operations

`dt_due(now, deadline, enabled)` implements enabled deadline comparison.
`dt_lease_expired(now, acquired, ttl)` consumes samples from the same monotonic
clock domain; a backward sample does not prematurely expire the lease.

`dt_retry_delay(attempt, initial, cap)` computes capped exponential delay using
GS integers. `dt_retry_into` exposes the same transition in a native owned
region with status and delay in its first two cells. The transition returns
unchanged state at its fixed point. The existing native iteration machinery
then stops work even when the supplied attempt count is extremely large.
There is no artificial attempt-count clamp in the GS policy.

`dt_next_daily(now, offset, hour, minute, second)` returns the next strictly
later occurrence at a fixed numeric offset. Named timezone transitions are not
inferred from that offset. At exact equality it selects the following day.

`deadline_evaluate` composes parsing and the deadline decision in GS. Its
19-cell result extends the parsed header with valid POSIX instant at cell 16,
due at cell 17, and exact millisecond representation at cell 18. Invalid or leap
labels cannot accidentally become due because of a conversion sentinel.

## ELF calendar request ABI

All values are little-endian. A request starts with each region's unsigned
64-bit cell count, followed by the signed 64-bit scalar arguments. Read-only
region contents then follow in region order. Owned output workspaces use the
existing `zeroOwned` ABI: their cell count is supplied, but their initial payload
is omitted and initialized by the native process. Calendar input bytes occupy
signed 32-bit cells; the retry state uses signed 64-bit cells.

| Program suffix | Workspace | Additional region | Scalar arguments | Output |
| --- | ---: | --- | --- | --- |
| `parse` | 16 | Timestamp bytes as s32 cells | None | Parsed s32 cells |
| `format` | 32 | None | millis | ASCII timestamp |
| `timespec` | 40 | None | seconds, nanoseconds | ASCII timestamp |
| `civil` | 16 | None | millis, offset | Parsed s32 cells |
| `deadline` | 19 | Timestamp bytes as s32 cells | now | Parsed and decision s32 cells |
| `retry` | 2 | None | attempt, initial, cap | Status and delay as i64 cells |
| `lease` | 0 | None | now, acquired, ttl | One i64 boolean |
| `daily` | 0 | None | now, offset, hour, minute, second | One i64 instant |
| `http-parse` | 16 | HTTP-date as s32 cells | now | Parsed s32 cells |
| `http-format` | 37 | None | millis | ASCII IMF-fixdate |
| `http-retry-after` | 17 | Header value as s32 cells | now, cap | Parsed s32 cells plus delay |

Files are named `gs-datetime-SUFFIX.elf`. For `lease` and `daily`, the leading
zero region count is still present. Scalar ranges in the artifact manifest are
the actual admitted machine domains. These machine representations are distinct
from the source language's arbitrary-precision integer semantics.

The resident form concatenates ordinary requests and emits the existing native
response frame: unsigned 64-bit transport status, unsigned 64-bit payload byte
count, then payload. A semantic parse status remains inside its returned cells.
A formatting rejection produces transport status 3 and no text; subsequent
resident requests still execute. EOF between complete requests ends cleanly;
truncated requests are I/O failures rather than successful partial values.

## WebAssembly ABI

Files `gs-datetime-SUFFIX.wasm` contain the same GS logic compiled through the
canonical record-buffer backend. Supply `env.memory`. Regions are passed as
`(cellCount, byteBase)` pairs, followed by scalars. The main named entry uses
64-bit integer scalars; the additional `ENTRY$word` export uses the exact
`wordSignature` recorded in the manifest. In JavaScript host glue, i64 parameters
are BigInt and i32 parameters are Number. No calendar logic is supplied by the
host. Other Wasm hosts can use the same memory and function ABI.

Owned region calls update the selected memory range and return the canonical
change flag, not the semantic status. Inspect cell 0 for the latter. Scalar
entries return their scalar result. Format output is a span of integer cells;
read its header to expose text in the host. Admission checks reject writable
aliases and out-of-memory spans before stores. The host provides workspace
memory; the Wasm form does not use the ELF `zeroOwned` stream protocol.

## Native clock boundary

`gs-clock-snapshot.elf` needs no input and writes three consecutive Linux
`timespec` pairs: realtime, monotonic, boottime. Each pair is signed i64 seconds
followed by signed i64 nanoseconds, making 48 bytes total. Samples are sequential,
not an atomic simultaneous snapshot. Realtime serves civil timestamps;
monotonic serves elapsed durations; boottime also includes system suspension.

`gs-clock-sleep-monotonic.elf` and `gs-clock-sleep-boottime.elf` accept a 16-byte
absolute deadline in their named domain. They call `clock_nanosleep` with
`TIMER_ABSTIME`, reuse the same deadline after EINTR, and return a 16-byte clock
sample after waking. Partial reads/writes reuse the existing GS ELF transport.
A deadline already passed returns without extending it by a new relative wait.

`gs-clock-calendar-input.elf` writes a 24-byte request for the one-shot timespec
formatter: workspace count 40, realtime seconds, realtime nanoseconds. This is
the direct pipe shown above, with no host arithmetic or serialization step.

Clock exit codes are 0 success, 2 I/O failure, 3 malformed timespec, 5 native
isolation setup failure, and 6 clock syscall failure. The clock compiler uses
the existing ELF linker, header builder and effect-filter mechanism. Its source
plan supplies the added clock effects. No parallel linking or sandbox framework
was introduced. The low-level builder retains the existing optional isolation
selection rather than coupling calendar semantics to one deployment policy.

## Verification

```sh
node --test test/native-datetime.test.mjs \
  test/native-datetime-machine.test.mjs \
  test/native-datetime-wasm.test.mjs \
  test/native-clock-machine.test.mjs
```

The four files exercise pure GS/generated-host parity, Wasm and actual native
execution. The native test covers every one of the 146097 days in a complete
400-year Gregorian cycle in both directions: 292194 native date operations,
compared with independent Date arithmetic. Additional cases cover years 0000
and 9999, negative epochs, offsets, long fractions, leap labels, invalid inputs,
small workspaces, fixed-point retries, native sleeps, deterministic artifact
replay, modified-image rejection, and the direct kernel-clock pipeline.

The HTTP-date extension adds 146,097 IMF formatting and 146,097 parsing
operations against independent UTC dates, 9,607 valid obsolete-form and
rolling-year comparisons, malformed and leap labels, decimal overflow and
post-saturation syntax validation. The corresponding Wasm checks exercise
the same source and unchanged adjacent memory, including writable alias
rejection.

These checks establish the tested runtime slice. They do not mean that Office
Managers or GreenChat have already replaced their production scheduling layer.
The pure APIs and native artifacts provide the integration boundary for that
migration without editing the applications' currently parallel workstreams.

## Shared calendar arithmetic economy

The year domain of the calendar is 0 through 9999. For the bounded numerator
(0 <= n <= 10400), the century quotient is computed by multiplying by
5243 and shifting right 19 bits. This is exact, not an approximation:
5243 * 100 = 2^19 + 12, and 12 * n < 2^19. The fractional excess over
n/100 is strictly less than 1/100, so it cannot cross the next integer
even when the remainder is 99. The maximum product is 54,527,200,
which fits u32. Dividing the resulting nonnegative century quotient by
four gives the exact quotient by 400. Outside the bounded interval the
existing general quotient remains available. Month selection computes the
year origin and leap adjustment once and shares the month offset function
with forward date conversion.

The independent arithmetic test enumerates all 10,401 reciprocal inputs,
all 10,000 years and the first and last days of all 120,000 months. The full
native 400-year cycle tests and Wasm parity checks remain unchanged.

An optional A/B benchmark builds both source revisions using the same
current compiler and resident ELF ABI, validates their output against
independent UTC dates, then compares byte-identical results in alternating
runs. To reproduce against the HTTP-date integration baseline:

```sh
baseline=$(mktemp)
git show 357212ea594064b54cd2666ad101f3608e3cb679:src/stdlib/datetime.gs > "$baseline"
node scripts/benchmark-native-datetime.mjs "$baseline" 8192 7
rm -f "$baseline"
```

Observed on DE3, AMD EPYC-Genoa, Linux x86-64, with 8,192 dates per batch
spread across 1900–9999 and seven samples per implementation:

| Operation | Baseline median (ms) | Candidate median (ms) | Baseline ELF (bytes) | Candidate ELF (bytes) |
| --- | ---: | ---: | ---: | ---: |
| ISO format | 461.90 | 126.30 | 18,744 | 20,035 |
| ISO parse | 78.23 | 78.12 | 26,018 | 27,009 |
| HTTP format | 486.63 | 133.61 | 20,464 | 21,755 |
| HTTP parse | 162.48 | 110.88 | 31,448 | 33,508 |

Formatting is approximately 3.65x faster in this workload. Parsing
includes resident transport and shows little change for ISO; HTTP parsing
timings vary substantially, so its observed improvement is not a general
speedup guarantee. The ELF size increase is the cost of keeping general
fallbacks alongside the exact fast paths. Wall time includes process startup
and I/O but excludes compilation, request construction and oracle checks.
The benchmark reports all samples, source/image/output hashes and image sizes.
These are host measurements, not formal proof of latency or energy savings.

## Standards references

- RFC 3339: https://www.rfc-editor.org/rfc/rfc3339.html
- HTTP-date and Retry-After: https://www.rfc-editor.org/rfc/rfc9110.html#section-5.6.7 and https://www.rfc-editor.org/rfc/rfc9110.html#section-10.2.3
- Internet Message Format calendar semantics: https://www.rfc-editor.org/rfc/rfc5322.html#section-3.3
- RFC 9557, section 2: https://www.rfc-editor.org/rfc/rfc9557.html
- Linux clock domains: https://man7.org/linux/man-pages/man2/clock_gettime.2.html
- Linux absolute sleep: https://man7.org/linux/man-pages/man2/clock_nanosleep.2.html
- Linux syscall ABI: https://git.kernel.org/pub/scm/linux/kernel/git/torvalds/linux.git/tree/arch/x86/entry/syscalls/syscall_64.tbl
