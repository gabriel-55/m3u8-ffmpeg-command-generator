(() => {
  const collectUrls = (value, found = []) => {
    if (typeof value === 'string') {
      if (/\.m3u8(?:[?#]|$)/i.test(value)) found.push(value);
    } else if (value && typeof value === 'object') {
      Object.values(value).forEach(item => collectUrls(item, found));
    }
    return found;
  };

  const scan = () => {
    const players = [...document.querySelectorAll('.dplayer')];
    const results = [];
    players.forEach((player, index) => {
      const raw = player.getAttribute('config') || player.getAttribute('data-config');
      if (!raw) return;
      try {
        const config = JSON.parse(raw);
        const video = config.video || {};
        // Scan the full player configuration so alternate stream slots such as
        // video_h265 are found, while filtering out unrelated ad URLs.
        const urls = [...new Set(collectUrls(config))];
        urls.forEach((url, streamIndex) => results.push({
          id: `${index}-${streamIndex}`,
          url,
          title: player.getAttribute('data-display_title') || player.getAttribute('data-video_title') || `Video ${results.length + 1}`,
          thumbnail: typeof video.pic === 'string' ? video.pic : (typeof video.thumbnails === 'string' ? video.thumbnails : ''),
          info: [...player.attributes]
            .filter(attribute => attribute.name.startsWith('data-'))
            .map(attribute => [attribute.name, attribute.value])
            .filter(([, value]) => value !== ''),
          source: 'Player configuration'
        }));
      } catch (_) { /* Skip malformed player configuration. */ }
    });
    return results;
  };

  chrome.runtime.onMessage.addListener((message, _sender, respond) => {
    if (message?.type === 'SCAN_M3U8') respond({ videos: scan(), pageTitle: document.title });
    return true;
  });
})();
