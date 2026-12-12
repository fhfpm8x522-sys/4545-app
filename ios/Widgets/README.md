# 45:45 iOS integration

Source for an iOS 17+ Widget Extension. The web deployment cannot install this extension.

- Add Shared.swift to the host and extension, Host.swift to the host and FanWidgets.swift to the extension. Replace the template widget bundle.
- Enable the same App Group on both targets and set FanAppGroup in both Info.plists to the registered identifier. Enable NSSupportsLiveActivities on the host.
- After selecting a club, call FanEntry.publish with a current entry and dated future entries for the next three-hour song slots, following widget_schedule overrides and enabled chants. Include a new entry at kickoff. Pass the five latest finished results newest first from the club perspective using נ, ת, ה. Publish an empty array on logout or before changing clubs.
- Call MatchFeed.sync on explicit follow in foreground and on score updates. Mark finished at full time. Background delivery requires a push-enabled ActivityKit backend and per-activity token registration, not included here.
- Test on device with Hebrew locale, tinted Lock Screen, club switching, missing data, stale scores and full time before release.
