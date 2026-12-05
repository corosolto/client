#!/usr/bin/env python3
import ctypes
import os
import signal
import subprocess
import sys
import time

stopping = None


def stop(_signal, _frame):
    global stopping
    if stopping is None:
        stopping = time.monotonic()


def processes():
    found = {}
    for name in os.listdir('/proc'):
        if not name.isdigit():
            continue
        try:
            with open('/proc/' + name + '/stat', encoding='utf8') as file:
                value = file.read().rsplit(') ', 1)[1].split()
            found[int(name)] = (int(value[1]), int(value[19]))
        except (OSError, ValueError, IndexError):
            continue
    owned = {os.getpid()}
    changed = True
    while changed:
        changed = False
        for pid, (parent, _) in found.items():
            if parent in owned and pid not in owned:
                owned.add(pid)
                changed = True
    return {pid: found[pid] for pid in owned if pid != os.getpid() and pid in found}


def signal_owned(owned, sig):
    for pid, (parent, start) in owned.items():
        try:
            fd = os.pidfd_open(pid)
            try:
                with open(f'/proc/{pid}/stat', encoding='utf8') as file:
                    actual = file.read().rsplit(') ', 1)[1].split()
                if int(actual[1]) == parent and int(actual[19]) == start:
                    signal.pidfd_send_signal(fd, sig)
            finally:
                os.close(fd)
        except (OSError, ValueError, IndexError):
            continue


def main():
    if len(sys.argv) < 2 or not hasattr(os, 'pidfd_open') or not hasattr(signal, 'pidfd_send_signal'):
        raise SystemExit('pre-push: supervisão de processos indisponível')
    libc = ctypes.CDLL(None, use_errno=True)
    if libc.prctl(36, 1, 0, 0, 0) != 0:
        raise SystemExit('pre-push: não foi possível supervisionar subprocessos')
    probe = os.pidfd_open(os.getpid())
    os.close(probe)
    signal.signal(signal.SIGTERM, stop)
    signal.signal(signal.SIGINT, stop)
    try:
        child = subprocess.Popen(sys.argv[1:])
    except FileNotFoundError:
        print('pre-push: comando indisponível', file=sys.stderr)
        raise SystemExit(127)
    except OSError:
        print('pre-push: comando não executável', file=sys.stderr)
        raise SystemExit(126)

    while True:
        result = child.poll()
        remaining = True
        if result is not None:
            while True:
                try:
                    reaped, _ = os.waitpid(-1, os.WNOHANG)
                except ChildProcessError:
                    remaining = False
                    break
                if not reaped:
                    break
        if stopping is not None:
            signal_owned(processes(), signal.SIGTERM if time.monotonic() - stopping < 0.5 else signal.SIGKILL)
        if result is not None and not remaining:
            break
        time.sleep(0.05)

    return 124 if stopping is not None else result if result >= 0 else 128 - result


if __name__ == '__main__':
    raise SystemExit(main())
