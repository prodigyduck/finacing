"""VaultGit — 옵시디언 볼트 git 동기화 (tmp 저장소 + bare 원격, 네트워크 없음)"""

import subprocess
from pathlib import Path

import pytest

from src.infrastructure.git.vault_git import VaultGit

VAULT_SCOPE = "투자/"


def _git(cwd: Path, *args: str) -> str:
    return subprocess.run(
        ["git", "-C", str(cwd), *args], check=True, capture_output=True, text=True
    ).stdout


def _init_vault(tmp_path: Path) -> tuple:
    """vault(원격 등록) + bare 원격 생성, 초기 커밋 1회 푸시."""
    vault = tmp_path / "vault"
    vault.mkdir()
    _git(vault, "init", "-b", "main")
    _git(vault, "config", "user.email", "test@local")
    _git(vault, "config", "user.name", "test")
    (vault / "README.md").write_text("vault\n", encoding="utf-8")
    _git(vault, "add", ".")
    _git(vault, "commit", "-m", "init")

    remote = tmp_path / "remote.git"
    subprocess.run(["git", "init", "--bare", "-b", "main", str(remote)], check=True, capture_output=True)
    _git(vault, "remote", "add", "origin", str(remote))
    _git(vault, "push", "-u", "origin", "main")
    return vault, remote


def test_sync_and_commit_pushes_scope_changes(tmp_path):
    vault, remote = _init_vault(tmp_path)
    git = VaultGit(vault_path=str(vault))
    (vault / VAULT_SCOPE.rstrip("/")).mkdir(parents=True)
    (vault / VAULT_SCOPE / "주식펀드.md").write_text("| x |\n", encoding="utf-8")

    result = git.sync_and_commit("test: 자산 갱신")

    assert result.ok is True
    assert result.committed is True
    # 원격에 커밋 반영 확인
    cloned = tmp_path / "clone"
    subprocess.run(["git", "clone", str(remote), str(cloned)], check=True, capture_output=True)
    assert (cloned / VAULT_SCOPE / "주식펀드.md").exists()


def test_no_changes_skips_commit(tmp_path):
    vault, _ = _init_vault(tmp_path)
    git = VaultGit(vault_path=str(vault))

    result = git.sync_and_commit("test: 변화 없음")

    assert result.ok is True
    assert result.committed is False


def test_out_of_scope_changes_not_committed(tmp_path):
    vault, _ = _init_vault(tmp_path)
    git = VaultGit(vault_path=str(vault))
    (vault / "무관.md").write_text("out of scope\n", encoding="utf-8")

    result = git.sync_and_commit("test: 스코프 밖")

    assert result.ok is True
    assert result.committed is False  # 투자/ 밖은 add 대상 아님


def test_pull_rebase_before_push(tmp_path):
    """원격에 신규 커밋이 있는 상태에서 저장 → pull --rebase 후 push 성공"""
    vault, remote = _init_vault(tmp_path)
    other = tmp_path / "other"
    subprocess.run(["git", "clone", str(remote), str(other)], check=True, capture_output=True)
    _git(other, "config", "user.email", "o@local")
    _git(other, "config", "user.name", "other")
    (other / "다른폴더.md").write_text("x\n", encoding="utf-8")
    _git(other, "add", ".")
    _git(other, "commit", "-m", "다른 기기 커밋")
    _git(other, "push")

    git = VaultGit(vault_path=str(vault))
    (vault / VAULT_SCOPE.rstrip("/")).mkdir(parents=True)
    (vault / VAULT_SCOPE / "채권.md").write_text("| y |\n", encoding="utf-8")

    result = git.sync_and_commit("test: 원격 갱신 후 push")

    assert result.ok is True
    assert result.committed is True
    cloned = tmp_path / "clone2"
    subprocess.run(["git", "clone", str(remote), str(cloned)], check=True, capture_output=True)
    assert (cloned / VAULT_SCOPE / "채권.md").exists()
    assert (cloned / "다른폴더.md").exists()


def test_push_failure_returns_not_ok(tmp_path):
    """원격이 사라진 경우 — 파일은 보존되고 ok=False로 보고"""
    vault, remote = _init_vault(tmp_path)
    git = VaultGit(vault_path=str(vault), push_enabled=True)
    (vault / VAULT_SCOPE.rstrip("/")).mkdir(parents=True)
    (vault / VAULT_SCOPE / "기타자산.md").write_text("| z |\n", encoding="utf-8")

    import shutil
    shutil.rmtree(remote)

    result = git.sync_and_commit("test: 원격 없음")

    # pull 실패 → 커밋 시도 없이 보고 (파일은 워킹트리에 보존, 수동 sync로 회복)
    assert result.ok is False
    assert result.committed is False
    assert (vault / VAULT_SCOPE / "기타자산.md").exists()  # 파일 보존
