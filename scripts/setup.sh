#!/usr/bin/env bash
set -euo pipefail

# Automatischer 1-Klick / 1-Befehl Installer für SteelSeries GG Linux (CachyOS / Arch)
# Nutzung: curl -fsSL https://raw.githubusercontent.com/zfzfh/steelseriesgg-linux/feat/steelseries-gg-linux-ui/scripts/setup.sh | bash

REPO_URL="https://github.com/zfzfh/steelseriesgg-linux.git"
BRANCH="feat/steelseries-gg-linux-ui"
PKG_URL="https://github.com/zfzfh/steelseriesgg-linux/releases/download/cachyos-latest/ssgg-cachyos-x86_64.pkg.tar.zst"
FROM_SOURCE=0
NO_LAUNCH=0

for arg in "$@"; do
  case "$arg" in
    --from-source) FROM_SOURCE=1 ;;
    --no-launch) NO_LAUNCH=1 ;;
  esac
done

echo ""
echo "=========================================================="
echo "  SteelSeries GG für Linux — Automatischer Setup"
echo "=========================================================="
echo ""

if ! command -v pacman >/dev/null 2>&1; then
  echo "Fehler: Dieser Auto-Installer ist für CachyOS / Arch Linux (pacman) ausgelegt." >&2
  exit 1
fi

TMP_DIR="$(mktemp -d)"
cleanup() { rm -rf "$TMP_DIR"; }
trap cleanup EXIT

installed_from_pkg=0
if [[ "$FROM_SOURCE" -eq 0 ]]; then
  echo "==> Suche fertiges CachyOS-Installationspaket auf GitHub Releases..."
  if curl -fsSL --connect-timeout 10 -o "$TMP_DIR/ssgg-cachyos-x86_64.pkg.tar.zst" "$PKG_URL"; then
    echo "==> Fertiges Paket gefunden! Installiere App + Abhängigkeiten + udev-Regeln..."
    sudo pacman -U --needed --noconfirm "$TMP_DIR/ssgg-cachyos-x86_64.pkg.tar.zst"
    installed_from_pkg=1
  else
    echo "==> Noch kein fertiges Release-Paket online — baue automatisch aus dem Quellcode..."
  fi
fi

if [[ "$installed_from_pkg" -eq 0 ]]; then
  SRC_DIR="${XDG_DATA_HOME:-$HOME/.local/share}/steelseriesgg-linux"
  sudo pacman -S --needed --noconfirm git base-devel rust hidapi gtk3 webkit2gtk-4.1
  if [[ -d "$SRC_DIR/.git" ]]; then
    echo "==> Aktualisiere Quellcode in $SRC_DIR..."
    git -C "$SRC_DIR" fetch origin "$BRANCH"
    git -C "$SRC_DIR" checkout "$BRANCH"
    git -C "$SRC_DIR" pull --ff-only origin "$BRANCH"
  else
    echo "==> Lade Quellcode von GitHub herunter..."
    mkdir -p "$(dirname "$SRC_DIR")"
    git clone -b "$BRANCH" "$REPO_URL" "$SRC_DIR"
  fi
  bash "$SRC_DIR/scripts/install-cachyos.sh"
fi

echo "==> Aktiviere USB-Rechte & Benutzerdienst..."
sudo udevadm control --reload-rules || true
sudo udevadm trigger || true
if getent group input >/dev/null 2>&1 && ! id -nG "$USER" | tr ' ' '\n' | grep -qx input; then
  sudo usermod -aG input "$USER" || true
  echo "Hinweis: Benutzer '$USER' zur Gruppe 'input' hinzugefügt (für Key-Remapper einmal neu anmelden)."
fi
systemctl --user daemon-reload || true
systemctl --user enable --now ssgg.service || true
if command -v update-desktop-database >/dev/null 2>&1; then
  update-desktop-database "$HOME/.local/share/applications" 2>/dev/null || true
fi

echo ""
echo "Fertig! 'SteelSeries GG (ssgg)' ist jetzt installiert (auch im Startmenü)."

if [[ "$NO_LAUNCH" -eq 0 ]] && [[ -n "${DISPLAY:-}${WAYLAND_DISPLAY:-}" ]]; then
  echo "==> Starte SteelSeries GG UI..."
  nohup env WEBKIT_DISABLE_DMABUF_RENDERER=1 ssgg-gui >/dev/null 2>&1 &
  disown || true
fi
