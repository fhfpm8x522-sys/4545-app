import ActivityKit
import Foundation

// Call from the foreground app after opt-in, and again on match updates.
enum MatchFeed {
    static func sync(_ match: MatchAttributes, state: MatchAttributes.ContentState, finished: Bool) async throws {
        let content = ActivityContent(state: state, staleDate: finished ? nil : Date().addingTimeInterval(180))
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
