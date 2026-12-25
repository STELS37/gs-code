.intel_syntax noprefix
.text
.global _start

.extern gs_sys_openat
.extern gs_sys_openat_safe_create
.extern gs_sys_read
.extern gs_sys_write_all
.extern gs_sys_close
.extern gs_sys_fstat
.extern gs_sys_lstat
.extern gs_sys_rename
.extern gs_sys_unlink
.extern gs_sys_mkdir
.extern gs_sys_fsync
.extern gs_sys_getdents64
.extern gs_sys_fork
.extern gs_sys_pipe2
.extern gs_sys_wait4
.extern gs_sys_clock_gettime
.extern gs_sys_nanosleep
.extern gs_sys_exit_group
.extern gs_arena_init
.extern gs_arena_reset
.extern gs_arena_alloc
.extern gs_arena_append_bytes
.extern gs_arena_append_u8
.extern gs_arena_append_cstr
.extern gs_arena_append_u64_dec
.extern gs_arena_append_i64_dec
.extern gs_mem_eq
.extern gs_slice_eq
.extern gs_json_validate_strict
.extern gs_json_emit_kv_str
.extern gs_json_emit_kv_i64

.macro FAIL code
    mov edi, \code
    call gs_sys_exit_group
.endm

_start:
    # 1. mkdir("/tmp/gs_rt_test_dir", 0700) (ignore -EEXIST = -17)
    lea rdi, [rip + test_dir]
    mov esi, 0700
    call gs_sys_mkdir
    cmp rax, 0
    je .t1_ok
    cmp rax, -17
    jne .f1
.t1_ok:

    # 2. unlink stale files if present (ignore -ENOENT = -2)
    lea rdi, [rip + test_f1]
    call gs_sys_unlink
    lea rdi, [rip + test_f2]
    call gs_sys_unlink

    # 3. openat_safe_create(AT_FDCWD, f1, 0600)
    mov rdi, -100           # AT_FDCWD
    lea rsi, [rip + test_f1]
    mov edx, 0600
    call gs_sys_openat_safe_create
    test rax, rax
    js .f2
    mov r12, rax            # fd

    # 4. Duplicate safe_create MUST fail with -EEXIST (-17)
    mov rdi, -100
    lea rsi, [rip + test_f1]
    mov edx, 0600
    call gs_sys_openat_safe_create
    cmp rax, -17
    jne .f3

    # 5. write_all + fsync + fstat + close
    mov rdi, r12
    lea rsi, [rip + payload]
    mov edx, 13             # "gs-zero-libc\n"
    call gs_sys_write_all
    test rax, rax
    jnz .f4

    mov rdi, r12
    call gs_sys_fsync
    test rax, rax
    jnz .f5

    mov rdi, r12
    lea rsi, [rip + statbuf]
    call gs_sys_fstat
    test rax, rax
    jnz .f6

    mov rdi, r12
    call gs_sys_close
    test rax, rax
    jnz .f7

    # 6. openat O_RDONLY + read + mem_eq
    mov rdi, -100
    lea rsi, [rip + test_f1]
    xor edx, edx            # O_RDONLY
    xor ecx, ecx
    call gs_sys_openat
    test rax, rax
    js .f8
    mov r12, rax

    mov rdi, r12
    lea rsi, [rip + readbuf]
    mov edx, 64
    call gs_sys_read
    cmp rax, 13
    jne .f9

    mov rdi, r12
    call gs_sys_close

    lea rdi, [rip + readbuf]
    lea rsi, [rip + payload]
    mov edx, 13
    call gs_mem_eq
    cmp rax, 1
    jne .f10

    # 7. rename f1 -> f2, lstat f1 fails (-2), lstat f2 succeeds
    lea rdi, [rip + test_f1]
    lea rsi, [rip + test_f2]
    call gs_sys_rename
    test rax, rax
    jnz .f11

    lea rdi, [rip + test_f1]
    lea rsi, [rip + statbuf]
    call gs_sys_lstat
    cmp rax, -2
    jne .f12

    lea rdi, [rip + test_f2]
    lea rsi, [rip + statbuf]
    call gs_sys_lstat
    test rax, rax
    jnz .f13

    # 8. openat O_DIRECTORY + getdents64 > 0
    mov rdi, -100
    lea rsi, [rip + test_dir]
    mov edx, 0x90000        # O_DIRECTORY(0x10000) | O_CLOEXEC(0x80000)
    xor ecx, ecx
    call gs_sys_openat
    test rax, rax
    js .f14
    mov r12, rax

    mov rdi, r12
    lea rsi, [rip + dentbuf]
    mov edx, 1024
    call gs_sys_getdents64
    test rax, rax
    jle .f15

    mov rdi, r12
    call gs_sys_close

    # cleanup f2
    lea rdi, [rip + test_f2]
    call gs_sys_unlink

    # 9. pipe2 + fork + child writes + exit_group(42) + wait4
    lea rdi, [rip + pipefds]
    mov esi, 0x80000        # O_CLOEXEC
    call gs_sys_pipe2
    test rax, rax
    jnz .f16

    call gs_sys_fork
    test rax, rax
    js .f17
    jz .child_proc

    # parent
    mov r13, rax            # child pid
    mov edi, [rip + pipefds + 4]
    call gs_sys_close

    mov edi, [rip + pipefds]
    lea rsi, [rip + readbuf]
    mov edx, 4
    call gs_sys_read
    cmp rax, 4
    jne .f18

    mov edi, [rip + pipefds]
    call gs_sys_close

    mov rdi, r13
    lea rsi, [rip + wstatus]
    xor edx, edx
    xor ecx, ecx
    call gs_sys_wait4
    cmp rax, r13
    jne .f19
    mov eax, [rip + wstatus]
    cmp eax, 0x2A00         # exit code 42 << 8
    jne .f20

    lea rdi, [rip + readbuf]
    lea rsi, [rip + pipe_msg]
    mov edx, 4
    call gs_mem_eq
    cmp rax, 1
    jne .f21

    # 10. clock_gettime(CLOCK_MONOTONIC) + nanosleep(1ms) + monotonic check
    mov edi, 1              # CLOCK_MONOTONIC
    lea rsi, [rip + ts1]
    call gs_sys_clock_gettime
    test rax, rax
    jnz .f22

    lea rdi, [rip + ts_sleep]
    xor esi, esi
    call gs_sys_nanosleep
    test rax, rax
    jnz .f23

    mov edi, 1
    lea rsi, [rip + ts2]
    call gs_sys_clock_gettime
    test rax, rax
    jnz .f24

    mov rax, [rip + ts2]
    cmp rax, [rip + ts1]
    jg .t_clock_ok
    jl .f25
    mov rax, [rip + ts2 + 8]
    cmp rax, [rip + ts1 + 8]
    jl .f25
.t_clock_ok:

    # 11. Arena tests (init, align, overflow, append_i64_dec INT64_MIN)
    lea rdi, [rip + arena1]
    lea rsi, [rip + abuf1]
    mov edx, 256
    call gs_arena_init

    lea rdi, [rip + arena1]
    mov esi, 3
    mov edx, 1
    call gs_arena_alloc
    test rax, rax
    jz .f26

    lea rdi, [rip + arena1]
    mov esi, 8
    mov edx, 8
    call gs_arena_alloc
    test rax, rax
    jz .f27
    test al, 7              # must be 8-byte aligned
    jnz .f27

    lea rdi, [rip + arena1]
    mov esi, 4096           # exceeds cap=256
    mov edx, 1
    call gs_arena_alloc
    test rax, rax
    jnz .f28

    # 12. Strict JSON parser & duplicate-key rejection tests
    lea rdi, [rip + scratch]
    lea rsi, [rip + sbuf]
    mov edx, 2048
    call gs_arena_init

    # valid complex JSON -> 0
    lea rdi, [rip + j_valid]
    mov esi, 58
    lea rdx, [rip + scratch]
    call gs_json_validate_strict
    test rax, rax
    jnz .f29

    # duplicate key -> -2
    lea rdi, [rip + j_dup]
    mov esi, 13
    lea rdx, [rip + scratch]
    call gs_json_validate_strict
    cmp rax, -2
    jne .f30

    # nested duplicate key -> -2
    lea rdi, [rip + j_ndup]
    mov esi, 19
    lea rdx, [rip + scratch]
    call gs_json_validate_strict
    cmp rax, -2
    jne .f31

    # trailing garbage -> -5
    lea rdi, [rip + j_trail]
    mov esi, 4
    lea rdx, [rip + scratch]
    call gs_json_validate_strict
    cmp rax, -5
    jne .f32

    # unescaped control char -> -4
    lea rdi, [rip + j_ctrl]
    mov esi, 9
    lea rdx, [rip + scratch]
    call gs_json_validate_strict
    cmp rax, -4
    jne .f33

    # invalid escape -> -4
    lea rdi, [rip + j_badesc]
    mov esi, 10
    lea rdx, [rip + scratch]
    call gs_json_validate_strict
    cmp rax, -4
    jne .f34

    # syntax error -> -1
    lea rdi, [rip + j_bad]
    mov esi, 6
    lea rdx, [rip + scratch]
    call gs_json_validate_strict
    cmp rax, -1
    jne .f35

    # 13. Canonical JSON serializer round-trip -> re-validate strictly
    lea rdi, [rip + arena1]
    call gs_arena_reset

    lea rdi, [rip + arena1]
    mov sil, 0x7B           # '{'
    call gs_arena_append_u8

    lea rdi, [rip + arena1]
    lea rsi, [rip + k_name]
    mov edx, 4
    lea rcx, [rip + v_name]
    mov r8d, 7
    call gs_json_emit_kv_str
    test rax, rax
    jnz .f36

    lea rdi, [rip + arena1]
    mov sil, 0x2C           # ','
    call gs_arena_append_u8

    lea rdi, [rip + arena1]
    lea rsi, [rip + k_min]
    mov edx, 3
    mov rcx, -9223372036854775808 # INT64_MIN
    call gs_json_emit_kv_i64
    test rax, rax
    jnz .f37

    lea rdi, [rip + arena1]
    mov sil, 0x7D           # '}'
    call gs_arena_append_u8

    # re-validate emitted canonical JSON
    lea rdi, [rip + abuf1]
    mov rsi, [rip + arena1 + 16]
    lea rdx, [rip + scratch]
    call gs_json_validate_strict
    test rax, rax
    jnz .f38

    # Print PASS summary to stdout
    mov edi, 1
    lea rsi, [rip + ok_msg]
    mov edx, 27             # "GS_RT_SELFTEST=PASS 38/38\n" (26B)
    mov edx, 26
    call gs_sys_write_all

    xor edi, edi
    call gs_sys_exit_group

.child_proc:
    mov edi, [rip + pipefds]
    call gs_sys_close
    mov edi, [rip + pipefds + 4]
    lea rsi, [rip + pipe_msg]
    mov edx, 4
    call gs_sys_write_all
    mov edi, [rip + pipefds + 4]
    call gs_sys_close
    mov edi, 42
    call gs_sys_exit_group

.f1:  FAIL 1
.f2:  FAIL 2
.f3:  FAIL 3
.f4:  FAIL 4
.f5:  FAIL 5
.f6:  FAIL 6
.f7:  FAIL 7
.f8:  FAIL 8
.f9:  FAIL 9
.f10: FAIL 10
.f11: FAIL 11
.f12: FAIL 12
.f13: FAIL 13
.f14: FAIL 14
.f15: FAIL 15
.f16: FAIL 16
.f17: FAIL 17
.f18: FAIL 18
.f19: FAIL 19
.f20: FAIL 20
.f21: FAIL 21
.f22: FAIL 22
.f23: FAIL 23
.f24: FAIL 24
.f25: FAIL 25
.f26: FAIL 26
.f27: FAIL 27
.f28: FAIL 28
.f29: FAIL 29
.f30: FAIL 30
.f31: FAIL 31
.f32: FAIL 32
.f33: FAIL 33
.f34: FAIL 34
.f35: FAIL 35
.f36: FAIL 36
.f37: FAIL 37
.f38: FAIL 38

.section .rodata
test_dir: .asciz "/tmp/gs_rt_test_dir"
test_f1:  .asciz "/tmp/gs_rt_test_dir/a.txt"
test_f2:  .asciz "/tmp/gs_rt_test_dir/b.txt"
payload:  .ascii "gs-zero-libc\n"
pipe_msg: .ascii "PING"
ok_msg:   .ascii "GS_RT_SELFTEST=PASS 38/38\n"
ts_sleep: .quad 0, 1000000 # 1 ms

# Exactly 58 bytes: {"ok":true,"n":-42,"a":[1,2.5e+1,null,false],"s":"a\"b\n"}
j_valid:  .ascii "{\"ok\":true,\"n\":-42,\"a\":[1,2.5e+1,null,false],\"s\":\"a\\\"b\\n\"}"
j_dup:    .ascii "{\"a\":1,\"a\":2}"
j_ndup:   .ascii "{\"x\":{\"k\":1,\"k\":2}}"
j_trail:  .ascii "{} x"
j_ctrl:   .ascii "{\"a\":\"\x07\"}"
j_badesc: .ascii "{\"a\":\"\\x\"}"
j_bad:    .ascii "{\"a\":}"
k_name:   .ascii "name"
v_name:   .ascii "a\"b\\c\nd"
k_min:    .ascii "min"

.bss
.align 8
statbuf:  .skip 144
readbuf:  .skip 64
dentbuf:  .skip 1024
pipefds:  .skip 8
wstatus:  .skip 4
ts1:      .skip 16
ts2:      .skip 16
arena1:   .skip 24
scratch:  .skip 24
.align 8
abuf1:    .skip 256
sbuf:     .skip 2048
