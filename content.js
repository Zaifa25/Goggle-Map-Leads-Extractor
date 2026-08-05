/**
 * content.js
 * Injected into Google Maps search-result pages.
 * Responsible for:
 *   - Locating the results feed and auto-scrolling it
 *   - Opening each listing to read its detail panel (name, address, phone, website)
 *   - De-duplicating results
 *   - Streaming results + progress back to the extension via chrome.runtime messages
 *
 * NOTE: Google Maps does not expose a public API for this data and its DOM/class
 * names are minified and change over time. Selectors below use a mix of stable
 * `data-item-id` / `aria-label` / `role` attributes (more resilient) with a couple
 * of class-name fallbacks. If Google changes markup, update SELECTORS below.
 */

(() => {
  if (window.__gmle_installed) return;
  window.__gmle_installed = true;

  const SELECTORS = {
    feed: 'div[role="feed"]',
    resultLink: 'a[href*="/maps/place/"]',
    detailName: 'h1.DUwDvf, h1[class*="fontHeadline"]',
    addressButton: 'button[data-item-id="address"]',
    phoneButton: 'button[data-item-id^="phone:tel:"]',
    websiteLink: 'a[data-item-id="authority"]',
  };

  let state = {
    running: false,
    paused: false,
    stopped: true,
    seenKeys: new Set(),
    totalCardsSeen: 0,
  };

  const sleep = (ms) => new Promise((res) => setTimeout(res, ms));

  function normalize(str) {
    return (str || '').trim().replace(/\s+/g, ' ');
  }

  function makeKey(name, address) {
    return `${normalize(name).toLowerCase()}|${normalize(address).toLowerCase()}`;
  }

  function sendMessage(payload) {
    try {
      chrome.runtime.sendMessage(payload);
    } catch (e) {
      // popup may be closed; background still receives via runtime
    }
  }

  function getFeed() {
    return document.querySelector(SELECTORS.feed);
  }

  function getResultLinks() {
    const feed = getFeed();
    if (!feed) return [];
    return Array.from(feed.querySelectorAll(SELECTORS.resultLink));
  }

  function getItemKey(link) {
    if (!link) return '';
    const href = link.getAttribute('href') || '';
    const aria = link.getAttribute('aria-label') || '';
    const text = link.textContent || '';
    // Combine href and label for a foolproof unique identifier
    const rawKey = href ? href : `${aria}|${text}`;
    return rawKey.trim().toLowerCase();
  }

  function getItemLabel(link) {
    if (!link) return '';
    const aria = link.getAttribute('aria-label');
    if (aria && aria.trim()) return normalize(aria);

    const titleEl = link.querySelector('.qBF1Pd, [class*="fontHeadline"]') || link;
    const text = titleEl ? titleEl.textContent : '';
    if (text && text.trim()) return normalize(text);

    const href = link.getAttribute('href') || '';
    const match = href.match(/\/maps\/place\/([^/]+)/);
    if (match && match[1]) {
      return decodeURIComponent(match[1]).replace(/\+/g, ' ');
    }

    return 'Business Listing';
  }

  function getDetailNameEl() {
    // 1. Scoped specifically to detail pane container (div[role="main"])
    const pane = document.querySelector('div[role="main"]');
    if (pane) {
      const h1InPane = pane.querySelector('h1.DUwDvf, h1[class*="fontHeadline"], div.fontHeadlineLarge, h1');
      if (h1InPane) {
        const txt = normalize(h1InPane.textContent);
        if (txt && !/^results\b/i.test(txt)) {
          return h1InPane;
        }
      }
    }

    // 2. Query all h1s and exclude any search header ("Results for...")
    const h1s = Array.from(document.querySelectorAll('h1.DUwDvf, h1[class*="fontHeadline"], div.fontHeadlineLarge, h1'));
    for (const h1 of h1s) {
      const txt = normalize(h1.textContent);
      if (txt && !/^results\b/i.test(txt)) {
        return h1;
      }
    }

    return null;
  }

  function getDetailAddressEl() {
    return document.querySelector(
      'button[data-item-id="address"], button[aria-label*="Address:"], button[data-tooltip*="address"], [data-item-id="address"]'
    );
  }

  function getDetailPhoneEl() {
    return document.querySelector(
      'button[data-item-id^="phone:tel:"], button[aria-label*="Phone:"], button[aria-label*="Phone number"], button[data-tooltip*="phone"], [data-item-id^="phone:"]'
    );
  }

  function getDetailWebsiteEl() {
    return document.querySelector(
      'a[data-item-id="authority"], a[aria-label*="Website:"], a[data-tooltip*="website"], a[data-item-id="website"]'
    );
  }

  async function waitForDetailPaneToPopulate(previousHeadingText, timeoutMs = 5000) {
    const start = Date.now();
    let headingEl = null;

    // Step 1: Wait for heading to change to new business name
    while (Date.now() - start < timeoutMs) {
      headingEl = getDetailNameEl();
      if (headingEl && normalize(headingEl.textContent) && normalize(headingEl.textContent) !== previousHeadingText) {
        break;
      }
      await sleep(100);
    }

    // Step 2: Wait briefly for detail buttons (address/phone/website) to render into DOM
    const popStart = Date.now();
    while (Date.now() - popStart < 1500) {
      const hasAddress = !!getDetailAddressEl();
      const hasPhone = !!getDetailPhoneEl();
      const hasWebsite = !!getDetailWebsiteEl();
      if (hasAddress || hasPhone || hasWebsite) {
        await sleep(250);
        break;
      }
      await sleep(150);
    }
  }

  function extractDetailPane(link) {
    const nameEl = getDetailNameEl();
    let name = nameEl ? normalize(nameEl.textContent) : '';

    // Fallback: If name is missing or starts with "Results", use link label
    if (!name || /^results\b/i.test(name)) {
      name = getItemLabel(link) || 'Business Listing';
    }

    const addressEl = getDetailAddressEl();
    const phoneEl = getDetailPhoneEl();
    const websiteEl = getDetailWebsiteEl();

    let address = 'Not Available';
    if (addressEl) {
      const text = normalize(addressEl.getAttribute('aria-label') || addressEl.textContent);
      address = text.replace(/^Address:\s*/i, '');
    }

    let phone = 'Not Available';
    if (phoneEl) {
      const raw = phoneEl.getAttribute('data-item-id') || '';
      const match = raw.match(/phone:tel:(.+)/);
      if (match) {
        phone = decodeURIComponent(match[1]);
      } else {
        const text = normalize(phoneEl.getAttribute('aria-label') || phoneEl.textContent);
        phone = text.replace(/^Phone:\s*/i, '');
      }
    }

    const website = websiteEl ? websiteEl.getAttribute('href') : 'Not Available';

    const fbEl = document.querySelector('div[role="main"] a[href*="facebook.com"], a[href*="facebook.com"]');
    const igEl = document.querySelector('div[role="main"] a[href*="instagram.com"], a[href*="instagram.com"]');
    const facebook = fbEl ? fbEl.getAttribute('href') : '';
    const instagram = igEl ? igEl.getAttribute('href') : '';

    return {
      name: name || 'Not Available',
      address: address || 'Not Available',
      phone: phone || 'Not Available',
      website: website || 'Not Available',
      facebook: facebook || '',
      instagram: instagram || '',
    };
  }

  function isEndOfListReached() {
    const feed = getFeed();
    if (!feed) return false;
    const text = feed.innerText || '';
    return (
      text.includes("You've reached the end of the list") ||
      text.includes("You've reached the end of results") ||
      text.includes("No more results")
    );
  }

  function triggerScroll(feed) {
    if (!feed) return;
    feed.scrollTop = feed.scrollHeight;
    feed.dispatchEvent(new Event('scroll', { bubbles: true }));
  }

  async function scrollAndWaitNextBatch(maxWaitMs = 4000) {
    const feed = getFeed();
    if (!feed) return false;

    const initialHeight = feed.scrollHeight;
    const initialLinksCount = getResultLinks().length;

    triggerScroll(feed);
    await sleep(400);
    triggerScroll(feed);

    const startTime = Date.now();
    while (Date.now() - startTime < maxWaitMs) {
      await sleep(350);
      triggerScroll(feed);

      const currentLinks = getResultLinks();
      const hasUnseen = currentLinks.some((link) => {
        const key = getItemKey(link);
        return key && !state.seenKeys.has(key);
      });

      if (hasUnseen || feed.scrollHeight > initialHeight || currentLinks.length > initialLinksCount) {
        return true;
      }

      if (isEndOfListReached()) {
        return false;
      }
    }

    return false;
  }

  async function runExtraction() {
    state.running = true;
    state.stopped = false;
    state.paused = false;
    state.seenKeys = new Set();
    state.totalCardsSeen = 0;

    sendMessage({ type: 'GMLE_STATUS', status: 'Running' });

    let stagnantScrolls = 0;
    const MAX_STAGNANT = 6;

    while (state.running && !state.stopped) {
      // Respect pause
      while (state.paused && !state.stopped) {
        await sleep(300);
      }
      if (state.stopped) break;

      const links = getResultLinks();

      const unseenLinks = links.filter((link) => {
        const key = getItemKey(link);
        return key && !state.seenKeys.has(key);
      });

      // Send status update with total found links
      const feed = getFeed();
      const allRenderedCount = feed ? feed.querySelectorAll(SELECTORS.resultLink).length : links.length;
      const currentTotalFound = Math.max(state.seenKeys.size, allRenderedCount);
      sendMessage({ type: 'GMLE_TOTAL_FOUND', total: currentTotalFound });

      if (unseenLinks.length > 0) {
        stagnantScrolls = 0;

        for (const link of unseenLinks) {
          if (state.stopped) break;
          while (state.paused && !state.stopped) {
            await sleep(300);
          }
          if (state.stopped) break;

          const itemKey = getItemKey(link);
          const listLabel = getItemLabel(link);

          if (!itemKey || state.seenKeys.has(itemKey)) continue;

          state.seenKeys.add(itemKey);
          state.totalCardsSeen += 1;

          sendMessage({ type: 'GMLE_CURRENT', current: listLabel });

          const prevHeadingEl = getDetailNameEl();
          const prevHeadingText = prevHeadingEl ? normalize(prevHeadingEl.textContent) : '';

          link.scrollIntoView({ block: 'center' });
          await sleep(100);
          link.click();

          // Wait until detail pane finishes loading details
          await waitForDetailPaneToPopulate(prevHeadingText);
          const details = extractDetailPane(link);

          const key = makeKey(details.name, details.address);
          if (!state.seenKeys.has(`resolved:${key}`)) {
            state.seenKeys.add(`resolved:${key}`);
            sendMessage({ type: 'GMLE_RESULT', data: details });
          }

          await sleep(250);
        }
      }

      // Scroll feed down to trigger loading of next batch
      const scrolledNewContent = await scrollAndWaitNextBatch(4000);

      if (!scrolledNewContent) {
        stagnantScrolls += 1;
        if (isEndOfListReached() || stagnantScrolls >= MAX_STAGNANT) {
          break; // Truly no more results loading
        }
      }
    }

    state.running = false;
    if (!state.stopped) {
      sendMessage({ type: 'GMLE_STATUS', status: 'Completed' });
    } else {
      sendMessage({ type: 'GMLE_STATUS', status: 'Stopped' });
    }
  }

  chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
    switch (msg?.type) {
      case 'GMLE_START':
        if (!state.running) runExtraction();
        sendResponse({ ok: true });
        break;
      case 'GMLE_PAUSE':
        state.paused = true;
        sendMessage({ type: 'GMLE_STATUS', status: 'Paused' });
        sendResponse({ ok: true });
        break;
      case 'GMLE_RESUME':
        state.paused = false;
        sendMessage({ type: 'GMLE_STATUS', status: 'Running' });
        sendResponse({ ok: true });
        break;
      case 'GMLE_STOP':
        state.stopped = true;
        state.running = false;
        state.paused = false;
        sendResponse({ ok: true });
        break;
      case 'GMLE_PING':
        sendResponse({ ok: true, onMapsPage: true });
        break;
      default:
        break;
    }
    return true;
  });
})();
