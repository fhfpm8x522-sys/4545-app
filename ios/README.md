# 45:45 iPhone prototype

The initial target opens the production site in WKWebView. It requires network access on first launch. Only test with accounts intended for use on the live site. External authentication redirects and notifications are not integrated. The widget extension is deliberately excluded until the app group, data bridge and signing team are set up. See Widgets/README.md.

On a Mac with Xcode and XcodeGen, run from ios:

    xcodegen generate
    xcodebuild -project Fan4545.xcodeproj -scheme Fan4545 -destination 'generic/platform=iOS Simulator' CODE_SIGNING_ALLOWED=NO build

Open Fan4545.xcodeproj, select your Apple development team and replace the proposed bundle identifier with one you control before signing. Run on a paired iPhone. Verify sign-in, session persistence, navigation, links, network recovery and sign-out. Before TestFlight, configure App Store Connect, privacy disclosures and the final identifier, then Archive and upload for internal testing. Do not submit this web shell for public review without native functionality.
