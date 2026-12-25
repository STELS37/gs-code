.intel_syntax noprefix
.text

# Zero-libc Pure x86-64 RFC 3339 UTC Timestamp Formatting & Parsing
# Uses Howard Hinnant's civil_from_days / days_from_civil integer math.
# Zero lookup tables, zero heap, zero libc.
# SysV AMD64 ABI: args in rdi, rsi, rdx, rcx, r8, r9; return in rax.

.global gs_fmt_rfc3339_utc
.global gs_parse_rfc3339_utc
.global gs_iso8601_format_utc
.global gs_iso8601_parse_utc

# int64_t gs_fmt_rfc3339_utc(int64_t epoch_sec, uint8_t *out, uint64_t cap)
# Formats Unix epoch seconds as 20-byte "YYYY-MM-DDTHH:MM:SSZ" (no NUL).
# Returns 20 on success, -5 if cap < 20, -1 if year outside [0, 9999].
gs_fmt_rfc3339_utc:
    push rbx
    push rbp
    push r12
    push r13
    push r14
    push r15

    cmp rdx, 20
    jb .fmt_overflow

    mov r12, rsi            # out ptr

    # Floor division by 86400 -> r13 = days, r14 = rem [0..86399]
    mov rax, rdi
    cqo
    mov rcx, 86400
    idiv rcx
    test rdx, rdx
    jns .fmt_rem_ok
    add rdx, 86400
    dec rax
.fmt_rem_ok:
    mov r13, rax            # days
    mov r14, rdx            # seconds in day

    # hour, min, sec
    mov rax, r14
    xor edx, edx
    mov ecx, 3600
    div rcx
    mov r14, rax            # hour (0..23)
    mov rax, rdx
    xor edx, edx
    mov ecx, 60
    div rcx
    mov r15, rax            # min (0..59)
    mov rbp, rdx            # sec (0..59)

    # civil_from_days(days = r13)
    lea r8, [r13 + 719468]  # z = days + 719468
    mov rax, r8
    test rax, rax
    jns .fmt_z_nn
    sub rax, 146096
.fmt_z_nn:
    cqo
    mov rcx, 146097
    idiv rcx
    mov r9, rax             # era

    imul rcx, r9, 146097
    mov r10, r8
    sub r10, rcx            # doe [0..146096]

    # yoe = (doe - doe/1460 + doe/36524 - doe/146096) / 365
    mov rbx, r10
    mov rax, r10
    xor edx, edx
    mov ecx, 1460
    div rcx
    sub rbx, rax
    mov rax, r10
    xor edx, edx
    mov ecx, 36524
    div rcx
    add rbx, rax
    mov rax, r10
    xor edx, edx
    mov ecx, 146096
    div rcx
    sub rbx, rax
    mov rax, rbx
    xor edx, edx
    mov ecx, 365
    div rcx
    mov r11, rax            # yoe [0..399]

    # y = yoe + era * 400
    imul rax, r9, 400
    add rax, r11
    mov r8, rax             # y (saved)

    # doy = doe - (365*yoe + yoe/4 - yoe/100)
    imul rbx, r11, 365
    mov rax, r11
    shr rax, 2
    add rbx, rax
    mov rax, r11
    xor edx, edx
    mov ecx, 100
    div rcx
    sub rbx, rax
    sub r10, rbx            # doy [0..365]

    # mp = (5*doy + 2) / 153
    lea rax, [r10 + r10*4 + 2]
    xor edx, edx
    mov ecx, 153
    div rcx
    mov r9, rax             # mp [0..11]

    # d = doy - (153*mp + 2)/5 + 1
    imul rax, r9, 153
    add rax, 2
    xor edx, edx
    mov ecx, 5
    div rcx
    mov r11, r10
    sub r11, rax
    inc r11                 # d [1..31]

    # m = mp + (mp < 10 ? 3 : -9)
    mov r10, r9
    cmp r9, 10
    jae .fmt_mp_ge10
    add r10, 3
    jmp .fmt_m_done
.fmt_mp_ge10:
    sub r10, 9
.fmt_m_done:                # m [1..12]

    # y += (m <= 2 ? 1 : 0)
    cmp r10, 2
    ja .fmt_y_done
    inc r8
.fmt_y_done:
    # Range check 0 <= y <= 9999
    cmp r8, 0
    jl .fmt_err
    cmp r8, 9999
    jg .fmt_err

    # Emit YYYY (r8) at r12[0..3]
    mov rdi, r12
    mov rax, r8
    call .emit_4d
    mov byte ptr [r12 + 4], '-'

    # Emit MM (r10) at r12[5..6]
    lea rdi, [r12 + 5]
    mov rax, r10
    call .emit_2d
    mov byte ptr [r12 + 7], '-'

    # Emit DD (r11) at r12[8..9]
    lea rdi, [r12 + 8]
    mov rax, r11
    call .emit_2d
    mov byte ptr [r12 + 10], 'T'

    # Emit HH (r14) at r12[11..12]
    lea rdi, [r12 + 11]
    mov rax, r14
    call .emit_2d
    mov byte ptr [r12 + 13], ':'

    # Emit MM (r15) at r12[14..15]
    lea rdi, [r12 + 14]
    mov rax, r15
    call .emit_2d
    mov byte ptr [r12 + 16], ':'

    # Emit SS (rbp) at r12[17..18]
    lea rdi, [r12 + 17]
    mov rax, rbp
    call .emit_2d
    mov byte ptr [r12 + 19], 'Z'

    mov eax, 20
    pop r15
    pop r14
    pop r13
    pop r12
    pop rbp
    pop rbx
    ret

.fmt_overflow:
    mov rax, -5
    pop r15
    pop r14
    pop r13
    pop r12
    pop rbp
    pop rbx
    ret

.fmt_err:
    mov rax, -1
    pop r15
    pop r14
    pop r13
    pop r12
    pop rbp
    pop rbx
    ret

# internal: write 4 decimal digits of rax (0..9999) to [rdi..rdi+3]
.emit_4d:
    xor edx, edx
    mov ecx, 1000
    div rcx
    add al, '0'
    mov [rdi], al
    mov rax, rdx
    xor edx, edx
    mov ecx, 100
    div rcx
    add al, '0'
    mov [rdi + 1], al
    mov rax, rdx
    xor edx, edx
    mov ecx, 10
    div rcx
    add al, '0'
    mov [rdi + 2], al
    add dl, '0'
    mov [rdi + 3], dl
    ret

# internal: write 2 decimal digits of rax (0..99) to [rdi..rdi+1]
.emit_2d:
    xor edx, edx
    mov ecx, 10
    div rcx
    add al, '0'
    mov [rdi], al
    add dl, '0'
    mov [rdi + 1], dl
    ret

# int64_t gs_parse_rfc3339_utc(const uint8_t *s, uint64_t len, int64_t *out_epoch_sec)
# Strict parser for 20-byte "YYYY-MM-DDTHH:MM:SSZ".
# Returns 0 on success, -1 on any format/range error.
gs_parse_rfc3339_utc:
    push rbx
    push rbp
    push r12
    push r13
    push r14
    push r15

    cmp rsi, 20
    jne .prs_err
    test rdi, rdi
    jz .prs_err
    test rdx, rdx
    jz .prs_err

    mov r12, rdi            # input ptr
    mov r13, rdx            # out_epoch_sec ptr

    # Check fixed separators
    cmp byte ptr [r12 + 4], '-'
    jne .prs_err
    cmp byte ptr [r12 + 7], '-'
    jne .prs_err
    cmp byte ptr [r12 + 10], 'T'
    jne .prs_err
    cmp byte ptr [r12 + 13], ':'
    jne .prs_err
    cmp byte ptr [r12 + 16], ':'
    jne .prs_err
    cmp byte ptr [r12 + 19], 'Z'
    jne .prs_err

    # Parse YYYY
    mov rdi, r12
    mov rsi, 4
    call .parse_digits
    test rax, rax
    js .prs_err
    mov r14, rax            # year (0..9999)

    # Parse MM
    lea rdi, [r12 + 5]
    mov rsi, 2
    call .parse_digits
    test rax, rax
    js .prs_err
    mov r15, rax            # month

    # Parse DD
    lea rdi, [r12 + 8]
    mov rsi, 2
    call .parse_digits
    test rax, rax
    js .prs_err
    mov rbp, rax            # day

    # Parse HH
    lea rdi, [r12 + 11]
    mov rsi, 2
    call .parse_digits
    test rax, rax
    js .prs_err
    mov rbx, rax            # hour
    cmp rbx, 23
    ja .prs_err

    # Parse min
    lea rdi, [r12 + 14]
    mov rsi, 2
    call .parse_digits
    test rax, rax
    js .prs_err
    mov r8, rax             # min
    cmp r8, 59
    ja .prs_err

    # Parse sec
    lea rdi, [r12 + 17]
    mov rsi, 2
    call .parse_digits
    test rax, rax
    js .prs_err
    mov r9, rax             # sec
    cmp r9, 59
    ja .prs_err

    # Validate month 1..12
    cmp r15, 1
    jb .prs_err
    cmp r15, 12
    ja .prs_err

    # Compute max days in month (r10) for (year=r14, month=r15)
    cmp r15, 2
    je .prs_feb
    cmp r15, 4
    je .prs_d30
    cmp r15, 6
    je .prs_d30
    cmp r15, 9
    je .prs_d30
    cmp r15, 11
    je .prs_d30
    mov r10, 31
    jmp .prs_chk_day
.prs_d30:
    mov r10, 30
    jmp .prs_chk_day
.prs_feb:
    # Leap year iff (y%4 == 0 && y%100 != 0) || (y%400 == 0)
    mov r10, 28
    test r14, 3
    jnz .prs_chk_day
    mov rax, r14
    xor edx, edx
    mov ecx, 100
    div rcx
    test rdx, rdx
    jnz .prs_is_leap
    mov rax, r14
    xor edx, edx
    mov ecx, 400
    div rcx
    test rdx, rdx
    jnz .prs_chk_day
.prs_is_leap:
    mov r10, 29
.prs_chk_day:
    cmp rbp, 1
    jb .prs_err
    cmp rbp, r10
    ja .prs_err

    # Save time-of-day seconds: rbx = hour*3600 + min*60 + sec
    imul rbx, rbx, 3600
    imul r8, r8, 60
    add rbx, r8
    add rbx, r9

    # days_from_civil(y=r14, m=r15, d=rbp)
    cmp r15, 2
    ja .prs_y_ok
    dec r14
.prs_y_ok:
    mov rax, r14
    test rax, rax
    jns .prs_y_nn
    sub rax, 399
.prs_y_nn:
    cqo
    mov rcx, 400
    idiv rcx
    mov r8, rax             # era

    imul rcx, r8, 400
    mov r9, r14
    sub r9, rcx             # yoe [0..399]

    mov r10, r15
    cmp r15, 2
    jbe .prs_m_le2
    sub r10, 3
    jmp .prs_mp_ok
.prs_m_le2:
    add r10, 9
.prs_mp_ok:                 # mp [0..11]

    # doy = (153*mp + 2)/5 + d - 1
    imul rax, r10, 153
    add rax, 2
    xor edx, edx
    mov ecx, 5
    div rcx
    add rax, rbp
    dec rax
    mov r10, rax            # doy

    # doe = yoe*365 + yoe/4 - yoe/100 + doy
    imul r11, r9, 365
    mov rax, r9
    shr rax, 2
    add r11, rax
    mov rax, r9
    xor edx, edx
    mov ecx, 100
    div rcx
    sub r11, rax
    add r11, r10            # doe

    # days = era*146097 + doe - 719468
    imul rax, r8, 146097
    add rax, r11
    sub rax, 719468

    # epoch_sec = days*86400 + tod
    imul rax, rax, 86400
    add rax, rbx

    mov [r13], rax
    xor eax, eax
    pop r15
    pop r14
    pop r13
    pop r12
    pop rbp
    pop rbx
    ret

.prs_err:
    mov rax, -1
    pop r15
    pop r14
    pop r13
    pop r12
    pop rbp
    pop rbx
    ret

# internal: parse rsi ASCII decimal digits at rdi -> rax, or -1 if non-digit
.parse_digits:
    xor eax, eax
    xor ecx, ecx
.pd_loop:
    cmp rcx, rsi
    jae .pd_done
    movzx edx, byte ptr [rdi + rcx]
    sub edx, '0'
    cmp edx, 9
    ja .pd_bad
    imul rax, rax, 10
    add rax, rdx
    inc rcx
    jmp .pd_loop
.pd_done:
    ret
.pd_bad:
    mov rax, -1
    ret

# int64_t gs_iso8601_format_utc(int64_t epoch_sec, uint8_t *out, uint64_t cap)
# Fail-closed wrapper around gs_fmt_rfc3339_utc: rejects NULL out (-1), cap < 20 (-5).
gs_iso8601_format_utc:
    test rsi, rsi
    jz .iso_fmt_null
    jmp gs_fmt_rfc3339_utc
.iso_fmt_null:
    mov rax, -1
    ret

# int64_t gs_iso8601_parse_utc(const uint8_t *s, uint64_t len, int64_t *out_epoch_sec)
# Strict ISO-8601 / RFC 3339 UTC parser ("YYYY-MM-DDTHH:MM:SSZ").
# Returns 0 on success, -1 on any NULL/format/calendar/leap-year error.
gs_iso8601_parse_utc:
    jmp gs_parse_rfc3339_utc
