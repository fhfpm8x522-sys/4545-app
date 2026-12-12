import AuthenticationServices
import WebKit

@MainActor
final class FanLogin: NSObject, WKScriptMessageHandlerWithReply, ASWebAuthenticationPresentationContextProviding {
    private var session: ASWebAuthenticationSession?
    private weak var anchor: UIWindow?

    func presentationAnchor(for session: ASWebAuthenticationSession) -> ASPresentationAnchor {
        anchor ?? ASPresentationAnchor()
    }

    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage,
                               replyHandler: @escaping (Any?, String?) -> Void) {
        let scheme = "il.co.fan4545.app"
        guard session == nil, let window = message.webView?.window,
              message.frameInfo.isMainFrame, let page = message.frameInfo.request.url,
              page.scheme == "https", page.host == "fhfpm8x522-sys.github.io", page.port == nil,
              page.standardized.path.hasPrefix("/4545-app/"),
              let raw = message.body as? String, let url = URL(string: raw),
              url.scheme == "https", url.host == "ohcopmgolzyfxwfqmpmx.supabase.co",
              url.user == nil, url.password == nil, url.port == nil, url.path == "/auth/v1/authorize",
              let query = URLComponents(url: url, resolvingAgainstBaseURL: false)?.queryItems,
              query.filter({ $0.name == "redirect_to" }).map({ $0.value }) == ["il.co.fan4545.app://auth/callback"],
              query.contains(where: { $0.name == "provider" && ($0.value == "google" || $0.value == "apple") }),
              query.contains(where: { $0.name == "code_challenge_method" && $0.value?.lowercased() == "s256" })
        else { replyHandler(nil, "Invalid sign-in request"); return }
        anchor = window
        let flow = ASWebAuthenticationSession(url: url, callbackURLScheme: scheme) { [weak self] result, error in
            DispatchQueue.main.async {
                self?.session = nil
                if (error as? ASWebAuthenticationSessionError)?.code == .canceledLogin {
                    replyHandler("", nil); return
                }
                guard let result, result.scheme == scheme, result.host == "auth", result.path == "/callback",
                      let code = URLComponents(url: result, resolvingAgainstBaseURL: false)?.queryItems?.first(where: { $0.name == "code" })?.value,
                      !code.isEmpty else { replyHandler(nil, "Sign-in failed"); return }
                replyHandler(code, nil)
            }
        }
        flow.presentationContextProvider = self
        session = flow
        if !flow.start() { session = nil; replyHandler(nil, "Unable to present sign-in") }
    }
}