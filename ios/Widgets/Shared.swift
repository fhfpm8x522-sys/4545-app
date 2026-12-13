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
    static var store: UserDefaults? {
        let group = "group.il.co.fan4545.app"
        guard
              FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: group) != nil else { return nil }
        return UserDefaults(suiteName: group)
    }
    static func publish(_ entries: [FanEntry]) throws {
        guard let store else { throw CocoaError(.fileNoSuchFile) }
        store.set(try JSONEncoder().encode(entries.sorted { $0.date < $1.date }), forKey: "fan.timeline")
        WidgetCenter.shared.reloadAllTimelines()
    }
}

struct MatchAttributes: ActivityAttributes {
    let matchID: String
    let home: String
    let away: String
    struct ContentState: Codable, Hashable {
        let homeScore: Int
        let awayScore: Int
        let phase: String
        var score: String { "\(homeScore) – \(awayScore)" }
    }
}
