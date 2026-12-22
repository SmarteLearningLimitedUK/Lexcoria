import UIKit
import Capacitor
import WebKit

class SceneDelegate: UIResponder, UIWindowSceneDelegate {
    var window: UIWindow?

    func scene(_ scene: UIScene, willConnectTo session: UISceneSession, options connectionOptions: UIScene.ConnectionOptions) {
        guard scene is UIWindowScene else { return }

        SceneDelegateProxy.shared.scene(scene, willConnectTo: session, options: connectionOptions)
    }

    func scene(_ scene: UIScene, openURLContexts URLContexts: Set<UIOpenURLContext>) {
        SceneDelegateProxy.shared.scene(scene, openURLContexts: URLContexts)
    }

    func scene(_ scene: UIScene, continue userActivity: NSUserActivity) {
        SceneDelegateProxy.shared.scene(scene, continue: userActivity)
    }
}

final class GameViewController: CAPBridgeViewController {
    private let haptics = GameHapticHandler()
    private lazy var orientationHandler = GameOrientationHandler(controller: self)
    private var requestedOrientation: UIInterfaceOrientation = .portrait

    override func capacitorDidLoad() {
        super.capacitorDidLoad()
        webView?.configuration.userContentController.add(haptics, name: "haptics")
        webView?.configuration.userContentController.add(orientationHandler, name: "gameOrientation")
    }

    override var preferredInterfaceOrientationForPresentation: UIInterfaceOrientation { requestedOrientation }
    override var prefersStatusBarHidden: Bool { true }

    fileprivate func requestGameOrientation(_ preference: String) {
        guard preference != "adaptive", UIDevice.current.userInterfaceIdiom != .pad else {
            reportOrientation("adaptive")
            return
        }
        requestedOrientation = preference == "landscape" ? .landscapeRight : .portrait
        guard #available(iOS 16.0, *), let scene = view.window?.windowScene else {
            reportOrientation("denied")
            return
        }
        let mask: UIInterfaceOrientationMask = preference == "landscape" ? .landscape : .portrait
        setNeedsUpdateOfSupportedInterfaceOrientations()
        scene.requestGeometryUpdate(.iOS(interfaceOrientations: mask)) { [weak self] _ in
            self?.reportOrientation("denied")
        }
        reportOrientation("requested")
    }

    private func reportOrientation(_ status: String) {
        let payload: [String: String] = ["status": status]
        guard let data = try? JSONSerialization.data(withJSONObject: payload),
              let json = String(data: data, encoding: .utf8) else { return }
        webView?.evaluateJavaScript("window.dispatchEvent(new CustomEvent('lexcoria:orientation-result',{detail:\(json)}))", completionHandler: nil)
    }
}

private final class GameOrientationHandler: NSObject, WKScriptMessageHandler {
    private weak var controller: GameViewController?

    init(controller: GameViewController) {
        self.controller = controller
        super.init()
    }

    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
        guard message.frameInfo.isMainFrame,
              message.frameInfo.securityOrigin.protocol == "capacitor",
              let payload = message.body as? [String: Any],
              let preference = payload["orientation"] as? String,
              ["portrait", "landscape", "adaptive"].contains(preference) else { return }
        DispatchQueue.main.async { [weak self] in self?.controller?.requestGameOrientation(preference) }
    }
}

private final class GameHapticHandler: NSObject, WKScriptMessageHandler {
    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
        guard message.frameInfo.isMainFrame,
              message.frameInfo.securityOrigin.protocol == "capacitor",
              let payload = message.body as? [String: Any],
              payload["type"] as? String == "haptic",
              let intent = payload["intent"] as? String else { return }
        switch intent {
        case "selection": UISelectionFeedbackGenerator().selectionChanged()
        case "success": UINotificationFeedbackGenerator().notificationOccurred(.success)
        case "warning": UINotificationFeedbackGenerator().notificationOccurred(.warning)
        case "error": UINotificationFeedbackGenerator().notificationOccurred(.error)
        case "medium": UIImpactFeedbackGenerator(style: .medium).impactOccurred()
        case "heavy": UIImpactFeedbackGenerator(style: .heavy).impactOccurred()
        case "tap", "light": UIImpactFeedbackGenerator(style: .light).impactOccurred()
        default: break
        }
    }
}
