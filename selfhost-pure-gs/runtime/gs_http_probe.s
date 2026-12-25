.intel_syntax noprefix
.text
.global _start

# Standalone Zero-Libc HTTP/1.1 Health Probe (`gs_http_probe.elf`)
# Replaces curl loopback/IPv4 health checks with strict JSON output.
# Usage: gs_http_probe.elf <ipv4> <port> <path> [timeout_ms]
# Output: {"ok":1,"status":200,"body_bytes":N,"sha256":"..."}
# Exit codes: 0 = 2xx OK, 1 = non-2xx HTTP status, 2 = invalid args / net / parse error

.extern gs_http_get_ipv4
.extern gs_arena_init
.extern gs_arena_append_u8
.extern gs_arena_append_i64_dec
.extern gs_json_emit_kv_i64
.extern gs_json_emit_kv_str
.extern gs_json_validate_strict
.extern gs_sha256
.extern gs_hex_encode
.extern gs_sys_write_all
.extern gs_sys_exit_group

_start:
    mov r12, [rsp]          # argc
    cmp r12, 4
    jl .err_exit

    # Parse IPv4 dotted quad argv[1] into BE uint32
    mov rsi, [rsp + 16]
    call .parse_ipv4
    test rax, rax
    js .err_exit
    mov r13d, eax           # ipv4_net (BE u32)

    # Parse port argv[2] into BE uint16
    mov rsi, [rsp + 24]
    call .parse_u64
    test rax, rax
    js .err_exit
    cmp rax, 65535
    ja .err_exit
    xchg al, ah             # host -> network byte order (u16)
    movzx r14d, ax          # port_net

    # Optional timeout_ms argv[4] (default 3000)
    mov r15d, 3000
    cmp r12, 5
    jl .do_get
    mov rsi, [rsp + 40]
    call .parse_u64
    test rax, rax
    js .err_exit
    mov r15, rax

.do_get:
    lea rdi, [rip + resp_arena]
    lea rsi, [rip + resp_buf]
    mov edx, 65536
    call gs_arena_init

    mov edi, r13d           # ipv4_net
    mov esi, r14d           # port_net
    mov rdx, [rsp + 16]     # host = argv[1]
    mov rcx, [rsp + 32]     # path = argv[3]
    mov r8, r15             # timeout_ms
    lea r9, [rip + resp_arena]
    lea rax, [rip + http_resp]
    push rax                # 7th arg (HttpResp*)
    call gs_http_get_ipv4
    add rsp, 8
    test rax, rax
    jnz .err_exit

    # Hash body with standalone FIPS 180-4 SHA-256
    mov rdi, [rip + http_resp + 16] # body_ptr
    mov rsi, [rip + http_resp + 24] # body_len
    lea rdx, [rip + digest]
    call gs_sha256

    lea rdi, [rip + digest]
    mov esi, 32
    lea rdx, [rip + hex_sha]
    call gs_hex_encode

    # Determine ok = 1 if 200 <= status <= 299 else 0
    mov rbx, [rip + http_resp]      # status_code
    xor r12d, r12d
    cmp rbx, 200
    jl .emit
    cmp rbx, 299
    jg .emit
    mov r12d, 1

.emit:
    lea rdi, [rip + out_arena]
    lea rsi, [rip + out_buf]
    mov edx, 512
    call gs_arena_init

    lea rdi, [rip + out_arena]
    mov sil, 0x7B           # '{'
    call gs_arena_append_u8

    lea rdi, [rip + out_arena]
    lea rsi, [rip + k_ok]
    mov edx, 2
    mov rcx, r12
    call gs_json_emit_kv_i64

    lea rdi, [rip + out_arena]
    mov sil, 0x2C
    call gs_arena_append_u8

    lea rdi, [rip + out_arena]
    lea rsi, [rip + k_status]
    mov edx, 6
    mov rcx, rbx
    call gs_json_emit_kv_i64

    lea rdi, [rip + out_arena]
    mov sil, 0x2C
    call gs_arena_append_u8

    lea rdi, [rip + out_arena]
    lea rsi, [rip + k_bytes]
    mov edx, 10
    mov rcx, [rip + http_resp + 24]
    call gs_json_emit_kv_i64

    lea rdi, [rip + out_arena]
    mov sil, 0x2C
    call gs_arena_append_u8

    lea rdi, [rip + out_arena]
    lea rsi, [rip + k_sha]
    mov edx, 6
    lea rcx, [rip + hex_sha]
    mov r8d, 64
    call gs_json_emit_kv_str

    lea rdi, [rip + out_arena]
    mov sil, 0x7D           # '}'
    call gs_arena_append_u8

    # Self-verify strict JSON
    lea rdi, [rip + j_scratch]
    lea rsi, [rip + j_sbuf]
    mov edx, 512
    call gs_arena_init

    lea rdi, [rip + out_buf]
    mov rsi, [rip + out_arena + 16]
    lea rdx, [rip + j_scratch]
    call gs_json_validate_strict
    test rax, rax
    jnz .err_exit

    lea rdi, [rip + out_arena]
    mov sil, 10
    call gs_arena_append_u8

    mov edi, 1
    lea rsi, [rip + out_buf]
    mov rdx, [rip + out_arena + 16]
    call gs_sys_write_all

    xor edi, edi
    test r12d, r12d
    jnz .exit_now
    mov edi, 1
.exit_now:
    call gs_sys_exit_group

.err_exit:
    mov edi, 2
    call gs_sys_exit_group

# internal: parse decimal u64 at rsi, returns >=0 or -1
.parse_u64:
    xor rax, rax
    movzx ecx, byte ptr [rsi]
    test cl, cl
    jz .pu_bad
.pu_loop:
    movzx ecx, byte ptr [rsi]
    test cl, cl
    jz .pu_ok
    sub ecx, 48
    cmp ecx, 9
    ja .pu_bad
    imul rax, rax, 10
    add rax, rcx
    inc rsi
    jmp .pu_loop
.pu_ok:
    ret
.pu_bad:
    mov rax, -1
    ret

# internal: parse IPv4 dotted quad at rsi into BE uint32 in eax (or -1)
.parse_ipv4:
    xor r8d, r8d            # result (bytes shifted in)
    mov r9d, 0              # octet index 0..3
.ip_oct:
    xor eax, eax            # octet val
    xor r10d, r10d          # digit count
.ip_dig:
    movzx ecx, byte ptr [rsi]
    cmp cl, 48
    jb .ip_sep
    cmp cl, 57
    ja .ip_sep
    sub ecx, 48
    imul eax, eax, 10
    add eax, ecx
    inc r10d
    inc rsi
    jmp .ip_dig
.ip_sep:
    test r10d, r10d
    jz .ip_bad
    cmp eax, 255
    ja .ip_bad
    # store byte at little-endian shift r9*8 (gives network byte order in uint32!)
    mov ecx, r9d
    shl ecx, 3
    shl eax, cl
    or r8d, eax
    cmp r9d, 3
    je .ip_end
    cmp byte ptr [rsi], 46  # '.'
    jne .ip_bad
    inc rsi
    inc r9d
    jmp .ip_oct
.ip_end:
    cmp byte ptr [rsi], 0
    jne .ip_bad
    mov eax, r8d
    ret
.ip_bad:
    mov rax, -1
    ret

.section .rodata
k_ok:     .ascii "ok"
k_status: .ascii "status"
k_bytes:  .ascii "body_bytes"
k_sha:    .ascii "sha256"

.bss
.align 8
resp_arena: .skip 24
out_arena:  .skip 24
j_scratch:  .skip 24
http_resp:  .skip 32
digest:     .skip 32
hex_sha:    .skip 64
resp_buf:   .skip 65536
out_buf:    .skip 512
j_sbuf:     .skip 512
