/**
 * background.js (MV3 service worker)
 * - Central source of truth for extraction state & results (survives popup closing).
 * - Relays control messages (start/pause/resume/stop) to the active Maps content script.
 * - Performs website -> email lookups using fetch() + regex parsing (service workers
 *   have no DOM/DOMParser, so we parse raw HTML text instead).
 */

const state = {
  status: 'Idle', // Idle | Running | Paused | Stopped | Completed
  totalFound: 0,
  current: '',
  results: [], // { id, name, address, phone, website, email }
  seen: new Set(),
};

let nextId = 1;

function keyFor(name, address) {
  return `${(name || '').trim().toLowerCase()}|${(address || '').trim().toLowerCase()}`;
}

function broadcastToPopup(message) {
  chrome.runtime.sendMessage(message).catch(() => {
    // Popup not open — that's fine, state is retained here.
  });
}

async function getActiveMapsTabId() {
  const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
  const tab = tabs[0];
  if (tab && tab.url && tab.url.includes('google.com/maps')) return tab.id;
  // Fall back to any open maps tab
  const mapsTabs = await chrome.tabs.query({ url: ['*://www.google.com/maps/*', '*://maps.google.com/*'] });
  return mapsTabs[0]?.id ?? null;
}

async function sendToContentScript(message) {
  const tabId = await getActiveMapsTabId();
  if (!tabId) return { ok: false, error: 'No Google Maps tab found. Open a Google Maps search first.' };
  try {
    const response = await chrome.tabs.sendMessage(tabId, message);
    return response || { ok: true };
  } catch (e) {
    return { ok: false, error: 'Could not reach the Google Maps tab. Refresh the page and try again.' };
  }
}

// ---------- Email discovery ----------

const EMAIL_REGEX = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g;
const MAILTO_REGEX = /mailto:([a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})/gi;
const IGNORED_DOMAINS = ['sentry.io', 'example.com', 'wixpress.com', 'schema.org', 'godaddy.com'];
const CANDIDATE_PATHS = ['', '/contact', '/contact-us', '/contactus', '/about', '/about-us', '/support'];

function isLikelyValidEmail(email) {
  const lower = email.toLowerCase();
  if (IGNORED_DOMAINS.some((d) => lower.endsWith(d))) return false;
  if (/\.(png|jpg|jpeg|gif|svg|webp)$/i.test(lower)) return false;
  return true;
}

function extractEmailsFromHtml(html) {
  const found = new Set();
  let m;
  MAILTO_REGEX.lastIndex = 0;
  while ((m = MAILTO_REGEX.exec(html)) !== null) {
    if (isLikelyValidEmail(m[1])) found.add(m[1]);
  }
  EMAIL_REGEX.lastIndex = 0;
  while ((m = EMAIL_REGEX.exec(html)) !== null) {
    if (isLikelyValidEmail(m[0])) found.add(m[0]);
  }
  return Array.from(found);
}

async function fetchWithTimeout(url, timeoutMs = 7000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: controller.signal, redirect: 'follow' });
    clearTimeout(timer);
    if (!res.ok) return null;
    return await res.text();
  } catch (e) {
    clearTimeout(timer);
    return null;
  }
}

function extractSocialsFromHtml(html) {
  let facebook = 'Not Available';
  let instagram = 'Not Available';

  const fbMatch = html.match(/https?:\/\/(?:www\.)?(?:facebook\.com|fb\.com)\/[a-zA-Z0-9.\-_]{3,}/gi);
  if (fbMatch) {
    for (const link of fbMatch) {
      const lower = link.toLowerCase();
      if (!lower.includes('/sharer') && !lower.includes('/dialog') && !lower.includes('/tr/') && !lower.includes('/plugins/') && !lower.includes('/share.php')) {
        facebook = link;
        break;
      }
    }
  }

  const igMatch = html.match(/https?:\/\/(?:www\.)?instagram\.com\/[a-zA-Z0-9._]{2,30}/gi);
  if (igMatch) {
    for (const link of igMatch) {
      const lower = link.toLowerCase();
      if (!lower.includes('/p/') && !lower.includes('/reel/') && !lower.includes('/stories/') && !lower.includes('/explore/') && !lower.includes('/developer/')) {
        instagram = link;
        break;
      }
    }
  }

  return { facebook, instagram };
}

/**
 * Visits a business's homepage plus common contact/about paths looking for
 * an email address and Facebook/Instagram links.
 */
async function findEmailAndSocialsForWebsite(websiteUrl, initialFb = '', initialIg = '') {
  let result = {
    email: 'Not Available',
    facebook: initialFb || 'Not Available',
    instagram: initialIg || 'Not Available',
  };

  if (!websiteUrl || websiteUrl === 'Not Available') return result;

  let base;
  try {
    base = new URL(websiteUrl);
  } catch {
    return result;
  }

  for (const path of CANDIDATE_PATHS) {
    const url = `${base.origin}${path}`;
    const html = await fetchWithTimeout(url);
    if (!html) continue;

    if (result.email === 'Not Available') {
      const emails = extractEmailsFromHtml(html);
      if (emails.length > 0) result.email = emails[0];
    }

    const socials = extractSocialsFromHtml(html);
    if (result.facebook === 'Not Available' && socials.facebook !== 'Not Available') {
      result.facebook = socials.facebook;
    }
    if (result.instagram === 'Not Available' && socials.instagram !== 'Not Available') {
      result.instagram = socials.instagram;
    }

    if (result.email !== 'Not Available' && result.facebook !== 'Not Available' && result.instagram !== 'Not Available') {
      break;
    }
  }

  return result;
}

// ---------- Message routing ----------

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  (async () => {
    switch (msg?.type) {
      // From content script
      case 'GMLE_STATUS':
        state.status = msg.status;
        broadcastToPopup({ type: 'GMLE_STATE_UPDATE', state: serializeState() });
        sendResponse({ ok: true });
        break;

      case 'GMLE_TOTAL_FOUND':
        state.totalFound = msg.total;
        broadcastToPopup({ type: 'GMLE_STATE_UPDATE', state: serializeState() });
        sendResponse({ ok: true });
        break;

      case 'GMLE_CURRENT':
        state.current = msg.current;
        broadcastToPopup({ type: 'GMLE_STATE_UPDATE', state: serializeState() });
        sendResponse({ ok: true });
        break;

      case 'GMLE_RESULT': {
        const { name, address, phone, website, facebook, instagram } = msg.data;
        const key = keyFor(name, address);
        if (!state.seen.has(key)) {
          state.seen.add(key);
          const hasWebsite = website && website !== 'Not Available';
          const record = {
            id: nextId++,
            name,
            address,
            phone,
            website,
            email: hasWebsite ? 'Looking up...' : 'Not Available',
            facebook: facebook || (hasWebsite ? 'Looking up...' : 'Not Available'),
            instagram: instagram || (hasWebsite ? 'Looking up...' : 'Not Available'),
          };
          state.results.push(record);
          broadcastToPopup({ type: 'GMLE_STATE_UPDATE', state: serializeState() });

          if (hasWebsite) {
            findEmailAndSocialsForWebsite(website, facebook, instagram).then((res) => {
              const rec = state.results.find((r) => r.id === record.id);
              if (rec) {
                rec.email = res.email;
                rec.facebook = res.facebook;
                rec.instagram = res.instagram;
              }
              broadcastToPopup({ type: 'GMLE_STATE_UPDATE', state: serializeState() });
            });
          }
        }
        sendResponse({ ok: true });
        break;
      }

      // From popup
      case 'GMLE_UI_START': {
        state.status = 'Running';
        const r = await sendToContentScript({ type: 'GMLE_START' });
        broadcastToPopup({ type: 'GMLE_STATE_UPDATE', state: serializeState() });
        sendResponse(r);
        break;
      }
      case 'GMLE_UI_PAUSE': {
        const r = await sendToContentScript({ type: 'GMLE_PAUSE' });
        sendResponse(r);
        break;
      }
      case 'GMLE_UI_RESUME': {
        const r = await sendToContentScript({ type: 'GMLE_RESUME' });
        sendResponse(r);
        break;
      }
      case 'GMLE_UI_STOP': {
        const r = await sendToContentScript({ type: 'GMLE_STOP' });
        sendResponse(r);
        break;
      }
      case 'GMLE_UI_CLEAR': {
        state.status = 'Idle';
        state.totalFound = 0;
        state.current = '';
        state.results = [];
        state.seen = new Set();
        broadcastToPopup({ type: 'GMLE_STATE_UPDATE', state: serializeState() });
        sendResponse({ ok: true });
        break;
      }
      case 'GMLE_UI_GET_STATE': {
        sendResponse({ ok: true, state: serializeState() });
        break;
      }

      default:
        sendResponse({ ok: false, error: 'Unknown message type' });
    }
  })();
  return true; // keep the message channel open for async sendResponse
});

function serializeState() {
  return {
    status: state.status,
    totalFound: state.totalFound,
    current: state.current,
    results: state.results,
    extractedCount: state.results.length,
  };
}
