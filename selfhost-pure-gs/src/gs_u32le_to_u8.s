.intel_syntax noprefix
.text
.global _start

_start:
    xor r12d, r12d          # carry byte count (0..3)
.read_loop:
    xor eax, eax            # SYS_read = 0
    xor edi, edi            # fd = 0 (stdin)
    lea rsi, [rip + inbuf]
    add rsi, r12
    mov edx, 65536
    sub rdx, r12
    syscall
    test rax, rax
    js .fail
    jz .eof

    add r12, rax            # total buffered bytes
    mov rcx, r12
    shr rcx, 2              # complete u32le words
    test rcx, rcx
    jz .read_loop

    lea rsi, [rip + inbuf]
    lea rdi, [rip + outbuf]
    mov r13, rcx            # save word count
.pack_loop:
    mov al, byte ptr [rsi]
    mov byte ptr [rdi], al
    add rsi, 4
    inc rdi
    dec rcx
    jnz .pack_loop

    # save leftover (0..3) bytes at start of inbuf
    mov r14, r12
    and r14, 3
    test r14, r14
    jz .no_carry
    lea rdi, [rip + inbuf]
    mov rcx, r14
.carry_loop:
    mov al, byte ptr [rsi]
    mov byte ptr [rdi], al
    inc rsi
    inc rdi
    dec rcx
    jnz .carry_loop
.no_carry:
    mov r12, r14

    lea rsi, [rip + outbuf]
    mov rbx, r13            # bytes to write = word count
.write_loop:
    test rbx, rbx
    jz .read_loop
    mov eax, 1              # SYS_write = 1
    mov edi, 1              # fd = 1 (stdout)
    mov rdx, rbx
    syscall
    test rax, rax
    jle .fail
    add rsi, rax
    sub rbx, rax
    jmp .write_loop

.eof:
    test r12, r12
    jnz .fail_align
    mov eax, 60             # SYS_exit = 60
    xor edi, edi
    syscall

.fail_align:
    mov eax, 60
    mov edi, 2
    syscall

.fail:
    mov eax, 60
    mov edi, 1
    syscall

.bss
.lcomm inbuf, 65536
.lcomm outbuf, 16384
