.intel_syntax noprefix
.text

# Zero-libc x86-64 Linux Process & Time Syscall Primitives
# SysV AMD64 ABI: args in rdi, rsi, rdx, rcx, r8, r9; return in rax (negative = -errno)

.global gs_sys_fork
.global gs_sys_vfork
.global gs_sys_pipe2
.global gs_sys_execve
.global gs_sys_wait4
.global gs_sys_clock_gettime
.global gs_sys_nanosleep
.global gs_sys_exit_group
.global gs_sys_getpid
.global gs_sys_getppid
.global gs_sys_kill
.global gs_sys_dup2
.global gs_sys_rt_sigaction
.global gs_sys_rt_sigprocmask
.global gs_sys_signalfd4

# int64_t gs_sys_fork(void)
gs_sys_fork:
    mov eax, 57             # SYS_fork
    syscall
    ret

# int64_t gs_sys_vfork(void)
# NOTE: preserves return address across vfork child sharing parent stack.
gs_sys_vfork:
    pop rsi                 # save return address in caller-clobbered rsi
    mov eax, 58             # SYS_vfork
    syscall
    push rsi                # restore return address
    ret

# int64_t gs_sys_pipe2(int32_t fds[2], int64_t flags)
gs_sys_pipe2:
    mov eax, 293            # SYS_pipe2
    syscall
    ret

# int64_t gs_sys_execve(const char *path, char *const argv[], char *const envp[])
gs_sys_execve:
    mov eax, 59             # SYS_execve
    syscall
    ret

# int64_t gs_sys_wait4(int64_t pid, int32_t *wstatus, int64_t options, void *rusage)
gs_sys_wait4:
    mov r10, rcx            # syscall 4th arg is r10
    mov eax, 61             # SYS_wait4
    syscall
    ret

# int64_t gs_sys_clock_gettime(int64_t clk_id, struct timespec *tp)
gs_sys_clock_gettime:
    mov eax, 228            # SYS_clock_gettime
    syscall
    ret

# int64_t gs_sys_nanosleep(const struct timespec *req, struct timespec *rem)
gs_sys_nanosleep:
    mov eax, 35             # SYS_nanosleep
    syscall
    ret

# void gs_sys_exit_group(int64_t status)
gs_sys_exit_group:
    mov eax, 231            # SYS_exit_group
    syscall
    hlt

# int64_t gs_sys_getpid(void)
gs_sys_getpid:
    mov eax, 39             # SYS_getpid
    syscall
    ret

# int64_t gs_sys_getppid(void)
gs_sys_getppid:
    mov eax, 110            # SYS_getppid
    syscall
    ret

# int64_t gs_sys_kill(int64_t pid, int64_t sig)
gs_sys_kill:
    mov eax, 62             # SYS_kill
    syscall
    ret

# int64_t gs_sys_dup2(int64_t oldfd, int64_t newfd)
gs_sys_dup2:
    mov eax, 33             # SYS_dup2
    syscall
    ret

# int64_t gs_sys_rt_sigaction(int64_t signum, const void *act, void *oldact, uint64_t sigsetsize)
gs_sys_rt_sigaction:
    mov r10, rcx            # sigsetsize -> r10
    mov eax, 13             # SYS_rt_sigaction
    syscall
    ret

# int64_t gs_sys_rt_sigprocmask(int64_t how, const void *set, void *oldset, uint64_t sigsetsize)
gs_sys_rt_sigprocmask:
    mov r10, rcx            # sigsetsize -> r10
    mov eax, 14             # SYS_rt_sigprocmask
    syscall
    ret

# int64_t gs_sys_signalfd4(int64_t ufd, const void *mask, uint64_t sizemask, int64_t flags)
gs_sys_signalfd4:
    mov r10, rcx            # flags -> r10
    mov eax, 289            # SYS_signalfd4
    syscall
    ret
