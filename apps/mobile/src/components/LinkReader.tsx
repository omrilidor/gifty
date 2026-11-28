import { useEffect, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import { WebView } from 'react-native-webview';
import type { PageSnapshot } from '@gifty/parser';

/** Give up on pages that never settle. */
const TIMEOUT_MS = 20_000;

/**
 * Runs before the page's own scripts. Many gift pages (e.g. GoGift) are empty shells that download
 * the gift from an API, and hide the code behind "tap to reveal". Keep a copy of every JSON
 * response so the details can be read even when they never appear on screen.
 */
const CAPTURE_SCRIPT = `
(function () {
  if (window.__giftyHooked) return;
  window.__giftyHooked = true;
  window.__giftyJson = [];
  function keep(t) {
    try {
      if (typeof t === 'string' && t.length < 300000 && /^[\\s]*[\\[{]/.test(t) && window.__giftyJson.length < 20) {
        JSON.parse(t);
        window.__giftyJson.push(t);
      }
    } catch (e) {}
  }
  var origFetch = window.fetch;
  if (origFetch) {
    window.fetch = function () {
      return origFetch.apply(this, arguments).then(function (res) {
        try { res.clone().text().then(keep, function () {}); } catch (e) {}
        return res;
      });
    };
  }
  var origSend = XMLHttpRequest.prototype.send;
  XMLHttpRequest.prototype.send = function () {
    var x = this;
    x.addEventListener('load', function () {
      try {
        if (!x.responseType || x.responseType === 'text') keep(x.responseText);
        else if (x.responseType === 'json' && x.response) keep(JSON.stringify(x.response));
      } catch (e) {}
    });
    return origSend.apply(this, arguments);
  };
})();
true;
`;

/**
 * Runs inside the page. Waits until the visible text stops changing (pages built by JavaScript
 * fill in after load), then sends back the title, meta tags, text and any embedded JSON state.
 */
const COLLECT_SCRIPT = `
(function () {
  if (window.__giftyStarted) return;
  window.__giftyStarted = true;
  var last = -1, stable = 0, tries = 0;
  function bodyText() { return (document.body && document.body.innerText) || ''; }
  function collect() {
    var meta = {};
    document.querySelectorAll('meta[name],meta[property]').forEach(function (m) {
      var k = m.getAttribute('property') || m.getAttribute('name');
      var c = m.getAttribute('content');
      if (k && c) meta[k.toLowerCase()] = c.slice(0, 500);
    });
    var json = (window.__giftyJson || []).slice();
    document.querySelectorAll('script[type="application/json"],script[type="application/ld+json"],script#__NEXT_DATA__')
      .forEach(function (s) { if (s.textContent && s.textContent.length < 500000) json.push(s.textContent); });
    ['__NUXT__', '__INITIAL_STATE__', '__PRELOADED_STATE__', '__APOLLO_STATE__', '__STATE__'].forEach(function (k) {
      try { if (window[k]) { var s = JSON.stringify(window[k]); if (s.length < 500000) json.push(s); } } catch (e) {}
    });
    return { url: location.href, title: document.title, meta: meta, text: bodyText().slice(0, 20000), json: json.slice(0, 30) };
  }
  function tick() {
    tries++;
    var len = bodyText().length;
    stable = len === last && len > 40 ? stable + 1 : 0;
    last = len;
    if (stable >= 3 || tries >= 30) {
      window.ReactNativeWebView.postMessage(JSON.stringify(collect()));
      return;
    }
    setTimeout(tick, 500);
  }
  tick();
})();
true;
`;

/**
 * Opens a gift card link in an invisible browser on this phone and reports what the page shows.
 * Nothing goes through a server: the phone loads the page just as if you had opened the link.
 * Calls `onDone(null)` if the page can't be read.
 */
export function LinkReader({ url, onDone }: { url: string; onDone: (page: PageSnapshot | null) => void }) {
  const done = useRef(false);
  const finish = (page: PageSnapshot | null) => {
    if (done.current) return;
    done.current = true;
    onDone(page);
  };

  useEffect(() => {
    const timer = setTimeout(() => finish(null), TIMEOUT_MS);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <View style={styles.hidden} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <WebView
        source={{ uri: url }}
        incognito
        injectedJavaScriptBeforeContentLoaded={CAPTURE_SCRIPT}
        injectedJavaScript={COLLECT_SCRIPT}
        // Stay on web pages; never hand off to other apps (intent://, market://…).
        originWhitelist={['https://*', 'http://*']}
        onShouldStartLoadWithRequest={(req) => /^https?:/i.test(req.url)}
        setSupportMultipleWindows={false}
        onMessage={(e) => {
          try {
            finish(JSON.parse(e.nativeEvent.data) as PageSnapshot);
          } catch {
            finish(null);
          }
        }}
        // Only a failed connection is fatal. Some gift sites answer "404" and then build the page
        // with JavaScript anyway, so HTTP errors are ignored and the page gets its chance.
        onError={() => finish(null)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  // Laid out like a phone screen so the page renders normally, but off-screen and invisible.
  hidden: { position: 'absolute', left: -5000, top: 0, width: 400, height: 800, opacity: 0 },
});
