.intel_syntax noprefix
.text
.global _start

_start:
.read_loop:
    xor eax, eax            # SYS_read = 0
    xor edi, edi            # fd = 0 (stdin)
    lea rsi, [rip + inbuf]
    mov edx, 16384
    syscall
    test rax, rax
    jz .done
    js .fail

    mov rcx, rax            # n = bytes read
    lea rsi, [rip + inbuf]
    lea rdi, [rip + outbuf]
.widen_loop:
    movzx eax, byte ptr [rsi]
    mov dword ptr [rdi], eax
    inc rsi
    add rdi, 4
    dec rcx
    jnz .widen_loop

    lea rdx, [rip + outbuf]
    sub rdi, rdx            # remaining bytes to write = n * 4
    mov rbx, rdi
    lea rsi, [rip + outbuf]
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

.done:
    mov eax, 60             # SYS_exit = 60
    xor edi, edi
    syscall

.fail:
    mov eax, 60
    mov edi, 1
    syscall

.bss
.lcomm inbuf, 16384
.lcomm outbuf, 65536
