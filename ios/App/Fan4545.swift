import SwiftUI
import WebKit

@main
struct Fan4545: App {
    var body: some Scene {
        WindowGroup {
            ClubBrowser().preferredColorScheme(.dark)
        }
    }
}

struct ClubBrowser: UIViewControllerRepresentable {
    func makeUIViewController(context: Context) -> ClubController { ClubController() }
    func updateUIViewController(_ controller: ClubController, context: Context) {}
}

final class ClubController: UIViewController, WKNavigationDelegate, WKUIDelegate {
    private let start = URL(string: "https://fhfpm8x522-sys.github.io/4545-app/")!
    private let browser = WKWebView()
    private let progress = UIActivityIndicatorView(style: .large)

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = .black
        #if !TRIAL_BASIC
        browser.configuration.userContentController.addScriptMessageHandler(FanBridge(), contentWorld: .page, name: "fan4545")
        #endif
        browser.configuration.userContentController.addScriptMessageHandler(FanLogin(), contentWorld: .page, name: "fanLogin")
        browser.configuration.userContentController.addScriptMessageHandler(MatchCalendar(), contentWorld: .page, name: "matchCalendar")
        browser.navigationDelegate = self
        browser.uiDelegate = self
        browser.allowsBackForwardNavigationGestures = true
        browser.isOpaque = false
        browser.scrollView.contentInsetAdjustmentBehavior = .never
        for item in [browser, progress] {
            item.translatesAutoresizingMaskIntoConstraints = false
            view.addSubview(item)
        }
        let safe = view.safeAreaLayoutGuide
        NSLayoutConstraint.activate([
            browser.topAnchor.constraint(equalTo: safe.topAnchor),
            browser.bottomAnchor.constraint(equalTo: safe.bottomAnchor),
            browser.leadingAnchor.constraint(equalTo: safe.leadingAnchor),
            browser.trailingAnchor.constraint(equalTo: safe.trailingAnchor),
            progress.centerXAnchor.constraint(equalTo: view.centerXAnchor),
            progress.centerYAnchor.constraint(equalTo: view.centerYAnchor)
        ])
        openHome()
        #if DEBUG && targetEnvironment(simulator)
        if ProcessInfo.processInfo.arguments.contains("--verify-welcome") {
            verifyWelcome()
        }
        #endif
    }

    #if DEBUG && targetEnvironment(simulator)
    private func verifyWelcome() {
        let check = "location.pathname.endsWith('/auth') && document.body.innerText.includes('התחברות') && !!document.querySelector('button')"
        browser.evaluateJavaScript(check) { [weak self] result, _ in
            if result as? Bool == true {
                let marker = URL.documentsDirectory.appending(path: "welcome.ready")
                try? Data().write(to: marker)
            } else {
                DispatchQueue.main.asyncAfter(deadline: .now() + 1) { [weak self] in self?.verifyWelcome() }
            }
        }
    }
    #endif

    private func openHome() {
        progress.startAnimating()
        let url = start.appending(queryItems: [URLQueryItem(name: "app_reload", value: UUID().uuidString)])
        browser.load(URLRequest(url: url, cachePolicy: .reloadIgnoringLocalCacheData))
    }

    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction,
                 decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        guard let url = action.request.url else { decisionHandler(.cancel); return }
        if action.targetFrame?.isMainFrame == false {
            decisionHandler(.allow)
            return
        }
        let local = url.scheme == "https" && url.host == start.host && url.port == nil &&
            (url.standardized.path == "/4545-app" || url.standardized.path.hasPrefix("/4545-app/"))
        if local && action.targetFrame != nil { decisionHandler(.allow); return }
        decisionHandler(.cancel)
        if local { webView.load(action.request) }
        else if url.scheme == "https" && action.navigationType == .linkActivated {
            UIApplication.shared.open(url)
        } else if action.targetFrame != nil {
            showRetry("הקישור לא נתמך בגרסת הבדיקה. אפשר להמשיך ב־Safari.")
        }
    }

    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) { progress.stopAnimating() }
    func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) {
        if (error as NSError).code != NSURLErrorCancelled { showRetry("בדקו את החיבור ונסו שוב.") }
    }
    func webView(_ webView: WKWebView, didFail navigation: WKNavigation!, withError error: Error) {
        if (error as NSError).code != NSURLErrorCancelled { showRetry("טעינת העמוד נכשלה.") }
    }
    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) { openHome() }

    private func showRetry(_ message: String) {
        progress.stopAnimating()
        guard presentedViewController == nil else { return }
        let alert = UIAlertController(title: "45:45", message: message, preferredStyle: .alert)
        alert.addAction(UIAlertAction(title: "ניסיון נוסף", style: .default) { [weak self] _ in self?.openHome() })
        alert.addAction(UIAlertAction(title: "פתיחה ב־Safari", style: .cancel) { [weak self] _ in
            if let url = self?.start { UIApplication.shared.open(url) }
        })
        present(alert, animated: true)
    }
}
