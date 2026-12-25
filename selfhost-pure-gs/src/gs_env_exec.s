.intel_syntax noprefix
.text
.global _start

_start:
    mov r12, [rsp]          # argc
    cmp r12, 2
    jl .fail
    mov r13d, 1             # arg index
    lea r14, [rip + envp]   # write cursor for envp
    xor r15d, r15d          # env count

.opt_loop:
    cmp r13, r12
    jge .fail
    mov rsi, [rsp + 8 + r13 * 8]
    cmp byte ptr [rsi], 45      # '-'
    jne .exec_now
    cmp byte ptr [rsi + 1], 101 # 'e'
    jne .exec_now
    cmp byte ptr [rsi + 2], 0
    jne .exec_now
    inc r13
    cmp r13, r12
    jge .fail
    cmp r15d, 15            # max 15 env vars
    jge .fail
    mov rax, [rsp + 8 + r13 * 8]
    mov [r14], rax
    add r14, 8
    inc r15d
    inc r13
    jmp .opt_loop

.exec_now:
    mov qword ptr [r14], 0  # NULL terminator
    mov rdi, [rsp + 8 + r13 * 8]
    lea rsi, [rsp + 8 + r13 * 8]
    lea rdx, [rip + envp]
    mov eax, 59             # SYS_execve
    syscall

.fail:
    mov eax, 60             # SYS_exit
    mov edi, 127
    syscall

.bss
.align 8
envp:
    .skip 128               # 16 pointers (15 vars + NULL)
