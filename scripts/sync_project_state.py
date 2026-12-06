#!/usr/bin/env python3
"""Sync project state to Google Drive and GitHub after each update.

Usage:  python scripts/sync_project_state.py [--no-drive] [--no-git] [-m "custom message"]

Drive (first match wins):
  DRIVE_SYNC_DIR   Local Google Drive for Desktop folder, e.g.
                   ~/Library/CloudStorage/GoogleDrive-<account>/Oma Drive/AI Dropshipping Product Finder
                   Files are copied there; the Drive app uploads them. No API keys needed.
  DRIVE_FOLDER_ID + GOOGLE_OAUTH_TOKEN
                   Drive API upload (for CI/servers). GOOGLE_OAUTH_TOKEN = path to an authorized-user
                   token JSON (scope drive.file). Needs: pip install google-api-python-client google-auth
                   Service accounts are not used: they have no My Drive storage quota.
Git:
  GIT_BRANCH       default "main". Pushes to remote "origin"; skipped if no origin is set.
"""
import argparse, os, re, shutil, subprocess, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SYNC_GLOBS = ["BUSINESS_PLAN.md", "docs/**/*", "exports/**/*", "supabase/migrations/*.sql"]


def plan_version():
    m = re.search(r"\|\s*\*\*Version\*\*\s*\|\s*([\d.]+)", (ROOT / "BUSINESS_PLAN.md").read_text())
    return m.group(1) if m else "1.x"


def files_to_sync():
    return sorted({p for g in SYNC_GLOBS for p in ROOT.glob(g) if p.is_file()})


def sync_drive_local(dest: Path):
    for f in files_to_sync():
        target = dest / f.relative_to(ROOT)
        target.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(f, target)
        print(f"drive: copied {f.relative_to(ROOT)}")


def sync_drive_api(folder_id: str, token_path: str):
    from google.oauth2.credentials import Credentials
    from googleapiclient.discovery import build
    from googleapiclient.http import MediaFileUpload

    creds = Credentials.from_authorized_user_file(token_path, ["https://www.googleapis.com/auth/drive.file"])
    drive = build("drive", "v3", credentials=creds)
    # ponytail: flat upload into one folder (name = relative path); mirror subfolders if the tree grows.
    for f in files_to_sync():
        name = str(f.relative_to(ROOT))
        q = f"name = '{name.replace(chr(39), chr(92) + chr(39))}' and '{folder_id}' in parents and trashed = false"
        existing = drive.files().list(q=q, fields="files(id)").execute().get("files", [])
        media = MediaFileUpload(str(f), resumable=False)
        if existing:
            drive.files().update(fileId=existing[0]["id"], media_body=media).execute()
            print(f"drive: updated {name}")
        else:
            drive.files().create(body={"name": name, "parents": [folder_id]}, media_body=media).execute()
            print(f"drive: created {name}")


def git(*args, check=True):
    return subprocess.run(["git", *args], cwd=ROOT, check=check, capture_output=True, text=True)


def sync_git(message: str):
    git("add", "-A")
    if git("diff", "--cached", "--quiet", check=False).returncode == 0:
        print("git: nothing to commit")
    else:
        git("commit", "-m", message)
        print(f"git: committed '{message}'")
    if git("remote", "get-url", "origin", check=False).returncode != 0:
        print("git: no 'origin' remote, push skipped (git remote add origin <url>)")
        return
    branch = os.environ.get("GIT_BRANCH", "main")
    git("push", "origin", f"HEAD:{branch}")
    print(f"git: pushed to origin/{branch}")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--no-drive", action="store_true")
    ap.add_argument("--no-git", action="store_true")
    ap.add_argument("-m", "--message")
    a = ap.parse_args()
    msg = a.message or f"docs(business-plan): update living business plan v{plan_version()}"

    if not a.no_drive:
        local = os.environ.get("DRIVE_SYNC_DIR")
        if local:
            sync_drive_local(Path(local).expanduser())
        elif os.environ.get("DRIVE_FOLDER_ID") and os.environ.get("GOOGLE_OAUTH_TOKEN"):
            sync_drive_api(os.environ["DRIVE_FOLDER_ID"], os.environ["GOOGLE_OAUTH_TOKEN"])
        else:
            print("drive: skipped (set DRIVE_SYNC_DIR, or DRIVE_FOLDER_ID + GOOGLE_OAUTH_TOKEN)")
    if not a.no_git:
        try:
            sync_git(msg)
        except subprocess.CalledProcessError as e:
            sys.exit(f"git failed: {e.stderr.strip()}")


if __name__ == "__main__":
    main()
