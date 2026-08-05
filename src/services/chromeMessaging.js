/**
 * Thin wrapper around chrome.runtime messaging so the rest of the app
 * doesn't need to know about the extension APIs directly.
 */

function sendMessage(type, payload = {}) {
  return new Promise((resolve) => {
    chrome.runtime.sendMessage({ type, ...payload }, (response) => {
      if (chrome.runtime.lastError) {
        resolve({ ok: false, error: chrome.runtime.lastError.message });
        return;
      }
      resolve(response || { ok: false, error: 'No response' });
    });
  });
}

export const ChromeMessaging = {
  start: () => sendMessage('GMLE_UI_START'),
  pause: () => sendMessage('GMLE_UI_PAUSE'),
  resume: () => sendMessage('GMLE_UI_RESUME'),
  stop: () => sendMessage('GMLE_UI_STOP'),
  clear: () => sendMessage('GMLE_UI_CLEAR'),
  getState: () => sendMessage('GMLE_UI_GET_STATE'),

  /** Subscribe to live state broadcasts from the background service worker. */
  onStateUpdate(callback) {
    const listener = (msg) => {
      if (msg?.type === 'GMLE_STATE_UPDATE') callback(msg.state);
    };
    chrome.runtime.onMessage.addListener(listener);
    return () => chrome.runtime.onMessage.removeListener(listener);
  },
};
