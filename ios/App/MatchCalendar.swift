import WebKit
import EventKitUI

@MainActor final class MatchCalendar: NSObject, WKScriptMessageHandlerWithReply, EKEventEditViewDelegate {
    private var pending: ((Any?,String?) -> Void)?
    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage,
                               replyHandler: @escaping (Any?,String?) -> Void) {
        guard pending == nil, message.frameInfo.isMainFrame, let url = message.frameInfo.request.url,
              url.scheme == "https", url.host == "fhfpm8x522-sys.github.io", url.port == nil,
              url.standardized.path.hasPrefix("/4545-app/"),
              let presenter = message.webView?.window?.rootViewController, presenter.presentedViewController == nil,
              let data = message.body as? [String:Any], let title = data["title"] as? String,
              let stamp = data["start"] as? Double, stamp.isFinite, title.count <= 200 else {
            replyHandler(nil,"Calendar unavailable"); return
        }
        let store = EKEventStore()
        let event = EKEvent(eventStore:store)
        event.title = title
        event.location = data["stadium"] as? String
        event.startDate = Date(timeIntervalSince1970:stamp/1000)
        event.endDate = event.startDate.addingTimeInterval(7200)
        event.addAlarm(EKAlarm(relativeOffset:-3600))
        let editor = EKEventEditViewController()
        editor.eventStore = store
        editor.event = event
        editor.editViewDelegate = self
        editor.isModalInPresentation = true
        pending = replyHandler
        presenter.present(editor,animated:true)
    }
    func eventEditViewController(_ controller: EKEventEditViewController, didCompleteWith action: EKEventEditViewAction) {
        controller.dismiss(animated:true)
        pending?(action == .saved,nil)
        pending = nil
    }
}