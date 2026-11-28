#!/usr/bin/env bash
set -euo pipefail

# CachyOS / Arch Linux installer for steelseriesgg-rs + SteelSeries GG Desktop UI (ssgg-gui)
REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$REPO_ROOT"

echo "==> Installing CachyOS / Arch build and runtime dependencies..."
sudo pacman -S --needed --noconfirm base-devel rust hidapi gtk3 webkit2gtk-4.1

echo "==> Building ssgg and ssgg-gui (with desktop + remap features)..."
cargo build --release --locked --features "desktop,remap" --bin ssgg --bin ssgg-gui

echo "==> Installing binaries to /usr/local/bin..."
sudo install -Dm755 target/release/ssgg /usr/local/bin/ssgg
sudo install -Dm755 target/release/ssgg-gui /usr/local/bin/ssgg-gui

echo "==> Installing udev rules for non-root SteelSeries USB/HID access..."
sudo install -Dm644 assets/70-steelseries.rules /etc/udev/rules.d/70-steelseries.rules
sudo install -Dm644 assets/70-steelseries-uinput.rules /etc/udev/rules.d/70-steelseries-uinput.rules
sudo install -Dm644 assets/ssgg-uinput.conf /etc/modules-load.d/ssgg-uinput.conf
sudo modprobe uinput || true
sudo udevadm control --reload-rules
sudo udevadm trigger

echo "==> Installing desktop entry & user systemd service..."
mkdir -p "$HOME/.local/share/applications" "$HOME/.config/systemd/user"
sed 's|Exec=ssgg-gui|Exec=/usr/local/bin/ssgg-gui|' assets/ssgg-gui.desktop \
  > "$HOME/.local/share/applications/ssgg-gui.desktop"
sed 's|ExecStart=/usr/bin/ssgg daemon|ExecStart=/usr/local/bin/ssgg daemon|' assets/ssgg.service \
  > "$HOME/.config/systemd/user/ssgg.service"
systemctl --user daemon-reload || true

echo ""
echo "Installation complete!"
echo "  Launch UI:            ssgg-gui"
echo "  Wayland NVIDIA fix:   WEBKIT_DISABLE_DMABUF_RENDERER=1 ssgg-gui"
echo "  Open in browser:      ssgg-gui --browser"
echo "  Key remapper group:   sudo usermod -aG input \$USER  (log out/in to apply)"
