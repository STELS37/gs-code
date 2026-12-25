.intel_syntax noprefix
.text
.global _start

_start:
    mov rcx, [rsp]              # argc
    cmp rcx, 2
    jl .fail
    mov rsi, [rsp + 16]         # argv[1]
    movzx eax, byte ptr [rsi]
    cmp al, 'i'
    je .chk_i
    cmp al, 'u'
    je .chk_u
    cmp al, 'x'
    je .chk_x
    jmp .fail

.chk_i:
    movzx eax, byte ptr [rsi + 1]
    cmp al, '6'
    je .chk_i64
    cmp al, '3'
    je .chk_i32
    jmp .fail

.chk_i64:
    cmp byte ptr [rsi + 2], '4'
    jne .fail
    cmp byte ptr [rsi + 3], 0
    jne .fail
    jmp .mode_i64

.chk_i32:
    cmp byte ptr [rsi + 2], '2'
    jne .fail
    cmp byte ptr [rsi + 3], 0
    jne .fail
    jmp .mode_i32

.chk_u:
    cmp byte ptr [rsi + 1], '2'
    jne .fail
    cmp byte ptr [rsi + 2], 0
    jne .fail
    jmp .mode_u2

.chk_x:
    cmp byte ptr [rsi + 1], '1'
    jne .fail
    cmp byte ptr [rsi + 2], 0
    jne .fail
    jmp .mode_x1

# ------------------------------------------------------------------
# mode: i64 (read 8 bytes from stdin -> signed 64-bit LE decimal + '\n')
# ------------------------------------------------------------------
.mode_i64:
    xor edi, edi                # fd = 0
    lea rsi, [rip + inbuf]
    mov rdx, 8
    call read_exact
    cmp rax, 8
    jne .fail
    mov rax, qword ptr [rip + inbuf]
    lea rdi, [rip + outbuf]
    call fmt_i64
    mov byte ptr [rdi], 10
    inc rdi
    jmp .flush_and_exit

# ------------------------------------------------------------------
# mode: i32 <file> <byte_offset> (signed 32-bit LE decimal + '\n')
# ------------------------------------------------------------------
.mode_i32:
    cmp qword ptr [rsp], 4
    jl .fail
    mov rsi, [rsp + 32]         # argv[3] = offset
    call parse_u64
    jc .fail
    mov r13, rax                # r13 = offset
    mov rsi, [rsp + 24]         # argv[2] = path
    call open_ro
    test rax, rax
    js .fail
    mov r12, rax                # r12 = fd

    mov eax, 8                  # SYS_lseek
    mov rdi, r12
    mov rsi, r13
    xor edx, edx                # SEEK_SET = 0
    syscall
    test rax, rax
    js .close_fail

    mov rdi, r12
    lea rsi, [rip + inbuf]
    mov rdx, 4
    call read_exact
    push rax
    mov rdi, r12
    mov eax, 3                  # SYS_close
    syscall
    pop rax
    cmp rax, 4
    jne .fail

    movsxd rax, dword ptr [rip + inbuf]
    lea rdi, [rip + outbuf]
    call fmt_i64
    mov byte ptr [rdi], 10
    inc rdi
    jmp .flush_and_exit

# ------------------------------------------------------------------
# mode: u2 <file> <count_bytes> (space-separated u16 LE decimal + '\n')
# ------------------------------------------------------------------
.mode_u2:
    cmp qword ptr [rsp], 4
    jl .fail
    mov rsi, [rsp + 32]         # argv[3] = count_bytes
    call parse_u64
    jc .fail
    test rax, rax
    jz .fail
    cmp rax, 4096
    jbe .u2_cap_ok
    mov eax, 4096
.u2_cap_ok:
    mov r13, rax                # r13 = max bytes
    mov rsi, [rsp + 24]         # argv[2] = path
    call open_ro
    test rax, rax
    js .fail
    mov r12, rax

    mov rdi, r12
    lea rsi, [rip + inbuf]
    mov rdx, r13
    call read_exact
    push rax
    mov rdi, r12
    mov eax, 3                  # SYS_close
    syscall
    pop r13                     # r13 = actual bytes read
    test r13, r13
    jle .fail

    test r13, 1
    jz .u2_even
    lea rsi, [rip + inbuf]
    mov byte ptr [rsi + r13], 0
    inc r13
.u2_even:
    lea rsi, [rip + inbuf]
    lea rdi, [rip + outbuf]
    xor rbx, rbx
.u2_loop:
    cmp rbx, r13
    jae .u2_done
    test rbx, rbx
    jz .u2_nosp
    mov byte ptr [rdi], ' '
    inc rdi
.u2_nosp:
    movzx eax, word ptr [rsi + rbx]
    call fmt_u64
    add rbx, 2
    jmp .u2_loop
.u2_done:
    mov byte ptr [rdi], 10
    inc rdi
    jmp .flush_and_exit

# ------------------------------------------------------------------
# mode: x1 <file> <count_bytes> (space-separated lowercase hex bytes + '\n')
# ------------------------------------------------------------------
.mode_x1:
    cmp qword ptr [rsp], 4
    jl .fail
    mov rsi, [rsp + 32]         # argv[3] = count_bytes
    call parse_u64
    jc .fail
    test rax, rax
    jz .fail
    cmp rax, 4096
    jbe .x1_cap_ok
    mov eax, 4096
.x1_cap_ok:
    mov r13, rax
    mov rsi, [rsp + 24]         # argv[2] = path
    call open_ro
    test rax, rax
    js .fail
    mov r12, rax

    mov rdi, r12
    lea rsi, [rip + inbuf]
    mov rdx, r13
    call read_exact
    push rax
    mov rdi, r12
    mov eax, 3                  # SYS_close
    syscall
    pop r13
    test r13, r13
    jle .fail

    lea rsi, [rip + inbuf]
    lea rdi, [rip + outbuf]
    lea r8, [rip + hex_tbl]
    xor rbx, rbx
.x1_loop:
    cmp rbx, r13
    jae .x1_done
    test rbx, rbx
    jz .x1_nosp
    mov byte ptr [rdi], ' '
    inc rdi
.x1_nosp:
    movzx eax, byte ptr [rsi + rbx]
    mov ecx, eax
    shr ecx, 4
    mov cl, byte ptr [r8 + rcx]
    mov byte ptr [rdi], cl
    and eax, 15
    mov al, byte ptr [r8 + rax]
    mov byte ptr [rdi + 1], al
    add rdi, 2
    inc rbx
    jmp .x1_loop
.x1_done:
    mov byte ptr [rdi], 10
    inc rdi
    jmp .flush_and_exit

# ------------------------------------------------------------------
# flush outbuf .. rdi to stdout (fd=1) and exit(0)
# ------------------------------------------------------------------
.flush_and_exit:
    lea rsi, [rip + outbuf]
    mov rbx, rdi
    sub rbx, rsi
.write_loop:
    test rbx, rbx
    jz .done
    mov eax, 1                  # SYS_write
    mov edi, 1
    mov rdx, rbx
    syscall
    test rax, rax
    jle .fail
    add rsi, rax
    sub rbx, rax
    jmp .write_loop

.done:
    mov eax, 60                 # SYS_exit
    xor edi, edi
    syscall

.close_fail:
    mov rdi, r12
    mov eax, 3                  # SYS_close
    syscall
.fail:
    mov eax, 60                 # SYS_exit
    mov edi, 1
    syscall

# ------------------------------------------------------------------
# helpers
# ------------------------------------------------------------------
open_ro:
    mov eax, 257                # SYS_openat
    mov rdi, -100               # AT_FDCWD
    xor edx, edx                # O_RDONLY
    xor r10d, r10d              # mode = 0
    syscall
    ret

# read up to rdx bytes from fd rdi into rsi; returns total bytes in rax (or -1 on error)
read_exact:
    xor r9, r9
.re_loop:
    cmp r9, rdx
    jae .re_done
    push rdi
    push rsi
    push rdx
    xor eax, eax                # SYS_read
    add rsi, r9
    sub rdx, r9
    syscall
    pop rdx
    pop rsi
    pop rdi
    test rax, rax
    js .re_err
    jz .re_done
    add r9, rax
    jmp .re_loop
.re_done:
    mov rax, r9
    ret
.re_err:
    mov rax, -1
    ret

# parse non-negative decimal string at rsi -> rax; CF=1 on error
parse_u64:
    xor rax, rax
    movzx ecx, byte ptr [rsi]
    test cl, cl
    jz .pu_err
.pu_loop:
    movzx ecx, byte ptr [rsi]
    test cl, cl
    jz .pu_ok
    sub cl, '0'
    cmp cl, 9
    ja .pu_err
    imul rax, rax, 10
    add rax, rcx
    inc rsi
    jmp .pu_loop
.pu_ok:
    clc
    ret
.pu_err:
    stc
    ret

# format signed 64-bit rax -> [rdi..), advances rdi
fmt_i64:
    test rax, rax
    jns fmt_u64
    mov byte ptr [rdi], '-'
    inc rdi
    neg rax                     # INT64_MIN stays 0x8000000000000000 (unsigned)
# format unsigned 64-bit rax -> [rdi..), advances rdi
fmt_u64:
    push rsi
    push rcx
    push rdx
    lea rsi, [rip + numbuf + 24]
    mov rcx, rsi
    mov r10d, 10
.fu_div:
    xor edx, edx
    div r10
    add dl, '0'
    dec rsi
    mov byte ptr [rsi], dl
    test rax, rax
    jnz .fu_div
.fu_copy:
    cmp rsi, rcx
    jae .fu_done
    mov al, byte ptr [rsi]
    mov byte ptr [rdi], al
    inc rsi
    inc rdi
    jmp .fu_copy
.fu_done:
    pop rdx
    pop rcx
    pop rsi
    ret

.section .rodata
hex_tbl:
    .ascii "0123456789abcdef"

.bss
.lcomm inbuf, 4098
.lcomm numbuf, 32
.lcomm outbuf, 32768
