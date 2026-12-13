import WebKit
import ActivityKit
import WidgetKit

private struct FeedMessage: Decodable {
    let action: String
    let clubID: String?
    let games: [MatchAttributes]?
    let entries: [FanEntry]?
    let match: MatchAttributes?
    let state: MatchAttributes.ContentState?
}

@MainActor
final class FanBridge: NSObject, WKScriptMessageHandlerWithReply {
    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage,
                               replyHandler: @escaping (Any?, String?) -> Void) {
        guard message.frameInfo.isMainFrame, let url = message.frameInfo.request.url,
              url.scheme == "https", url.host == "fhfpm8x522-sys.github.io", url.port == nil,
              url.standardized.path.hasPrefix("/4545-app/"),
              let json = message.body as? String, json.utf8.count < 64000 else {
            replyHandler(nil, "Invalid source"); return
        }
        let decoder = JSONDecoder()
        decoder.dateDecodingStrategy = .millisecondsSince1970
        guard let feed = try? decoder.decode(FeedMessage.self, from: Data(json.utf8)) else { replyHandler(nil, "Invalid feed"); return }
        if feed.action == "capabilities" {
            if #available(iOS 26.0, *) { replyHandler("schedule", nil) } else { replyHandler("foreground", nil) }
            return
        }
        if feed.action == "syncStatus" {
            replyHandler(FanEntry.store == nil ? "manual" : "shared", nil)
            return
        }
        let store = FanEntry.store ?? .standard
        Task { @MainActor in
            do {
                let key = "fan.club"
                if feed.action == "clear" || feed.action == "select" {
                    if feed.action == "clear" || store.string(forKey: key) != feed.clubID {
                        store.set(feed.clubID, forKey: key)
                        if FanEntry.store != nil { try FanEntry.publish([]) }
                        for item in Activity<MatchAttributes>.activities {
                            await item.end(nil, dismissalPolicy: .immediate)
                        }
                    }
                } else {
                    guard let id = feed.clubID, store.string(forKey: key) == id else {
                        replyHandler(nil, "Club changed"); return
                    }
                    if feed.action == "plan", let games = feed.games {
                        if #available(iOS 26.0, *) { try await MatchFeed.plan(games) }
                    } else if let entries = feed.entries, feed.action == "widgets", entries.count <= 32 {
                        if let shared = FanEntry.store {
                            let previous = shared.data(forKey: "fan.timeline").flatMap { try? JSONDecoder().decode([FanEntry].self, from: $0) }
                            let last = previous?.first
                            let next = entries.first
                            if last?.club != next?.club || last?.rank != next?.rank || last?.points != next?.points ||
                                last?.form != next?.form || last?.kickoff != next?.kickoff || last?.fixture != next?.fixture ||
                                last?.line != next?.line || Date().timeIntervalSince(last?.date ?? .distantPast) > 900 {
                                try FanEntry.publish(entries)
                            }
                        }
                    } else if feed.action == "stop" {
                        for item in Activity<MatchAttributes>.activities where item.attributes.matchID == MatchFeed.currentID {
                            await item.end(nil, dismissalPolicy: .immediate)
                        }
                    } else if let match = feed.match, let state = feed.state {
                        let active = Activity<MatchAttributes>.activities.contains { $0.attributes.matchID == match.matchID }
                        if feed.action == "start" {
                            guard ActivityAuthorizationInfo().areActivitiesEnabled else {
                                replyHandler(nil, "Disabled"); return
                            }
                            try await MatchFeed.sync(match, state: state, finished: false)
                        } else if active {
                            try await MatchFeed.sync(match, state: state, finished: feed.action == "finish")
                        }
                    }
                }
                replyHandler(MatchFeed.currentID, nil)
            } catch { replyHandler(nil, "Update failed") }
        }
    }
}