"""Secure LaTeX-to-PDF compilation for validated resume documents."""

from __future__ import annotations

import os
import re
import shutil
import subprocess
import tempfile
from dataclasses import dataclass
from pathlib import Path

from app.core.config import settings


class LatexCompilationError(RuntimeError):
    """Safe compilation failure that can be surfaced to API clients."""

    def __init__(self, message: str, *, status_code: int = 422):
        super().__init__(message)
        self.status_code = status_code


@dataclass(frozen=True)
class CompilationResult:
    pdf_bytes: bytes
    engine: str


def _compiler_timeout() -> int:
    return max(5, int(getattr(settings, "LATEX_COMPILE_TIMEOUT_SECONDS", 20)))


def _parse_memory_bytes(value: str) -> int:
    """Parse a memory spec like ``512m`` or ``1g`` into bytes."""

    match = re.match(r"^(\d+)(k|m|g)?$", str(value).strip(), re.I)
    if not match:
        return 0
    amount = int(match.group(1))
    unit = (match.group(2) or "b").lower()
    multiplier = {"k": 1024, "m": 1024 * 1024, "g": 1024 * 1024 * 1024}.get(unit, 1)
    return amount * multiplier


def _local_engine() -> str | None:
    preferred = getattr(settings, "LATEX_ENGINE", "pdflatex") or "pdflatex"
    if shutil.which(preferred):
        return preferred
    for candidate in ("pdflatex", "xelatex", "lualatex"):
        if shutil.which(candidate):
            return candidate
    return None


def _docker_available() -> bool:
    return bool(getattr(settings, "LATEX_USE_DOCKER", False)) and shutil.which("docker") is not None


def _resource_limits(timeout: int, memory_bytes: int, pids: int):
    """Return a ``preexec_fn`` that sandboxes the compiler process.

    CPU time, output size and address space are capped so a runaway LaTeX job
    cannot exhaust the host. ``preexec_fn`` runs in the child after fork and
    before exec, so limits apply to the compiler itself. The process limit is
    deliberately left to the container: pdflatex forks helpers (e.g. mktexpk
    for fonts) and a tight ``RLIMIT_NPROC`` would break ordinary compilation.
    """

    def apply() -> None:
        import resource

        resource.setrlimit(resource.RLIMIT_CPU, (timeout, timeout))
        if memory_bytes:
            resource.setrlimit(resource.RLIMIT_AS, (memory_bytes, memory_bytes))
        resource.setrlimit(resource.RLIMIT_FSIZE, (256 * 1024 * 1024, 256 * 1024 * 1024))

    return apply


def _run_command(cmd: list[str], *, cwd: Path, timeout: int, preexec_fn=None) -> subprocess.CompletedProcess[str]:
    return subprocess.run(
        cmd,
        cwd=str(cwd),
        capture_output=True,
        text=True,
        timeout=timeout,
        check=False,
        shell=False,
        preexec_fn=preexec_fn,
        env={
            # Minimal environment; do not leak secrets. PATH needed for local binaries.
            "PATH": os.environ.get("PATH", ""),
            "HOME": str(cwd),
            "TMPDIR": str(cwd),
        },
    )


def compile_latex_to_pdf(latex_source: str) -> CompilationResult:
    if not isinstance(latex_source, str) or not latex_source.strip():
        raise LatexCompilationError("Resume content produced empty LaTeX.", status_code=400)

    timeout = _compiler_timeout()
    local_engine = _local_engine()
    docker_image = getattr(settings, "LATEX_DOCKER_IMAGE", "texlive/texlive:latest")
    docker_engine = getattr(settings, "LATEX_ENGINE", "pdflatex") or "pdflatex"

    if local_engine is None and not _docker_available():
        raise LatexCompilationError(
            "PDF compilation is unavailable because no LaTeX compiler is configured. Install pdflatex/xelatex or enable LATEX_USE_DOCKER with a TeX Live image.",
            status_code=503,
        )

    with tempfile.TemporaryDirectory(prefix="resumate-pdf-") as tmp:
        workdir = Path(tmp)
        tex_path = workdir / "resume.tex"
        pdf_path = workdir / "resume.pdf"
        # Write UTF-8 source; LaTeX engines in TeX Live handle UTF-8 input.
        tex_path.write_text(latex_source, encoding="utf-8")

        if local_engine is not None:
            cmd = [
                local_engine,
                "-interaction=nonstopmode",
                "-halt-on-error",
                "-no-shell-escape",
                "-file-line-error",
                "resume.tex",
            ]
            engine_name = local_engine
            memory_bytes = _parse_memory_bytes(
                str(getattr(settings, "LATEX_DOCKER_MEMORY", "512m"))
            )
            pids = int(getattr(settings, "LATEX_DOCKER_PIDS", "128") or 0)
            try:
                proc = _run_command(
                    cmd,
                    cwd=workdir,
                    timeout=timeout,
                    preexec_fn=_resource_limits(timeout, memory_bytes, pids),
                )
            except subprocess.TimeoutExpired as exc:
                raise LatexCompilationError(
                    "PDF compilation timed out. Please try again with a simpler resume.",
                    status_code=504,
                ) from exc
        else:
            # Docker fallback. Mount only the isolated temp dir read-write.
            cmd = [
                "docker",
                "run",
                "--rm",
                "--network",
                "none",
                "--cpus",
                str(getattr(settings, "LATEX_DOCKER_CPUS", "1.0")),
                "--memory",
                str(getattr(settings, "LATEX_DOCKER_MEMORY", "512m")),
                "--pids-limit",
                str(getattr(settings, "LATEX_DOCKER_PIDS", "128")),
                "--security-opt",
                "no-new-privileges",
                "-v",
                f"{workdir}:/work:rw",
                "-w",
                "/work",
                docker_image,
                docker_engine,
                "-interaction=nonstopmode",
                "-halt-on-error",
                "-no-shell-escape",
                "-file-line-error",
                "resume.tex",
            ]
            engine_name = f"docker:{docker_image}:{docker_engine}"
            try:
                proc = _run_command(cmd, cwd=workdir, timeout=timeout)
            except subprocess.TimeoutExpired as exc:
                raise LatexCompilationError(
                    "PDF compilation timed out. Please try again with a simpler resume.",
                    status_code=504,
                ) from exc

        if proc.returncode != 0 or not pdf_path.exists():
            # Do not expose raw compiler output; it can include paths/content.
            raise LatexCompilationError(
                "Could not compile this resume to PDF. Check for unsupported content or template issues.",
                status_code=422,
            )

        pdf_bytes = pdf_path.read_bytes()
        if not pdf_bytes.startswith(b"%PDF"):
            raise LatexCompilationError(
                "PDF compilation produced an invalid file.",
                status_code=500,
            )
        return CompilationResult(pdf_bytes=pdf_bytes, engine=engine_name)
