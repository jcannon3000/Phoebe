// BibleWebViewController.swift
//
// Phoebe's in-app browser. It was first added for the "Read on
// Bible.com" lesson links (hence the Bible* names), but every external
// link in the app now flows through it via
// PhoebeNative.openInAppBrowser → BibleBrowser.present.
//
// Product goals it implements:
//   • Phoebe-branded top + bottom chrome (dark green), not Safari's, so
//     it reads as part of the app rather than a system browser sheet.
//   • Slides in from the right like advancing to the next slide, and
//     keeps target=_blank links INSIDE this view — never bounces the
//     user out to Safari unless they tap the explicit "open in Safari".
//   • Persists cookies + site storage across opens AND app launches (a
//     single shared persistent data store + process pool), so a site's
//     "accept cookies" choice sticks instead of re-prompting each visit.
//   • Dark appearance to match the app (also makes pages that support
//     prefers-color-scheme render dark).
//
// Presented from JS by BibleBrowserPlugin.open({ url }) →
// BibleBrowser.shared.present(url:from:).

import UIKit
import WebKit
// CTFontManagerRegisterFontsForURL — the reader's typeface is registered with
// the process rather than fetched; see readerFontsRegistered.
import CoreText

// Phoebe palette — mirrors the web app's dark-green theme so the chrome
// reads as the same product.
private enum PhoebeBrowserColor {
    // Owner: "make the top and bottom black or white depending on the
    // background of Venite." The chrome should disappear into the page — two
    // near-but-not-quite matching darks read as a rendering fault rather than
    // a frame. Resolved at runtime from the page's own background (see
    // syncChromeToPage); this is the starting value before the page paints.
    static var bar = UIColor.black
    /// The practice decks' ground — #0A1A10. In READER mode the page is
    /// transparent and we supply the background ourselves, so the chrome must
    /// come from here rather than from a page that no longer has one.
    static let deck = UIColor(red: 10/255, green: 26/255, blue: 16/255, alpha: 1)
    /// The top of a quiz reading's wash, and its header bar (#1E462C).
    static let quizGround = UIColor(red: 24/255, green: 57/255, blue: 36/255, alpha: 1)
    static let text = UIColor(red: 0.941, green: 0.929, blue: 0.902, alpha: 1)  // #F0EDE6
    static let tint = UIColor(red: 0.659, green: 0.773, blue: 0.627, alpha: 1)  // #A8C5A0
}

final class BibleWebViewController: UIViewController, WKNavigationDelegate {
    private let url: URL
    private var webView: WKWebView!
    // The leaf and its wash, painted behind a transparent web view — the page's
    // own CSP forbids loading them from inside it. See the setup in loadView.
    private var readerBackdrop: UIImageView?
    private var readerWash: UIView?
    private var readerWashLayer: CAGradientLayer?
    private let progressView = UIProgressView(progressViewStyle: .bar)
    private var progressObservation: NSKeyValueObservation?

    // Bottom-bar web-history buttons; enabled/disabled as the user navigates.
    private var backButton: UIBarButtonItem!
    private var forwardButton: UIBarButtonItem!

    /**
     * Which way to paint the chrome BEFORE the page reports its own colour.
     *
     * Owner: "for the newsletters default to a white top bar." Newsletters are
     * cream articles and were opening behind black chrome for the beat before
     * syncChromeToPage could look at the body — a flash of the wrong frame on
     * every read. The caller knows which kind of page it is asking for, so it
     * says; the page's own background still has the last word.
     *
     * It settles the Options menu too. Owner: "these top-right options should
     * not be showing up in the newsletter" — Configure office / Change format /
     * Listen to the office are all about praying an office, and on a Richard
     * Rohr meditation they are three commands that either do nothing useful or
     * throw the reader into a liturgy they didn't ask for.
     */
    var isArticle = false

    /**
     * This reading was opened FROM an office slide (the "Read online" pill on
     * a lesson), and should feel like a continuation of the office rather than
     * a trip out of it.
     *
     * Owner: "what if the verse page operates as splash and it fades from that
     * into the web page... then it has a top bar with the same buttons the
     * office has, but in white, and a floating bottom bar with the same
     * buttons and progress, also in white... when you click forward next on
     * the bottom bar it goes to the next screen, which would be the canticle."
     *
     * Four things follow from this flag, each covered where it applies below:
     *   • the veil is a SNAPSHOT of the office slide already on screen, not
     *     the generic Splash leaf (see `snapshotVeilImage`)
     *   • the top bar shows the office's own control set (← Back / title /
     *     Display gear / close), not Done+Options or a bare Done
     *   • a floating bottom pill mirrors the office's own — Back · progress ·
     *     Next — and lives above the page for the whole read, not just while
     *     it loads
     *   • Back/Next on that pill dismiss the browser and step the OFFICE'S OWN
     *     slide index, via onOfficePrev/onOfficeNext — the office underneath
     *     is a real, already-mounted screen, not something we simulate here
     */
    var officeChrome = false
    /** The office's own title pill text — "Morning Prayer" — for the top bar. */
    var officeTitleText: String?
    /// A Daily Quiz, Saints course or Brother Lawrence course reading: painted
    /// on the quiz's own ground. The titles are the web's (study-read: the
    /// Saints course's COURSE_NAME, lib/presenceCourse's PRESENCE_READER_TITLE).
    private var isQuizReading: Bool {
        officeTitleText == "Daily Quiz" || officeTitleText == "Saints of the Church" || officeTitleText == "Brother Lawrence"
    }
    /** "N of M" — mirrors the office's own bottom-pill progress label. */
    var officeSlideLabel: String?
    /** The office's own section label ("LESSON", "CANTICLE", …). */
    var officeSectionLabel: String?
    /** Earlier issues of a newsletter, newest first — shown under a "Previous"
     *  menu top right on article pages (owner: "'previous', which would list
     *  the last 7"). Empty means no menu. Picking one loads it in place. */
    var previousIssues: [(title: String, url: URL)] = []
    /** A screenshot of the office slide, taken just before this browser opened
     *  — the veil for `officeChrome`, in place of the Splash leaf. nil falls
     *  back to Splash, so a snapshot failure degrades rather than crashes. */
    var snapshotVeilImage: UIImage?
    var onOfficePrev: (() -> Void)?
    var onOfficeNext: (() -> Void)?
    /**
     * THE NEXT READING, LOADED IN PLACE (owner, 2026-12-10, of the study
     * deck: "it kinda glitches between loading each slide … instead having a
     * smooth transition from one slide to the next"). When the deck's next
     * slide is another page, Next used to drop this sheet, let the deck step,
     * and raise a new one. With this set, Next crossfades the same web view to
     * that page, relabels the pill, and tells the deck it has moved on
     * (onOfficeAdvancedInPlace). One step only; Back still dismisses.
     */
    var officeNextReading: (url: URL, slideLabel: String?, sectionLabel: String?)?
    var onOfficeAdvancedInPlace: (() -> Void)?
    /**
     * …AND THE READINGS AFTER IT, FOR A DECK THAT IS A RUN OF PAGES (the
     * Brother Lawrence course reads a section a part at a time: owner,
     * 2026-12-19, "short bites that they read one at a time"). Next walks
     * the whole run in this one web view, and Back walks it back the same
     * way, telling the deck through onOfficeRetreatedInPlace; Back on the
     * first reading of the run still dismisses, to the deck's slide before
     * it. Only a deck that sends a run (`next.then` from the web, even an
     * empty one) gets the in-place Back: every other deck's Back dismisses,
     * as before, because its deck listens only for office-prev-slide.
     */
    var officeLaterReadings: [(url: URL, slideLabel: String?, sectionLabel: String?)] = []
    var officeStepsInPlace = false
    var onOfficeRetreatedInPlace: (() -> Void)?
    /// The readings this sheet has already stepped past in place, nearest last.
    private var officeEarlierReadings: [(url: URL, slideLabel: String?, sectionLabel: String?)] = []
    /** The office's own Display-settings (⚙) sheet — text size, backdrop. */
    var onOfficeDisplaySettings: (() -> Void)?
    // The floating bottom pill itself, built only when officeChrome is set —
    // see buildOfficeNavPill().
    private var officeNavPill: UIView?
    private var officeNavLabel: UILabel?
    private var officeBackButton: UIButton?
    private var officeNextButton: UIButton?

    /**
     * A held veil over the page while it loads.
     *
     * Owner: "for newsletters, can you do a loading screen like an office
     * loading screen for like two seconds while you're loading the page in the
     * background — so we don't see the page flashing in, we just see it loaded
     * once the loading screen fades out."
     *
     * A remote article paints in stages — background, then unstyled text, then
     * the web font, then images reflowing what you were already reading. The
     * veil holds that offstage and reveals a settled page, the same way the
     * office holds its opening versicle rather than showing a spinner.
     *
     * Two bounds, both necessary. A FLOOR, so a cached page doesn't flash the
     * veil for 80ms (a flicker is worse than no veil at all), and a CEILING, so
     * a page that never finishes — a hung request, a redirect chain — can't
     * leave someone staring at a blank field. Whichever the page beats, it is
     * revealed on.
     */
    // Both top-bar items, held so applyChrome can tint them together. They must
    // be the same KIND and the same COLOUR — see where they are built.
    private var doneItem: UIBarButtonItem?
    private var optionsItem: UIBarButtonItem?
    // officeChrome's close-X — a second right-bar item alongside optionsItem
    // (which doubles as the Display gear there), so applyChrome can tint it too.
    private var closeXItem: UIBarButtonItem?

    private let loadingVeil = UIView()
    private lazy var veilImage = UIImageView(image: snapshotVeilImage ?? UIImage(named: "Splash"))
    // Owner: "there needs to be a circle loading animation above the splash
    // too", then: "I want the loading animation circle that is before the
    // office slideshow." So not a UIActivityIndicatorView — that is iOS's
    // pinwheel and looks nothing like it. The office's held-breath screen
    // draws its own ring, and this is that ring rebuilt in CoreAnimation:
    //
    //   22×22, a 2pt stroke, sage at 25% all the way round with the top
    //   quarter at 75%, spinning once a second, sitting 44pt above the safe
    //   area rather than centred.
    //
    // Those numbers are copied from the office's own spinner (see the
    // held-breath veil in bcp-daily-office.tsx) — if that one is ever
    // restyled, this is the second place to change.
    private let veilSpinner = OfficeSpinnerView()
    private var veilShownAt: CFTimeInterval = 0
    private var veilDismissed = false
    /**
     * The floor is ONLY an anti-flicker guard, not a duration.
     *
     * Owner: "it should fade out once the page is loaded." It always was
     * load-driven — didFinish calls hideVeil — but a 0.84s floor meant a page
     * that arrived in 200ms still sat behind the leaf for another 600, which
     * reads as a timer rather than as waiting for the page. Cut to the smallest
     * value that still stops a sub-blink flash on a cached page, so what you
     * see now tracks the load.
     */
    private let veilMinSeconds: CFTimeInterval = 0.3
    private let veilMaxSeconds: TimeInterval = 5.0

    // Retained strongly here because UIViewController.transitioningDelegate
    // is a WEAK reference — without an owner the slide animation is dropped.
    // The nav controller retains this VC (its root), this VC retains the
    // delegate, so it lives as long as the browser is on screen.
    let slideDelegate = SlideTransitionDelegate()

    // Invoked (after the browser dismisses) when the user taps the bottom-bar
    // Journal button. The plugin wires this to fire a `phoebe:open-journal`
    // event into the app so the web layer can navigate to the journal.
    // Retained for the plugin's call signature only — nothing invokes it now
    // that the Journal button is gone (the journal page was removed from the
    // app, and no web listener for phoebe:open-journal ever existed).
    var onJournal: (() -> Void)?
    // Options → "Change format" / "Listen to the office". Both dismiss first,
    // then let the app route: the office intro chooser owns the formats and the
    // podcast player owns the audio, and neither belongs in a web view.
    var onChangeFormat: (() -> Void)?
    var onListen: (() -> Void)?
    /** Article-only: "Reader" in the top-right — dismiss, then hand the
     *  CURRENT url to the plugin's own SFSafariViewController reader-mode
     *  presenter (see BibleBrowserPlugin.presentReaderView). */
    var onOpenReaderView: ((URL) -> Void)?
    /// Set when an Options action is dismissing us, so viewDidDisappear knows
    /// this is a hand-off rather than the reader finishing.
    private var handingOff = false

    // Invoked once this view controller has actually left the screen, no
    // matter HOW it got dismissed (Done button, swipe-to-dismiss, or any
    // future path) — the plugin wires this to fire `phoebe:browserfinished`,
    // exactly mirroring onJournal above. Before this existed, NOTHING fired
    // that event for this browser at all (only the separate SFSafariViewController
    // reader-view path did, via its delegate's safariViewControllerDidFinish),
    // so openExternalThenMarkRead's "wait for the user to actually close it"
    // branch just hung forever for every CAC/FDD/regular link — markRead()
    // never ran. viewDidDisappear is the single, path-agnostic hook for "this
    // screen is gone now"; guarded with `dismissFired` since it's technically
    // allowed to be called more than once by UIKit in edge cases and this
    // must fire exactly once.
    /** Fires when the browser closes. (The 2026-09-04 scroll-tracking outcome
     *  it used to carry — words/progress/readToEnd — was removed 2026-09-05,
     *  owner: "take out the scrolling feature at all levels"; a read marks on
     *  close again.) */
    var onDismiss: (() -> Void)?
    /**
     * WHICH EXIT WAS TAKEN, for the pages that have two (owner, 2026-09-19, of
     * a track page: "Have it one the right, have a back button on the left to
     * take you to pick a different song" — Back returns to the catalogue and
     * logs nothing, Done logs and goes on to the closing prompt).
     *
     * When this is set the web is told; when it is not, a dismissal is what it
     * always was. eleanor-3b's AfterReaderRedirect reads `detail.action ===
     * "back"` and drops its hand-off; anything else counts as Done.
     */
    var onDismissAction: ((String?) -> Void)?
    private var dismissAction: String?
    private var dismissFired = false

    // The persistent store below is supposed to keep a site's "accept" choice,
    // but iOS tracking prevention clears the script/third-party storage these
    // sources (CAC, Bible.com, SSJE) park consent in, so the bar returns every
    // visit. This web view is OURS and the page is its top document, so we may
    // inject a stylesheet that hides the consent UI on every load — by known
    // CMP selector (Bible.com is TrustArc; OneTrust/CookieYes/Complianz/Cybot/
    // Osano/etc. are covered too) plus a constrained heuristic for the ones CAC
    // and SSJE inject at runtime — and release the scroll-lock some apply.
    private static let cookieHideJS = """
    (function () {
      var KNOWN = [
        '#onetrust-consent-sdk','#onetrust-banner-sdk',
        '.cky-consent-container','.cky-overlay',
        '#cookie-law-info-bar','#cookie-law-info-again',
        '.cc-window','.cc-banner',
        '#cookie-notice','.cookie-notice-container',
        '#cmplz-cookiebanner-container','.cmplz-cookiebanner',
        '#moove_gdpr_cookie_info_bar','.moove-gdpr-dom-on-top',
        '#hs-eu-cookie-confirmation',
        '[id^="sp_message_container"]',
        '#truste-consent-track','.truste_overlay','.truste_box_overlay','#consent_blackbar','.truste-banner',
        '.osano-cm-window','.osano-cm-dialog',
        '#usercentrics-root','.fc-consent-root',
        '#gdpr-cookie-message',
        '#CybotCookiebotDialog','#CybotCookiebotDialogBodyUnderlay',
        '#termly-code-snippet-support'
      ];
      var style = document.createElement('style');
      style.setAttribute('data-phoebe-cookie-hide','');
      style.textContent = KNOWN.join(',') + '{display:none !important;visibility:hidden !important;}'
                        + 'html,body{overflow:auto !important;}';
      (document.head || document.documentElement).appendChild(style);

      function unlock() {
        [document.documentElement, document.body].forEach(function (el) {
          if (el && el.style) { el.style.overflow = ''; el.style.position = ''; }
        });
      }
      function sweep() {
        var nodes = document.querySelectorAll('div,section,aside');
        for (var i = 0; i < nodes.length; i++) {
          var el = nodes[i];
          if (el.getAttribute('data-phoebe-swept')) continue;
          if (getComputedStyle(el).position !== 'fixed') continue;
          var txt = (el.textContent || '').toLowerCase();
          if (txt.length > 600 || !/cookie|consent|gdpr/.test(txt)) continue;
          if (!el.querySelector('button,a,[role="button"]')) continue;
          el.setAttribute('data-phoebe-swept','1');
          el.style.setProperty('display','none','important');
          unlock();
        }
      }
      var pending = false;
      function schedule() { if (pending) return; pending = true; setTimeout(function () { pending = false; try { sweep(); } catch (e) {} }, 200); }
      if (document.readyState !== 'loading') schedule();
      document.addEventListener('DOMContentLoaded', schedule);
      var obs = new MutationObserver(schedule);
      try { obs.observe(document.documentElement, { childList: true, subtree: true }); } catch (e) {}
      setTimeout(function () { obs.disconnect(); }, 30000);
    })();
    """

    /**
     * PHOEBE'S READER VIEW, AND WHO IT IS ON FOR: NO OUTSIDE PUBLISHER.
     *
     * Owner, 2026-12-22: "just got rid of the... reader views, but still kept
     * the content". Every publisher's page opens as its publisher built it:
     * their design, their name at the top, nothing hidden, nothing restyled.
     *
     * The code below stays because READER_ON_FOR, at the top of the script, is
     * how it comes back for one publisher at a time once that publisher has
     * said yes in writing. Put their domain in it ('ssje.org henrinouwen.org')
     * and that publisher's arm runs again, on iOS and Android both. That
     * string is the ONLY switch: isReaderPage reads it out of the script, so
     * the button, the ground and the stylesheet cannot disagree about it.
     *
     * Phoebe's own texts (withphoebe.app/texts/…) are not affected. They carry
     * the look themselves and never needed this script.
     *
     * Still true of any publisher it is turned on for: it restyles the page in
     * the reader's own browser and copies nothing, and the publisher's
     * copyright notice is never hidden.
     *
     * Injected at documentStart so the original never flashes, and gated on
     * hostname INSIDE the script because a WKUserScript can't be host-scoped
     * (and this config is shared with the background preloader).
     */
    private static let readerJS = """
    (function () {
      var h = (location.hostname || '').toLowerCase();
      /* The publishers who have said yes, by domain, separated by spaces.
         Empty: nobody. See the note above this script. */
      var READER_ON_FOR = '';
      var readerAllowed = false;
      READER_ON_FOR.split(' ').forEach(function (d) {
        if (d && (h === d || h.slice(-(d.length + 1)) === '.' + d)) readerAllowed = true;
      });
      if (!readerAllowed) return;
      var isOremus = (h === 'bible.oremus.org' || h.slice(-11) === '.oremus.org');
      /* THE VCS IS DELIBERATELY NOT HERE — owner: "we dont want
         reader on the visio divina … on the VCS comentary". Its exhibition
         layout puts the commentary beside the artwork it is about, and
         stripping that to text took away the thing the practice sends you
         there for. Same call as Grist, for the same reason. */
      /* SSJE's "Brother, Give Us A Word" — a daily word, a short reflection
         and the brother who wrote it, sitting inside a full WordPress page
         with a hero image, a subscribe form and a site footer. Owner: "a
         reader view for SSJE that just shows the word as a title and the
         reflection, and the monks name, but not the rest of the page." */
      var isSsje = (h === 'ssje.org' || h.slice(-9) === '.ssje.org');
      /* Henri Nouwen's daily meditation (Squarespace) and Forward Day by Day
         (an Ionic SPA). Owner asked for both "just like SSJE" — the date, the
         feast, the scripture, the reflection, Moving Forward and the diocese
         on FDD; the date, title and meditation on Nouwen. */
      var isNouwen = (h === 'henrinouwen.org' || h.slice(-16) === '.henrinouwen.org');
      var isFdd = (h === 'forwardmovement.org' || h.slice(-20) === '.forwardmovement.org');
      /* THE CALENDAR PAGE (a saint's collect and life) is the same host as
         Day by Day and shares its div.pray-container — so rules written for
         the saint's page landed on Day by Day too, and its 20px gutter
         stacked with article.fdd's own (owner, 2026-09-12: "the forward day
         by day margins got condensed"). The saint rules are scoped to this
         class, set here at document start, before the stylesheet matters. */
      var isSaint = isFdd && /\\/calendar\\//.test(location.pathname || '');
      if (isSaint && document.documentElement) { document.documentElement.className += ' phoebe-saint'; }
      /* THE COLLECT ALONE (owner, 2026-12-10: "When we show the lesser feasts
         prayers, limit the reader just to collect").
         A commemoration's page carries the name, the collect, then the life,
         then Forward Movement's permission notice. Reached from the PRAYER
         catalogue it is a prayer, and the life under it is a different thing
         to have come for; reached as the day's hagiography it is the life that
         is the point. Same page, two errands — so the caller says which, in
         the fragment, and only the catalogue's link carries this.
         The notice always stays: it is their permission the page rests on.
         A class and a stylesheet rule, nothing hidden element by element, so
         Standard hands the whole page back by itself. */
      if (isSaint && document.documentElement && /[#&]phoebe-collect\\b/.test(location.hash || '')) {
        document.documentElement.className += ' phoebe-collect-only';
      }
      /* THE LIFE ALONE — the other errand (owner, 2026-12-10: "on the feast
         days … don't show the collect before the quiz. Show just the life,
         then the quiz, then after the quiz is over, then show the collect
         itself just as a prayer"). The study week's saint day reads the life
         with this; its collect comes after the quiz, through phoebe-collect. */
      if (isSaint && document.documentElement && /[#&]phoebe-life\\b/.test(location.hash || '')) {
        document.documentElement.className += ' phoebe-life-only';
      }
      /* Sojourners' Verse and Voice — verse, voice and prayer of the day. */
      var isSojo = (h === 'sojo.net' || h.slice(-9) === '.sojo.net');
      /* Substack — any *.substack.com publication (owner, 2026-09-04: "a
         reader view for Substack … the title, the subtitle, the writer's
         name, then the text … headers retained, any pictures"). Custom-domain
         Substacks can't be told apart by hostname at document start, so they
         still open as the publisher built them. */
      /* OFF (owner, 2026-09-05: "let's just have Andrew's Version be without a
         reader view") — the arm stays for a later publication, but no host
         enters it. Its modal-hiding CSS was also what left Substack's pop-up
         SCRIM darkening the page on scroll with the panel itself hidden. */
      var isSubstack = false && (h === 'substack.com' || h.slice(-13) === '.substack.com');
      /* GRIST IS DELIBERATELY NOT HERE. Owner: "Grist i dont want a reader
         just make sure its light mode and the header is light", and "take out
         the top grist the daily text too" — the masthead line goes with it.
         It is journalism, not a devotional page: its own design (the
         masthead, the lead photograph, the serif headline) IS the thing worth
         reading, and a green wash over it made it look like something it is
         not. It opens with the ordinary light newsletter chrome instead,
         which is what openExternal's `reader: true` -> lightChrome already
         asks for. */
      /* The Living Church's "Sunday's Readings" (owner, 2026-09-15: "build
         this just like with the McGowan Comentaries", "lets try a reader
         view") — a weekly commentary on the coming Sunday's lessons, on
         WordPress with tagDiv's Newspaper theme. */
      var isTlc = (h === 'livingchurch.org' || h.slice(-17) === '.livingchurch.org');
      /* Taizé — Brother Matthew's daily prayer (owner, 2026-09-19: "create a
         new daily with the Taize daily prayer … like the SSJE reader" · "The
         reader would need to just show that days prayer"). The page carries
         several days' prayers, then live prayers, a letter, songs and more;
         the reader keeps ONLY today's card (taizePick). Scoped to the prayer
         page: the weekly Taizé meditation lives on the same host and keeps its
         own design. isReaderPage() in Swift scopes it the same way. */
      var isTaize = (h === 'taize.fr' || h.slice(-9) === '.taize.fr')
        && /prayer-and-reflection/.test(location.pathname || '');
      /* THE EPISCOPAL CHURCH'S WEEKLY PRAYERS FOR THE WORLD (owner,
         2026-12-10, holding up the Taizé reader: "We want the prayer page to
         look like this … especially how you need to be able to turn reader
         view off so its an actual reader"). Each week is a WordPress post
         holding three to six intercessions, each named by a paragraph that is
         entirely bold — the publisher's own convention, and the one the
         server parses these posts by (isBoldOnly in ecPage.ts). The prayer
         catalogue links to ONE of them and names it in the fragment
         (#phoebe-prayer=…); ecPick keeps that prayer and hides the week around
         it, the way taizePick keeps today's card.

         WHY THE PAGE AND NOT A SLIDE. These prayers are in Phoebe's database,
         so a slide was the easy answer and was what shipped first. But a slide
         has no Standard: there is nothing behind it to hand back. Reading them
         on the publisher's own page, dressed, is the only way the toggle means
         anything — and it is the same posture as every other reader here, that
         we never reproduce anyone's writing, only restyle the page the reader's
         own browser fetched.

         Scoped to the weekly-prayer posts: episcopalchurch.org is a whole
         site, and the reader has no business on the rest of it.
         isReaderPage() in Swift scopes it the same way. */
      var isEc = (h === 'episcopalchurch.org' || h.slice(-20) === '.episcopalchurch.org')
        && /witness-weekly-prayers/.test(location.pathname || '');
      /* THE COMING SUNDAY'S BIBLE STUDY, same site (owner, 2026-12-10: "The
         big picture and other things are not coming up in reader view" ·
         "yeah they need a different ui"). This Sunday's three study cards
         open the week's study at the movement they name
         (#phoebe-part=big|deeper|invitation); studyPick keeps that movement
         and hides the rest of the study, the way taizePick keeps today's
         card. isReaderPage() in Swift scopes it the same way. */
      var isEcStudy = (h === 'episcopalchurch.org' || h.slice(-20) === '.episcopalchurch.org')
        && /\\/bible_study\\/./.test(location.pathname || '');
      if (!isOremus && !isSsje && !isNouwen && !isFdd && !isSojo && !isSubstack && !isTlc && !isTaize && !isEc && !isEcStudy) return;

      /**
       * KEEP ONE BLOCK, HIDE ITS SIBLINGS — the technique three of these five
       * sites share, so it lives in one place with a selector each.
       *
       * All three are CMS pages (Beaver Builder, Squarespace, Ionic) whose
       * class names are generated per module and drift on the site's next
       * edit. Naming what to HIDE would rot; naming the single block worth
       * keeping does not, because that block is what the page is for.
       */
      /**
       * NOT Forward Day by Day. It is an Ionic SPA, and hiding siblings there
       * breaks it: ion-page / ion-router-outlet / ion-split-pane size
       * themselves through their own sibling structure, and the isolate
       * collapsed the entire app to zero height with half of it flipped to
       * visibility:hidden (measured). FDD is trimmed by stylesheet instead —
       * see the CSS arm. The failure modes decide it: a CSS selector that
       * misses leaves a strip of chrome on screen, while the isolate leaves a
       * blank page, and this is the one page here I cannot verify — its
       * `.ion-page-invisible` never clears in the automation pane, so it
       * measures 0x0 with the reader stylesheet REMOVED as well as applied.
       */
      var ISOLATE_TARGET = isSsje ? '.fl-post-feed-post'
                         : isNouwen ? '.blog-item-inner-wrapper'
                         : isSojo ? 'article.node-versevoice'
                         : isSubstack ? 'article.post'
                         : isTlc ? '.tdb_single_content'
                         : isTaize ? '.phoebe-taize-today'
                         : isEc ? 'article.news-article'
                         : isEcStudy ? 'article.single-entry'
                         : null;

      /**
       * The block the shared arm's TYPE rules may touch.
       *
       * That arm serves five hosts (SSJE, Nouwen, Sojourners, FDD, the
       * Cathedral) and several of its rules were written for one of them and
       * left bare — a `h3` sized for Nouwen's meditation title, a `p,li` set
       * for its body. Bare, they apply to all five, and the only reason the
       * Cathedral survived was a more specific selector winning by accident.
       * The h1 rule two hundred lines down is already scoped, with a comment
       * explaining that a bare one had set Grist's headline in Nouwen's date
       * style; this is the same lesson applied to the rules that were missed.
       *
       * FDD has no isolate target (fddTrim does its trimming instead), so its
       * own article stands in as the root.
       */
      var SCOPE = ISOLATE_TARGET || 'article.fdd';

      var ASSETS = 'https://withphoebe.app/reader/';
      var css = [
        /**
         * THE FACE, EMBEDDED. Owner: "that still doesnt look like space
         * grotest to me on SSJE" — and it wasn't, on any host.
         *
         * Registering the .ttf with CTFontManager at .process scope makes the
         * family available to THIS process. WKWebView renders its content in a
         * SEPARATE process, so the web view never saw it: the registration
         * succeeded and changed nothing, which is why the text kept coming
         * back as system sans however the rules were written.
         *
         * So the font travels with the stylesheet, as a data: URI. No network
         * request, nothing for an offline device or a slow host to fail at,
         * and — the reason the earlier @font-face was removed — nothing for a
         * cross-origin policy to refuse, because there is no origin involved.
         *
         * MEASURED, not assumed: of the hosts the reader serves, ssje.org,
         * henrinouwen.org, sojo.net and forwardmovement.org send NO
         * Content-Security-Policy at all. Only oremus (default-src 'self') and
         * CAC (default-src 'none') do, and those two refuse a data: font as
         * firmly as a remote one — they keep the system fallback, which is
         * stated here so nobody spends another evening on it.
         */
        '@font-face{font-family:"Space Grotesk";font-style:normal;font-weight:300 700;',
        'font-display:swap;src:url(data:font/woff2;base64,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) format("woff2");}',
        'html{-webkit-text-size-adjust:100%;}',
        /* The leaf, held under a heavy wash so scripture stays legible — the
           same treatment the practice decks use. Fixed so it doesn't scroll. */
        /* THE LINE BREAKS, FINALLY: oremus's bible.css sets `body{width:600px}`
           and, inside `@media only screen and (max-device-width:480px)`,
           `body{width:300px}` — a fixed 2003-era phone measure. EVERYTHING
           inherits it, so every line wrapped at 300px with a wide empty
           gutter, however many max-widths were cleared on .bible/.bibletext
           (measured on the live page at a 375px viewport: body 300px; with
           width:auto, 359px). Clearing max-width was never going to touch a
           `width`, and the container was never the thing holding the measure.
           This is the override the reader always needed. */
        'body{width:auto!important;max-width:none!important;',
        /* TRANSPARENT, so the leaf can show through from BEHIND.
           The leaf is painted natively now (see readerBackdrop) rather than by
           this stylesheet. It has to be: the hosts we read serve
           `Content-Security-Policy: default-src 'self'`, which covers img-src,
           so a background-image from withphoebe.app — or from a data: URI —
           is refused before it is fetched. That is why the page kept coming
           back flat green however the wash was weighted. Painting it under a
           transparent web view puts it out of the page's reach entirely, the
           same move that fixed the font. */
        'margin:0!important;padding:0!important;background:transparent!important;',
        'color:#F0EDE6!important;font-family:"Space Grotesk",ui-sans-serif,system-ui,sans-serif!important;}',
      ].concat(isOremus ? [
        /* oremus's own furniture. .copyright is deliberately NOT here. */
        '#dcheck,#h1screen,#overDiv,.quicklink,hr.quicklink,.visbuttons,.another,.credits,.adj,form{display:none!important;}',
        /* The reading. */
        /* FULL WIDTH (owner: "get rid of the line breaks so it goes full
           width") — no measure cap, just the side gutters. */
        /* THE GUTTER IS SET ONCE, ON THE OUTER BOX.
           Owner: "there is a little too much room on the left side of the
           reader." Both selectors used to take `padding:0 20px`, and on oremus
           .bibletext is nested INSIDE .bible — so every passage read inside
           40px of gutter a side, not 20. The inner box carries none now and
           the outer one sets the measure. */
        /* 20px, not 18 (owner, 2026-12-10: the reflections' margins should match
           the scripture's, "and other places where that might happen"). Every
           reader page now sets its text 20px from each edge — measured: oremus,
           Nouwen, SSJE, FDD, the saint pages, the Bible study. */
        '.bible{max-width:none;margin:0!important;padding:0 20px!important;background:transparent!important;}',
        '.bibletext{max-width:none;margin:0!important;padding:0!important;background:transparent!important;}',
        /* oremus's poetry indent — p.a1 is `margin-left:2em;text-indent:-1em`,
           a hanging indent built on a 2em gutter. Kept as a hanging indent
           (wrapped lines still tuck under the first) with the gutter closed
           up, so a psalm doesn't sit further right than the prose around it. */
        '.bibletext p.a1{margin-left:1em!important;text-indent:-1em!important;}',
        /* font-family is repeated HERE, not just on body: oremus sets Verdana
           on .bibletext itself, and an element's own rule beats an inherited
           one however important the ancestor's is. Caught in testing — the
           background and the tidy both landed while the type stayed Verdana. */
        '.bible,.bibletext,.bibletext *{font-family:"Space Grotesk",ui-sans-serif,system-ui,sans-serif!important;}',
        /* Scripture reads 2pt SMALLER again (owner, 2026-09-09: "decrease the
           size of text on oremus slides by 2pts … on the reader view, not the
           actual oremus page"). This is the oremus reader only — .bibletext is
           oremus's own class — so the +2pt of 2026-09-05 still stands for the
           other readers (Forward Day by Day, the Substack arm, VerseVoice).
           Verse numbers and chapter marks are sized in `em` against this rule,
           so they follow it down on their own. */
        '.bibletext{font-size:19px!important;line-height:1.72!important;color:#F0EDE6!important;}',
        /* Belt and braces on the descendants — the real constraint is on
           BODY (see the width:auto there). */
        '.bible p,.bible blockquote,.bibletext p,.bibletext blockquote,.bible h2,.bible div{width:auto!important;max-width:none!important;}',
        '.bibletext p{margin:0 0 1.15em!important;}',
        'h2.passageref,.copyright,.phoebe-reader-note{font-family:"Space Grotesk",ui-sans-serif,system-ui,sans-serif!important;}',
        'h2.passageref{max-width:none;margin:0!important;padding:14px 0 6px!important;',
        'font-size:13px!important;letter-spacing:.16em;text-transform:uppercase;color:rgba(200,212,192,0.75)!important;font-weight:600!important;}',
        /* "Study": the way back to the Bible study this passage was opened
           from (studyBack). Same pill as the study's "Passage", in the same
           20px gutter as the reading under it. */
        '.phoebe-study-back.phoebe-study-back{display:block!important;margin:0!important;padding:14px 20px 0!important;box-sizing:border-box;}',
        '.phoebe-study-back a.phoebe-study-pill{display:inline-block;font-family:"Space Grotesk",ui-sans-serif,system-ui,sans-serif!important;',
        'font-size:14px!important;font-weight:600;line-height:1!important;padding:9px 16px;border-radius:999px;',
        'background:rgba(46,107,64,0.45)!important;border:1px solid rgba(168,197,160,0.6);color:#F0EDE6!important;text-decoration:none!important;}',
        /* No horizontal padding of its own: these sit inside .bible, which
           owns the gutter, so 20px here stacked on top of it and set every
           section heading further right than the verses under it. */
        'h2.plus-S,h2.sectVis{max-width:none;margin:1.5em 0 0.5em!important;padding:0!important;',
        'font-size:15px!important;color:rgba(200,212,192,0.8)!important;font-weight:600!important;}',
        /* Verse numbers recede; they are wayfinding, not the text. */
        'sup.ww,sup.ii,span.cc,sup.vnumVis,span.vnumVis{color:rgba(143,175,150,0.72)!important;font-size:0.66em!important;font-weight:600!important;',
        'padding-right:2px;text-decoration:none!important;}',
        'span.cc{font-size:1.1em!important;}',
        'a,a:visited{color:#A8C5A0!important;}',
        'sup.fnote{color:rgba(143,175,150,0.5)!important;}',
        '.sc{font-variant:small-caps;}',
        /* KEPT, and legible: the NRSV notice. */
        '.copyright{max-width:none;margin:2em 0 0!important;padding:16px 20px!important;',
        'font-size:12px!important;line-height:1.6!important;color:rgba(200,212,192,0.62)!important;',
        'border-top:1px solid rgba(200,212,192,0.16);background:transparent!important;}',
      ] : isSsje ? [
        /* ---- SSJE, Brother Give Us A Word -------------------------------
           Measured on the live page, not guessed. Everything the owner asked
           to keep — the word, the reflection, the brother's name, and the
           link back to the full post — is inside ONE `.fl-post-feed-post`
           block. So the stylesheet doesn't enumerate what to hide (a Beaver
           Builder theme's classes are generated and would drift); the script
           keeps that block and hides its siblings all the way up. See
           isolate(). */
        /* NO solid ground here. The reader's backdrop — the leaf and its wash
           — is painted NATIVELY behind a transparent web view (see
           readerOwnsGround), so a page that fills its own body in green paints
           straight over it. What has to be cleared is the SITE's ground:
           SSJE's theme puts white on a wrapper, and clearing only the body
           left cream text on a white slab. So: wrappers transparent, body
           left to the shared head, and the leaf shows through. */
        'html,body{background:transparent!important;margin:0!important;padding:0!important;',
        'padding-top:calc(env(safe-area-inset-top) + 8px)!important;color:#F0EDE6!important;}',
        '.fl-page,.fl-page-content,.fl-row,.fl-row-content-wrap,.fl-row-content,',
        '.fl-col-group,.fl-col,.fl-col-content,.fl-module,.fl-module-content,',
        '.fl-post-feed,.fl-post-feed-post{background:transparent!important;border:none!important;',
        'box-shadow:none!important;margin:0!important;padding-left:0!important;padding-right:0!important;',
        'max-width:none!important;width:auto!important;}',
        '.fl-post-feed-post,.fl-post-feed-post *{background-color:transparent!important;}',
        /* THE GREY SLAB. Beaver Builder draws a row's background overlay as a
           PSEUDO-ELEMENT — `.fl-row-content-wrap:after`, position:absolute,
           inset 0, background rgba(255,255,255,0.7) — for any row with
           `fl-row-bg-overlay`. SSJE's word sits in one. Measured on the live
           page: 375x341px of 70% white lying over the reader's ground, which
           is exactly the grey block the owner kept seeing behind the word.
           Nothing else could have cleared it: a pseudo-element is out of reach
           of the isolate's inline styles, and the arm's background rules name
           the element, not its ::after. */
        '.fl-row-content-wrap:after,.fl-row-content-wrap:before{',
        'background:none!important;content:none!important;display:none!important;}',
        /* The word, as the title it is. */
        'h2.fl-post-feed-title{font-family:"Space Grotesk",ui-sans-serif,system-ui,sans-serif!important;',
        'font-size:32px!important;line-height:1.15!important;font-weight:700!important;',
        /* Down off the masthead, and in the same gutter as the text
           (owner: "bring the title down and with left padding"). */
        'margin:18px 0 16px!important;padding:0 20px!important;color:#F0EDE6!important;}',
        'h2.fl-post-feed-title a{color:#F0EDE6!important;text-decoration:none!important;}',
        /* The reflection. */
        /* 20px, the gutter every reader page shares (was 12). */
        '.fl-post-feed-content{padding:0 20px!important;}',
        '.fl-post-feed-content,.fl-post-feed-content *{font-family:"Space Grotesk",ui-sans-serif,system-ui,sans-serif!important;}',
        '.fl-post-feed-content p{font-size:20px!important;line-height:1.72!important;',
        'color:#F0EDE6!important;margin:0 0 1.15em!important;}',
        /* The brother who wrote it, and the way back to the full post — the
           last paragraph of the block, set quieter and to the right, the way
           the page itself sets them. */
        '.fl-post-feed-content p:last-of-type{text-align:right!important;font-size:14px!important;',
        'line-height:1.6!important;color:rgba(200,212,192,0.72)!important;}',
        'a,a:visited{color:#A8C5A0!important;}',
      ] : isSubstack ? [
        /* ---- Substack ----------------------------------------------------
           The post is ONE `article.post` (isolated; the site chrome, nav and
           footer are its siblings and go). Inside it the header is rebuilt
           by substackHead() — title, subtitle, author — because Substack's
           own header carries like/share/subscribe furniture in generated
           pencraft classes; the body `.body.markup` is kept as written, with
           its headings and images. Measured on abmcg.substack.com. */
        'html,body{background:transparent!important;margin:0!important;padding:0!important;',
        'padding-top:calc(env(safe-area-inset-top) + 8px)!important;color:#F0EDE6!important;}',
        'article.post,article.post .available-content,article.post .body.markup,.single-post-section,.single-post{',
        'background:transparent!important;max-width:none!important;width:auto!important;margin:0!important;padding:0!important;border:none!important;box-shadow:none!important;}',
        'article.post .post-header,article.post .post-ufi,article.post .post-footer,article.post .comments-section,',
        'article.post .subscription-widget-wrap,article.post .captioned-button-wrap,article.post .button-wrapper,',
        'article.post .image-link-expand,article.post [aria-label="Post UFI"],article.post .paywall,',
        'article.post .footer,article.post .publication-footer,article.post .embedded-publication-wrap,',
        'article.post .share-dialog,article.post .post-end-cta-full{display:none!important;}',
        /* The subscribe blocks Substack drops INSIDE the body — a
           SubscribeWidget (email field + button), its ButtonCreateButton
           embeds, and any form (owner, 2026-09-04: "take out the Substack
           subscribe fields"). */
        'article.post .subscribe-widget,article.post [data-component-name="SubscribeWidget"],',
        'article.post [data-component-name="ButtonCreateButton"],article.post .subscribe-btn,',
        'article.post form,article.post .subscription-widget,article.post .subscribe-footer{display:none!important;}',
        /* Substack's pop-up panels — the subscribe / sign-in modals it raises
           on scroll or after a delay, appended to <body> long after the
           isolate ran (owner: "prevent the pop of panels from Substack"). */
        '.modal,.modal-container,[role="dialog"],[data-testid*="modal"],div[class*="modal"],div[class*="Modal"],',
        '.tw-fixed,body > div.fixed,.subscribe-dialog,.paywall-modal{display:none!important;}',
        'html,body{overflow:auto!important;position:static!important;}',
        /* Our head: title, subtitle, the writer. */
        '.phoebe-substack-head{display:block!important;padding:18px 12px 6px!important;}',
        '.phoebe-substack-head h1{font-family:"Space Grotesk",ui-sans-serif,system-ui,sans-serif!important;',
        'font-size:34px!important;line-height:1.15!important;font-weight:700!important;color:#F0EDE6!important;margin:0 0 10px!important;}',
        '.phoebe-substack-head .phoebe-sub{font-family:"Space Grotesk",ui-sans-serif,system-ui,sans-serif!important;',
        'font-size:22px!important;line-height:1.45!important;color:rgba(200,212,192,0.82)!important;margin:0 0 10px!important;}',
        '.phoebe-substack-head .phoebe-by{font-family:"Space Grotesk",ui-sans-serif,system-ui,sans-serif!important;',
        'font-size:16px!important;letter-spacing:0.02em!important;color:#A8C5A0!important;margin:0 0 6px!important;}',
        /* The text, with its own headings. */
        'article.post .body.markup{padding:0 12px 24px!important;}',
        'article.post .body.markup,article.post .body.markup *{font-family:"Space Grotesk",ui-sans-serif,system-ui,sans-serif!important;}',
        'article.post .body.markup h1,article.post .body.markup h2{font-size:28px!important;line-height:1.2!important;font-weight:700!important;color:#F0EDE6!important;margin:1.4em 0 0.5em!important;}',
        'article.post .body.markup h3{font-size:25px!important;line-height:1.25!important;font-weight:700!important;color:#F0EDE6!important;margin:1.3em 0 0.45em!important;}',
        'article.post .body.markup h4,article.post .body.markup h5,article.post .body.markup h6{font-size:22px!important;font-weight:700!important;color:#F0EDE6!important;margin:1.2em 0 0.4em!important;}',
        'article.post .body.markup p,article.post .body.markup li{font-size:22px!important;line-height:1.7!important;color:#F0EDE6!important;margin:0 0 1.15em!important;}',
        'article.post .body.markup blockquote{border-left:3px solid rgba(168,197,160,0.5)!important;margin:0 0 1.15em!important;padding:0 0 0 14px!important;color:rgba(200,212,192,0.85)!important;}',
        'article.post .body.markup hr{border:none!important;border-top:1px solid rgba(200,212,192,0.18)!important;margin:1.4em 0!important;}',
        /* Pictures stay. */
        /* FULL WIDTH (owner): the picture bleeds past the 20px text gutter to the screen edges. */
        'article.post .body.markup img{display:block!important;width:calc(100% + 40px)!important;max-width:none!important;height:auto!important;border-radius:0!important;margin:14px -20px!important;}',
        'article.post .captioned-image-container img,article.post figure img{width:calc(100% + 40px)!important;max-width:none!important;margin:0 -20px!important;}',
        'article.post .captioned-image-container,article.post .captioned-image-container *{background:transparent!important;}',
        'article.post .captioned-image-container,article.post figure{margin:14px 0 1.15em!important;padding:0!important;max-width:none!important;}',
        'article.post figcaption{font-size:13px!important;line-height:1.5!important;color:rgba(200,212,192,0.62)!important;text-align:center!important;}',
        'a,a:visited{color:#A8C5A0!important;}',
      ] : isTlc ? [
        /* ---- The Living Church · Sunday's Readings ------------------------
           The commentary is ONE `.tdb_single_content` block (isolated: the
           site header, the sidebar column, the share row, related posts and
           the footer are its siblings on the walk up, and go). Its title and
           byline are separate tagDiv blocks BESIDE it, hidden with the rest,
           so tlcHead() rebuilds them above the text — the Substack treatment.
           Kept as written: the lessons it is on, the picture and its caption,
           the commentary, "Look It Up" and "Think About It". Measured on
           livingchurch.org at 375px. */
        'html,body{background:transparent!important;margin:0!important;padding:0!important;',
        'padding-top:calc(env(safe-area-inset-top) + 8px)!important;color:#F0EDE6!important;}',
        /* Popup Maker locks the page from <html> while a panel is up. */
        'html,body{overflow:auto!important;position:static!important;}',
        /* THE SPINE BY ITS MARK, NOT ITS CLASSES. tagDiv's rows and columns
           carry generated ids (tdi_66, tdi_69) that change with the template,
           and between them they add a 1200px measure, floats, side gutters
           and top padding. isolate() marks every ancestor it clears, so this
           flattens the mark — in this arm, so on this host only. */
        '[data-phoebe-cleared]{float:none!important;width:auto!important;max-width:none!important;min-width:0!important;',
        'margin-left:0!important;margin-right:0!important;padding-left:0!important;padding-right:0!important;}',
        '[data-phoebe-cleared]:not(body){margin-top:0!important;padding-top:0!important;}',
        '.tdb_single_content,.tdb_single_content .tdb-block-inner{background:transparent!important;border:none!important;box-shadow:none!important;margin:0!important;}',
        /* The publisher's furniture inside the kept block: the "Listen to this
           article" player, the author box (portrait, bio, links), ad slots. */
        '.tdb_single_content .beyondwords-player,.tdb_single_content .m-a-box,.tdb_single_content .molongui-clearfix,',
        '.tdb_single_content .g-single,.tdb_single_content [class*="adrotate"],.tdb_single_content .tdb-block-inner p:empty{display:none!important;}',
        /* Our head: title, the writer.
           EVERY TYPE RULE FROM HERE NAMES ITS CLASS TWICE. tagDiv writes each
           block's type in a <style> inside the block itself —
           `.tdi_78 .tdb-block-inner > p{font-family:Rufina!important}`, and
           `.tdi_78 h1` and `.tdi_78 figcaption` the same — and that sheet
           comes after ours, so at equal specificity it won: the first build
           set the title and the commentary in the site's serif at its 16px
           (measured). The doubled class outranks the generated one without
           naming it. readerTextRules carries the same doubling under
           `html body`, so the aA still outranks these. */
        '.phoebe-tlc-head{display:block!important;padding:18px 20px 6px!important;}',
        '.phoebe-tlc-head.phoebe-tlc-head h1{font-family:"Space Grotesk",ui-sans-serif,system-ui,sans-serif!important;',
        'font-size:34px!important;line-height:1.15!important;font-weight:700!important;color:#F0EDE6!important;margin:0 0 10px!important;}',
        '.phoebe-tlc-head.phoebe-tlc-head .phoebe-by{font-family:"Space Grotesk",ui-sans-serif,system-ui,sans-serif!important;',
        'font-size:16px!important;letter-spacing:0.02em!important;color:#A8C5A0!important;margin:0 0 6px!important;}',
        /* The text. */
        '.tdb_single_content .tdb-block-inner{padding:0 20px 24px!important;}',
        '.tdb_single_content.tdb_single_content .tdb-block-inner,.tdb_single_content.tdb_single_content .tdb-block-inner *{font-family:"Space Grotesk",ui-sans-serif,system-ui,sans-serif!important;}',
        '.tdb_single_content.tdb_single_content .tdb-block-inner h2,.tdb_single_content.tdb_single_content .tdb-block-inner h3,.tdb_single_content.tdb_single_content .tdb-block-inner h4{font-size:25px!important;line-height:1.25!important;font-weight:700!important;color:#F0EDE6!important;margin:1.3em 0 0.45em!important;}',
        '.tdb_single_content.tdb_single_content .tdb-block-inner p,.tdb_single_content.tdb_single_content .tdb-block-inner li{font-size:22px!important;line-height:1.7!important;color:#F0EDE6!important;margin:0 0 1.15em!important;}',
        '.tdb_single_content.tdb_single_content .tdb-block-inner blockquote{border-left:3px solid rgba(168,197,160,0.5)!important;margin:0 0 1.15em!important;padding:0 0 0 14px!important;color:rgba(200,212,192,0.85)!important;}',
        /* The picture stays, full width, with its caption. WordPress writes the
           figure's width inline (the image's own 1987px), which ran the page
           off the side. A tap would open tagDiv's lightbox — a new <body>
           child the isolate hides at once — so the picture takes no taps. */
        '.tdb_single_content figure{width:auto!important;max-width:none!important;margin:14px -20px 1.15em!important;padding:0!important;background:transparent!important;}',
        '.tdb_single_content figure a{pointer-events:none!important;}',
        '.tdb_single_content img{display:block!important;width:100%!important;max-width:none!important;height:auto!important;border-radius:0!important;margin:0!important;}',
        '.tdb_single_content.tdb_single_content figcaption{font-size:13px!important;line-height:1.5!important;color:rgba(200,212,192,0.62)!important;text-align:center!important;padding:6px 20px 0!important;margin:0!important;}',
        /* The source note, in the text's 20px gutter rather than the shared
           12px, and in our face: the block's own rule sets Rufina on itself,
           and the note inherits from the block. */
        '.tdb_single_content.tdb_single_content .phoebe-reader-note{padding:10px 20px 40px!important;font-family:"Space Grotesk",ui-sans-serif,system-ui,sans-serif!important;}',
        'a,a:visited{color:#A8C5A0!important;}',
      ] : isTaize ? [
        /* ---- Taizé · Brother Matthew's daily prayer ----------------------
           Measured on taize.fr/en/prayer-and-reflection: each day is a card in
           the #daily-prayers-of-brother-matthew grid — a row of two
           decorative quote marks, the prayer as plain text, and the date on an
           orange bar at the FOOT. taizePick() marks today's card and its
           parts; the isolate keeps that card and hides every other day and
           section. In the reader the date moves up to an eyebrow above the
           prayer, the quote marks go, and the prayer is set in the reader's
           type at the reader's size. The text itself is the publisher's page,
           shown as they serve it — nothing is copied into Phoebe. */
        'html,body{background:transparent!important;margin:0!important;padding:0!important;',
        'padding-top:calc(env(safe-area-inset-top) + 8px)!important;color:#F0EDE6!important;}',
        /* The spine the isolate clears: the site's container, its section
           margins, and a grid that is three columns wide on a tablet. */
        '[data-phoebe-cleared]{float:none!important;width:auto!important;max-width:none!important;min-width:0!important;',
        'margin-left:0!important;margin-right:0!important;padding-left:0!important;padding-right:0!important;background:transparent!important;}',
        '[data-phoebe-cleared]:not(body){display:block!important;margin-top:0!important;margin-bottom:0!important;padding-top:0!important;padding-bottom:0!important;}',
        /* Class named twice: isolate() marks the kept card itself as cleared,
           and the flattening rule above (display:block, no padding) would
           otherwise win — the date then fell BELOW the prayer. */
        '.phoebe-taize-today.phoebe-taize-today{display:flex!important;flex-direction:column!important;background:transparent!important;border:none!important;',
        'box-shadow:none!important;border-radius:0!important;margin:0!important;padding:0 20px 24px!important;transform:none!important;transition:none!important;}',
        '.phoebe-taize-marks{display:none!important;}',
        /* Class named twice: the site's utility classes (bg-orange-300, p-4,
           font-bold) sit on the same element. */
        '.phoebe-taize-date.phoebe-taize-date{order:-1!important;background:transparent!important;margin:0!important;padding:18px 0 12px!important;',
        'font-family:"Space Grotesk",ui-sans-serif,system-ui,sans-serif!important;font-size:13px!important;letter-spacing:.16em!important;',
        'text-transform:uppercase!important;font-weight:600!important;color:#A8C5A0!important;',
        'justify-content:flex-start!important;text-align:left!important;}',
        /* The carousel's own arrows, and the site's type on the span the date
        moved into: the bar has to read as the quiet eyebrow it always was. */
        '.phoebe-taize-date button{display:none!important;}',
        '.phoebe-taize-date *{background:transparent!important;margin:0!important;padding:0!important;font:inherit!important;',
        'color:inherit!important;letter-spacing:inherit!important;text-transform:inherit!important;text-align:left!important;',
        'white-space:normal!important;overflow:visible!important;text-overflow:clip!important;flex:none!important;}',
        /* Ours, under a hairline — see taizeAbout(). It rides the shared note
           rules below for its type, so it can never be read as the prayer. */
        '.phoebe-taize-about{border-top:1px solid rgba(168,197,160,0.22)!important;padding-top:14px!important;margin-top:16px!important;}',
        '.phoebe-taize-text.phoebe-taize-text,.phoebe-taize-text.phoebe-taize-text *{margin:0!important;padding:0!important;',
        'font-family:"Space Grotesk",ui-sans-serif,system-ui,sans-serif!important;font-size:22px!important;line-height:1.7!important;',
        'font-weight:400!important;color:#F0EDE6!important;}',
        'a,a:visited{color:#A8C5A0!important;}',
      ] : isEcStudy ? [
        /* ---- The Episcopal Church · the coming Sunday's Bible study -------
           Measured on episcopalchurch.org/bible_study posts (Kadence on
           WordPress): article.single-entry holds .entry-header (the study's
           title) and .entry-content, a flat run of paragraphs in which each
           movement opens with a marker line, "BIG PICTURE | <15 MINS".
           studyPick() keeps the movement asked for; its marker becomes the
           heading through ::before, so Standard shows the marker as printed.
           Nothing is copied into Phoebe. */
        'html,body{background:transparent!important;margin:0!important;padding:0!important;',
        'padding-top:calc(env(safe-area-inset-top) + 8px)!important;color:#F0EDE6!important;}',
        '[data-phoebe-cleared]{float:none!important;width:auto!important;max-width:none!important;min-width:0!important;',
        'margin-left:0!important;margin-right:0!important;padding-left:0!important;padding-right:0!important;background:transparent!important;',
        'box-shadow:none!important;border:none!important;border-radius:0!important;}',
        '[data-phoebe-cleared]:not(body){display:block!important;margin-top:0!important;margin-bottom:0!important;padding-top:0!important;padding-bottom:0!important;}',
        'article.single-entry,article.single-entry *{background-color:transparent!important;}',
        'article.single-entry{max-width:none!important;width:auto!important;margin:0!important;padding:0 20px 24px!important;',
        'box-shadow:none!important;border:none!important;}',
        /* LESS MARGIN (owner, 2026-12-10: "have the margins be less on the
           reader"). The theme's containers around the article added their own
           side gutters on top of the article's 20px; isolate() marks each one
           it clears, so flatten those, as the Living Church arm does. */
        '[data-phoebe-cleared]{width:auto!important;max-width:none!important;margin-left:0!important;margin-right:0!important;',
        'padding-left:0!important;padding-right:0!important;}',
        /* THE SCRIPTURE'S GUTTER, EXACTLY (owner, 2026-12-10: "The margins
           on the reflections are still not matching the margins on the
           scripture"). The passage before it is set 20px a side; so is this.
           The extra width came from INSIDE the article: Kadence wraps the
           header and content in .entry-content-wrap with its own ~2rem
           padding, which nothing above reached. Zero it; the article's 20px
           is the one margin. Specific enough to beat the cleared-ancestor
           rule when the article is itself one of them. */
        'html body article.single-entry.single-entry{padding-left:20px!important;padding-right:20px!important;}',
        'html body article.single-entry .entry-content-wrap.entry-content-wrap{padding:0!important;margin:0!important;}',
        '.single-entry .entry-meta,.single-entry .entry-taxonomies,.single-entry .entry-footer,.single-entry .post-thumbnail,',
        '.single-entry .wp-block-image,.single-entry .wp-block-file,.kt_simple_share_container{display:none!important;}',
        /* The study's own title, as the eyebrow over the movement. */
        '.single-entry .entry-header{margin:0!important;padding:0!important;border:none!important;}',
        '.single-entry .entry-title.entry-title{font-family:"Space Grotesk",ui-sans-serif,system-ui,sans-serif!important;',
        'font-size:13px!important;letter-spacing:.16em!important;text-transform:uppercase!important;font-weight:600!important;',
        'line-height:1.5!important;color:#A8C5A0!important;margin:0!important;padding:18px 0 14px!important;text-align:left!important;}',
        /* THE PASSAGE ROW AND ITS PILL (owner, 2026-12-12: "have a row that
           lists the passage we're talking about … put a pill at the top that
           says passage, and that would open the passage in the reader view").
           Drawn by studyPassage() between the title and the movement, inside
           the article, so the article's 20px is its only margin — the same
           gutter as the title above it and the text below. The pill sits
           right; a long reference wraps on the left rather than pushing it
           off the edge. */
        '.single-entry .phoebe-study-passage.phoebe-study-passage{display:flex!important;align-items:center;justify-content:space-between;gap:14px;',
        'margin:0!important;padding:0 0 18px!important;box-sizing:border-box;}',
        '.single-entry .phoebe-study-passage .phoebe-study-ref{flex:1 1 auto;min-width:0;',
        'font-family:"Space Grotesk",ui-sans-serif,system-ui,sans-serif!important;font-size:19px!important;line-height:1.35!important;font-weight:500;color:#F0EDE6!important;}',
        '.single-entry .phoebe-study-passage a.phoebe-study-pill{flex:none;display:inline-block;',
        'font-family:"Space Grotesk",ui-sans-serif,system-ui,sans-serif!important;font-size:14px!important;font-weight:600;line-height:1!important;',
        'padding:9px 16px;border-radius:999px;background:rgba(46,107,64,0.45)!important;border:1px solid rgba(168,197,160,0.6);',
        'color:#F0EDE6!important;text-decoration:none!important;}',
        '.single-entry .entry-content{margin:0!important;padding:0!important;}',
        '.single-entry .entry-content p,.single-entry .entry-content li{font-family:"Space Grotesk",ui-sans-serif,system-ui,sans-serif!important;',
        'font-size:22px!important;line-height:1.7!important;color:#F0EDE6!important;margin:0 0 1.15em!important;}',
        '.single-entry .entry-content ul,.single-entry .entry-content ol{margin:0 0 1.15em!important;padding-left:1.1em!important;}',
        '.single-entry .entry-content strong,.single-entry .entry-content b{color:#F0EDE6!important;}',
        /* The movement's name. The marker's own words ("BIG PICTURE | <15
           MINS") are zeroed and the name drawn from data-phoebe-title, so the
           page itself is never rewritten. */
        /* Scoped past `.single-entry .entry-content p` above and the aA's
           mirrored rule (two ancestors deeper), which both set a size. */
        '.single-entry .entry-content p.phoebe-study-head.phoebe-study-head{font-size:0!important;line-height:0!important;margin:0 0 16px!important;padding:0!important;}',
        '.single-entry .entry-content p.phoebe-study-head.phoebe-study-head *{font-size:0!important;}',
        '.single-entry .entry-content p.phoebe-study-head.phoebe-study-head::before{content:attr(data-phoebe-title);display:block;',
        'font-family:"Space Grotesk",ui-sans-serif,system-ui,sans-serif;font-size:25px;line-height:1.25;font-weight:700;color:#F0EDE6;}',
        'a,a:visited{color:#A8C5A0!important;}',
      ] : isEc ? [
        /* ---- The Episcopal Church · the week's prayers for the world -----
           Measured on episcopalchurch.org's weekly-prayer posts (Kadence on
           WordPress): article.news-article holds a header — the week's title
           and its date — and .news-article-body, which opens with a psalm, a
           standing note, share buttons and a PDF, and then runs the week's
           three to six prayers, each named by a bold paragraph.

           In the reader the week's title becomes the eyebrow (it already says
           the date, so the date line goes), the prayer's name is the heading,
           and the prayer is set in the reader's type at the reader's size.
           ecPick() hides the other prayers and the furniture around them. The
           text is the publisher's page, shown as they serve it — nothing is
           copied into Phoebe. */
        'html,body{background:transparent!important;margin:0!important;padding:0!important;',
        'padding-top:calc(env(safe-area-inset-top) + 8px)!important;color:#F0EDE6!important;}',
        /* The spine the isolate clears: Kadence's site container and its
           boxed-content card, which paints white and casts a shadow. */
        '[data-phoebe-cleared]{float:none!important;width:auto!important;max-width:none!important;min-width:0!important;',
        'margin-left:0!important;margin-right:0!important;padding-left:0!important;padding-right:0!important;background:transparent!important;',
        'box-shadow:none!important;border:none!important;border-radius:0!important;}',
        '[data-phoebe-cleared]:not(body){display:block!important;margin-top:0!important;margin-bottom:0!important;padding-top:0!important;padding-bottom:0!important;}',
        'article.news-article,article.news-article *{background-color:transparent!important;}',
        'article.news-article{max-width:none!important;width:auto!important;margin:0!important;padding:0 20px 24px!important;',
        'box-shadow:none!important;border:none!important;}',
        /* STYLESHEET, NOT SCRIPT, for the furniture that is furniture on every
           week — Standard puts it back by turning one media attribute off,
           with nothing to restore element by element. */
        '.kt_simple_share_container,.wp-block-file,.news-article-date,',
        '.news-article-tags,.news-article-adjacent{display:none!important;}',
        /* The week's own title, as the eyebrow over the prayer. It reads
           "Public Witness Weekly Prayers – December 4", which is the date
           line too — so the date paragraph above goes. */
        '.news-article-header{margin:0!important;padding:0!important;border:none!important;}',
        '.news-article-title.news-article-title{font-family:"Space Grotesk",ui-sans-serif,system-ui,sans-serif!important;',
        'font-size:13px!important;letter-spacing:.16em!important;text-transform:uppercase!important;font-weight:600!important;',
        'line-height:1.5!important;color:#A8C5A0!important;margin:0!important;padding:18px 0 14px!important;text-align:left!important;}',
        '.news-article-body{margin:0!important;padding:0!important;}',
        /* THE WHOLE WEEK, for the few posts that name no prayer (see ecPick's
           fallback). Without this they kept WordPress's serif at the site's
           size on the reader's ground — half-dressed, which is the one
           result worse than either view. The picked prayer's own rules below
           name their class twice and win. */
        '.news-article-body p,.news-article-body li{font-family:"Space Grotesk",ui-sans-serif,system-ui,sans-serif!important;',
        'font-size:22px!important;line-height:1.7!important;color:#F0EDE6!important;margin:0 0 1.15em!important;}',
        '.news-article-body p strong,.news-article-body p b{color:#F0EDE6!important;}',
        '.news-article-body blockquote{border-left:3px solid rgba(168,197,160,0.5)!important;',
        'margin:0 0 1.15em!important;padding:0 0 0 14px!important;}',
        /* The prayer's name, and the prayer. Class named twice so the aA's
           mirrored rule (readerTextRules) still outranks it. */
        '.phoebe-ec-title.phoebe-ec-title,.phoebe-ec-title.phoebe-ec-title *{font-family:"Space Grotesk",ui-sans-serif,system-ui,sans-serif!important;',
        'font-size:25px!important;line-height:1.25!important;font-weight:700!important;color:#F0EDE6!important;}',
        '.phoebe-ec-title.phoebe-ec-title{margin:0 0 0.5em!important;padding:0!important;}',
        '.phoebe-ec-text.phoebe-ec-text,.phoebe-ec-text.phoebe-ec-text *{margin:0!important;padding:0!important;',
        'font-family:"Space Grotesk",ui-sans-serif,system-ui,sans-serif!important;font-size:22px!important;line-height:1.7!important;',
        'font-weight:400!important;color:#F0EDE6!important;}',
        '.phoebe-ec-text.phoebe-ec-text{margin:0 0 1.15em!important;}',
        /* Ours, under a hairline — see ecAbout(). It rides the shared note
           rules below for its type, so it can never be read as a prayer. */
        '.phoebe-ec-about{border-top:1px solid rgba(168,197,160,0.22)!important;padding-top:14px!important;margin-top:16px!important;}',
        'a,a:visited{color:#A8C5A0!important;}',
      ] : [
        /* ---- Henri Nouwen · Forward Day by Day ---------------------------
           Both are isolated to one block (see ISOLATE_TARGET), so there is
           almost nothing to hide here — only the ground to lay and the type
           to set. Measured on both live pages.

           NOUWEN keeps the date (h1), the title (h3) and the meditation.
           FDD keeps, in the page's own order, the date and feast (h1), the
           scripture, the reflection ending in MOVING FORWARD, and the diocese
           — the owner's list exactly, "and then just leave everything else
           off". The day's office citations trail after the diocese and are
           dropped by the script. */
        /* Transparent, not green — the leaf is painted natively behind the web
           view and a solid body hides it. See the SSJE arm for the full note. */
        'html,body{background:transparent!important;margin:0!important;padding:0!important;',
        'padding-top:calc(env(safe-area-inset-top) + 8px)!important;color:#F0EDE6!important;}',
        /* Squarespace and Ionic both paint their own grounds several layers
           deep; the isolate clears the surviving spine, this clears the rest. */
        '.blog-item-inner-wrapper *,article.fdd *,article.node-versevoice *{background-color:transparent!important;}',
        '.blog-item-inner-wrapper,article.fdd,article.node-versevoice{background:transparent!important;',
        'max-width:none!important;width:auto!important;margin:0!important;padding:0 20px!important;}',
        /* NOUWEN'S GUTTER = THE SCRIPTURE'S (owner, 2026-12-10: "edit the henri
           nowen devotional margins"). Measured on the live page at 390px: the
           text sat 35px in — Squarespace's article.h-entry pads 23.4px a side
           OUTSIDE the wrapper, on top of the 12px above. The article carries
           none now and the wrapper sets 20px, the same as the study and the
           saint pages (oremus's .bible is 18px). FDD and Sojourners set their
           own gutters further down and are unaffected. */
        'article.h-entry.entry:not(.fdd){padding-left:0!important;padding-right:0!important;margin-left:0!important;margin-right:0!important;max-width:none!important;}',
        /* SOJOURNERS keeps a newsletter signup INSIDE the block worth keeping,
           so the isolate can't reach it — measured: the kept article opens
           with a first-name field, an e-mail field and a fifty-state dropdown
           before a word of the verse. It goes here instead. */
        /* FDD has no isolate (see ISOLATE_TARGET), so its chrome is named
           here. Ionic's own furniture, and nothing that carries the day. */
        'ion-menu,ion-header,ion-footer,ion-toolbar,ion-tab-bar,ion-buttons,',
        'ion-title,ion-searchbar,ion-fab{display:none!important;}',
        'ion-content{--background:#0A1A10!important;}',
        /* JUSTIFIED, which is what tore the text into rivers on a phone —
           measured on the live page: `article.fdd` and its paragraphs both
           compute text-align:justify. At this measure justification opens
           word gaps wide enough to read as a layout fault, which is what the
           owner's screenshot showed. */
        'article.fdd,article.fdd *{text-align:left!important;}',
        /* Ionic sizes through its own custom elements, none of which a plain
           width rule reaches — so name them. The 20px gutter below is then
           the ONLY inset, rather than stacking on ion-content's 16px. */
        'ion-content{--padding-start:0!important;--padding-end:0!important;}',
        /* DISPLAY, not just width — this is what the narrow column was.
           Ionic's custom elements (ion-app, app-root, ion-split-pane …) have
           no default styling of their own, so with Ionic's stylesheet absent
           they compute as display:inline. An inline box SHRINK-WRAPS whatever
           its width says, so `width:auto` on them did nothing at all and the
           article kept collapsing to about 45% of the screen with a wide empty
           gutter — the owner's first screenshot. Measured on the live page:
           ION-APP, ION-SPLIT-PANE, APP-MENU and APP-ROOT all compute inline.
           The outermost of them were also missing from this list, so even a
           correct rule would not have reached the ones that mattered. */
        'ion-app,app-root,app-menu,ion-split-pane,.split-pane-main,.ion-page,.ion-padding,',
        'ion-content,ion-router-outlet,app-fdd,app-ldf-wrapper,',
        'main,.pray-container,article.fdd,article.fdd > *{display:block!important;',
        'width:auto!important;',
        'max-width:none!important;min-width:0!important;float:none!important;',
        'columns:auto!important;column-count:auto!important;}',
        /* Ionic hides a page until it routes; in a plain web view that class
           can sit there forever, leaving the reader blank. */
        '.ion-page-invisible{opacity:1!important;visibility:visible!important;}',
        /* AND UNDO IONIC'S SIZING MODEL, which is the rest of the narrow
           column. `.ion-page` is `position:absolute` with `contain:layout size
           style`; `contain:size` means the box is sized WITHOUT reference to
           its contents, and ion-split-pane reserves a side column when it
           believes the viewport is wide. Together they left the article laid
           out in a fraction of the screen with the reader's own green showing
           through beside it — which reads as a broken column rather than as a
           menu. None of this is reachable by width rules alone, which is why
           the previous two attempts moved nothing. */
        'ion-app,ion-split-pane,.split-pane-main,.ion-page,ion-router-outlet,ion-content{',
        'position:static!important;contain:none!important;inset:auto!important;',
        'width:100%!important;max-width:100%!important;height:auto!important;',
        'min-height:0!important;transform:none!important;}',
        'html,body{width:100%!important;max-width:100%!important;overflow-x:hidden!important;}',
        'article.fdd{padding:0 20px!important;}',
        'article.fdd p,article.fdd li{font-size:20px!important;line-height:1.72!important;',
        'color:#F0EDE6!important;margin:0 0 1.15em!important;}',
        /* The feast is a LINK inside the date heading; underlined and green it
           read as something to tap rather than as the day's title. */
        /* The feast onto its own line (owner: "make sure the date and the
           feast are two different lines"). Forward Movement puts the feast in
           an ANCHOR inside the date's h1, so inline it ran straight on from
           "SATURDAY, AUGUST 29" with only a wide space between them. */
        'article.fdd h1 a{color:inherit!important;text-decoration:none!important;',
        'display:block!important;margin-top:2px!important;}',
        /* THE CALENDAR PAGE — a saint's collect and life, opened from the feast
           line on the home (prayer.forwardmovement.org/calendar/<slug>,
           a1e3d47d). Same host, different page: it has no article.fdd, so every
           rule above scoped to that article missed it, and the life rendered
           in Forward Movement's own black Times on the reader's green (owner's
           screenshot, 2026-09-10). Its root is div.pray-container — h1, the
           collect in <ldf-liturgical-document> (light DOM, filled after load),
           an hr, div.bio with the life, an hr, em.copyright. The name stays a
           headline (their h1 IS the title here, not a date), the collect keeps
           a serif in cream — a prayer, set the way the app sets prayers — and
           the life takes the Day by Day body measure. */
        /* SCOPED to html.phoebe-saint (set at document start for /calendar/
           pages): Day by Day has the same div.pray-container, and unscoped
           these stacked a second 20px gutter on it. */
        'html.phoebe-saint .pray-container,html.phoebe-saint .pray-container *{background-color:transparent!important;text-align:left!important;}',
        'html.phoebe-saint .pray-container{padding:0 20px!important;}',
        'html.phoebe-saint .pray-container h1{font-size:29px!important;line-height:1.18!important;font-weight:700!important;',
        'letter-spacing:0!important;text-transform:none!important;margin:6px 0 16px!important;color:#F0EDE6!important;}',
        'html.phoebe-saint .pray-container p,html.phoebe-saint .pray-container li,html.phoebe-saint .pray-container .bio{font-size:20px!important;line-height:1.72!important;',
        'color:#F0EDE6!important;margin:0 0 1.15em!important;}',
        'html.phoebe-saint .pray-container ldf-liturgical-document,html.phoebe-saint .pray-container ldf-liturgical-document *{color:#F0EDE6!important;',
        /* Space Grotesk, the app's own face (owner, 2026-12-15: "make sure
           the collect font is space grotesk"); it was Georgia. */
        'font-family:"Space Grotesk",ui-sans-serif,system-ui,sans-serif!important;font-size:21px!important;line-height:1.6!important;}',
        'html.phoebe-saint .pray-container hr{border:0!important;border-top:1px solid rgba(200,212,192,0.18)!important;margin:18px 0!important;}',
        /* Collect only — the life goes, and with it the rule that divided it
           from the prayer. The second rule, above the copyright, stays. */
        'html.phoebe-collect-only .pray-container .bio{display:none!important;}',
        'html.phoebe-collect-only .pray-container hr:first-of-type{display:none!important;}',
        /* Life only — the collect goes, and the rule under it. */
        'html.phoebe-life-only .pray-container ldf-liturgical-document{display:none!important;}',
        'html.phoebe-life-only .pray-container hr:first-of-type{display:none!important;}',
        'html.phoebe-saint .pray-container em.copyright{display:block!important;font-style:normal!important;font-size:14px!important;',
        'line-height:1.6!important;color:rgba(200,212,192,0.72)!important;}',
        /* WHOSE LIFE THIS IS, over their copyright line (owner, 2026-09-29:
           "make sure on the feast day bio there is that eybrow above the
           copyright status that says from Foward Movent"). The app's own
           eyebrow type - uppercase, letterspaced, sage - the same label the
           Taize date wears, so it reads as furniture rather than as a
           sentence of theirs. See saintCredit(). Scoped under the container,
           which outranks the shared .phoebe-reader-note rules it also carries
           (that class is what Standard view switches off). */
        'html.phoebe-saint .pray-container .phoebe-saint-credit{font-family:"Space Grotesk",ui-sans-serif,system-ui,sans-serif!important;',
        'font-size:12px!important;letter-spacing:.16em!important;text-transform:uppercase!important;font-weight:600!important;',
        'color:#A8C5A0!important;margin:0 0 7px!important;padding:0!important;line-height:1.5!important;}',
        /* SCOPED to the block. `[class*="newsletter"]` is an unanchored
           substring match on any class attribute — the same hazard as the
           `.inline` collision that once un-hid every VCS picture — and it was
           being applied to four hosts it was never tested on. */
        SCOPE + ' form,' + SCOPE + ' select,' + SCOPE + ' input,' + SCOPE + ' textarea,',
        SCOPE + ' button[type="submit"],',
        SCOPE + ' [class*="signup"],' + SCOPE + ' [class*="newsletter"],' + SCOPE + ' [class*="mailchimp"]{display:none!important;}',
        /* SOJOURNERS, stripped to what the owner asked for: "all we want is the
           three headers — verse of the day, voice of the day and prayer of the
           day — just as header text, get rid of the lines, and the body
           content text in Space Grotesk. White on green."
           So: no hero image, no icons, no rules, no borders. */
        'article.node-versevoice img,article.node-versevoice svg,',
        'article.node-versevoice picture,article.node-versevoice figure,',
        'article.node-versevoice hr,article.node-versevoice .field-name-field-image,',
        'article.node-versevoice [class*="icon"],article.node-versevoice [class*="social"],',
        'article.node-versevoice [class*="share"]{display:none!important;}',
        /* The lines: Drupal draws these as borders on the section wrappers. */
        'article.node-versevoice *{border:0!important;box-shadow:none!important;}',
        /* Verse / Voice / Prayer of the day — the three headings, as header
           text and nothing else. */
        /* THE LABELS ARE TITLES, and were smaller than the words they title
           (owner: "The Soujerners titles are smaller then the body copy, and
           the spacing is off"). At 13px over a 20px serif they read as
           captions attached to the passage above rather than as headings for
           the one below. 17px in the app's own face, still uppercase and
           letterspaced so they stay labels, but no longer dwarfed.
           The margins are PIXELS, not ems: they were 2.1em, which silently
           scaled with the font size — raising the type would have opened the
           gaps by a third at the same time. 30 above and 8 below sets the
           three sections apart and keeps each title with its own text. */
        'article.node-versevoice h2{font-size:24px!important;letter-spacing:.04em;',
        'text-transform:uppercase;font-weight:700!important;',
        'font-family:"Space Grotesk",ui-sans-serif,system-ui,sans-serif!important;',
        'margin:0 0 10px!important;color:rgba(168,197,160,0.95)!important;}',
        /* The gap between sections lives on the SECTION, not on the heading.
           A heading's top margin collapses through the section's top edge and
           merges with whatever sits above, so the space it asked for was only
           partly honoured — which is why the sections still ran together
           after the first attempt at this. Padding cannot collapse. */
        'article.node-versevoice .versevoice-section{padding-top:34px!important;}',
        'article.node-versevoice .versevoice-section:first-of-type{padding-top:10px!important;}',
        /* THE 96px, which is where the space actually was. Owner: "there is
           still too much space between elements for sojourners and nouwne."
           Measured on the live page rather than guessed: each of the three
           blocks — verse, voice, prayer — is a `.versevoice-section` with
           `margin-top:96px`, and that sat UNDER the heading margin above, so
           the two stacked. Sojourners sets it for a wide page with a lot of
           air; at phone measure it reads as three separate screens.
           The heading's own margin now carries the whole rhythm. */
        'article.node-versevoice .versevoice-section{margin-top:0!important;',
        'padding-bottom:0!important;}',
        /* The date sits with the text, not over it (owner: "have the date be
           left allighned"). Sojourners centres its header; centred over a
           left-set column it reads as a banner rather than as the day's
           dateline. */
        /* …and it starts at the top (owner: "there is too much padding above
           the day though"). Sojourners gives the header generous room for a
           wide page; under our own nav bar that space is already there. */
        'article.node-versevoice .versevoice-header{padding:0!important;',
        'margin:0!important;text-align:left!important;}',
        'article.node-versevoice > *:first-child{margin-top:0!important;padding-top:0!important;}',
        'article.node-versevoice .versevoice-header *{text-align:left!important;}',
        /* BIGGER, AND CLOSER TOGETHER (owner: "increase the size of the
           soujoruners text and descrease the margins").
           A day's Verse and Voice is three short passages, not an article —
           at 18px in a 20px gutter it sat as a narrow column with a lot of
           air around it. 20.5px with a tighter measure gives the quotations
           the weight they are meant to have, and the gutter comes in to 13px
           so the lines are not squeezed by the larger type. The heading
           margins come down with them, or bigger text under the same gaps
           just reads as further apart. SCOPED to Sojourners: the shared
           `p,li` rule further down still sets 18px for everyone else. */
        'article.node-versevoice{padding-left:12px!important;padding-right:12px!important;}',
        /* ALL SPACE GROTESK. Owner: "Also why is that not all space grotesk?"
           — which settles an earlier line of his I read the wrong way round
           ("can it not be all space grotesk?", which I took as "don't make it
           all Grotesk" and set the passages in Georgia). One face, the app's
           own, throughout: the labels carry the hierarchy by size and weight
           rather than by changing typeface. */
        /* THE FIELD ITEM, not just the paragraph — this is what made the
           three passages uneven (owner: "The cell journey has uneven text").
           Measured on the live page: Sojourners renders each passage as a bare
           `div.field-item`, and only the Voice of the Day has a `<p>` inside
           it. So a rule written for p/li/blockquote styled ONE of the three
           and left the verse and the prayer at the site's inherited size —
           which is exactly the mismatch on screen. Naming the field item
           itself catches all three however Drupal wrapped them. */
        /* Every one of these carries the SCOPE twice so it beats the shared
           `p,li` rule further down, which has equal specificity and would win
           on source order alone — that tie is what made the three passages
           uneven in the first place, and it would return the moment Drupal
           stopped wrapping one of them in a .field-item. */
        'article.node-versevoice article.node-versevoice .field-item,',
        'article.node-versevoice .field-item,',
        'article.node-versevoice .field-item p,',
        'article.node-versevoice p,article.node-versevoice li,',
        'article.node-versevoice blockquote{',
        'font-family:"Space Grotesk",ui-sans-serif,system-ui,sans-serif!important;',
        'font-size:22px!important;line-height:1.6!important;}',
        /* The margin only on the things that stack, so the field item doesn't
           add a second gap under a paragraph it already contains. */
        'article.node-versevoice .field-item p,article.node-versevoice p,',
        'article.node-versevoice li{margin:0 0 0.6em!important;}',
        /* MORE AIR BETWEEN THE THREE (owner: "do a little more space between
           sections"). Sojourners' own 96px was three separate screens on a
           phone and zero ran them together; the heading's top margin is what
           carries the whole rhythm now, so it is the one number to turn. */

        /* (An attribution rule lived here and is deliberately gone. It quieted
           `.versevoice-section p:last-of-type`, meaning to dim the credit line
           under each passage — but Sojourners nests the quotation so that the
           QUOTATION is the last paragraph of its own wrapper, so on the Voice
           of the Day it dimmed Mahalia Jackson's words and left the credit
           bright. Seen in the simulator. The owner asked for bigger text and
           smaller margins; nobody asked for a quieter credit, and one uniform
           colour is right here anyway.) */
        /* White on green, every element, in the reader's face — a Drupal page
           colours its own text and would otherwise keep its greys. */
        'article.node-versevoice,article.node-versevoice *{',
        'font-family:"Space Grotesk",ui-sans-serif,system-ui,sans-serif!important;',
        'color:#F0EDE6!important;}',
        'article.node-versevoice h2{color:rgba(143,175,150,0.95)!important;}',
        'article.node-versevoice a,article.node-versevoice a *{color:#A8C5A0!important;}',
        'h1,h2,h3,h4,p,li,article,div{font-family:"Space Grotesk",ui-sans-serif,system-ui,sans-serif!important;}',
        /* The date, and on FDD the feast under it. */
        /* SCOPED. This is the DATE treatment — small, uppercase, letterspaced
           — and it belongs to Nouwen and FDD, whose h1 IS the date. It is
           SCOPED rather than bare because this arm is shared, and a bare h1
           rule here once set Grist's article headline in the small
           letterspaced date style. Grist has since left the reader entirely,
           but the scoping stays: the next site to join this arm will have an
           h1 of its own, and the lesson (the shipped stylesheet had drifted
           from the one I had hand-tested) is the reason to keep it. */
        '.blog-item-inner-wrapper h1,article.fdd h1{font-size:15px!important;',
        'letter-spacing:.14em;text-transform:uppercase;',
        'line-height:1.45!important;font-weight:600!important;margin:0 0 18px!important;',
        'color:rgba(200,212,192,0.75)!important;}',
        /* Nouwen's meditation title — SCOPED, not bare. Bare, it also set
           every h3 on the other four hosts at 27px; the Cathedral escaped
           only because `main.page .typography h3` happened to outrank it. */
        SCOPE + ' h3{font-size:29px!important;line-height:1.18!important;font-weight:700!important;',
        'margin:6px 0 16px!important;color:#F0EDE6!important;}',
        /* Body type, likewise scoped to the block being read. Bare `p,li`
           also painted cream on any part of the page isolate() had not
           reached — including, on a day a publisher hasn't posted, an error
           page with a white ground. */
        SCOPE + ' p,' + SCOPE + ' li{font-size:20px!important;line-height:1.72!important;color:#F0EDE6!important;',
        'margin:0 0 1.15em!important;}',
        /* FDD's scripture sits above the reflection — set apart, the way the
           office sets a lesson's reference. */
        'article.fdd > p:first-of-type{font-style:italic!important;',
        'color:rgba(240,237,230,0.88)!important;}',
        /* MOVING FORWARD and PRAY FOR read as small caps in the source. */
        'article.fdd > p:last-of-type{font-size:14px!important;',
        'color:rgba(200,212,192,0.72)!important;}',
        'a,a:visited{color:#A8C5A0!important;}',
        /* SCOPED, for the same reason. Nouwen illustrates its meditations with
           stock photography that adds nothing to a reading; Grist's lead photo
           is part of the story and Sojourners' images are its own. An
           unscoped `img{display:none}` blanked all three. */
        '.blog-item-inner-wrapper img,.blog-item-inner-wrapper figure,',
        '.blog-item-inner-wrapper .sqs-block-image{display:none!important;}',
        /* AND THE GAP THE HIDDEN ONES LEAVE BEHIND. Squarespace wraps every
           block — heading, paragraph, image alike — in a `.sqs-block` padded
           17px top AND bottom. Measured on the live page: eleven of them, so
           34px between each block on top of the paragraph margins, and a
           hidden image still holds its wrapper's 34px because the padding is
           on the PARENT, not on the img we hide. That is the "too much space
           between elements", and no amount of margin tuning on p/h3 could
           have reached it. The horizontal padding stays — the gutter is
           laid on the wrapper, not here. */
        '.blog-item-inner-wrapper .sqs-block{padding-top:0!important;',
        'padding-bottom:0!important;}',
        /* Spacer blocks exist only to make room on the desktop layout. */
        '.blog-item-inner-wrapper .sqs-block-spacer,',
        '.blog-item-inner-wrapper .sqs-spacer,',
        '.blog-item-inner-wrapper .sqs-block-horizontalrule{display:none!important;}',
      ]).concat([
        /* The source note lines up with the text above it: 20px where it sits
           in an unpadded block (oremus, SSJE), none where it is appended INSIDE
           a block that already carries the 20px gutter (Nouwen's wrapper, the
           study's article) — measured 32px there before. */
        '.blog-item-inner-wrapper .phoebe-reader-note,article.single-entry .phoebe-reader-note,html.phoebe-saint .pray-container .phoebe-saint-shown{padding-left:0!important;padding-right:0!important;}',
        '.phoebe-reader-note{max-width:none;margin:0!important;padding:10px 20px 40px!important;',
        'font-size:12px!important;line-height:1.6!important;color:rgba(200,212,192,0.45)!important;}',
        '.phoebe-reader-note a{color:rgba(168,197,160,0.75)!important;text-decoration:underline;}',
        /* The site's name at the very top (owner: "keep the oremus title at
           the top and such so we know it's the webpage"). */
        /* The publication's name, then the page's own date under it, both
           left — the shape the owner asked for. It sits at the very top with
           only enough room above it to clear the bar, because "there is too
           much padding above the day" was the complaint that preceded it. */
        '.phoebe-reader-masthead{padding:2px 12px 0!important;margin:0!important;',
        'font-family:"Space Grotesk",ui-sans-serif,system-ui,sans-serif!important;',
        'font-size:15px!important;font-weight:700!important;letter-spacing:.02em;',
        'text-align:left!important;color:rgba(168,197,160,0.95)!important;}',
      ]).join('');

      function addStyle() {
        if (document.getElementById('phoebe-reader')) return;
        var st = document.createElement('style');
        st.id = 'phoebe-reader';
        st.textContent = css;
        (document.head || document.documentElement).appendChild(st);
      }
      addStyle();
      document.addEventListener('DOMContentLoaded', addStyle);

      /** Collapse the stray gaps: comment-only <p>, <br> half-lines, nbsp indents. */
      /**
       * REVERSIBLE NOW. This used to DESTROY: it removed the empty paragraphs,
       * replaced every <br> with a text node, and rewrote the nbsp indents in
       * place. All three are one-way, so Standard showed oremus's page with
       * its poetry line breaks and indents permanently gone — not the page as
       * oremus renders it, which is what Standard is for (owner: "the standard
       * option for all readers need to show the actual page un edited").
       *
       * Same result on screen, achieved without losing anything: an empty
       * paragraph and a <br> both stop taking up space when they are display:
       * none, and hideForReader already records and restores exactly that. The
       * nbsp runs are recorded before being rewritten.
       */
      var nbspByReader = [];
      function tidy() {
        var bt = document.querySelector('.bibletext');
        if (!bt || bt.getAttribute('data-phoebe-tidied')) return;
        var ps = bt.querySelectorAll('p');
        for (var i = 0; i < ps.length; i++) {
          if (ps[i].textContent.replace(/\\u00a0|\\s/g, '') === '' && !ps[i].querySelector('img')) {
            hideForReader(ps[i]);
          }
        }
        /**
         * A HIDDEN <br> MUST LEAVE A SPACE BEHIND IT (owner, 2026-10-01, of
         * the daily scripture reading: "there is some miss formatitng here
         * like not a space after the .").
         *
         * oremus sets poetry one line per <br>, and the words either side of
         * it carry no space of their own - the break WAS the separator. Hiding
         * it ran them together: "the trumpet in Ramah.Sound the alarm",
         * "on the day of punishment;among the tribes".
         *
         * It only showed on SOME lines, which is why it survived: a line that
         * oremus INDENTS starts with a run of nbsp, and the rewrite below
         * turns those into a space, so indented lines read correctly and only
         * the ones at the left margin jam. Hosea 5:8 has both, two words
         * apart.
         *
         * The space is a span of our own rather than a text node, so Standard
         * can take it away again with the rest of our furniture (see the
         * reader toggle's `mine`) - the whole point of the note above is that
         * none of this is one-way.
         */
        var brs = bt.querySelectorAll('br');
        for (var j = 0; j < brs.length; j++) {
          var br = brs[j];
          var before = br.previousSibling;
          var after = br.nextSibling;
          // `c.trim() === ''` rather than a regex: trim() counts nbsp as
          // whitespace, and a character class here would need escapes, which
          // this file doubles (every backslash in readerJS is a Swift one too).
          var spaced = function (v, last) {
            if (!v) return false;
            var c = last ? v.slice(-1) : v.charAt(0);
            return c !== '' && c.trim() === '';
          };
          var endsSpaced = !!before && before.nodeType === 3 && spaced(before.nodeValue, true);
          var startsSpaced = !!after && after.nodeType === 3 && spaced(after.nodeValue, false);
          if (!endsSpaced && !startsSpaced && br.parentNode) {
            var sp = document.createElement('span');
            sp.className = 'phoebe-brsp';
            sp.textContent = ' ';
            br.parentNode.insertBefore(sp, br);
          }
          hideForReader(br);
        }
        // The poetry indents, now that the breaks they followed are gone.
        var walker = document.createTreeWalker(bt, NodeFilter.SHOW_TEXT, null);
        var n;
        while ((n = walker.nextNode())) {
          if (n.nodeValue.indexOf('\\u00a0') !== -1) {
            nbspByReader.push({ node: n, was: n.nodeValue });
            n.nodeValue = n.nodeValue.replace(/\\u00a0+/g, ' ');
          }
        }
        bt.setAttribute('data-phoebe-tidied', '1');
      }
      function setNbspForReader(on) {
        for (var i = 0; i < nbspByReader.length; i++) {
          var rec = nbspByReader[i];
          rec.node.nodeValue = on ? rec.was.replace(/\\u00a0+/g, ' ') : rec.was;
        }
      }

      /** Whose reading this is — named, not implied. */
      function credit() {
        if (document.querySelector('.phoebe-reader-note')) return;
        var cp = document.querySelector('.copyright');
        if (!cp) return;
        var note = document.createElement('div');
        note.className = 'phoebe-reader-note';
        var a = '<a href="' + location.href + '">the oremus Bible Browser</a>';
        note.innerHTML = 'Shown in Phoebe\\u2019s web browser reader view. The text is served by ' + a +
          ', which renders the NRSV under the licence above; Phoebe only changes how it looks on this screen.';
        cp.parentNode.insertBefore(note, cp.nextSibling);
      }

      /**
       * The same credit, for the five hosts that aren't oremus.
       *
       * `credit()` above needs oremus's `.copyright` element, so on SSJE,
       * Nouwen, FDD, Sojourners and the Cathedral a heavily restyled page
       * carried NOTHING saying it was a reader view or whose writing it was
       * — and the masthead that would have said so is deliberately off (the
       * owner: "the header doesnt need a title", which is about a strapline
       * over the title, not about attribution).
       *
       * That matters beyond manners. The rights posture this whole file rests
       * on is that we never reproduce anyone's text: the reader is CSS over
       * the page the reader's own browser fetched. Saying so, at the foot of
       * the piece, is the part of that posture the reader can actually see.
       *
       * A FOOTER, not a header — appended inside the isolated block, after
       * the writing, where a source line belongs.
       */
      function sourceNote() {
        if (isOremus || !ISOLATE_TARGET) return;
        if (document.querySelector('.phoebe-reader-note')) return;
        var post = document.querySelector(ISOLATE_TARGET);
        if (!post) return;
        var who = isSsje   ? 'the Society of St. John the Evangelist'
                : isNouwen ? 'the Henri Nouwen Society'
                : isSojo   ? 'Sojourners'
                : isFdd    ? 'Forward Movement'
                : isSubstack ? (substackWho() || 'the author')
                : isTlc    ? 'The Living Church'
                : isTaize  ? 'the Taiz\\u00e9 Community'
                : isEc     ? 'The Episcopal Church'
                : isEcStudy ? 'The Episcopal Church'
                           : 'Benetvision';
        var note = document.createElement('div');
        note.className = 'phoebe-reader-note';
        note.innerHTML = 'Shown in Phoebe\\u2019s web browser reader view. Written and published by ' +
          '<a href="' + location.href + '">' + who + '</a>' +
          '; Phoebe only changes how it looks on this screen.';
        post.appendChild(note);
        taizeAbout(post);
        ecAbout(post);
      }

      /**
       * WHO TAIZE IS (owner, 2026-09-19: "Maybe add a little discription of
       * what Taize is under a divider").
       *
       * OURS, NOT THEIRS - none of this is on the page we are showing, so it
       * sits with the attribution rather than with the prayer: same small grey
       * type, under a hairline, below the line that says Phoebe only changed
       * how their page looks. Nobody should be able to read it as Brother
       * Matthew's words.
       */
      function taizeAbout(post) {
        if (!isTaize) return;
        if (document.querySelector('.phoebe-taize-about')) return;
        var about = document.createElement('div');
        about.className = 'phoebe-reader-note phoebe-taize-about';
        about.innerHTML =
          'Taiz\\u00e9 is an ecumenical community of brothers in Burgundy, France, ' +
          'founded in 1940 by Brother Roger and led today by Brother Matthew, its prior. ' +
          'The brothers come from many Christian traditions and some thirty countries, ' +
          'and live by a rule of prayer three times a day. ' +
          'Tens of thousands of young pilgrims go there each year for a week of silence, ' +
          'scripture and the community\\u2019s short sung phrases, repeated until they are ' +
          'prayed rather than read.';
        post.appendChild(about);
      }

      /**
       * WHO POSTS THESE PRAYERS, on the same terms as taizeAbout above.
       *
       * OURS, NOT THEIRS — none of this sentence is on the page we are
       * showing, so it sits with the attribution under a hairline, in the
       * small grey type, below the line saying Phoebe only changed how their
       * page looks. Nobody should be able to read it as part of the prayer.
       */
      function ecAbout(post) {
        if (!isEc) return;
        if (document.querySelector('.phoebe-ec-about')) return;
        var about = document.createElement('div');
        about.className = 'phoebe-reader-note phoebe-ec-about';
        about.innerHTML =
          'The Episcopal Church\\u2019s Office of Government Relations posts a short set of ' +
          'intercessions every week, each one naming something happening now \\u2014 a court ' +
          'case, people held in detention, an outbreak. They are prayed aloud on Mondays by ' +
          'the Community of Francis and Clare, and the office is plain that they are meant to ' +
          'ground and sharpen action rather than stand in for it.';
        post.appendChild(about);
      }

      /**
       * ONE PRAYER OUT OF THE WEEK (owner, 2026-12-10 — the catalogue lists
       * prayers one at a time, so opening one must land on that one, not on a
       * page of five).
       *
       * The prayer is named in the fragment the catalogue builds
       * (#phoebe-prayer=<its title>), matched against the week's own bold
       * headings with punctuation and case thrown away, since the title made
       * the round trip through a database and a URL. The matched heading and
       * the paragraphs under it are kept; every other child of the article
       * body — the psalm, the standing note, the Zoom line, the other
       * prayers — is hidden through hideForReader, so Standard hands back the
       * week exactly as the publisher posted it.
       *
       * NO MATCH IS NOT A BLANK PAGE. A handful of weeks run as one long
       * prayer with no bold name at all, and the catalogue names those by
       * their opening words; a link from anywhere else carries no fragment.
       * Both land here and read as the whole week, dressed — which is a
       * worse answer than one prayer and a much better one than nothing.
       */
      /**
       * ONE MOVEMENT OUT OF THE STUDY (owner, 2026-12-10: "The big picture and
       * other things are not coming up in reader view" · "they need a
       * different ui").
       *
       * The card names the movement in the fragment (#phoebe-part=big, deeper
       * or invitation). Its marker paragraph and everything up to the next
       * marker are kept; the rest of the study is hidden through
       * hideForReader, so Standard hands back the whole study as printed.
       * No part, or a marker the page no longer carries: the whole study,
       * dressed, rather than a blank page.
       */
      function studyPick() {
        var body = document.querySelector('.single-entry .entry-content');
        if (!body || body.getAttribute('data-phoebe-study')) return;
        var m = /[#&]phoebe-part=([a-z]+)/.exec(location.hash || '');
        var names = { big: ['BIG PICTURE', 'Big Picture'], deeper: ['DEEPER MEANING', 'Deeper Meaning'], invitation: ['INVITATION', 'Invitation'] };
        var want = m ? names[m[1]] : null;
        if (!want) return;
        /* THE QUESTIONS, LATER (owner, 2026-12-10: "don't have the reflection
           questions in the reader when they're reading it before the quiz,
           but then after they finish the quiz, do another slide of reflection
           to sit with"). Each movement closes on a list of questions. Before
           the quiz the study week opens it with phoebe-noq (the list hidden);
           after, with phoebe-questions (only the list, under "To sit with"). */
        var noQ = /[#&]phoebe-noq\\b/.test(location.hash || '');
        var onlyQ = /[#&]phoebe-questions\\b/.test(location.hash || '');
        var kids = body.children, start = -1, end = kids.length;
        for (var i = 0; i < kids.length; i++) {
          if (kids[i].tagName !== 'P') continue;
          var txt = (kids[i].textContent || '').replace(/\\u00a0/g, ' ').trim();
          var mk = /^([A-Z][A-Z ]*[A-Z])\\s*\\|/.exec(txt);
          if (!mk) continue;
          if (start < 0) { if (mk[1] === want[0]) start = i; }
          else { end = i; break; }
        }
        if (start < 0) return;
        var head = kids[start];
        head.className += ' phoebe-study-head';
        head.setAttribute('data-phoebe-title', onlyQ ? 'To sit with' : want[1]);
        for (var k = 0; k < kids.length; k++) {
          if (k < start || k >= end) { hideForReader(kids[k]); continue; }
          if (k === start) continue;
          var isList = kids[k].tagName === 'UL' || kids[k].tagName === 'OL';
          if ((noQ && isList) || (onlyQ && !isList)) hideForReader(kids[k]);
        }
        body.setAttribute('data-phoebe-study', '1');
        /* The text fragment may already have scrolled to the marker, which
           now sits near the top; start the reader at the top of the page. */
        try { window.scrollTo(0, 0); } catch (e) {}
      }

      /**
       * THE PASSAGE, AS A ROW AND A PILL (owner, 2026-12-12, of This Sunday's
       * study: "make sure where it says Bible Study Advent 3, have a row that
       * lists the passage we're talking about. And then … a pill at the top
       * that says passage, and that would open the passage in the reader
       * view").
       *
       * This Sunday's cards name the passage in the fragment (phoebe-ref, the
       * words, and phoebe-passage, the oremus page for them — the same address
       * the study week's scripture slide reads). The row goes between the
       * study's title and the movement. Only that card passes them: the study
       * week's deck already has the passage as its own slide, and a pill that
       * navigated away from the deck would break its Next.
       *
       * The pill carries the study's own address in ITS fragment
       * (phoebe-study), so studyBack() can offer the way home on the passage.
       * A page with no phoebe-ref gets no row, as before. Both values stop at
       * `&` or at the `:~:` directive; encodeURIComponent keeps either from
       * appearing inside them.
       */
      function studyPassage() {
        if (document.querySelector('.phoebe-study-passage')) return;
        var hdr = document.querySelector('.single-entry .entry-header');
        if (!hdr || !hdr.parentNode) return;
        var rm = /[#&]phoebe-ref=([^&:]*)/.exec(location.hash || '');
        if (!rm) return;
        var ref = '';
        try { ref = decodeURIComponent(rm[1]); } catch (e) {}
        if (!ref) return;
        var um = /[#&]phoebe-passage=([^&:]*)/.exec(location.hash || '');
        var url = '';
        try { url = um ? decodeURIComponent(um[1]) : ''; } catch (e) {}
        /* Only oremus, whatever the fragment says: this is a link out of a
           page we do not control, built from text in a URL. */
        if (url.indexOf('https://bible.oremus.org/') !== 0) url = '';
        var row = document.createElement('div');
        row.className = 'phoebe-study-passage';
        var label = document.createElement('span');
        label.className = 'phoebe-study-ref';
        label.textContent = ref;
        row.appendChild(label);
        if (url) {
          var pill = document.createElement('a');
          pill.className = 'phoebe-study-pill';
          pill.textContent = 'Passage';
          pill.href = url + '#phoebe-study=' + encodeURIComponent(location.href);
          row.appendChild(pill);
        }
        hdr.parentNode.insertBefore(row, hdr.nextSibling);
      }

      /**
       * THE WAY BACK, on the passage that study's pill opened. The sheet has
       * no web Back (its toolbar is hidden), so without this the passage was
       * a one-way trip out of the study. Only for a study on episcopalchurch.org
       * — the fragment is read, but never followed anywhere else.
       */
      function studyBack() {
        if (document.querySelector('.phoebe-study-back') || !document.body) return;
        var m = /[#&]phoebe-study=([^&]*)/.exec(location.hash || '');
        if (!m) return;
        var back = '';
        try { back = decodeURIComponent(m[1]); } catch (e) {}
        if (back.indexOf('https://www.episcopalchurch.org/bible_study/') !== 0) return;
        var row = document.createElement('div');
        row.className = 'phoebe-study-back';
        var pill = document.createElement('a');
        pill.className = 'phoebe-study-pill';
        pill.textContent = 'Study';
        pill.href = back;
        row.appendChild(pill);
        document.body.insertBefore(row, document.body.firstChild);
      }

      function ecNorm(s) {
        return String(s || '').replace(/\\u00a0/g, ' ').replace(/\\s+/g, ' ')
          .trim().toLowerCase().replace(/[^a-z0-9]+/g, '');
      }
      function ecWanted() {
        var m = /[#&]phoebe-prayer=([^&]*)/.exec(location.hash || '');
        if (!m) return '';
        var raw = m[1];
        try { raw = decodeURIComponent(raw.replace(/\\+/g, ' ')); } catch (e) {}
        return ecNorm(raw);
      }
      function ecPick() {
        var body = document.querySelector('.news-article-body');
        if (!body || body.getAttribute('data-phoebe-ec')) return;
        var want = ecWanted();
        if (!want) return;
        var kids = body.children;
        var groups = [], cur = null;
        for (var i = 0; i < kids.length; i++) {
          var el = kids[i];
          var txt = (el.textContent || '').replace(/\\u00a0/g, ' ').trim();
          var strong = el.querySelector ? el.querySelector('strong,b') : null;
          /* A NAME IS A PARAGRAPH THAT IS NOTHING BUT BOLD — the site's own
             convention, and the same test the server reads these posts by. */
          var isName = el.tagName === 'P' && !!strong && txt.length > 3 && txt.length <= 120
            && ecNorm(strong.textContent) === ecNorm(txt);
          if (isName) { cur = { head: el, parts: [] }; groups.push(cur); }
          else if (cur && txt) cur.parts.push(el);
        }
        var pick = null;
        for (var g = 0; g < groups.length; g++) {
          if (groups[g].parts.length && ecNorm(groups[g].head.textContent) === want) { pick = groups[g]; break; }
        }
        /**
         * AN UNTITLED WEEK, STILL ONE PRAYER (owner, 2026-12-10, seeing the
         * whole post: "no it should just be the one prayer showing up").
         *
         * A run of weeks in 2025 named no prayer at all: each is a single
         * paragraph under one heading for the week. The catalogue calls those
         * by their opening words, so the opening words are what finds them —
         * the paragraph the wanted title is the start of, and that paragraph
         * alone, since on those weeks a prayer IS one paragraph.
         */
        if (!pick && want.length >= 24) {
          for (var j = 0; j < kids.length; j++) {
            var el2 = kids[j];
            if (el2.tagName !== 'P') continue;
            var n2 = ecNorm(el2.textContent);
            if (n2.length > 40 && n2.indexOf(want) === 0) { pick = { head: null, parts: [el2] }; break; }
          }
        }
        /* Nothing on the page answers to the name we were given — the post
           was edited after we read it, or the link came from somewhere that
           named no prayer. The week, dressed, is the only honest answer left;
           a blank screen is not one. */
        if (!pick) return;
        if (pick.head) pick.head.className += ' phoebe-ec-title';
        for (var t = 0; t < pick.parts.length; t++) pick.parts[t].className += ' phoebe-ec-text';
        for (var k = 0; k < kids.length; k++) {
          var c = kids[k];
          if (c === pick.head) continue;
          var kept = false;
          for (var q = 0; q < pick.parts.length; q++) if (pick.parts[q] === c) { kept = true; break; }
          if (!kept) hideForReader(c);
        }
        body.setAttribute('data-phoebe-ec', '1');
      }

      /**
       * FROM FORWARD MOVEMENT - the feast day's life (owner, 2026-09-29).
       *
       * The calendar page ends with Forward Movement's own em.copyright, and
       * nothing above it said whose page this is: sourceNote() covers the
       * hosts that have an ISOLATE_TARGET, and FDD's is null (fddTrim does
       * its trimming instead), so this page - and Day by Day with it - carried
       * no attribution at all in the reader view.
       *
       * An EYEBROW, not a paragraph: the line under it is already their
       * copyright statement, and a second sentence of ours would read as part
       * of it. It carries .phoebe-reader-note as well, so Standard view takes
       * it off with the rest of our furniture.
       */
      function saintCredit() {
        if (!isSaint) return;
        if (document.querySelector('.phoebe-saint-credit')) return;
        var cp = document.querySelector('.pray-container em.copyright');
        if (!cp || !cp.parentNode) return;
        var eyebrow = document.createElement('p');
        eyebrow.className = 'phoebe-reader-note phoebe-saint-credit';
        eyebrow.textContent = 'From Forward Movement';
        cp.parentNode.insertBefore(eyebrow, cp);
        /* Under their copyright, THE OREMUS NOTE (owner, 2026-12-12: "have
           the shown in phoebe view on the feasts and studies be like it is
           for oremus"): the same .phoebe-reader-note block, type and link,
           and the same sentence shape as credit() and sourceNote(). */
        var note = document.createElement('div');
        note.className = 'phoebe-reader-note phoebe-saint-shown';
        note.innerHTML = 'Shown in Phoebe\\u2019s web browser reader view. Written and published by ' +
          '<a href="' + location.href + '">Forward Movement</a>' +
          ', under the copyright above; Phoebe only changes how it looks on this screen.';
        cp.parentNode.insertBefore(note, cp.nextSibling);
      }

      /**
       * The Living Church's head, rebuilt: the title and the writer. Both are
       * tagDiv blocks BESIDE the kept `.tdb_single_content`, so the isolate
       * hides them with the rest of the page; this sets their words back above
       * the text, as substackHead() does for a Substack post.
       */
      function tlcHead() {
        if (!isTlc) return;
        tlcTidy();
        if (document.querySelector('.phoebe-tlc-head')) return;
        var post = document.querySelector('.tdb_single_content');
        var title = document.querySelector('h1.tdb-title-text');
        /* Both, or wait for a later pass: a head built before the title is
           parsed would be an empty one that never fills in. */
        if (!post || !title || !title.textContent) return;
        var by = document.querySelector('.tdb_single_author .tdb-author-name');
        var meta = document.querySelector('meta[name="author"]');
        var who = (by && by.textContent ? by.textContent.trim() : '') || (meta && meta.content ? meta.content : '');
        var head = document.createElement('div');
        head.className = 'phoebe-tlc-head';
        /* Hidden inline; the reader sheet shows it, so Standard (the sheet
           off) never shows it under the publisher's own title. */
        head.style.display = 'none';
        var h = document.createElement('h1');
        h.textContent = title.textContent.trim();
        head.appendChild(h);
        if (who) { var pb = document.createElement('p'); pb.className = 'phoebe-by'; pb.textContent = who; head.appendChild(pb); }
        post.insertBefore(head, post.firstChild);
      }
      /**
       * A paragraph holding only a non-breaking space (WordPress leaves one
       * above the picture) spent a whole line of reading type as a gap under
       * the by-line. Hidden through hideForReader, so Standard puts it back;
       * trim() counts U+00A0 as white space. Runs every pass, and is idempotent.
       */
      function tlcTidy() {
        var ps = document.querySelectorAll('.tdb_single_content .tdb-block-inner > p');
        for (var i = 0; i < ps.length; i++) {
          if (!(ps[i].textContent || '').trim() && !ps[i].querySelector('img,iframe,video,audio')) hideForReader(ps[i]);
        }
      }

      /** Substack's header, rebuilt: title, subtitle, the writer's name. */
      function substackWho() {
        var m = document.querySelector('meta[name="author"]');
        if (m && m.content) return m.content;
        var a = document.querySelector('.byline-wrapper a[href*="substack.com/@"]');
        return a && a.textContent ? a.textContent.trim() : '';
      }
      function substackHead() {
        if (!isSubstack) return;
        if (document.querySelector('.phoebe-substack-head')) return;
        var post = document.querySelector('article.post');
        if (!post) return;
        var title = document.querySelector('h1.post-title');
        var sub = document.querySelector('h3.subtitle');
        var who = substackWho();
        var head = document.createElement('div');
        head.className = 'phoebe-substack-head';
        /* Hidden inline; the reader sheet shows it. Without this the rebuilt
           head stayed on screen in Standard, under Substack's own header. */
        head.style.display = 'none';
        if (title && title.textContent) { var h = document.createElement('h1'); h.textContent = title.textContent.trim(); head.appendChild(h); }
        if (sub && sub.textContent) { var ps = document.createElement('p'); ps.className = 'phoebe-sub'; ps.textContent = sub.textContent.trim(); head.appendChild(ps); }
        if (who) { var pb = document.createElement('p'); pb.className = 'phoebe-by'; pb.textContent = who; head.appendChild(pb); }
        /* Before the body block, wherever it nests — insertBefore needs the
           block's OWN parent, and `.available-content` sits a level or two
           below the article (the first run threw here and no head appeared). */
        var body = post.querySelector('.available-content');
        if (body && body.parentNode) body.parentNode.insertBefore(head, body);
        else post.insertBefore(head, post.firstChild);
      }

      /** The site named at the top of the page — it stays in BOTH views. */
      function masthead() {
        /* NO MASTHEAD, WITH ONE EXCEPTION. Owner, of the others: "the header
           doesnt need a title" — the reader already announces itself by
           looking like Phoebe, and the page's own title follows immediately
           underneath, so a strapline spent the first line of every reading
           saying where you already knew you were.
           SOJOURNERS IS THE EXCEPTION (owner: "Can it say / Soujourners Verse
           and Voice / Date / Left aligned at the top"). Its page has no title
           of its own — it opens straight into a date and then three labelled
           passages — so without this the reading begins with nothing naming
           it. */
        if (!isSojo) return;
        if (document.querySelector('.phoebe-reader-masthead') || !document.body) return;
        var m = document.createElement('div');
        m.className = 'phoebe-reader-masthead';
        m.textContent = isOremus ? 'the oremus Bible Browser'
                       : isSsje   ? 'Brother, Give Us A Word \\u00b7 SSJE'
                       // The owner's names for these two, not the
                       // publishers' — Sojourners' own masthead reads "Verse
                       // and Voice", and the owner asked for "Voice and
                       // Verse". His wording wins on a label his readers see.
                       : isNouwen ? 'Daily Henri Nouwen Quotes'
                       : isSojo   ? 'Sojourners Verse and Voice'
                                  : 'Forward Day by Day';
        document.body.insertBefore(m, document.body.firstChild);
      }

      /**
       * The top-left "Standard" toggle (native bar) calls this: false shows
       * the page as oremus styles it, true brings the reader view back. Only
       * the STYLESHEET toggles — the empty-paragraph tidy is a DOM edit and
       * stays either way, which standard view survives fine (the removed
       * blocks were empty).
       */
      window.__phoebeReaderSet = function (on) {
        readerOn = !!on;
        var st = document.getElementById('phoebe-reader');
        if (st) st.media = on ? '' : 'not all';
        // The DOM edits, too — see hiddenByReader. Without this, Standard was
        // a stripped page with the styling switched off.
        setHiddenForReader(on);
        setClearedForReader(on);
        setNbspForReader(on);
        /**
         * EVERYTHING PHOEBE PUT ON THE PAGE COMES OFF. The masthead and the
         * credit note are ours, not the publisher's, and Standard means the
         * page as they render it — not their page with our furniture on it.
         */
        var mine = document.querySelectorAll('.phoebe-reader-masthead, .phoebe-reader-note, .phoebe-brsp, .phoebe-study-passage, .phoebe-study-back');
        for (var i = 0; i < mine.length; i++) mine[i].style.display = on ? '' : 'none';
      };

      /**
       * Keep the one block that is what the page is FOR, hide everything else.
       *
       * Shared by SSJE, Nouwen and Forward Day by Day (ISOLATE_TARGET picks
       * the selector). Everything else on those pages — hero images, site
       * nav, straplines, subscribe forms, share buttons, next/previous, the
       * footer — is a sibling of that block at some level above it. So rather
       * than name what to HIDE in CSS, walk up from the block hiding every
       * sibling on the way; what survives is exactly the ancestors of the
       * thing we keep. Their class names are CMS-generated per module
       * (`fl-node-595680d9ad6fc`, `yui_3_17_2_1_…`) and would drift on the
       * next edit; the block itself won't.
       *
       * The backgrounds have to be cleared on that surviving spine too: SSJE
       * paints white on a wrapper, and clearing only the body left cream text
       * on a white slab (measured).
       */
      /**
       * Everything the reader has hidden, so STANDARD can put it back.
       *
       * The stylesheet toggles by itself (media="not all"), but the isolate
       * hides real content with INLINE styles, and inline styles do not care
       * what the stylesheet is doing. Standard therefore showed a page that
       * was still stripped AND no longer styled — white, system-font, most of
       * it missing. Which is the worst of both, and not what "Standard" means.
       */
      /**
       * IS THE READER ON. The settle interval re-runs the whole pass for
       * seconds after load (isolate, tidy, the trims), and every one of those
       * passes edits the DOM. Tap Standard inside that window and the next
       * tick simply re-hid everything — the page came back stripped, with the
       * button reading "Reader". Every re-entrant edit checks this now.
       */
      var readerOn = true;
      var hiddenByReader = [];
      /**
       * The OTHER inline edits — the site's own backgrounds, cleared up the
       * ancestor spine so the reader's ground shows through. These are not
       * hides, so setHiddenForReader never touched them, and they survived
       * into Standard: the publisher's page with its panels and shadows
       * stripped out. Owner: "the standard option for all readers need to
       * show the actual page un edited." Recorded, and put back.
       */
      var clearedByReader = [];
      function clearForReader(el) {
        if (!readerOn) return;
        if (!el || el.getAttribute('data-phoebe-cleared')) return;
        el.setAttribute('data-phoebe-cleared', '1');
        clearedByReader.push({
          el: el,
          bg: el.style.background || '',
          shadow: el.style.boxShadow || '',
        });
        el.style.setProperty('background', 'transparent', 'important');
        el.style.setProperty('box-shadow', 'none', 'important');
      }
      function setClearedForReader(on) {
        for (var i = 0; i < clearedByReader.length; i++) {
          var rec = clearedByReader[i];
          if (on) {
            rec.el.style.setProperty('background', 'transparent', 'important');
            rec.el.style.setProperty('box-shadow', 'none', 'important');
          } else {
            rec.el.style.background = rec.bg;
            rec.el.style.boxShadow = rec.shadow;
          }
        }
      }
      function hideForReader(el) {
        if (!readerOn) return;
        /**
         * hasAttribute, NOT the attribute's VALUE — and this one line is why
         * Standard on SSJE was still the reader's page in different colours
         * (owner: "Thats not the SSJE actual page, thats just the reader in a
         * different color").
         *
         * What we record is the element's ORIGINAL inline display so Standard
         * can put it back. For almost every element that original is the
         * EMPTY STRING — nothing inline, styled by the site's stylesheet. The
         * guard tested the attribute's value, and '' is falsy, so an element
         * hidden on one pass was treated as un-hidden on the next. The
         * isolate is deliberately not one-shot (it re-runs on each tick of the
         * settle interval, ~20 times over 7 seconds, so late-arriving siblings
         * are caught), and on the second pass it re-recorded the element's
         * display as it stood THEN — which was 'none', the value we had just
         * written. So every isolated sibling ended up with 'none' as its
         * "original", and restoring restored it to hidden. Forever.
         *
         * That is also why this looked fine on Forward Day by Day: FDD has no
         * ISOLATE_TARGET, so nothing on it goes through this path.
         */
        /* PHOEBE'S OWN FURNITURE IS NEVER HIDDEN BY THE ISOLATE.
           The masthead is inserted as a child of <body>, and isolate() walks
           up from the kept block hiding every sibling at each level — so on
           the settle interval's SECOND pass (350ms in) it hid the masthead,
           and masthead() would not put it back because it early-returns when
           one already exists. The result was a title that appeared for a third
           of a second and then vanished, which is worse than never drawing it:
           it looks like the page moved. */
        if (el && el.className && String(el.className).indexOf('phoebe-reader-') === 0) return;
        if (!el || el.hasAttribute('data-phoebe-hid')) return;
        el.setAttribute('data-phoebe-hid', el.style.display || '');
        el.style.setProperty('display', 'none', 'important');
        hiddenByReader.push(el);
      }
      function setHiddenForReader(on) {
        for (var i = 0; i < hiddenByReader.length; i++) {
          var el = hiddenByReader[i];
          if (on) el.style.setProperty('display', 'none', 'important');
          else el.style.setProperty('display', el.getAttribute('data-phoebe-hid') || '');
        }
      }

      /**
       * TODAY'S PRAYER, BY ITS DATE (owner, 2026-09-19: "The reader would need
       * to just show that days prayer").
       *
       * Each card's date sits on its own bar in the page's words — "Saturday,
       * September 19, 2026" — so the card whose bar reads today's LOCAL date,
       * written the same way, is today's. The page runs on Taizé's clock and
       * can lag a reader west of it, so with no card for today the NEWEST date
       * on the page is kept instead: an earlier prayer, never a blank page.
       * data-phoebe-taize says which it was ("today" or "newest").
       *
       * Found by the date's own text, not by the site's utility classes
       * (bg-orange-300, grid-cols-3), which are styling and can change.
       */
      var TAIZE_MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December'];
      function taizePick() {
        if (document.querySelector('.phoebe-taize-today')) return;
        var sec = document.getElementById('daily-prayers-of-brother-matthew');
        if (!sec) return;
        var today = '';
        try { today = new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' }); } catch (e) {}
        var exact = null, newest = null, newestKey = -1;
        /* SPAN TOO, AND THE BAR IS NO LONGER THE LEAF. Taizé turned the date bar
           into a carousel (seen 2026-11-05): the date now sits in a <span> between
           two arrow <button>s, so "a leaf div whose whole text is the date"
           matched nothing. No card was marked, the isolate had nothing to keep,
           and the reader showed their whole page instead of the day's prayer. */
        var nodes = sec.querySelectorAll('div,span');
        for (var i = 0; i < nodes.length; i++) {
          var el = nodes[i];
          if (el.children.length) continue;
          var t = (el.textContent || '').replace(/\\s+/g, ' ').trim();
          var m = /^(Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday), ([A-Z][a-z]+) (\\d{1,2}), (\\d{4})$/.exec(t);
          if (!m) continue;
          /* Climb to the element holding the date AND NOTHING ELSE — their date
             bar. That was this leaf itself before the carousel; now it is a level
             or two up. The card is whatever holds the bar, in either markup. */
          var bar = el;
          while (bar.parentElement && bar.parentElement !== sec
                 && (bar.parentElement.textContent || '').replace(/\\s+/g, ' ').trim() === t) bar = bar.parentElement;
          if (!bar.parentElement || bar.parentElement === sec) continue;
          var found = { card: bar.parentElement, date: bar };
          if (t === today) { exact = found; break; }
          var key = Number(m[4]) * 10000 + (TAIZE_MONTHS.indexOf(m[2]) + 1) * 100 + Number(m[3]);
          if (key > newestKey) { newestKey = key; newest = found; }
        }
        var pick = exact || newest;
        if (!pick) return;
        pick.card.classList.add('phoebe-taize-today');
        pick.card.setAttribute('data-phoebe-taize', exact ? 'today' : 'newest');
        pick.date.classList.add('phoebe-taize-date');
        for (var c = pick.card.firstElementChild; c; c = c.nextElementSibling) {
          if (c === pick.date) continue;
          if (c.querySelector('svg') && !(c.textContent || '').trim()) c.classList.add('phoebe-taize-marks');
          else c.classList.add('phoebe-taize-text');
        }
      }

      function isolate() {
        if (!ISOLATE_TARGET) return;
        var post = document.querySelector(ISOLATE_TARGET);
        if (!post) return;
        /**
         * NOT ONE-SHOT. This used to mark the post `data-phoebe-isolated` on
         * its first successful walk and bail on every later call — which meant
         * any sibling that arrived AFTER that first pass was never hidden.
         * SSJE streams the rest of its page in behind the post feed, so
         * "About Brother, Give Us A Word" appeared or didn't depending on
         * which side of the first run it landed — it survived one build and
         * vanished in the next with no code change between them. That is the
         * worst kind of bug to chase and the easiest to prevent: the walk is
         * idempotent (hideForReader no-ops on an element it has already
         * hidden), so it simply runs again on each pass of the interval.
         */
        var node = post;
        while (node && node !== document.documentElement) {
          clearForReader(node);
          var parent = node.parentElement;
          if (parent && parent !== document.documentElement) {
            var kids = parent.children;
            for (var i = 0; i < kids.length; i++) {
              if (kids[i] !== node) hideForReader(kids[i]);
            }
          }
          node = parent;
        }
      }

      /**
       * Forward Day by Day, trimmed WITHOUT an isolate.
       *
       * Owner's list: "the date, the feast if there is one, the scripture,
       * the reflection, the moving forward, and the pray for the diocese of
       * blank, and then just leave everything else off." All of those are
       * children of `article.fdd`, in that order, so the only DOM edits here
       * are inside that article plus one sibling section — nothing that
       * Ionic's layout depends on.
       *
       * A paragraph of the day's office citations ("Ps 20, 21:1-7 … | Job 9:1
       * … | Acts 11:1-18") trails after the diocese line. Anchored on the
       * PRAY line rather than on position, because a day without a feast
       * shifts everything up by one.
       */
      function fddTrim() {
        /* THE READER'S OWN OFF SWITCH APPLIES HERE TOO.
           Every other mutation site opens with this check; fddTrim did not,
           and the load-timer path below reaches it without passing through
           run(). Tap Standard while an Ionic page is still settling and the
           trim landed 400ms later, on a page the reader had just left. */
        if (!readerOn) return;
        var post = document.querySelector('article.fdd');
        if (!post || post.getAttribute('data-phoebe-trimmed')) return;
        var kids = post.children;
        var seenPray = false;
        for (var k = 0; k < kids.length; k++) {
          /* RECORDED, so Standard can put it back. This wrote the inline
             display directly and nothing went into hiddenByReader — so
             Standard handed back Forward Movement's page with the day's
             office citations permanently deleted from it, and toggling again
             never restored them (data-phoebe-trimmed makes the pass
             one-shot). The promo-block hide eleven lines down was always
             recorded; this loop was the inconsistency. */
          if (seenPray) hideForReader(kids[k]);
          else if (/^\\s*PRAY\\b/i.test(kids[k].textContent || '')) seenPray = true;
        }
        // "More from Forward Movement" — a promo block after the day's entry.
        var heads = document.querySelectorAll('h1, h2');
        for (var i = 0; i < heads.length; i++) {
          if (/More from Forward Movement/i.test(heads[i].textContent || '')) {
            var box = heads[i].closest ? (heads[i].closest('section, ion-card, article, div')) : null;
            if (box && box !== post) hideForReader(box);
          }
        }
        post.setAttribute('data-phoebe-trimmed', '1');
      }

      function run() {
        addStyle();
        // Re-applying the stylesheet must not re-enable it — addStyle only
        // creates the node once, but a late re-render can, and the media
        // attribute is what Standard turns off.
        if (!readerOn) {
          var st0 = document.getElementById('phoebe-reader');
          if (st0) st0.media = 'not all';
          return;
        }
        /**
         * NOTHING TO ISOLATE MEANS NOTHING TO RESTYLE.
         *
         * Every non-oremus arm keeps exactly one block (ISOLATE_TARGET) and
         * clears the backgrounds along its spine. The stylesheet, though, was
         * injected unconditionally and its shared head forces cream text on
         * `body` and on every `p`/`li` — so when the target was ABSENT the
         * page kept the publisher's white ground and got Phoebe's cream type
         * on top of it. Invisible text, not a theory: Sojourners' URL is
         * date-derived, and on a day they don't publish, the 404 page has no
         * `article.node-versevoice`.
         *
         * So the sheet stays off until the block it was written for is
         * actually on the page. The settle interval re-runs this, so a block
         * that streams in late still gets the reader a moment later — and a
         * page that never has one simply reads as the publisher built it,
         * which is the correct answer for an error page.
         */
        if (isTaize) taizePick();
        if (isEc) ecPick();
        if (isEcStudy) { studyPick(); studyPassage(); }
        var sheet = document.getElementById('phoebe-reader');
        if (!isOremus && ISOLATE_TARGET && !document.querySelector(ISOLATE_TARGET)) {
          if (sheet) sheet.media = 'not all';
          return;
        }
        if (sheet) sheet.media = '';
        if (isOremus) { tidy(); credit(); studyBack(); }
        else { isolate(); if (isFdd) fddTrim(); if (isSubstack) substackHead(); if (isTlc) tlcHead(); sourceNote(); saintCredit(); }
        masthead();
        /* Tells the native side the reader has taken the page — the loading
           veil waits for this on reader hosts (hideVeilWhenReaderReady). */
        document.documentElement.setAttribute('data-phoebe-reader-applied', '1');
      }
      if (document.readyState !== 'loading') run();
      document.addEventListener('DOMContentLoaded', run);
      // oremus paints in one pass, but a late stylesheet or a re-render
      // shouldn't undo the tidy — cheap re-checks, then stop. VCS lazy-loads
      // its images and viewers, so it needs the longer tail: the zoom viewer
      // it hides is built after first paint.
      var tries = 0;
      var limit = isOremus ? 6 : 20;
      var iv = setInterval(function () { run(); if (++tries > limit) clearInterval(iv); }, 350);
      /* The donation ask arrives several seconds in, well after the settle
         interval above has stopped — its own slower, longer watch. */
      if (isFdd) {
        var asks = 0;
        var askIv = setInterval(function () { fddNoThanks(); if (++asks > 30) clearInterval(askIv); }, 900);
        fddNoThanks();
      }
      /**
       * AND KEEP WATCHING <body> AFTER THE SETTLE ENDS. Substack raises its
       * subscribe panel on scroll — often well past the seven seconds above —
       * appended to <body> as two siblings: the dialog, which the stylesheet
       * hides by class, and a full-screen BACKDROP with a generated class name,
       * which nothing matched. So the page darkened with no panel in sight
       * (owner: "even though the popup didn't show the screen darkened").
       * A body-level childList observer is cheap (it fires only when body
       * gains a child) and re-runs the isolate, which hides any late sibling
       * of the kept block for as long as the reader is on.
       */
      if (!isOremus && window.MutationObserver) {
        var lateObserver = new MutationObserver(function () { if (readerOn) run(); killOverlays(); fddNoThanks(); });
        var armLate = function () { if (document.body) lateObserver.observe(document.body, { childList: true }); };
        if (document.body) armLate(); else document.addEventListener('DOMContentLoaded', armLate);
      }
      /**
       * SUBSTACK'S FULL-SCREEN OVERLAYS, IN BOTH VIEWS. Standard means the
       * page as published — but a modal that covers the whole viewport asking
       * for an email is not the page, and the owner met it the moment he
       * switched ("when I hit Standard there was a pop up"). Only elements
       * that are position:fixed AND cover at least 90% of the viewport in
       * both directions go: a sticky site header or a cookie strip is neither.
       * Substack only — every other host keeps its own furniture.
       */
      /**
       * FORWARD MOVEMENT'S DONATION ASK, DECLINED (owner, 2026-12-10: "if the
       * support our ministry comes up have it auto click no thanks").
       *
       * An Ionic alert raises itself a few seconds into a calendar page —
       * "Support our Ministry", with "No, thanks." and "Okay!" — and in a
       * reader opened to pray one collect it lands on top of the prayer. The
       * CANCEL button is the one taken, never the other: declining an ask on
       * someone's behalf costs them nothing, and accepting one would be a
       * choice that is not ours to make.
       *
       * Matched by the alert's own cancel ROLE and by the words on the button,
       * so an alert that is telling the reader something (an error, a prompt
       * they raised themselves) is left alone. Marked once, so a reader who
       * reopens the ask deliberately is not fought with.
       */
      function fddNoThanks() {
        if (!isFdd || !document.body) return;
        var alerts = document.querySelectorAll('ion-alert');
        for (var i = 0; i < alerts.length; i++) {
          var a = alerts[i];
          if (a.hasAttribute('data-phoebe-declined')) continue;
          if (!/support our ministry/i.test(a.textContent || '')) continue;
          var btns = a.querySelectorAll('button.alert-button-role-cancel, button.alert-button');
          for (var b = 0; b < btns.length; b++) {
            if (!/^\\s*no,?\\s*thanks/i.test(btns[b].textContent || '')) continue;
            a.setAttribute('data-phoebe-declined', '1');
            btns[b].click();
            break;
          }
        }
      }

      function killOverlays() {
        if (!isSubstack || !document.body) return;
        var kids = document.body.children;
        for (var i = 0; i < kids.length; i++) {
          var el = kids[i];
          if (el.tagName === 'SCRIPT' || el.tagName === 'STYLE' || el.hasAttribute('data-phoebe-overlay-killed')) continue;
          if (el.className && String(el.className).indexOf('phoebe-') === 0) continue;
          var cs = window.getComputedStyle(el);
          if (cs.position !== 'fixed') continue;
          var r = el.getBoundingClientRect();
          if (r.width >= window.innerWidth * 0.9 && r.height >= window.innerHeight * 0.9) {
            el.setAttribute('data-phoebe-overlay-killed', '1');
            el.style.setProperty('display', 'none', 'important');
          }
        }
        // Substack locks the body while its panel is up; nothing is up now.
        document.body.style.setProperty('overflow', 'auto', 'important');
      }
      killOverlays();
      // Landing the page on the right commentary is the NATIVE side's job
      // (scrollToDeepLinkedWork) — it already owns the retry ladder and the
      // "never move a page the reader has taken hold of" guard. Two scrollers
      // would fight each other.
      window.addEventListener('load', function () {
        /* run(), not the two calls by hand — run() is where the readerOn
           check lives, and hand-copying its body is what let this timer
           re-trim a page the reader had been switched off on. */
        setTimeout(function () { run(); }, 400);
      });
    })();
    """

    /** READER_ON_FOR, read out of the script itself, so there is one list. */
    private static let readerOnFor: [String] = {
        guard let r = readerJS.range(of: "READER_ON_FOR = '[^']*'", options: .regularExpression) else { return [] }
        let parts = readerJS[r].components(separatedBy: "'")
        return parts.count > 1 ? parts[1].split(separator: " ").map { $0.lowercased() } : []
    }()

    /** Has this publisher said yes to the reader view? */
    private static func readerAllowed(_ host: String) -> Bool {
        return readerOnFor.contains { host == $0 || host.hasSuffix("." + $0) }
    }

    private static let readerScript = WKUserScript(
        source: readerJS,
        injectionTime: .atDocumentStart,
        forMainFrameOnly: true
    )

    /**
     * CLOSE SUBSTACK'S SUBSCRIBE POPUP (owner, 2026-12-09: "once it loads to
     * close that popup … if a user starts scrolling it then gets dark and comes
     * up"). It arrives partway down a post, so this watches for it rather than
     * looking once, and presses its own close button. A popup the reader asked
     * for by tapping Subscribe is left alone, and a paywall isn't this dialog.
     * Android's copy is in ReaderActivity (SUBSTACK_POPUP_JS).
     */
    private static let substackPopupScript = WKUserScript(
        source: #"""
        (function(){
          if (window.__phoebeNoNag) return;
          window.__phoebeNoNag = true;
          var askedAt = 0;
          document.addEventListener('click', function(e){
            if (!e.isTrusted) return;
            var b = e.target && e.target.closest && e.target.closest('button,a');
            if (b && /subscribe/i.test(b.textContent || '')) askedAt = Date.now();
          }, true);
          function close(){
            var d = document.querySelector('[class*="subscribeDialog"]');
            if (!d || d.__phoebeSeen) return;
            if (Date.now() - askedAt < 4000) { d.__phoebeSeen = true; return; }
            var x = d.querySelector('button[aria-label="close" i]');
            if (x) { d.__phoebeSeen = true; x.click(); }
          }
          new MutationObserver(close).observe(document.documentElement, { childList: true, subtree: true });
          close();
        })();
        """#,
        injectionTime: .atDocumentEnd,
        forMainFrameOnly: true
    )

    /**
     * CAC'S TODAY'S MEDITATION, ONE TAP (owner, 2026-12-09: "build phoebe to go
     * to that page and click todays meditation").
     *
     * Our server can no longer read CAC's feed (their site answers it with a
     * bot check), so /api/cac/today lands on their Daily Meditations page. In
     * the reader that page is open in a real browser, and it carries a "Read
     * Today's Meditation" button — this presses it. Once per reader, so going
     * back to that page deliberately stays there; if the button ever changes,
     * nothing happens and the page is simply shown. Mirrored in Android's
     * ReaderActivity (CAC_TODAY_JS).
     */
    private static let cacTodayScript = WKUserScript(
        source: """
        (function () {
          var h = location.hostname, p = location.pathname;
          if (h !== 'cac.org' && h !== 'www.cac.org') return;
          if (p !== '/daily-meditations/' && p !== '/daily-meditations') return;
          var KEY = 'phoebe-cac-today';
          try { if (sessionStorage.getItem(KEY)) return; } catch (e) {}
          var tries = 0;
          function go() {
            var links = document.querySelectorAll('a[href*="/daily-meditations/"]');
            for (var i = 0; i < links.length; i++) {
              var t = (links[i].textContent || '').toLowerCase();
              if (t.indexOf('read today') !== -1 && t.indexOf('meditation') !== -1) {
                try { sessionStorage.setItem(KEY, '1'); } catch (e) {}
                location.replace(links[i].href);
                return;
              }
            }
            if (++tries < 40) setTimeout(go, 250);
          }
          go();
        })();
        """,
        injectionTime: .atDocumentEnd,
        forMainFrameOnly: true
    )

    private static let cookieHideScript = WKUserScript(
        source: cookieHideJS,
        injectionTime: .atDocumentStart,
        forMainFrameOnly: true
    )

    // When present() hands us a web view that was already loading in the
    // background (preloaded from the home screen), we adopt it instead of
    // creating + loading a fresh one — so the page is on screen instantly.
    /** One top-left button reading "Back" instead of "Done" — see the JS side's
     *  OpenOpts.back. Only consulted on the article (lightChrome) path, which
     *  is already "one button and nothing else". */
    var backChrome = false
    /**
     * A BUTTON AT THE FOOT OF THE PAGE that ends the reading and says what
     * comes next (owner, 2026-12-12: "At the bottom of the reader, why don't
     * we have a button that says take quiz? … same thing on feast"). Tapping
     * it closes the reader with dismissAction "action"; the app reads that
     * from phoebe:browserfinished and goes on. nil = no button.
     */
    var bottomActionTitle: String?
    private var bottomActionButton: UIButton?

    /** Set the moment the reader pans the page — see scrollToDeepLinkedWork.
     *  Sticky, deliberately: checking `isDragging` only at the instant a retry
     *  fires misses somebody who scrolled and came to rest between two of
     *  them, and being yanked back to the top mid-read is the very complaint
     *  that scroll exists to answer. */
    private var readerMovedPage = false
    /** The "couldn't load" panel, when the initial navigation failed. */
    private var loadFailureView: UIView?
    @objc private func noteReaderMovedPage() { readerMovedPage = true }

    private let preloadedWebView: WKWebView?
    /**
     * THE PHONE'S OWN SAVED COPY, FOR WHEN THE LIVE PAGE CAN'T BE REACHED.
     *
     * The live page is always tried first (owner, 2026-12-22). This copy, which
     * the phone fetched from the publisher itself and kept as a browser keeps
     * an offline page, is shown only when that load fails: no connection, no
     * answer in time, or the site answering with an error. Nothing is taken
     * out of it or restyled. The original URL is the base, so its links
     * resolve as they would have.
     */
    private let savedHTML: String?
    /** Set once the saved copy has been put up, so it is never tried twice. */
    private var savedCopyShown = false
    /** How long the live page gets when there is a copy to fall back on. */
    private static let liveLoadTimeout: TimeInterval = 12

    /** Show the saved copy, if there is one for this page. Only while nothing
     *  has loaded yet: once the live page is up, a link in it that fails is
     *  that link's failure, not a reason to go back to the copy. */
    private func showSavedCopy() -> Bool {
        guard !savedCopyShown, webView.backForwardList.currentItem == nil, let html = savedHTML, !html.isEmpty else { return false }
        savedCopyShown = true
        webView.loadHTMLString(html, baseURL: url)
        return true
    }

    init(url: URL, preloadedWebView: WKWebView? = nil, savedHTML: String? = nil) {
        self.url = url
        self.preloadedWebView = preloadedWebView
        self.savedHTML = savedHTML
        super.init(nibName: nil, bundle: nil)
    }
    required init?(coder: NSCoder) { fatalError("init(coder:) has not been implemented") }

    // Factory used by BOTH the live VC and the preloader, so a preloaded web
    // view is configured identically (shared cookie jar, consent-banner hiding,
    // dark chrome) to one created on demand.
    static func makeConfiguration() -> WKWebViewConfiguration {
        let config = WKWebViewConfiguration()
        config.allowsInlineMediaPlayback = true
        config.websiteDataStore = WKWebsiteDataStore.default()   // persistent
        let content = WKUserContentController()
        content.addUserScript(cookieHideScript)
        // Phoebe's reader view — self-gates on the oremus hostname (see readerJS).
        // Register before the first reader paint — see readerFontsRegistered.
        _ = Self.readerFontsRegistered
        content.addUserScript(readerScript)
        content.addUserScript(cacTodayScript)
        content.addUserScript(substackPopupScript)
        content.addUserScript(veniteFindScript)
        config.userContentController = content
        return config
    }

    // Owner: "we want all forward pages to open in light mode" — any URL on
    // Forward Movement's site (forwardmovement.org, prayer.forwardmovement.org,
    // etc.), regardless of which feature opened it. Host-based rather than a
    // per-call-site flag so a NEW forwardmovement.org link (e.g. a future
    // reading page) gets this automatically without another wiring change.
    /**
     * GRIST IS HERE FOR A DIFFERENT REASON, and it is worth writing down.
     *
     * Owner: "make the grist backround and header match the dark brwon of the
     * page … unless we can get a light version that isnt dark brown."
     *
     * We can. The dark brown is not Grist's design — it is Grist's DARK-MODE
     * design. The Daily is an HTML email, and its template carries a `.darkmode`
     * class whose rules paint rgb(60, 56, 48) under `@media (prefers-color-
     * scheme: dark)`. This view forces .dark on itself so most sites match the
     * app, which is what asked Grist for the brown in the first place. Stop the
     * dark cascade at the web view and the same URL renders the light
     * newsletter — measured on the live page, both ways, before changing this.
     *
     * So the answer to "unless" is yes, and the brown never needed matching.
     */
    static func forcesLightMode(_ url: URL) -> Bool {
        guard let host = url.host?.lowercased() else { return false }
        if host == "grist.org" || host.hasSuffix(".grist.org") { return true }
        return host == "forwardmovement.org" || host.hasSuffix(".forwardmovement.org")
    }

    /**
     * SPACE GROTESK ON OREMUS (owner, 2026-12-16: "some of the reader views
     * were also not showing in space grotesk"). bible.oremus.org sends
     * `Content-Security-Policy: default-src 'self'`, which refuses the
     * data: font the reader stylesheet carries, so every Scripture reading
     * fell back to the system sans. A policy sent as a HEADER only binds a
     * page loaded from the network: fetched here and handed to the web view
     * with its own URL as the base (the path the offline reader already
     * uses), the page is the same page, its links still resolve, and the font
     * loads. Anything that goes wrong falls back to the ordinary load.
     */
    static func loadReaderURL(_ wv: WKWebView, _ url: URL, timeout: TimeInterval = 60) {
        let request = URLRequest(url: url, timeoutInterval: timeout)
        // Only the reader's font needed this; without the reader, a plain load.
        guard url.host?.lowercased() == "bible.oremus.org", readerAllowed("bible.oremus.org") else {
            wv.load(request)
            return
        }
        var req = URLRequest(url: url, timeoutInterval: 15)
        req.setValue("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1", forHTTPHeaderField: "User-Agent")
        URLSession.shared.dataTask(with: req) { [weak wv] data, response, _ in
            let ok = (response as? HTTPURLResponse).map { (200..<300).contains($0.statusCode) } ?? false
            let html = ok ? data.flatMap { String(data: $0, encoding: .utf8) ?? String(data: $0, encoding: .isoLatin1) } : nil
            DispatchQueue.main.async {
                guard let wv else { return }
                if let html, !html.isEmpty {
                    wv.loadHTMLString(html, baseURL: url)
                } else {
                    wv.load(request)
                }
            }
        }.resume()
    }

    /**
     * WHEN OREMUS IS DOWN (owner, 2026-12-24: "What if it showed the passage
     * in Venite … and scrolled to the part?" / "Lectionary page has Sunday
     * lessons"). oremus lost its database and answered every passage with
     * "failed to connect to database" under a 200, which the reader showed as
     * the reading — in the Office, the quizzes, everywhere.
     *
     * The same passage is then looked for on Venite, in the NRSV, in order:
     * today's Daily Readings, last Sunday's (today's, on a Sunday) and next
     * Sunday's lectionary page. veniteFindScript scrolls to the reading on
     * the page that has it and moves on to the next page when it doesn't.
     * Past all three, Bible Gateway's NRSVue, which can show any passage.
     *
     * Asked for by settleOremusPage, once the live page has arrived without
     * its passage.
     * Checked against the live pages on 2026-12-24.
     */
    static func oremusFallbackURL(for url: URL, now: Date = Date()) -> URL? {
        guard let passage = URLComponents(url: url, resolvingAgainstBaseURL: false)?
            .queryItems?.first(where: { $0.name == "passage" })?.value,
              !passage.isEmpty else { return nil }
        var allowed = CharacterSet.alphanumerics
        allowed.insert(charactersIn: "-._~")
        func enc(_ s: String) -> String { s.addingPercentEncoding(withAllowedCharacters: allowed) ?? s }

        var gateway = URLComponents(string: "https://www.biblegateway.com/passage/")!
        gateway.queryItems = [URLQueryItem(name: "search", value: passage), URLQueryItem(name: "version", value: "NRSVUE")]
        guard var chain = gateway.url?.absoluteString else { return nil }

        let cal = Calendar.current
        func day(_ d: Date) -> String {
            let c = cal.dateComponents([.year, .month, .day], from: d)
            return "\(c.year ?? 0)-\(c.month ?? 0)-\(c.day ?? 0)"   // Venite's own links aren't zero-padded
        }
        let today = cal.startOfDay(for: now)
        let weekday = cal.component(.weekday, from: today)            // 1 = Sunday
        let lastSunday = cal.date(byAdding: .day, value: -(weekday - 1), to: today) ?? today
        let nextSunday = cal.date(byAdding: .day, value: 7, to: lastSunday) ?? today
        let pages = [
            "https://www.venite.app/daily-readings/\(day(today))?kalendar=bcp1979",
            "https://www.venite.app/lectionary/\(day(lastSunday))",
            "https://www.venite.app/lectionary/\(day(nextSunday))",
        ]
        for page in pages.reversed() {
            chain = "\(page)#phoebe-find=\(enc(passage))&phoebe-then=\(enc(chain))"
        }
        return URL(string: chain)
    }

    /** Finds the reading oremusFallbackURL asked for on a Venite page and
     *  scrolls to it, or goes on to the next page in the chain. */
    private static let veniteFindScript = WKUserScript(
        source: veniteFindJS,
        injectionTime: .atDocumentStart,
        forMainFrameOnly: true
    )

    /** Only on venite.app, and only for a page opened with #phoebe-find= (or
     *  the same page once Venite's router has tidied the fragment away). */
    private static let veniteFindJS = #"""
        (function () {
          var h = location.hostname;
          if (h !== 'venite.app' && h !== 'www.venite.app') return;
          var KEY = 'phoebe-venite-find';
          var job = null;
          var m = /[#&]phoebe-find=([^&]*)(?:&phoebe-then=([^&]*))?/.exec(location.hash);
          if (m) {
            job = { find: decodeURIComponent(m[1]), then: m[2] ? decodeURIComponent(m[2]) : '', path: location.pathname };
            try { sessionStorage.setItem(KEY, JSON.stringify(job)); } catch (e) {}
            try { history.replaceState(history.state, '', location.pathname + location.search); } catch (e) {}
          } else {
            try { job = JSON.parse(sessionStorage.getItem(KEY) || 'null'); } catch (e) {}
            if (!job || job.path !== location.pathname) return;
          }
          try { sessionStorage.removeItem(KEY); } catch (e) {}

          function next() { if (job.then) location.replace(job.then); }
          /* Every reference in a line, as [number, book, chapter, verse]. The
             labels run together ("The GospelJohn 1:1-18"), so a book starts at
             its capital, and the 1 of "The Epistle1 John" is John's. No lookbehind: iOS before 16.4 cannot parse it. */
          function refs(text) {
            var re = /([1-3]?)\s*([A-Z][a-z]+)\.?\s*(?![1-3]\s+[A-Z])(\d+)(?:\s*:\s*(\d+))?/g, out = [], x;
            while ((x = re.exec(text))) out.push([x[1], x[2].toLowerCase(), x[3], x[4] || '']);
            return out;
          }
          /* "Isa" is Isaiah and "Jn" is John; "Job" is not John. */
          function within(a, b) {
            if (a[0] !== b[0]) return false;
            for (var i = 0, k = 0; k < b.length && i < a.length; k++) if (a[i] === b[k]) i++;
            return i === a.length;
          }
          var want = refs(job.find)[0];
          if (!want) { next(); return; }
          function has(text) {
            return refs(text).some(function (f) {
              return f[0] === want[0] && f[2] === want[2] && (within(f[1], want[1]) || within(want[1], f[1])) &&
                (!want[3] || !f[3] || f[3] === want[3]);
            });
          }

          function labels(root, out) {
            var all = root.querySelectorAll('ldf-label-bar, ldf-heading, h1, h2, h3');
            for (var i = 0; i < all.length; i++) out.push(all[i]);
            var els = root.querySelectorAll('*');
            for (var j = 0; j < els.length; j++) if (els[j].shadowRoot) labels(els[j].shadowRoot, out);
            return out;
          }
          function top(el) {
            while (el) {
              if (el.tagName && el.tagName.toLowerCase() === 'article') return el;
              el = el.parentNode || (el.host || null);
            }
            return null;
          }

          var started = Date.now(), lastCount = -1, stableSince = Date.now(), done = false;
          function tick() {
            if (done) return;
            var ls = labels(document, []);
            var hasReadings = false;
            for (var i = 0; i < ls.length; i++) {
              var t = (ls[i].textContent || '').replace(/\s+/g, ' ');
              /* A reading itself, not the page's own "Lessons" heading, which is
                 there before any reading has loaded. */
              if (/Lesson|Gospel|Epistle|Psalm/i.test(t) && refs(t).length) hasReadings = true;
              if (has(t)) {
                done = true;
                var target = top(ls[i]) || ls[i];
                target.scrollIntoView({ block: 'start' });
                setTimeout(function () { target.scrollIntoView({ block: 'start' }); }, 600);
                window.__phoebeVeniteFound = (ls[i].textContent || '').replace(/\s+/g, ' ').trim();
                return;
              }
            }
            if (ls.length !== lastCount) { lastCount = ls.length; stableSince = Date.now(); }
            var settled = hasReadings && Date.now() - stableSince > 2500;
            if (settled || Date.now() - started > 15000) {
              done = true;
              window.__phoebeVeniteFound = '';
              next();
              return;
            }
            setTimeout(tick, 250);
          }
          if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', tick);
          else tick();
        })();
        """#

    static func makeWebView() -> WKWebView {
        let wv = WKWebView(frame: .zero, configuration: makeConfiguration())
        wv.translatesAutoresizingMaskIntoConstraints = false
        // Off so the left screen edge is free for our swipe-to-dismiss; web
        // history is reachable via the bottom toolbar's back button instead.
        wv.allowsBackForwardNavigationGestures = false
        wv.backgroundColor = PhoebeBrowserColor.bar
        wv.isOpaque = false
        // No pageZoom (owner, after seeing it): venite.app already sizes its
        // own liturgy, and scaling the whole page pushed the Long/Short and
        // Rite II/EOW pickers toward the edges without making the prose easier
        // to read. Left at 1.0 so the site's own typography stands.
        return wv
    }

    deinit {
        progressObservation?.invalidate()
    }

    override func viewDidDisappear(_ animated: Bool) {
        super.viewDidDisappear(animated)
        // No isBeingDismissed check — this VC is the ROOT of a navigation
        // controller that's what's actually presented (see the class header),
        // and isBeingDismissed reads false on a child even while the nav
        // controller containing it genuinely is being dismissed. viewDidDisappear
        // still fires correctly on children when their container is dismissed,
        // so it alone — guarded to fire once — is the reliable signal here.
        guard !dismissFired else { return }
        dismissFired = true
        // Leaving VIA an Options action is not finishing the office. UIKit runs
        // viewDidDisappear BEFORE a dismiss completion, so "Change format" and
        // "Listen to the office" fired browserfinished first — and the web
        // side's return handler credited the office and navigated home, for an
        // office the person had just said they wanted to pray a different way.
        if handingOff { return }
        if let onDismissAction { onDismissAction(dismissAction) } else { onDismiss?() }
    }

    override func viewDidLoad() {
        super.viewDidLoad()
        defer { buildBottomAction() }
        // Dark chrome to match the app. Forcing .dark also makes the web
        // content report prefers-color-scheme: dark, so dark-capable sites
        // render dark too.
        overrideUserInterfaceStyle = .dark
        view.backgroundColor = PhoebeBrowserColor.bar

        // The bar's centre names the WEBSITE (see refreshSiteTitle).
        title = nil

        // ── Top bar: back-to-app (left) + open-in-Safari (right). ──
        // A labelled "‹ Back" so it clearly reads as returning to Phoebe,
        // distinct from the web-history back chevron in the bottom toolbar.
        // Named appBackButton (not backButton) — `backButton` is already the
        // bottom-bar web-history item; reusing the name shadows it.
        // Owner: "can we change the ✕ to a Done pill." A bare glyph reads as
        // "discard"; leaving an office you have just prayed is a completion,
        // and the word says so. A filled pill also gives it a real tap target
        // at the top of a long scrolling page.
        //
        // A PLAIN bar button item, deliberately — not a UIButton in a
        // customView. Owner: "fix the Done button, don't need the borders, no
        // green shading", then "should be as wide as Options".
        //
        // Both were symptoms of the same thing. iOS draws bar buttons as filled
        // capsules, and it sizes and insets them itself; a customView opts out
        // of all of that, so Done was carrying a hand-rolled border and tint
        // that fought the system capsule, sized by its own content insets, and
        // pushed hard against the screen edge while Options — a real bar item —
        // sat properly inset. Matching the KIND of control is what makes the two
        // match; setting a width would only have matched them at one font size.
        //
        // .plain, NOT .done. Owner: "why is the Done button blue?" A .done item
        // is the PROMINENT variant: iOS fills it with the system accent and it
        // ignores the navigation bar's tintColor entirely. Options is a plain
        // item, so while their styles differed the two could not have matched
        // whatever colour was set. Both are plain now, and applyChrome tints
        // each of them explicitly.
        // Owner: "take the settings and the X button out of the top right
        // and move the Next button in the top left to the top right." No
        // left item at all for officeChrome now — leaving is the edge-swipe
        // dismiss (still wired below) or the bottom pill's own Back/Next.
        if officeChrome {
            navigationItem.leftBarButtonItem = nil
        } else {
            // "Done" finishes a reading; "Back" leaves a page you stepped
            // sideways into. Visio Divina's closing card offers the commentary
            // that way — calling that "Done" would claim a completion the tap
            // never was.
            let leftTitle = backChrome ? "Back" : "Done"
            let doneItem = UIBarButtonItem(title: leftTitle, style: .plain, target: self, action: #selector(close))
            doneItem.accessibilityLabel = leftTitle
            self.doneItem = doneItem
            navigationItem.leftBarButtonItem = doneItem
        }

        // Owner: "at the top right could it be Options, and that brings down a
        // dropdown — kind of similar to the settings of the office slideshow."
        //
        // Praying the office on venite.app used to be a one-way trip: the only
        // controls were Safari and back. These are the three things someone
        // actually reaches for mid-office, and each hands off to the surface
        // that owns it rather than trying to reproduce it in here.
        let optionsItem = UIBarButtonItem(
            title: "Options",
            image: nil,
            primaryAction: nil,
            menu: UIMenu(children: [
                UIAction(title: "Configure office", image: UIImage(systemName: "slider.horizontal.3")) { [weak self] _ in
                    // Venite's own settings page — same site, so it stays in
                    // this browser rather than bouncing out and back.
                    guard let url = URL(string: "https://www.venite.app/home") else { return }
                    self?.webView.load(URLRequest(url: url))
                },
                UIAction(title: "Change format", image: UIImage(systemName: "arrow.triangle.2.circlepath")) { [weak self] _ in
                    self?.handingOff = true
                    self?.dismiss(animated: true) { self?.onChangeFormat?() }
                },
                UIAction(title: "Listen to the office", image: UIImage(systemName: "waveform")) { [weak self] _ in
                    self?.handingOff = true
                    self?.dismiss(animated: true) { self?.onListen?() }
                },
                UIAction(title: "Open in Safari", image: UIImage(systemName: "safari")) { [weak self] _ in
                    self?.openInSafari()
                },
            ])
        )
        optionsItem.accessibilityLabel = "Options"
        self.optionsItem = optionsItem
        /** The pages Phoebe's reader view knows how to restyle — the only
         *  ones where a Standard/Reader toggle would do anything. Kept beside
         *  readerJS's hostname gate; add to both or the button appears over a
         *  page it can't change (or, worse, doesn't appear over one it can). */
        let isReaderHost = Self.isReaderPage(url)
        if officeChrome {
            // Owner: "take the settings and the X button out of the top
            // right and move the Next button ... to the top right." Gear
            // and close X are gone; Next lives here instead (and still at
            // the bottom pill too, alongside Back).
            let nextItem = UIBarButtonItem(title: "Next →", style: .plain, target: self, action: #selector(officeNavNext))
            nextItem.accessibilityLabel = "Next"
            self.doneItem = nextItem
            navigationItem.rightBarButtonItem = nextItem
            // On a page of ours the centre is the practice's own name; on a
            // publisher's it is theirs (see refreshSiteTitle, below).
            title = officeTitleText
            // "Standard" flips the reading back to the page as the site
            // styles it; "Reader" brings Phoebe's view back. It began in the
            // top LEFT ("in the left top corner have some button that says
            // standard") and moved here on the owner's later word — "we need
            // the standard button in the top right". Right-hand items render
            // right-to-left, so Next keeps the corner it was moved to and
            // Standard sits just inside it.
            //
            // oremus and VCS — the two pages the reader view knows how to
            // restyle (see readerJS's hostname gate). Everywhere else the
            // button would toggle nothing.
            if isReaderHost {
                // Titled from the remembered state, not hardcoded — the button
                // names what tapping it will DO, and it can start either way.
                let standardItem = makeStandardItem()
                // …and the aA. It was built only by refreshReaderChrome, which
                // skips pages whose Standard button this bar already made — so
                // the office chrome (a Visio reading) never had it (owner,
                // 2026-09-12: "the new text adjusts on readers don't work").
                navigationItem.rightBarButtonItems = [nextItem] + (standardItem.map { [$0] } ?? []) + [makeDisplayItem()]
            }
        } else if isArticle {
            // No Options, no Reader button — owner reverted both. Every
            // Options item is about praying an office; on a newsletter they
            // are meaningless at best and actively wrong at worst ("Listen to
            // the office" would start a liturgy podcast over a Rohr
            // meditation). onOpenReaderView / openReaderMode / presentReaderView
            // are left wired below (harmless, unreachable from here) rather
            // than torn back out, in case Reader comes back later.
            // …EXCEPT on a page the reader view restyles. SSJE's "Brother,
            // Give Us A Word" opens with this chrome, and the owner asked for
            // the toggle here too — "put standard in the top right" — so a
            // reader who wants the rest of the page (the fuller post, the
            // subscribe form) can have it back in one tap.
            // "Previous" — the last issues of a newsletter, where the caller
            // passed them. A menu of titles, like the office's section
            // picker; each loads in place so Done still finishes the reading.
            var previousItem: UIBarButtonItem? = nil
            if !previousIssues.isEmpty {
                let actions = previousIssues.map { issue in
                    UIAction(title: issue.title) { [weak self] _ in
                        self?.webView.load(URLRequest(url: issue.url))
                    }
                }
                let item = UIBarButtonItem(title: "Previous", image: nil, primaryAction: nil, menu: UIMenu(children: actions))
                item.accessibilityLabel = "Previous issues"
                previousItem = item
            }
            if isReaderHost {
                // Titled from the state, not hardcoded: the reader can be off
                // when this chrome is built, and a button labelled "Standard"
                // over an already-standard page names the wrong action.
                // TOP RIGHT, beside Previous (owner, 2026-09-04, final word:
                // "move the Standard/Reader button to the right to be next to
                // Previous"). Right-hand items render right-to-left, so
                // Previous keeps the corner and Standard sits just inside it.
                let standardItem = makeStandardItem()
                // The aA beside Standard here too — see the office chrome above.
                navigationItem.rightBarButtonItems = (previousItem.map { [$0] } ?? []) + (standardItem.map { [$0] } ?? []) + [makeDisplayItem()]
            } else {
                navigationItem.rightBarButtonItem = previousItem
            }
            title = nil
        } else if Self.isTrackPage(url) {
            /**
             * TWO EXITS, and the owner's own words for each: Back on the left
             * "to take you to pick a different song", Done on the right, which
             * logs it and goes on to the closing prompt. Both dismiss; what
             * differs is what the app does next, which it learns from the
             * action this sends with the close (see onDismissAction).
             *
             * The page's own heading names the track, so the bar's centre
             * stays empty here as on every page of ours.
             */
            let backItem = UIBarButtonItem(title: "Back", style: .plain, target: self, action: #selector(closeAsBack))
            backItem.accessibilityLabel = "Back to the catalogue"
            navigationItem.leftBarButtonItem = backItem
            let doneItem = UIBarButtonItem(title: "Done", style: .plain, target: self, action: #selector(close))
            doneItem.accessibilityLabel = "Done"
            self.doneItem = doneItem
            navigationItem.rightBarButtonItem = doneItem
            title = nil
        } else if Self.isPhoebeWatchPage(url) {
            // Phoebe's own watch pages — a hymn or a video in the in-app
            // player (owner, 2026-09-19: "That options doesn't make sense at
            // the top"). Every Options item is about praying an office, and the
            // page carries its own Log button, so the right side stays empty.
            // Blank until the page names itself: the document starts out
            // titled "Phoebe", and the observer above swaps in the real name
            // (the course, the hymn) as soon as the page sets one.
            navigationItem.rightBarButtonItem = nil
            title = nil
        } else {
            // A plain office/Venite open. Every Options item genuinely
            // applies here.
            navigationItem.rightBarButtonItem = optionsItem
        }

        // ── WebView ── adopt a preloaded one when present (already loading in
        // the background, so it appears instantly), otherwise build a fresh
        // one. Either way we own it, so we drive the nav delegate + load.
        webView = preloadedWebView ?? BibleWebViewController.makeWebView()
        webView.navigationDelegate = self
        // Any pan on the page marks it as the reader's — see readerMovedPage.
        webView.scrollView.panGestureRecognizer.addTarget(self, action: #selector(noteReaderMovedPage))
        // Owner: "we want all forward pages to open in light mode." The VC
        // itself forces .dark above (so prefers-color-scheme reads dark for
        // most sites, matching the app), but forwardmovement.org's own pages
        // are designed for light backgrounds — setting overrideUserInterfaceStyle
        // on the webView itself (not the VC) stops the .dark cascade at just
        // this view, without touching the surrounding dark chrome/toolbar.
        if BibleWebViewController.forcesLightMode(url) {
            webView.overrideUserInterfaceStyle = .light
        }
        /**
         * THE LEAF, PAINTED NATIVELY (owner: "can we put leaps at the back …
         * as the background, please? I've been asking for that for a while").
         *
         * It could never work from inside the page. oremus and the VCS both
         * serve `Content-Security-Policy: default-src 'self'`, which covers
         * img-src, so a background-image pointing at withphoebe.app is refused
         * before it is fetched — and a data: URI is refused too, since 'self'
         * does not include data:. Every attempt to weight the wash differently
         * was adjusting a gradient over a photograph that had never loaded,
         * which is why it kept coming back flat green.
         *
         * So the photograph goes UNDER the web view instead of inside it: an
         * image view and the deck's own wash sit behind, the page renders on a
         * transparent background (see the stylesheet), and nothing about it is
         * the page's business. Same move as the font — stop asking the host's
         * policy for permission to show our own asset.
         *
         * Only in reader mode: Standard view keeps the plain background, since
         * a site's own design should sit on its own ground.
         */
        let backdrop = UIImageView()
        backdrop.translatesAutoresizingMaskIntoConstraints = false
        backdrop.contentMode = .scaleAspectFill
        backdrop.clipsToBounds = true
        backdrop.alpha = 0.22
        if let leaf = Bundle.main.url(forResource: "leaf", withExtension: "jpg", subdirectory: "public/reader"),
           let img = UIImage(contentsOfFile: leaf.path) {
            backdrop.image = img
        }
        let wash = UIView()
        wash.translatesAutoresizingMaskIntoConstraints = false
        wash.isUserInteractionEnabled = false
        let washLayer = CAGradientLayer()
        // The practice decks' own weights — light enough at the top that the
        // leaf reads, heavy enough at the bottom that the text stays legible.
        washLayer.colors = [
            UIColor(red: 10/255, green: 26/255, blue: 16/255, alpha: 0.62).cgColor,
            UIColor(red: 10/255, green: 26/255, blue: 16/255, alpha: 0.80).cgColor,
            UIColor(red: 10/255, green: 26/255, blue: 16/255, alpha: 0.90).cgColor,
        ]
        washLayer.locations = [0, 0.55, 1]
        /**
         * THE QUIZ'S OWN GROUND for a Daily Quiz or Saints course reading
         * (owner, 2026-12-15: "can we have the color of the reader a little
         * lighter, or even a similar background to the rest of the quiz").
         * The quiz pages' radial-gradient(120% 80% at 50% 0%, #163a24 0%,
         * #091A10 60%), value for value, and no leaf: the reading looks like
         * the slide before it. Every other reader keeps the leaf and the wash.
         */
        if isQuizReading {
            backdrop.isHidden = true
            backdrop.alpha = 0
            /* LIGHTER THROUGHOUT (owner, 2026-12-15, on TestFlight: "didn't
               look any lighter"). The quiz's radial copied value for value
               put its only light under the header bar — measured on his
               screenshot, the text sat on #09180F, the old dark. A top-to-
               bottom wash starting at the quiz's lightest green keeps the
               whole reading lighter, still dark enough for #F0EDE6 text. */
            washLayer.type = .axial
            washLayer.startPoint = CGPoint(x: 0.5, y: 0)
            washLayer.endPoint = CGPoint(x: 0.5, y: 1)
            washLayer.colors = [
                PhoebeBrowserColor.quizGround.cgColor,
                UIColor(red: 18/255, green: 45/255, blue: 28/255, alpha: 1).cgColor,
                UIColor(red: 13/255, green: 34/255, blue: 21/255, alpha: 1).cgColor,
            ]
            // A tad darker (owner, 2026-12-16: "I think we overdid it"):
            // was #1E462C → (22,54,34) → (16,42,26).
            washLayer.locations = [0, 0.5, 1]
        }
        wash.layer.addSublayer(washLayer)
        readerBackdrop = backdrop
        readerWash = wash
        readerWashLayer = washLayer
        view.addSubview(backdrop)
        view.addSubview(wash)

        view.addSubview(webView)
        // Transparent so the leaf behind it shows through. The page's own
        // stylesheet clears its background to match; a site rendering its own
        // opaque background simply covers this, which is correct for Standard.
        webView.isOpaque = false
        webView.backgroundColor = .clear
        webView.scrollView.backgroundColor = .clear
        NSLayoutConstraint.activate([
            backdrop.topAnchor.constraint(equalTo: view.topAnchor),
            backdrop.bottomAnchor.constraint(equalTo: view.bottomAnchor),
            backdrop.leadingAnchor.constraint(equalTo: view.leadingAnchor),
            backdrop.trailingAnchor.constraint(equalTo: view.trailingAnchor),
            wash.topAnchor.constraint(equalTo: view.topAnchor),
            wash.bottomAnchor.constraint(equalTo: view.bottomAnchor),
            wash.leadingAnchor.constraint(equalTo: view.leadingAnchor),
            wash.trailingAnchor.constraint(equalTo: view.trailingAnchor),
        ])
        syncReaderBackdrop()
        // A preloaded page has already committed; give it the quiz ground now.
        applyQuizGround()

        progressView.translatesAutoresizingMaskIntoConstraints = false
        progressView.tintColor = PhoebeBrowserColor.tint
        progressView.trackTintColor = .clear
        progressView.alpha = 0
        view.addSubview(progressView)

        NSLayoutConstraint.activate([
            webView.topAnchor.constraint(equalTo: view.safeAreaLayoutGuide.topAnchor),
            webView.bottomAnchor.constraint(equalTo: view.bottomAnchor),
            webView.leadingAnchor.constraint(equalTo: view.leadingAnchor),
            webView.trailingAnchor.constraint(equalTo: view.trailingAnchor),

            progressView.topAnchor.constraint(equalTo: webView.topAnchor),
            progressView.leadingAnchor.constraint(equalTo: view.leadingAnchor),
            progressView.trailingAnchor.constraint(equalTo: view.trailingAnchor),
            progressView.heightAnchor.constraint(equalToConstant: 2),
        ])

        // ── Bottom bar: web back / forward · reload · share. ──
        backButton = UIBarButtonItem(
            image: UIImage(systemName: "chevron.left"),
            style: .plain, target: self, action: #selector(goBack)
        )
        backButton.accessibilityLabel = "Back"
        forwardButton = UIBarButtonItem(
            image: UIImage(systemName: "chevron.right"),
            style: .plain, target: self, action: #selector(goForward)
        )
        forwardButton.accessibilityLabel = "Forward"
        let reloadButton = UIBarButtonItem(
            image: UIImage(systemName: "arrow.clockwise"),
            style: .plain, target: self, action: #selector(reload)
        )
        reloadButton.accessibilityLabel = "Reload"
        let shareButton = UIBarButtonItem(
            image: UIImage(systemName: "square.and.arrow.up"),
            style: .plain, target: self, action: #selector(share)
        )
        shareButton.accessibilityLabel = "Share"
        // The Journal button is GONE. It dismissed the browser and fired
        // phoebe:open-journal — an event nothing in the web app listens for,
        // to a /journal route that no longer exists (the journal was removed).
        // So mid-office it closed the liturgy, lost the reader's place, and
        // opened nothing. It only ever "worked" because this whole controller
        // was unregistered until today; registering the plugin made a dead
        // button reachable.
        let flex = UIBarButtonItem(barButtonSystemItem: .flexibleSpace, target: nil, action: nil)
        let flex2 = UIBarButtonItem(barButtonSystemItem: .flexibleSpace, target: nil, action: nil)
        backButton.isEnabled = false
        forwardButton.isEnabled = false
        toolbarItems = [backButton, fixedSpace(16), forwardButton, flex, reloadButton, flex2, shareButton]

        // Progress bar bound to the load.
        progressObservation = webView.observe(\.estimatedProgress, options: [.new]) { [weak self] _, change in
            guard let self = self, let p = change.newValue else { return }
            self.progressView.setProgress(Float(p), animated: true)
            if p > 0 && p < 1 {
                UIView.animate(withDuration: 0.15) { self.progressView.alpha = 1 }
            }
        }
        // A preloaded web view is already loading/loaded — only kick off the
        // request for a freshly-built one, or for a warmed one whose own load
        // failed before it was opened (nothing in it, nothing on the way).
        if preloadedWebView == nil || (webView.url == nil && !webView.isLoading) {
            Self.loadReaderURL(webView, url, timeout: savedHTML == nil ? 60 : Self.liveLoadTimeout)
        }
        updateNavButtons()
        refreshSiteTitle()
        // Start in the chrome the caller expects, so the first frame is already
        // right; syncChromeToPage corrects it from the page's own background
        // once that paints.
        applyChrome(isLight: isArticle)

        // The veil goes on LAST so it covers the web view and the progress bar.
        loadingVeil.translatesAutoresizingMaskIntoConstraints = false
        // Owner: "I wanted it to be like how the office loads." The office
        // holds the splash leaf while it assembles, so this holds the same one
        // — the same asset, full-bleed, no spinner. A spinner says "the machine
        // is busy"; the leaf says the page is being made ready, which is the
        // same thing said in the app's own voice. The image is what the eye
        // reads, so the background colour behind it only matters if the asset
        // is ever missing.
        loadingVeil.backgroundColor = .black
        loadingVeil.clipsToBounds = true
        veilImage.translatesAutoresizingMaskIntoConstraints = false
        veilImage.contentMode = .scaleAspectFill
        loadingVeil.addSubview(veilImage)
        veilSpinner.translatesAutoresizingMaskIntoConstraints = false
        veilSpinner.startAnimating()
        loadingVeil.addSubview(veilSpinner)
        // Hosted on the NAVIGATION CONTROLLER's view, not this one. Owner: "the
        // splash needs to go over the top bar." A view controller's own view
        // begins below the navigation bar, so a veil added there left Done,
        // Options and the title sitting on a black strip above the leaf — the
        // chrome of a page you cannot see yet, which is the half-loaded look
        // the veil exists to hide. The nav controller's view is the whole
        // screen, bar included.
        let veilHost: UIView = navigationController?.view ?? view
        veilHost.addSubview(loadingVeil)
        NSLayoutConstraint.activate([
            loadingVeil.topAnchor.constraint(equalTo: veilHost.topAnchor),
            loadingVeil.bottomAnchor.constraint(equalTo: veilHost.bottomAnchor),
            loadingVeil.leadingAnchor.constraint(equalTo: veilHost.leadingAnchor),
            loadingVeil.trailingAnchor.constraint(equalTo: veilHost.trailingAnchor),
            veilImage.topAnchor.constraint(equalTo: loadingVeil.topAnchor),
            veilImage.bottomAnchor.constraint(equalTo: loadingVeil.bottomAnchor),
            veilImage.leadingAnchor.constraint(equalTo: loadingVeil.leadingAnchor),
            veilImage.trailingAnchor.constraint(equalTo: loadingVeil.trailingAnchor),
            veilSpinner.centerXAnchor.constraint(equalTo: loadingVeil.centerXAnchor),
            // Centred (owner). The office sits its ring low because there is a
            // versicle above it to read; this splash is the leaf alone, so the
            // middle is where the eye already is.
            veilSpinner.centerYAnchor.constraint(equalTo: loadingVeil.centerYAnchor),
            veilSpinner.widthAnchor.constraint(equalToConstant: 22),
            veilSpinner.heightAnchor.constraint(equalToConstant: 22),
        ])
        // The floating bottom pill — office chrome only. Built now so it can
        // be positioned relative to the same veilHost, but kept invisible
        // until the veil lifts: the SNAPSHOT already shows the office's own
        // pill baked into the image, so both on screen at once would read as
        // a duplicate. See hideVeil().
        if officeChrome { buildOfficeNavPill(in: veilHost) }

        veilShownAt = CACurrentMediaTime()
        // A warmed web view may have finished loading before this controller
        // existed, in which case didFinish has already been and gone and would
        // never fire again — the veil would sit until the ceiling. Reveal on
        // the floor instead.
        if !webView.isLoading {
            // Through the reader's own readiness, not straight away (owner,
            // 2026-12-15: "there is still a little flash load on the bring up
            // the first life" · "make sure it is loaded in the background and
            // that it doesnt flash"). A warmed page has loaded, but the reader
            // may not have restyled it yet; lifting at once showed it a beat
            // early. hideVeilWhenReaderReady lifts as soon as it has (and
            // straight away off reader hosts).
            settleOremusPage()
            // …and the two things didFinish would have done. A warmed view has
            // ALREADY finished, so that delegate call is never coming — which
            // is why a preloaded page (Visio Divina preloads its essay) opened
            // with the caller's starting chrome, white, over a dark article.
            syncChromeToPage()
            refreshReaderChrome()
            readSiteOwnName()
            scrollToDeepLinkedWork()
        }
        // The ceiling. A page that never reports finishing must not hold the
        // veil forever.
        DispatchQueue.main.asyncAfter(deadline: .now() + veilMaxSeconds) { [weak self] in
            self?.hideVeil()
        }

        // Swipe right from the left edge to flick the browser back out — the
        // interactive twin of the slide-in present.
        let edgePan = UIScreenEdgePanGestureRecognizer(target: self, action: #selector(handleDismissPan(_:)))
        edgePan.edges = .left
        view.addGestureRecognizer(edgePan)

        // Owner: "would it be possible that if someone swipes on that screen,
        // it moves forward?" — mirroring the office deck's own "swipe left →
        // next" on the page it handed off to. A discrete swipe (not a pan),
        // so it coexists with the page's own vertical scroll rather than
        // fighting it — WKWebView's scroll view pans vertically; this only
        // fires on a clearly horizontal, leftward flick anywhere on the page.
        if officeChrome {
            let swipeNext = UISwipeGestureRecognizer(target: self, action: #selector(officeNavNext))
            swipeNext.direction = .left
            view.addGestureRecognizer(swipeNext)
        }
    }

    // Drives the interactive swipe-to-dismiss. The percent-driven interactor
    // is handed to the transition delegate for the life of the gesture so the
    // slide-out tracks the finger; on release we complete past 40% (or a fast
    // flick) and snap back otherwise.
    @objc private func handleDismissPan(_ gr: UIScreenEdgePanGestureRecognizer) {
        let width = max(view.bounds.width, 1)
        let progress = min(1, max(0, gr.translation(in: view).x / width))
        switch gr.state {
        case .began:
            slideDelegate.interactiveDismiss = UIPercentDrivenInteractiveTransition()
            dismiss(animated: true)
        case .changed:
            slideDelegate.interactiveDismiss?.update(progress)
        case .ended, .cancelled:
            let interactor = slideDelegate.interactiveDismiss
            let flick = gr.velocity(in: view).x > 600
            if gr.state == .ended && (progress > 0.4 || flick) {
                interactor?.finish()
            } else {
                interactor?.cancel()
            }
            slideDelegate.interactiveDismiss = nil
        default:
            break
        }
    }

    private func fixedSpace(_ width: CGFloat) -> UIBarButtonItem {
        let item = UIBarButtonItem(barButtonSystemItem: .fixedSpace, target: nil, action: nil)
        item.width = width
        return item
    }

    private func updateNavButtons() {
        backButton?.isEnabled = webView.canGoBack
        forwardButton?.isEnabled = webView.canGoForward
    }

    /// Match the navigation bar to the page's own background.
    ///
    /// Owner: "black or white depending on the background of Venite." Asking
    /// the page rather than hard-coding either one means the chrome keeps
    /// matching if the site changes, and it works for the other pages this
    /// browser opens too. Falls back to what's already set when the page
    /// doesn't answer — a wrong-but-stable bar beats a flashing one.
    /**
     * Paint every piece of chrome for a light or dark page, together.
     *
     * The bug this replaces: syncChromeToPage set the bar's BACKGROUND and
     * TITLE from the page, and nothing else. The nav bar's tintColor, the
     * interface style, and the Done button's own title colour all stayed on
     * their dark-mode values, so a cream newsletter got a white bar carrying
     * black capsule buttons with unreadable content — a bar half-flipped.
     *
     * Anything that depends on light-vs-dark belongs in here. A second place
     * that decides part of it is how the halves got out of step in the first
     * place.
     */
    /**
     * Reveal the page. Idempotent — called by didFinish, by didFail, and by the
     * ceiling timer, and only the first of those does anything.
     */
    /**
     * The veil lifts only once Phoebe's reader has actually restyled the page
     * on a reader host — readerJS stamps `data-phoebe-reader-applied` when its
     * sheet is on and the isolate has run. Lifting on didFinish alone showed
     * the publisher's own page for a beat before the reader took over
     * (owner: "make sure Andrew's Version doesn't flash Standard before going
     * to the reader"). Capped at 1.5 s so a page the script can't restyle
     * never hangs behind the veil.
     */
    private func hideVeilWhenReaderReady(attempt: Int = 0) {
        guard readerViewOn, Self.isReaderPage(webView.url ?? url), attempt < 15 else { hideVeil(); return }
        webView.evaluateJavaScript("document.documentElement.getAttribute('data-phoebe-reader-applied') === '1'") { [weak self] result, _ in
            if (result as? Bool) == true { self?.hideVeil() }
            else { DispatchQueue.main.asyncAfter(deadline: .now() + 0.1) { self?.hideVeilWhenReaderReady(attempt: attempt + 1) } }
        }
    }

    private func hideVeil() {
        guard !veilDismissed else { return }
        let elapsed = CACurrentMediaTime() - veilShownAt
        if elapsed < veilMinSeconds {
            // The floor: wait out the remainder rather than flashing.
            DispatchQueue.main.asyncAfter(deadline: .now() + (veilMinSeconds - elapsed)) { [weak self] in
                self?.hideVeil()
            }
            return
        }
        veilDismissed = true
        UIView.animate(withDuration: 0.32, delay: 0, options: [.curveEaseInOut], animations: { [weak self] in
            self?.loadingVeil.alpha = 0
            // Cross-fade the REAL pill in exactly as the screenshot's baked-in
            // one fades out — the "fades from that into the web page" the
            // office-reading flavour asks for.
            self?.officeNavPill?.alpha = 1
        }, completion: { [weak self] _ in
            self?.veilSpinner.stopAnimating()
            self?.loadingVeil.isHidden = true
        })
    }

    /**
     * The floating bottom pill — Back · progress · Next — mirroring the
     * office deck's own. A UIVisualEffectView capsule rather than a UIToolbar:
     * the office's pill is sized to its content and floats centred above the
     * safe area, not a full-width bar, and a toolbar cannot do that shape.
     */
    private func buildOfficeNavPill(in host: UIView) {
        let blur = UIVisualEffectView(effect: UIBlurEffect(style: .systemUltraThinMaterial))
        blur.translatesAutoresizingMaskIntoConstraints = false
        blur.layer.cornerRadius = 22
        blur.clipsToBounds = true
        blur.layer.borderWidth = 1
        blur.alpha = 0  // see hideVeil() — hidden until the snapshot's own pill fades out
        host.addSubview(blur)
        officeNavPill = blur

        // Owner: "the bottom bar left button should still say Back" —
        // reverted to its original label and action; see the top-left button
        // above for where "Next" actually landed.
        let back = UIButton(type: .system)
        back.setTitle("Back", for: .normal)
        back.titleLabel?.font = .systemFont(ofSize: 13, weight: .semibold)
        back.addTarget(self, action: #selector(officeNavBack), for: .touchUpInside)
        back.layer.cornerRadius = 14
        back.layer.borderWidth = 1
        back.contentEdgeInsets = UIEdgeInsets(top: 7, left: 14, bottom: 7, right: 14)
        officeBackButton = back

        let label = UILabel()
        label.font = .systemFont(ofSize: 10, weight: .semibold)
        // `filter`, not just compactMap: callers pass "" for "no section"
        // (Visio Divina deliberately does — the artwork titles run to eighty
        // characters), and an empty string is not nil, so the pill read
        // "REFLECTION · " with a separator pointing at nothing.
        let pillText = [officeSlideLabel, officeSectionLabel]
            .compactMap { $0 }
            .filter { !$0.trimmingCharacters(in: .whitespaces).isEmpty }
            .joined(separator: " · ")
            .uppercased()
        label.text = pillText
        // Hidden, not merely empty: an empty UILabel still takes its share of
        // the stack's spacing, so a pill with nothing to say came out wider
        // than Back+Next with a gap floating between them. A hidden arranged
        // subview leaves the layout entirely.
        label.isHidden = pillText.isEmpty
        label.setContentCompressionResistancePriority(.required, for: .horizontal)
        officeNavLabel = label

        let next = UIButton(type: .system)
        // Always "Next →" — the lesson slide this pill is reached from is
        // never the office's last slide and never an intercession, so the
        // office's own Amen/Done relabeling never applies here.
        next.setTitle("Next →", for: .normal)
        next.titleLabel?.font = .systemFont(ofSize: 13, weight: .semibold)
        next.addTarget(self, action: #selector(officeNavNext), for: .touchUpInside)
        next.layer.cornerRadius = 14
        next.contentEdgeInsets = UIEdgeInsets(top: 7, left: 16, bottom: 7, right: 16)
        officeNextButton = next

        let stack = UIStackView(arrangedSubviews: [back, label, next])
        stack.translatesAutoresizingMaskIntoConstraints = false
        stack.axis = .horizontal
        stack.alignment = .center
        stack.spacing = 12
        blur.contentView.addSubview(stack)

        NSLayoutConstraint.activate([
            blur.centerXAnchor.constraint(equalTo: host.centerXAnchor),
            blur.bottomAnchor.constraint(equalTo: host.safeAreaLayoutGuide.bottomAnchor, constant: -16),
            blur.leadingAnchor.constraint(greaterThanOrEqualTo: host.leadingAnchor, constant: 16),
            blur.trailingAnchor.constraint(lessThanOrEqualTo: host.trailingAnchor, constant: -16),
            stack.topAnchor.constraint(equalTo: blur.contentView.topAnchor, constant: 8),
            stack.bottomAnchor.constraint(equalTo: blur.contentView.bottomAnchor, constant: -8),
            stack.leadingAnchor.constraint(equalTo: blur.contentView.leadingAnchor, constant: 12),
            stack.trailingAnchor.constraint(equalTo: blur.contentView.trailingAnchor, constant: -12),
        ])
    }

    private func applyChrome(isLight: Bool, statusStrip: UIColor? = nil) {
        /**
         * With the top bar restored, the bar IS the strip behind the status bar
         * — a UINavigationBar extends its own background up under the clock. So
         * the page's top band goes on the bar itself, and "if the page has a top
         * bar with a colour, have that extend to the top of the page" comes out
         * as the bar simply continuing the page.
         *
         * Contrast is then a question about the BAR, not about the body: a cream
         * masthead over a dark article still needs dark labels. So the bar's own
         * colour decides its content colour, and the body only decides the web
         * view's backdrop.
         */
        /**
         * IN READER MODE THE BAR IS THE DECK'S GREEN, not the page's.
         *
         * Owner: "why are the headers not matching the color of the page?"
         * Because I only fixed half of it. The page background and the web
         * view were switched to the deck's ground for reader mode further
         * down, but the BAR is resolved here, from a probe of a page the
         * reader has just made transparent — so it came back white while the
         * page behind it was green. The bar extends up behind the status bar,
         * so that mismatch is the first thing on screen.
         */
        let readerOwnsGround = readerViewOn
            && Self.isReaderPage(webView?.url ?? url)
        // A quiz reading's bar is its wash's own top green (owner, 2026-12-15:
        // "The header too"), so the header and the page read as one ground.
        let bar: UIColor = readerOwnsGround
            ? (isQuizReading ? PhoebeBrowserColor.quizGround : PhoebeBrowserColor.deck)
            : (statusStrip ?? (isLight ? .white : .black))
        let barIsLight = Self.isLightColor(bar)
        let text: UIColor = barIsLight ? .black : PhoebeBrowserColor.text
        // The bar tint colours the bar-button items. On a light bar iOS renders
        // them as filled capsules, so this is the capsule's own colour — a dark
        // one on white, not the pale sage that only reads on black.
        // Owner: "white when the others are white, black when the others are
        // black." Not the app's sage — that only ever read on the dark bar, and
        // on white it was a third colour next to two that agreed.
        let tint: UIColor = barIsLight ? .black : .white
        let appearance = UINavigationBarAppearance()
        appearance.configureWithOpaqueBackground()
        appearance.backgroundColor = bar
        appearance.titleTextAttributes = [.foregroundColor: text]
        appearance.shadowColor = UIColor.clear
        let navBar = navigationController?.navigationBar
        navBar?.standardAppearance = appearance
        navBar?.scrollEdgeAppearance = appearance
        navBar?.compactAppearance = appearance
        navBar?.tintColor = tint
        // The article's Done lives down here, so the bottom bar takes the same
        // treatment — otherwise a dark page would leave black-on-black.
        let toolbarAppearance = UIToolbarAppearance()
        toolbarAppearance.configureWithOpaqueBackground()
        toolbarAppearance.backgroundColor = bar
        toolbarAppearance.shadowColor = UIColor.clear
        let toolbar = navigationController?.toolbar
        toolbar?.standardAppearance = toolbarAppearance
        toolbar?.compactAppearance = toolbarAppearance
        if #available(iOS 15.0, *) { toolbar?.scrollEdgeAppearance = toolbarAppearance }
        toolbar?.tintColor = tint
        // Carries the rest of UIKit with it — bar-button capsules, the menu
        // that drops out of Options, the scroll indicators.
        navigationController?.overrideUserInterfaceStyle = barIsLight ? .light : .dark
        // …and the clock and battery, which have to be told to look again.
        navigationController?.setNeedsStatusBarAppearanceUpdate()
        // Per-item as well as on the bar. Owner: "I want it to match the other
        // buttons — white when the others are white, black when the others are
        // black." Setting it on each item is what makes them agree; the bar's
        // tintColor is only a default, and individual items can escape it.
        siteNameLabel.textColor = text
        siteHostLabel.textColor = text.withAlphaComponent(0.65)
        doneItem?.tintColor = tint
        optionsItem?.tintColor = tint
        closeXItem?.tintColor = tint
        applyOfficePillChrome(bar: bar, tint: tint, text: text)
        /**
         * IN READER MODE WE SUPPLY THE GROUND, so the page is not asked for it.
         *
         * Owner, of the screen recording: "the readers didnt have green
         * backrounds." This is where it went. The reader stylesheet makes the
         * page transparent so the leaf behind it can show — which leaves this
         * probe reading a page with no background of its own, resolving the
         * chrome to black or white, and then setting the web view's background
         * OPAQUE. That last line painted straight over the leaf and its wash,
         * so the practice's ground disappeared the moment a page finished
         * loading.
         *
         * The probe is still right for Standard view, where the site's own
         * design should own the frame.
         */
        let ground = readerOwnsGround ? (isQuizReading ? PhoebeBrowserColor.quizGround : PhoebeBrowserColor.deck) : bar
        view.backgroundColor = ground
        navigationController?.view.backgroundColor = ground
        loadFailureView?.overrideUserInterfaceStyle = Self.isLightColor(ground) ? .light : .dark
        // The page's own body, behind the web view — not the bar's band, or a
        // cream masthead would tint the whole of a dark article's backdrop.
        // Clear in reader mode, or it hides the leaf painted behind it.
        webView?.backgroundColor = readerOwnsGround ? .clear : (isLight ? .white : .black)
    }

    /** Colour the floating bottom pill to match — see buildOfficeNavPill. */
    private func applyOfficePillChrome(bar: UIColor, tint: UIColor, text: UIColor) {
        guard officeChrome else { return }
        officeNavPill?.layer.borderColor = tint.withAlphaComponent(0.35).cgColor
        officeNavLabel?.textColor = tint.withAlphaComponent(0.85)
        officeBackButton?.setTitleColor(text, for: .normal)
        officeBackButton?.layer.borderColor = tint.withAlphaComponent(0.45).cgColor
        // Next is the pill's one FILLED control, same emphasis the office's own
        // green Next button carries — tint-filled, bar-coloured label, so it
        // reads as the primary action against either a light or dark page.
        officeNextButton?.backgroundColor = tint
        officeNextButton?.setTitleColor(bar, for: .normal)
    }

    /** Parse a CSS rgb()/rgba() string. nil for anything transparent. */
    private func parseCSSColor(_ css: String?) -> UIColor? {
        guard let css else { return nil }
        let nums = css.split(whereSeparator: { !"0123456789.".contains($0) })
            .compactMap { Double($0) }
        guard nums.count >= 3 else { return nil }
        // rgba(…, 0) tells us nothing about what the reader actually sees.
        if nums.count >= 4, nums[3] == 0 { return nil }
        return UIColor(red: nums[0] / 255, green: nums[1] / 255, blue: nums[2] / 255, alpha: 1)
    }

    private static func isLightColor(_ c: UIColor) -> Bool {
        var r: CGFloat = 0, g: CGFloat = 0, b: CGFloat = 0, a: CGFloat = 0
        c.getRed(&r, green: &g, blue: &b, alpha: &a)
        return (0.299 * r + 0.587 * g + 0.114 * b) > 0.5
    }

    /**
     * Read the page's own colours and dress the app's chrome to match.
     *
     * TWO colours, not one. The BODY background decides light-vs-dark for the
     * bars and their labels. The colour of whatever sits at the very TOP of the
     * page is a separate question, and it is what fills the strip behind the
     * iPhone's status bar.
     *
     * Owner: "if the page has a top bar with a colour, have that extend to the
     * top of the page behind the iPhone top bar." CAC opens with a cream
     * masthead; the strip above it was taking the body's white, so the article
     * began with a seam across it. Sampling the header instead lets the page's
     * own band run to the top of the screen.
     *
     * The probe walks UP from whatever element is at the top-centre of the
     * viewport until it finds an opaque background — the text or logo you
     * actually hit is nearly always transparent, and its container is the thing
     * with the colour.
     */
    /**
     * Open a VCS commentary ON THE PICTURE.
     *
     * thevcs.org stacks every work of an exhibition on ONE long page and
     * deep-links each one as /<exhibition>/<work-slug>, where the slug is an
     * <article id>. Left to itself the site parks the reader inside that
     * article at the COMMENTARY — past the painting — which for Visio Divina
     * is the one place it must not open: the practice is looking at the
     * picture, and the reflection is what you read after.
     *
     * So: scroll that article's own top into view. Not "scroll to top" — the
     * page begins with the site masthead and the exhibition's own preamble,
     * and a work halfway down an exhibition would land nowhere near itself.
     *
     * Host-gated, and now TWO hosts:
     *
     *  • thevcs.org — the artwork above the deep-linked commentary (below).
     *  • bible.oremus.org — the passage TITLE (owner: "on the oremus Bible
     *    browser, have the page start scrolled to where the title of the verse
     *    is — so it'd be John 7:1-23 today"). oremus opens on its masthead: a
     *    diagnostic line, the site heading, a quick-link bar and a block of
     *    display buttons all sit above the reading, so a lesson opened from a
     *    slide begins with roughly a screen of chrome before a word of
     *    scripture. The h1 IS the reference, so landing on it puts the reading
     *    where the slide said it would be.
     *
     * Every other reading this browser opens (Bible.com, Forward Movement,
     * CAC, SSJE) is a single article that opens where it should already.
     */
    private func scrollToDeepLinkedWork() {
        guard let url = webView.url, let host = url.host?.lowercased() else { return }
        if host == "bible.oremus.org" || host.hasSuffix(".oremus.org") {
            scrollToOremusPassage()
            return
        }
        // THE FRAGMENT FIRST. VCS answers /<exhibition>/<work> with a redirect
        // to /<exhibition>#<work>, and this runs at didFinish — on the URL
        // AFTER the redirect. Reading the last path segment there yields the
        // exhibition slug, which is no element's id, so the lookup returned
        // false, the ladder ran out, and the reading opened at the top of the
        // exhibition — a different work's picture and a different work's
        // commentary. Measured on the live page: the fragment is the article
        // id, every time. The path segment stays as the fallback for a link
        // that arrives without a fragment.
        guard host == "thevcs.org" || host.hasSuffix(".thevcs.org"),
              let slug = (url.fragment?.isEmpty == false ? url.fragment
                          : url.path.split(separator: "/").last.map(String.init)),
              !slug.isEmpty,
              let slugLiteral = String(data: (try? JSONSerialization.data(withJSONObject: [slug], options: [])) ?? Data(), encoding: .utf8)
        else { return }
        // ["the-slug"] → "the-slug", already escaped for JS by JSONSerialization.
        let quoted = slugLiteral.dropFirst().dropLast()
        // Owner: "when it goes into the reflection, have the page start at the
        // picture not under [it]." The slug's element is the COMMENTARY block;
        // on VCS the artwork it discusses sits just above. Landing on the text
        // put the picture out of view — backwards for a looking practice. So:
        // find the work's image nearest above the anchor and start there, with
        // the commentary arriving as you scroll. Bounded to ~2000px so a
        // different work three screens up can never capture the landing, and
        // small images (icons, logos) never qualify. No image found → the
        // anchor, exactly as before.
        let js = """
        (function () {
          /* Never animated. VCS sets html{scroll-behavior:smooth}, which
             turns a plain scrollTo into an animation this ladder then
             restarts on its next attempt — the page ends up where it
             started. Older WebKit ignores the options form, so fall back. */
          function phoebeScrollTo(y) {
            /* Kill smooth scrolling AT THE ROOT before moving.
               This used to be handled by the reader stylesheet
               (`html{scroll-behavior:auto}`), and the VCS has since left the
               reader — so the site's own `scroll-behavior:smooth` came back
               and with it the bug it caused: every attempt in the retry
               ladder restarts an animation instead of finishing one, and the
               page ends up where it started. Measured then: eight attempts,
               final offset 0, target 2946. Set here, it holds whether or not
               a stylesheet is being injected. */
            try { document.documentElement.style.scrollBehavior = 'auto'; } catch (e) {}
            try { window.scrollTo({ top: y, behavior: 'instant' }); }
            catch (e) { window.scrollTo(0, y); }
            if (Math.abs(window.pageYOffset - y) > 2 && document.scrollingElement) {
              document.scrollingElement.scrollTop = y;
            }
          }
          var el = document.getElementById(\(quoted));
          if (!el) return false;
          /* The work's own article, top-aligned.
             Owner asked for this twice, at different times: "start at the
             picture not under [it]", then "make sure it scrolls to the top of
             the commentary for the image we are using that day". Both are the
             article's top, which is why one target satisfies both.
             (This used to add "the pictures are hidden" as the reason — true
             while VCS was in the reader, and no longer: VCS left it, so the
             article now opens with the work itself and the commentary beneath.
             The target is unchanged and still correct — the article's top IS
             the picture again, which is the first of the owner's two asks
             read literally. Don't "fix" this toward an image-hunting scroll
             on the strength of the old reasoning.) */
          var anchorTop = el.getBoundingClientRect().top + window.pageYOffset;
          phoebeScrollTo(Math.max(0, anchorTop - 8));
          return true;
        })()
        """
        func attempt(_ remaining: Int, delay: TimeInterval) {
            // Never move a page the reader has taken hold of — checked before
            // the scroll, not only before the next retry.
            guard !readerMovedPage else { return }
            webView.evaluateJavaScript(js) { [weak self] value, _ in
                // `self` is only asked whether the reader is still on screen — a
                // dismissed reader ends the retries — never used.
                guard self != nil, remaining > 0 else { return }
                let found = (value as? Bool) ?? false
                // Not there yet (the site renders works progressively), or there
                // but about to move as the images above it finish loading. Try
                // again.
                DispatchQueue.main.asyncAfter(deadline: .now() + delay) {
                    attempt(remaining - 1, delay: found ? 0.7 : 0.4)
                }
            }
        }
        // Longer than it looks: VCS lazy-loads its images and OpenSeadragon
        // viewers, and the reader stylesheet reflows the whole page after
        // that, so the section's offset keeps moving for a second or more.
        // Cheap to retry, and readerMovedPage stops it the moment they scroll.
        attempt(8, delay: 0.35)
    }

    /**
     * oremus: open ON the passage title, not on the site masthead.
     *
     * `h2.passageref` is the reference itself — "John 7:1-23" — and it sits at
     * the head of the text block. NOT `h1#h1screen`, which despite the name is
     * the SITE heading ("Bible Browser"); landing there moved the page 45px
     * and left the reading exactly where it was. Verified against a live
     * lesson page: the ref sits at 289px, with the masthead, the quick-link
     * bar and a 90px block of display buttons above it.
     *
     * A small top inset is left above it so it reads as the top of a page
     * rather than a line clipped to the very edge. Falls back to the text
     * block (`.bible`) if oremus ever renames the heading — a reading that
     * opens a little low is a better failure than one that opens on the
     * masthead, so each step degrades toward "scroll less, not more".
     *
     * Shares the retry + readerMovedPage guards with the VCS path: the page
     * settles as its stylesheet lands, and a reader who has already started
     * scrolling is never yanked back.
     */
    private func scrollToOremusPassage() {
        let js = """
        (function () {
          var el = document.querySelector('h2.passageref')
                || document.querySelector('.bible');
          if (!el) return false;
          var top = el.getBoundingClientRect().top + window.pageYOffset;
          window.scrollTo(0, Math.max(0, top - 12));
          return true;
        })()
        """
        func attempt(_ remaining: Int, delay: TimeInterval) {
            guard !readerMovedPage else { return }
            webView.evaluateJavaScript(js) { [weak self] value, _ in
                // `self` is only asked whether the reader is still on screen — a
                // dismissed reader ends the retries — never used.
                guard self != nil, remaining > 0 else { return }
                let found = (value as? Bool) ?? false
                DispatchQueue.main.asyncAfter(deadline: .now() + delay) {
                    attempt(remaining - 1, delay: found ? 0.7 : 0.4)
                }
            }
        }
        attempt(3, delay: 0.35)
    }

    /**
     * The reader's chrome, decided from the page we ACTUALLY landed on.
     *
     * THE BUG THIS FIXES: chrome is set up from the URL we were handed, and
     * two of these sources are our own redirect routes —
     * withphoebe.app/api/nouwen/today and /api/vts/today. At setup time the
     * host is `withphoebe.app`, which is not a reader host, so the Standard
     * button was never added and the light "newsletter" chrome stayed. The
     * page then redirected to henrinouwen.org and rendered in the reader view
     * underneath a white bar with no way back to the standard page.
     *
     * `reader: true` on openExternal is ALSO not what it sounds like: it maps
     * to lightChrome, an option older than this reader view, which is what
     * asked for the white bar in the first place.
     *
     * So: re-read the host after every navigation, and if the reader view is
     * going to restyle this page, give it dark chrome and the toggle. Safe to
     * call repeatedly — it adds the button once and applies a colour that is
     * already right.
     */
    private func refreshReaderChrome() {
        // THE ONE LIST. This used to carry its own hand-copied hosts, and it
        // drifted the moment VCS left the reader: readerJS returned early on
        // thevcs.org while this still forced dark chrome over the VCS's light
        // exhibition page and hung a Standard button on it that toggled
        // nothing — window.__phoebeReaderSet was never defined there. Every
        // Visio commentary is a VCS link, so that was most of the practice.
        // Never re-inline these hosts; ask isReaderPage (the host list, plus
        // the one page-scoped host).
        guard Self.isReaderPage(webView.url ?? url) else { return }
        // Dark, because the reader view paints the page dark green — but ONLY
        // while the reader is actually on. In Standard the page is the
        // publisher's own, usually white, and a dark bar over it is the
        // mismatch toggleReaderView was patched to fix, re-entering through
        // the other door on the next didFinish.
        if readerViewOn { applyChrome(isLight: false) }
        if displayItem == nil {
            let item = makeStandardItem()
            /**
             * …AND THE aA BESIDE IT. It rides the same lazy creation as
             * Standard because it answers to the same condition: both belong
             * to pages Phoebe's reader can actually restyle. On a page it
             * cannot, changing the type would do nothing, and a control that
             * does nothing is worse than no control.
             */
            let display = makeDisplayItem()
            // TOP RIGHT, just inside whatever already holds the corner
            // (Previous on newsletter pages). Right-hand items render
            // right-to-left.
            let existing = navigationItem.rightBarButtonItem
            navigationItem.rightBarButtonItems = [existing, item, display].compactMap { $0 }
        }
        // The page just (re)styled itself — put the reader's own size and face
        // back on top of it.
        applyReaderDisplay()
    }

    /**
     * The hosts the reader view can restyle. ONE list — the chrome, the
     * Standard button and the stylesheet all have to agree about this, and a
     * host in one but not another shows a button over a page it can't change.
     */
    /**
     * The pages Phoebe's reader view restyles. MUST agree with readerJS's own
     * hostname gate — the chrome, the Standard button and the stylesheet all
     * read this, and a host in one list and not the other either shows a
     * toggle that changes nothing or hides one that would.
     *
     * NOT thevcs.org, and not grist.org. Both are places whose own design is
     * the thing worth seeing — the VCS lays a commentary out beside the work
     * it discusses, Grist leads with a masthead and a photograph — and the
     * owner asked for each of them plain ("we dont want reader on the visio
     * divina", "Grist i dont want a reader"). They still open in the in-app
     * browser; they simply arrive as their publishers built them.
     */
    /**
     * The page, not just the host — for the one reader host that shares its
     * domain with pages the reader leaves alone. taize.fr's daily prayers get
     * the reader view (readerJS's isTaize, the same test); its weekly
     * meditations do not, so the host alone would hang a Standard button and
     * the loading veil's wait over a page nothing restyles.
     */
    static func isReaderPage(_ url: URL?) -> Bool {
        guard let url = url, let host = url.host?.lowercased() else { return false }
        /* PHOEBE'S OWN TEXTS (/texts/…, the Brother Lawrence course's
           lessons): pages written for the reader, so they need no readerJS
           (its host gate passes them by) — each carries the reader's
           saint-page rules itself, marks itself data-phoebe-reader-applied,
           and defines __phoebeReaderSet. Named here so they get the reader's
           ground and the aA, and the veil waits for them like any reader
           page. No Standard: see makeStandardItem. */
        if isPhoebeText(url) { return true }
        // Everyone else's page is theirs, unless they have said yes.
        guard readerAllowed(host) else { return false }
        if isReaderHostName(host) { return true }
        let isTaize = host == "taize.fr" || host.hasSuffix(".taize.fr")
        if isTaize && url.path.contains("prayer-and-reflection") { return true }
        /* THE EPISCOPAL CHURCH, the same way: a whole denomination's website,
           of which the reader dresses only the weekly prayers for the world.
           The posts have run under two slugs — "public-witness-weekly-prayers"
           since July 2025 and "public-policy-and-witness-weekly-prayers"
           before it — so the tail both share is what is matched, not the
           newer one, which would have left a third of the archive plain.
           Scoped identically in readerJS (isEc). */
        let isEc = host == "episcopalchurch.org" || host.hasSuffix(".episcopalchurch.org")
        /* …and its Bible study, whose three movements open from This Sunday
           (readerJS's isEcStudy, the same test). */
        if isEc && url.path.range(of: "/bible_study/.", options: .regularExpression) != nil { return true }
        return isEc && url.path.contains("witness-weekly-prayers")
    }

    private static func isOwnHost(_ host: String?) -> Bool {
        let h = host?.lowercased()
        return h == "withphoebe.app" || h == "www.withphoebe.app"
    }

    /** A text of Phoebe's own, written for the reader (/texts/…). */
    static func isPhoebeText(_ url: URL?) -> Bool {
        guard let url else { return false }
        return isOwnHost(url.host) && url.path.hasPrefix("/texts/")
    }

    /**
     * WHOSE WEBSITE THIS IS (owner, 2026-12-22: "the reader view should somehow
     * show the website title"). Pages open as their publishers built them, so
     * the bar says who that is: the name, and the address under it.
     *
     * Named here because most of these sites do not name themselves in a way a
     * script can read; one that is not listed gives its own og:site_name, and
     * failing that its address stands alone. ReaderActivity.java (Android)
     * keeps the same list.
     */
    private static let siteNames: [(domain: String, name: String)] = [
        ("oremus.org", "oremus Bible Browser"),
        ("episcopalchurch.org", "The Episcopal Church"),
        ("forwardmovement.org", "Forward Movement"),
        ("ssje.org", "SSJE"),
        ("cac.org", "CAC Daily Meditations"),
        ("henrinouwen.org", "Henri Nouwen Society"),
        ("livingchurch.org", "The Living Church"),
        ("sojo.net", "Sojourners"),
        ("grist.org", "Grist"),
        ("taize.fr", "Taizé"),
        ("thevcs.org", "Visual Commentary on Scripture"),
        ("act.library.vanderbilt.edu", "Art in the Christian Tradition"),
        ("venite.app", "Venite"),
        ("abmcg.substack.com", "Andrew’s Version"),
        ("averageepiscopalian.substack.com", "The Average Episcopalian"),
        ("saltproject.org", "SALT Project"),
        ("vts.edu", "Virginia Theological Seminary"),
        ("buildfaith.org", "Building Faith"),
        ("hymnary.org", "Hymnary.org"),
        ("lectionarypage.net", "The Lectionary Page"),
        ("bcponline.org", "The Online Book of Common Prayer"),
        ("cathedral.org", "Washington National Cathedral"),
        ("stjohndivine.org", "St. John the Divine"),
        ("edow.org", "Diocese of Washington"),
        ("dioceseny.org", "Diocese of New York"),
        ("churchofengland.org", "The Church of England"),
        ("anglicancommunion.org", "The Anglican Communion"),
        ("creationjustice.org", "Creation Justice Ministries"),
        ("ruralmigrantministry.org", "Rural Migrant Ministry"),
        ("prayasyougo.org", "Pray As You Go"),
    ]

    static func siteName(_ host: String) -> String? {
        let h = host.lowercased()
        return siteNames.first { h == $0.domain || h.hasSuffix("." + $0.domain) }?.name
    }

    private let siteNameLabel = UILabel()
    private let siteHostLabel = UILabel()
    private lazy var siteTitleView: UIStackView = {
        siteNameLabel.font = .systemFont(ofSize: 15, weight: .semibold)
        siteHostLabel.font = .systemFont(ofSize: 11)
        for label in [siteNameLabel, siteHostLabel] {
            label.textAlignment = .center
            // The longest names shrink a little beside Done and Previous
            // before they are cut off.
            label.adjustsFontSizeToFitWidth = true
            label.minimumScaleFactor = 0.75
            label.lineBreakMode = .byTruncatingTail
            label.setContentCompressionResistancePriority(.defaultLow, for: .horizontal)
        }
        let stack = UIStackView(arrangedSubviews: [siteNameLabel, siteHostLabel])
        stack.axis = .vertical
        stack.alignment = .fill
        stack.isAccessibilityElement = true
        stack.accessibilityTraits = .header
        return stack
    }()

    /**
     * Put the current page's website in the middle of the bar. Called as each
     * page commits, so it follows a link to another site; `ownName` is what the
     * page calls its site, read once it has loaded.
     *
     * Nothing on Phoebe's own pages: they carry their own heading (see
     * isSelfTitledPage), and a course reading keeps the course's name.
     */
    private func refreshSiteTitle(ownName: String? = nil) {
        guard let host = (webView?.url ?? url).host?.lowercased(), !host.isEmpty, !Self.isOwnHost(host) else {
            navigationItem.titleView = nil
            return
        }
        let address = host.hasPrefix("www.") ? String(host.dropFirst(4)) : host
        let own = ownName?.trimmingCharacters(in: .whitespacesAndNewlines) ?? ""
        let name = Self.siteName(host) ?? (!own.isEmpty && own.count <= 40 ? own : address)
        siteNameLabel.text = name
        siteHostLabel.text = address
        siteHostLabel.isHidden = name.lowercased() == address
        siteTitleView.accessibilityLabel = siteHostLabel.isHidden ? name : "\(name), \(address)"
        // Taken off and put back: the bar measures a title view only when it
        // is given one, and would keep the last name's width.
        navigationItem.titleView = nil
        navigationItem.titleView = siteTitleView
    }

    /** …and, for a site not on the list, the name it gives itself. */
    private func readSiteOwnName() {
        guard let host = (webView.url ?? url).host, Self.siteName(host) == nil, !Self.isOwnHost(host) else { return }
        webView.evaluateJavaScript("(document.querySelector('meta[property=\"og:site_name\"]')||{}).content||''") { [weak self] value, _ in
            guard let self, self.webView.url?.host == host, let name = value as? String, !name.isEmpty else { return }
            self.refreshSiteTitle(ownName: name)
        }
    }

    /** One of Phoebe's OWN pages, opened in the reader so a video can play:
     *  withphoebe.app carrying ?inapp=1, the mark lib/videoEmbed sets on every
     *  page it hands over (the watch pages, and a course lesson through the
     *  relay). The office Options menu means nothing on these — owner, on a
     *  Centering Prayer lesson: "The options are not relevant to this" — and
     *  their <title> is only "Phoebe". The paths are still named because a
     *  watch page reached WITHOUT the mark is the same page and deserves the
     *  same bar. Other hosts' readers (SSJE, Taizé, an office) are untouched. */
    static func isPhoebeWatchPage(_ url: URL?) -> Bool {
        guard let url, let host = url.host?.lowercased() else { return false }
        guard host == "withphoebe.app" || host == "www.withphoebe.app" else { return false }
        if WATCH_PATHS.contains(url.path) { return true }
        let items = URLComponents(url: url, resolvingAgainstBaseURL: false)?.queryItems ?? []
        return items.contains { $0.name == "inapp" && $0.value == "1" }
    }

    /** The watch pages, which PRINT their own heading. */
    private static let WATCH_PATHS = ["/video", "/ncmp/watch", "/devotion/watch"]

    /**
     * A TRACK PAGE — one song, opened from a catalogue (hymns, Hildegard,
     * Sakamoto, the spirituals, Taizé Songs). The only page with two exits.
     * Courses, the cathedral, the devotion, SSJE, Taizé and the newsletters
     * keep their single Done.
     */
    static func isTrackPage(_ url: URL?) -> Bool {
        guard let url, let host = url.host?.lowercased() else { return false }
        guard host == "withphoebe.app" || host == "www.withphoebe.app" else { return false }
        return url.path == "/video"
    }

    /**
     * A page that names itself ON the page, so the bar must not name it again.
     *
     * Owner, first of a hymn — its own heading read "HYMN 8 / Morning Has
     * Broken / Yusuf · Cat Stevens" under a bar saying the same: "We don't
     * also need the browser title" — and then of a course lesson, under a bar
     * reading "Centering Prayer · The Method…": "I don't think it needs the
     * dublicate title".
     *
     * Which is every page of ours: they all carry their own heading, and the
     * bar's copy truncates where the page's does not. So this is now simply
     * "one of ours", and only other publishers' readers (SSJE, Taizé, an
     * office, a newsletter) still take a title from the document.
     */
    static func isSelfTitledPage(_ url: URL?) -> Bool {
        return isPhoebeWatchPage(url)
    }

    static func isReaderHostName(_ host: String) -> Bool {
        let h = host.lowercased()
        // EXACT OR A SUBDOMAIN — the shape readerJS's own gate uses. Plain
        // hasSuffix has no dot boundary, so "notsojo.net" matched "sojo.net"
        // and "nationalcathedral.org" matched "cathedral.org" here while the
        // JS declined them: a Standard button over a page nothing restyles.
        func matches(_ domain: String) -> Bool { h == domain || h.hasSuffix("." + domain) }
        return matches("oremus.org") || matches("ssje.org")
            || matches("henrinouwen.org") || matches("forwardmovement.org")
            || matches("sojo.net") || matches("livingchurch.org")
    }

    private func syncChromeToPage() {
        let probe = """
        (function () {
          /* THE PAINTED GROUND, NOT MERELY THE BODY'S OWN BACKGROUND.
             An HTML email — Grist's Daily is one — leaves <body> and <html>
             transparent and paints the ground on a wrapper table instead. The
             body probe then returned rgba(0,0,0,0), which tells us nothing,
             and the chrome resolved to black behind a page that was not. So
             walk body -> html -> the largest thing actually painting, and only
             then give up. */
          function opaque(c) {
            var m = c && c.match(/[0-9.]+/g);
            return !!(m && m.length >= 3 && (m.length < 4 || parseFloat(m[3]) > 0.95));
          }
          /* A PAGE MAY WRITE ITS COLOURS ANY WAY IT LIKES. A stylesheet that
             says oklch(...) is handed back as oklch(...), not rgb(...), and
             parseCSSColor reads three numbers as red, green, blue: Taize's
             near-white "0.98 0.002 247" became a bright blue bar. So let the
             browser do the sum: paint one dot with it and read the dot. */
          var dot = null;
          function ground(el) {
            var c = getComputedStyle(el).backgroundColor;
            if (!c || c.indexOf("rgb") === 0 || c === "transparent") return c;
            try {
              if (!dot) {
                var cv = document.createElement("canvas");
                cv.width = 1; cv.height = 1;
                dot = cv.getContext("2d", { willReadFrequently: true });
              }
              dot.clearRect(0, 0, 1, 1);
              dot.fillStyle = "rgba(0,0,0,0)";
              dot.fillStyle = c;
              dot.fillRect(0, 0, 1, 1);
              var d = dot.getImageData(0, 0, 1, 1).data;
              return "rgba(" + d[0] + ", " + d[1] + ", " + d[2] + ", " + (d[3] / 255) + ")";
            } catch (e) { return "rgba(0, 0, 0, 0)"; }
          }
          /* A SHADE IS NOT A GROUND. Forward Movement dims its page behind a
             "Support our Ministry" box with a black sheet at a third strength.
             Its own background says solid black; the opacity is a separate
             property, on it or on whatever holds it. Reading only the first
             gave a black bar over a white page. */
          function solid(el) {
            for (var n = el; n && n.nodeType === 1; n = n.parentElement) {
              var st = getComputedStyle(n);
              if (st.visibility === "hidden" || parseFloat(st.opacity) < 0.95) return false;
            }
            return true;
          }
          var body = ground(document.body);
          if (!opaque(body)) {
            var html = ground(document.documentElement);
            if (opaque(html)) { body = html; }
            else {
              var best = null, bestArea = 0;
              var all = document.body.querySelectorAll("*");
              for (var i = 0; i < all.length && i < 4000; i++) {
                var el2 = all[i], r2 = el2.getBoundingClientRect();
                var a2 = r2.width * r2.height;
                if (a2 < 40000 || a2 <= bestArea) continue;
                var bg2 = ground(el2);
                if (opaque(bg2) && solid(el2)) { best = bg2; bestArea = a2; }
              }
              /* White is the honest default for a page that paints nothing:
                 that is what the reader is looking at. */
              body = best || "rgb(255, 255, 255)";
            }
          }
          var top = null;
          var el = document.elementFromPoint(window.innerWidth / 2, 3);
          while (el && el !== document.documentElement) {
            var bg = ground(el);
            var m = bg && bg.match(/[0-9.]+/g);
            if (m && m.length >= 3 && (m.length < 4 || parseFloat(m[3]) > 0.95) && solid(el)) { top = bg; break; }
            el = el.parentElement;
          }
          return JSON.stringify({ body: body, top: top });
        })()
        """
        webView.evaluateJavaScript(probe) { [weak self] value, _ in
            guard let self,
                  let json = value as? String,
                  let data = json.data(using: .utf8),
                  let parsed = try? JSONSerialization.jsonObject(with: data) as? [String: Any]
            else { return }
            let bodyColor = self.parseCSSColor(parsed["body"] as? String)
            // Fall back to the body when the page has no distinct band up top —
            // then the strip simply continues the page, which is what it did
            // before and is still right.
            let topColor = self.parseCSSColor(parsed["top"] as? String) ?? bodyColor
            guard let bodyColor else { return }
            DispatchQueue.main.async {
                self.applyChrome(isLight: Self.isLightColor(bodyColor), statusStrip: topColor)
            }
        }
    }

    // ── Actions ───────────────────────────────────────────────────────────
    @objc private func close() { dismiss(animated: true) }
    @objc private func closeWithAction() {
        dismissAction = "action"
        dismiss(animated: true)
    }
    /** See bottomActionTitle. A filled capsule floating over the page's foot; the page scrolls clear of it. */
    private func buildBottomAction() {
        guard let title = bottomActionTitle, !title.isEmpty, !officeChrome, bottomActionButton == nil else { return }
        let b = UIButton(type: .system)
        b.translatesAutoresizingMaskIntoConstraints = false
        b.setTitle(title, for: .normal)
        b.titleLabel?.font = .systemFont(ofSize: 17, weight: .bold)
        b.setTitleColor(UIColor(red: 0x0B / 255, green: 0x24 / 255, blue: 0x14 / 255, alpha: 1), for: .normal)
        b.backgroundColor = UIColor(red: 0x7F / 255, green: 0xC4 / 255, blue: 0x8A / 255, alpha: 1)
        b.layer.cornerRadius = 26
        b.layer.shadowColor = UIColor.black.cgColor
        b.layer.shadowOpacity = 0.25
        b.layer.shadowRadius = 10
        b.layer.shadowOffset = CGSize(width: 0, height: 4)
        b.contentEdgeInsets = UIEdgeInsets(top: 0, left: 28, bottom: 0, right: 28)
        b.accessibilityLabel = title
        b.addTarget(self, action: #selector(closeWithAction), for: .touchUpInside)
        view.addSubview(b)
        NSLayoutConstraint.activate([
            b.centerXAnchor.constraint(equalTo: view.centerXAnchor),
            b.bottomAnchor.constraint(equalTo: view.safeAreaLayoutGuide.bottomAnchor, constant: -14),
            b.heightAnchor.constraint(equalToConstant: 52),
            b.widthAnchor.constraint(greaterThanOrEqualToConstant: 200),
        ])
        bottomActionButton = b
        webView.scrollView.contentInset.bottom += 80
        webView.scrollView.verticalScrollIndicatorInsets.bottom += 80
    }
    /** The track page's LEFT button: leave, and say it was Back — so the app
     *  returns to the catalogue to pick another, and logs nothing. */
    @objc private func closeAsBack() {
        dismissAction = "back"
        dismiss(animated: true)
    }
    @objc private func openReaderMode() {
        handingOff = true
        let current = webView.url ?? url
        dismiss(animated: true) { [weak self] in self?.onOpenReaderView?(current) }
    }
    @objc private func openOfficeDisplaySettings() {
        handingOff = true
        dismiss(animated: true) { [weak self] in self?.onOfficeDisplaySettings?() }
    }
    // Bottom pill Back/Next — dismiss first (viewDidDisappear's onDismiss
    // still fires after these; onOfficePrev/onOfficeNext run once we're
    // actually gone, mirroring the Options actions above).
    @objc private func officeNavBack() {
        if officeStepBackInPlace() { return }
        handingOff = true
        dismiss(animated: true) { [weak self] in self?.onOfficePrev?() }
    }
    /** Reader view on/off for the oremus reading — see the JS side's
     *  __phoebeReaderSet. State lives here so the button can rename itself. */
    /**
     * ALWAYS STARTS IN THE READER. Owner: "it should default to the reader."
     *
     * THIS REVERSES AN EARLIER INSTRUCTION and the reversal is deliberate:
     * the view used to be remembered between visits ("if they toggled it off,
     * it'll be off next time they open"), and it was that memory which
     * produced the report — one tap on Standard weeks ago, and every reading
     * since had opened as the publisher's own page.
     *
     * The toggle still works and still renames itself; it simply belongs to
     * the reading in front of you rather than to the app for ever. A person
     * who taps Standard to check one page against its source gets the reader
     * back on the next one, which is the point of opening a passage in Phoebe
     * rather than Safari. The stored preference is no longer read OR written,
     * so a stale `false` from before this change cannot keep anyone out.
     */
    private var readerViewOn: Bool = true
    /** The reader is on AND this page is one it dresses. Everything of ours
     *  that touches the page (type, ground, leaf) asks this, not readerViewOn,
     *  so a publisher's own page is never altered. */
    private var readerDressesPage: Bool { readerViewOn && Self.isReaderPage(webView?.url ?? url) }
    private weak var standardItem: UIBarButtonItem?
    /** The aA button — text size and typeface for the reader view. */
    private weak var displayItem: UIBarButtonItem?
    /**
     * THE READER'S FONT, REGISTERED WITH THE PROCESS — NOT FETCHED.
     *
     * Owner: "The reader view is not space grotesk." It never could be. The
     * stylesheet asked for the face over the network:
     *   @font-face { src: url("https://withphoebe.app/reader/space-grotesk.woff2") }
     * and oremus serves
     *   Content-Security-Policy: default-src 'self'
     * with no font-src of its own, so font-src falls back to 'self' and a font
     * from any other origin is refused before it is fetched. The file was fine
     * (200, correct MIME, CORS open) and the CSS was fine; the page simply
     * would not allow it, so every rule naming "Space Grotesk" fell through to
     * the system sans. No amount of stylesheet work could have fixed that.
     *
     * Registering the face with CoreText sidesteps the question entirely: the
     * family becomes available to this PROCESS, so the web view resolves
     * font-family:"Space Grotesk" as an installed font with no request to
     * make and nothing for a CSP to block. It also fixes the same problem for
     * any other host we ever point the reader at.
     *
     * The .ttf files ride in via the web bundle (public/reader), which is a
     * folder reference — so they ship without touching the Xcode project, and
     * cap:sync keeps them current. The widget already carried the same two.
     */
    private static let readerFontsRegistered: Bool = {
        var ok = false
        for name in ["SpaceGrotesk-Regular", "SpaceGrotesk-Bold"] {
            guard let url = Bundle.main.url(forResource: name, withExtension: "ttf", subdirectory: "public/reader") else { continue }
            var err: Unmanaged<CFError>?
            if CTFontManagerRegisterFontsForURL(url as CFURL, .process, &err) {
                ok = true
            } else if let e = err?.takeRetainedValue() {
                // Already registered is a success for our purposes, not a fault.
                let code = CFErrorGetCode(e)
                if code == CTFontManagerError.alreadyRegistered.rawValue { ok = true }
            }
        }
        return ok
    }()

    /**
     * Push the REMEMBERED state into a freshly loaded page.
     *
     * The injected stylesheet starts enabled at document-start (that is what
     * makes the reader paint without a flash of the site's own design), so a
     * stored "off" has to be applied once the document exists — otherwise the
     * preference is written, read, and then silently ignored on every load,
     * and the toggle only appears to work until you leave the page.
     */

    // MARK: - Reader display (text size + typeface)

    /**
     * THE READER'S OWN DISPLAY SETTINGS — the same two choices the offices
     * offer, on the pages the offices hand you off to.
     *
     * Owner: "lets have a settings ui on those slides like in offices where
     * they could increase or decrease the size or change the font in a drop
     * down." The office deck has had this for a while (OfficeDisplaySheet);
     * a scripture reading opened from that deck is a NATIVE web view, so the
     * deck's sheet cannot reach it — its type was fixed by readerJS and there
     * was nothing to turn.
     *
     * Deliberately the SAME vocabulary as the deck rather than a second one:
     * four sizes and three typefaces, the identical scales and families from
     * lib/officeDisplay.ts. Two lists that mean the same thing but drift are
     * the recurring bug in this codebase; if the deck gains a face, this
     * should gain it too.
     *
     * Device-local (UserDefaults), like the deck's own — this is per-screen
     * ergonomics, not part of anybody's rule.
     */
    private static let readerScaleKey = "phoebe.reader.fontScale"
    private static let readerFontKey = "phoebe.reader.font"
    /** Matches OFFICE_FONT_SCALES in lib/officeDisplay.ts. */
    private static let readerScales: [Double] = [0.85, 1.0, 1.15, 1.3]
    /** Matches OFFICE_FONT_FAMILIES. Keys are the same strings the web uses. */
    private static let readerFonts: [(id: String, label: String, css: String)] = [
        ("grotesk", "Grotesk", "'Space Grotesk', ui-sans-serif, system-ui, sans-serif"),
        ("georgia", "Georgia", "Georgia, 'Times New Roman', serif"),
        ("arial", "Arial", "Arial, Helvetica, sans-serif"),
    ]
    /** The size readerJS sets; every scale is a multiple of it. */

    private var readerScale: Double {
        get {
            let v = UserDefaults.standard.double(forKey: Self.readerScaleKey)
            return Self.readerScales.contains(v) ? v : 1.0
        }
        set { UserDefaults.standard.set(newValue, forKey: Self.readerScaleKey) }
    }
    private var readerFontId: String {
        get {
            let v = UserDefaults.standard.string(forKey: Self.readerFontKey) ?? "grotesk"
            return Self.readerFonts.contains(where: { $0.id == v }) ? v : "grotesk"
        }
        set { UserDefaults.standard.set(newValue, forKey: Self.readerFontKey) }
    }

    /**
     * Applied as ONE override stylesheet appended after readerJS, rather than
     * by templating readerJS itself. That string is long, escape-sensitive and
     * shared by the saved-page path; a separate sheet with the same specificity
     * cannot break it, and re-applying is just a text swap.
     *
     * Only the reading text moves. Eyebrows, by-lines, captions and notes keep
     * their size — they are furniture, not the passage — and verse numbers are
     * sized in `em`, so they follow the body down on their own.
     */
    /**
     * EVERY READER THE BUTTON APPEARS ON, NOT JUST OREMUS (owner, 2026-09-12:
     * "the new text adjusts on readers don't work — they don't change the
     * reader's formatting"). The override only ever named `.bibletext`, so on
     * Forward Day by Day, a saint's page and VerseVoice the menu changed
     * nothing. Each reader's reading-text rule from readerJS is mirrored here
     * with its OWN base size, so a scale means the same thing on every page,
     * and prefixed `html body` so it out-specifies the rule it overrides
     * whatever order the two stylesheets end up in.
     *
     * Default size and face emit NOTHING: readerJS's own design stands (a
     * saint's prayer set in Georgia, oremus at 19px). Only a choice away from
     * the default writes a rule.
     */
    private static let readerTextRules: [(selectors: [String], basePx: Double)] = [
        ([".bibletext"], 19),
        ([".fl-post-feed-content p"], 20),
        // Henri Nouwen's meditation: readerJS sets its body at 20px under this
        // scope, so the aA has to name it too or "Larger" changes nothing
        // (audit, 2026-09-14). Its h1 date and h3 title keep their size.
        ([".blog-item-inner-wrapper p", ".blog-item-inner-wrapper li"], 20),
        // Day by Day's date + feast heading is an h1 wrapping a <p>; it is
        // furniture and keeps its size (owner, 2026-09-12, seeing it at
        // "Larger": "that is too large").
        (["article.fdd p:not(h1 p)", "article.fdd li"], 20),
        (["html.phoebe-saint .pray-container p", "html.phoebe-saint .pray-container li", "html.phoebe-saint .pray-container .bio"], 20),
        (["html.phoebe-saint .pray-container ldf-liturgical-document", "html.phoebe-saint .pray-container ldf-liturgical-document *"], 21),
        (["article.node-versevoice .field-item", "article.node-versevoice .field-item p",
          "article.node-versevoice p", "article.node-versevoice li", "article.node-versevoice blockquote"], 22),
        // The Living Church's commentary, 22px in readerJS. Its class is named
        // twice there to outrank tagDiv's inline block styles, and twice here
        // too, so `html body` still puts the aA on top. The rebuilt title and
        // by-line sit outside `.tdb-block-inner`, so they keep their size.
        ([".tdb_single_content.tdb_single_content .tdb-block-inner p", ".tdb_single_content.tdb_single_content .tdb-block-inner li"], 22),
        // Taizé's daily prayer, 22px in readerJS, class doubled there against
        // the site's utility classes — doubled here too, under `html body`.
        // The date eyebrow above it is furniture and keeps its size.
        ([".phoebe-taize-text.phoebe-taize-text", ".phoebe-taize-text.phoebe-taize-text *"], 22),
        // The week's prayer from The Episcopal Church, 22px in readerJS and
        // doubled there against WordPress's own block classes. Its heading —
        // the prayer's name — and the week's title above it are furniture and
        // keep their size.
        ([".phoebe-ec-text.phoebe-ec-text", ".phoebe-ec-text.phoebe-ec-text *",
          ".news-article-body p", ".news-article-body li"], 22),
        // The Bible study's movement, 22px in readerJS. Its heading and the
        // study's title above it are furniture and keep their size.
        ([".single-entry .entry-content p", ".single-entry .entry-content li"], 22),
    ]
    private static let readerFamilySelectors: [String] = [
        ".bible", ".bibletext", ".bibletext *",
        ".fl-post-feed-content", ".fl-post-feed-content *",
        ".blog-item-inner-wrapper p", ".blog-item-inner-wrapper li",
        "article.fdd p:not(h1 p)", "article.fdd li",
        "html.phoebe-saint .pray-container p", "html.phoebe-saint .pray-container li", "html.phoebe-saint .pray-container .bio",
        "html.phoebe-saint .pray-container ldf-liturgical-document", "html.phoebe-saint .pray-container ldf-liturgical-document *",
        "article.node-versevoice", "article.node-versevoice *",
        ".tdb_single_content.tdb_single_content .tdb-block-inner", ".tdb_single_content.tdb_single_content .tdb-block-inner *",
        ".phoebe-taize-text.phoebe-taize-text", ".phoebe-taize-text.phoebe-taize-text *",
        ".phoebe-ec-text.phoebe-ec-text", ".phoebe-ec-text.phoebe-ec-text *",
        ".news-article-body p", ".news-article-body li",
        ".single-entry .entry-content p", ".single-entry .entry-content li",
    ]
    /** The same selector, two ancestors deeper — so it outranks the readerJS
     *  rule it mirrors whatever order the two stylesheets land in. A selector
     *  already rooted at html.phoebe-saint gets `body` after the root. */
    private static func outranking(_ sel: String) -> String {
        if sel.hasPrefix("html.") {
            if let sp = sel.firstIndex(of: " ") { return String(sel[..<sp]) + " body" + String(sel[sp...]) }
            return sel
        }
        return "html body \(sel)"
    }
    func applyReaderDisplay() {
        let scale = readerScale
        let fontId = readerFontId
        let family = Self.readerFonts.first(where: { $0.id == fontId })?.css ?? Self.readerFonts[0].css
        var css = ""
        if scale != 1.0 {
            for rule in Self.readerTextRules {
                let px = Int((rule.basePx * scale).rounded())
                let sel = rule.selectors.map(Self.outranking).joined(separator: ",")
                css += "\(sel){font-size:\(px)px!important;}"
            }
        }
        if fontId != "grotesk" {
            let sel = Self.readerFamilySelectors.map(Self.outranking).joined(separator: ",")
            css += "\(sel){font-family:\(family)!important;}"
        }
        let js = """
        (function(){
          var id='phoebe-reader-display';
          var el=document.getElementById(id);
          var host=document.head||document.documentElement;
          if(!el){ el=document.createElement('style'); el.id=id; host.appendChild(el); }
          el.textContent=\(Self.jsStringLiteral(css));
          // Keep it LAST, so a stylesheet a page adds after us can't take the type back.
          if(el.parentNode && el.parentNode.lastElementChild!==el){ el.parentNode.appendChild(el); }
        })();
        """
        webView?.evaluateJavaScript(js, completionHandler: nil)
    }

    /** A JS string literal built by JSONSerialization — never by hand. */
    private static func jsStringLiteral(_ s: String) -> String {
        if let d = try? JSONSerialization.data(withJSONObject: [s], options: []),
           let arr = String(data: d, encoding: .utf8) {
            return String(arr.dropFirst().dropLast())
        }
        return "''"
    }

    /** The aA button's menu — one single-selection group per choice. */
    private func readerDisplayMenu() -> UIMenu {
        let sizeLabels = ["Small", "Default", "Large", "Larger"]
        let sizes = zip(Self.readerScales, sizeLabels).map { scale, label in
            UIAction(title: label, state: readerScale == scale ? .on : .off) { [weak self] _ in
                guard let self = self else { return }
                self.readerScale = scale
                self.applyReaderDisplay()
                self.refreshReaderDisplayMenu()
            }
        }
        let fonts = Self.readerFonts.map { f in
            UIAction(title: f.label, state: readerFontId == f.id ? .on : .off) { [weak self] _ in
                guard let self = self else { return }
                self.readerFontId = f.id
                self.applyReaderDisplay()
                self.refreshReaderDisplayMenu()
            }
        }
        return UIMenu(title: "", children: [
            UIMenu(title: "Text size", options: [.displayInline, .singleSelection], children: sizes),
            UIMenu(title: "Typeface", options: [.displayInline, .singleSelection], children: fonts),
        ])
    }

    /** Rebuild so the checkmarks show the new choice next time it opens. */
    private func refreshReaderDisplayMenu() {
        displayItem?.menu = readerDisplayMenu()
    }
    /** The aA button — ONE maker for all three chrome builders (office,
     *  newsletter, refreshReaderChrome), so a page that gets a Standard button
     *  always gets this beside it. */
    private func makeDisplayItem() -> UIBarButtonItem {
        let display = UIBarButtonItem(
            image: UIImage(systemName: "textformat.size"),
            menu: readerDisplayMenu(),
        )
        display.accessibilityLabel = "Text size and typeface"
        displayItem = display
        return display
    }

    /**
     * Standard/Reader, for a publisher's page the reader dresses, and nil on
     * Phoebe's own (/texts/, the Brother Lawrence course). Those have no other
     * version to go back to: owner, 2026-12-22, of that button: "keep the
     * green design".
     */
    private func makeStandardItem() -> UIBarButtonItem? {
        guard !Self.isPhoebeText(webView?.url ?? url) else { return nil }
        let item = UIBarButtonItem(title: readerViewOn ? "Standard" : "Reader", style: .plain, target: self, action: #selector(toggleReaderView))
        item.accessibilityLabel = "Switch between Phoebe's reader view and the standard page"
        standardItem = item
        return item
    }

    private func applyReaderState() {
        webView?.evaluateJavaScript("window.__phoebeReaderSet && window.__phoebeReaderSet(\(readerViewOn))", completionHandler: nil)
        standardItem?.title = readerViewOn ? "Standard" : "Reader"
        syncReaderBackdrop()
        applyQuizGround()
        // Reader mode owns the type; Standard shows the site's own.
        if readerDressesPage { applyReaderDisplay() }
    }

    /**
     * A QUIZ READING'S PAGE LETS ITS LIGHTER WASH THROUGH (owner, 2026-12-15,
     * on TestFlight: the header had gone lighter, the page had not). The
     * saints' pages are an Ionic app, and readerJS paints `ion-content` a solid
     * #0A1A10 — measured on his screenshot as the flat #09180F over the whole
     * reading, covering the wash. Quiz readings only, and only in reader mode;
     * the leafed readers keep their own ground. Runs at every commit (via
     * applyReaderState) and once on appear, for a preloaded page.
     */
    private func applyQuizGround() {
        let on = isQuizReading && readerDressesPage
        let js = """
        (function(){var id='phoebe-quiz-ground',el=document.getElementById(id);
        if(!\(on)){if(el)el.remove();return;}
        if(el)return;el=document.createElement('style');el.id=id;
        el.textContent='ion-content{--background:transparent!important;background:transparent!important;}ion-app,ion-router-outlet,.ion-page,html,body{background:transparent!important;}';
        (document.head||document.documentElement).appendChild(el);})();
        """
        webView?.evaluateJavaScript(js, completionHandler: nil)
    }

    /** The backdrop belongs to reader mode only — Standard shows the site's
     *  own ground, which is what "standard" means. */
    private func syncReaderBackdrop() {
        let on = readerDressesPage
        readerBackdrop?.isHidden = !on || isQuizReading
        readerWash?.isHidden = !on
    }

    override func viewDidLayoutSubviews() {
        super.viewDidLayoutSubviews()
        // CAGradientLayer doesn't autolayout; without this it keeps its
        // zero frame and the wash never appears.
        readerWashLayer?.frame = readerWash?.bounds ?? .zero
    }

    @objc private func toggleReaderView() {
        readerViewOn.toggle()
        applyReaderState()
        // The item itself, not a slot: it lives in rightBarButtonItems now,
        // and reading the slot back would rename whatever else is there.
        standardItem?.title = readerViewOn ? "Standard" : "Reader"
        /**
         * AND RE-DRESS THE CHROME, because WHICH VIEW WE ARE IN is half of
         * what decides the bar's colour.
         *
         * applyChrome resolves the bar from `readerOwnsGround`, which reads
         * `readerViewOn` — but nothing here ever asked it to look again. So
         * tapping Standard on Forward Day by Day left the deck's green bar
         * sitting over the publisher's white page (seen in the simulator,
         * which is the only way this was ever going to show up), and tapping
         * Reader back from a white page left a white bar over the green.
         *
         * Twice: once now, so the bar changes with the tap rather than a
         * moment later, and once after the page's own styles have settled,
         * for the Standard direction where the colour we want belongs to a
         * page that is only just getting its background back.
         */
        syncChromeToPage()
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.35) { [weak self] in
            self?.syncChromeToPage()
        }
    }

    @objc private func officeNavNext() {
        if let next = officeNextReading {
            if officeStepsInPlace {
                officeEarlierReadings.append((url: webView.url ?? url, slideLabel: officeSlideLabel, sectionLabel: officeSectionLabel))
            }
            officeNextReading = officeLaterReadings.isEmpty ? nil : officeLaterReadings.removeFirst()
            showOfficeReadingInPlace(next)
            onOfficeAdvancedInPlace?()
            return
        }
        handingOff = true
        dismiss(animated: true) { [weak self] in self?.onOfficeNext?() }
    }

    /// The previous reading of a run, in place (see officeLaterReadings).
    private func officeStepBackInPlace() -> Bool {
        guard officeStepsInPlace, let previous = officeEarlierReadings.popLast() else { return false }
        if let next = officeNextReading { officeLaterReadings.insert(next, at: 0) }
        officeNextReading = (url: webView.url ?? url, slideLabel: officeSlideLabel, sectionLabel: officeSectionLabel)
        showOfficeReadingInPlace(previous)
        onOfficeRetreatedInPlace?()
        return true
    }

    /// Crossfades this web view to another reading and relabels the pill.
    private func showOfficeReadingInPlace(_ next: (url: URL, slideLabel: String?, sectionLabel: String?)) {
        officeSlideLabel = next.slideLabel
        officeSectionLabel = next.sectionLabel
        let pillText = [next.slideLabel, next.sectionLabel]
            .compactMap { $0 }
            .filter { !$0.trimmingCharacters(in: .whitespaces).isEmpty }
            .joined(separator: " · ")
            .uppercased()
        UIImpactFeedbackGenerator(style: .light).impactOccurred()
        UIView.transition(with: webView, duration: 0.35, options: [.transitionCrossDissolve, .allowUserInteraction]) {
            self.webView.alpha = 0.0
        } completion: { _ in
            Self.loadReaderURL(self.webView, next.url)
            self.webView.scrollView.setContentOffset(.zero, animated: false)
            UIView.animate(withDuration: 0.45, delay: 0.25, options: [.allowUserInteraction]) {
                self.webView.alpha = 1.0
            }
        }
        if let label = officeNavLabel {
            UIView.transition(with: label, duration: 0.3, options: .transitionCrossDissolve) {
                label.text = pillText
                label.isHidden = pillText.isEmpty
            }
        }
    }
    @objc private func reload() { webView.reload() }
    @objc private func goBack() { if webView.canGoBack { webView.goBack() } }
    @objc private func goForward() { if webView.canGoForward { webView.goForward() } }
    @objc private func openInSafari() { UIApplication.shared.open(webView.url ?? url) }
    @objc private func share() {
        let activity = UIActivityViewController(activityItems: [webView.url ?? url], applicationActivities: nil)
        // iPad needs a popover anchor; the share button is the last toolbar item.
        activity.popoverPresentationController?.barButtonItem = toolbarItems?.last
        present(activity, animated: true)
    }

    // ── WKNavigationDelegate ────────────────────────────────────────────────
    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        // A later load succeeded — take the failure panel down.
        loadFailureView?.removeFromSuperview()
        loadFailureView = nil
        UIView.animate(withDuration: 0.25, animations: { [weak self] in
            self?.progressView.alpha = 0
        }) { [weak self] _ in
            self?.progressView.setProgress(0, animated: false)
        }
        updateNavButtons()
        readSiteOwnName()
        // The page has painted — take its background and match the chrome to it.
        syncChromeToPage()
        refreshReaderChrome()
        // …and again shortly after. Plenty of sites paint a plain body first and
        // drop their masthead in a beat later (a web font, a lazy stylesheet),
        // and the first sample would then have read the page before it had the
        // band we are trying to match.
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.6) { [weak self] in
            self?.syncChromeToPage()
            self?.refreshReaderChrome()
        }
        scrollToDeepLinkedWork()
        settleOremusPage()
    }

    func webView(_ webView: WKWebView, didFail navigation: WKNavigation!, withError error: Error) {
        UIView.animate(withDuration: 0.25) { [weak self] in self?.progressView.alpha = 0 }
        updateNavButtons()
        // Reveal whatever there is — an error page they can read beats a veil
        // that never lifts.
        hideVeil()
    }

    /**
     * THE INITIAL LOAD FAILED — and a failed PROVISIONAL navigation paints
     * nothing at all.
     *
     * Reported: a blank white page with only "Back" on it, opening a Visio
     * Divina reflection. That is exactly this: WKWebView never commits the
     * navigation, so there is no error page to reveal, and the veil lifting
     * uncovers an empty white web view. This delegate method wasn't
     * implemented at all, so nothing distinguished "offline" from "loaded a
     * blank page" — and the reader was left looking at nothing with no way to
     * tell which.
     *
     * A blank screen is never an acceptable end state (this repo keeps a rule
     * about it). Say what happened, name the site, and offer the two things
     * that actually help: try again, or open it in Safari.
     */
    func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) {
        UIView.animate(withDuration: 0.25) { [weak self] in self?.progressView.alpha = 0 }
        updateNavButtons()
        // 102 is our own refusal of an error answer (see the response policy
        // below); the saved copy is already on its way in.
        if savedCopyShown && (error as NSError).code == 102 { return }
        if (error as NSError).code != NSURLErrorCancelled && showSavedCopy() { return }
        hideVeil()
        // -999 is "cancelled" — a redirect or a second load superseding this
        // one, which is normal and must not raise an error screen.
        if (error as NSError).code == NSURLErrorCancelled { return }
        // oremus not answering at all, with the phone online: Venite, as in
        // settleOremusPage. (Offline, Venite would fail the same way.)
        if (error as NSError).code != NSURLErrorNotConnectedToInternet,
           let failed = (error as NSError).userInfo[NSURLErrorFailingURLErrorKey] as? URL,
           failed.host?.lowercased() == "bible.oremus.org",
           let fallback = Self.oremusFallbackURL(for: failed) {
            webView.load(URLRequest(url: fallback, timeoutInterval: 30))
            return
        }
        showLoadFailure(error)
    }

    /**
     * OREMUS CAN ANSWER "OK" WITH NO PASSAGE IN IT (2026-12-24: its database
     * was down, and "failed to connect to database" opened as the reading).
     * The page is loaded as oremus's own, untouched, so this looks once it is
     * here: a passage page without `.bibletext` (the test lib/pageCache keeps)
     * is a failure. The phone's saved copy if there is one, else the passage
     * on Venite (oremusFallbackURL). The leaf stays up meanwhile.
     */
    private func settleOremusPage() {
        guard let current = webView.url, current.host?.lowercased() == "bible.oremus.org",
              current.query?.contains("passage=") == true else { hideVeilWhenReaderReady(); return }
        webView.evaluateJavaScript("!!document.querySelector('.bibletext')") { [weak self] result, _ in
            guard let self else { return }
            // Moved on, or no plain answer: leave whatever is there.
            guard (result as? Bool) == false, self.webView.url == current else { self.hideVeilWhenReaderReady(); return }
            if !self.savedCopyShown, current == self.url, let html = self.savedHTML, !html.isEmpty {
                self.savedCopyShown = true
                self.webView.loadHTMLString(html, baseURL: current)
            } else if let fallback = Self.oremusFallbackURL(for: current) {
                self.webView.load(URLRequest(url: fallback, timeoutInterval: 30))
            } else {
                self.hideVeilWhenReaderReady()
            }
        }
    }

    /// A readable failure in place of the blank page. Replaced on any later
    /// successful load (see didFinish).
    private func showLoadFailure(_ error: Error) {
        loadFailureView?.removeFromSuperview()
        let host = (webView.url ?? url).host ?? "that page"
        let panel = UIView()
        panel.translatesAutoresizingMaskIntoConstraints = false
        panel.backgroundColor = .clear
        // This controller is .dark throughout (viewDidLoad), so the message
        // came out white on a white page. It follows the ground it lies on.
        if let ground = view.backgroundColor {
            panel.overrideUserInterfaceStyle = Self.isLightColor(ground) ? .light : .dark
        }

        let label = UILabel()
        label.numberOfLines = 0
        label.textAlignment = .center
        label.font = .systemFont(ofSize: 15)
        label.textColor = UIColor.secondaryLabel
        label.text = "Couldn't load \(host).\n\n\(error.localizedDescription)"
        label.translatesAutoresizingMaskIntoConstraints = false

        let retry = UIButton(type: .system)
        retry.setTitle("Try again", for: .normal)
        retry.titleLabel?.font = .systemFont(ofSize: 16, weight: .semibold)
        retry.addTarget(self, action: #selector(retryLoad), for: .touchUpInside)
        retry.translatesAutoresizingMaskIntoConstraints = false

        let safari = UIButton(type: .system)
        safari.setTitle("Open in Safari", for: .normal)
        safari.titleLabel?.font = .systemFont(ofSize: 15)
        safari.addTarget(self, action: #selector(openInSafari), for: .touchUpInside)
        safari.translatesAutoresizingMaskIntoConstraints = false

        panel.addSubview(label); panel.addSubview(retry); panel.addSubview(safari)
        view.addSubview(panel)
        loadFailureView = panel
        NSLayoutConstraint.activate([
            panel.leadingAnchor.constraint(equalTo: view.leadingAnchor, constant: 28),
            panel.trailingAnchor.constraint(equalTo: view.trailingAnchor, constant: -28),
            panel.centerYAnchor.constraint(equalTo: view.centerYAnchor),
            label.topAnchor.constraint(equalTo: panel.topAnchor),
            label.leadingAnchor.constraint(equalTo: panel.leadingAnchor),
            label.trailingAnchor.constraint(equalTo: panel.trailingAnchor),
            retry.topAnchor.constraint(equalTo: label.bottomAnchor, constant: 18),
            retry.centerXAnchor.constraint(equalTo: panel.centerXAnchor),
            safari.topAnchor.constraint(equalTo: retry.bottomAnchor, constant: 6),
            safari.centerXAnchor.constraint(equalTo: panel.centerXAnchor),
            safari.bottomAnchor.constraint(equalTo: panel.bottomAnchor),
        ])
    }

    @objc private func retryLoad() {
        loadFailureView?.removeFromSuperview()
        loadFailureView = nil
        Self.loadReaderURL(webView, webView.url ?? url)
    }

    func webView(_ webView: WKWebView, didCommit navigation: WKNavigation!) {
        updateNavButtons()
        refreshSiteTitle()
        /**
         * PUSH THE NATIVE READER STATE INTO THE NEW DOCUMENT.
         *
         * Every page starts its script with `readerOn = true`; only the
         * Standard/Reader button ever told it otherwise. So Standard → Previous
         * loaded the next issue restyled — cream text, our rebuilt head — over
         * the publisher's white ground, with the backdrop hidden (native said
         * off) and the button reading "Reader". Cream on white (owner:
         * "when I selected a previous version it came white"). The document
         * exists at commit and the user script has already defined
         * __phoebeReaderSet, so this lands before first paint.
         */
        applyReaderState()
    }

    /** The site answered, but with an error (a 500 page): the saved copy, when
     *  there is one, is the reading. Only for the page we were asked to open. */
    func webView(_ webView: WKWebView,
                 decidePolicyFor navigationResponse: WKNavigationResponse,
                 decisionHandler: @escaping (WKNavigationResponsePolicy) -> Void) {
        if navigationResponse.isForMainFrame,
           let http = navigationResponse.response as? HTTPURLResponse, http.statusCode >= 500,
           showSavedCopy() {
            decisionHandler(.cancel)
            return
        }
        decisionHandler(.allow)
    }

    // target=_blank / new-window links: load them in THIS view rather than
    // handing off to the system browser, so a footer/link tap doesn't eject
    // the user to Safari. The toolbar's Safari button is the deliberate exit.
    func webView(_ webView: WKWebView,
                 decidePolicyFor navigationAction: WKNavigationAction,
                 decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        if navigationAction.targetFrame == nil, let url = navigationAction.request.url {
            webView.load(URLRequest(url: url))
            decisionHandler(.cancel)
            return
        }
        decisionHandler(.allow)
    }
}

/**
 * The office's loading ring, in CoreAnimation.
 *
 * The web one is a CSS circle whose border is uniformly faint except for
 * `border-top-color`, spun by `animate-spin`. There is no border-side colour in
 * CoreAnimation, so it is drawn as two strokes on the same circle — the full
 * faint ring, and a quarter-arc at the top over it — and the arc is what spins.
 */
final class OfficeSpinnerView: UIView {
    // rgb(143,175,150) — the --ot-sage the office's ring uses.
    private static let sage = UIColor(red: 143.0 / 255, green: 175.0 / 255, blue: 150.0 / 255, alpha: 1)
    private let track = CAShapeLayer()
    private let head = CAShapeLayer()

    override init(frame: CGRect) {
        super.init(frame: frame)
        isUserInteractionEnabled = false
        for layer in [track, head] {
            layer.fillColor = UIColor.clear.cgColor
            layer.lineWidth = 2
            self.layer.addSublayer(layer)
        }
        track.strokeColor = Self.sage.withAlphaComponent(0.25).cgColor
        head.strokeColor = Self.sage.withAlphaComponent(0.75).cgColor
    }
    required init?(coder: NSCoder) { fatalError("init(coder:) has not been implemented") }

    override func layoutSubviews() {
        super.layoutSubviews()
        // Inset by half the stroke so the ring sits inside the bounds, the way
        // a CSS border does.
        let rect = bounds.insetBy(dx: 1, dy: 1)
        let centre = CGPoint(x: rect.midX, y: rect.midY)
        let radius = min(rect.width, rect.height) / 2
        track.frame = bounds
        head.frame = bounds
        track.path = UIBezierPath(ovalIn: rect).cgPath
        // The top quarter: from -135° to -45°, i.e. centred on straight up.
        head.path = UIBezierPath(
            arcCenter: centre, radius: radius,
            startAngle: -3 * .pi / 4, endAngle: -.pi / 4, clockwise: true
        ).cgPath
    }

    func startAnimating() {
        guard head.animation(forKey: "spin") == nil else { return }
        let spin = CABasicAnimation(keyPath: "transform.rotation.z")
        spin.fromValue = 0
        spin.toValue = 2 * Double.pi
        spin.duration = 1            // Tailwind's animate-spin is 1s linear.
        spin.repeatCount = .infinity
        spin.timingFunction = CAMediaTimingFunction(name: .linear)
        // Rotate about the middle, not the layer's origin.
        head.anchorPoint = CGPoint(x: 0.5, y: 0.5)
        head.add(spin, forKey: "spin")
    }
    func stopAnimating() { head.removeAnimation(forKey: "spin") }
}

// ── Slide transition ────────────────────────────────────────────────────────
//
// Makes the browser slide in from the right (and back out to the right on
// close) like advancing to the next slide — instead of the default modal
// sheet that animates up from the bottom and reads as "leaving the app".

final class SlideTransitionDelegate: NSObject, UIViewControllerTransitioningDelegate {
    // Set by the browser's edge-pan handler while a swipe-to-dismiss is in
    // flight; nil for a button-tap dismiss (which just animates normally).
    var interactiveDismiss: UIPercentDrivenInteractiveTransition?

    func animationController(forPresented presented: UIViewController,
                             presenting: UIViewController,
                             source: UIViewController) -> UIViewControllerAnimatedTransitioning? {
        SlideTransitionAnimator(presenting: true)
    }
    func animationController(forDismissed dismissed: UIViewController) -> UIViewControllerAnimatedTransitioning? {
        SlideTransitionAnimator(presenting: false)
    }
    func interactionControllerForDismissal(using animator: UIViewControllerAnimatedTransitioning) -> UIViewControllerInteractiveTransitioning? {
        interactiveDismiss
    }
}

final class SlideTransitionAnimator: NSObject, UIViewControllerAnimatedTransitioning {
    private let presenting: Bool
    init(presenting: Bool) { self.presenting = presenting }

    func transitionDuration(using ctx: UIViewControllerContextTransitioning?) -> TimeInterval { 0.33 }

    func animateTransition(using ctx: UIViewControllerContextTransitioning) {
        let container = ctx.containerView
        let duration = transitionDuration(using: ctx)

        /**
         * A FADE, not a slide.
         *
         * Owner: "change the way the external website content comes in — not
         * that slide-in, but the way it transitions to other pages or
         * slideshows, like a fade."
         *
         * A horizontal slide announces "a different app opened on top of
         * yours". Everywhere else Phoebe changes what you're looking at by
         * cross-fading — the office slides, the page reveals — and the office
         * continuing on venite.app is a change of surface, not a departure. The
         * fade makes the browser feel like the next page of the liturgy rather
         * than somewhere you were sent.
         *
         * The very slight scale keeps a pure opacity fade from reading as a
         * flicker; it's small enough to feel like settling rather than zooming.
         */
        if presenting {
            guard let toVC = ctx.viewController(forKey: .to),
                  let toView = ctx.view(forKey: .to) else {
                ctx.completeTransition(false); return
            }
            toView.frame = ctx.finalFrame(for: toVC)
            toView.alpha = 0
            toView.transform = CGAffineTransform(scaleX: 1.02, y: 1.02)
            container.addSubview(toView)
            UIView.animate(withDuration: duration, delay: 0, options: [.curveEaseOut], animations: {
                toView.alpha = 1
                toView.transform = .identity
            }, completion: { _ in
                ctx.completeTransition(!ctx.transitionWasCancelled)
            })
        } else {
            // The presenter's view stays behind (overFullScreen), so fading the
            // browser out reveals it. Driven by the same percent-based
            // interactive transition as before, so the edge-swipe still tracks
            // the finger — it dims across the drag instead of sliding.
            guard let fromView = ctx.view(forKey: .from) else {
                ctx.completeTransition(false); return
            }
            UIView.animate(withDuration: duration, delay: 0, options: [.curveEaseIn], animations: {
                fromView.alpha = 0
                fromView.transform = CGAffineTransform(scaleX: 1.02, y: 1.02)
            }, completion: { _ in
                if ctx.transitionWasCancelled {
                    // Released before the threshold — restore it in place.
                    // UIView.animate otherwise leaves the model layer at the
                    // final (invisible) values.
                    fromView.alpha = 1
                    fromView.transform = .identity
                } else {
                    fromView.removeFromSuperview()
                }
                ctx.completeTransition(!ctx.transitionWasCancelled)
            })
        }
    }
}

// ── Presenter ─────────────────────────────────────────────────────────────
//
// Single entry point used from BibleBrowserPlugin. Wraps the controller in a
// UINavigationController (top bar + bottom toolbar render automatically) and
// presents it with the custom slide transition + dark Phoebe chrome.

@objcMembers
final class BibleBrowser: NSObject {
    static let shared = BibleBrowser()
    private override init() { super.init() }

    // A few warm, already-loading web views keyed by absolute URL, so tapping a
    // card whose page we preloaded on the home screen opens instantly. Capped
    // so we never hold more than a handful of live pages in memory.
    private var warm: [(url: String, webView: WKWebView)] = []
    private let warmCap = 3

    // Start a background load for `url` unless we're already warming it. Called
    // from JS (PhoebeNative.preloadInAppBrowser) when a newsletter card mounts.
    func preload(url: URL) {
        let key = url.absoluteString
        if warm.contains(where: { $0.url == key }) { return }
        let wv = BibleWebViewController.makeWebView()
        BibleWebViewController.loadReaderURL(wv, url)
        warm.append((url: key, webView: wv))
        while warm.count > warmCap { warm.removeFirst() }
    }

    private func takeWarm(for url: URL) -> WKWebView? {
        let key = url.absoluteString
        guard let idx = warm.firstIndex(where: { $0.url == key }) else { return nil }
        let wv = warm[idx].webView
        warm.remove(at: idx)
        return wv
    }

    /**
     * Returns whether a reader is now on screen (or committed to appearing, if
     * it is waiting out a dismissal). FALSE means nothing opened and nothing
     * will — the plugin hands that back to the web, so a page can say so
     * instead of sitting there looking unchanged (audit, 2026-09-19: the
     * silence is what made the owner's "it opened nothing" so hard to find).
     */
    @discardableResult
    func present(
        url: URL,
        from presenter: UIViewController?,
        /// A page saved for offline — see BibleWebViewController.savedHTML.
        savedHTML: String? = nil,
        onJournal: (() -> Void)? = nil,
        onDismiss: (() -> Void)? = nil,
        /// Told which exit was taken, where a page has more than one (a track
        /// page's Back and Done). When given, it replaces onDismiss.
        onDismissAction: ((String?) -> Void)? = nil,
        onChangeFormat: (() -> Void)? = nil,
        onListen: (() -> Void)? = nil,
        isArticle: Bool = false,
        backChrome: Bool = false,
        officeChrome: Bool = false,
        officeTitle: String? = nil,
        officeSlideLabel: String? = nil,
        officeSectionLabel: String? = nil,
        previousIssues: [(title: String, url: URL)] = [],
        officeNextReading: (url: URL, slideLabel: String?, sectionLabel: String?)? = nil,
        onOfficeAdvancedInPlace: (() -> Void)? = nil,
        officeLaterReadings: [(url: URL, slideLabel: String?, sectionLabel: String?)] = [],
        officeStepsInPlace: Bool = false,
        onOfficeRetreatedInPlace: (() -> Void)? = nil,
        snapshotVeilImage: UIImage? = nil,
        onOfficePrev: (() -> Void)? = nil,
        onOfficeNext: (() -> Void)? = nil,
        onOfficeDisplaySettings: (() -> Void)? = nil,
        onOpenReaderView: ((URL) -> Void)? = nil,
        /// See BibleWebViewController.bottomActionTitle.
        bottomAction: String? = nil,
        /// False on the one retry a mid-dismissal earns, so it cannot loop.
        retryOnDismissal: Bool = true,
    ) -> Bool {
        /**
         * A PRESENTATION THAT CANNOT HAPPEN STILL HAS TO TELL THE WEB
         * (native audit, 2026-09-08).
         *
         * This bailed silently while the plugin went on to resolve the call as
         * success, so the JS believed a reader had opened and sat waiting for
         * `phoebe:browserfinished` that could never come — the reading never
         * marked read, and the pending-read slot in openExternal was held by a
         * browser that does not exist. Running onDismiss is exactly the "the
         * reader closed" signal, and it is the truth here: nothing opened.
         *
         * The second case is the same shape — UIKit refuses to present over a
         * view controller that is already presenting, with nothing but a
         * console warning to show for it.
         */
        guard let root = presenter else { onDismiss?(); return false }
        /**
         * PRESENT FROM THE TOP OF THE STACK, not from the root.
         *
         * This used to refuse outright whenever ANYTHING was presented over
         * the app — and refuse silently, as far as the person tapping was
         * concerned: the web was told "the reader closed" and left showing
         * whatever it had been showing. The owner met it as a course that
         * would not open (2026-09-19).
         *
         * UIKit only refuses to present from a controller that is ALREADY
         * presenting something; the thing it is presenting can present in
         * turn. So walk to the top and present from there.
         */
        var presenter = root
        var onItsWayOut: UIViewController? = nil
        while let above = presenter.presentedViewController {
            if above.isBeingDismissed { onItsWayOut = above; break }
            presenter = above
        }
        /**
         * SOMETHING ON ITS WAY OUT IS NOT A REFUSAL — it is a moment to wait
         * (audit, 2026-09-19). Closing a sheet and tapping a course in the
         * same beat used to present nothing at all, which is precisely the
         * case the comment above says it handles. So ride the dismissal's own
         * transition and try again when it has finished. ONCE: a second
         * failure is a real one, and a retry that can retry is a loop.
         */
        if let leaving = onItsWayOut, retryOnDismissal {
            let again = { [weak self] in
                _ = self?.present(
                    url: url, from: root, savedHTML: savedHTML, onJournal: onJournal,
                    onDismiss: onDismiss, onDismissAction: onDismissAction,
                    onChangeFormat: onChangeFormat, onListen: onListen, isArticle: isArticle,
                    backChrome: backChrome, officeChrome: officeChrome, officeTitle: officeTitle,
                    officeSlideLabel: officeSlideLabel, officeSectionLabel: officeSectionLabel,
                    previousIssues: previousIssues,
                    officeNextReading: officeNextReading, onOfficeAdvancedInPlace: onOfficeAdvancedInPlace,
                    officeLaterReadings: officeLaterReadings, officeStepsInPlace: officeStepsInPlace,
                    onOfficeRetreatedInPlace: onOfficeRetreatedInPlace,
                    snapshotVeilImage: snapshotVeilImage,
                    onOfficePrev: onOfficePrev, onOfficeNext: onOfficeNext,
                    onOfficeDisplaySettings: onOfficeDisplaySettings,
                    onOpenReaderView: onOpenReaderView, bottomAction: bottomAction, retryOnDismissal: false,
                )
            }
            if let coordinator = leaving.transitionCoordinator {
                coordinator.animate(alongsideTransition: nil) { _ in again() }
            } else {
                DispatchQueue.main.asyncAfter(deadline: .now() + 0.35, execute: again)
            }
            return true
        }
        /**
         * …EXCEPT OVER OURSELVES. A second reader stacked on the first is
         * never what anyone meant, and the one underneath would be stranded
         * with no way back.
         *
         * THE READER IS ALWAYS WRAPPED IN A UINavigationController (see the
         * tail of this function), so the walk lands on the NAV controller and
         * `presenter is BibleWebViewController` is false — which let a second
         * reader stack over the first on a double tap, with the first
         * newsletter's pending read cancelled by the second open (audit,
         * 2026-09-19, a regression from the walk above). Ask what the nav is
         * SHOWING, not what it is.
         */
        if (presenter as? UINavigationController)?.viewControllers.first is BibleWebViewController {
            onDismiss?(); return false
        }
        if presenter is BibleWebViewController { onDismiss?(); return false }
        if presenter.presentedViewController != nil { onDismiss?(); return false }
        // A warm view is already loading the live page, which is what opens;
        // the saved copy only stands behind it.
        let vc = BibleWebViewController(
            url: url,
            preloadedWebView: takeWarm(for: url),
            savedHTML: savedHTML,
        )
        // officeChrome is its OWN light-chrome page (bible.com / oremus are
        // light), so it gets the article-flavoured starting posture — no dark
        // flash before the page paints — on top of its own button set below.
        vc.isArticle = isArticle || officeChrome
        vc.backChrome = backChrome
        vc.officeChrome = officeChrome
        vc.officeTitleText = officeTitle
        vc.officeSlideLabel = officeSlideLabel
        vc.officeSectionLabel = officeSectionLabel
        vc.previousIssues = previousIssues
        vc.snapshotVeilImage = snapshotVeilImage
        vc.onOfficePrev = onOfficePrev
        vc.onOfficeNext = onOfficeNext
        vc.officeNextReading = officeNextReading
        vc.onOfficeAdvancedInPlace = onOfficeAdvancedInPlace
        vc.officeLaterReadings = officeLaterReadings
        vc.officeStepsInPlace = officeStepsInPlace
        vc.onOfficeRetreatedInPlace = onOfficeRetreatedInPlace
        vc.onOfficeDisplaySettings = onOfficeDisplaySettings
        vc.onOpenReaderView = onOpenReaderView
        vc.bottomActionTitle = bottomAction
        vc.onJournal = onJournal
        vc.onDismiss = onDismiss
        vc.onDismissAction = onDismissAction
        vc.onChangeFormat = onChangeFormat
        vc.onListen = onListen
        // Office-chrome pages are light pages too (bible.com / oremus) — one
        // flag decides the starting posture for both flavours, so it can't
        // drift the way two independent checks would.
        //
        // Venite specifically joins them. Owner: "on Venite, is it doing dark
        // mode automatically — take that out." Forcing .dark here doesn't just
        // colour our own bars; it cascades to the WEB VIEW too (see viewDidLoad's
        // own note on why — matching prefers-color-scheme so most sites render
        // dark), which was pushing Venite's OWN page into a dark rendering it
        // never asked for, on top of our chrome. Venite is normally light, so it
        // gets the same "start neutral, let syncChromeToPage correct it after
        // paint" treatment as an article — not forced into a theme it doesn't
        // choose for itself.
        let isVenite = url.host?.lowercased().hasSuffix("venite.app") ?? false
        let startsLight = isArticle || officeChrome || isVenite
        let nav = UINavigationController(rootViewController: vc)
        nav.overrideUserInterfaceStyle = startsLight ? .light : .dark
        // Keep the top + bottom bars pinned — never collapse/minimize on scroll
        // or tap, so the back + Journal buttons stay reachable the whole read.
        nav.hidesBarsOnSwipe = false
        nav.hidesBarsOnTap = false

        // Dark Phoebe chrome for the top navigation bar.
        let barAppearance = UINavigationBarAppearance()
        barAppearance.configureWithOpaqueBackground()
        barAppearance.backgroundColor = startsLight ? .white : PhoebeBrowserColor.bar
        barAppearance.titleTextAttributes = [.foregroundColor: startsLight ? UIColor.black : PhoebeBrowserColor.text]
        barAppearance.shadowColor = UIColor.clear
        nav.navigationBar.standardAppearance = barAppearance
        nav.navigationBar.scrollEdgeAppearance = barAppearance
        nav.navigationBar.compactAppearance = barAppearance
        nav.navigationBar.tintColor = startsLight ? .black : .white

        // …and the bottom toolbar.
        let toolbarAppearance = UIToolbarAppearance()
        toolbarAppearance.configureWithOpaqueBackground()
        toolbarAppearance.backgroundColor = startsLight ? .white : PhoebeBrowserColor.bar
        toolbarAppearance.shadowColor = UIColor.clear
        nav.toolbar.standardAppearance = toolbarAppearance
        nav.toolbar.compactAppearance = toolbarAppearance
        if #available(iOS 15.0, *) {
            nav.toolbar.scrollEdgeAppearance = toolbarAppearance
        }
        nav.toolbar.tintColor = startsLight ? .black : PhoebeBrowserColor.tint
        // Owner: "we don't actually need the bottom bar." Everything on it is
        // either duplicated in Options (reload, share) or unused while reading
        // — and on something you scroll for ten minutes, a permanent bar is
        // just less page. Done (and, for an office, Options) stay pinned at the
        // top.
        nav.setToolbarHidden(true, animated: false)

        // Slide in from the right (next-slide feel), over the app rather than
        // replacing it, so the dismiss can slide back to reveal it.
        nav.modalPresentationStyle = .overFullScreen
        // An .overFullScreen screen doesn't get a say in the status bar unless
        // it asks, so the app's white clock sat on CAC's cream page, invisible.
        nav.modalPresentationCapturesStatusBarAppearance = true
        nav.transitioningDelegate = vc.slideDelegate

        presenter.present(nav, animated: true)
        return true
    }
}
