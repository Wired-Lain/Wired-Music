const LATEST_ENTRY = {
  version: '3.1.1',
  date: 'Dec 15, 2026',
  sections: [
    {
      title: 'CASTING IMPROVEMENTS',
      tone: 'green',
      items: [
        {
          lead: 'Cast straight to your speakers & TVs:',
          text: 'Pick your Google Home, Nest speaker, or TV from the Cast button and listen ad-free right from Wired Music.',
        },
        {
          lead: 'Control everything from the main player:',
          text: 'Use Wired Music’s normal play, pause, skip, scrub bar, and volume controls while casting — no extra clutter in the Cast menu.',
        },
        {
          lead: 'Smooth automatic song switching:',
          text: 'Skipping to the next song or letting your queue play through now starts right away on your speaker or TV without needing to pause and unpause.',
        },
        {
          lead: 'Auto-mute on your PC:',
          text: 'Your computer automatically mutes while you cast and turns sound back on the moment you stop.',
        },
      ],
    },
    {
      title: 'BUG FIXES',
      tone: 'red',
      items: [
        {
          lead: 'Fixed tracks failing to play while casting:',
          text: 'Songs that previously showed an error message when casting now play reliably across your playlists and mixes.',
        },
        {
          lead: 'Fixed missing album art in long queues:',
          text: 'Scrolling through your Up Next list now keeps real album covers visible instead of falling back to the Wired logo.',
        },
        {
          lead: 'Cleaner, more private Cast menu:',
          text: 'Local device addresses are hidden and the Cast icon now matches your active theme colors.',
        },
      ],
    },
    {
      title: 'GOOD TO KNOW',
      tone: 'amber',
      items: [
        {
          lead: 'What’s New after updates:',
          text: 'Whenever you install a fresh update, you’ll see this quick summary once — and never again until the next release.',
        },
        {
          lead: 'Dual-Mode Mini Player & Light Themes:',
          text: 'Try Compact or Artwork Mini Player mode anytime (Ctrl+Shift+M), or switch to a Light Mode theme in Settings → Themes.',
        },
      ],
    },
  ],
};

const CHANGELOG_ENTRIES = {
  '3.1.0': { ...LATEST_ENTRY, version: '3.1.0' },
  '3.1.1': { ...LATEST_ENTRY, version: '3.1.1' },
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
