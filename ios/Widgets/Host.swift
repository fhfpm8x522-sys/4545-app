import ActivityKit
import Foundation

// Call from the foreground app after opt-in, and again on match updates.
enum MatchFeed {
    static var currentID: String {
        Activity<MatchAttributes>.activities.first { item in
            if #available(iOS 26.0, *) { return item.activityState != .pending }
            return true
        }?.attributes.matchID ?? ""
    }

    @available(iOS 26.0, *)
    static func plan(_ games: [MatchAttributes]) async throws {
        for item in Activity<MatchAttributes>.activities where item.activityState == .pending {
            if !games.contains(where: { $0.matchID == item.attributes.matchID && $0.start == item.attributes.start }) {
                await item.end(nil, dismissalPolicy: .immediate)
            }
        }
        for game in games.prefix(3) {
            guard let start = game.start, start.timeIntervalSinceNow > 2700,
                  !Activity<MatchAttributes>.activities.contains(where: { $0.attributes.matchID == game.matchID }) else { continue }
            let state = MatchAttributes.ContentState(homeScore:0,awayScore:0,phase:"עד שריקת הפתיחה",kickoff:start)
            let alert = AlertConfiguration(title:"45:45",body:"המשחק מתחיל בעוד 45 דקות",sound:.default)
            _ = try Activity.request(attributes:game,content:ActivityContent(state:state,staleDate:start),
                pushType:nil,style:.standard,alertConfiguration:alert,start:start.addingTimeInterval(-2700))
        }
    }
    static func sync(_ match: MatchAttributes, state: MatchAttributes.ContentState, finished: Bool) async throws {
        let content = ActivityContent(state: state, staleDate: finished ? nil : (state.kickoff ?? Date().addingTimeInterval(180)))
        if let current = Activity<MatchAttributes>.activities.first(where: { $0.attributes.matchID == match.matchID }) {
            if finished {
                await current.end(content, dismissalPolicy: .after(Date().addingTimeInterval(900)))
            } else {
                await current.update(content)
            }
        } else if !finished && ActivityAuthorizationInfo().areActivitiesEnabled {
            _ = try Activity.request(attributes: match, content: content, pushType: nil)
        }
    }
}
