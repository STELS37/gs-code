.intel_syntax noprefix
.text

# Zero-libc x86-64 Linux HTTP/1.1 Request Builder, Header Lookup, Parser & Client
# Built directly on gs_rt_net.s, gs_rt_arena.s, gs_rt_fs.s.
#
# HttpResp struct (32 bytes):
#   [+0]  int64_t        status_code      (e.g. 200, 404)
#   [+8]  uint64_t       header_len       (bytes up to and including \r\n\r\n)
#   [+16] const uint8_t *body_ptr         (pointer inside response buffer)
#   [+24] uint64_t       body_len         (Content-Length or remaining bytes)
#
# Error codes:
#   0  = OK
#  -1  = Malformed HTTP status/headers / incomplete response
#  -2  = Socket / connect / send / recv error
#  -3  = Poll timeout
#  -4  = Chunked Transfer-Encoding (fail-closed)
#  -5  = Arena overflow

.global gs_http_build_get
.global gs_http_build_request
.global gs_http_find_header
.global gs_http_parse_response
.global gs_http_decode_chunked
.global gs_url_encode
.global gs_url_decode
.global gs_http_parse_query_param
.global gs_http_get_ipv4

.extern gs_sys_socket
.extern gs_sys_connect
.extern gs_sys_sendto
.extern gs_sys_recvfrom
.extern gs_sys_shutdown
.extern gs_sys_poll
.extern gs_sys_close
.extern gs_arena_init
.extern gs_arena_reset
.extern gs_arena_append_bytes
.extern gs_arena_append_cstr
.extern gs_arena_append_u8

# int64_t gs_http_build_get(Arena *req, const char *host, const char *path)
gs_http_build_get:
    push r12
    push r13
    push r14
    mov r12, rdi
    mov r13, rsi
    mov r14, rdx
    call gs_arena_reset

    mov rdi, r12
    lea rsi, [rip + h_get]
    call gs_arena_append_cstr
    test rax, rax
    js .hbg_err

    mov rdi, r12
    mov rsi, r14
    call gs_arena_append_cstr
    test rax, rax
    js .hbg_err

    mov rdi, r12
    lea rsi, [rip + h_ver_host]
    call gs_arena_append_cstr
    test rax, rax
    js .hbg_err

    mov rdi, r12
    mov rsi, r13
    call gs_arena_append_cstr
    test rax, rax
    js .hbg_err

    mov rdi, r12
    lea rsi, [rip + h_tail]
    call gs_arena_append_cstr
    test rax, rax
    js .hbg_err
    xor eax, eax
    jmp .hbg_out
.hbg_err:
    mov rax, -5
.hbg_out:
    pop r14
    pop r13
    pop r12
    ret

# int64_t gs_http_find_header(const uint8_t *buf, uint64_t hdr_len, const char *name,
#                             const uint8_t **val_out, uint64_t *vlen_out)
# Case-insensitive ASCII header lookup. Returns 1 if found, 0 if not found.
gs_http_find_header:
    push rbx
    push r12
    push r13
    push r14
    push r15
    mov r12, rdi            # buf
    mov r13, rsi            # hdr_len
    mov r14, rdx            # name (NUL-terminated)
    push rcx                # val_out
    push r8                 # vlen_out

    # skip request/status line to first '\n'
    xor rbx, rbx
.hf_skip0:
    cmp rbx, r13
    jge .hf_notfound
    cmp byte ptr [r12 + rbx], 10
    je .hf_line_start
    inc rbx
    jmp .hf_skip0

.hf_line_start:
    inc rbx
    cmp rbx, r13
    jge .hf_notfound
    cmp byte ptr [r12 + rbx], 13 # blank line end
    je .hf_notfound
    cmp byte ptr [r12 + rbx], 10
    je .hf_notfound

    # compare header name case-insensitively at rbx
    mov r15, rbx            # scan cursor
    xor ecx, ecx            # name idx
.hf_cmp:
    movzx eax, byte ptr [r14 + rcx]
    test al, al
    jz .hf_name_end
    cmp r15, r13
    jge .hf_notfound
    movzx edx, byte ptr [r12 + r15]
    # ASCII tolower both
    cmp al, 65
    jb .hf_t1
    cmp al, 90
    ja .hf_t1
    or al, 32
.hf_t1:
    cmp dl, 65
    jb .hf_t2
    cmp dl, 90
    ja .hf_t2
    or dl, 32
.hf_t2:
    cmp al, dl
    jne .hf_next_line
    inc r15
    inc ecx
    jmp .hf_cmp

.hf_name_end:
    cmp r15, r13
    jge .hf_notfound
    cmp byte ptr [r12 + r15], 58 # ':'
    jne .hf_next_line
    inc r15
    # skip leading SP/HTAB
.hf_ws:
    cmp r15, r13
    jge .hf_val_end
    movzx eax, byte ptr [r12 + r15]
    cmp al, 32
    je .hf_ws_adv
    cmp al, 9
    jne .hf_val_start
.hf_ws_adv:
    inc r15
    jmp .hf_ws
.hf_val_start:
    mov r9, r15             # val start
.hf_val_scan:
    cmp r15, r13
    jge .hf_val_end
    movzx eax, byte ptr [r12 + r15]
    cmp al, 13
    je .hf_val_end
    cmp al, 10
    je .hf_val_end
    inc r15
    jmp .hf_val_scan
.hf_val_end:
    sub r15, r9             # val len
    lea rax, [r12 + r9]     # val ptr
    pop r8                  # vlen_out
    pop rcx                 # val_out
    mov [rcx], rax
    mov [r8], r15
    mov eax, 1
    jmp .hf_ret

.hf_next_line:
    cmp rbx, r13
    jge .hf_notfound
    cmp byte ptr [r12 + rbx], 10
    je .hf_line_start
    inc rbx
    jmp .hf_next_line

.hf_notfound:
    pop r8
    pop rcx
    xor eax, eax
.hf_ret:
    pop r15
    pop r14
    pop r13
    pop r12
    pop rbx
    ret

# int64_t gs_http_parse_response(const uint8_t *buf, uint64_t len, HttpResp *out)
gs_http_parse_response:
    push rbx
    push r12
    push r13
    push r14
    sub rsp, 32             # [0]=val_ptr, [8]=val_len
    mov r12, rdi            # buf
    mov r13, rsi            # len
    mov r14, rdx            # HttpResp*

    # Require "HTTP/1." prefix (min 12 bytes: "HTTP/1.1 200")
    cmp r13, 12
    jb .hp_bad
    cmp dword ptr [r12], 0x50545448 # "HTTP"
    jne .hp_bad
    cmp word ptr [r12 + 4], 0x312F  # "/1"
    jne .hp_bad
    cmp byte ptr [r12 + 6], 46      # '.'
    jne .hp_bad
    cmp byte ptr [r12 + 8], 32      # ' '
    jne .hp_bad

    # Parse 3-digit status code at [r12+9..11]
    movzx eax, byte ptr [r12 + 9]
    sub eax, 48
    cmp eax, 9
    ja .hp_bad
    imul eax, eax, 100
    mov ebx, eax
    movzx eax, byte ptr [r12 + 10]
    sub eax, 48
    cmp eax, 9
    ja .hp_bad
    imul eax, eax, 10
    add ebx, eax
    movzx eax, byte ptr [r12 + 11]
    sub eax, 48
    cmp eax, 9
    ja .hp_bad
    add ebx, eax
    mov [r14], rbx          # out->status_code

    # Find "\r\n\r\n" header terminator
    xor rcx, rcx
.hp_scan:
    lea rax, [rcx + 3]
    cmp rax, r13
    jge .hp_bad
    cmp dword ptr [r12 + rcx], 0x0A0D0A0D # "\r\n\r\n"
    je .hp_found_hdr
    inc rcx
    jmp .hp_scan

.hp_found_hdr:
    add rcx, 4
    mov [r14 + 8], rcx      # out->header_len
    lea rax, [r12 + rcx]
    mov [r14 + 16], rax     # out->body_ptr
    mov rbx, r13
    sub rbx, rcx            # raw remaining body bytes
    mov [r14 + 24], rbx

    # Reject Transfer-Encoding: chunked (fail-closed)
    mov rdi, r12
    mov rsi, rcx
    lea rdx, [rip + hn_te]
    lea rcx, [rsp]
    lea r8, [rsp + 8]
    call gs_http_find_header
    test rax, rax
    jz .hp_chk_cl
    mov rdi, [rsp]
    mov rsi, [rsp + 8]
    cmp rsi, 7
    jb .hp_chk_cl
    cmp dword ptr [rdi], 0x6E756863 # "chun"
    jne .hp_chk_cl
    mov rax, -4             # fail-closed: chunked
    jmp .hp_out

.hp_chk_cl:
    # Check Content-Length header if present
    mov rdi, r12
    mov rsi, [r14 + 8]
    lea rdx, [rip + hn_cl]
    lea rcx, [rsp]
    lea r8, [rsp + 8]
    call gs_http_find_header
    test rax, rax
    jz .hp_ok
    mov rsi, [rsp]
    mov rcx, [rsp + 8]
    xor rax, rax
    test rcx, rcx
    jz .hp_bad
.hp_cl_loop:
    movzx edx, byte ptr [rsi]
    sub edx, 48
    cmp edx, 9
    ja .hp_bad
    imul rax, rax, 10
    add rax, rdx
    inc rsi
    dec rcx
    jnz .hp_cl_loop
    # Ensure received body >= Content-Length
    cmp rbx, rax
    jb .hp_bad
    mov [r14 + 24], rax     # exact Content-Length body_len
.hp_ok:
    xor eax, eax
    jmp .hp_out
.hp_bad:
    mov rax, -1
.hp_out:
    add rsp, 32
    pop r14
    pop r13
    pop r12
    pop rbx
    ret

# int64_t gs_http_get_ipv4(uint32_t ipv4_net, uint16_t port_net, const char *host,
#                          const char *path, uint64_t timeout_ms, Arena *resp_arena, HttpResp *out)
# Note: 7th arg (out) is on stack at [rsp + 8] upon entry.
gs_http_get_ipv4:
    push rbx
    push rbp
    push r12
    push r13
    push r14
    push r15
    sub rsp, 1088           # [0..15]: sockaddr_in; [16..23]: pollfd; [24..47]: req Arena; [48..1071]: req_buf[1024]
    mov r12, r9             # resp_arena
    mov r13, [rsp + 1144]   # 7th arg (6 pushes*8=48 + 1088 + ret=8 -> 1144)
    mov r14, r8             # timeout_ms

    # Build sockaddr_in
    mov word ptr [rsp], 2   # AF_INET
    mov [rsp + 2], si       # port_net (BE u16)
    mov [rsp + 4], edi      # ipv4_net (BE u32)
    mov qword ptr [rsp + 8], 0

    # Build GET request into local stack arena
    push rdx
    push rcx
    lea rdi, [rsp + 40]     # req Arena (shifted by 2 pushes)
    lea rsi, [rsp + 64]     # req_buf
    mov edx, 1024
    call gs_arena_init
    pop rcx
    pop rdx

    lea rdi, [rsp + 24]
    mov rsi, rdx            # host
    mov rdx, rcx            # path
    call gs_http_build_get
    test rax, rax
    js .hg_out

    # socket(AF_INET, SOCK_STREAM | SOCK_CLOEXEC, 0)
    mov edi, 2
    mov esi, 0x80001
    xor edx, edx
    call gs_sys_socket
    test rax, rax
    js .hg_net_err
    mov r15, rax            # fd

    # connect
    mov rdi, r15
    lea rsi, [rsp]
    mov edx, 16
    call gs_sys_connect
    test rax, rax
    jnz .hg_close_net_err

    # sendto full request
    mov rdi, r15
    lea rsi, [rsp + 48]
    mov rdx, [rsp + 40]     # req len
    xor ecx, ecx
    xor r8d, r8d
    xor r9d, r9d
    call gs_sys_sendto
    cmp rax, [rsp + 40]
    jne .hg_close_net_err

    # recv loop with poll timeout
    mov rdi, r12
    call gs_arena_reset
.hg_recv_loop:
    mov [rsp + 16], r15d    # pollfd.fd
    mov word ptr [rsp + 20], 1 # POLLIN
    mov word ptr [rsp + 22], 0
    lea rdi, [rsp + 16]
    mov esi, 1
    mov rdx, r14            # timeout_ms
    call gs_sys_poll
    test rax, rax
    jz .hg_close_timeout
    js .hg_close_net_err

    mov rbx, [r12 + 8]      # cap
    sub rbx, [r12 + 16]     # remaining
    test rbx, rbx
    jz .hg_close_oom

    mov rdi, r15
    mov rsi, [r12]
    add rsi, [r12 + 16]
    mov rdx, rbx
    xor ecx, ecx
    xor r8d, r8d
    xor r9d, r9d
    call gs_sys_recvfrom
    test rax, rax
    js .hg_close_net_err
    jz .hg_recv_done        # EOF
    add [r12 + 16], rax
    jmp .hg_recv_loop

.hg_recv_done:
    mov rdi, r15
    mov esi, 2              # SHUT_RDWR
    call gs_sys_shutdown
    mov rdi, r15
    call gs_sys_close

    # Parse response
    mov rdi, [r12]
    mov rsi, [r12 + 16]
    mov rdx, r13            # HttpResp*
    call gs_http_parse_response
    jmp .hg_out

.hg_close_timeout:
    mov rdi, r15
    call gs_sys_close
    mov rax, -3
    jmp .hg_out
.hg_close_oom:
    mov rdi, r15
    call gs_sys_close
    mov rax, -5
    jmp .hg_out
.hg_close_net_err:
    mov rdi, r15
    call gs_sys_close
.hg_net_err:
    mov rax, -2
.hg_out:
    add rsp, 1088
    pop r15
    pop r14
    pop r13
    pop r12
    pop rbp
    pop rbx
    ret

.section .rodata
h_get:      .asciz "GET "
h_ver_host: .asciz " HTTP/1.1\r\nHost: "
h_tail:     .asciz "\r\nConnection: close\r\nUser-Agent: gs-zero-libc/1.0\r\n\r\n"
hn_te:      .asciz "Transfer-Encoding"
hn_cl:      .asciz "Content-Length"

.text

# int64_t gs_http_decode_chunked(const uint8_t *src, uint64_t src_len, Arena *out)
# RFC 9112 chunked transfer-encoding decoder.
# Appends decoded body bytes into bounded Arena *out (caller resets if desired).
# Returns 0 on success, -1 on malformed/truncated framing, -5 on arena overflow.
gs_http_decode_chunked:
    push rbx
    push r12
    push r13
    push r14
    push r15
    mov r12, rdi            # src
    mov r13, rsi            # src_len
    mov r14, rdx            # Arena *out
    xor r15d, r15d          # pos = 0

.hdc_chunk:
    # parse 1+ hex digits for chunk size
    xor rbx, rbx            # chunk_size = 0
    xor ecx, ecx            # digit_count = 0
.hdc_hex:
    cmp r15, r13
    jge .hdc_bad
    movzx eax, byte ptr [r12 + r15]
    cmp al, 48              # '0'
    jb .hdc_hex_end
    cmp al, 57              # '9'
    jbe .hdc_dig09
    mov edx, eax
    or edx, 32              # ASCII tolower
    cmp dl, 97              # 'a'
    jb .hdc_hex_end
    cmp dl, 102             # 'f'
    ja .hdc_hex_end
    sub dl, 87              # 'a'->10..'f'->15
    mov eax, edx
    jmp .hdc_dig_acc
.hdc_dig09:
    sub eax, 48
.hdc_dig_acc:
    # guard overflow: reject if rbx >= 2^56
    mov rdx, rbx
    shr rdx, 56
    test rdx, rdx
    jnz .hdc_bad
    shl rbx, 4
    or rbx, rax
    inc rcx
    inc r15
    jmp .hdc_hex

.hdc_hex_end:
    test rcx, rcx
    jz .hdc_bad             # must have >= 1 hex digit
    # skip optional chunk-ext (;...) up to CR LF
    cmp byte ptr [r12 + r15], 59 # ';'
    jne .hdc_sz_crlf
.hdc_ext_skip:
    inc r15
    cmp r15, r13
    jge .hdc_bad
    cmp byte ptr [r12 + r15], 13
    jne .hdc_ext_skip
.hdc_sz_crlf:
    lea rax, [r15 + 1]
    cmp rax, r13
    jge .hdc_bad
    cmp byte ptr [r12 + r15], 13
    jne .hdc_bad
    cmp byte ptr [r12 + r15 + 1], 10
    jne .hdc_bad
    add r15, 2

    test rbx, rbx
    jz .hdc_last_chunk

    # ensure src has chunk_size + 2 bytes remaining (overflow-safe)
    mov rax, r13
    sub rax, r15
    cmp rax, rbx
    jb .hdc_bad
    sub rax, rbx
    cmp rax, 2
    jb .hdc_bad

    # append chunk payload into bounded Arena
    mov rdi, r14
    lea rsi, [r12 + r15]
    mov rdx, rbx
    call gs_arena_append_bytes
    test rax, rax
    js .hdc_oom
    add r15, rbx

    # require trailing CRLF after chunk payload
    cmp byte ptr [r12 + r15], 13
    jne .hdc_bad
    cmp byte ptr [r12 + r15 + 1], 10
    jne .hdc_bad
    add r15, 2
    jmp .hdc_chunk

.hdc_last_chunk:
    # optional trailer lines followed by blank CRLF
.hdc_trailer_line:
    lea rax, [r15 + 1]
    cmp rax, r13
    jge .hdc_bad
    cmp byte ptr [r12 + r15], 13
    jne .hdc_trailer_skip
    cmp byte ptr [r12 + r15 + 1], 10
    jne .hdc_bad
    xor eax, eax
    jmp .hdc_out
.hdc_trailer_skip:
    inc r15
    cmp r15, r13
    jge .hdc_bad
    cmp byte ptr [r12 + r15], 10
    jne .hdc_trailer_skip
    inc r15
    jmp .hdc_trailer_line

.hdc_oom:
    mov rax, -5
    jmp .hdc_out
.hdc_bad:
    mov rax, -1
.hdc_out:
    pop r15
    pop r14
    pop r13
    pop r12
    pop rbx
    ret

# int64_t gs_url_encode(const uint8_t *src, uint64_t src_len, Arena *out)
# RFC 3986 percent-encoding: keeps A-Z a-z 0-9 - . _ ~ literal, encodes others as %XX (uppercase).
# Returns 0 on success, -5 on arena overflow.
gs_url_encode:
    push rbx
    push r12
    push r13
    push r14
    mov r12, rdi            # src
    mov r13, rsi            # src_len
    mov r14, rdx            # Arena *out
    xor ebx, ebx            # idx = 0
.ue_loop:
    cmp rbx, r13
    jge .ue_ok
    movzx eax, byte ptr [r12 + rbx]
    # unreserved: 'A'..'Z', 'a'..'z', '0'..'9', '-', '.', '_', '~'
    cmp al, 45              # '-'
    je .ue_lit
    cmp al, 46              # '.'
    je .ue_lit
    cmp al, 95              # '_'
    je .ue_lit
    cmp al, 126             # '~'
    je .ue_lit
    cmp al, 48
    jb .ue_pct
    cmp al, 57
    jbe .ue_lit
    cmp al, 65
    jb .ue_pct
    cmp al, 90
    jbe .ue_lit
    cmp al, 97
    jb .ue_pct
    cmp al, 122
    jbe .ue_lit
.ue_pct:
    sub rsp, 8
    mov byte ptr [rsp], 37  # '%'
    mov ecx, eax
    shr ecx, 4
    lea rdx, [rip + ue_hex]
    mov cl, [rdx + rcx]
    mov [rsp + 1], cl
    and eax, 15
    mov al, [rdx + rax]
    mov [rsp + 2], al
    mov rdi, r14
    mov rsi, rsp
    mov edx, 3
    call gs_arena_append_bytes
    add rsp, 8
    test rax, rax
    js .ue_oom
    inc rbx
    jmp .ue_loop
.ue_lit:
    mov rdi, r14
    mov sil, al
    call gs_arena_append_u8
    test rax, rax
    js .ue_oom
    inc rbx
    jmp .ue_loop
.ue_ok:
    xor eax, eax
    jmp .ue_out
.ue_oom:
    mov rax, -5
.ue_out:
    pop r14
    pop r13
    pop r12
    pop rbx
    ret

# int64_t gs_url_decode(const uint8_t *src, uint64_t src_len, Arena *out)
# RFC 3986 percent-decoding (%XX case-insensitive hex).
# Returns 0 on success, -1 on truncated/invalid % escape, -5 on arena overflow.
gs_url_decode:
    push rbx
    push r12
    push r13
    push r14
    mov r12, rdi            # src
    mov r13, rsi            # src_len
    mov r14, rdx            # Arena *out
    xor ebx, ebx            # idx = 0
.ud_loop:
    cmp rbx, r13
    jge .ud_ok
    movzx eax, byte ptr [r12 + rbx]
    cmp al, 37              # '%'
    jne .ud_emit
    lea rcx, [rbx + 2]
    cmp rcx, r13
    jge .ud_bad
    movzx eax, byte ptr [r12 + rbx + 1]
    call .ud_hex_nib
    test ecx, ecx
    js .ud_bad
    shl ecx, 4
    mov edx, ecx
    movzx eax, byte ptr [r12 + rbx + 2]
    call .ud_hex_nib
    test ecx, ecx
    js .ud_bad
    or edx, ecx
    mov eax, edx
    add rbx, 2
.ud_emit:
    mov rdi, r14
    mov sil, al
    call gs_arena_append_u8
    test rax, rax
    js .ud_oom
    inc rbx
    jmp .ud_loop
.ud_ok:
    xor eax, eax
    jmp .ud_out
.ud_bad:
    mov rax, -1
    jmp .ud_out
.ud_oom:
    mov rax, -5
.ud_out:
    pop r14
    pop r13
    pop r12
    pop rbx
    ret

.ud_hex_nib:
    cmp al, 48
    jb .udh_bad
    cmp al, 57
    jbe .udh_09
    or al, 32
    cmp al, 97
    jb .udh_bad
    cmp al, 102
    ja .udh_bad
    movzx ecx, al
    sub ecx, 87
    ret
.udh_09:
    movzx ecx, al
    sub ecx, 48
    ret
.udh_bad:
    mov ecx, -1
    ret

# int64_t gs_http_parse_query_param(const uint8_t *q, uint64_t qlen, const char *key,
#                                   const uint8_t **val_out, uint64_t *vlen_out)
# Exact match on '&'-separated query string key=val (no leading '?').
# Returns 1 if found, 0 if not found.
gs_http_parse_query_param:
    push rbx
    push r12
    push r13
    push r14
    push r15
    mov r12, rdi            # q
    mov r13, rsi            # qlen
    mov r14, rdx            # key (NUL-terminated)
    push rcx                # val_out
    push r8                 # vlen_out
    xor ebx, ebx            # pos = 0
.qp_pair:
    cmp rbx, r13
    jge .qp_miss
    mov r15, rbx            # scan
    xor ecx, ecx            # key idx
.qp_kcmp:
    movzx eax, byte ptr [r14 + rcx]
    test al, al
    jz .qp_kend
    cmp r15, r13
    jge .qp_miss
    cmp [r12 + r15], al
    jne .qp_next_pair
    inc r15
    inc rcx
    jmp .qp_kcmp
.qp_kend:
    cmp r15, r13
    jge .qp_miss
    cmp byte ptr [r12 + r15], 61 # '='
    jne .qp_next_pair
    inc r15
    mov r9, r15             # val start
.qp_vscan:
    cmp r15, r13
    jge .qp_vend
    cmp byte ptr [r12 + r15], 38 # '&'
    je .qp_vend
    inc r15
    jmp .qp_vscan
.qp_vend:
    sub r15, r9             # val len
    lea rax, [r12 + r9]     # val ptr
    pop r8
    pop rcx
    mov [rcx], rax
    mov [r8], r15
    mov eax, 1
    jmp .qp_out
.qp_next_pair:
    cmp rbx, r13
    jge .qp_miss
    cmp byte ptr [r12 + rbx], 38 # '&'
    je .qp_after_amp
    inc rbx
    jmp .qp_next_pair
.qp_after_amp:
    inc rbx
    jmp .qp_pair
.qp_miss:
    pop r8
    pop rcx
    xor eax, eax
.qp_out:
    pop r15
    pop r14
    pop r13
    pop r12
    pop rbx
    ret

.section .rodata
ue_hex: .ascii "0123456789ABCDEF"
h_cl_hdr: .asciz "\r\nContent-Length: "
h_req_sp: .asciz " "
h_req_end: .asciz "\r\nConnection: close\r\nUser-Agent: gs-zero-libc/1.0\r\n\r\n"
.text

.extern gs_arena_append_u64_dec

# helper: check NUL-terminated string contains no control chars (< 0x20 or 0x7F) -> rejects CRLF injection
.hbr_chk_safe:
    xor ecx, ecx
.hbr_cs_l:
    movzx eax, byte ptr [rdi + rcx]
    test al, al
    jz .hbr_cs_ok
    cmp al, 32
    jb .hbr_cs_bad
    cmp al, 127
    je .hbr_cs_bad
    inc rcx
    jmp .hbr_cs_l
.hbr_cs_ok:
    xor eax, eax
    ret
.hbr_cs_bad:
    mov rax, -1
    ret

# int64_t gs_http_build_request(Arena *req, const char *method, const char *host,
#                               const char *path, int64_t content_len)
# Builds bounded HTTP/1.1 request with optional Content-Length (when content_len >= 0).
# Rejects empty method/host/path or CRLF/control-char injection with -1, arena overflow with -5.
gs_http_build_request:
    push r12
    push r13
    push r14
    push r15
    push rbx
    mov r12, rdi            # Arena *req
    mov r13, rsi            # method
    mov r14, rdx            # host
    mov r15, rcx            # path
    mov rbx, r8             # content_len

    # reject empty or control-char/CRLF-injected inputs
    cmp byte ptr [r13], 0
    je .hbr_bad
    cmp byte ptr [r14], 0
    je .hbr_bad
    cmp byte ptr [r15], 0
    je .hbr_bad
    mov rdi, r13
    call .hbr_chk_safe
    test rax, rax
    js .hbr_bad
    mov rdi, r14
    call .hbr_chk_safe
    test rax, rax
    js .hbr_bad
    mov rdi, r15
    call .hbr_chk_safe
    test rax, rax
    js .hbr_bad

    mov rdi, r12
    call gs_arena_reset

    mov rdi, r12
    mov rsi, r13
    call gs_arena_append_cstr
    test rax, rax
    js .hbr_oom
    mov rdi, r12
    lea rsi, [rip + h_req_sp]
    call gs_arena_append_cstr
    test rax, rax
    js .hbr_oom
    mov rdi, r12
    mov rsi, r15
    call gs_arena_append_cstr
    test rax, rax
    js .hbr_oom
    mov rdi, r12
    lea rsi, [rip + h_ver_host]
    call gs_arena_append_cstr
    test rax, rax
    js .hbr_oom
    mov rdi, r12
    mov rsi, r14
    call gs_arena_append_cstr
    test rax, rax
    js .hbr_oom

    test rbx, rbx
    js .hbr_tail
    mov rdi, r12
    lea rsi, [rip + h_cl_hdr]
    call gs_arena_append_cstr
    test rax, rax
    js .hbr_oom
    mov rdi, r12
    mov rsi, rbx
    call gs_arena_append_u64_dec
    test rax, rax
    js .hbr_oom

.hbr_tail:
    mov rdi, r12
    lea rsi, [rip + h_req_end]
    call gs_arena_append_cstr
    test rax, rax
    js .hbr_oom
    xor eax, eax
    jmp .hbr_out
.hbr_bad:
    mov rax, -1
    jmp .hbr_out
.hbr_oom:
    mov rax, -5
.hbr_out:
    pop rbx
    pop r15
    pop r14
    pop r13
    pop r12
    ret
