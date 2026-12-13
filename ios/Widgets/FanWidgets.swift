import ActivityKit
import SwiftUI
import WidgetKit

enum FanKind: String {
    case form = "מיקום וכושר"
    case next = "המשחק הבא"
    case chant = "שירי אוהדים"
}
struct FanView: View {
    @Environment(\.widgetFamily) var family
    let entry: FanEntry
    let kind: FanKind
    private var inlineText: String {
        if let notice = entry.notice { return notice }
        switch kind {
        case .form:
            let form = entry.form.prefix(5).joined(separator: " ")
            if let rank = entry.rank, let points = entry.points {
                return "מקום \(rank) · \(points) נק׳ · \(form)"
            }
            return form.isEmpty ? "אין תוצאות" : "\(entry.club) · \(form)"
        case .next:
            guard let match = entry.fixture, let date = entry.kickoff, date > Date() else { return "טרם פורסם משחק" }
            let opponent = match.components(separatedBy: " מול ").filter { !$0.contains(entry.club) && !entry.club.contains($0) }
            let label = opponent.count == 1 ? "מול " + opponent[0] : match
            let formatter = DateFormatter()
            formatter.locale = Locale(identifier: "he_IL")
            formatter.dateFormat = "dd/MM HH:mm"
            return "\(formatter.string(from: date)) · \(label)"
        case .chant:
            return entry.line ?? "אין שירים זמינים לקבוצה"
        }
    }
    var body: some View {
        if family == .accessoryInline {
            Text(verbatim: inlineText).containerBackground(.clear, for: .widget)
        } else {
            card
        }
    }
    @ViewBuilder private var card: some View {
        let small = family == .accessoryRectangular
        VStack(spacing: small ? 2 : 6) {
            if !small { Text(entry.club).font(.headline).lineLimit(1) }
            if let notice = entry.notice {
                Text(notice).font(.caption.bold()).multilineTextAlignment(.center)
            } else {
            switch kind {
            case .form:
                if let rank = entry.rank, let points = entry.points {
                    Text("\(small ? entry.club + " · " : "")מקום \(rank) · \(points) נק׳")
                        .font(.caption.bold()).lineLimit(1).minimumScaleFactor(0.65)
                }
                if !small { Text("5 משחקים אחרונים").font(.caption2) }
                if entry.form.isEmpty { Text("אין תוצאות").font(.caption) }
                HStack(spacing: 4) {
                    ForEach(Array(entry.form.prefix(5).enumerated()), id: \.offset) { _, result in
                        VStack(spacing: 0) {
                            Text(result).font(.caption.bold()).foregroundStyle(.white)
                                .frame(width: small ? 17 : 21, height: small ? 17 : 21)
                                .background(result == "נ" ? Color.green : result == "ת" ? Color.orange : Color.red, in: Circle())
                        }
                    }
                }.environment(\.layoutDirection, .leftToRight)
            case .next:
                if let fixture = entry.fixture, let date = entry.kickoff, date > Date() {
                    Text(fixture).font(.caption.bold()).lineLimit(2)
                    Text(date, format: .dateTime.day().month().hour().minute()).font(.caption)
                } else { Text("טרם פורסם משחק").font(.caption) }
            case .chant:
                Text(entry.line ?? "אין שירים זמינים לקבוצה").font(.caption.bold()).multilineTextAlignment(.center).lineLimit(small ? 3 : 5)
            }
            }
        }.environment(\.layoutDirection, .rightToLeft)
         .containerBackground(.background, for: .widget)
    }
}
struct FanWidget: Widget {
    let kind: FanKind
    init() { kind = .next }
    init(kind: FanKind) { self.kind = kind }
    var body: some WidgetConfiguration {
        AppIntentConfiguration(kind: "4545." + kind.rawValue, intent: ClubChoice.self, provider: FanProvider()) { entry in
            FanView(entry: entry, kind: kind)
        }.configurationDisplayName(Text(kind.rawValue))
         .supportedFamilies([.systemSmall,.systemMedium,.accessoryInline,.accessoryRectangular])
    }
}
struct LiveScore: Widget {
    var body: some WidgetConfiguration {
        ActivityConfiguration(for: MatchAttributes.self) { context in
            HStack {
                Text(context.attributes.home).frame(maxWidth: .infinity)
                VStack {
                    if let kickoff = context.state.kickoff, !context.isStale, kickoff > Date() {
                        Text(timerInterval: Date()...kickoff, countsDown: true).monospacedDigit().font(.title2.bold()).multilineTextAlignment(.center)
                    } else { Text(context.state.score).font(.title.bold()) }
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
