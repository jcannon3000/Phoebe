// BibleBrowserPlugin.swift
//
// Capacitor 6 plugin that exposes a single `open({ url })` method to
// JS. The plugin presents BibleWebViewController in a navigation
// controller modal so the Done button stays pinned at the top of
// the screen for the whole reading session — fixes the issue where
// SFSafariViewController auto-collapses its toolbar on scroll and
// hides the only way back to the liturgy.
//
// JS side: `window.PhoebeNative.openInAppBrowser(url)` — same JS
// front door as before — gets rerouted to this plugin via the
// native shell's `phoebe:open-url` listener (see native-shell.ts).
//
// YouVersion handoff: when the URL host is bible.com (or www.bible.com)
// we try to route through iOS's Universal Link system FIRST so users
// with the YouVersion app installed land in the app instead of the
// in-app web view. `UIApplication.open(url, options: .universalLinksOnly)`
// returns `false` in the completion when no app handles the link, at
// which point we fall back to the existing BibleBrowser web flow.
// SFSafariViewController-style in-app web views bypass Universal Link
// routing on their own — the only way to get YouVersion to receive the
// tap is to ask UIApplication directly outside any web-view chrome.

import Foundation
import Capacitor
import UIKit
import SafariServices

@objc(BibleBrowserPlugin)
public class BibleBrowserPlugin: CAPPlugin, CAPBridgedPlugin, SFSafariViewControllerDelegate {
    public let identifier = "BibleBrowserPlugin"
    public let jsName = "BibleBrowser"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "open", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "openReader", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "preload", returnType: CAPPluginReturnPromise),
    ]

    // Open a URL in Safari's reader view (SFSafariViewController with
    // entersReaderIfAvailable) — used for newsletters, where clean reading
    // beats the pinned Done button of the WKWebView path. The toolbar
    // auto-collapses on scroll (the documented trade), but a Done button is
    // still reachable. Emits phoebe:browserfinished on dismiss so the caller
    // can mark the newsletter read only once it's actually closed.
    @objc func openReader(_ call: CAPPluginCall) {
        guard let urlStr = call.getString("url"),
              let url = URL(string: urlStr) else {
            call.reject("Missing or invalid url")
            return
        }
        DispatchQueue.main.async { [weak self] in
            self?.presentReaderView(url: url)
            call.resolve()
        }
    }

    /**
     * Safari's own Reader mode (SFSafariViewController, entersReaderIfAvailable)
     * for `url`. Shared by two callers: openReader (the JS front door) and the
     * article browser's own "Reader" button (BibleWebViewController.onOpenReaderView) —
     * one builder, so the two paths can't drift into two different-looking
     * reader views.
     */
    private func presentReaderView(url: URL) {
        let config = SFSafariViewController.Configuration()
        config.entersReaderIfAvailable = true
        let vc = SFSafariViewController(url: url, configuration: config)
        vc.delegate = self
        vc.dismissButtonStyle = .done
        vc.preferredControlTintColor = UIColor(red: 0.18, green: 0.42, blue: 0.25, alpha: 1.0)
        // Owner: "we want all forward pages to open in light mode." This
        // reader-mode path (used for FDD and other newsletter links) has
        // no explicit appearance override otherwise, so it just follows
        // the device's system dark/light setting — on a dark-mode device,
        // Forward Movement's own pages rendered dark. Force light for
        // their domain specifically; every other reader-mode source keeps
        // following the system setting as before.
        let host = url.host?.lowercased() ?? ""
        if host == "forwardmovement.org" || host.hasSuffix(".forwardmovement.org") {
            vc.overrideUserInterfaceStyle = .light
        }
        bridge?.viewController?.present(vc, animated: true)
    }

    public func safariViewControllerDidFinish(_ controller: SFSafariViewController) {
        bridge?.triggerWindowJSEvent(eventName: "phoebe:browserfinished")
    }

    /**
     * A snapshot of the app's own view — whatever office slide is currently on
     * screen — taken synchronously on the main thread right before the browser
     * presents over it.
     *
     * `afterScreenUpdates: false` deliberately: this should capture EXACTLY
     * what the reader is looking at at the instant they tapped, not force a
     * fresh layout pass first (which could itself take a visible beat, and
     * might not even match — a scroll position mid-animation, say).
     */
    private func snapshotBridgeView() -> UIImage? {
        guard let view = bridge?.viewController?.view, view.bounds.width > 0, view.bounds.height > 0 else { return nil }
        let renderer = UIGraphicsImageRenderer(bounds: view.bounds)
        return renderer.image { _ in
            view.drawHierarchy(in: view.bounds, afterScreenUpdates: false)
        }
    }

    // Warm a URL in a background web view so a later open() shows it instantly.
    // Best-effort: a bad URL just no-ops. Called when a newsletter card mounts.
    @objc func preload(_ call: CAPPluginCall) {
        guard let urlStr = call.getString("url"),
              let url = URL(string: urlStr) else {
            call.reject("Missing or invalid url")
            return
        }
        DispatchQueue.main.async {
            BibleBrowser.shared.preload(url: url)
            call.resolve()
        }
    }

    @objc func open(_ call: CAPPluginCall) {
        guard let urlStr = call.getString("url"),
              let url = URL(string: urlStr) else {
            call.reject("Missing or invalid url")
            return
        }
        // Is this an ARTICLE (a newsletter / reflection) rather than an office?
        // Decides the starting chrome — they are light pages, and a cream page
        // opening behind a black bar flashes the wrong frame — and whether the
        // office Options menu is offered at all. See `isArticle`.
        let isArticle = call.getBool("lightChrome") ?? false
        // Is this a BIBLE PASSAGE opened from an office slide (the "Read
        // online" pill on a lesson)? See officeChrome's own doc comment on
        // BibleWebViewController for the full shape of what this turns on.
        let officeChrome = call.getBool("officeChrome") ?? false
        // One top-left button reading "Back" rather than "Done" — see
        // openExternal's OpenOpts. Only meaningful alongside lightChrome.
        let backChrome = call.getBool("backChrome") ?? false
        /// A page saved for offline (Safari Reading List model) — the reader
        /// loads this instead of fetching the URL. See BibleWebViewController.
        let savedHtml = call.getString("savedHtml")
        let officeTitle = call.getString("officeTitle")
        let officeSlideLabel = call.getString("slideLabel")
        let officeSectionLabel = call.getString("sectionLabel")
        // A "Take quiz" button at the foot of the page — BibleWebViewController.bottomActionTitle.
        let bottomAction = call.getString("bottomAction")
        // Earlier issues for the reader's "Previous" menu — [{title, url}],
        // newest first; anything malformed is simply left out.
        let previousIssues: [(title: String, url: URL)] = (call.getArray("previous") ?? []).compactMap { raw in
            guard let d = raw as? [String: Any],
                  let t = d["title"] as? String, !t.isEmpty,
                  let u = d["url"] as? String, let url = URL(string: u) else { return nil }
            return (title: t, url: url)
        }
        // The deck's next slide, when it is another page: loaded in place by
        // the reader's Next (see BibleWebViewController.officeNextReading).
        let officeNextReading: (url: URL, slideLabel: String?, sectionLabel: String?)? = {
            guard let n = call.getObject("next"), let u = n["url"] as? String, let nu = URL(string: u) else { return nil }
            return (url: nu, slideLabel: n["slideLabel"] as? String, sectionLabel: n["sectionLabel"] as? String)
        }()
        // …and, for a deck that is a run of pages, the readings after it
        // (`next.then`). Sending `then` at all, even empty, is what turns on
        // the reader's in-place Back (BibleWebViewController.officeLaterReadings).
        let nextThen = call.getObject("next")?["then"] as? JSArray
        let officeStepsInPlace = nextThen != nil
        let officeLaterReadings: [(url: URL, slideLabel: String?, sectionLabel: String?)] = (nextThen ?? []).compactMap { raw in
            guard let d = raw as? JSObject, let u = d["url"] as? String, let nu = URL(string: u) else { return nil }
            return (url: nu, slideLabel: d["slideLabel"] as? String, sectionLabel: d["sectionLabel"] as? String)
        }
        // A snapshot of the office slide already on screen — becomes the
        // loading veil in place of the generic Splash leaf, so the browser
        // opens as a continuation of what the reader was just looking at
        // rather than a jump to a different screen. Taken HERE, before
        // anything changes on screen, and only when it will actually be used.
        //
        // …AND TAKEN ON THE MAIN THREAD (native audit, 2026-09-08). Capacitor
        // runs plugin methods on its own background queue, and
        // snapshotBridgeView() reads view.bounds and calls drawHierarchy —
        // main-thread-only UIKit. Off-thread it yields a black or torn veil, or
        // crashes; in a TestFlight release build the Main Thread Checker is off,
        // so it failed silently and rarely on the highest-traffic reading path
        // in the app. It has to happen before anything else changes on screen,
        // so it stays first INSIDE the hop rather than moving out of it.
        DispatchQueue.main.async { [weak self] in
            let snapshotVeilImage: UIImage? = officeChrome ? (self?.snapshotBridgeView() ?? nil) : nil
            // The Journal button in the browser's bottom bar fires this event
            // into the app's web view, which then navigates to the journal.
            let onJournal: () -> Void = { [weak self] in
                self?.bridge?.triggerWindowJSEvent(eventName: "phoebe:open-journal")
            }
            // Mirrors safariViewControllerDidFinish below (the reader-view
            // path) — fires the SAME event this plain in-app-browser path
            // never fired before, which left openExternalThenMarkRead's JS
            // listener waiting forever and CAC/FDD/most links never marked
            // read on native.
            let onDismiss: () -> Void = { [weak self] in
                self?.bridge?.triggerWindowJSEvent(eventName: "phoebe:browserfinished")
            }
            /**
             * WHICH EXIT, for a page that has two (a track page's Back and
             * Done — owner, 2026-09-19). The app reads `detail.action` and
             * decides: "back" returns to the catalogue and logs nothing,
             * anything else is Done. One event either way, so a page that
             * never learned about actions behaves exactly as before.
             */
            let onDismissAction: (String?) -> Void = { [weak self] action in
                guard let action else {
                    self?.bridge?.triggerWindowJSEvent(eventName: "phoebe:browserfinished")
                    return
                }
                let json = "{\"action\":\"\(action)\"}"
                self?.bridge?.triggerWindowJSEvent(eventName: "phoebe:browserfinished", data: json)
            }
            // Options → the two hand-offs. The browser dismisses first, then
            // the app routes: the office intro chooser owns the formats, the
            // podcast player owns the audio. Fired as window events so the web
            // layer decides WHERE, and this plugin stays ignorant of routes.
            let onChangeFormat: () -> Void = { [weak self] in
                self?.bridge?.triggerWindowJSEvent(eventName: "phoebe:office-change-format")
            }
            let onListen: () -> Void = { [weak self] in
                self?.bridge?.triggerWindowJSEvent(eventName: "phoebe:office-listen")
            }
            // The bottom pill's Back/Next and the top bar's Display gear —
            // office-chrome only. Fired as window events for the same reason
            // as onChangeFormat/onListen above: the web layer owns what
            // "previous slide" / "next slide" / "open Display settings"
            // actually DO (an already-mounted OfficeViewer underneath), this
            // plugin just reports that the reader tapped one.
            let onOfficePrev: () -> Void = { [weak self] in
                self?.bridge?.triggerWindowJSEvent(eventName: "phoebe:office-prev-slide")
            }
            let onOfficeNext: () -> Void = { [weak self] in
                self?.bridge?.triggerWindowJSEvent(eventName: "phoebe:office-next-slide")
            }
            let onOfficeAdvancedInPlace: () -> Void = { [weak self] in
                self?.bridge?.triggerWindowJSEvent(eventName: "phoebe:office-next-in-place")
            }
            let onOfficeRetreatedInPlace: () -> Void = { [weak self] in
                self?.bridge?.triggerWindowJSEvent(eventName: "phoebe:office-prev-in-place")
            }
            let onOfficeDisplaySettings: () -> Void = { [weak self] in
                self?.bridge?.triggerWindowJSEvent(eventName: "phoebe:office-display-settings")
            }
            // Article's "Reader" button — stays entirely native, no JS round
            // trip needed (unlike the events above, nothing on the web side
            // has to decide anything; it's just "show reader mode for this url").
            let onOpenReaderView: (URL) -> Void = { [weak self] readerUrl in
                self?.presentReaderView(url: readerUrl)
            }
            // Bible.com host detection. We only try the Universal Link
            // hop for URLs that YouVersion has actually registered —
            // sending a random outbound link through `.universalLinksOnly`
            // would just waste a round-trip before falling back.
            let host = (url.host ?? "").lowercased()
            let isBibleCom = host == "bible.com" || host == "www.bible.com"
            if isBibleCom {
                UIApplication.shared.open(
                    url,
                    options: [.universalLinksOnly: true]
                ) { [weak self] handled in
                    if handled { call.resolve(); return }
                    // No app installed for this domain → present the
                    // in-app browser, same as the non-Bible path.
                    let presented = BibleBrowser.shared.present(
                        url: url,
                        from: self?.bridge?.viewController,
                        savedHTML: savedHtml,
                        onJournal: onJournal,
                        onDismiss: onDismiss,
                        onDismissAction: onDismissAction,
                        onChangeFormat: onChangeFormat,
                        onListen: onListen,
                        isArticle: isArticle,
                        backChrome: backChrome,
                        officeChrome: officeChrome,
                        officeTitle: officeTitle,
                        officeSlideLabel: officeSlideLabel,
                        officeSectionLabel: officeSectionLabel,
                        previousIssues: previousIssues,
                        officeNextReading: officeNextReading,
                        onOfficeAdvancedInPlace: onOfficeAdvancedInPlace,
                        officeLaterReadings: officeLaterReadings,
                        officeStepsInPlace: officeStepsInPlace,
                        onOfficeRetreatedInPlace: onOfficeRetreatedInPlace,
                        snapshotVeilImage: snapshotVeilImage,
                        onOfficePrev: onOfficePrev,
                        onOfficeNext: onOfficeNext,
                        onOfficeDisplaySettings: onOfficeDisplaySettings,
                        onOpenReaderView: onOpenReaderView,
                        bottomAction: bottomAction
                    )
                    // Whether a reader is actually on screen — the web decides what to
                    // say when it is not (audit, 2026-09-19).
                    call.resolve(["presented": presented])
                }
                return
            }
            let presented = BibleBrowser.shared.present(
                url: url,
                from: self?.bridge?.viewController,
                savedHTML: savedHtml,
                onJournal: onJournal,
                onDismiss: onDismiss,
                onDismissAction: onDismissAction,
                onChangeFormat: onChangeFormat,
                onListen: onListen,
                isArticle: isArticle,
                backChrome: backChrome,
                officeChrome: officeChrome,
                officeTitle: officeTitle,
                officeSlideLabel: officeSlideLabel,
                officeSectionLabel: officeSectionLabel,
                previousIssues: previousIssues,
                        officeNextReading: officeNextReading,
                        onOfficeAdvancedInPlace: onOfficeAdvancedInPlace,
                officeLaterReadings: officeLaterReadings,
                officeStepsInPlace: officeStepsInPlace,
                onOfficeRetreatedInPlace: onOfficeRetreatedInPlace,
                snapshotVeilImage: snapshotVeilImage,
                onOfficePrev: onOfficePrev,
                onOfficeNext: onOfficeNext,
                onOfficeDisplaySettings: onOfficeDisplaySettings,
                onOpenReaderView: onOpenReaderView,
                bottomAction: bottomAction
            )
            // Whether a reader is actually on screen — the web decides what to
            // say when it is not (audit, 2026-09-19).
            call.resolve(["presented": presented])
        }
    }
}
