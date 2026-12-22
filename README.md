<h1 align="center">✂️ Silence Cut</h1>

<p align="center">
  <b>One click to tighten talking-head audio in Adobe Premiere Pro.</b><br>
  Short breaths and pauses get ripple-deleted. Long gaps get cut out but left open, so your segments stay separate.
</p>

<p align="center">
  <img alt="status" src="https://img.shields.io/badge/status-experimental-orange">
  <img alt="platform" src="https://img.shields.io/badge/Premiere%20Pro-CEP%20panel-9999FF">
  <img alt="requires" src="https://img.shields.io/badge/requires-ffmpeg-2ea44f">
  <img alt="ai" src="https://img.shields.io/badge/built%20with-AI%20assistance-blue">
</p>

> ⚠️ **Experimental.** This panel was written with AI assistance. Its first version was tested on one Premiere Pro build (26.5.2) with a few clips; later changes are not yet tested in Premiere. Try it on a *duplicate* of your sequence. See [Status](#-status) for details.

---

## ✨ What it does

You record a voice-over or talking-head clip. It is full of tiny pauses and breaths, plus a few long breaks where you stopped recording. Cutting all of that by hand is slow.

Silence Cut finds every silence and treats it by length:

| Gap type | Example | What happens |
|---|---|---|
| 🫁 **Small gap** | a breath or short pause (about 8-10 frames) | **Ripple delete.** The gap closes and the edit is tight. |
| ⏸️ **Big gap** | a real break in the recording (seconds long) | **Plain delete.** The hole stays, so the segments stay separated on the timeline. |

```
BEFORE   ▮▮▮▮ ·breath· ▮▮▮▮ ·breath· ▮▮▮▮ ░░░░░░ long gap ░░░░░░ ▮▮▮▮ ·breath· ▮▮▮▮

AFTER    ▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮ ░░░░░░ long gap ░░░░░░ ▮▮▮▮▮▮▮▮▮▮▮▮
         └──── breaths ripple-deleted ───┘  └─ hole left open ─┘
```

## 🚀 Quick start

1. [Install](#-install) the panel and **ffmpeg**.
2. Open **Window > Extensions > Silence Cut** in Premiere Pro.
3. Select your audio clip on the timeline.
4. Click **Preview (no edits)** and check the numbers.
5. Click **Cut Silence**.

> 💡 Always **duplicate your sequence first**. Each cut is a separate undo step.

## 🧠 How it works

```mermaid
flowchart LR
    A[Select audio clip] --> B[Read clip info<br/>ExtendScript]
    B --> C[ffmpeg silencedetect<br/>finds every silence]
    C --> D[Convert to timeline time<br/>trim + pad each gap]
    D --> E{Gap length}
    E -->|shorter than Big gap| F[Razor + ripple delete]
    E -->|Big gap or longer| G[Razor + delete<br/>no ripple]
    F --> H[Tight edit]
    G --> H
```

1. **Detect:** Premiere's scripting cannot read audio levels, so the panel asks ffmpeg to scan the clip's source file for silence.
2. **Map:** silence times in the file are converted into timeline times, respecting where the clip is trimmed.
3. **Classify:** each silence is *small* or *big* by its length.
4. **Cut from the end backward**, so cutting a later gap never moves an earlier one.
5. **Razor, then delete:** the gap is split out with the razor and removed, with or without ripple.

## ⚙️ Settings

Defaults are tuned for voice recordings where breaths sit around **-30 dB** and last about **8-10 frames**, while real recording breaks are digital silence lasting seconds.

| Setting | Default | What it does |
|---|---|---|
| **Silence threshold (dB)** | `-28` | Anything quieter than this counts as silence. It must be *higher* than your breath level, or breaths are not detected. |
| **Min silence (sec)** | `0.2` | Ignore silences shorter than this. About 6 frames at 30 fps. |
| **Big gap from (sec)** | `1.0` | Silences this long or longer are *big* (no ripple). Shorter ones are *small* (ripple). |
| **Padding each side (sec)** | `0.04` | Keeps this much silence next to speech so word endings are not clipped. About 1 frame. Not added at the clip's own start and end. Set `0` for the tightest cut. |
| **Audio stream** | `1` | Which audio stream of the file to check, for files with several (for example OBS recordings). |
| **Also cut video tracks** | on | Razors and removes the same range on video tracks so picture stays in sync. |

### 🎛️ Tuning cheatsheet

| What you see | Try |
|---|---|
| Breaths are not being removed | Raise the threshold (for example `-26`) |
| Ends of quiet words are chopped | Lower the threshold (for example `-30`) or raise padding to `0.06` |
| Pauses feel too tight | Raise padding |
| Normal pauses between sentences are treated as big gaps | Raise **Big gap from** |
| Long gaps are being closed instead of left open | Lower **Big gap from** |

## 📦 Install

### Requirements

- Adobe Premiere Pro 15.0 or later
- [ffmpeg](https://ffmpeg.org/download.html) available in your `PATH` (or type its full path into the panel)
- Windows (developed here) or macOS (the installer and panel have not been tested on a real Mac yet)

### Windows installer

Download this repository (**Code > Download ZIP**), extract it, and double-click `install.bat`. It copies the panel into Premiere's CEP folder and turns on `PlayerDebugMode` (see the [Security note](#-security-note)). Then restart Premiere Pro.

### macOS installer

Install ffmpeg first, for example with [Homebrew](https://brew.sh): `brew install ffmpeg`. Then download and extract this repository, and run this in Terminal from its folder:

```bash
bash install.command
```

It does the same as the Windows installer. You can also double-click `install.command`; if macOS blocks it, allow it under **System Settings > Privacy & Security**. Then restart Premiere Pro.

To install by hand instead, follow the three steps below.

### 1. Copy the panel

Put this folder into Premiere's CEP extensions folder (keep the folder name `SilenceCut`):

| OS | Folder |
|---|---|
| Windows | `%APPDATA%\Adobe\CEP\extensions\` |
| macOS | `~/Library/Application Support/Adobe/CEP/extensions/` |

### 2. Allow unsigned panels

This panel is not signed by Adobe, so debug mode has to be on. See the [Security note](#-security-note) below for what this setting does.

**Windows** (Command Prompt):

```bat
for %v in (9 10 11 12 13 14) do reg add "HKCU\Software\Adobe\CSXS.%v" /v PlayerDebugMode /t REG_SZ /d 1 /f
```

**macOS** (Terminal):

```bash
for v in 9 10 11 12 13 14; do defaults write com.adobe.CSXS.$v PlayerDebugMode 1; done
```

### 3. Restart Premiere Pro

Then open **Window > Extensions > Silence Cut**.

## 🔒 Security note

**What `PlayerDebugMode` is.** Premiere Pro normally loads only CEP panels that carry an Adobe-recognised signature. Silence Cut is not signed, so the install steps turn on Adobe's own developer setting, `PlayerDebugMode`, which allows unsigned panels. The `CSXS.9` to `CSXS.14` numbers are CEP versions; different Premiere releases use different ones, which is why the commands set all six.

**What it changes.**

- It is a **per-user** setting (`HKCU` on Windows, your own preferences on macOS), not a system-wide one.
- While it is on, Premiere will load **any** unsigned panel placed in your CEP extensions folder, not only this one. Only install panels from sources you trust.
- Only the installers (`install.bat`, `install.command`) change this for you, using the same settings shown above. With the manual steps, you run the commands yourself.

**What this panel itself does.**

- It enables Node.js inside the panel so it can start `ffmpeg` on the selected clip's source file.
- It edits the timeline of the open sequence (razor and delete).
- It does not use the network, collect data, or upload anything. The code is small: see `js/main.js` and `host/host.jsx`.

**How to turn the setting off again.** Delete the key when you no longer need unsigned panels.

Windows (Command Prompt):

```bat
for %v in (9 10 11 12 13 14) do reg delete "HKCU\Software\Adobe\CSXS.%v" /v PlayerDebugMode /f
```

macOS (Terminal):

```bash
for v in 9 10 11 12 13 14; do defaults delete com.adobe.CSXS.$v PlayerDebugMode; done
```

Panels that depend on it will then stop appearing until you turn it back on.

## 🛠️ Troubleshooting

| Problem | Fix |
|---|---|
| Panel is missing from the Extensions menu | Re-check step 2 and restart Premiere. The folder must be directly inside `extensions`. |
| `Could not start ffmpeg` | Install ffmpeg, or paste its full path (for example `C:\ffmpeg\bin\ffmpeg.exe`) into the panel. |
| `ffmpeg failed on ...` | The log shows ffmpeg's own message. `matches no streams` means the file has no audio stream with that number. |
| `Select the audio clip(s) on the timeline first.` | Click the audio clip so it is highlighted, then run again. |
| `Skipped ...` or `Gap N failed` | A track could not be split or removed. Unlock it, or turn off **Also cut video tracks**. If it still fails, copy the log text into a GitHub issue. |
| Video and audio drift apart after cutting | Turn on sync lock for the affected tracks. |

## ⚠️ Limitations

- Silence is detected on the **source file**, not the timeline mix, so gain changes and effects are not considered.
- Clips with **speed changes** are not supported; the panel stops with an error.
- Select **one clip** (or clips on the same track). The panel stops if clips on several audio tracks are selected; Alt+click picks one half of a linked clip.
- If a file has **several audio streams**, only the one set in **Audio stream** is checked. The panel cannot tell which one your clip uses, so it shows a warning.
- If a video track cannot be split (for example, it is locked), that gap is skipped.
- No crossfade or audio transition is added at the joins (intentional).
- Every cut is its own undo step.


## 🧪 Status

| | |
|---|---|
| Written with | AI assistance (see disclaimer below) |
| Tested in Premiere Pro | **First version only, one build:** Premiere Pro 26.5.2 (Build 5). The later safety checks, edge trimming and Audio stream setting are **not yet tested in Premiere**. First version: Preview and Cut on a duplicate sequence (107 gaps cut, 0 not found), export OK. Other versions and clip types untested. |
| Automated tests | `node tests/silence-logic.test.js` and `node tests/host.test.js` (fake timeline) |
| Highest-risk parts | QE DOM `razor` timecode format, whether `remove(true, true)` ripples all synced tracks |

If you try it, please open an issue with your Premiere version, OS, and the panel log. That is the most useful thing you can give this project.

## 🗂️ Project structure

```
SilenceCut/
├── CSXS/
│   └── manifest.xml     # Panel registration, Node.js flags, panel size
├── host/
│   └── host.jsx         # ExtendScript: read selection, razor + remove clips
├── js/
│   ├── main.js          # Panel logic: runs ffmpeg, sends the cuts to Premiere
│   └── silence-logic.js # Gap detection and classification
├── tests/               # Run with Node.js, no Premiere needed
├── install.bat          # Windows installer
├── install.command      # macOS installer
├── index.html           # Panel UI
├── LICENSE
└── README.md
```

## ❓ FAQ

**Why a CEP panel and not a UXP plugin?**
Only CEP gives access to the razor tool (through the undocumented QE DOM) in current Premiere versions. UXP has no razor and no audio transition API.

**Why ffmpeg?**
Premiere's scripting cannot read audio samples. ffmpeg's `silencedetect` filter is a small, reliable way to find silences.

**Does it add audio crossfades?**
No. This was a deliberate choice to keep the tool simple.

**Does it upload anything?**
No. Everything runs locally and the panel does not use the network.

## 🙏 Credits and disclaimer

- **AI disclaimer:** this project was designed with the help of an AI assistant (Claude). The code has not been fully tested in Premiere Pro. Review it before relying on it for important work.
- **[ffmpeg](https://ffmpeg.org/)** performs the silence detection. It is not bundled; install it separately and follow its own license.
- Built on Adobe's CEP panel platform and the Premiere Pro ExtendScript / QE DOM APIs. No Adobe code is included in this repository.
- Adobe and Premiere Pro are trademarks of Adobe. This project is not affiliated with or endorsed by Adobe.

## 📄 License

[Apache License 2.0](LICENSE). Copyright 2026 Rasuyas.
