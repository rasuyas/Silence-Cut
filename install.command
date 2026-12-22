#!/bin/bash
# macOS version of install.bat
pause() { [ -t 0 ] && read -r -n 1 -s -p "Press any key to close." && echo; }
failed() { echo; echo "Install failed."; pause; exit 1; }

SRC="$(cd "$(dirname "$0")" && pwd)" || failed
DEST="$HOME/Library/Application Support/Adobe/CEP/extensions/SilenceCut"
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"

echo "Copying the panel to \"$DEST\""
mkdir -p "$DEST" || failed
(cd "$SRC" && rsync -a --exclude __pycache__ index.html LICENSE CSXS host js "$DEST/") || failed

echo "Allowing unsigned CEP extensions"
for v in 9 10 11 12 13 14; do
  defaults write "com.adobe.CSXS.$v" PlayerDebugMode -string 1 || failed
done

command -v ffmpeg >/dev/null || echo "WARNING: ffmpeg was not found. Install it (brew install ffmpeg), or set its location in the panel under \"ffmpeg path\"."

echo
echo "Done. Restart Premiere Pro and open Window > Extensions > Silence Cut."
pause
exit 0
