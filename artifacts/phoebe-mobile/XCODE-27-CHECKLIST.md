# Moving Phoebe to Xcode 27 / the iOS 27 SDK

Written 2026-11-22. **The deadline:** from **April 2027**, App Store Connect only accepts iOS apps built with the
iOS 27 SDK or later ([Apple's notice](https://developer.apple.com/news/?id=k1mtkt1k)). Builds from Xcode 27 are
already accepted. The exact April date was not in what I found; confirm it on
[Apple's upcoming-requirements page](https://developer.apple.com/news/upcoming-requirements/).

## Already done in the code

| Apple change for apps built with the 27 SDK | Phoebe |
|---|---|
| UIScene life cycle is required or the app won't launch | Done 2026-09-11 (`SceneDelegate.swift`, `UIApplicationSceneManifest`) |
| A launch screen is required | `UILaunchStoryboardName = LaunchScreen` |
| `UIRequiresFullScreen` / `UIDesignRequiresCompatibility` are ignored | Neither is set |
| `UIScreen.main`, MetricKit | Not used |
| `canOpenURL` is softly deprecated | The only call is in `SpotifyMusicPlugin.swift`, which is not in the Xcode target, so it never compiles. Nothing to do |

## 1. Get the tools (this Mac was on macOS 26.4, Xcode 26.4.1)

- [ ] Xcode 27 needs an **Apple silicon Mac on macOS Tahoe 26.6 or later**. Update macOS first.
- [ ] Install Xcode 27 **next to** 26.4.1 (don't replace it until a 27 build has shipped once).
- [ ] Update the iPhone you test on to iOS 27.

## 2. Make the versions agree (this has broken three uploads)

- [ ] `cd artifacts/phoebe-mobile && pnpm run check:versions`. It must print `✔ app and widget agree`.
  The widget's `MARKETING_VERSION` has to equal the app's, or App Store Connect rejects the upload.
  Xcode only bumps the target you are looking at, so check after every bump.
- [ ] Android's `versionName` in `android/app/build.gradle` should equal it too (the script warns). Bump `versionCode` by one per Play upload.

## 3. Build

- [ ] `pnpm run build` from `artifacts/phoebe-mobile` (never from `mymonastery`; `cap:sync` alone ships a stale bundle), then `pnpm run cap:sync`.
  If other sessions have uncommitted work, use the clean-export recipe (`git archive` HEAD, build there, rsync `www`, then `cap:sync`).
- [ ] `pnpm run cap:open`, choose the Xcode 27 toolchain, build.
- [ ] Expect only these warnings (measured on a Release device build with Xcode 26.4.1, 2026-11-22): two `contentEdgeInsets` (`BibleWebViewController.swift:2515`, `:2546`), two "immutable value `self` was never used" (`:2820`, `:2871`), and a handful inside Capacitor's own pods (a Sendable capture in `CAPSceneDelegateProxy.swift`, and three in the Keyboard and biometric plugins). Anything else is new; read it.
- [ ] `otool -L` the built `App` binary and every framework in `Frameworks/` and make sure none lists `libswiftWebKit.dylib`. Xcode 27.1 binaries that call Swift's `WKWebView.callAsyncJavaScript` fail to launch on iOS 18 and earlier ([capacitor-updater#1004](https://github.com/Cap-go/capacitor-updater/issues/1004)). Today nothing in Phoebe or Capacitor 8.5.1 calls it, and the 26.4.1 build does not link it.

## 4. Test on a real iPhone on iOS 27

Simulators can't do push or most of the system pieces, and a build run from Xcode gets **sandbox** push tokens, so test
production push from TestFlight.

- [ ] **Launch**: cold start, then background and return. The home paints; no blank screen.
- [ ] **Push** (TestFlight build): the permission prompt, the token reaches the server, a real notification arrives, tapping it lands on the right page. Time Sensitive is entitled.
- [ ] **Quick actions** (long-press the icon): "Begin prayer", "Start contemplation", "Daily Offices". Try each with the app closed and in the background.
- [ ] **Universal links** (`applinks:withphoebe.app`): open a `withphoebe.app/...` link from Messages and Mail.
- [ ] **The oldest OS you still support (iOS 15 and 16).** The deployment target is 15.0 and an Xcode 27 binary must still launch there, so launch the 27-built app on an iOS 15/16 simulator or phone, not only on iOS 27.
- [ ] **Reader** (`BibleWebViewController`): the top bar, the aA text control, Standard vs the styled view, Next. Open an Oremus passage, a Dean's Commentary page and a Living Church page. The reader injects its own CSS/JS into publishers' pages, so check each still looks right on iOS 27's WebKit.
- [ ] **Audio**: an office with the silent switch on and off, background audio, the lock screen, a podcast, and the sit's bell.
- [ ] **Widget**: add it, check the dots are green, tap through to the app, change something in the app and see it update (App Group `group.app.withphoebe.mobile`).
- [ ] **Look**: top and bottom bars under the new glass design, Dynamic Island and home indicator spacing, light and dark, a text field that must not zoom the page.
- [ ] **iPad** (the app lists iPad orientations): iOS 27 changes resize behavior, so try Split View or Stage Manager and rotation.
- [ ] **The rate-the-app prompt never shows in TestFlight**, so don't wait for it.

## 5. Ship

- [ ] **Age-rating declarations in App Store Connect, due by 2027-01-12.** Apple added questions (including social media) on November 16 and requires them on your next update ([Apple's notice](https://developer.apple.com/news/?id=yxkh08us)).
- [ ] Upload through Xcode 27, put it on TestFlight, test the push and links from there, then submit.
- [ ] After the first Xcode 27 build is live, you can retire Xcode 26.4.1.
