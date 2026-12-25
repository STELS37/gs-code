# Zero-libc pure-GS x86-64 runtime — Phase 15: RFC 4122 UUID & IPv4 primitives
# SysV AMD64 ABI, Intel syntax, freestanding, zero external deps.
# Note: gs_hex_encode / gs_hex_decode are already exported by gs_rt_crypto.s.
.intel_syntax noprefix
.text

.global gs_uuid_parse
.global gs_uuid_format
.global gs_ipv4_parse
.global gs_ipv4_format

.section .rodata
id_hex_lower:
    .ascii "0123456789abcdef"

.text

# Helper: al = ASCII hex char -> eax = 0..15 or -1
# Clobbers: eax
.id_hex_nibble:
    cmp al, 0x30
    jb .ihn_bad
    cmp al, 0x39
    jbe .ihn_digit
    or al, 0x20
    cmp al, 0x61
    jb .ihn_bad
    cmp al, 0x66
    ja .ihn_bad
    movzx eax, al
    sub eax, 87             # 'a' - 10
    ret
.ihn_digit:
    movzx eax, al
    sub eax, 48
    ret
.ihn_bad:
    mov eax, -1
    ret

# int64_t gs_uuid_parse(const uint8_t *src, uint64_t len, uint8_t out[16])
# Strict RFC 4122 hyphenated 36-char UUID parser (accepts 0-9, a-f, A-F).
# Hyphens required at indices 8, 13, 18, 23.
# Returns 16 on success, -1 on NULL/length/format/invalid char error.
gs_uuid_parse:
    test rdi, rdi
    jz .up_err
    test rdx, rdx
    jz .up_err
    cmp rsi, 36
    jne .up_err

    # Verify hyphens at 8, 13, 18, 23
    cmp byte ptr [rdi + 8], '-'
    jne .up_err
    cmp byte ptr [rdi + 13], '-'
    jne .up_err
    cmp byte ptr [rdi + 18], '-'
    jne .up_err
    cmp byte ptr [rdi + 23], '-'
    jne .up_err

    xor r8d, r8d            # src index (0..35)
    xor r9d, r9d            # out index (0..15)
.up_loop:
    cmp r9, 16
    jge .up_ok
    cmp byte ptr [rdi + r8], '-'
    jne .up_no_dash
    inc r8
.up_no_dash:
    movzx eax, byte ptr [rdi + r8]
    call .id_hex_nibble
    test eax, eax
    js .up_err
    mov r10d, eax
    shl r10d, 4
    movzx eax, byte ptr [rdi + r8 + 1]
    call .id_hex_nibble
    test eax, eax
    js .up_err
    or r10d, eax
    mov byte ptr [rdx + r9], r10b
    add r8, 2
    inc r9
    jmp .up_loop
.up_ok:
    mov rax, 16
    ret
.up_err:
    mov rax, -1
    ret

# int64_t gs_uuid_format(const uint8_t in[16], uint8_t *dst, uint64_t cap)
# Formats 16 raw bytes as lowercase hyphenated 36-char RFC 4122 UUID.
# Returns 36 on success, -1 on NULL ptr, -5 if cap < 36.
gs_uuid_format:
    test rdi, rdi
    jz .uf_err
    test rsi, rsi
    jz .uf_err
    cmp rdx, 36
    jb .uf_ovf

    lea r11, [rip + id_hex_lower]
    xor r8d, r8d            # in index (0..15)
    xor r9d, r9d            # dst index (0..35)
.uf_loop:
    cmp r8, 16
    jge .uf_ok
    # Emit '-' before byte indices 4, 6, 8, 10
    cmp r8, 4
    je .uf_dash
    cmp r8, 6
    je .uf_dash
    cmp r8, 8
    je .uf_dash
    cmp r8, 10
    je .uf_dash
    jmp .uf_byte
.uf_dash:
    mov byte ptr [rsi + r9], '-'
    inc r9
.uf_byte:
    movzx eax, byte ptr [rdi + r8]
    mov r10d, eax
    shr r10d, 4
    movzx r10d, byte ptr [r11 + r10]
    mov byte ptr [rsi + r9], r10b
    and eax, 15
    movzx eax, byte ptr [r11 + rax]
    mov byte ptr [rsi + r9 + 1], al
    add r9, 2
    inc r8
    jmp .uf_loop
.uf_ok:
    mov rax, 36
    ret
.uf_ovf:
    mov rax, -5
    ret
.uf_err:
    mov rax, -1
    ret

# int64_t gs_ipv4_parse(const uint8_t *src, uint64_t len, uint8_t out[4])
# Strict IPv4 dotted-quad parser:
# - Rejects NULL ptr, empty, leading zeros (e.g. "01", "00"), octet > 255,
#   wrong octet count, non-digit chars, trailing/leading dots or junk.
# Returns 4 on success, -1 on error.
gs_ipv4_parse:
    test rdi, rdi
    jz .ip4p_err
    test rdx, rdx
    jz .ip4p_err
    test rsi, rsi
    jz .ip4p_err

    xor r8d, r8d            # src index
    xor r9d, r9d            # octet index (0..3)
.ip4p_octet:
    cmp r8, rsi
    jae .ip4p_err           # unexpected end before digit

    movzx eax, byte ptr [rdi + r8]
    sub eax, 0x30
    cmp eax, 9
    ja .ip4p_err            # first char of octet must be '0'..'9'

    mov r10d, eax           # current octet value
    inc r8
    test eax, eax
    jnz .ip4p_digits        # non-zero first digit -> may have more digits

    # First digit was '0': next char MUST be '.' (for octets 0..2) or end (for octet 3)
    cmp r9, 3
    je .ip4p_check_end
    cmp r8, rsi
    jae .ip4p_err
    cmp byte ptr [rdi + r8], '.'
    jne .ip4p_err           # rejects leading zero like "01" or "00"
    mov byte ptr [rdx + r9], 0
    inc r8
    inc r9
    jmp .ip4p_octet

.ip4p_digits:
    cmp r8, rsi
    jae .ip4p_octet_end
    movzx eax, byte ptr [rdi + r8]
    cmp al, '.'
    je .ip4p_octet_end
    sub eax, 0x30
    cmp eax, 9
    ja .ip4p_err            # non-digit char
    imul r10d, r10d, 10
    add r10d, eax
    cmp r10d, 255
    ja .ip4p_err            # octet overflow > 255
    inc r8
    jmp .ip4p_digits

.ip4p_octet_end:
    mov byte ptr [rdx + r9], r10b
    cmp r9, 3
    je .ip4p_check_end_after
    cmp r8, rsi
    jae .ip4p_err           # missing remaining octets
    cmp byte ptr [rdi + r8], '.'
    jne .ip4p_err
    inc r8
    inc r9
    jmp .ip4p_octet

.ip4p_check_end:
    cmp r8, rsi
    jne .ip4p_err           # trailing junk after '0'
    mov byte ptr [rdx + r9], 0
    mov rax, 4
    ret

.ip4p_check_end_after:
    cmp r8, rsi
    jne .ip4p_err           # trailing dot or junk
    mov rax, 4
    ret

.ip4p_err:
    mov rax, -1
    ret

# int64_t gs_ipv4_format(const uint8_t in[4], uint8_t *dst, uint64_t cap)
# Formats 4 bytes as dotted-quad decimal IPv4 (no leading zeros).
# Returns written length (7..15) on success, -1 on NULL ptr, -5 if cap too small.
gs_ipv4_format:
    test rdi, rdi
    jz .ip4f_err
    test rsi, rsi
    jz .ip4f_err

    xor r8d, r8d            # octet index (0..3)
    xor r9d, r9d            # dst write cursor
.ip4f_loop:
    cmp r8, 4
    jge .ip4f_ok
    test r8, r8
    jz .ip4f_no_dot
    cmp r9, rdx
    jae .ip4f_ovf
    mov byte ptr [rsi + r9], '.'
    inc r9
.ip4f_no_dot:
    movzx eax, byte ptr [rdi + r8]
    cmp eax, 100
    jae .ip4f_3dig
    cmp eax, 10
    jae .ip4f_2dig
    # 1 digit
    cmp r9, rdx
    jae .ip4f_ovf
    add al, 0x30
    mov byte ptr [rsi + r9], al
    inc r9
    jmp .ip4f_next
.ip4f_2dig:
    lea r10, [r9 + 2]
    cmp r10, rdx
    ja .ip4f_ovf
    mov ecx, 10
    push rdx
    xor edx, edx
    div ecx                 # eax = tens, edx = ones
    add al, 0x30
    mov byte ptr [rsi + r9], al
    add dl, 0x30
    mov byte ptr [rsi + r9 + 1], dl
    pop rdx
    add r9, 2
    jmp .ip4f_next
.ip4f_3dig:
    lea r10, [r9 + 3]
    cmp r10, rdx
    ja .ip4f_ovf
    mov ecx, 100
    push rdx
    xor edx, edx
    div ecx                 # eax = hundreds, edx = rem (0..99)
    add al, 0x30
    mov byte ptr [rsi + r9], al
    mov eax, edx
    xor edx, edx
    mov ecx, 10
    div ecx                 # eax = tens, edx = ones
    add al, 0x30
    mov byte ptr [rsi + r9 + 1], al
    add dl, 0x30
    mov byte ptr [rsi + r9 + 2], dl
    pop rdx
    add r9, 3
.ip4f_next:
    inc r8
    jmp .ip4f_loop
.ip4f_ok:
    mov rax, r9
    ret
.ip4f_ovf:
    mov rax, -5
    ret
.ip4f_err:
    mov rax, -1
    ret
