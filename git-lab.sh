#!/bin/bash
# git-lab.sh - sets up a Git repository for this portfolio and pushes it to GitHub.
# Run it in Git Bash, inside this folder:   bash git-lab.sh

set -e                  # stop if any command fails
cd "$(dirname "$0")"    # work in the folder this script is in
export GIT_PAGER=cat    # print long output here instead of opening a viewer

# ---------- helpers ----------

# step "title": waits for Enter, then prints a heading
step() {
  echo
  read -r -p "Press Enter to continue..."
  echo
  echo "=============================================="
  echo "  $1"
  echo "=============================================="
}

# run "why" command...: explains a command, shows it, then runs it
run() {
  echo
  echo "# $1"
  shift
  # Show the command, with quotes around any part that contains spaces
  local shown="" part
  for part in "$@"; do
    case "$part" in
      *" "*) shown="$shown \"$part\"" ;;
      *)     shown="$shown $part" ;;
    esac
  done
  echo "\$$shown"
  "$@"
}

# ---------- checks and questions ----------

if [ -e .git ]; then
  echo "This folder is already a Git repository, so nothing was changed."
  exit 1
fi

echo "GIT LAB: set up a repository and perform basic commit operations"
echo
read -r -p "Your name: " NAME
read -r -p "Your GitHub email: " EMAIL
read -r -p "Link to your EMPTY GitHub repository: " REPO

if [ -z "$NAME" ] || [ -z "$EMAIL" ] || [ -z "$REPO" ]; then
  echo "Name, email and link are all needed. Nothing was changed."
  exit 1
fi

# Check the link and sign-in now, before anything is created
echo
echo "Checking the GitHub link. If a browser window opens, sign in and allow access."
if ! BRANCHES=$(git ls-remote "$REPO"); then
  echo "Could not open that repository. Check the link and your sign-in. Nothing was changed."
  exit 1
fi
if [ -n "$BRANCHES" ]; then
  echo "That repository is not empty. Create a new one without a README. Nothing was changed."
  exit 1
fi

# ---------- the lab ----------

step "1. Set up the repository"
run "Check that Git is installed" git --version
run "Turn this folder into a repository, with a first branch called main" git init -b main
run "Set the author name for this repository" git config user.name "$NAME"
run "Set the author email for this repository" git config user.email "$EMAIL"

step "2. Stage files"
run "See which files Git is not tracking yet" git status
run "Stage the README and the line-ending rules" git add README.md .gitattributes
run "Stage the web page too" git add index.html
run "Changed our mind: take the web page back out of the stage" git rm --cached index.html
run "Short status: A = staged, ?? = untracked" git status --short

step "3. Make commits"
run "List what is staged and about to be saved" git diff --staged --stat
run "Save the staged files as the first commit" git commit -m "Add README"
run "Stage the website, its pictures, font and 3D library, and this script" git add index.html style.css site.js signature.js resume.js lib fonts img git-lab.sh
run "Save them as the second commit" git commit -m "Add portfolio website and lab script"

step "4. Ignore files"
echo "*.log" > .gitignore
echo "just a test" > test.log
echo
echo "# Created .gitignore (containing *.log) and a file called test.log"
run "test.log is not listed, because Git ignores it" git status --short
run "Stage everything that is not ignored" git add .
run "Commit the ignore rule" git commit -m "Ignore log files"
rm test.log

step "5. Look at the history and at changes"
run "One line per commit" git log --oneline
run "Details of the latest commit" git show --stat
echo "# Site notes" > NOTES.md
echo
echo "# Created a new file, NOTES.md"
run "Stage it" git add NOTES.md
run "Commit it" git commit -m "Start site notes"
echo "The 3D object is drawn in signature.js." >> NOTES.md
echo
echo "# Added a line to NOTES.md"
run "Show the line that changed and is not staged" git diff
run "Stage the change" git add NOTES.md
run "Unstage it again (the edit itself is kept)" git restore --staged NOTES.md

step "6. Stash unfinished work"
run "Put the unfinished change aside" git stash
run "See what is stashed" git stash list
run "The folder is clean again" git status --short
run "Bring the change back" git stash pop
run "Stage it" git add NOTES.md
run "Commit it" git commit -m "Note where the 3D object is drawn"

step "7. Create a branch and work on it"
run "Create a branch called scroll-notes" git branch scroll-notes
run "Move to it" git switch scroll-notes
echo "Scrolling is handled in site.js." >> NOTES.md
echo
echo "# Added another line to NOTES.md"
run "Stage the change" git add NOTES.md
run "Commit it on the scroll-notes branch" git commit -m "Note where scrolling is handled"
run "List branches: * marks the current one" git branch

step "8. Merge the branch into main"
run "Go back to main" git switch main
run "See how the two branches differ" git diff main scroll-notes
run "Merge scroll-notes into main with a merge commit" git merge --no-ff -m "Merge branch scroll-notes" scroll-notes
run "The history, drawn as a graph" git log --oneline --graph --all
run "Delete the branch: its work is now in main" git branch -d scroll-notes

step "9. Move and remove files"
run "Rename a file and stage the rename" git mv NOTES.md SITE-NOTES.md
run "Commit the rename" git commit -m "Rename the notes file"
run "Follow a file's history through the rename" git log --oneline --follow SITE-NOTES.md
run "Delete the file and stage the deletion" git rm SITE-NOTES.md
run "Commit the deletion" git commit -m "Remove the practice notes"

step "10. Tag a version"
run "Mark this commit as version 1.0" git tag -a v1.0 -m "First version of the portfolio"
run "List tags" git tag

step "11. Connect to GitHub and push"
run "Save the GitHub link under the name origin" git remote add origin "$REPO"
run "Check the link" git remote -v
run "Upload main, and remember origin/main for next time" git push -u origin main
run "Upload the tag" git push origin v1.0
run "Ask GitHub for any new changes" git fetch
run "Download and merge any new changes" git pull

step "Finished"
run "Nothing left to commit" git status
run "The full history" git log --oneline --graph --all
echo
echo "Done. Open your repository in the browser to see it:"
echo "$REPO"
