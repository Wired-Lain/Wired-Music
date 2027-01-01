const ENTRY_4_1_3 = {
  version: '4.1.3',
  date: 'Dec 31, 2026',
  sections: [
    {
      title: 'MINI PLAYER POLISH',
      tone: 'green',
      items: [
        {
          lead: 'Clean rounded edges:',
          text: 'Removed the faint gray shadow border that used to stick out around the Mini Player on light backgrounds in both Compact and Artwork modes, across Dark and Light themes.',
        },
      ],
    },
    {
      title: 'MACOS STABILITY',
      tone: 'amber',
      items: [
        {
          lead: 'Smoother macOS startup:',
          text: 'Improved launch reliability with ad-hoc signed installers and automatic cache recovery.',
        },
      ],
    },
  ],
};

const ENTRY_4_1_0 = {
  version: '4.1.0',
  date: 'Dec 22, 2026',
  sections: [
    {
      title: 'NOW ON MACOS',
      tone: 'green',
      items: [
        {
          lead: 'Apple Silicon & Intel downloads:',
          text: 'Wired Music now ships dedicated .dmg installers for both M1–M4 Macs and Intel Macs.',
        },
        {
          lead: 'Feels right at home on Mac:',
          text: 'The title bar cleanly clears the macOS traffic-light buttons, Edit menu shortcuts (Cmd+C, Cmd+V, Cmd+A) work everywhere, and the Mini Player stays accessible across Spaces.',
        },
        {
          lead: 'Mac-friendly keyboard shortcuts:',
          text: 'Shortcuts now show Cmd and Option labels on macOS, and the in-app updater automatically grabs the matching .dmg for your Mac.',
        },
      ],
    },
    {
      title: 'POLISH & FIXES',
      tone: 'amber',
      items: [
        {
          lead: 'Unified updates across platforms:',
          text: 'Every new release now builds and verifies both Windows (.exe) and macOS (.dmg) installers together.',
        },
        {
          lead: 'Windows stays untouched:',
          text: 'All Windows layouts, shortcuts, and installer behavior remain just as you expect.',
        },
      ],
    },
  ],
};

const ENTRY_4_0_0 = {
  version: '4.0.0',
  date: 'Dec 16, 2026',
  sections: [
    {
      title: 'BRAND NEW FEATURES',
      tone: 'green',
      items: [
        {
          lead: 'Sing along with synced lyrics:',
          text: 'Open the Lyrics tab and words light up in time with the music. Click any line to jump straight to that part of the song.',
        },
        {
          lead: 'A fresh Wired Music title bar:',
          text: 'The top of the window now has quick buttons for Back, Mini Player, Discord, and Settings, plus a Now Playing pill that shows what is on.',
        },
        {
          lead: 'Keyboard shortcuts that work anywhere:',
          text: 'Play, pause, or skip songs while you are in a game or another app. Pick your own key combos in Settings → Shortcuts.',
        },
        {
          lead: 'Share songs that open in Wired Music:',
          text: 'Links you copy from the Share button now open right inside Wired Music for your friends, ready to play or add to the queue.',
        },
      ],
    },
    {
      title: 'A NEW LOOK',
      tone: 'red',
      items: [
        {
          lead: 'Redesigned Settings:',
          text: 'Settings now has a simple sidebar with easy on/off switches instead of tiny checkboxes.',
        },
        {
          lead: 'Accent glow for every theme:',
          text: 'Turn the soft accent glow on or off once, and it applies to whichever theme you pick.',
        },
        {
          lead: 'Better theme picker and builder:',
          text: 'Themes fit on one screen, and the Custom Builder shows a live preview of your colors while you make them.',
        },
        {
          lead: 'Tidier player bar:',
          text: 'The Mini Player button now lives in the title bar, so it never overlaps your shuffle or repeat buttons again.',
        },
      ],
    },
    {
      title: 'GOOD TO KNOW',
      tone: 'amber',
      items: [
        {
          lead: 'Your themes are safe:',
          text: 'All your saved themes and settings carry over. Accent glow starts switched on, just like before.',
        },
        {
          lead: 'Quick ways around:',
          text: 'Press Ctrl+Shift+T to open Settings, or Ctrl+Shift+M to pop out the Mini Player.',
        },
      ],
    },
  ],
};

const LATEST_ENTRY = ENTRY_4_1_3;

const CHANGELOG_ENTRIES = {
  '4.1.3': ENTRY_4_1_3,
  '4.1.0': ENTRY_4_1_0,
  '4.0.0': ENTRY_4_0_0,
};

function getChangelogForVersion(version) {
  const key = typeof version === 'string' ? version.trim().replace(/^v/i, '') : '';
  if (key && CHANGELOG_ENTRIES[key]) {
    return CHANGELOG_ENTRIES[key];
  }
  return {
    ...LATEST_ENTRY,
    version: key || LATEST_ENTRY.version,
  };
}

function shouldShowChangelog(currentVersion, lastSeenVersion) {
  const cur = typeof currentVersion === 'string' ? currentVersion.trim() : '';
  const seen = typeof lastSeenVersion === 'string' ? lastSeenVersion.trim() : '';
  return Boolean(cur && seen !== cur);
}

module.exports = {
  CHANGELOG_ENTRIES,
  getChangelogForVersion,
  shouldShowChangelog,
};
