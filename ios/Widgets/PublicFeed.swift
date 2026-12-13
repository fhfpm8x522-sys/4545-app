import Foundation
import AppIntents
import WidgetKit

enum FanClub: String, AppEnum {
    case automatic
    case team0 = "1436cc0a-1b86-4b9d-805d-2cd20bbf1724"
    case team1 = "93af4c26-d4c4-4196-885c-be07000e23c5"
    case team2 = "b281c622-5ddc-444c-a8d3-7ab4546106a9"
    case team3 = "1f4811a6-f927-4ffe-9bb7-d02b614d00b4"
    case team4 = "465e85fe-46f9-42c8-97ff-352348525687"
    case team5 = "29e1abfb-c7b2-4091-a20f-2a9045c533b4"
    case team6 = "f701485c-8049-4c07-9c60-48027d8c401c"
    case team7 = "712e0f21-4f06-4566-b33a-022e3f0baef1"
    case team8 = "c817a1a6-5647-4354-95ee-36f789b8833e"
    case team9 = "db5c5421-dd2d-40d2-b085-d45eda6ff113"
    case team10 = "ef47d1f4-f3de-4d7a-bcf5-77c2a2b4500c"
    case team11 = "e763481d-41ec-4396-9111-ca8296f4dd80"
    case team12 = "5348e7f0-dde3-445f-bcdf-b0a37514d7c2"
    case team13 = "7a2fe302-fbf0-4c00-85a5-82c424623333"
    static var typeDisplayRepresentation: TypeDisplayRepresentation = "קבוצה"
    static var caseDisplayRepresentations: [FanClub: DisplayRepresentation] = [
        .automatic: "מהאפליקציה",
        .team0: "הפועל באר שבע",
        .team1: "מכבי תל אביב",
        .team2: "מכבי חיפה",
        .team3: "הפועל תל אביב",
        .team4: "בית״ר ירושלים",
        .team5: "הפועל חיפה",
        .team6: "הפועל ירושלים",
        .team7: "מכבי נתניה",
        .team8: "מכבי פתח תקווה",
        .team9: "בני סכנין",
        .team10: "הפועל פתח תקווה",
        .team11: "הפועל רמת גן",
        .team12: "עירוני טבריה",
        .team13: "עירוני קריית שמונה",
    ]
    var name: String {
        switch self {
        case .automatic: return "יש לבחור קבוצה"
        case .team0: return "הפועל באר שבע"
        case .team1: return "מכבי תל אביב"
        case .team2: return "מכבי חיפה"
        case .team3: return "הפועל תל אביב"
        case .team4: return "בית״ר ירושלים"
        case .team5: return "הפועל חיפה"
        case .team6: return "הפועל ירושלים"
        case .team7: return "מכבי נתניה"
        case .team8: return "מכבי פתח תקווה"
        case .team9: return "בני סכנין"
        case .team10: return "הפועל פתח תקווה"
        case .team11: return "הפועל רמת גן"
        case .team12: return "עירוני טבריה"
        case .team13: return "עירוני קריית שמונה"
        }
    }
}

struct ClubChoice: WidgetConfigurationIntent {
    static var title: LocalizedStringResource = "בחירת קבוצה"
    @Parameter(title: "קבוצה", default: FanClub.automatic) var team: FanClub
}

struct FanProvider: AppIntentTimelineProvider {
    typealias Intent = ClubChoice
    typealias Entry = FanEntry
    func placeholder(in context: Context) -> FanEntry { .empty }
    func snapshot(for configuration: ClubChoice, in context: Context) async -> FanEntry {
        if context.isPreview { return .empty }
        return await load(configuration.team).first ?? .empty
    }
    func timeline(for configuration: ClubChoice, in context: Context) async -> Timeline<FanEntry> {
        let entries = await load(configuration.team)
        return Timeline(entries: entries, policy: .after(Date().addingTimeInterval(1800)))
    }
    func load(_ choice: FanClub) async -> [FanEntry] {
        var team = choice
        let now = Date()
        if team == .automatic {
            guard let id = FanEntry.store?.string(forKey: "fan.club"),
                  let selected = FanClub(rawValue: id), selected != .automatic else { return [.empty] }
            team = selected
            if let data = FanEntry.store?.data(forKey: "fan.timeline"),
               let items = try? JSONDecoder().decode([FanEntry].self, from: data),
               let current = items.last(where: { $0.date <= now }),
               now.timeIntervalSince(current.date) < 1800 {
                return [current] + items.filter { $0.date > now }
            }
        }
        let key = "public.club." + team.rawValue
        do {
            let items = try await PublicFeed.entries(team, now: now)
            UserDefaults.standard.set(try JSONEncoder().encode(items), forKey: key)
            return items
        } catch {
            if let data = UserDefaults.standard.data(forKey: key),
               let items = try? JSONDecoder().decode([FanEntry].self, from: data),
               let first = items.first, now.timeIntervalSince(first.date) < 86400,
               let current = items.last(where: { $0.date <= now }) {
                return [current] + items.filter { $0.date > now }
            }
            return [FanEntry(date: now, club: team.name, rank: nil, points: nil, form: [], fixture: nil, kickoff: nil, line: nil, notice: "לא ניתן לטעון נתונים כרגע")]
        }
    }
}

enum PublicFeed {
    struct Table: Decodable { let position: Int; let points: Int }
    struct Config: Decodable { let key: String; let standings: [String:Table] }
    struct Game: Decodable {
        let home_club_id: String?
        let home_score, away_score: Int?
        let home_name, away_name: String?
        let kickoff: String
    }
    struct Song: Decodable { let id: String; let line: String? }
    struct Slot: Decodable { let slot_time: String; let chant_id, override_date: String? }

    static func get<T:Decodable>(_ path: String, key: String? = nil) async throws -> T {
        let base = key == nil ? "https://fhfpm8x522-sys.github.io/4545-app/" : "https://ohcopmgolzyfxwfqmpmx.supabase.co/rest/v1/"
        guard let url = URL(string: base + path) else { throw URLError(.badURL) }
        var request = URLRequest(url: url, timeoutInterval: 10)
        if let key { request.setValue(key, forHTTPHeaderField: "apikey") }
        let (data, response) = try await URLSession.shared.data(for: request)
        guard (response as? HTTPURLResponse)?.statusCode == 200 else { throw URLError(.badServerResponse) }
        return try JSONDecoder().decode(T.self, from: data)
    }

    static func entries(_ team: FanClub, now: Date) async throws -> [FanEntry] {
        let config: Config = try await get("widget-config.json")
        let id = team.rawValue
        let table = config.standings[id]
        let filter = "matches?or=(home_club_id.eq.\(id),away_club_id.eq.\(id))&select=home_club_id,home_score,away_score,home_name,away_name,kickoff"
        let iso = ISO8601DateFormatter()
        let stamp = iso.string(from: now)
        async let history: [Game] = get(filter + "&status=eq.finished&home_score=not.is.null&away_score=not.is.null&kickoff=lte.\(stamp)&order=kickoff.desc&limit=5", key: config.key)
        async let future: [Game] = get(filter + "&status=eq.scheduled&kickoff=gt.\(stamp)&order=kickoff.asc&limit=3", key: config.key)
        async let songs: [Song] = get("chants?club_id=eq.\(id)&enabled=eq.true&select=id,line&order=sort_order.asc", key: config.key)
        async let plan: [Slot] = get("widget_schedule?club_id=eq.\(id)&enabled=eq.true&select=slot_time,chant_id,override_date", key: config.key)
        let (past, games, lines, slots) = try await (history, future, songs, plan)
        let form = past.compactMap { m -> String? in
            guard let h = m.home_score, let a = m.away_score else { return nil }
            return h == a ? "ת" : ((h > a) == (m.home_club_id == id) ? "נ" : "ה")
        }
        let fractions = ISO8601DateFormatter()
        fractions.formatOptions = [.withInternetDateTime,.withFractionalSeconds]
        let fixtures = games.compactMap { m -> (Date,String)? in
            guard let h = m.home_name, let a = m.away_name,
                  let date = iso.date(from:m.kickoff) ?? fractions.date(from:m.kickoff) else { return nil }
            return (date, h + " מול " + a)
        }
        let enabled = lines.filter { !($0.line ?? "").isEmpty }
        let cal = Calendar(identifier: .gregorian)
        let formatter = DateFormatter()
        formatter.locale = Locale(identifier:"en_US_POSIX")
        formatter.dateFormat = "yyyy-MM-dd"
        let end = now.addingTimeInterval(86400)
        var times: Set<Date> = [now]
        for (date,_) in fixtures where date > now && date < end { times.insert(date) }
        for i in 1...16 {
            if let date = cal.date(byAdding:.hour,value:i*3,to:cal.startOfDay(for:now)), date > now && date < end { times.insert(date) }
        }
        return times.sorted().map { date in
            let next = fixtures.first { $0.0 > date }
            let hour = cal.component(.hour, from: date)/3*3
            let options = slots.filter { Int($0.slot_time.prefix(2)) == hour }
            let slot = options.first { $0.override_date == formatter.string(from:date) } ?? options.first { $0.override_date == nil }
            let fallback = enabled.isEmpty ? nil : enabled[Int(date.timeIntervalSince1970/10800)%enabled.count].line
            let line = enabled.first { $0.id == slot?.chant_id }?.line ?? fallback
            return FanEntry(date:date, club:team.name, rank:table?.position, points:table?.points, form:form, fixture:next?.1, kickoff:next?.0, line:line)
        }
    }
}