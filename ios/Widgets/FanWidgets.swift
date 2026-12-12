import ActivityKit
import SwiftUI
import WidgetKit

struct FanProvider: TimelineProvider {
    func placeholder(in context: Context) -> FanEntry { .empty }
    var entries: [FanEntry] {
        guard let data = FanEntry.store?.data(forKey: "fan.timeline"),
              let items = try? JSONDecoder().decode([FanEntry].self, from: data) else { return [.empty] }
        let now = Date()
        let current = items.last { $0.date <= now && now.timeIntervalSince($0.date) < 86400 } ?? .empty
        return [current] + items.filter { $0.date > now }
    }
    func getSnapshot(in context: Context, completion: @escaping (FanEntry) -> Void) {
        completion(context.isPreview ? FanEntry(date: .now, club: "45:45", rank: 1, points: 30, form: ["ת","נ","נ","ת","ה"], fixture: "בית מול אורחת", kickoff: .now.addingTimeInterval(86400), line: "משפט משיר הקבוצה") : entries[0])
    }
    func getTimeline(in context: Context, completion: @escaping (Timeline<FanEntry>) -> Void) {
        completion(Timeline(entries: entries, policy: .after(.now.addingTimeInterval(1800))))
    }
}

enum FanKind: String {
    case form = "מיקום וכושר"
    case next = "המשחק הבא"
    case chant = "שירי אוהדים"
}
struct FanView: View {
    @Environment(\.widgetFamily) var family
    let entry: FanEntry
    let kind: FanKind
    var body: some View {
        let small = family == .accessoryRectangular
        VStack(spacing: small ? 2 : 6) {
            if !small { Text(entry.club).font(.headline).lineLimit(1) }
            switch kind {
            case .form:
                if let rank = entry.rank, let points = entry.points {
                    Text("\(small ? entry.club + " · " : "")מקום \(rank) · \(points) נק׳")
                        .font(.caption.bold()).lineLimit(1).minimumScaleFactor(0.65)
                }
                if !small { Text("5 משחקים אחרונים").font(.caption2) }
                if entry.form.isEmpty { Text("אין תוצאות").font(.caption) }
                HStack(spacing: 4) {
                    ForEach(Array(entry.form.prefix(5).enumerated()), id: \.offset) { i, result in
                        VStack(spacing: 0) {
                            Text(result).font(.caption.bold()).foregroundStyle(.white)
                                .frame(width: small ? 17 : 21, height: small ? 17 : 21)
                                .background(result == "נ" ? Color.green : result == "ת" ? Color.orange : Color.red, in: Circle())
                            Text("←").font(.caption2).foregroundStyle(.orange).opacity(i == 0 ? 1 : 0)
                        }
                    }
                }.environment(\.layoutDirection, .leftToRight)
            case .next:
                if let fixture = entry.fixture, let date = entry.kickoff, date > Date() {
                    Text(fixture).font(.caption.bold()).lineLimit(2)
                    Text(date, format: .dateTime.day().month().hour().minute()).font(.caption)
                } else { Text("טרם פורסם משחק").font(.caption) }
            case .chant:
                Text(entry.line ?? "אין משפט זמין").font(.caption.bold()).multilineTextAlignment(.center).lineLimit(small ? 3 : 5)
            }
        }.environment(\.layoutDirection, .rightToLeft)
         .containerBackground(.background, for: .widget)
    }
}
struct FanWidget: Widget {
    let kind: FanKind
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "4545." + kind.rawValue, provider: FanProvider()) { entry in
            FanView(entry: entry, kind: kind)
        }.configurationDisplayName(Text(kind.rawValue))
         .supportedFamilies([.systemSmall,.systemMedium,.accessoryRectangular])
    }
}
struct LiveScore: Widget {
    var body: some WidgetConfiguration {
        ActivityConfiguration(for: MatchAttributes.self) { context in
            HStack {
                Text(context.attributes.home).frame(maxWidth: .infinity)
                VStack {
                    Text(context.state.score).font(.title.bold())
                    Text(context.isStale ? "ממתין לעדכון" : context.state.phase).font(.caption)
                }
                Text(context.attributes.away).frame(maxWidth: .infinity)
            }.environment(\.layoutDirection, .leftToRight).padding()
        } dynamicIsland: { context in
            DynamicIsland {
                DynamicIslandExpandedRegion(.leading) { Text(context.attributes.home) }
                DynamicIslandExpandedRegion(.trailing) { Text(context.attributes.away) }
                DynamicIslandExpandedRegion(.center) { Text(context.state.score) }
                DynamicIslandExpandedRegion(.bottom) { Text(context.isStale ? "ממתין לעדכון" : context.state.phase) }
            } compactLeading: { Text(context.isStale ? "…" : context.state.phase) }
              compactTrailing: { Text(context.state.score) }
              minimal: { Text(context.isStale ? "…" : context.state.score).minimumScaleFactor(0.5) }
        }
    }
}
@main struct FanWidgets: WidgetBundle {
    var body: some Widget {
        FanWidget(kind: .next)
        FanWidget(kind: .form)
        FanWidget(kind: .chant)
        LiveScore()
    }
}
