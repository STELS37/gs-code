.intel_syntax noprefix
.text
.global _start

_start:
    mov r12, [rsp]          # argc
    cmp r12, 3
    jl .fail
    mov rsi, [rsp + 16]     # argv[1] = mode ("u64", "i64", or "i32")
    movzx eax, byte ptr [rsi]
    cmp al, 117             # u
    je .mode_u64
    cmp al, 105             # i
    je .mode_i
    jmp .fail
.mode_u64:
    cmp byte ptr [rsi + 1], 54   # 6
    jne .fail
    cmp byte ptr [rsi + 2], 52   # 4
    jne .fail
    cmp byte ptr [rsi + 3], 0
    jne .fail
    mov r13d, 8
    xor ebp, ebp            # mode 0 = u64 (also accepts signed two's complement [-2^63..2^64-1])
    jmp .args_init
.mode_i:
    movzx eax, byte ptr [rsi + 1]
    cmp al, 54              # 6 -> i64
    je .mode_i64
    cmp al, 51              # 3 -> i32
    je .mode_i32
    jmp .fail
.mode_i64:
    cmp byte ptr [rsi + 2], 52   # 4
    jne .fail
    cmp byte ptr [rsi + 3], 0
    jne .fail
    mov r13d, 8
    mov ebp, 1              # mode 1 = i64
    jmp .args_init
.mode_i32:
    cmp byte ptr [rsi + 2], 50   # 2
    jne .fail
    cmp byte ptr [rsi + 3], 0
    jne .fail
    mov r13d, 4
    mov ebp, 2              # mode 2 = i32
.args_init:
    mov r14d, 2             # arg index = 2
.arg_loop:
    cmp r14, r12
    jge .done
    mov rsi, [rsp + 8 + r14 * 8]
    xor eax, eax            # value (rax)
    xor r15d, r15d          # neg flag
    movzx ecx, byte ptr [rsi]
    test cl, cl             # reject empty string ""
    jz .fail
    cmp cl, 45              # '-'
    jne .check_has_digit
    mov r15d, 1
    inc rsi
    movzx ecx, byte ptr [rsi]
.check_has_digit:
    test cl, cl             # reject bare "-"
    jz .fail
    mov r8, 0x1999999999999999   # UINT64_MAX / 10 = 1844674407370955161
.parse_loop:
    movzx ecx, byte ptr [rsi]
    test cl, cl
    jz .parsed
    sub ecx, 48
    cmp ecx, 9
    ja .fail
    cmp rax, r8
    ja .fail
    jb .accum
    cmp ecx, 5
    ja .fail
.accum:
    imul rax, rax, 10
    add rax, rcx
    inc rsi
    jmp .parse_loop
.parsed:
    cmp ebp, 0
    je .check_u64
    cmp ebp, 1
    je .check_i64
    jmp .check_i32
.check_u64:
    test r15d, r15d
    jz .emit
    mov r8, 0x8000000000000000
    cmp rax, r8
    ja .fail
    neg rax
    jmp .emit
.check_i64:
    test r15d, r15d
    jnz .check_i64_neg
    test rax, rax           # non-negative must fit in [0..INT64_MAX]
    js .fail
    jmp .emit
.check_i64_neg:
    mov r8, 0x8000000000000000
    cmp rax, r8             # magnitude must be <= 2^63
    ja .fail
    neg rax
    jmp .emit
.check_i32:
    test r15d, r15d
    jnz .check_i32_neg
    mov r8d, 0x7fffffff
    cmp rax, r8
    ja .fail
    jmp .emit
.check_i32_neg:
    mov r8d, 0x80000000
    cmp rax, r8
    ja .fail
    neg rax
.emit:
    mov [rip + outbuf], rax
    mov rbx, r13            # remaining bytes (4 or 8)
    lea rsi, [rip + outbuf]
.write_loop:
    mov eax, 1              # SYS_write
    mov edi, 1              # stdout
    mov rdx, rbx
    syscall
    test rax, rax
    jle .fail
    add rsi, rax
    sub rbx, rax
    jnz .write_loop
    inc r14
    jmp .arg_loop
.done:
    mov eax, 60             # SYS_exit(0)
    xor edi, edi
    syscall
.fail:
    mov eax, 60             # SYS_exit(1)
    mov edi, 1
    syscall

.bss
.align 8
outbuf:
    .skip 8
