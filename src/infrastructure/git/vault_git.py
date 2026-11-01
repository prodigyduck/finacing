"""옵시디언 볼트 git 동기화 — 변형 API 저장 시 자동 커밋·푸시.

스코프는 투자/ 폴더로 제한해 볼트의 무관 파일(.obsidian/workspace.json 등)이
커밋에 섞이지 않게 한다. 파일 쓰기는 호출부 책임 — 이 클래스는 순수 git 조작만.
"""

import logging
import os
import subprocess
from dataclasses import dataclass
from typing import List, Optional

logger = logging.getLogger(__name__)

VAULT_SCOPE = "투자/"


@dataclass
class SyncResult:
    ok: bool
    detail: str
    committed: bool = False


def _to_bool(v: str) -> bool:
    return v.strip().lower() not in ("", "0", "false", "no")


class VaultGit:
    def __init__(
        self,
        vault_path: Optional[str] = None,
        branch: Optional[str] = None,
        push_enabled: Optional[bool] = None,
    ):
        self.vault_path = os.path.expanduser(
            vault_path or os.environ.get("VAULT_PATH", "~/git/obsidian")
        )
        self.branch = branch or os.environ.get("VAULT_BRANCH", "main")
        if push_enabled is None:
            push_enabled = _to_bool(os.environ.get("VAULT_PUSH_ENABLED", "true"))
        self.push_enabled = push_enabled

    def _git(self, *args: str, check: bool = True) -> subprocess.CompletedProcess:
        return subprocess.run(
            ["git", "-C", self.vault_path, *args],
            capture_output=True,
            text=True,
            timeout=15,
            check=check,
        )

    def sync_and_commit(self, message: str) -> SyncResult:
        """pull --rebase → add 투자/ → commit → push. 실패 시 파일 롤백 없이 보고만."""
        try:
            # 원격에 옵시디언 git 플러그인 등의 신규 커밋이 있을 수 있으므로 항상 먼저 동기화
            pull = self._git("pull", "--rebase", "--autostash", "origin", self.branch, check=False)
            if pull.returncode != 0:
                detail = f"pull 실패: {pull.stderr.strip()[:300]}"
                logger.warning("VaultGit %s", detail)
                return SyncResult(ok=False, detail=detail)

            import os as _os
            if not _os.path.isdir(_os.path.join(self.vault_path, VAULT_SCOPE)):
                return SyncResult(ok=True, detail="스코프 폴더 없음", committed=False)

            self._git("add", VAULT_SCOPE)

            diff = self._git("diff", "--cached", "--quiet", check=False)
            if diff.returncode == 0:
                return SyncResult(ok=True, detail="변경 없음", committed=False)

            commit = self._git("commit", "-m", message, check=False)
            if commit.returncode != 0:
                detail = f"commit 실패: {commit.stderr.strip()[:300]}"
                logger.warning("VaultGit %s", detail)
                return SyncResult(ok=False, detail=detail)

            if not self.push_enabled:
                return SyncResult(ok=True, detail="푸시 비활성", committed=True)

            push = self._git("push", "origin", self.branch, check=False)
            if push.returncode != 0:
                detail = f"push 실패: {push.stderr.strip()[:300]}"
                logger.warning("VaultGit %s — 로컬 커밋은 유지됨", detail)
                return SyncResult(ok=False, detail=detail, committed=True)

            return SyncResult(ok=True, detail="동기화 완료", committed=True)
        except (subprocess.TimeoutExpired, OSError) as e:
            detail = f"git 실행 오류: {e}"
            logger.warning("VaultGit %s", detail)
            return SyncResult(ok=False, detail=detail)

    def pull_only(self) -> SyncResult:
        """수동 동기화(sync 엔드포인트) — 원격 → 로컬만."""
        try:
            pull = self._git("pull", "--rebase", "--autostash", "origin", self.branch, check=False)
            if pull.returncode != 0:
                return SyncResult(ok=False, detail=f"pull 실패: {pull.stderr.strip()[:300]}")
            return SyncResult(ok=True, detail="동기화 완료")
        except (subprocess.TimeoutExpired, OSError) as e:
            return SyncResult(ok=False, detail=f"git 실행 오류: {e}")
