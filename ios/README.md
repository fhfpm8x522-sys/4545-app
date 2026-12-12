# 45:45 iPhone prototype

The initial target opens the production site in WKWebView. It requires network access on first launch. Only test with accounts intended for use on the live site. External authentication redirects and notifications are not integrated. The embedded widget extension uses the native data bridge and needs App Group registration and a signing team for live club data. See Widgets/README.md.

On a Mac with Xcode and XcodeGen, run from ios:

    xcodegen generate
    xcodebuild -project Fan4545.xcodeproj -scheme Fan4545 -configuration Debug -derivedDataPath build -destination 'generic/platform=iOS Simulator' CODE_SIGNING_ALLOWED=NO build

    bash smoke.sh

The iPhone simulator workflow runs the same check on a fresh runner. It verifies that the public welcome screen loads without entering credentials. Its archive is only for Simulator. Use a clean simulator with Node installed for local checks.

Open Fan4545.xcodeproj, select your Apple development team and replace both proposed bundle identifiers with identifiers you control before signing. Run on a paired iPhone. Verify sign-in, session persistence, navigation, links, network recovery and sign-out. Before TestFlight, configure App Store Connect, privacy disclosures and the final identifier, then Archive and upload for internal testing. Do not submit this web shell for public review without native functionality.
