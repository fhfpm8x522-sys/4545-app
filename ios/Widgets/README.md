# 45:45 iOS 17+ widgets

The Fan4545 scheme embeds FanWidgets. Register group.il.co.fan4545.app for both identifiers in project.yml, then sign both targets with the same team. Regenerate with XcodeGen after changing the project. A Safari home-screen shortcut cannot load this extension.

The app shell mounts NativeFan for the selected club. FanBridge accepts messages from the main app frame. Shared.swift stores a timeline in the App Group. The schedule covers the next day with local three-hour song slots and kickoff transitions. Reopen the app to refresh data. A club switch or sign-out clears cached entries and ends tracked games.

## Device acceptance checks

1. Sign in to a test account, pick a club and add all three widgets. Compare the next match, points, placement and five results against Home. The newest result belongs on the left.
2. Check a song slot with an enabled date override, then check the next slot. Verify a disabled chant is absent.
3. During a live match with a known score, choose follow and check the Lock Screen and Dynamic Island on supported hardware. Return to the app and verify score changes, manual stop and full time.
4. Switch clubs, then sign out. Confirm old club data disappears.
5. Verify behavior with Live Activities disabled.

ActivityKit currently receives foreground updates only. After three minutes without a refresh the activity marks its score stale. Background delivery needs APNs signing, activity token registration and a server sender. The simulator workflow checks compilation, extension embedding and the signed-out screen only.