.intel_syntax noprefix
.text
.global _start

_start:
    mov r12, [rsp]          # argc
    cmp r12, 3
    jl .fail
    mov rsi, [rsp + 16]     # argv[1] = mode ("u64" or "i32")
    movzx eax, byte ptr [rsi]
    cmp al, 117             # u
    je .mode_u64
    cmp al, 105             # i
    je .mode_i32
    jmp .fail
.mode_u64:
    cmp byte ptr [rsi + 1], 54   # 6
    jne .fail
    cmp byte ptr [rsi + 2], 52   # 4
    jne .fail
    cmp byte ptr [rsi + 3], 0
    jne .fail
    mov r13d, 8
    jmp .args_init
.mode_i32:
    cmp byte ptr [rsi + 1], 51   # 3
    jne .fail
    cmp byte ptr [rsi + 2], 50   # 2
    jne .fail
    cmp byte ptr [rsi + 3], 0
    jne .fail
    mov r13d, 4
.args_init:
    mov r14d, 2             # arg index = 2
.arg_loop:
    cmp r14, r12
    jge .done
    mov rsi, [rsp + 8 + r14 * 8]
    xor rax, rax            # value
    xor r15d, r15d          # neg flag
    movzx ecx, byte ptr [rsi]
    cmp cl, 45              # -
    jne .parse_loop
    mov r15d, 1
    inc rsi
.parse_loop:
    movzx ecx, byte ptr [rsi]
    test cl, cl
    jz .parsed
    sub ecx, 48
    cmp ecx, 9
    ja .fail
    imul rax, rax, 10
    add rax, rcx
    inc rsi
    jmp .parse_loop
.parsed:
    test r15d, r15d
    jz .emit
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
