// SteelSeries GG Linux Desktop UI (loaded after headset.js).
// Activates when served by `ssgg-gui` (token meta tag present) or with `?gg=1`.
'use strict';

(function () {
  const SVG_NS = 'http://www.w3.org/2000/svg';
  const UNIT = 44;
  const GAP = 5;

  const SWATCHES = [
    '#FF5200', '#FF0022', '#FF5544', '#FFB800', '#FFE600',
    '#88FF00', '#00FF55', '#00FFC8', '#00D4FF', '#2CB3FF',
    '#0055FF', '#8800FF', '#FF00AA', '#FFFFFF', '#000000',
  ];
  const QUICK_BG_SWATCHES = ['#000000', '#0A1020', '#1A0408', '#061812', '#1C1C22'];

  const PRESETS = [
    { name: 'SteelSeries Signature', mode: 'zones', colors: ['#FF5200', '#FF5200', '#FF7700', '#FF5200', '#FF3300', '#FF3300', '#FFB800', '#FF5200', '#FF6600', '#FF5200'] },
    { name: 'CachyOS Cyber', mode: 'zones', colors: ['#00FFC8', '#00D4FF', '#0088FF', '#00D4FF', '#00FFC8', '#00FFC8', '#00FFAA', '#00D4FF', '#0066FF', '#00FFC8'] },
    { name: 'Vaporwave', mode: 'zones', colors: ['#FF0099', '#9D00FF', '#00D4FF', '#9D00FF', '#FF0077', '#00D4FF', '#FF00AA', '#00FFC8', '#7700FF', '#FF00AA'] },
    { name: 'Inferno', mode: 'zones', colors: ['#FF0000', '#FF3300', '#FF6600', '#FF3300', '#CC0000', '#CC0000', '#FFAA00', '#FF4400', '#FF2200', '#FF3300'] },
    { name: 'Matrix', mode: 'zones', colors: ['#00FF44', '#00CC33', '#00FF66', '#00CC33', '#009922', '#009922', '#00FF88', '#00FF44', '#00BB33', '#00FF44'] },
    { name: 'Prism Rainbow', mode: 'zones', colors: ['#FF0000', '#FF7700', '#FFFF00', '#00FF00', '#FF0088', '#0088FF', '#00FFFF', '#0044FF', '#9D00FF', '#FF00AA'] },
    { name: 'Nordic Ice', mode: 'zones', colors: ['#E6F7FF', '#B3E5FF', '#7AD4FF', '#4DC3FF', '#00AAFF', '#00AAFF', '#4DC3FF', '#7AD4FF', '#B3E5FF', '#E6F7FF'] },
    { name: 'Sunset', mode: 'zones', colors: ['#4A0080', '#7B0099', '#B8006E', '#E62E45', '#FF5522', '#FF7700', '#FF9900', '#FFB800', '#FFD000', '#FFE666'] },
    { name: 'WASD Gaming', mode: 'zones', colors: ['#1A2230', '#FF5200', '#FF5200', '#1A2230', '#1A2230', '#1A2230', '#00D4FF', '#00D4FF', '#1A2230', '#1A2230'] },
    { name: 'Toxic Acid', mode: 'zones', colors: ['#AAFF00', '#55FF00', '#00FF66', '#00FFAA', '#9D00FF', '#7700FF', '#00FFAA', '#00FF66', '#55FF00', '#AAFF00'] },
    {
      name: 'Knight Rider',
      mode: 'pattern',
      pattern: { behavior: 'scanner', direction: 'bounce', order: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10], colors: ['#FF0011', '#FF4400'], bgColor: '#120004', transition: 'smooth', speed: 1.4, width: 2 },
    },
    {
      name: 'Cyber Lauflicht',
      mode: 'pattern',
      pattern: { behavior: 'chase', direction: 'ltr', order: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10], colors: ['#00FFC8', '#0088FF', '#9D00FF'], bgColor: '#040812', transition: 'smooth', speed: 1.5, width: 3 },
    },
    {
      name: 'Mitte Explosion',
      mode: 'pattern',
      pattern: { behavior: 'wave', direction: 'center_out', order: [5, 6, 4, 7, 3, 8, 2, 9, 1, 10], colors: ['#FF5200', '#FFB800', '#FF0066', '#7700FF'], bgColor: '#000000', transition: 'smooth', speed: 1.2, width: 2 },
    },
    {
      name: 'Polizei / Alarm',
      mode: 'pattern',
      pattern: { behavior: 'alternate', direction: 'ltr', order: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10], colors: ['#FF0022', '#0055FF'], bgColor: '#000000', transition: 'sharp', speed: 1.8, width: 5 },
    },
  ];

  // 10 vertical RGB zone strips of the Apex 3 (left-to-right across the 23-unit full-size board),
  // matching official SteelSeries GG's zone overlay geometry.
  const APEX3_ZONE_BOUNDS = [0.0, 2.15, 4.30, 6.45, 8.60, 10.75, 12.90, 15.45, 18.55, 21.00, 23.00];

  function zoneBoundsFor(formFactor, zCount) {
    if (formFactor === 'full' && zCount === 10) return APEX3_ZONE_BOUNDS;
    const totalW = formFactor === 'mini' ? 15.0 : formFactor === 'tkl' ? 18.5 : 23.0;
    const step = totalW / Math.max(1, zCount);
    return Array.from({ length: zCount + 1 }, (_, i) => i * step);
  }

  function zoneForKeyCenter(kx, kw, formFactor, zCount) {
    if (zCount <= 1) return 0;
    const cx = kx + kw * 0.5;
    const bounds = zoneBoundsFor(formFactor, zCount);
    for (let i = 0; i < zCount; i++) {
      if (cx < bounds[i + 1]) return i;
    }
    return zCount - 1;
  }

  // ISO-DE (QWERTZ) & ANSI-US (QWERTY) keyboard geometry for Full-Size, TKL and 60% Mini.
  // Each key: [hid, labelDE, labelUS, x, y, w, h]
  function buildLayoutRows(isoDe) {
    const L = (de, us) => (isoDe ? de : us);
    const rows = [
      // Row 0: Function row
      [0x29, 'Esc', 'Esc', 0, 0, 1, 1],
      [0x3a, 'F1', 'F1', 2, 0, 1, 1],
      [0x3b, 'F2', 'F2', 3, 0, 1, 1],
      [0x3c, 'F3', 'F3', 4, 0, 1, 1],
      [0x3d, 'F4', 'F4', 5, 0, 1, 1],
      [0x3e, 'F5', 'F5', 6.5, 0, 1, 1],
      [0x3f, 'F6', 'F6', 7.5, 0, 1, 1],
      [0x40, 'F7', 'F7', 8.5, 0, 1, 1],
      [0x41, 'F8', 'F8', 9.5, 0, 1, 1],
      [0x42, 'F9', 'F9', 11, 0, 1, 1],
      [0x43, 'F10', 'F10', 12, 0, 1, 1],
      [0x44, 'F11', 'F11', 13, 0, 1, 1],
      [0x45, 'F12', 'F12', 14, 0, 1, 1],
      [0x46, L('Druck', 'PrtSc'), 'PrtSc', 15.5, 0, 1, 1],
      [0x47, L('Rollen', 'ScrLk'), 'ScrLk', 16.5, 0, 1, 1],
      [0x48, 'Pause', 'Pause', 17.5, 0, 1, 1],

      // Row 1: Number row
      [0x35, L('^', '`'), '`', 0, 1.25, 1, 1],
      [0x1e, '1', '1', 1, 1.25, 1, 1],
      [0x1f, '2', '2', 2, 1.25, 1, 1],
      [0x20, '3', '3', 3, 1.25, 1, 1],
      [0x21, '4', '4', 4, 1.25, 1, 1],
      [0x22, '5', '5', 5, 1.25, 1, 1],
      [0x23, '6', '6', 6, 1.25, 1, 1],
      [0x24, '7', '7', 7, 1.25, 1, 1],
      [0x25, '8', '8', 8, 1.25, 1, 1],
      [0x26, '9', '9', 9, 1.25, 1, 1],
      [0x27, '0', '0', 10, 1.25, 1, 1],
      [0x2d, L('ß', '-'), '-', 11, 1.25, 1, 1],
      [0x2e, L('´', '='), '=', 12, 1.25, 1, 1],
      [0x2a, L('← Back', 'Bksp'), 'Bksp', 13, 1.25, 2, 1],
      [0x49, L('Einfg', 'Ins'), 'Ins', 15.5, 1.25, 1, 1],
      [0x4a, L('Pos1', 'Home'), 'Home', 16.5, 1.25, 1, 1],
      [0x4b, L('Bild↑', 'PgUp'), 'PgUp', 17.5, 1.25, 1, 1],
      [0x53, 'Num', 'Num', 19, 1.25, 1, 1],
      [0x54, '/', '/', 20, 1.25, 1, 1],
      [0x55, '*', '*', 21, 1.25, 1, 1],
      [0x56, '-', '-', 22, 1.25, 1, 1],

      // Row 2: Top alpha
      [0x2b, 'Tab', 'Tab', 0, 2.25, 1.5, 1],
      [0x14, 'Q', 'Q', 1.5, 2.25, 1, 1],
      [0x1a, 'W', 'W', 2.5, 2.25, 1, 1],
      [0x08, 'E', 'E', 3.5, 2.25, 1, 1],
      [0x15, 'R', 'R', 4.5, 2.25, 1, 1],
      [0x17, 'T', 'T', 5.5, 2.25, 1, 1],
      [0x1c, L('Z', 'Y'), 'Y', 6.5, 2.25, 1, 1],
      [0x18, 'U', 'U', 7.5, 2.25, 1, 1],
      [0x0c, 'I', 'I', 8.5, 2.25, 1, 1],
      [0x12, 'O', 'O', 9.5, 2.25, 1, 1],
      [0x13, 'P', 'P', 10.5, 2.25, 1, 1],
      [0x2f, L('Ü', '['), '[', 11.5, 2.25, 1, 1],
      [0x30, L('+', ']'), ']', 12.5, 2.25, 1, 1],
      [0x4c, L('Entf', 'Del'), 'Del', 15.5, 2.25, 1, 1],
      [0x4d, L('Ende', 'End'), 'End', 16.5, 2.25, 1, 1],
      [0x4e, L('Bild↓', 'PgDn'), 'PgDn', 17.5, 2.25, 1, 1],
      [0x5f, '7', '7', 19, 2.25, 1, 1],
      [0x60, '8', '8', 20, 2.25, 1, 1],
      [0x61, '9', '9', 21, 2.25, 1, 1],
      [0x57, '+', '+', 22, 2.25, 1, 2],

      // Row 3: Home row
      [0x39, L('Fest', 'Caps'), 'Caps', 0, 3.25, 1.75, 1],
      [0x04, 'A', 'A', 1.75, 3.25, 1, 1],
      [0x16, 'S', 'S', 2.75, 3.25, 1, 1],
      [0x07, 'D', 'D', 3.75, 3.25, 1, 1],
      [0x09, 'F', 'F', 4.75, 3.25, 1, 1],
      [0x0a, 'G', 'G', 5.75, 3.25, 1, 1],
      [0x0b, 'H', 'H', 6.75, 3.25, 1, 1],
      [0x0d, 'J', 'J', 7.75, 3.25, 1, 1],
      [0x0e, 'K', 'K', 8.75, 3.25, 1, 1],
      [0x0f, 'L', 'L', 9.75, 3.25, 1, 1],
      [0x33, L('Ö', ';'), ';', 10.75, 3.25, 1, 1],
      [0x34, L('Ä', "'"), "'", 11.75, 3.25, 1, 1],
      [0x5c, '4', '4', 19, 3.25, 1, 1],
      [0x5d, '5', '5', 20, 3.25, 1, 1],
      [0x5e, '6', '6', 21, 3.25, 1, 1],

      // Row 4: Shift row
      [0xe1, L('Shift', 'LShift'), 'LShift', 0, 4.25, isoDe ? 1.25 : 2.25, 1],
      [0x1d, L('Y', 'Z'), 'Z', 2.25, 4.25, 1, 1],
      [0x1b, 'X', 'X', 3.25, 4.25, 1, 1],
      [0x06, 'C', 'C', 4.25, 4.25, 1, 1],
      [0x19, 'V', 'V', 5.25, 4.25, 1, 1],
      [0x05, 'B', 'B', 6.25, 4.25, 1, 1],
      [0x11, 'N', 'N', 7.25, 4.25, 1, 1],
      [0x10, 'M', 'M', 8.25, 4.25, 1, 1],
      [0x36, ',', ',', 9.25, 4.25, 1, 1],
      [0x37, '.', '.', 10.25, 4.25, 1, 1],
      [0x38, L('-', '/'), '/', 11.25, 4.25, 1, 1],
      [0xe5, L('Shift', 'RShift'), 'RShift', 12.25, 4.25, 2.75, 1],
      [0x52, '↑', '↑', 16.5, 4.25, 1, 1],
      [0x59, '1', '1', 19, 4.25, 1, 1],
      [0x5a, '2', '2', 20, 4.25, 1, 1],
      [0x5b, '3', '3', 21, 4.25, 1, 1],
      [0x58, 'Ent', 'Ent', 22, 4.25, 1, 2],

      // Row 5: Bottom row
      [0xe0, L('Strg', 'LCtrl'), 'LCtrl', 0, 5.25, 1.25, 1],
      [0xe3, 'Win', 'LWin', 1.25, 5.25, 1.25, 1],
      [0xe2, 'Alt', 'LAlt', 2.5, 5.25, 1.25, 1],
      [0x2c, L('Leer', 'Space'), 'Space', 3.75, 5.25, 6.25, 1],
      [0xe6, L('AltGr', 'RAlt'), 'RAlt', 10, 5.25, 1.25, 1],
      [0xf0, 'SS', 'SS', 11.25, 5.25, 1.25, 1],
      [0x65, L('Menü', 'Menu'), 'Menu', 12.5, 5.25, 1.25, 1],
      [0xe4, L('Strg', 'RCtrl'), 'RCtrl', 13.75, 5.25, 1.25, 1],
      [0x50, '←', '←', 15.5, 5.25, 1, 1],
      [0x51, '↓', '↓', 16.5, 5.25, 1, 1],
      [0x4f, '→', '→', 17.5, 5.25, 1, 1],
      [0x62, '0', '0', 19, 5.25, 2, 1],
      [0x63, L(',', '.'), '.', 21, 5.25, 1, 1],
    ];

    if (isoDe) {
      rows.push([0x32, '#', '#', 12.75, 3.25, 1, 1]);
      rows.push([0x28, 'Enter', 'Enter', 13.75, 2.25, 1.25, 2]);
      rows.push([0x64, '< >', '< >', 1.25, 4.25, 1, 1]);
    } else {
      rows.push([0x31, '\\', '\\', 13.5, 2.25, 1.5, 1]);
      rows.push([0x28, 'Enter', 'Enter', 12.75, 3.25, 2.25, 1]);
    }
    return rows;
  }

  function keysForFormFactor(isoDe, formFactor) {
    const all = buildLayoutRows(isoDe);
    if (formFactor === 'mini') {
      return all.filter((k) => k[4] >= 1.25 && k[3] < 15.2);
    }
    if (formFactor === 'tkl') {
      return all.filter((k) => k[3] < 18.6);
    }
    return all;
  }

  // Maps HID usage -> ssgg remap key name (`InputKey::parse`).
  const HID_TO_REMAP_NAME = {
    0x04: 'a', 0x05: 'b', 0x06: 'c', 0x07: 'd', 0x08: 'e', 0x09: 'f', 0x0a: 'g',
    0x0b: 'h', 0x0c: 'i', 0x0d: 'j', 0x0e: 'k', 0x0f: 'l', 0x10: 'm', 0x11: 'n',
    0x12: 'o', 0x13: 'p', 0x14: 'q', 0x15: 'r', 0x16: 's', 0x17: 't', 0x18: 'u',
    0x19: 'v', 0x1a: 'w', 0x1b: 'x', 0x1c: 'y', 0x1d: 'z',
    0x1e: '1', 0x1f: '2', 0x20: '3', 0x21: '4', 0x22: '5', 0x23: '6', 0x24: '7',
    0x25: '8', 0x26: '9', 0x27: '0',
    0x28: 'enter', 0x29: 'esc', 0x2a: 'backspace', 0x2b: 'tab', 0x2c: 'space',
    0x2d: 'minus', 0x2e: 'equal', 0x2f: 'left_brace', 0x30: 'right_brace', 0x31: 'backslash',
    0x32: 'backslash', 0x33: 'semicolon', 0x34: 'apostrophe', 0x35: 'grave',
    0x36: 'comma', 0x37: 'dot', 0x38: 'slash', 0x39: 'caps_lock',
    0x3a: 'f1', 0x3b: 'f2', 0x3c: 'f3', 0x3d: 'f4', 0x3e: 'f5', 0x3f: 'f6',
    0x40: 'f7', 0x41: 'f8', 0x42: 'f9', 0x43: 'f10', 0x44: 'f11', 0x45: 'f12',
    0x46: 'print_screen', 0x47: 'scroll_lock', 0x48: 'pause',
    0x49: 'insert', 0x4a: 'home', 0x4b: 'page_up', 0x4c: 'delete', 0x4d: 'end', 0x4e: 'page_down',
    0x4f: 'right', 0x50: 'left', 0x51: 'down', 0x52: 'up',
    0x53: 'num_lock', 0x64: 'nonus_backslash', 0x65: 'menu',
    0xe0: 'left_ctrl', 0xe1: 'left_shift', 0xe2: 'left_alt', 0xe3: 'left_super',
    0xe4: 'right_ctrl', 0xe5: 'right_shift', 0xe6: 'right_alt', 0xe7: 'right_super',
  };

  const REMAP_TARGET_OPTIONS = [
    'esc', 'caps_lock', 'tab', 'enter', 'space', 'backspace', 'delete',
    'left_ctrl', 'left_shift', 'left_alt', 'left_super',
    'right_ctrl', 'right_shift', 'right_alt', 'right_super',
    'f1', 'f2', 'f3', 'f4', 'f5', 'f6', 'f7', 'f8', 'f9', 'f10', 'f11', 'f12',
    'f13', 'f14', 'f15', 'f16', 'f17', 'f18', 'f19', 'f20',
    'up', 'down', 'left', 'right', 'home', 'end', 'page_up', 'page_down', 'insert',
    'mute', 'volume_up', 'volume_down', 'play_pause', 'next_song', 'previous_song',
    'a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j', 'k', 'l', 'm',
    'n', 'o', 'p', 'q', 'r', 's', 't', 'u', 'v', 'w', 'x', 'y', 'z',
  ];

  // Minimal 5x7 bitmap font for OLED Text-to-OLED renderer (A-Z, 0-9, symbols, space).
  const FONT_5X7 = {
    ' ': [0, 0, 0, 0, 0],
    '!': [0, 0, 0x5f, 0, 0],
    '-': [0x08, 0x08, 0x08, 0x08, 0x08],
    '.': [0, 0x60, 0x60, 0, 0],
    ':': [0, 0x36, 0x36, 0, 0],
    '/': [0x20, 0x10, 0x08, 0x04, 0x02],
    '0': [0x3e, 0x51, 0x49, 0x45, 0x3e], '1': [0, 0x42, 0x7f, 0x40, 0],
    '2': [0x42, 0x61, 0x51, 0x49, 0x46], '3': [0x21, 0x41, 0x45, 0x4b, 0x31],
    '4': [0x18, 0x14, 0x12, 0x7f, 0x10], '5': [0x27, 0x45, 0x45, 0x45, 0x39],
    '6': [0x3c, 0x4a, 0x49, 0x49, 0x30], '7': [0x01, 0x71, 0x09, 0x05, 0x03],
    '8': [0x36, 0x49, 0x49, 0x49, 0x36], '9': [0x06, 0x49, 0x49, 0x29, 0x1e],
    'A': [0x7e, 0x11, 0x11, 0x11, 0x7e], 'B': [0x7f, 0x49, 0x49, 0x49, 0x36],
    'C': [0x3e, 0x41, 0x41, 0x41, 0x22], 'D': [0x7f, 0x41, 0x41, 0x22, 0x1c],
    'E': [0x7f, 0x49, 0x49, 0x49, 0x41], 'F': [0x7f, 0x09, 0x09, 0x09, 0x01],
    'G': [0x3e, 0x41, 0x49, 0x49, 0x7a], 'H': [0x7f, 0x08, 0x08, 0x08, 0x7f],
    'I': [0, 0x41, 0x7f, 0x41, 0], 'J': [0x20, 0x40, 0x41, 0x3f, 0x01],
    'K': [0x7f, 0x08, 0x14, 0x22, 0x41], 'L': [0x7f, 0x40, 0x40, 0x40, 0x40],
    'M': [0x7f, 0x02, 0x0c, 0x02, 0x7f], 'N': [0x7f, 0x04, 0x08, 0x10, 0x7f],
    'O': [0x3e, 0x41, 0x41, 0x41, 0x3e], 'P': [0x7f, 0x09, 0x09, 0x09, 0x06],
    'Q': [0x3e, 0x41, 0x51, 0x21, 0x5e], 'R': [0x7f, 0x09, 0x19, 0x29, 0x46],
    'S': [0x46, 0x49, 0x49, 0x49, 0x31], 'T': [0x01, 0x01, 0x7f, 0x01, 0x01],
    'U': [0x3f, 0x40, 0x40, 0x40, 0x3f], 'V': [0x1f, 0x20, 0x40, 0x20, 0x1f],
    'W': [0x3f, 0x40, 0x38, 0x40, 0x3f], 'X': [0x63, 0x14, 0x08, 0x14, 0x63],
    'Y': [0x07, 0x08, 0x70, 0x08, 0x07], 'Z': [0x61, 0x51, 0x49, 0x45, 0x43],
  };

  function el(tag, props, children) {
    const node = document.createElement(tag);
    if (props) Object.assign(node, props);
    for (const c of children || []) node.append(c);
    return node;
  }

  function svgEl(tag, attrs) {
    const node = document.createElementNS(SVG_NS, tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      node.setAttribute(k, String(v));
    }
    return node;
  }

  function hexToRgb(hex) {
    const m = /^#?([0-9a-fA-F]{6})$/.exec(String(hex || '').trim());
    if (!m) return { r: 255, g: 82, b: 0 };
    const n = parseInt(m[1], 16);
    return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
  }

  function rgbToHex(r, g, b) {
    const c = (v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0').toUpperCase();
    return `#${c(r)}${c(g)}${c(b)}`;
  }

  function hsvToHex(h, s, v) {
    const c = v * s;
    const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
    const m = v - c;
    let r = 0, g = 0, b = 0;
    if (h < 60) { r = c; g = x; }
    else if (h < 120) { r = x; g = c; }
    else if (h < 180) { g = c; b = x; }
    else if (h < 240) { g = x; b = c; }
    else if (h < 300) { r = x; b = c; }
    else { r = c; b = x; }
    return rgbToHex((r + m) * 255, (g + m) * 255, (b + m) * 255);
  }

  function hexToHsv(hex) {
    const { r, g, b } = hexToRgb(hex);
    const rn = r / 255, gn = g / 255, bn = b / 255;
    const max = Math.max(rn, gn, bn), min = Math.min(rn, gn, bn);
    const d = max - min;
    let h = 0;
    if (d > 0) {
      if (max === rn) h = 60 * (((gn - bn) / d) % 6);
      else if (max === gn) h = 60 * ((bn - rn) / d + 2);
      else h = 60 * ((rn - gn) / d + 4);
    }
    if (h < 0) h += 360;
    const s = max === 0 ? 0 : d / max;
    return { h, s, v: max };
  }

  function lerpHex(a, b, t) {
    const ca = hexToRgb(a);
    const cb = hexToRgb(b);
    return rgbToHex(
      ca.r + (cb.r - ca.r) * t,
      ca.g + (cb.g - ca.g) * t,
      ca.b + (cb.b - ca.b) * t,
    );
  }

  function actuationHeatColor(mm) {
    // 0.1 mm (hot orange-red) -> 2.0 mm (gold) -> 4.0 mm (cool blue)
    const t = Math.max(0, Math.min(1, (mm - 0.1) / 3.9));
    return t < 0.5 ? lerpHex('#FF3B1F', '#FFAA00', t * 2) : lerpHex('#FFAA00', '#2E8CFF', (t - 0.5) * 2);
  }

  async function mountGG() {
    const live = globalThis.SsggLive;
    const doc = document;
    const token = live && live.tokenFrom(doc);
    const demoMode = typeof location !== 'undefined' && location.search.includes('gg=1');
    const shell = doc.getElementById('ggShell');
    if (!shell || (!token && !demoMode)) return false;

    const api = async (path, body) => {
      if (!token) {
        return { ok: true, demo: true, path, body };
      }
      return live.call(token, path, body);
    };

    const app = {
      nav: 'engine',
      kbTab: 'lighting',
      isoDe: true,
      devices: [],
      kb: null,
      headset: null,
      mouse: null,
      rgb: {
        mode: 'static',
        color: '#FF5200',
        color2: '#00D4FF',
        colors: ['#FF5200', '#FFB800', '#00D4FF', '#9D00FF'],
        zone_colors: Array(10).fill('#FF5200'),
        key_colors: {},
        brightness: 100,
        speed: 1.0,
        direction: 'ltr',
        pattern: {
          behavior: 'scanner',
          direction: 'bounce',
          order: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10],
          colors: ['#FF5200', '#00D4FF', '#9D00FF'],
          bgColor: '#000000',
          transition: 'smooth',
          speed: 1.2,
          width: 2,
        },
        running: false,
      },
      selectedZones: new Set([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]),
      multiSelect: true,
      selectedKeys: new Set(),
      hoverZone: null,
      actuation: {
        primaryMm: 1.8,
        secondMm: 3.6,
        secondEnabled: false,
        perKeyMm: {},
        rapidTrigger: 2,
        rapidTap: false,
        rapidTapPairs: [],
        pairDraft: null,
        releaseMode: '0',
      },
      keymap: {
        layer: 'base',
        hardwareBindings: {},
        selectedHid: 0x39,
        remapDevice: '',
        remapBindings: { caps_lock: 'esc' },
        remapCompiled: false,
      },
      oled: {
        bytes: new Uint8Array(640),
        drawing: false,
        erase: false,
      },
      profiles: {
        list: [],
        defaultName: null,
      },
      customModes: (() => {
        try {
          const raw = localStorage.getItem('ssgg_custom_modes_v1');
          const parsed = raw ? JSON.parse(raw) : [];
          return Array.isArray(parsed) ? parsed : [];
        } catch (_) {
          return [];
        }
      })(),
      mouseState: null,
      system: null,
      toast: null,
      animStart: performance.now(),
    };

    function persistCustomModes() {
      try {
        localStorage.setItem('ssgg_custom_modes_v1', JSON.stringify(app.customModes));
      } catch (_) {}
    }

    function modeLabel(m) {
      const map = {
        static: 'Statisch',
        custom: 'Zonen',
        breathing: 'Atmen',
        spectrum: 'Spektrum',
        wave: 'Welle',
        gradient: 'Verlauf',
        pattern: 'Eigenes Muster',
        off: 'Aus',
      };
      return map[m] || m;
    }

    async function applyCustomMode(m) {
      if (!m) return;
      app.rgb.mode = m.mode || 'custom';
      if (m.color) app.rgb.color = m.color;
      if (m.color2) app.rgb.color2 = m.color2;
      if (Array.isArray(m.colors) && m.colors.length) app.rgb.colors = m.colors.slice();
      if (typeof m.speed === 'number') app.rgb.speed = m.speed;
      if (m.direction) app.rgb.direction = m.direction;
      if (m.pattern) {
        app.rgb.pattern = {
          ...app.rgb.pattern,
          ...m.pattern,
          order: Array.isArray(m.pattern.order) ? m.pattern.order.slice() : app.rgb.pattern.order.slice(),
          colors: Array.isArray(m.pattern.colors) ? m.pattern.colors.slice() : app.rgb.pattern.colors.slice(),
        };
      }
      if (Array.isArray(m.zone_colors) && m.zone_colors.length) {
        const zc = zoneCount();
        app.rgb.zone_colors = Array.from({ length: zc }, (_, i) => m.zone_colors[i % m.zone_colors.length]);
      }
      if (app.rgb.mode === 'custom') {
        await sendZones(app.rgb.zone_colors);
        render();
      } else if (app.rgb.mode === 'pattern') {
        await sendPattern();
      } else {
        await sendEffect({});
      }
      showToast(`Modus "${m.name}" aktiv`, 'ok');
    }

    function showToast(text, kind) {
      app.toast = { text, kind: kind || 'ok' };
      renderToast();
    }

    // Grab existing views so we can re-host Headset / CLI / Onboard editor cleanly.
    const legacyMain = doc.querySelector('#keyboardView > main');
    const legacyNameBar = doc.getElementById('nameBar');
    const legacyBelow = doc.getElementById('belowBox');
    const legacyHeadset = doc.getElementById('headsetView');
    const legacyControl = doc.getElementById('controlBox');

    const sidebar = el('aside', { className: 'gg-sidebar' });
    const mainArea = el('div', { className: 'gg-main' });
    const toastEl = el('div', { className: 'gg-toast', hidden: true });
    const contentEl = el('div', { className: 'gg-content' });
    mainArea.append(toastEl, contentEl);
    shell.replaceChildren(sidebar, mainArea);
    shell.hidden = false;
    doc.body.classList.add('gg-mode');

    function renderToast() {
      if (!app.toast) {
        toastEl.hidden = true;
        return;
      }
      toastEl.hidden = false;
      toastEl.className = `gg-toast ${app.toast.kind}`;
      toastEl.replaceChildren(
        el('span', { textContent: app.toast.text }),
        el('button', {
          type: 'button',
          className: 'btn',
          textContent: '×',
          onclick: () => { app.toast = null; renderToast(); },
        }),
      );
    }

    async function refreshAll() {
      if (!token) {
        // Demo fallback when opened with ?gg=1
        app.rgb.mode = 'custom';
        app.rgb.zone_colors = [
          '#7A6CFF', '#2CB3FF', '#1F6CFF', '#1D29FF', '#4400FF',
          '#7B00CC', '#DF004B', '#FF0011', '#FF5544', '#00E5CC',
        ];
        app.devices = [
          {
            name: 'Apex 3 (Vorschau)',
            device_type: 'keyboard',
            vendor_id: 0x1038,
            product_id: 0x161A,
            interface_number: 1,
            path: 'demo://apex-3',
            active: true,
          },
        ];
        app.kb = {
          name: 'Apex 3 (Vorschau)',
          product_id: 0x161A,
          product_hex: '0x161A',
          form_factor: 'full',
          zone_count: 10,
          zones: [
            { index: 0, name: 'Zone 1', position: 'Spalte 1' },
            { index: 1, name: 'Zone 2', position: 'Spalte 2' },
            { index: 2, name: 'Zone 3', position: 'Spalte 3' },
            { index: 3, name: 'Zone 4', position: 'Spalte 4' },
            { index: 4, name: 'Zone 5', position: 'Spalte 5' },
            { index: 5, name: 'Zone 6', position: 'Spalte 6' },
            { index: 6, name: 'Zone 7', position: 'Spalte 7' },
            { index: 7, name: 'Zone 8', position: 'Spalte 8' },
            { index: 8, name: 'Zone 9', position: 'Spalte 9' },
            { index: 9, name: 'Zone 10', position: 'Spalte 10' },
          ],
          supports_per_key_rgb: false,
          direct_frame_keys: [],
          supports_actuation: false,
          analog_keys: [],
          has_second_actuation: false,
          supports_oled: false,
          supports_live_keymap: false,
          supports_onboard_profile: false,
          protocol_note: 'Opera-GX / Browser-Vorschau (im echten ssgg-gui direkt per USB verbunden).',
        };
        app.profiles.list = [
          { name: 'CachyOS Gaming', description: 'Cyber-Cyan / 85% Helligkeit', keyboard: { brightness: 85 } },
          { name: 'Vaporwave Neon', description: 'Pink-Violett-Cyan / 100% Helligkeit', keyboard: { brightness: 100 } },
        ];
        app.profiles.defaultName = 'CachyOS Gaming';
        render();
        return;
      }

      try {
        const [devData, rgbData, profData, remapData, sysData] = await Promise.all([
          api('/api/devices'),
          api('/api/rgb/state').catch(() => null),
          api('/api/profiles').catch(() => ({ profiles: [] })),
          api('/api/remap').catch(() => null),
          api('/api/system/info').catch(() => null),
        ]);
        app.devices = devData.devices || [];
        app.kb = devData.keyboard || null;
        app.headset = devData.headset || null;
        app.mouse = devData.mouse || null;
        if (rgbData) {
          app.rgb = {
            ...app.rgb,
            ...rgbData,
            zone_colors: (rgbData.zone_colors && rgbData.zone_colors.length)
              ? rgbData.zone_colors
              : Array(app.kb ? app.kb.zone_count : 10).fill(rgbData.color || '#FF5200'),
          };
        }
        app.profiles.list = profData.profiles || [];
        app.profiles.defaultName = profData.default_profile || null;
        if (remapData) {
          app.keymap.remapDevice = remapData.device ? String(remapData.device) : '';
          app.keymap.remapBindings = remapData.bindings || {};
          app.keymap.remapCompiled = Boolean(remapData.feature_compiled);
        }
        app.system = sysData;
        if (app.mouse) {
          app.mouseState = await api('/api/mouse').catch(() => null);
        }
      } catch (e) {
        showToast(`Verbindungsfehler: ${e.message}`, 'err');
      }
      render();
    }

    function currentFormFactor() {
      if (app.kb && app.kb.form_factor) return app.kb.form_factor;
      return 'full';
    }

    function zoneCount() {
      return app.kb ? Math.max(1, app.kb.zone_count) : 10;
    }

    function effectiveZoneIndex(key) {
      const [, , , kx, , kw] = key;
      return zoneForKeyCenter(kx, kw, currentFormFactor(), zoneCount());
    }

    function buildPatternSlots(n, cfg) {
      if (cfg.direction === 'custom' && Array.isArray(cfg.order)) {
        const seen = new Set();
        const out = [];
        for (const raw of cfg.order) {
          const idx = Math.round(Number(raw)) - 1;
          if (Number.isFinite(idx) && idx >= 0 && idx < n && !seen.has(idx)) {
            seen.add(idx);
            out.push(idx);
          }
        }
        if (out.length) return out;
      }
      const seq = Array.from({ length: n }, (_, i) => i);
      return cfg.direction === 'rtl' ? seq.reverse() : seq;
    }

    function evaluatePatternZone(zIdx, n, t, cfg) {
      const pal = (cfg.colors && cfg.colors.length) ? cfg.colors : ['#FF5200'];
      const bg = cfg.bgColor || '#000000';
      const smooth = cfg.transition !== 'sharp';
      const spd = Math.max(0.1, Math.min(5.0, Number(cfg.speed) || 1.0));
      const w = Math.max(1, Math.min(5, Number(cfg.width) || 2));
      const slots = buildPatternSlots(n, cfg);
      const k = slots.indexOf(zIdx);
      if (k < 0) return bg;

      const L = slots.length;
      const mid = (n - 1) * 0.5;
      const pos = cfg.direction === 'center_out'
        ? (mid <= 0 ? 0 : Math.abs(zIdx - mid) / mid)
        : cfg.direction === 'out_center'
          ? (mid <= 0 ? 0 : 1 - Math.abs(zIdx - mid) / mid)
          : (L <= 1 ? 0 : k / (L - 1));

      const beh = cfg.behavior || 'wave';
      if (beh === 'scanner') {
        const prog = ((t * spd * 1.1) % 2 + 2) % 2;
        const headNorm = prog <= 1 ? prog : 2 - prog;
        const headIdx = cfg.direction === 'bounce'
          ? headNorm * Math.max(0, L - 1)
          : (t * spd * L) % L;
        let dist = Math.abs(k - headIdx);
        if (cfg.direction !== 'bounce' && L > 1) dist = Math.min(dist, L - dist);
        const intensity = smooth ? Math.max(0, Math.min(1, 1 - dist / w)) : (dist <= (w - 0.5) * 0.5 ? 1 : 0);
        const cycle = Math.floor(t * spd * 0.55) % pal.length;
        return lerpHex(bg, pal[cycle], intensity);
      }
      if (beh === 'chase') {
        const step = (t * spd * 3.5) % L;
        let dist;
        if (cfg.direction === 'bounce') {
          const p = ((t * spd * 1.2) % 2 + 2) % 2;
          const hn = p <= 1 ? p : 2 - p;
          dist = Math.abs(k - hn * Math.max(0, L - 1));
        } else {
          dist = ((k - step) % L + L) % L;
          if (dist > L * 0.5) dist = L - dist;
        }
        const col = pal[(k + Math.floor(t * spd)) % pal.length];
        if (smooth) return lerpHex(bg, col, Math.max(0, Math.min(1, 1 - dist / w)));
        return dist < w * 0.5 ? col : bg;
      }
      if (beh === 'pulse') {
        const raw = Math.sin(t * spd * 2.4 + pos * w * 0.4) * 0.5 + 0.5;
        const amt = smooth ? raw : (raw >= 0.5 ? 1 : 0);
        const cycle = Math.floor(t * spd * 0.38) % pal.length;
        return lerpHex(bg, pal[cycle], amt);
      }
      if (beh === 'step') {
        const tick = t * spd * 2.2;
        const stepI = Math.floor(tick);
        const frac = smooth ? (tick - stepI) : 0;
        return lerpHex(pal[(k + stepI) % pal.length], pal[(k + stepI + 1) % pal.length], frac);
      }
      if (beh === 'alternate') {
        const grp = Math.floor(k / w) % 2;
        const tick = t * spd * 2.4;
        const flip = (Math.floor(tick) + grp) % 2;
        const cA = pal[0];
        const cB = pal.length > 1 ? pal[1] : bg;
        if (smooth) {
          const s = Math.abs(Math.sin(tick * Math.PI));
          return lerpHex(flip === 0 ? cA : cB, flip === 0 ? cB : cA, 1 - s);
        }
        return flip === 0 ? cA : cB;
      }
      if (beh === 'sparkle') {
        const period = 0.7 / spd;
        const slotT = t / period + k * 0.618034;
        const bucket = Math.floor(slotT);
        const frac = slotT - bucket;
        const hash = (k * 37 + bucket * 17) % 100;
        if (hash < Math.min(85, w * 16)) {
          const env = smooth ? Math.sin(frac * Math.PI) : 1;
          return lerpHex(bg, pal[(k + bucket) % pal.length], env);
        }
        return bg;
      }
      // wave
      let phase;
      if (cfg.direction === 'bounce') {
        const p = ((t * spd * 0.6 + pos) % 2 + 2) % 2;
        phase = p <= 1 ? p : 2 - p;
      } else {
        phase = ((t * spd * 0.45 + pos) % 1 + 1) % 1;
      }
      const scaled = phase * pal.length;
      const idx = Math.floor(scaled) % pal.length;
      const next = (idx + 1) % pal.length;
      return lerpHex(pal[idx], pal[next], smooth ? (scaled - Math.floor(scaled)) : 0);
    }

    function previewColorForKey(key) {
      const [hid, , , x] = key;
      const mode = app.rgb.mode;
      const b = Math.max(0, Math.min(1, app.rgb.brightness / 100));
      const t = (performance.now() - app.animStart) / 1000;
      let hex = app.rgb.color;

      if (mode === 'off') return '#000000';
      if (mode === 'custom') {
        if (app.kb && app.kb.supports_per_key_rgb && app.rgb.key_colors[hid]) {
          hex = app.rgb.key_colors[hid];
        } else {
          const zIdx = effectiveZoneIndex(key);
          hex = app.rgb.zone_colors[zIdx] || app.rgb.color;
        }
      } else if (mode === 'pattern') {
        hex = evaluatePatternZone(effectiveZoneIndex(key), zoneCount(), t, app.rgb.pattern);
      } else if (mode === 'breathing') {
        const pulse = (Math.sin(t * app.rgb.speed * 2 * Math.PI) + 1) * 0.5;
        const c = hexToRgb(app.rgb.color);
        return rgbToHex(c.r * pulse * b, c.g * pulse * b, c.b * pulse * b);
      } else if (mode === 'spectrum') {
        hex = hsvToHex((t * app.rgb.speed * 360) % 360, 1, 1);
      } else if (mode === 'wave') {
        const nx = Math.max(0, Math.min(1, x / 23));
        const pos = app.rgb.direction === 'rtl' ? 1 - nx
          : app.rgb.direction === 'center_out' ? Math.abs(nx - 0.5) * 2
            : app.rgb.direction === 'out_center' ? 1 - Math.abs(nx - 0.5) * 2
              : nx;
        const pal = app.rgb.colors.length ? app.rgb.colors : ['#FF0000', '#00FF00', '#0000FF'];
        const phase = (t * app.rgb.speed + pos) % 1;
        const idx = Math.floor(phase * pal.length) % pal.length;
        const next = (idx + 1) % pal.length;
        hex = lerpHex(pal[idx], pal[next], (phase * pal.length) % 1);
      } else if (mode === 'gradient') {
        const nx = Math.max(0, Math.min(1, x / 23));
        hex = lerpHex(app.rgb.color, app.rgb.color2, nx);
      } else {
        const zIdx = effectiveZoneIndex(key);
        if (app.rgb.zone_colors[zIdx] && mode !== 'static') hex = app.rgb.zone_colors[zIdx];
      }

      const rgb = hexToRgb(hex);
      return rgbToHex(rgb.r * b, rgb.g * b, rgb.b * b);
    }

    function previewColorForZone(zIdx) {
      if (app.rgb.mode === 'pattern') {
        const b = Math.max(0, Math.min(1, app.rgb.brightness / 100));
        const t = (performance.now() - app.animStart) / 1000;
        const rgb = hexToRgb(evaluatePatternZone(zIdx, zoneCount(), t, app.rgb.pattern));
        return rgbToHex(rgb.r * b, rgb.g * b, rgb.b * b);
      }
      const bounds = zoneBoundsFor(currentFormFactor(), zoneCount());
      const cx = (bounds[zIdx] + bounds[zIdx + 1]) * 0.5;
      return previewColorForKey([0, '', '', cx, 0, 0, 0]);
    }

    // Live animation updater for the on-screen keyboard SVG while animated modes run.
    let svgKeyElements = [];
    let svgZoneBandElements = [];
    let orderRecording = false;
    setInterval(() => {
      if (!svgKeyElements.length && !svgZoneBandElements.length) return;
      if (!['breathing', 'spectrum', 'wave', 'pattern'].includes(app.rgb.mode)) return;
      if (app.nav === 'engine' && app.kbTab !== 'lighting' && app.nav !== 'prism') return;
      const isPerKey = Boolean(app.kb && app.kb.supports_per_key_rgb);
      if (isPerKey) {
        for (const item of svgKeyElements) {
          const col = previewColorForKey(item.key);
          item.glow.setAttribute('fill', col);
          item.glow.setAttribute('opacity', col === '#000000' ? '0' : '0.44');
          item.txt.setAttribute('fill', col === '#000000' ? '#7a8494' : col);
        }
      }
      for (const band of svgZoneBandElements) {
        const col = previewColorForZone(band.zIdx);
        const activeCol = col !== '#000000';
        band.fill.setAttribute('fill', col);
        band.fill.setAttribute('opacity', activeCol ? '0.82' : '0');
        if (band.halo) {
          band.halo.setAttribute('fill', col);
          band.halo.setAttribute('opacity', activeCol ? '0.32' : '0');
        }
        band.frame.setAttribute('stroke', activeCol ? col : '#2c3442');
      }
    }, 65);

    async function sendZones(colors) {
      app.rgb.mode = 'custom';
      app.rgb.zone_colors = colors.slice();
      renderKeyboardSvgOnly();
      try {
        await api('/api/rgb/zones', { colors, brightness: app.rgb.brightness });
        showToast('Zonenbeleuchtung angewendet', 'ok');
      } catch (e) {
        showToast(e.message, 'err');
      }
    }

    function refreshZonePillDots() {
      const dots = doc.querySelectorAll('.gg-zone-strip .gg-zone-pill .gg-zone-dot');
      dots.forEach((dot, idx) => {
        dot.style.background = app.rgb.zone_colors[idx] || app.rgb.color;
      });
    }

    async function sendPattern(override, keepDom) {
      app.rgb.mode = 'pattern';
      if (override) Object.assign(app.rgb.pattern, override);
      app.animStart = performance.now();
      if (keepDom) renderKeyboardSvgOnly();
      else render();
      const pat = app.rgb.pattern;
      const zeroOrder = (pat.order || []).map((v) => Math.max(0, Math.round(Number(v)) - 1));
      try {
        await api('/api/rgb/pattern', {
          behavior: pat.behavior,
          direction: pat.direction,
          order: zeroOrder,
          colors: pat.colors,
          bg_color: pat.bgColor,
          transition: pat.transition,
          speed: pat.speed,
          width: pat.width,
          brightness: app.rgb.brightness,
        });
        if (!keepDom) showToast(`Muster "${pat.behavior}" aktiv`, 'ok');
      } catch (e) {
        showToast(e.message, 'err');
      }
    }

    async function applyColorToSelectedZones(hex, keepDom) {
      const next = app.rgb.zone_colors.slice();
      while (next.length < zoneCount()) next.push(app.rgb.color);
      if (!app.selectedZones.size) app.selectedZones.add(0);
      for (const z of app.selectedZones) next[z] = hex;
      await sendZones(next);
      refreshZonePillDots();
      if (!keepDom) render();
    }

    async function sendEffect(override, keepDom) {
      Object.assign(app.rgb, override || {});
      app.animStart = performance.now();
      if (keepDom) renderKeyboardSvgOnly();
      else render();
      try {
        await api('/api/rgb/effect', {
          effect: app.rgb.mode === 'custom' ? 'static' : app.rgb.mode,
          color: app.rgb.color,
          color2: app.rgb.color2,
          colors: app.rgb.colors,
          speed: app.rgb.speed,
          direction: app.rgb.direction,
          brightness: app.rgb.brightness,
        });
        if (!keepDom) showToast(`Effekt "${app.rgb.mode}" aktiv`, 'ok');
      } catch (e) {
        showToast(e.message, 'err');
      }
    }

    let brightnessTimer = null;
    function setBrightnessLive(level) {
      app.rgb.brightness = level;
      clearTimeout(brightnessTimer);
      brightnessTimer = setTimeout(async () => {
        try {
          await api('/api/rgb/brightness', { level });
        } catch (e) {
          showToast(e.message, 'err');
        }
      }, 90);
    }

    function renderSidebar() {
      const items = [
        { id: 'home', ico: '⌂', label: 'Übersicht', sec: 'SteelSeries GG' },
        { id: 'engine', ico: '⌨', label: 'Engine · Tastatur', badge: app.kb ? app.kb.product_hex : '—' },
        { id: 'prism', ico: '◈', label: 'Prism · Beleuchtung' },
        { id: 'profiles', ico: '☰', label: 'Profile', badge: String(app.profiles.list.length) },
        { id: 'gear', ico: '🎧', label: 'Maus & Headset', sec: 'Weitere Geräte' },
        { id: 'system', ico: '⚙', label: 'System & CachyOS', sec: 'Linux Setup' },
      ];

      const kbStatus = app.kb
        ? el('div', { className: 'gg-device-chip' }, [
          el('strong', { textContent: app.kb.name }),
          el('span', { textContent: `${app.kb.product_hex} · ${zoneCount()} Zonen` }),
        ])
        : el('div', { className: 'gg-device-chip' }, [
          el('strong', { textContent: 'Keine Tastatur aktiv' }),
          el('span', { textContent: 'USB anschließen & scannen' }),
        ]);

      const navList = el('nav', { className: 'gg-nav' });
      for (const item of items) {
        if (item.sec) navList.append(el('div', { className: 'gg-nav-sec', textContent: item.sec }));
        const btn = el('button', {
          type: 'button',
          className: `gg-nav-btn${app.nav === item.id ? ' active' : ''}`,
          onclick: () => { app.nav = item.id; render(); },
        }, [
          el('span', { className: 'gg-nav-left' }, [
            el('i', { className: 'gg-nav-ico', textContent: item.ico }),
            el('span', { textContent: item.label }),
          ]),
          ...(item.badge ? [el('span', { className: 'gg-nav-badge', textContent: item.badge })] : []),
        ]);
        navList.append(btn);
      }

      const brightSlider = el('input', {
        type: 'range',
        min: 0,
        max: 100,
        value: app.rgb.brightness,
        oninput: (ev) => {
          const val = Number(ev.target.value);
          brightOut.textContent = `${val}%`;
          setBrightnessLive(val);
        },
      });
      const brightOut = el('span', { className: 'mono', textContent: `${app.rgb.brightness}%` });

      const profileSelect = el('select', {
        onchange: async (ev) => {
          if (!ev.target.value) return;
          try {
            await api('/api/profiles/apply', { name: ev.target.value });
            showToast(`Profil "${ev.target.value}" angewendet`, 'ok');
            refreshAll();
          } catch (e) {
            showToast(e.message, 'err');
          }
        },
      }, [
        el('option', { value: '', textContent: app.profiles.list.length ? 'Profil schnell laden…' : 'Keine Profile' }),
        ...app.profiles.list.map((p) => el('option', { value: p.name, textContent: p.name })),
      ]);

      sidebar.replaceChildren(
        el('div', { className: 'gg-brand' }, [
          el('div', { className: 'gg-brand-top' }, [
            el('h1', { className: 'gg-brand-title' }, ['STEELSERIES ', el('span', { textContent: 'GG' })]),
            el('span', { className: 'gg-pill', textContent: 'Linux' }),
          ]),
          kbStatus,
        ]),
        navList,
        el('div', { className: 'gg-side-foot' }, [
          el('div', { className: 'gg-quick-row' }, [
            el('label', { textContent: 'Helligkeit' }),
            el('div', { className: 'gg-quick-flex' }, [brightSlider, brightOut]),
          ]),
          el('div', { className: 'gg-quick-row' }, [
            el('label', { textContent: 'Schnell-Profil' }),
            profileSelect,
          ]),
          el('button', {
            type: 'button',
            className: 'btn',
            textContent: '↻ USB-Geräte neu scannen',
            onclick: async () => {
              try {
                const res = await api('/api/devices/rescan', {});
                app.devices = res.devices || [];
                app.kb = res.keyboard || null;
                app.headset = res.headset || null;
                app.mouse = res.mouse || null;
                showToast('Geräte neu eingelesen', 'ok');
                render();
              } catch (e) {
                showToast(e.message, 'err');
              }
            },
          }),
        ]),
      );
    }

    let boardHostRef = null;
    function renderKeyboardSvgOnly() {
      if (!boardHostRef) return;
      const stage = buildInteractiveKeyboard();
      boardHostRef.replaceChildren(stage);
    }

    function buildInteractiveKeyboard() {
      const formFactor = currentFormFactor();
      const keys = keysForFormFactor(app.isoDe, formFactor);
      const maxX = Math.max(...keys.map((k) => k[3] + k[5]));
      const maxY = Math.max(...keys.map((k) => k[4] + k[6]));
      const vw = maxX * UNIT;
      const vh = maxY * UNIT;

      const svg = svgEl('svg', {
        class: 'gg-board-svg',
        viewBox: `0 0 ${vw} ${vh}`,
        role: 'img',
        'aria-label': 'SteelSeries Tastatur',
      });

      svgKeyElements = [];
      svgZoneBandElements = [];
      const mode = app.nav === 'prism' ? 'lighting' : app.kbTab;
      const isPerKey = Boolean(app.kb && app.kb.supports_per_key_rgb);

      // Dark chassis backplate so under-key zone glows stand out between dark keycaps.
      svg.append(svgEl('rect', {
        x: 0,
        y: 0,
        width: vw,
        height: vh,
        rx: 8,
        fill: '#07090d',
      }));

      // Top-right media roller + button housing above the Numpad (Apex 3 / full-size chassis).
      if (formFactor === 'full') {
        const mx = 19.0 * UNIT + GAP / 2;
        const mw = 4.0 * UNIT - GAP;
        const mh = UNIT - GAP;
        svg.append(svgEl('rect', {
          x: mx,
          y: GAP / 2,
          width: mw,
          height: mh,
          rx: 6,
          fill: '#11151c',
          stroke: '#262d3a',
          'stroke-width': 1.2,
        }));
        svg.append(svgEl('rect', {
          x: mx + 12,
          y: GAP / 2 + 12,
          width: 34,
          height: 12,
          rx: 4,
          fill: '#1a202b',
          stroke: '#364052',
          'stroke-width': 1,
        }));
        svg.append(svgEl('circle', {
          cx: mx + 64,
          cy: GAP / 2 + 18,
          r: 7,
          fill: '#1a202b',
          stroke: '#364052',
          'stroke-width': 1,
        }));
      }

      // Layer 1 (UNDER the keys): 10 vertical RGB diffuser glow strips for Apex 3 / zone keyboards.
      const hitOverlayGroup = svgEl('g', {});
      if (mode === 'lighting' && !isPerKey) {
        const zc = zoneCount();
        const bounds = zoneBoundsFor(formFactor, zc);
        for (let zIdx = 0; zIdx < zc; zIdx++) {
          const bx = bounds[zIdx] * UNIT + 1;
          const bw = (bounds[zIdx + 1] - bounds[zIdx]) * UNIT - 2;
          const by = 1;
          const bh = vh - 2;
          const zCol = previewColorForZone(zIdx);
          const on = zCol !== '#000000';
          const isSelected = app.selectedZones.has(zIdx);

          const halo = svgEl('rect', {
            x: bx - 2,
            y: 0,
            width: bw + 4,
            height: vh,
            rx: 6,
            fill: zCol,
            opacity: on ? '0.32' : '0',
            style: 'pointer-events:none;',
          });
          const fill = svgEl('rect', {
            x: bx + 1,
            y: by + 1,
            width: Math.max(2, bw - 2),
            height: Math.max(2, bh - 2),
            rx: 5,
            fill: zCol,
            opacity: on ? '0.82' : '0',
            style: 'pointer-events:none;',
          });
          svg.append(halo, fill);

          const band = svgEl('g', {
            class: `gg-zone-band${isSelected ? ' selected' : ''}`,
          });
          const titleEl = svgEl('title', {});
          titleEl.textContent = `Zone ${zIdx + 1} (klicken oder ziehen zum Auswählen)`;

          const hit = svgEl('rect', {
            class: 'gg-zone-band-fill',
            x: bx,
            y: by,
            width: bw,
            height: bh,
            rx: 5,
            fill: 'transparent',
            opacity: '1',
          });
          const frame = svgEl('rect', {
            class: 'gg-zone-band-frame',
            x: bx,
            y: by,
            width: bw,
            height: bh,
            rx: 5,
            stroke: on ? zCol : '#2c3442',
            'stroke-opacity': isSelected ? '0.95' : '0.45',
          });
          const num = svgEl('text', {
            class: 'gg-zone-band-num',
            x: bx + bw - 6,
            y: bh - 6,
            'text-anchor': 'end',
            fill: on ? '#e8edf5' : '#7a8494',
          });
          num.textContent = String(zIdx + 1);

          band.append(titleEl, hit, frame, num);
          band.addEventListener('mousedown', (ev) => {
            if (ev.button !== 0) return;
            ev.preventDefault();
            if (orderRecording && app.rgb.mode === 'pattern') {
              if ((app.rgb.pattern.order || []).length < 20) {
                const nextOrd = (app.rgb.pattern.order || []).concat([zIdx + 1]);
                sendPattern({ direction: 'custom', order: nextOrd });
              }
              return;
            }
            startZoneDrag(svg, zIdx, ev.shiftKey, ev.clientX);
          });
          hitOverlayGroup.append(band);
          svgZoneBandElements.push({ zIdx, fill, halo, frame, group: band });
        }
      }

      // Layer 2 (ON TOP of diffuser zones): physical dark keycaps.
      for (const k of keys) {
        const [hid, lblDe, lblUs, kx, ky, kw, kh] = k;
        const x = kx * UNIT + GAP / 2;
        const y = ky * UNIT + GAP / 2;
        const w = kw * UNIT - GAP;
        const h = kh * UNIT - GAP;
        const zIdx = effectiveZoneIndex(k);

        const g = svgEl('g', { class: 'gg-key' });
        let isSelected = false;
        if (mode === 'lighting') {
          isSelected = isPerKey ? app.selectedKeys.has(hid) : app.selectedZones.has(zIdx);
        } else if (mode === 'bindings') {
          isSelected = app.keymap.selectedHid === hid;
        } else if (mode === 'actuation') {
          isSelected = app.selectedKeys.has(hid) || app.actuation.pairDraft === hid;
        }
        if (isSelected && (isPerKey || mode !== 'lighting')) g.classList.add('selected');

        const base = svgEl('rect', {
          class: 'gg-cap-base',
          x,
          y,
          width: w,
          height: h,
          rx: 5,
          fill: mode === 'lighting' && !isPerKey ? '#14171e' : '#171b22',
          stroke: mode === 'lighting' && !isPerKey ? '#2c3340' : '#343d4b',
        });
        let glowFill = '#000000';
        let glowOpacity = '0';
        let legendFill = '#e3e8f0';
        let subText = '';

        if (mode === 'lighting' && isPerKey) {
          glowFill = previewColorForKey(k);
          glowOpacity = glowFill === '#000000' ? '0' : '0.44';
          if (glowFill !== '#000000') legendFill = glowFill;
        } else if (mode === 'actuation') {
          const isAnalog = !app.kb || !app.kb.analog_keys.length || app.kb.analog_keys.includes(hid);
          if (isAnalog) {
            const mm = app.actuation.perKeyMm[hid] ?? app.actuation.primaryMm;
            glowFill = actuationHeatColor(mm);
            glowOpacity = '0.42';
            subText = `${mm.toFixed(1)}`;
          }
        } else if (mode === 'bindings') {
          if (app.kb && app.kb.supports_live_keymap && app.keymap.hardwareBindings[hid]) {
            const act = app.keymap.hardwareBindings[hid];
            if (act && !act.startsWith(`key:0x${hid.toString(16).toUpperCase().padStart(2, '0')}`)) {
              glowFill = '#FF5200';
              glowOpacity = '0.35';
              subText = act.replace('key:', '').slice(0, 6);
            }
          } else {
            const rName = HID_TO_REMAP_NAME[hid];
            if (rName && app.keymap.remapBindings[rName]) {
              const target = app.keymap.remapBindings[rName];
              glowFill = '#FF5200';
              glowOpacity = '0.45';
              subText = Array.isArray(target) ? target.join('+') : String(target);
              subText = subText.slice(0, 6);
            }
          }
        }

        const glow = svgEl('rect', {
          class: 'gg-cap-glow',
          x: x + 1,
          y: y + 1,
          width: Math.max(2, w - 2),
          height: Math.max(2, h - 2),
          rx: 4,
          fill: glowFill,
          opacity: glowOpacity,
        });

        const label = app.isoDe ? lblDe : lblUs;
        const txt = svgEl('text', {
          class: `gg-cap-legend${label.length > 4 ? ' sm' : ''}`,
          x: x + w / 2,
          y: y + (subText ? h * 0.44 : h * 0.56),
          fill: legendFill,
        });
        txt.textContent = label;

        g.append(base, glow, txt);
        if (subText) {
          const sub = svgEl('text', {
            class: 'gg-cap-sub',
            x: x + w / 2,
            y: y + h * 0.80,
          });
          sub.textContent = subText;
          g.append(sub);
        }

        g.addEventListener('click', (ev) => handleKeyBoardClick(k, ev));
        svg.append(g);
        svgKeyElements.push({ key: k, glow, txt, group: g });
      }

      if (mode === 'lighting' && !isPerKey) svg.append(hitOverlayGroup);

      return el('div', { className: 'gg-board-stage' }, [svg]);
    }

    function zoneAtClientX(svgEl, clientX) {
      const rect = svgEl.getBoundingClientRect();
      if (!rect.width) return null;
      const zc = zoneCount();
      const bounds = zoneBoundsFor(currentFormFactor(), zc);
      const totalW = bounds[zc];
      const ux = Math.max(0, Math.min(totalW - 0.001, ((clientX - rect.left) / rect.width) * totalW));
      for (let i = 0; i < zc; i++) {
        if (ux < bounds[i + 1]) return i;
      }
      return zc - 1;
    }

    function refreshDragZoneHighlights() {
      for (const b of svgZoneBandElements) {
        if (b.group) b.group.classList.toggle('selected', app.selectedZones.has(b.zIdx));
      }
      const pills = doc.querySelectorAll('.gg-zone-strip .gg-zone-pill');
      pills.forEach((pill, idx) => pill.classList.toggle('active', app.selectedZones.has(idx)));
    }

    function startZoneDrag(svgEl, startZ, shiftKey, startX) {
      const keepPrev = Boolean(shiftKey || app.multiSelect);
      const base = new Set(app.selectedZones);
      const addMode = keepPrev ? !base.has(startZ) : true;
      let curZ = startZ;
      let moved = false;

      const applyRange = (targetZ) => {
        const lo = Math.min(startZ, targetZ);
        const hi = Math.max(startZ, targetZ);
        const next = keepPrev ? new Set(base) : new Set();
        for (let z = lo; z <= hi; z++) {
          if (keepPrev && !addMode) next.delete(z);
          else next.add(z);
        }
        app.selectedZones = next;
        refreshDragZoneHighlights();
      };

      const onMove = (ev) => {
        const hit = zoneAtClientX(svgEl, ev.clientX);
        if (hit === null) return;
        if (hit !== startZ || Math.abs(ev.clientX - startX) > 6) moved = true;
        if (moved && hit !== curZ) {
          curZ = hit;
          applyRange(curZ);
        } else if (moved && app.selectedZones.size === base.size && !keepPrev) {
          applyRange(curZ);
        }
      };

      const onUp = () => {
        window.removeEventListener('mousemove', onMove);
        window.removeEventListener('mouseup', onUp);
        if (!moved) {
          toggleZoneSelection(startZ, shiftKey);
        } else if (!keepPrev) {
          applyColorToSelectedZones(app.rgb.color);
        } else {
          render();
        }
      };

      window.addEventListener('mousemove', onMove);
      window.addEventListener('mouseup', onUp);
    }

    function toggleZoneSelection(zIdx, multi) {
      if (multi || app.multiSelect) {
        if (app.selectedZones.has(zIdx)) app.selectedZones.delete(zIdx);
        else app.selectedZones.add(zIdx);
      } else {
        app.selectedZones = new Set([zIdx]);
        const next = app.rgb.zone_colors.slice();
        while (next.length < zoneCount()) next.push(app.rgb.color);
        next[zIdx] = app.rgb.color;
        sendZones(next);
      }
      render();
    }

    async function handleKeyBoardClick(k, ev) {
      const [hid] = k;
      const mode = app.nav === 'prism' ? 'lighting' : app.kbTab;
      if (mode === 'lighting') {
        if (app.kb && app.kb.supports_per_key_rgb) {
          if (ev.shiftKey) {
            if (app.selectedKeys.has(hid)) app.selectedKeys.delete(hid);
            else app.selectedKeys.add(hid);
          } else {
            app.selectedKeys = new Set([hid]);
          }
          app.rgb.mode = 'custom';
          for (const sel of app.selectedKeys) app.rgb.key_colors[sel] = app.rgb.color;
          renderKeyboardSvgOnly();
          try {
            const payload = Object.entries(app.rgb.key_colors).map(([h, c]) => ({ hid: Number(h), color: c }));
            await api('/api/rgb/per-key', { keys: payload, brightness: app.rgb.brightness });
            showToast('Tastenfarbe gesendet', 'ok');
          } catch (e) {
            showToast(e.message, 'err');
          }
        } else {
          toggleZoneSelection(effectiveZoneIndex(k), ev.shiftKey);
        }
      } else if (mode === 'bindings') {
        app.keymap.selectedHid = hid;
        render();
      } else if (mode === 'actuation') {
        if (app.actuation.pairDraft !== null && app.actuation.pairDraft !== hid) {
          app.actuation.rapidTapPairs.push({
            hid_1: app.actuation.pairDraft,
            hid_2: hid,
            mode: 0,
            report_both: false,
          });
          app.actuation.pairDraft = null;
          render();
          return;
        }
        if (ev.shiftKey) {
          if (app.selectedKeys.has(hid)) app.selectedKeys.delete(hid);
          else app.selectedKeys.add(hid);
        } else {
          app.selectedKeys = new Set([hid]);
        }
        render();
      }
    }

    function renderBoardHeader() {
      return el('div', { className: 'gg-board-toolbar' }, [
        el('div', { className: 'hs-line' }, [
          el('span', { className: 'gg-pill ok', textContent: app.kb ? app.kb.name : 'Tastatur-Vorschau' }),
          ...(app.kb ? [el('span', { className: 'hint', textContent: app.kb.protocol_note })] : []),
        ]),
        el('span', { className: 'seg' }, [
          el('button', {
            type: 'button',
            className: `btn seg${app.isoDe ? ' active' : ''}`,
            textContent: 'ISO-DE (QWERTZ)',
            onclick: () => { app.isoDe = true; render(); },
          }),
          el('button', {
            type: 'button',
            className: `btn seg${!app.isoDe ? ' active' : ''}`,
            textContent: 'ANSI-US',
            onclick: () => { app.isoDe = false; render(); },
          }),
        ]),
      ]);
    }

    function renderLightingView() {
      const boardCard = el('div', { className: 'gg-board-card' });
      boardCard.append(renderBoardHeader());
      boardHostRef = el('div');
      boardHostRef.append(buildInteractiveKeyboard());
      boardCard.append(boardHostRef);

      // Zone pills for Apex 3 / zone keyboards.
      const zones = (app.kb && app.kb.zones && app.kb.zones.length)
        ? app.kb.zones
        : Array.from({ length: zoneCount() }, (_, i) => ({ index: i, name: `Zone ${i + 1}` }));
      const strip = el('div', { className: 'gg-zone-strip' });
      for (const z of zones) {
        const zColor = app.rgb.zone_colors[z.index] || app.rgb.color;
        strip.append(el('button', {
          type: 'button',
          className: `gg-zone-pill${app.selectedZones.has(z.index) ? ' active' : ''}`,
          onclick: (ev) => toggleZoneSelection(z.index, ev.shiftKey),
        }, [
          el('span', { className: 'gg-zone-dot', style: `background:${zColor}` }),
          el('span', { textContent: `${z.index + 1}. ${z.name}` }),
        ]));
      }
      if (!(app.kb && app.kb.supports_per_key_rgb)) {
        const zc = zoneCount();
        const toggleSelBtn = (label, active, onClick) => el('button', {
          type: 'button',
          className: `gg-mini-btn${active ? ' active' : ''}`,
          textContent: label,
          onclick: onClick,
        });
        const selNames = Array.from(app.selectedZones).sort((a, b) => a - b).map((i) => i + 1).join(', ');
        const zoneToolbar = el('div', { className: 'gg-zone-toolbar' }, [
          el('div', { className: 'gg-zone-actions' }, [
            toggleSelBtn(
              app.multiSelect ? '✓ Mehrfachauswahl aktiv' : 'Sofort-Pinsel (einzeln)',
              app.multiSelect,
              () => { app.multiSelect = !app.multiSelect; render(); },
            ),
            el('span', {
              className: 'gg-pill ok',
              textContent: app.selectedZones.size
                ? `${app.selectedZones.size} markiert: Z${selNames}`
                : 'Keine Zone markiert',
            }),
          ]),
          el('div', { className: 'gg-zone-actions' }, [
            toggleSelBtn('Alle', false, () => {
              app.selectedZones = new Set(Array.from({ length: zc }, (_, i) => i));
              render();
            }),
            toggleSelBtn('Keine', false, () => {
              app.selectedZones = new Set();
              render();
            }),
            toggleSelBtn('Umkehren', false, () => {
              const next = new Set();
              for (let i = 0; i < zc; i++) if (!app.selectedZones.has(i)) next.add(i);
              app.selectedZones = next;
              render();
            }),
            toggleSelBtn('1–7 Hauptfeld', false, () => {
              app.selectedZones = new Set(Array.from({ length: Math.min(7, zc) }, (_, i) => i));
              render();
            }),
            toggleSelBtn('8–10 Rechts', false, () => {
              app.selectedZones = new Set([7, 8, 9].filter((i) => i < zc));
              render();
            }),
            toggleSelBtn('Ungerade', false, () => {
              app.selectedZones = new Set(Array.from({ length: zc }, (_, i) => i).filter((i) => i % 2 === 0));
              render();
            }),
            toggleSelBtn('Gerade', false, () => {
              app.selectedZones = new Set(Array.from({ length: zc }, (_, i) => i).filter((i) => i % 2 === 1));
              render();
            }),
          ]),
        ]);
        boardCard.append(
          el('div', {
            className: 'hint',
            textContent: app.multiSelect
              ? 'Mehrfachauswahl: Klicke mehrere Zonen (oben oder unten) und färbe alle markierten gemeinsam.'
              : 'Sofort-Pinsel: Klick färbt direkt · Shift+Klick markiert mehrere Zonen.',
          }),
          zoneToolbar,
          strip,
        );
      } else {
        boardCard.append(
          el('div', { className: 'hs-line' }, [
            el('button', {
              type: 'button',
              className: 'btn',
              textContent: 'WASD markieren',
              onclick: () => { app.selectedKeys = new Set([0x1a, 0x04, 0x16, 0x07]); render(); },
            }),
            el('button', {
              type: 'button',
              className: 'btn',
              textContent: 'Pfeiltasten',
              onclick: () => { app.selectedKeys = new Set([0x52, 0x50, 0x51, 0x4f]); render(); },
            }),
            el('button', {
              type: 'button',
              className: 'btn',
              textContent: 'Auswahl färben',
              onclick: async () => {
                app.rgb.mode = 'custom';
                for (const h of app.selectedKeys) app.rgb.key_colors[h] = app.rgb.color;
                renderKeyboardSvgOnly();
                const payload = Object.entries(app.rgb.key_colors).map(([h, c]) => ({ hid: Number(h), color: c }));
                if (payload.length) {
                  await api('/api/rgb/per-key', { keys: payload, brightness: app.rgb.brightness }).catch((e) => showToast(e.message, 'err'));
                }
              },
            }),
            el('button', {
              type: 'button',
              className: 'btn',
              textContent: 'Direct-Modus freigeben',
              onclick: () => api('/api/rgb/release', {}).then(() => showToast('Direct-Modus beendet', 'ok')).catch((e) => showToast(e.message, 'err')),
            }),
          ]),
        );
      }

      // Right inspector: Prism / Illumination controls
      const effects = [
        { id: 'static', label: 'Statisch' },
        { id: 'custom', label: 'Zonen / Tasten' },
        { id: 'pattern', label: 'Muster / Anim.' },
        { id: 'breathing', label: 'Atmen' },
        { id: 'spectrum', label: 'Spektrum' },
        { id: 'wave', label: 'Welle' },
        { id: 'gradient', label: 'Verlauf' },
        { id: 'off', label: 'Aus' },
      ];
      const effectGrid = el('div', { className: 'gg-effect-grid' }, effects.map((ef) => el('button', {
        type: 'button',
        className: `gg-effect-btn${app.rgb.mode === ef.id ? ' active' : ''}`,
        textContent: ef.label,
        onclick: () => {
          if (ef.id === 'custom') {
            app.rgb.mode = 'custom';
            sendZones(app.rgb.zone_colors);
            render();
          } else if (ef.id === 'pattern') {
            sendPattern();
          } else {
            sendEffect({ mode: ef.id });
          }
        },
      })));

      const commitActiveColor = (hex, keepDom) => {
        if (app.rgb.mode === 'custom') {
          applyColorToSelectedZones(hex, keepDom);
        } else if (app.rgb.mode === 'pattern') {
          app.rgb.pattern.colors[0] = hex;
          sendPattern(null, keepDom);
        } else {
          sendEffect({ mode: hex === '#000000' ? 'off' : (app.rgb.mode === 'off' ? 'static' : app.rgb.mode) }, keepDom);
        }
      };

      const hsvCursor = el('div', { className: 'gg-hsv-cursor' });
      const hsvBox = el('div', { className: 'gg-hsv-sv' }, [hsvCursor]);
      let curHsv = hexToHsv(app.rgb.color);
      const hsvHue = el('input', {
        type: 'range',
        className: 'gg-hsv-hue',
        min: 0,
        max: 360,
        step: 1,
        value: Math.round(curHsv.h),
      });
      const syncHsvUi = (hex) => {
        curHsv = hexToHsv(hex);
        hsvBox.style.background = `hsl(${Math.round(curHsv.h)}, 100%, 50%)`;
        hsvCursor.style.left = `${(curHsv.s * 100).toFixed(1)}%`;
        hsvCursor.style.top = `${((1 - curHsv.v) * 100).toFixed(1)}%`;
        hsvHue.value = String(Math.round(curHsv.h));
      };
      syncHsvUi(app.rgb.color);

      const previewActiveColor = (hex) => {
        app.rgb.color = hex;
        colorInput.value = hex;
        hexInput.value = hex;
        if (app.rgb.mode === 'custom' && app.selectedZones.size) {
          for (const z of app.selectedZones) app.rgb.zone_colors[z] = hex;
          refreshZonePillDots();
        } else if (app.rgb.mode === 'pattern') {
          app.rgb.pattern.colors[0] = hex;
        }
        renderKeyboardSvgOnly();
      };

      const pickHsvAt = (clientX, clientY) => {
        const rect = hsvBox.getBoundingClientRect();
        if (!rect.width || !rect.height) return app.rgb.color;
        const s = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
        const v = Math.max(0, Math.min(1, 1 - (clientY - rect.top) / rect.height));
        curHsv.s = s;
        curHsv.v = v;
        const hex = hsvToHex(curHsv.h, s, v);
        hsvBox.style.background = `hsl(${Math.round(curHsv.h)}, 100%, 50%)`;
        hsvCursor.style.left = `${(s * 100).toFixed(1)}%`;
        hsvCursor.style.top = `${((1 - v) * 100).toFixed(1)}%`;
        previewActiveColor(hex);
        return hex;
      };
      hsvBox.addEventListener('mousedown', (ev) => {
        if (ev.button !== 0) return;
        ev.preventDefault();
        pickHsvAt(ev.clientX, ev.clientY);
        const onMove = (mEv) => pickHsvAt(mEv.clientX, mEv.clientY);
        const onUp = () => {
          window.removeEventListener('mousemove', onMove);
          window.removeEventListener('mouseup', onUp);
          commitActiveColor(app.rgb.color, true);
        };
        window.addEventListener('mousemove', onMove);
        window.addEventListener('mouseup', onUp);
      });
      hsvHue.addEventListener('input', (ev) => {
        curHsv.h = Number(ev.target.value);
        hsvBox.style.background = `hsl(${Math.round(curHsv.h)}, 100%, 50%)`;
        if (curHsv.s < 0.05 && curHsv.v < 0.05) {
          curHsv.s = 1;
          curHsv.v = 1;
          hsvCursor.style.left = '100%';
          hsvCursor.style.top = '0%';
        }
        previewActiveColor(hsvToHex(curHsv.h, curHsv.s, curHsv.v));
      });
      hsvHue.addEventListener('change', () => commitActiveColor(app.rgb.color, true));

      const colorInput = el('input', {
        type: 'color',
        className: 'color',
        value: app.rgb.color,
        oninput: (ev) => {
          const hex = ev.target.value.toUpperCase();
          syncHsvUi(hex);
          previewActiveColor(hex);
        },
        onchange: () => commitActiveColor(app.rgb.color, true),
      });
      const hexInput = el('input', {
        type: 'text',
        value: app.rgb.color,
        maxLength: 7,
        style: 'width:96px',
        onchange: () => {
          const norm = live.normalizeHex(hexInput.value);
          if (!norm) return;
          const hex = `#${norm}`;
          syncHsvUi(hex);
          previewActiveColor(hex);
          commitActiveColor(hex, true);
        },
      });

      const swatches = el('div', { className: 'gg-swatches' }, SWATCHES.map((sw) => el('button', {
        type: 'button',
        className: 'gg-swatch-btn',
        style: `background:${sw}`,
        title: sw,
        onclick: () => {
          syncHsvUi(sw);
          previewActiveColor(sw);
          commitActiveColor(sw, true);
        },
      })));

      const presets = el('div', { className: 'gg-preset-grid' }, PRESETS.map((p) => {
        const barCols = p.mode === 'pattern' ? p.pattern.colors : p.colors;
        return el('button', {
          type: 'button',
          className: 'gg-preset-btn',
          onclick: () => {
            if (p.mode === 'pattern') {
              sendPattern({
                ...p.pattern,
                order: p.pattern.order.slice(),
                colors: p.pattern.colors.slice(),
              });
            } else {
              const zc = zoneCount();
              const cols = Array.from({ length: zc }, (_, i) => p.colors[i % p.colors.length]);
              sendZones(cols).then(() => render());
            }
          },
        }, [
          el('span', { textContent: p.mode === 'pattern' ? `⚡ ${p.name}` : p.name }),
          el('span', { className: 'gg-preset-bar' }, barCols.slice(0, 4).map((c) => el('span', { style: `background:${c}` }))),
        ]);
      }));

      const side = el('div', { className: 'gg-side-panel' }, [
        el('h3', { textContent: 'Effekt & Farbe' }),
        effectGrid,
        el('div', { className: 'gg-field' }, [
          el('div', { className: 'gg-field-row' }, [
            el('label', { textContent: app.selectedZones.size > 1 ? `Farbe für ${app.selectedZones.size} markierte Zonen` : 'Primärfarbe' }),
            el('div', { className: 'hs-line' }, [colorInput, hexInput]),
          ]),
          el('div', { className: 'gg-hsv-wrap' }, [hsvBox, hsvHue]),
          swatches,
        ]),
      ]);

      if (app.rgb.mode === 'gradient') {
        const c2 = el('input', {
          type: 'color',
          className: 'color',
          value: app.rgb.color2,
          oninput: (ev) => { app.rgb.color2 = ev.target.value.toUpperCase(); renderKeyboardSvgOnly(); },
          onchange: (ev) => { app.rgb.color2 = ev.target.value.toUpperCase(); sendEffect({}, true); },
        });
        const c2Swatches = el('div', { className: 'gg-swatches' }, SWATCHES.slice(0, 12).map((sw) => el('button', {
          type: 'button',
          className: 'gg-swatch-btn',
          style: `background:${sw};width:20px;height:20px;`,
          title: `Endfarbe: ${sw}`,
          onclick: () => { app.rgb.color2 = sw; sendEffect({}); },
        })));
        side.append(
          el('div', { className: 'gg-field-row' }, [el('label', { textContent: 'Endfarbe (Verlauf)' }), c2]),
          c2Swatches,
        );
      }

      if (['breathing', 'spectrum', 'wave'].includes(app.rgb.mode)) {
        const speedOut = el('span', { className: 'mono', textContent: `${app.rgb.speed.toFixed(1)}x` });
        const speedRange = el('input', {
          type: 'range',
          min: 0.2,
          max: 4.0,
          step: 0.1,
          value: app.rgb.speed,
          oninput: (ev) => { app.rgb.speed = Number(ev.target.value); speedOut.textContent = `${app.rgb.speed.toFixed(1)}x`; },
          onchange: () => sendEffect({}, true),
        });
        side.append(el('div', { className: 'gg-field' }, [
          el('div', { className: 'gg-field-row' }, [el('label', { textContent: 'Geschwindigkeit' }), speedOut]),
          speedRange,
        ]));
      }

      if (app.rgb.mode === 'wave') {
        const dirs = [
          { id: 'ltr', label: '→ Links–Rechts' },
          { id: 'rtl', label: '← Rechts–Links' },
          { id: 'center_out', label: '↔ Mitte–Außen' },
          { id: 'out_center', label: '→← Außen–Mitte' },
        ];
        const stopsRow = el('div', { className: 'gg-stop-row' }, [
          ...app.rgb.colors.map((c, idx) => el('div', { className: 'gg-stop-chip' }, [
            el('input', {
              type: 'color',
              value: c,
              oninput: (ev) => {
                app.rgb.colors[idx] = ev.target.value.toUpperCase();
                renderKeyboardSvgOnly();
              },
              onchange: () => sendEffect({}, true),
            }),
            ...(app.rgb.colors.length > 2 ? [el('button', {
              type: 'button',
              className: 'btn',
              style: 'padding:2px 6px;font-size:11px;',
              textContent: '×',
              onclick: () => { app.rgb.colors.splice(idx, 1); sendEffect({}); },
            })] : []),
          ])),
          el('button', {
            type: 'button',
            className: 'btn',
            textContent: '+ Farbe',
            onclick: () => { app.rgb.colors.push(app.rgb.color); sendEffect({}); },
          }),
          el('button', {
            type: 'button',
            className: 'btn',
            textContent: 'Aus Zonen übernehmen',
            onclick: () => { app.rgb.colors = app.rgb.zone_colors.slice(); sendEffect({}); },
          }),
        ]);
        const waveQuick = el('div', { className: 'gg-swatches' }, SWATCHES.slice(0, 12).map((sw) => el('button', {
          type: 'button',
          className: 'gg-swatch-btn',
          style: `background:${sw};width:20px;height:20px;`,
          title: `+ Standardfarbe ${sw} zur Welle hinzufügen`,
          onclick: () => { app.rgb.colors.push(sw); sendEffect({}); },
        })));
        side.append(
          el('div', { className: 'gg-field' }, [
            el('label', { textContent: 'Wellenrichtung' }),
            el('div', { className: 'btnrow' }, dirs.map((d) => el('button', {
              type: 'button',
              className: `btn${app.rgb.direction === d.id ? ' primary' : ''}`,
              textContent: d.label,
              onclick: () => sendEffect({ direction: d.id }),
            }))),
          ]),
          el('div', { className: 'gg-field' }, [
            el('label', { textContent: 'Wellen-Farben (eigene Palette)' }),
            stopsRow,
            waveQuick,
          ]),
        );
      }

      if (app.rgb.mode === 'pattern') {
        const pat = app.rgb.pattern;
        const zc = zoneCount();
        const behaviors = [
          { id: 'scanner', label: 'Scanner (K.I.T.T.)' },
          { id: 'chase', label: 'Lauflicht (Chase)' },
          { id: 'wave', label: 'Fließende Welle' },
          { id: 'pulse', label: 'Pulsieren / Atmen' },
          { id: 'step', label: 'Muster-Schritte' },
          { id: 'alternate', label: 'Alternierend' },
          { id: 'sparkle', label: 'Funkeln (Sparkle)' },
        ];
        const behSel = el('select', {
          value: pat.behavior,
          onchange: (ev) => sendPattern({ behavior: ev.target.value }),
        }, behaviors.map((b) => el('option', { value: b.id, textContent: b.label, selected: pat.behavior === b.id })));

        const dirOpts = [
          { id: 'ltr', label: 'Links → Rechts' },
          { id: 'rtl', label: 'Rechts → Links' },
          { id: 'bounce', label: 'Ping-Pong (Hin & Her)' },
          { id: 'center_out', label: 'Mitte → Außen' },
          { id: 'out_center', label: 'Außen → Mitte' },
          { id: 'custom', label: 'Eigene Reihenfolge' },
        ];
        const dirSel = el('select', {
          value: pat.direction,
          onchange: (ev) => sendPattern({ direction: ev.target.value }),
        }, dirOpts.map((d) => el('option', { value: d.id, textContent: d.label, selected: pat.direction === d.id })));

        const transSel = el('select', {
          value: pat.transition,
          onchange: (ev) => sendPattern({ transition: ev.target.value }),
        }, [
          el('option', { value: 'smooth', textContent: 'Weich / Fading', selected: pat.transition === 'smooth' }),
          el('option', { value: 'sharp', textContent: 'Hart / Schrittweise', selected: pat.transition === 'sharp' }),
        ]);

        const bgCol = el('input', {
          type: 'color',
          className: 'color',
          value: pat.bgColor,
          oninput: (ev) => { pat.bgColor = ev.target.value.toUpperCase(); renderKeyboardSvgOnly(); },
          onchange: (ev) => sendPattern({ bgColor: ev.target.value.toUpperCase() }, true),
        });
        const bgWrap = el('div', { className: 'hs-line' }, [
          bgCol,
          ...QUICK_BG_SWATCHES.map((sw) => el('button', {
            type: 'button',
            className: 'gg-swatch-btn',
            style: `background:${sw};width:18px;height:18px;`,
            title: `Hintergrund: ${sw}`,
            onclick: () => sendPattern({ bgColor: sw }),
          })),
        ]);

        const spdOut = el('span', { className: 'mono', textContent: `${pat.speed.toFixed(1)}x` });
        const spdInp = el('input', {
          type: 'range',
          min: 0.2,
          max: 4.0,
          step: 0.1,
          value: pat.speed,
          oninput: (ev) => { pat.speed = Number(ev.target.value); spdOut.textContent = `${pat.speed.toFixed(1)}x`; },
          onchange: () => sendPattern(null, true),
        });

        const wOut = el('span', { className: 'mono', textContent: `${pat.width} Zonen` });
        const wInp = el('input', {
          type: 'range',
          min: 1,
          max: 5,
          step: 1,
          value: pat.width,
          oninput: (ev) => { pat.width = Number(ev.target.value); wOut.textContent = `${pat.width} Zonen`; },
          onchange: () => sendPattern(null, true),
        });

        const curOrder = Array.isArray(pat.order) && pat.order.length ? pat.order : Array.from({ length: zc }, (_, i) => i + 1);
        const orderSeqRow = el('div', { className: 'gg-order-strip' }, curOrder.length
          ? curOrder.map((zNum, idx) => el('button', {
            type: 'button',
            className: 'gg-order-chip',
            title: `Schritt ${idx + 1}: Zone ${zNum} entfernen`,
            textContent: `${idx + 1}. Z${zNum} ×`,
            onclick: () => {
              const next = curOrder.slice();
              next.splice(idx, 1);
              sendPattern({ direction: 'custom', order: next });
            },
          }))
          : [el('span', { className: 'hint', textContent: 'Klicke Zonen unten oder auf der Tastatur an…' })]);

        const orderPadRow = el('div', { className: 'gg-order-strip' }, Array.from({ length: zc }, (_, i) => {
          const zNum = i + 1;
          const stepPos = (pat.order || []).indexOf(zNum);
          const inOrd = stepPos >= 0;
          return el('button', {
            type: 'button',
            className: `gg-mini-btn${inOrd ? ' active' : ''}`,
            textContent: inOrd ? `Z${zNum} (#${stepPos + 1})` : `Z${zNum}`,
            onclick: () => {
              if (orderRecording) {
                const next = (pat.order || []).slice();
                if (next.length < 20) next.push(zNum);
                sendPattern({ direction: 'custom', order: next });
              } else if (inOrd && curOrder.length > 1) {
                const next = curOrder.filter((v) => v !== zNum);
                sendPattern({ direction: 'custom', order: next });
              } else {
                const next = (pat.order || []).concat([zNum]);
                sendPattern({ direction: 'custom', order: next });
              }
            },
          });
        }));

        const orderControls = el('div', { className: 'gg-order-strip' }, [
          el('button', {
            type: 'button',
            className: `gg-mini-btn${orderRecording ? ' active' : ''}`,
            textContent: orderRecording ? '✓ Aufnahme beenden' : '🎯 Neu anklicken',
            onclick: () => {
              orderRecording = !orderRecording;
              if (orderRecording) sendPattern({ direction: 'custom', order: [] });
              else render();
            },
          }),
          el('button', {
            type: 'button',
            className: 'gg-mini-btn',
            textContent: '↩ Zurück',
            onclick: () => {
              const next = (pat.order || []).slice(0, -1);
              sendPattern({ direction: 'custom', order: next.length ? next : [1] });
            },
          }),
          el('button', {
            type: 'button',
            className: 'gg-mini-btn',
            textContent: '⇄ Umdrehen',
            onclick: () => sendPattern({ direction: 'custom', order: curOrder.slice().reverse() }),
          }),
        ]);

        const orderPresets = el('div', { className: 'gg-order-strip' }, [
          el('button', {
            type: 'button',
            className: 'gg-order-chip',
            textContent: '1→10',
            onclick: () => {
              orderRecording = false;
              sendPattern({ direction: 'custom', order: Array.from({ length: zc }, (_, i) => i + 1) });
            },
          }),
          el('button', {
            type: 'button',
            className: 'gg-order-chip',
            textContent: 'Außen→Mitte',
            onclick: () => {
              orderRecording = false;
              sendPattern({ direction: 'custom', order: [1, 10, 2, 9, 3, 8, 4, 7, 5, 6].filter((v) => v <= zc) });
            },
          }),
          el('button', {
            type: 'button',
            className: 'gg-order-chip',
            textContent: 'Mitte→Außen',
            onclick: () => {
              orderRecording = false;
              sendPattern({ direction: 'custom', order: [5, 6, 4, 7, 3, 8, 2, 9, 1, 10].filter((v) => v <= zc) });
            },
          }),
          el('button', {
            type: 'button',
            className: 'gg-order-chip',
            textContent: 'Ungerade→Gerade',
            onclick: () => {
              orderRecording = false;
              sendPattern({ direction: 'custom', order: [1, 3, 5, 7, 9, 2, 4, 6, 8, 10].filter((v) => v <= zc) });
            },
          }),
          ...(app.selectedZones.size ? [el('button', {
            type: 'button',
            className: 'gg-order-chip',
            textContent: 'Nur markierte Zonen',
            onclick: () => {
              orderRecording = false;
              sendPattern({
                direction: 'custom',
                order: Array.from(app.selectedZones).sort((a, b) => a - b).map((i) => i + 1),
              });
            },
          })] : []),
        ]);

        const patStops = el('div', { className: 'gg-stop-row' }, [
          ...pat.colors.map((c, idx) => el('div', { className: 'gg-stop-chip' }, [
            el('input', {
              type: 'color',
              value: c,
              oninput: (ev) => { pat.colors[idx] = ev.target.value.toUpperCase(); renderKeyboardSvgOnly(); },
              onchange: () => sendPattern(null, true),
            }),
            ...(pat.colors.length > 1 ? [el('button', {
              type: 'button',
              className: 'btn',
              style: 'padding:2px 6px;font-size:11px;',
              textContent: '×',
              onclick: () => { pat.colors.splice(idx, 1); sendPattern(); },
            })] : []),
          ])),
          el('button', {
            type: 'button',
            className: 'btn',
            textContent: '+ Farbe',
            onclick: () => { pat.colors.push(app.rgb.color); sendPattern(); },
          }),
          el('button', {
            type: 'button',
            className: 'btn',
            textContent: 'Aus Zonen',
            onclick: () => sendPattern({ colors: app.rgb.zone_colors.slice() }),
          }),
        ]);
        const patQuick = el('div', { className: 'gg-swatches' }, SWATCHES.slice(0, 12).map((sw) => el('button', {
          type: 'button',
          className: 'gg-swatch-btn',
          style: `background:${sw};width:20px;height:20px;`,
          title: `+ Standardfarbe ${sw} hinzufügen`,
          onclick: () => { pat.colors.push(sw); sendPattern(); },
        })));

        side.append(el('div', { className: 'gg-anim-box' }, [
          el('label', { textContent: 'Muster- & Animations-Creator', style: 'color:#fff;font-weight:700;' }),
          el('div', { className: 'gg-grid-2' }, [
            el('div', { className: 'gg-field' }, [el('label', { textContent: 'Verhalten' }), behSel]),
            el('div', { className: 'gg-field' }, [el('label', { textContent: 'Richtung' }), dirSel]),
          ]),
          el('div', { className: 'gg-grid-2' }, [
            el('div', { className: 'gg-field' }, [el('label', { textContent: 'Übergang' }), transSel]),
            el('div', { className: 'gg-field' }, [el('label', { textContent: 'Hintergrund' }), bgWrap]),
          ]),
          el('div', { className: 'gg-field' }, [
            el('div', { className: 'gg-field-row' }, [
              el('label', { textContent: 'Zonen-Reihenfolge (einfach anklicken)' }),
              orderControls,
            ]),
            orderSeqRow,
            orderPadRow,
            orderPresets,
          ]),
          el('div', { className: 'gg-field' }, [
            el('label', { textContent: 'Muster-Farben (+ Klick auf Standardfarbe)' }),
            patStops,
            patQuick,
          ]),
          el('div', { className: 'gg-grid-2' }, [
            el('div', { className: 'gg-field' }, [
              el('div', { className: 'gg-field-row' }, [el('label', { textContent: 'Tempo' }), spdOut]),
              spdInp,
            ]),
            el('div', { className: 'gg-field' }, [
              el('div', { className: 'gg-field-row' }, [el('label', { textContent: 'Schweif / Breite' }), wOut]),
              wInp,
            ]),
          ]),
        ]));
      }

      const modeNameInput = el('input', {
        type: 'text',
        placeholder: 'Name für eigenen Modus (z.B. Gaming, CS2)',
        style: 'flex:1;min-width:120px;',
      });
      const saveCustomBtn = el('button', {
        type: 'button',
        className: 'btn primary',
        textContent: '+ Als eigenen Modus speichern',
        onclick: () => {
          const raw = modeNameInput.value.trim();
          const name = raw || `Eigener Modus ${app.customModes.length + 1}`;
          const entry = {
            name,
            mode: app.rgb.mode,
            color: app.rgb.color,
            color2: app.rgb.color2,
            colors: app.rgb.colors.slice(),
            zone_colors: app.rgb.zone_colors.slice(),
            speed: app.rgb.speed,
            direction: app.rgb.direction,
            pattern: {
              ...app.rgb.pattern,
              order: (app.rgb.pattern.order || []).slice(),
              colors: (app.rgb.pattern.colors || []).slice(),
            },
          };
          const existing = app.customModes.findIndex((x) => x.name.toLowerCase() === name.toLowerCase());
          if (existing >= 0) app.customModes[existing] = entry;
          else app.customModes.push(entry);
          persistCustomModes();
          showToast(`Modus "${name}" gespeichert`, 'ok');
          render();
        },
      });
      const customList = app.customModes.length
        ? el('div', { className: 'gg-custom-list' }, app.customModes.map((m, idx) => {
          const barCols = m.mode === 'custom'
            ? (m.zone_colors || []).slice(0, 5)
            : m.mode === 'pattern' && m.pattern
              ? (m.pattern.colors || []).slice(0, 5)
              : m.mode === 'wave'
                ? (m.colors || []).slice(0, 5)
                : m.mode === 'gradient'
                  ? [m.color, m.color2]
                  : [m.color];
          const subLbl = m.mode === 'pattern' && m.pattern ? m.pattern.behavior : modeLabel(m.mode);
          return el('div', { className: 'gg-custom-item' }, [
            el('button', {
              type: 'button',
              className: 'gg-preset-btn',
              onclick: () => applyCustomMode(m),
            }, [
              el('span', { textContent: `${m.name} (${subLbl})` }),
              el('span', { className: 'gg-preset-bar' }, barCols.map((c) => el('span', { style: `background:${c}` }))),
            ]),
            el('button', {
              type: 'button',
              className: 'gg-del-btn',
              title: 'Eigenen Modus löschen',
              textContent: '×',
              onclick: () => {
                app.customModes.splice(idx, 1);
                persistCustomModes();
                showToast(`Modus "${m.name}" gelöscht`, 'ok');
                render();
              },
            }),
          ]);
        }))
        : el('div', { className: 'hint', textContent: 'Stelle rechts Farben, Muster oder Animation ein und speichere sie als eigenen Modus.' });

      side.append(
        el('div', { className: 'gg-field' }, [
          el('label', { textContent: 'Markierte Zonen färben & Voreinstellungen (Presets)' }),
          el('div', { className: 'btnrow' }, [
            el('button', {
              type: 'button',
              className: 'btn primary',
              textContent: `Auf ${app.selectedZones.size || 1} markierte Zone(n) anwenden`,
              onclick: () => applyColorToSelectedZones(app.rgb.color),
            }),
          ]),
          presets,
        ]),
        el('div', { className: 'gg-field' }, [
          el('label', { textContent: 'Eigene Modi erstellen & verwalten' }),
          el('div', { className: 'hs-line' }, [modeNameInput, saveCustomBtn]),
          customList,
        ]),
      );

      return el('div', { className: 'gg-split' }, [boardCard, side]);
    }

    function renderBindingsView() {
      const boardCard = el('div', { className: 'gg-board-card' });
      boardCard.append(renderBoardHeader());
      boardHostRef = el('div');
      boardHostRef.append(buildInteractiveKeyboard());
      boardCard.append(boardHostRef);

      const selHid = app.keymap.selectedHid;
      const remapName = HID_TO_REMAP_NAME[selHid] || `0x${selHid.toString(16).toUpperCase().padStart(2, '0')}`;
      const isLiveBoard = app.kb && app.kb.supports_live_keymap;

      const side = el('div', { className: 'gg-side-panel' }, [
        el('h3', { textContent: `Taste: ${remapName.toUpperCase()} (0x${selHid.toString(16).toUpperCase().padStart(2, '0')})` }),
      ]);

      if (isLiveBoard) {
        const layerSelect = el('select', {
          value: app.keymap.layer,
          onchange: (ev) => { app.keymap.layer = ev.target.value; render(); },
        }, [
          el('option', { value: 'base', textContent: 'Basis-Ebene' }),
          el('option', { value: 'meta', textContent: 'META-Ebene' }),
          el('option', { value: 'second', textContent: 'Zweite Betätigungsebene' }),
        ]);
        const actionInput = el('input', {
          type: 'text',
          value: app.keymap.hardwareBindings[selHid] || `key:0x${selHid.toString(16).toUpperCase().padStart(2, '0')}`,
        });
        side.append(
          el('div', { className: 'gg-field' }, [el('label', { textContent: 'Hardware-Ebene (Apex Pro TKL 2023)' }), layerSelect]),
          el('div', { className: 'gg-field' }, [
            el('label', { textContent: 'Aktion (z.B. key:0x29, unbound, mouse:1, meta)' }),
            actionInput,
          ]),
          el('div', { className: 'btnrow' }, [
            el('button', {
              type: 'button',
              className: 'btn primary',
              textContent: 'Live auf Tastatur schreiben',
              onclick: async () => {
                try {
                  await api('/api/keymap/set', { layer: app.keymap.layer, changes: [{ hid: selHid, action: actionInput.value.trim() }] });
                  app.keymap.hardwareBindings[selHid] = actionInput.value.trim();
                  showToast('Tastenbelegung live übertragen', 'ok');
                  render();
                } catch (e) { showToast(e.message, 'err'); }
              },
            }),
            el('button', {
              type: 'button',
              className: 'btn',
              textContent: 'Auslesen',
              onclick: async () => {
                try {
                  const res = await api(`/api/keymap/read?layer=${app.keymap.layer}`);
                  app.keymap.hardwareBindings = {};
                  for (const b of res.bindings || []) app.keymap.hardwareBindings[b.hid] = b.action;
                  showToast('Ebene ausgelesen', 'ok');
                  render();
                } catch (e) { showToast(e.message, 'err'); }
              },
            }),
          ]),
        );
      } else {
        side.append(el('p', {
          className: 'hint',
          textContent: 'Für die Apex 3 und alle Linux-Tastaturen nutzt ssgg den Linux-Key-Remapper (evdev + uinput) in config.toml. Ideal für CapsLock → Esc, Media-Keys oder Tastenkürzel (Chords)!',
        }));
      }

      // Linux Remapper section (works for Apex 3 & all keyboards!)
      const currentTarget = app.keymap.remapBindings[remapName];
      const targetVal = Array.isArray(currentTarget) ? currentTarget.join(' + ') : (currentTarget || '');
      const targetSelect = el('select', {
        onchange: (ev) => {
          if (ev.target.value) targetInput.value = ev.target.value;
        },
      }, [
        el('option', { value: '', textContent: 'Schnellauswahl Ziel-Taste…' }),
        ...REMAP_TARGET_OPTIONS.map((k) => el('option', { value: k, textContent: k })),
      ]);
      const targetInput = el('input', {
        type: 'text',
        placeholder: 'z.B. esc oder left_ctrl + left_shift + t',
        value: targetVal,
      });

      const listRows = Object.entries(app.keymap.remapBindings).map(([src, dst]) => el('tr', {}, [
        el('td', { className: 'mono', textContent: src }),
        el('td', { className: 'mono', textContent: Array.isArray(dst) ? dst.join(' + ') : String(dst) }),
        el('td', {}, [el('button', {
          type: 'button',
          className: 'btn',
          textContent: 'Entfernen',
          onclick: async () => {
            delete app.keymap.remapBindings[src];
            await saveRemap();
          },
        })]),
      ]));

      async function saveRemap() {
        try {
          await api('/api/remap', {
            device: app.kb ? app.kb.product_hex : (app.keymap.remapDevice || null),
            bindings: app.keymap.remapBindings,
          });
          showToast('Linux-Remapping in config.toml gespeichert', 'ok');
          render();
        } catch (e) {
          showToast(e.message, 'err');
        }
      }

      side.append(
        el('div', { className: 'gg-field' }, [
          el('label', { textContent: `Linux-Remap für "${remapName}" (1 Taste oder bis zu 4 als Chord mit "+")` }),
          targetSelect,
          targetInput,
          el('div', { className: 'btnrow' }, [
            el('button', {
              type: 'button',
              className: 'btn primary',
              textContent: 'Belegung speichern',
              onclick: async () => {
                const raw = targetInput.value.trim();
                if (!raw) {
                  delete app.keymap.remapBindings[remapName];
                } else if (raw.includes('+')) {
                  app.keymap.remapBindings[remapName] = raw.split('+').map((s) => s.trim()).filter(Boolean);
                } else {
                  app.keymap.remapBindings[remapName] = raw;
                }
                await saveRemap();
              },
            }),
            el('button', {
              type: 'button',
              className: 'btn',
              textContent: 'Zurücksetzen',
              onclick: async () => {
                delete app.keymap.remapBindings[remapName];
                await saveRemap();
              },
            }),
          ]),
        ]),
        el('table', { className: 'grid' }, [
          el('thead', {}, [el('tr', {}, [el('th', { textContent: 'Quelle' }), el('th', { textContent: 'Ziel' }), el('th', { textContent: '' })])]),
          el('tbody', {}, listRows.length ? listRows : [el('tr', {}, [el('td', { colSpan: 3, className: 'hint', textContent: 'Keine Remaps gespeichert' })])]),
        ]),
        el('p', {
          className: 'mono note',
          textContent: app.keymap.remapCompiled
            ? 'Starten unter Linux: ssgg remap run (Not-Aus: LCtrl+RCtrl+LShift+RShift 2s halten).'
            : 'Hinweis: Kompiliere mit `--features remap` für `ssgg remap run`.',
        }),
      );

      return el('div', { className: 'gg-split' }, [boardCard, side]);
    }

    function renderActuationView() {
      const supported = app.kb && app.kb.supports_actuation;
      const boardCard = el('div', { className: 'gg-board-card' });
      boardCard.append(renderBoardHeader());
      if (!supported) {
        boardCard.append(el('div', {
          className: 'gg-toast err',
          textContent: `${app.kb ? app.kb.name : 'Diese Tastatur'} besitzt keine einstellbaren OmniPoint Hall-Effekt-Switches (verfügbar ab Apex Pro / Apex Pro TKL).`,
        }));
      }
      boardHostRef = el('div');
      boardHostRef.append(buildInteractiveKeyboard());
      boardCard.append(boardHostRef);

      // Visual Switch Travel Diagram (SVG)
      const mmY = 18 + (app.actuation.primaryMm / 4.0) * 64;
      const switchSvg = svgEl('svg', { class: 'gg-switch-viz', viewBox: '0 0 200 105' });
      switchSvg.append(
        svgEl('rect', { x: 20, y: 12, width: 160, height: 80, rx: 8, fill: '#141922', stroke: '#2c3442' }),
        svgEl('line', { x1: 30, y1: 18, x2: 170, y2: 18, stroke: '#3a4456', 'stroke-dasharray': '3 3' }),
        svgEl('line', { x1: 30, y1: 82, x2: 170, y2: 82, stroke: '#3a4456', 'stroke-dasharray': '3 3' }),
        svgEl('line', { x1: 28, y1: mmY, x2: 172, y2: mmY, stroke: '#FF5200', 'stroke-width': 3 }),
      );
      const mmLabel = svgEl('text', { x: 100, y: mmY - 5, fill: '#fff', 'font-size': 11, 'text-anchor': 'middle', 'font-family': 'monospace' });
      mmLabel.textContent = `${app.actuation.primaryMm.toFixed(1)} mm`;
      switchSvg.append(mmLabel);

      const mmOut = el('span', { className: 'mono', textContent: `${app.actuation.primaryMm.toFixed(1)} mm` });
      const mmSlider = el('input', {
        type: 'range',
        min: 0.1,
        max: 4.0,
        step: 0.1,
        value: app.actuation.primaryMm,
        oninput: (ev) => {
          app.actuation.primaryMm = Number(ev.target.value);
          mmOut.textContent = `${app.actuation.primaryMm.toFixed(1)} mm`;
        },
        onchange: () => render(),
      });

      const rtOut = el('span', { className: 'mono', textContent: String(app.actuation.rapidTrigger) });
      const rtSlider = el('input', {
        type: 'range',
        min: 0,
        max: 10,
        step: 1,
        value: app.actuation.rapidTrigger,
        oninput: (ev) => {
          app.actuation.rapidTrigger = Number(ev.target.value);
          rtOut.textContent = String(app.actuation.rapidTrigger);
        },
      });

      const side = el('div', { className: 'gg-side-panel' }, [
        el('h3', { textContent: 'Betätigung & Rapid Trigger' }),
        switchSvg,
        el('div', { className: 'gg-field' }, [
          el('div', { className: 'gg-field-row' }, [el('label', { textContent: 'Auslösepunkt (0.1 – 4.0 mm)' }), mmOut]),
          mmSlider,
          el('div', { className: 'btnrow' }, [
            el('button', {
              type: 'button',
              className: 'btn primary',
              disabled: !supported,
              textContent: 'Auf alle Tasten anwenden',
              onclick: async () => {
                try {
                  await api('/api/actuation/set', { mm: app.actuation.primaryMm, second: false });
                  showToast(`Auslösepunkt auf ${app.actuation.primaryMm.toFixed(1)} mm gesetzt`, 'ok');
                } catch (e) { showToast(e.message, 'err'); }
              },
            }),
            el('button', {
              type: 'button',
              className: 'btn',
              disabled: !supported || !app.selectedKeys.size,
              textContent: `Nur markierte (${app.selectedKeys.size})`,
              onclick: async () => {
                try {
                  const keys = [...app.selectedKeys].map((hid) => ({ hid, mm: app.actuation.primaryMm }));
                  for (const k of keys) app.actuation.perKeyMm[k.hid] = k.mm;
                  await api('/api/actuation/set-keys', { keys, second: false });
                  showToast('Ausgewählte Tasten aktualisiert', 'ok');
                  render();
                } catch (e) { showToast(e.message, 'err'); }
              },
            }),
          ]),
        ]),
        el('div', { className: 'gg-field' }, [
          el('div', { className: 'gg-field-row' }, [el('label', { textContent: 'Rapid Trigger Empfindlichkeit' }), rtOut]),
          rtSlider,
          el('div', { className: 'btnrow' }, [
            el('button', {
              type: 'button',
              className: 'btn',
              disabled: !supported,
              textContent: 'Rapid Trigger senden',
              onclick: () => api('/api/actuation/rapid-trigger', { sensitivity: app.actuation.rapidTrigger })
                .then(() => showToast('Rapid Trigger gesendet', 'ok')).catch((e) => showToast(e.message, 'err')),
            }),
            el('button', {
              type: 'button',
              className: 'btn',
              disabled: !supported,
              textContent: 'Release Mode: Rapid Trigger',
              onclick: () => api('/api/actuation/release-mode', { mode: 2 })
                .then(() => showToast('Release Mode = 2 (Rapid Trigger)', 'ok')).catch((e) => showToast(e.message, 'err')),
            }),
          ]),
        ]),
        el('div', { className: 'gg-field' }, [
          el('label', { textContent: 'Rapid Tap (SOCD) Paare' }),
          el('div', { className: 'btnrow' }, [
            el('button', {
              type: 'button',
              className: 'btn',
              disabled: !supported,
              textContent: app.actuation.pairDraft !== null ? '2. Taste auf Board klicken…' : '+ Paar (z.B. A + D)',
              onclick: () => {
                if (app.actuation.pairDraft !== null) app.actuation.pairDraft = null;
                else if (app.selectedKeys.size === 1) app.actuation.pairDraft = [...app.selectedKeys][0];
                else app.actuation.rapidTapPairs.push({ hid_1: 0x04, hid_2: 0x07, mode: 0, report_both: false });
                render();
              },
            }),
            el('button', {
              type: 'button',
              className: 'btn primary',
              disabled: !supported,
              textContent: 'Rapid Tap aktivieren',
              onclick: () => api('/api/actuation/rapid-tap', { enabled: true, pairs: app.actuation.rapidTapPairs })
                .then(() => showToast('Rapid Tap aktiv', 'ok')).catch((e) => showToast(e.message, 'err')),
            }),
          ]),
        ]),
      ]);

      return el('div', { className: 'gg-split' }, [boardCard, side]);
    }

    function renderOledView() {
      const supported = app.kb && app.kb.supports_oled;
      const canvas = el('canvas', { className: 'gg-oled-canvas', width: 128, height: 40 });
      const ctx = canvas.getContext('2d');

      function drawCanvas() {
        const img = ctx.createImageData(128, 40);
        for (let y = 0; y < 40; y++) {
          for (let x = 0; x < 128; x++) {
            const bit = (app.oled.bytes[y * 16 + (x >> 3)] >> (7 - (x & 7))) & 1;
            const p = (y * 128 + x) * 4;
            img.data[p] = bit ? 255 : 0;
            img.data[p + 1] = bit ? 255 : 0;
            img.data[p + 2] = bit ? 255 : 0;
            img.data[p + 3] = 255;
          }
        }
        ctx.putImageData(img, 0, 0);
      }
      drawCanvas();

      function paintAt(ev) {
        const rect = canvas.getBoundingClientRect();
        const x = Math.max(0, Math.min(127, Math.floor(((ev.clientX - rect.left) / rect.width) * 128)));
        const y = Math.max(0, Math.min(39, Math.floor(((ev.clientY - rect.top) / rect.height) * 40)));
        const idx = y * 16 + (x >> 3);
        const mask = 1 << (7 - (x & 7));
        if (app.oled.erase) app.oled.bytes[idx] &= ~mask;
        else app.oled.bytes[idx] |= mask;
        drawCanvas();
      }
      canvas.addEventListener('pointerdown', (ev) => { app.oled.drawing = true; app.oled.erase = ev.button === 2; paintAt(ev); });
      canvas.addEventListener('pointermove', (ev) => { if (app.oled.drawing) paintAt(ev); });
      window.addEventListener('pointerup', () => { app.oled.drawing = false; });
      canvas.addEventListener('contextmenu', (ev) => ev.preventDefault());

      const textInput = el('input', { type: 'text', placeholder: 'CACHYOS GG', value: 'CACHYOS' });
      const imgInput = el('input', {
        type: 'file',
        accept: 'image/*',
        onchange: (ev) => {
          const f = ev.target.files && ev.target.files[0];
          if (!f) return;
          const img = new Image();
          img.onload = () => {
            const tmp = doc.createElement('canvas');
            tmp.width = 128;
            tmp.height = 40;
            const tctx = tmp.getContext('2d');
            tctx.fillStyle = '#000';
            tctx.fillRect(0, 0, 128, 40);
            tctx.drawImage(img, 0, 0, 128, 40);
            const data = tctx.getImageData(0, 0, 128, 40).data;
            app.oled.bytes.fill(0);
            for (let y = 0; y < 40; y++) {
              for (let x = 0; x < 128; x++) {
                const p = (y * 128 + x) * 4;
                const lum = 0.299 * data[p] + 0.587 * data[p + 1] + 0.114 * data[p + 2];
                if (lum > 110) app.oled.bytes[y * 16 + (x >> 3)] |= 1 << (7 - (x & 7));
              }
            }
            drawCanvas();
            URL.revokeObjectURL(img.src);
          };
          img.src = URL.createObjectURL(f);
        },
      });

      return el('div', { className: 'gg-card' }, [
        el('div', { className: 'gg-card-head' }, [
          el('h3', { textContent: 'OLED Display (128×40 Monochrom)' }),
          el('span', { className: `gg-pill ${supported ? 'ok' : 'muted'}`, textContent: supported ? 'Bereit' : 'Nur OLED-Modelle' }),
        ]),
        canvas,
        el('div', { className: 'btnrow' }, [
          el('input', { type: 'text', value: textInput.value, oninput: (e) => { textInput.value = e.target.value; } }),
          el('button', {
            type: 'button',
            className: 'btn',
            textContent: 'Text zeichnen',
            onclick: () => {
              const s = textInput.value.toUpperCase();
              app.oled.bytes.fill(0);
              let cx = 6;
              for (const ch of s) {
                const glyph = FONT_5X7[ch] || FONT_5X7[' '];
                for (let col = 0; col < 5; col++) {
                  for (let row = 0; row < 7; row++) {
                    if ((glyph[col] >> row) & 1) {
                      for (let sy = 0; sy < 3; sy++) {
                        for (let sx = 0; sx < 2; sx++) {
                          const px = cx + col * 2 + sx;
                          const py = 10 + row * 3 + sy;
                          if (px < 128 && py < 40) app.oled.bytes[py * 16 + (px >> 3)] |= 1 << (7 - (px & 7));
                        }
                      }
                    }
                  }
                }
                cx += 12;
              }
              drawCanvas();
            },
          }),
          el('label', { className: 'btn file' }, ['Bild importieren', imgInput]),
          el('button', {
            type: 'button',
            className: 'btn',
            textContent: 'Invertieren',
            onclick: () => { for (let i = 0; i < 640; i++) app.oled.bytes[i] ^= 0xff; drawCanvas(); },
          }),
          el('button', {
            type: 'button',
            className: 'btn',
            textContent: 'Leeren',
            onclick: () => { app.oled.bytes.fill(0); drawCanvas(); },
          }),
        ]),
        el('div', { className: 'btnrow' }, [
          el('button', {
            type: 'button',
            className: 'btn primary',
            disabled: !supported,
            textContent: 'An OLED senden',
            onclick: () => api('/api/oled/frame', { bytes: Array.from(app.oled.bytes), onboard: false })
              .then(() => showToast('OLED aktualisiert', 'ok')).catch((e) => showToast(e.message, 'err')),
          }),
          el('button', {
            type: 'button',
            className: 'btn',
            disabled: !supported,
            textContent: 'Als Onboard-Bild speichern',
            onclick: () => api('/api/oled/frame', { bytes: Array.from(app.oled.bytes), onboard: true })
              .then(() => showToast('OLED-Bild im Board gespeichert', 'ok')).catch((e) => showToast(e.message, 'err')),
          }),
          el('button', {
            type: 'button',
            className: 'btn',
            disabled: !supported,
            textContent: 'OLED Reset',
            onclick: () => api('/api/oled/reset', {})
              .then(() => showToast('OLED zurückgesetzt', 'ok')).catch((e) => showToast(e.message, 'err')),
          }),
        ]),
      ]);
    }

    function renderOnboardHost() {
      const host = el('div', { className: 'gg-legacy-host' });
      if (legacyMain) {
        if (legacyNameBar && legacyMain.firstElementChild) {
          const box = legacyMain.querySelector('#boardBox');
          if (box && !box.contains(legacyNameBar)) box.insertBefore(legacyNameBar, box.querySelector('#boardMount'));
        }
        if (legacyBelow && legacyMain.firstElementChild) {
          const box = legacyMain.querySelector('#boardBox');
          if (box && !box.contains(legacyBelow)) box.append(legacyBelow);
        }
        host.append(legacyMain);
      }
      return host;
    }

    function renderEnginePage() {
      const tabs = [
        { id: 'lighting', label: 'Beleuchtung' },
        { id: 'bindings', label: 'Tastenbelegung' },
        { id: 'actuation', label: 'Betätigung & Rapid Trigger' },
        { id: 'oled', label: 'OLED Display' },
        { id: 'onboard', label: 'On-Board JSON Editor' },
      ];
      const bar = el('div', { className: 'gg-subtabs' }, tabs.map((t) => el('button', {
        type: 'button',
        className: `gg-subtab${app.kbTab === t.id ? ' active' : ''}`,
        textContent: t.label,
        onclick: () => { app.kbTab = t.id; render(); },
      })));

      let body;
      if (app.kbTab === 'lighting') body = renderLightingView();
      else if (app.kbTab === 'bindings') body = renderBindingsView();
      else if (app.kbTab === 'actuation') body = renderActuationView();
      else if (app.kbTab === 'oled') body = renderOledView();
      else body = renderOnboardHost();

      return el('div', { style: 'display:flex;flex-direction:column;gap:14px;' }, [bar, body]);
    }

    function renderHomePage() {
      const cards = el('div', { className: 'gg-cards' });
      if (!app.devices.length) {
        cards.append(el('div', { className: 'gg-card' }, [
          el('h3', { textContent: 'Keine SteelSeries-Geräte erkannt' }),
          el('p', { textContent: 'Schließe deine Apex 3 (oder ein anderes SteelSeries-Gerät) per USB an und prüfe die udev-Regeln unter "System & CachyOS".' }),
        ]));
      }
      for (const dev of app.devices) {
        cards.append(el('div', { className: `gg-card${dev.active ? ' active-gear' : ''}` }, [
          el('div', { className: 'gg-card-head' }, [
            el('h3', { textContent: dev.name }),
            el('span', { className: `gg-pill ${dev.active ? 'ok' : 'muted'}`, textContent: dev.active ? 'Aktiv' : dev.device_type }),
          ]),
          el('p', { className: 'mono', textContent: `VID:PID 1038:${dev.product_id.toString(16).toUpperCase().padStart(4, '0')} · IF ${dev.interface_number}` }),
          el('div', { className: 'btnrow' }, [
            el('button', {
              type: 'button',
              className: 'btn primary',
              textContent: dev.device_type === 'keyboard' ? 'Tastatur öffnen' : 'Konfigurieren',
              onclick: async () => {
                if (!dev.active && token) {
                  await api('/api/devices/select', { path: dev.path }).catch((e) => showToast(e.message, 'err'));
                  await refreshAll();
                }
                app.nav = dev.device_type === 'keyboard' ? 'engine' : 'gear';
                render();
              },
            }),
          ]),
        ]));
      }

      const quickPresets = el('div', { className: 'gg-card' }, [
        el('div', { className: 'gg-card-head' }, [
          el('h3', { textContent: 'Schnell-Beleuchtung (Prism)' }),
          el('span', { className: 'gg-pill', textContent: `${app.rgb.brightness}%` }),
        ]),
        el('div', { className: 'gg-preset-grid' }, PRESETS.map((p) => {
          const barCols = p.mode === 'pattern' ? p.pattern.colors : p.colors;
          return el('button', {
            type: 'button',
            className: 'gg-preset-btn',
            onclick: () => (p.mode === 'pattern'
              ? sendPattern({ ...p.pattern, order: p.pattern.order.slice(), colors: p.pattern.colors.slice() })
              : sendZones(Array.from({ length: zoneCount() }, (_, i) => p.colors[i % p.colors.length]))),
          }, [
            el('span', { textContent: p.mode === 'pattern' ? `⚡ ${p.name}` : p.name }),
            el('span', { className: 'gg-preset-bar' }, barCols.slice(0, 4).map((c) => el('span', { style: `background:${c}` }))),
          ]);
        })),
      ]);

      return el('div', { style: 'display:flex;flex-direction:column;gap:16px;' }, [cards, quickPresets]);
    }

    function renderProfilesPage() {
      const nameInput = el('input', { type: 'text', placeholder: 'Profilname (z.B. Gaming, CachyOS)' });
      const descInput = el('input', { type: 'text', placeholder: 'Beschreibung (optional)' });
      const defCheck = el('input', { type: 'checkbox' });

      const rows = app.profiles.list.map((p) => el('div', { className: 'gg-card' }, [
        el('div', { className: 'gg-card-head' }, [
          el('h3', { textContent: p.name }),
          ...(app.profiles.defaultName === p.name ? [el('span', { className: 'gg-pill ok', textContent: 'Standard' })] : []),
        ]),
        el('p', { textContent: p.description || (p.keyboard ? `Helligkeit ${p.keyboard.brightness}%` : 'Benutzerdefiniertes Profil') }),
        el('div', { className: 'btnrow' }, [
          el('button', {
            type: 'button',
            className: 'btn primary',
            textContent: 'Anwenden',
            onclick: () => api('/api/profiles/apply', { name: p.name })
              .then(() => { showToast(`Profil "${p.name}" aktiv`, 'ok'); refreshAll(); })
              .catch((e) => showToast(e.message, 'err')),
          }),
          el('button', {
            type: 'button',
            className: 'btn',
            textContent: 'Löschen',
            onclick: () => api('/api/profiles/delete', { name: p.name })
              .then(() => { showToast(`Profil "${p.name}" gelöscht`, 'ok'); refreshAll(); })
              .catch((e) => showToast(e.message, 'err')),
          }),
        ]),
      ]));

      return el('div', { style: 'display:flex;flex-direction:column;gap:16px;' }, [
        el('div', { className: 'gg-card' }, [
          el('h3', { textContent: 'Aktuelle Tastatur-Einstellungen als Profil speichern' }),
          el('div', { className: 'hs-line' }, [
            nameInput,
            descInput,
            el('label', { className: 'check' }, [defCheck, 'Beim Daemon-Start laden']),
            el('button', {
              type: 'button',
              className: 'btn primary',
              textContent: 'Profil speichern',
              onclick: () => api('/api/profiles/save', {
                name: nameInput.value,
                description: descInput.value,
                set_default: defCheck.checked,
              }).then(() => { showToast('Profil gespeichert', 'ok'); refreshAll(); })
                .catch((e) => showToast(e.message, 'err')),
            }),
          ]),
        ]),
        el('div', { className: 'gg-cards' }, rows.length ? rows : [el('div', { className: 'gg-card' }, [el('p', { textContent: 'Noch keine Profile gespeichert.' })])]),
      ]);
    }

    function renderGearPage() {
      const parts = [];
      if (app.mouseState) {
        const m = app.mouseState;
        const dpiInput = el('input', { type: 'text', value: '800, 1600', placeholder: 'z.B. 400, 800, 1600' });
        const activeInput = el('input', { type: 'number', min: 1, max: 5, value: 1 });
        const pollPick = el('select', {}, ['1000', '500', '250', '125'].map((hz) => el('option', { value: hz, textContent: `${hz} Hz` })));
        const mouseColor = el('input', { type: 'color', className: 'color', value: '#FF5200' });

        parts.push(el('div', { className: 'gg-card' }, [
          el('div', { className: 'gg-card-head' }, [
            el('h3', { textContent: `Maus: ${m.name}` }),
            el('span', { className: 'gg-pill', textContent: m.product_hex }),
          ]),
          el('p', { className: 'mono', textContent: `Firmware: ${m.firmware || '—'} · Akku: ${m.battery != null ? `${m.battery}%` : 'Kabelgebunden'}` }),
          el('div', { className: 'hs-line' }, [
            el('label', { textContent: 'DPI Stufen:' }), dpiInput,
            el('label', { textContent: 'Aktiv:' }), activeInput,
            el('button', {
              type: 'button',
              className: 'btn primary',
              textContent: 'DPI setzen',
              onclick: () => {
                const stages = dpiInput.value.split(/[\s,]+/).map(Number).filter((n) => Number.isFinite(n) && n > 0);
                api('/api/mouse/dpi', { stages, active: Number(activeInput.value) })
                  .then(() => showToast('Maus-DPI aktualisiert', 'ok')).catch((e) => showToast(e.message, 'err'));
              },
            }),
          ]),
          el('div', { className: 'hs-line' }, [
            el('label', { textContent: 'Polling-Rate:' }), pollPick,
            el('button', {
              type: 'button',
              className: 'btn',
              textContent: 'Setzen',
              onclick: () => api('/api/mouse/poll-rate', { hz: Number(pollPick.value) })
                .then(() => showToast(`Polling-Rate ${pollPick.value} Hz`, 'ok')).catch((e) => showToast(e.message, 'err')),
            }),
            el('label', { textContent: 'RGB:' }), mouseColor,
            el('button', {
              type: 'button',
              className: 'btn',
              textContent: 'Farbe senden',
              onclick: () => api('/api/mouse/color', { color: mouseColor.value })
                .then(() => showToast('Maus-Farbe gesendet', 'ok')).catch((e) => showToast(e.message, 'err')),
            }),
          ]),
        ]));
      }
      if (app.headset && legacyHeadset) {
        legacyHeadset.hidden = false;
        const host = el('div', { className: 'gg-legacy-host' }, [legacyHeadset]);
        parts.push(host);
      }
      if (!parts.length) {
        parts.push(el('div', { className: 'gg-card' }, [
          el('h3', { textContent: 'Keine Maus oder Headset verbunden' }),
          el('p', { textContent: 'Schließe ein unterstütztes SteelSeries-Headset (Arctis Nova) oder eine Maus (Rival/Aerox/Prime) an.' }),
        ]));
      }
      return el('div', { style: 'display:flex;flex-direction:column;gap:14px;' }, parts);
    }

    function renderSystemPage() {
      const s = app.system || {};
      const cards = el('div', { className: 'gg-cards' }, [
        el('div', { className: 'gg-card' }, [
          el('div', { className: 'gg-card-head' }, [
            el('h3', { textContent: 'udev Berechtigungen (CachyOS / Arch)' }),
            el('span', { className: `gg-pill ${s.udev_installed ? 'ok' : 'warn'}`, textContent: s.udev_installed ? 'Installiert' : 'Nicht gefunden' }),
          ]),
          el('p', { textContent: 'Erlaubt Steuerung der Tastatur ohne sudo/root über hidraw.' }),
          el('pre', { className: 'ctl-out mono', textContent: 'sudo cp assets/70-steelseries.rules /etc/udev/rules.d/\nsudo udevadm control --reload-rules && sudo udevadm trigger' }),
        ]),
        el('div', { className: 'gg-card' }, [
          el('div', { className: 'gg-card-head' }, [
            el('h3', { textContent: 'Systemd Daemon (ssgg.service)' }),
            el('span', { className: `gg-pill ${s.service_status === 'active' ? 'ok' : 'muted'}`, textContent: s.service_status || 'unbekannt' }),
          ]),
          el('p', { textContent: 'Hält animierte Effekte & Profile automatisch nach dem Login aktiv. Hinweis: Daemon stoppen, wenn ssgg-gui direkt steuern soll.' }),
          el('div', { className: 'btnrow' }, ['start', 'stop', 'restart', 'enable'].map((act) => el('button', {
            type: 'button',
            className: 'btn',
            textContent: act,
            onclick: () => api('/api/system/service', { action: act })
              .then(() => { showToast(`ssgg.service: ${act}`, 'ok'); refreshAll(); })
              .catch((e) => showToast(e.message, 'err')),
          }))),
        ]),
        el('div', { className: 'gg-card' }, [
          el('div', { className: 'gg-card-head' }, [
            el('h3', { textContent: `GameSense Server (Port ${s.gamesense_port || 27301})` }),
            el('span', { className: `gg-pill ${s.gamesense_running ? 'ok' : 'muted'}`, textContent: s.gamesense_running ? 'Läuft' : 'Aus' }),
          ]),
          el('p', { textContent: 'Empfängt reaktive Licht-Events von Spielen über HTTP 127.0.0.1.' }),
          el('div', { className: 'btnrow' }, [
            el('button', {
              type: 'button',
              className: 'btn primary',
              textContent: s.gamesense_running ? 'GameSense stoppen' : 'GameSense starten',
              onclick: () => api('/api/system/gamesense', { enabled: !s.gamesense_running })
                .then(() => { showToast('GameSense umgeschaltet', 'ok'); refreshAll(); })
                .catch((e) => showToast(e.message, 'err')),
            }),
          ]),
        ]),
      ]);

      const parts = [cards];
      if (legacyControl) {
        legacyControl.hidden = false;
        parts.push(el('div', { className: 'gg-legacy-host' }, [legacyControl]));
      }
      return el('div', { style: 'display:flex;flex-direction:column;gap:16px;' }, parts);
    }

    function render() {
      renderSidebar();
      renderToast();

      const titles = {
        home: ['SteelSeries GG Übersicht', 'Alle erkannten Geräte und Schnellzugriff'],
        engine: [app.kb ? app.kb.name : 'Tastatur-Konfigurator', 'Beleuchtung, Tastenbelegung, Betätigung & OLED'],
        prism: ['Prism Beleuchtungs-Studio', 'Live Zonen- & Per-Key-Effekte für deine SteelSeries Tastatur'],
        profiles: ['Profile Manager', 'Gespeicherte Profile in ~/.config/ssgg/profiles'],
        gear: ['Maus & Headset', 'DPI, Polling-Rate, ChatMix, Sidetone & Akku'],
        system: ['System, Daemon & CachyOS Setup', 'udev-Regeln, systemd-Service, GameSense & CLI'],
      };
      const [t, sub] = titles[app.nav] || titles.engine;

      const topbar = el('div', { className: 'gg-topbar' }, [
        el('div', { className: 'gg-topbar-title' }, [el('h2', { textContent: t }), el('p', { textContent: sub })]),
        el('div', { className: 'gg-topbar-actions' }, [
          el('button', {
            type: 'button',
            className: 'btn',
            textContent: 'LEDs Aus',
            onclick: () => api('/api/rgb/off', {}).then(() => { app.rgb.mode = 'off'; render(); }).catch((e) => showToast(e.message, 'err')),
          }),
          el('button', {
            type: 'button',
            className: 'btn primary',
            textContent: 'Als Profil speichern',
            onclick: () => { app.nav = 'profiles'; render(); },
          }),
        ]),
      ]);

      let page;
      if (app.nav === 'home') page = renderHomePage();
      else if (app.nav === 'engine') page = renderEnginePage();
      else if (app.nav === 'prism') page = renderLightingView();
      else if (app.nav === 'profiles') page = renderProfilesPage();
      else if (app.nav === 'gear') page = renderGearPage();
      else page = renderSystemPage();

      contentEl.replaceChildren(topbar, page);
    }

    await refreshAll();
    return true;
  }

  globalThis.SsggDesktopApp = { mountGG };

  if (typeof document !== 'undefined') {
    mountGG();
  }
})();
