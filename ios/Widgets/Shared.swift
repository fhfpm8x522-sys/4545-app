import Foundation
import WidgetKit
import ActivityKit

struct FanEntry: Codable, TimelineEntry {
    let date: Date
    let club: String
    let rank: Int?
    let points: Int?
    let form: [String] // newest first
    let fixture: String?
    let kickoff: Date?
    let line: String?

    var notice: String? = nil
    static let empty = FanEntry(date: .now, club: "45:45", rank: nil, points: nil, form: [], fixture: nil, kickoff: nil, line: nil, notice: "יש לבחור קבוצה")
    // AltServer can re-register the group with a team suffix. Only use
    // groups granted to this bundle by iOS, never the private app sandbox.
    static let store: UserDefaults? = {
        let group = "group.il.co.fan4545.app"
        var candidates = Bundle.main.object(forInfoDictionaryKey: "ALTAppGroups") as? [String] ?? []
        if let url = Bundle.main.url(forResource: "embedded", withExtension: "mobileprovision"),
           let data = try? Data(contentsOf: url),
           let start = data.range(of: Data("<?xml".utf8)),
           let end = data.range(of: Data("</plist>".utf8), in: start.lowerBound..<data.endIndex),
           let profile = try? PropertyListSerialization.propertyList(from: data.subdata(in: start.lowerBound..<end.upperBound), options: [], format: nil) as? [String: Any],
           let rights = profile["Entitlements"] as? [String: Any],
           let groups = rights["com.apple.security.application-groups"] as? [String] {
            candidates += groups
        }
        candidates.append(group)
        for id in candidates where id == group || id.hasPrefix(group + ".") || id.hasPrefix(group + "-") {
            if FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: id) != nil {
                return UserDefaults(suiteName: id)
            }
        }
        return nil
    }()
    static func publish(_ entries: [FanEntry]) throws {
        guard let store else { throw CocoaError(.fileNoSuchFile) }
        store.set(try JSONEncoder().encode(entries.sorted { $0.date < $1.date }), forKey: "fan.timeline")
        WidgetCenter.shared.reloadAllTimelines()
    }
}

struct MatchAttributes: ActivityAttributes {
    let matchID: String
    var start: Date? = nil
    let home: String
    let away: String
    struct ContentState: Codable, Hashable {
        let homeScore: Int
        let awayScore: Int
        let phase: String
        var kickoff: Date? = nil
        var score: String { if let kickoff { return kickoff.formatted(date:.omitted,time:.shortened) }; return "\(homeScore) – \(awayScore)" }
    }
}
