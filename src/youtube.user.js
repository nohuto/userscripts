// ==UserScript==
// @name         YouTube Script
// @namespace    nohuto/userscripts
// @homepageURL  https://github.com/nohuto/userscripts
// @supportURL   https://github.com/nohuto/userscripts/issuess
// @version      0.1.3
// @description  Make YouTube usable
// @author       nohuto
// @license      AGPL-3.0-or-later
// @match        https://www.youtube.com/*
// @match        https://m.youtube.com/*
// @match        https://www.youtube-nocookie.com/embed/*
// @run-at       document-start
// @grant        GM.xmlHttpRequest
// @connect      *
// ==/UserScript==

(function () {
  'use strict';

  //
  // Settings
  //
  // prettier-ignore
  const config = {
    //
    // Ads, video ads & sponsored cards in feeds, search and on watch pages, merch/product shelves, paid promotion label & download buttons
    //
    blockAds: true, // bool

    //
    // Theater mode
    //
    theaterMode: true, // bool

    //
    // Preferred video quality
    //
    preferredQuality: 2160, // number (video height: 4320, 2160, 1440, 1080, 720, 480, 360, 240, 144, uses the next lower available one, 0 = youtube default)

    //
    // SponsorBlock, skips community submitted segments
    //
    sponsorBlock: true, // bool
      sponsorCategories: [
        'preview',
        'sponsor',
        'outro',
        'music_offtopic',
        'selfpromo',
        'poi_highlight',
        'interaction',
        'intro',
      ], // string[] (sponsor, selfpromo, interaction, intro, outro, preview, hook, filler, music_offtopic, poi_highlight, [] = none)
      sponsorMinVotes: -2, // number (minimum segment votes, negatives allowed)
      sponsorNotifications: true, // bool (notices inside the player)
      sponsorHashing: true, // bool (true sends a hash prefix, false sends the video id, also used by deArrow)
      sponsorServer: 'sponsor.ajay.app', // string (api hostname without scheme/path, also used by deArrow)

    //
    // DeArrow, community titles & thumbnails on video cards
    //
    deArrow: true, // bool
      replaceTitles: true, // bool (titles)
      replaceThumbnails: true, // bool (thumbnails)

    //
    // Video filters, hide video cards
    //
    filterVideos: true, // bool
      hidePaidVideos: true, // bool (members only/members first & buy/rent videos)
      filterTitles: [], // string[] (case insensitive regex sources matched against titles, e.g. ['giveaway', 'reaction'])
      filterChannels: [], // string[] (channel names or @handles, case insensitive)
      filterMinDuration: 0, // number (seconds, hides shorter videos, 0 = off)

    //
    // Shorts, redirects shorts pages and hides shorts everywhere
    //
    blockShorts: true, // bool

    //
    // Masthead (top bar)
    //
    masthead: true, // bool
      hideVoiceSearch: true, // bool
      hideCreateButton: true, // bool
      hideNotifications: true, // bool

    //
    // Guide (sidebar)
    //
    guide: true, // bool
      hideExplore: true, // bool (entire explore section)
      hideMoreFromYouTube: true, // bool (entire more from youtube section)
      hideMemberships: true, // bool (memberships link under more)
      hideReportHistory: false, // bool
      hideGuideFooter: true, // bool (about, press, copyright, terms & other links)

    //
    // Feeds & search
    //
    feeds: true, // bool
      hideFilterChips: true, // bool (content filter bars)
      hideSearchShelves: true, // bool (latest from, people also watched, for you & related search shelves in search results)
      hideMostRelevant: true, // bool (most relevant in subscriptions)
      hideThumbnails: false, // bool

    //
    // Watch page
    //
    watchPage: true, // bool
      hideJoin: true, // bool (membership buttons)
      hideSuperThanks: true, // bool (thanks donation buttons)
      hideComments: true, // bool
      hideDescription: false, // bool (description box with views and upload date)
      hideRelatedVideos: true, // bool (recommended videos beside/below the player)

    //
    // Videos per row in video grids (~250px per video)
    //
    gridItemsPerRow: 6, // number (0 = youtube default)

    //
    // Inline playback
    //
    disableInlinePlayback: true, // bool

    //
    // Reduce motion across YouTube, including page transitions, player controls & ambient mode
    //
    disableAnimations: false, // bool
  };

  const groups = {
    deArrow: ['replaceTitles', 'replaceThumbnails'],
    filterVideos: [
      'hidePaidVideos',
      'filterTitles',
      'filterChannels',
      'filterMinDuration',
    ],
    masthead: ['hideVoiceSearch', 'hideCreateButton', 'hideNotifications'],
    guide: [
      'hideExplore',
      'hideMoreFromYouTube',
      'hideMemberships',
      'hideReportHistory',
      'hideGuideFooter',
    ],
    feeds: [
      'hideFilterChips',
      'hideSearchShelves',
      'hideMostRelevant',
      'hideThumbnails',
    ],
    watchPage: [
      'hideJoin',
      'hideSuperThanks',
      'hideComments',
      'hideDescription',
      'hideRelatedVideos',
    ],
  };
  for (const [main, subs] of Object.entries(groups))
    if (!config[main])
      for (const sub of subs)
        config[sub] = Array.isArray(config[sub])
          ? []
          : typeof config[sub] === 'number'
            ? 0
            : false;

  function blockShortsRoute() {
    if (!config.blockShorts || !/\/shorts(?:\/|$)/.test(location.pathname))
      return false;
    location.replace(location.origin + '/');
    return true;
  }
  if (blockShortsRoute()) return;

  // yt reads this sticky quality on player start, so the first stream request already uses it
  if (config.preferredQuality > 0)
    try {
      const now = Date.now();
      localStorage.setItem(
        'yt-player-quality',
        JSON.stringify({
          data: JSON.stringify({
            quality: config.preferredQuality,
            previousQuality: config.preferredQuality,
          }),
          expiration: now + 31104000000,
          creation: now,
        }),
      );
    } catch {}

  // yts own inline playback setting (pref flag 186), previews then never load and thumbnails stay static
  if (config.disableInlinePlayback)
    try {
      const pref = document.cookie.match(/(?:^|;\s*)PREF=([^;]*)/)?.[1] || '';
      const flags = parseInt(
        pref.match(/(?:^|&)f7=([\da-f]+)/i)?.[1] || '0',
        16,
      );
      if (!(flags & 1)) {
        const value = (flags | 1).toString(16);
        const next = /(?:^|&)f7=/.test(pref)
          ? pref.replace(/((?:^|&)f7=)[^&]*/, '$1' + value)
          : (pref ? pref + '&' : '') + 'f7=' + value;
        document.cookie =
          'PREF=' +
          next +
          '; domain=.youtube.com; path=/; max-age=63072000; secure';
      }
    } catch {}

  // player schedules video, companion & overlay ads from these response fields, so it plays the video directly without them
  if (config.blockAds) {
    const page = typeof unsafeWindow === 'object' ? unsafeWindow : window;
    const adKeys = ['adPlacements', 'adSlots', 'playerAds'];
    const adKeyPattern = new RegExp('"(' + adKeys.join('|') + ')"');
    // get_watch returns an array that carries the player response next to the watch page data
    const pruneAds = (data) => {
      if (Array.isArray(data)) data.forEach(pruneAds);
      else if (data && typeof data === 'object') {
        for (const key of adKeys) delete data[key];
        data.playerResponse && pruneAds(data.playerResponse);
      }
      return data;
    };
    // a late document start can find YTs non configurable global already assigned
    if ('ytInitialPlayerResponse' in page)
      pruneAds(page.ytInitialPlayerResponse);
    else {
      let initialPlayerResponse;
      Object.defineProperty(page, 'ytInitialPlayerResponse', {
        configurable: true,
        get: () => initialPlayerResponse,
        set: (value) => void (initialPlayerResponse = pruneAds(value)),
      });
    }
    // later videos load it through fetch (string, Request or URL), in page navigation from get_watch,
    // responses without ad fields skip the json round trip
    const nativeFetch = page.fetch;
    page.fetch = function (input) {
      const promise = nativeFetch.apply(this, arguments);
      return /\/youtubei\/v1\/(player|get_watch)\b/.test(
        String(input?.url ?? input),
      )
        ? promise.then((response) =>
            response.ok
              ? response
                  .clone()
                  .text()
                  .then((text) =>
                    adKeyPattern.test(text)
                      ? new Response(
                          JSON.stringify(pruneAds(JSON.parse(text))),
                          response,
                        )
                      : response,
                  )
                  .catch((error) => {
                    // aborted navigations are expected, anything else means ads were not removed from this response
                    error.name !== 'AbortError' &&
                      console.warn('[YouTube Ads]', error.message);
                    return response;
                  })
              : response,
          )
        : promise;
    };
  }

  const rules = [];
  function hide(enabled, selectors) {
    if (enabled) rules.push(selectors + ' { display: none !important; }');
  }
  const each = (elements, suffix) =>
    elements.map((element) => element + suffix).join(', ');
  // sponsored cards come with the feed and search data, grid cells go with their slot, a direct child path keeps the check from scanning whole cards
  hide(
    config.blockAds,
    'ytd-ad-slot-renderer, ytd-search-pyv-renderer, ytd-rich-item-renderer:has(> #content > ytd-ad-slot-renderer), #masthead-ad',
  );
  // suggested action is the in-player "View products" badge, download buttons only work with premium and the card menu item is only recognizable by its icon
  hide(
    config.blockAds,
    'ytd-merch-shelf-renderer, yt-shopping-timely-shelf-content-view-model, .ytp-suggested-action, .ytp-paid-content-overlay, ytd-download-button-renderer, ytd-popup-container yt-list-item-view-model:has(path[d^="M12 2a1 1 0 00-1 1v11.586l-4.293-4.293"])',
  );
  hide(
    config.hideThumbnails,
    'ytd-thumbnail:not(.player-container-background-image), yt-thumbnail-view-model, yt-collection-thumbnail-view-model, .ytLockupViewModelContentImage, ytd-playlist-thumbnail, ytd-moving-thumbnail-renderer, ytd-video-preview, ytm-media-item .media-item-thumbnail-container, ytm-video-with-context-renderer .video-thumbnail-container-large, ytm-compact-video-renderer .video-thumbnail-container-compact',
  );
  if (config.hideThumbnails)
    rules.push(
      '.ytLockupViewModelMetadata { width: 100% !important; margin-left: 0 !important; }',
    );
  hide(
    config.hideVoiceSearch,
    '#voice-search-button, ytm-masthead .voice-search-button',
  );
  hide(
    config.hideCreateButton,
    'yt-create-button-view-model, ytd-masthead ytd-button-renderer:has([aria-label="Create"]), ytd-masthead ytd-topbar-menu-button-renderer:has([aria-label="Create"]), ytd-masthead ytd-button-renderer:has([aria-label="Erstellen"]), ytd-masthead ytd-topbar-menu-button-renderer:has([aria-label="Erstellen"]), ytd-masthead a[href^="https://studio.youtube.com/channel/"][href$="/videos/upload"]',
  );
  hide(
    config.hideNotifications,
    'ytd-notification-topbar-button-renderer, yt-notification-topbar-button-view-model, ' +
      each(
        [
          'ytd-masthead ytd-topbar-menu-button-renderer',
          'ytd-masthead button-view-model',
        ],
        ':has([aria-label^="Notifications"], [aria-label^="Benachrichtigungen"])',
      ),
  );
  hide(
    config.hideFilterChips,
    'ytd-feed-filter-chip-bar-renderer, chip-bar-view-model, yt-chip-cloud-renderer, ytd-chip-cloud-renderer, yt-chip-cloud-view-model, ytm-chip-cloud-renderer, #chips-wrapper.ytd-watch-next-secondary-results-renderer',
  );
  // shared header background still reserves the chip bar height
  if (config.hideFilterChips)
    rules.push(
      'ytd-app #frosted-glass { height: var(--ytd-masthead-height, 56px) !important; }',
    );
  hide(
    config.hideSearchShelves,
    'ytd-search ytd-item-section-renderer > #contents > ytd-shelf-renderer, ytd-search ytd-item-section-renderer > #contents > ytd-horizontal-card-list-renderer',
  );
  const lockups = ['ytd-rich-item-renderer', 'yt-lockup-view-model'];
  const renderers = [
    'ytd-video-renderer',
    'ytd-grid-video-renderer',
    'ytd-compact-video-renderer',
    'ytd-playlist-video-renderer',
    'ytd-movie-renderer',
    'ytd-grid-movie-renderer',
  ];
  // lockups use the commerce badge for members only ("Try for €0") and pay to watch ("Pay to watch") alike
  const paidVideos =
    each(lockups, ':has(.ytBadgeShapeCommerce)') +
    ', ' +
    each(
      renderers,
      ':has(.ytBadgeShapeCommerce, .ytBadgeShapeMembership, .badge-style-type-members-only, .badge-style-type-ypc)',
    ) +
    ', ytd-movie-renderer:has(#offer-buttons ytd-button-renderer)';
  hide(config.hidePaidVideos, paidVideos);
  if (config.gridItemsPerRow > 0) {
    rules.push(
      'ytd-rich-grid-renderer > #contents { container-type: inline-size; }',
    );
    for (let items = 1; items <= config.gridItemsPerRow; items++)
      rules.push(
        '@container (min-width: ' +
          items * 266 +
          'px) { ytd-rich-grid-renderer > #contents > ytd-rich-item-renderer { --ytd-rich-grid-items-per-row: ' +
          items +
          ' !important; } }',
      );
  }
  const buttons = [
    'ytd-button-renderer',
    'button-view-model',
    'yt-button-view-model',
    'yt-button-shape',
    '.ytFlexibleActionsViewModelAction',
  ];
  hide(
    config.hideJoin,
    '#sponsor-button, #join-button, ' +
      each(
        buttons,
        ':has(button:is([aria-label="Join"], [aria-label^="Join this channel"], [aria-label="Mitglied werden"], [aria-label="Beitreten"]))',
      ),
  );
  hide(
    config.hideSuperThanks,
    each(
      buttons,
      ':has(button:is([aria-label="Thanks"], [aria-label*="Super Thanks"], [aria-label="Danke"], [aria-label*="Super-Dank"]))',
    ),
  );
  hide(
    config.hideComments,
    'ytd-comments, ytd-engagement-panel-section-list-renderer[target-id="engagement-panel-comments-section"], ytm-comment-section-renderer, ytm-comments-entry-point-header-renderer, ytm-item-section-renderer[section-identifier="comments-entry-point"]',
  );
  hide(
    config.hideDescription,
    'ytd-watch-metadata #description, ytd-video-secondary-info-renderer #description, ytm-watch .slim-video-metadata-info',
  );
  const relatedVideos =
    'ytd-watch-flexy #related, ytm-item-section-renderer[section-identifier="related-items"]';
  if (config.hideRelatedVideos) {
    hide(true, relatedVideos);
    // collapse the video column while keeping chat, playlists and open panels available
    const panels =
      'ytd-live-chat-frame, ytd-playlist-panel-renderer:not([hidden]), ytd-engagement-panel-section-list-renderer[visibility="ENGAGEMENT_PANEL_VISIBILITY_EXPANDED"]' +
      (config.hideComments
        ? ':not([target-id="engagement-panel-comments-section"])'
        : '');
    hide(true, 'ytd-watch-flexy #secondary:not(:has(' + panels + '))');
  }
  const guideLinks = [];
  if (config.hideExplore)
    guideLinks.push(
      '[href="/feed/trending"], [href="/feed/explore"], [href="/feed/storefront"], [href^="/feed/storefront?"], [href="/channel/UC-9-kyTW8ZkZNDHQJ6FgpwQ"], [href="/channel/UC4R8DWoMoI7CAwX8_LjQHig"], [href="/gaming"], [href="/podcasts"], [href="/playables"]',
    );
  if (config.hideMoreFromYouTube)
    guideLinks.push(
      '[href^="https://www.youtube.com/premium"], [href="/premium"], [href^="https://music.youtube.com"], [href^="https://www.youtubekids.com"], [href="/labs"]',
    );
  // older layouts group discovery links and YT products in separate sections
  const filterGuideHeadings = guideLinks.length > 0;
  if (filterGuideHeadings) {
    const standalone =
      'ytd-guide-section-renderer:not(:has(ytd-guide-collapsible-section-entry-renderer, a[href="/"], a[href="/feed/you"], a[href="/feed/subscriptions"]))';
    hide(
      true,
      `${standalone}:has([data-userscript-guide-heading], a:is(${guideLinks.join(', ')}))`,
    );
  }
  if (config.hideMemberships)
    guideLinks.push(
      '[href="/channel_memberships"], [href="https://www.youtube.com/channel_memberships"]',
    );
  if (guideLinks.length) {
    const hiddenLink = `a:is(${guideLinks.join(', ')})`;
    hide(true, `ytd-guide-entry-renderer:has(${hiddenLink})`);
    hide(
      true,
      `ytd-guide-collapsible-section-entry-renderer:has(#section-items ${hiddenLink}):not(:has(#section-items a:not(${hiddenLink})))`,
    );
  }
  hide(
    config.hideReportHistory,
    'ytd-guide-entry-renderer:has(a[href^="/reporthistory"]), ytd-guide-entry-renderer:has(a[href^="https://www.youtube.com/reporthistory"])',
  );
  hide(
    config.hideGuideFooter,
    'ytd-guide-renderer #footer, ytd-guide-renderer #guide-links-primary, ytd-guide-renderer #guide-links-secondary, ytd-guide-renderer #copyright',
  );
  const shortsLink =
    'a:is([href^="/shorts/"], [href^="https://www.youtube.com/shorts/"], [href^="https://m.youtube.com/shorts/"])';
  // spa guide buttons can have a title without an href
  hide(
    config.blockShorts,
    'ytd-reel-shelf-renderer, ytd-reel-item-renderer, ytm-reel-shelf-renderer, ytm-shorts-lockup-view-model, ytm-shorts-lockup-view-model-v2, yt-shorts-lockup-view-model, ' +
      each(
        [
          'ytd-rich-section-renderer',
          'ytd-rich-shelf-renderer',
          '.ytGridShelfViewModelHost',
          'ytd-rich-item-renderer',
          'ytd-video-renderer',
          'ytd-grid-video-renderer',
          'ytd-compact-video-renderer',
          'ytd-playlist-video-renderer',
          'ytd-playlist-panel-video-renderer',
          'yt-lockup-view-model',
          'ytm-media-item',
          'ytm-video-with-context-renderer',
          'ytm-compact-video-renderer',
        ],
        ':has(' + shortsLink + ')',
      ) +
      ', ' +
      each(
        ['ytd-guide-entry-renderer', 'ytd-mini-guide-entry-renderer'],
        ':has(a:is([href^="/shorts"], [href$="/shorts"], [title="Shorts"], [aria-label="Shorts"]))',
      ) +
      ', .pivot-shorts, yt-tab-shape:has(a[href$="/shorts"])',
  );
  if (config.disableAnimations) {
    // zero duration keeps animationend, a nonzero transition duration starts transitions even on otherwise static elements
    rules.push(
      '*, ::before, ::after { animation-duration: 0s !important; animation-delay: 0s !important; animation-iteration-count: 1 !important; transition: none !important; scroll-behavior: auto !important; }',
      '::view-transition-group(*), ::view-transition-old(*), ::view-transition-new(*) { animation: none !important; }',
      '.ytp-spinner-circle { transform: none !important; }',
    );
    hide(true, 'yt-interaction:not([focused], .down), #cinematics');
  }
  const titlePatterns = config.filterTitles.flatMap((source) => {
    try {
      return [new RegExp(source, 'i')];
    } catch (error) {
      console.warn(
        '[YouTube Filter] invalid title pattern',
        source,
        error.message,
      );
      return [];
    }
  });
  const blockedChannels = new Set(
    config.filterChannels.map((name) => name.trim().toLowerCase()),
  );
  const filterCards =
    titlePatterns.length > 0 ||
    blockedChannels.size > 0 ||
    config.filterMinDuration > 0;
  const brandThumbnails = config.replaceThumbnails && !config.hideThumbnails;
  const brandCards = config.replaceTitles || brandThumbnails;
  const cardSelector =
    location.hostname === 'm.youtube.com'
      ? 'ytm-video-with-context-renderer, ytm-compact-video-renderer, yt-lockup-view-model'
      : 'ytd-video-renderer, ytd-rich-grid-media, ytd-grid-video-renderer, ytd-compact-video-renderer, yt-lockup-view-model';
  const dirtyCards = new Set();
  function collectCards(root) {
    for (const card of root.querySelectorAll(cardSelector))
      dirtyCards.add(card);
  }
  hide(
    filterCards || config.hideMostRelevant || config.blockShorts,
    '[data-userscript-hidden]',
  );
  hide(
    filterCards,
    'ytd-rich-item-renderer:has(:is(' +
      cardSelector +
      ')[data-userscript-hidden])',
  );
  if (
    config.gridItemsPerRow > 0 ||
    config.blockAds ||
    config.blockShorts ||
    config.hidePaidVideos ||
    filterCards
  )
    rules.push(
      'ytd-rich-grid-renderer > #contents > ytd-rich-item-renderer[rendered-from-rich-grid] { margin-left: calc(var(--ytd-rich-grid-item-margin) / 2) !important; margin-right: calc(var(--ytd-rich-grid-item-margin) / 2) !important; }',
    );
  if (rules.length) {
    const style = document.createElement('style');
    style.textContent = rules.join('\n');
    const insertStyle = () =>
      (document.head || document.documentElement).appendChild(style);
    if (document.documentElement) insertStyle();
    else {
      // waiting for DOMContentLoaded would let the first page animations run
      const observer = new MutationObserver(() => {
        if (!document.documentElement) return;
        observer.disconnect();
        insertStyle();
      });
      observer.observe(document, { childList: true });
    }
  }

  // native css has no text selector for headings and filter chips
  const guideHeaders = '#header, #header-heading, #guide-section-title';
  const textSelector = [
    filterGuideHeadings
      ? 'ytd-guide-section-renderer :is(' + guideHeaders + ')'
      : '',
    config.hideMostRelevant
      ? ':is(ytd-rich-shelf-renderer, ytm-rich-shelf-renderer) :is(#title, h2)'
      : '',
    config.blockShorts
      ? 'yt-chip-cloud-chip-renderer, yt-chip-shape, chip-view-model, yt-tab-shape, tp-yt-paper-tab'
      : '',
  ]
    .filter(Boolean)
    .join(', ');
  function cleanText(element) {
    const label = element.textContent.trim().toLowerCase();
    if (filterGuideHeadings && element.matches(guideHeaders)) {
      element.toggleAttribute(
        'data-userscript-guide-heading',
        (config.hideExplore && ['explore', 'entdecken'].includes(label)) ||
          (config.hideMoreFromYouTube &&
            ['more from youtube', 'mehr von youtube'].includes(label)),
      );
    } else if (config.hideMostRelevant && element.matches('#title, h2')) {
      const shelf = element.closest(
        'ytd-rich-section-renderer, ytm-rich-shelf-renderer',
      );
      if (shelf) {
        const hidden = shelf.hasAttribute('data-userscript-hidden');
        const nowHidden = shelf.toggleAttribute(
          'data-userscript-hidden',
          !!(
            location.pathname === '/feed/subscriptions' ||
            shelf.closest('ytd-browse[page-subtype="subscriptions"]')
          ) && ['most relevant', 'am relevantesten'].includes(label),
        );
        if (brandCards && hidden && !nowHidden) collectCards(shelf);
      }
    } else if (config.blockShorts) {
      element.toggleAttribute('data-userscript-hidden', label === 'shorts');
    }
  }

  function durationString(seconds) {
    const total = Math.max(0, Math.floor(seconds));
    const hours = Math.floor(total / 3600);
    const minutes = Math.floor((total % 3600) / 60);
    return (
      (hours ? hours + ':' + String(minutes).padStart(2, '0') : minutes) +
      ':' +
      String(total % 60).padStart(2, '0')
    );
  }

  function processSegments(input) {
    const segments = [];
    let highlight = null;
    if (!Array.isArray(input)) return { segments, highlight, count: 0 };
    for (const item of input) {
      if (
        !item ||
        !Array.isArray(item.segment) ||
        !config.sponsorCategories.includes(item.category) ||
        !Number.isFinite(item.votes) ||
        item.votes < config.sponsorMinVotes
      )
        continue;
      const [start, end] = item.segment;
      if (!Number.isFinite(start) || start < 0) continue;
      if (item.category === 'poi_highlight') {
        if (!highlight || item.votes > highlight.votes)
          highlight = { votes: item.votes, segment: [start, end] };
      } else if (
        (!item.actionType || item.actionType === 'skip') &&
        Number.isFinite(end) &&
        end > start
      ) {
        segments.push({ category: item.category, segment: [start, end] });
      }
    }
    segments.sort((a, b) => a.segment[0] - b.segment[0]);
    const merged = [];
    for (const segment of segments) {
      const previous = merged[merged.length - 1];
      if (previous && segment.segment[0] <= previous.segment[1]) {
        previous.segment[1] = Math.max(previous.segment[1], segment.segment[1]);
        previous.category = 'combined';
      } else merged.push(segment);
    }
    return { segments: merged, highlight, count: segments.length };
  }

  async function hashPrefix(id) {
    const hash = new Uint8Array(
      await crypto.subtle.digest('SHA-256', new TextEncoder().encode(id)),
    );
    return Array.from(hash.slice(0, 2), (byte) =>
      byte.toString(16).padStart(2, '0'),
    ).join('');
  }

  function start() {
    const theaterMode =
      config.theaterMode &&
      location.hostname !== 'm.youtube.com' &&
      !/^\/(?:embed|v)\//.test(location.pathname);
    const skipSponsors =
      config.sponsorBlock && config.sponsorCategories.length > 0;
    const quality = config.preferredQuality > 0;
    const trackVideo = theaterMode || skipSponsors || quality;
    const cardWork = filterCards || brandCards;
    const watchDOM = theaterMode || skipSponsors || cardWork || !!textSelector;
    if (!watchDOM && !quality) return;
    if (textSelector)
      document.querySelectorAll(textSelector).forEach(cleanText);

    const playerSelector =
      '#movie_player video, #shorts-player video, video.html5-main-video';
    let videoId = '';
    let generation = 0;
    let request = null;
    let player = null;
    let data = { segments: [], highlight: null, count: 0 };
    let index = 0;
    let previousTime = -1;
    let theaterVideoId = '';
    let theaterTimer = null;
    let qualityVideoId = '';
    let highlightNotified = false;
    let notice = null;
    let noticeData = null;
    let noticeTimer = null;
    const playbackEvents = ['timeupdate', 'seeking', 'play'];
    const cache = new Map();
    const categories = skipSponsors
      ? encodeURIComponent(JSON.stringify(config.sponsorCategories))
      : '';

    function notify(details) {
      if (!config.sponsorNotifications) return;
      noticeData = details;
      const root =
        player?.closest('#movie_player, #shorts-player, .html5-video-player') ||
        player?.parentElement;
      if (!root) return;
      // player stacks its own top left labels (paid promotion) in this corner, in its flow the notice goes below them
      const corner = root.querySelector('.ytp-overlay-top-left');
      if (!notice) {
        notice = document.createElement('div');
        notice.className = 'userscript-sponsor-notice';
        notice.setAttribute('role', 'status');
        notice.style.cssText =
          'top:0;left:0;z-index:70;width:fit-content;padding:5px;color:white;background:rgba(0,0,0,.8);font:14px/1.4 sans-serif;max-width:calc(100% - 10px);pointer-events:none;';
      }
      notice.style.position = corner ? 'static' : 'absolute';
      if (notice.parentElement !== (corner || root)) {
        if (!corner && getComputedStyle(root).position === 'static')
          root.style.position = 'relative';
        (corner || root).appendChild(notice);
      }
      notice.replaceChildren();
      let label = notice;
      if (details.onclick) {
        label = document.createElement('button');
        label.type = 'button';
        label.style.cssText =
          'border:0;padding:0;color:inherit;background:none;font:inherit;text-align:left;cursor:pointer;pointer-events:auto;';
        label.onclick = (event) => {
          event.stopPropagation();
          details.onclick();
        };
        label.onkeydown = (event) => event.stopPropagation();
        notice.appendChild(label);
      }
      label.textContent = details.title;
      clearTimeout(noticeTimer);
      noticeTimer = setTimeout(() => {
        notice.remove();
        noticeData = null;
        noticeTimer = null;
      }, 5000);
    }

    function getVideoId() {
      const id =
        new URLSearchParams(location.search).get('v') ||
        location.pathname.match(
          /^\/(?:embed|v|shorts|live)\/([\w-]{11})(?:\/|$)/,
        )?.[1];
      return /^[\w-]{11}$/.test(id || '') ? id : '';
    }

    function applyTheater() {
      if (!videoId || theaterVideoId === videoId || document.fullscreenElement)
        return;
      const watch = document.querySelector('ytd-watch-flexy');
      if (!watch) return;
      if (!watch.hasAttribute('full-bleed-player'))
        watch.querySelector('button.ytp-size-button')?.click();
      if (watch.hasAttribute('full-bleed-player')) theaterVideoId = videoId;
    }

    function scheduleTheater() {
      if (!theaterMode || theaterTimer !== null || theaterVideoId === videoId)
        return;
      // yt can reset the layout while initializing its player controls
      theaterTimer = setTimeout(() => {
        theaterTimer = null;
        applyTheater();
      }, 600);
    }

    const qualityHeights = {
      highres: 4320,
      hd2160: 2160,
      hd1440: 1440,
      hd1080: 1080,
      hd720: 720,
      large: 480,
      medium: 360,
      small: 240,
      tiny: 144,
    };
    function applyQuality() {
      if (!quality || qualityVideoId === videoId) return;
      const root = document.querySelector('#movie_player');
      // player methods are page objects, firefox content scripts only see them through wrappedJSObject
      const api = root?.wrappedJSObject || root;
      if (
        !api?.setPlaybackQualityRange ||
        root.classList.contains('ad-showing') ||
        api.getVideoData?.()?.video_id !== videoId
      )
        return;
      const levels = (api.getAvailableQualityLevels?.() || []).filter(
        (level) => qualityHeights[level],
      );
      if (!levels.length) return;
      // once per video so a manual quality change isnt reverted
      qualityVideoId = videoId;
      const sorted = levels.sort(
        (a, b) => qualityHeights[b] - qualityHeights[a],
      );
      const choice =
        sorted.find(
          (level) => qualityHeights[level] <= config.preferredQuality,
        ) || sorted[sorted.length - 1];
      if (api.getPlaybackQuality?.() !== choice)
        api.setPlaybackQualityRange(choice, choice);
    }

    function apiRequest(path, service, onStart) {
      return new Promise((resolve, reject) => {
        const handle = GM.xmlHttpRequest({
          method: 'GET',
          url: 'https://' + config.sponsorServer + path,
          timeout: 10000,
          headers: { Accept: 'application/json' },
          onload: resolve,
          onerror: () => reject(new Error(service + ' request failed')),
          ontimeout: () => reject(new Error(service + ' request timed out')),
          onabort: () => reject(new Error(service + ' request cancelled')),
        });
        handle?.catch?.(reject);
        onStart?.(handle);
      });
    }

    const cards = new WeakMap();
    const brandings = new Map();
    const brandingQueue = [];
    let brandingRequests = 0;
    const hiddenCards = [
      config.hideRelatedVideos && relatedVideos,
      (filterCards || config.hideMostRelevant) && '[data-userscript-hidden]',
    ]
      .filter(Boolean)
      .join(', ');

    const watchedPaidCards = new WeakSet();
    function canBrand(card) {
      if (hiddenCards && card.closest(hiddenCards)) return false;
      if (!config.hidePaidVideos) return true;
      const paid = card.closest(paidVideos);
      if (!paid) return true;
      if (!watchedPaidCards.has(paid)) {
        watchedPaidCards.add(paid);
        const observer = new MutationObserver(() => {
          if (paid.matches(paidVideos)) return;
          observer.disconnect();
          watchedPaidCards.delete(paid);
          if (paid.matches(cardSelector)) dirtyCards.add(paid);
          collectCards(paid);
          flushCards();
        });
        observer.observe(paid, {
          childList: true,
          subtree: true,
          attributeFilter: ['class'],
        });
      }
      return false;
    }

    function needsBranding(card, id) {
      return card.isConnected && cardId(card) === id && canBrand(card);
    }

    async function fetchBranding(id, entry) {
      const queued = brandingRequests >= 4;
      if (queued) await new Promise((resume) => brandingQueue.push(resume));
      else brandingRequests++;
      try {
        if (
          queued &&
          ![...entry.cards].some((card) => needsBranding(card, id))
        ) {
          if (brandings.get(id) === entry) brandings.delete(id);
          return;
        }
        const path = config.sponsorHashing
          ? '/api/branding/' + (await hashPrefix(id))
          : '/api/branding?videoID=' + id;
        const response = await apiRequest(path, 'DeArrow');
        if (response.status === 404) return null;
        if (response.status !== 200)
          throw new Error('DeArrow returned HTTP ' + response.status);
        const result = JSON.parse(response.responseText);
        return config.sponsorHashing ? result?.[id] || null : result;
      } catch (error) {
        entry.retryAt = Date.now() + 15000;
        console.warn('[YouTube DeArrow]', error.message);
      } finally {
        entry.cards = null;
        const next = brandingQueue.shift();
        if (next) next();
        else brandingRequests--;
      }
    }

    function requestBranding(card, state) {
      const { id } = state;
      let entry = brandings.get(id);
      if (entry?.retryAt && Date.now() < entry.retryAt) return;
      if (!entry || entry.retryAt) {
        entry = { cards: new Set([card]) };
        brandings.set(id, entry);
        entry.task = fetchBranding(id, entry);
        if (brandings.size > 500)
          brandings.delete(brandings.keys().next().value);
      } else entry.cards?.add(card);
      state.pending = true;
      void entry.task.then((branding) => {
        state.pending = false;
        if (cards.get(card) !== state || branding === undefined) return;
        if (branding && !needsBranding(card, id)) return;
        state.processed = true;
        if (branding) applyBranding(card, state, branding);
      });
    }

    function cardId(card) {
      return (
        card
          .querySelector('a[href*="/watch?v="]')
          ?.href.match(/[?&]v=([\w-]{11})/)?.[1] || ''
      );
    }

    const titleSelector =
      '#video-title, .ytLockupMetadataViewModelTitle, .media-item-headline, .YtmCompactMediaItemHeadline';

    function applyBranding(card, state, branding) {
      const { id } = state;
      const title = branding.titles?.[0];
      // top submission is the original when the community kept the real title
      if (
        config.replaceTitles &&
        title &&
        !title.original &&
        (title.locked || title.votes >= 0) &&
        title.title
      ) {
        const text = title.title.replace(/(^|\s)>(\S)/g, '$1$2').trim();
        const root = card.querySelector(titleSelector);
        if (root && text && root.textContent.trim() !== text) {
          const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
          state.edits = [];
          while (walker.nextNode()) {
            const node = walker.currentNode;
            if (!node.data.trim()) continue;
            const replacement = state.edits.length ? '' : text;
            state.edits.push({ node, original: node.data, replacement });
            node.data = replacement;
          }
          state.applied = text;
        }
      }
      const thumbnail = branding.thumbnails?.[0];
      const replaceThumbnail =
        brandThumbnails &&
        thumbnail &&
        !thumbnail.original &&
        (thumbnail.locked || thumbnail.votes >= 0) &&
        Number.isFinite(thumbnail.timestamp);
      const img =
        replaceThumbnail &&
        card.querySelector(
          'ytd-thumbnail img, yt-thumbnail-view-model img, ytm-thumbnail-cover img, ytm-compact-thumbnail img',
        );
      if (!img) {
        if (replaceThumbnail) state.processed = false;
        return;
      }
      const url =
        'https://dearrow-thumb.ajay.app/api/v1/getThumbnail?videoID=' +
        id +
        '&time=' +
        thumbnail.timestamp;
      const swap = () => {
        if (cards.get(card) !== state) return;
        if (!card.contains(img) || !needsBranding(card, id)) {
          state.processed = false;
          return;
        }
        if (img.getAttribute('src') === url) return;
        state.thumbnail = {
          img,
          url,
          src: img.getAttribute('src'),
          srcset: img.getAttribute('srcset'),
        };
        img.removeAttribute('srcset');
        img.src = url;
      };
      // service answers 204 until a thumbnail was generated, keep the original then
      const test = new Image();
      // yt only sets src once the card is visible and would overwrite an earlier swap
      test.onload = () => {
        if (cards.get(card) !== state) return;
        if (img.getAttribute('src')) swap();
        else img.addEventListener('load', swap, { once: true });
      };
      test.src = url;
    }

    function restoreBranding(card, state) {
      for (const { node, original, replacement } of state.edits || [])
        if (card.contains(node) && node.data === replacement)
          node.data = original;
      if (state.thumbnail) {
        const { img, url, src, srcset } = state.thumbnail;
        if (card.contains(img) && img.getAttribute('src') === url) {
          if (srcset && !img.hasAttribute('srcset')) img.srcset = srcset;
          img.src = src;
        }
      }
    }

    function filterCard(card, title) {
      if (titlePatterns.some((pattern) => pattern.test(title))) return true;
      if (blockedChannels.size) {
        const channel = card.querySelector(
          'ytd-channel-name a, #channel-name a, .ytContentMetadataViewModelMetadataRow:first-child .ytContentMetadataViewModelMetadataText, .ytmBadgeAndBylineRendererItemByline',
        );
        if (
          channel &&
          blockedChannels.has(channel.textContent.trim().toLowerCase())
        )
          return true;
        const handle = card
          .querySelector('a[href^="/@"]')
          ?.getAttribute('href')
          .slice(1)
          .split('/')[0];
        if (handle) {
          try {
            if (blockedChannels.has(decodeURIComponent(handle).toLowerCase()))
              return true;
          } catch {}
        }
      }
      if (!config.filterMinDuration) return false;
      const duration = card
        .querySelector(
          'ytd-thumbnail-overlay-time-status-renderer #text, :is(ytd-thumbnail-overlay-time-status-renderer, ytm-thumbnail-overlay-time-status-renderer, yt-thumbnail-badge-view-model) .ytBadgeShapeText',
        )
        ?.textContent.trim()
        .match(/^(?:(\d+):)?(\d{1,2}):(\d{2})$/);
      return (
        !!duration &&
        (duration[1] || 0) * 3600 + duration[2] * 60 + +duration[3] <
          config.filterMinDuration
      );
    }

    function processCard(card) {
      if (!card.isConnected) return;
      const id = cardId(card);
      let state = cards.get(card);
      if (state && state.id !== id) {
        restoreBranding(card, state);
        cards.delete(card);
        state = null;
      }
      if (!id) {
        if (filterCards) card.removeAttribute('data-userscript-hidden');
        return;
      }
      const text = card.querySelector(titleSelector)?.textContent.trim() || '';
      if (!state) {
        state = { id, original: text };
        cards.set(card, state);
      } else if (text !== (state.applied || state.original)) {
        state.original = text;
        state.applied = '';
        state.edits = null;
        state.processed = false;
      }
      if (filterCards)
        card.toggleAttribute(
          'data-userscript-hidden',
          filterCard(card, state.original),
        );
      if (brandCards && !state.pending && !state.processed && canBrand(card))
        requestBranding(card, state);
    }

    function flushCards() {
      dirtyCards.forEach(processCard);
      dirtyCards.clear();
    }

    function currentVideo() {
      if (!player?.isConnected || player.closest('.ad-showing')) return false;
      const root = player.closest('#movie_player, #shorts-player');
      const loaded = (root?.wrappedJSObject || root)?.getVideoData?.()
        ?.video_id;
      return !loaded || loaded === videoId;
    }

    function playback(event) {
      // ads play in the same video element, their times must not trigger skips or the one time highlight notice
      if (!player || player.paused || player.ended || !currentVideo()) return;
      const time = player.currentTime;
      if (time < previousTime || event.type === 'seeking') index = 0;
      while (
        index < data.segments.length &&
        time >= data.segments[index].segment[1]
      )
        index++;
      const segment = data.segments[index];
      if (segment && time >= segment.segment[0]) {
        index++;
        player.currentTime = Math.min(
          segment.segment[1],
          Number.isFinite(player.duration) ? player.duration : Infinity,
        );
        notify({ title: 'Skipped ' + segment.category + ' segment' });
      }
      previousTime = player.currentTime;
      if (
        !highlightNotified &&
        data.highlight &&
        player.currentTime < data.highlight.segment[0]
      ) {
        highlightNotified = true;
        const currentId = videoId;
        const time = data.highlight.segment[0];
        notify({
          title: 'Highlight at ' + durationString(time) + ' (jump)',
          onclick: () => {
            if (videoId === currentId && currentVideo())
              player.currentTime = time;
          },
        });
      }
    }

    function bindPlayer(next) {
      if (player === next) return;
      if (player)
        for (const type of playbackEvents)
          player.removeEventListener(type, playback);
      player = next;
      notice?.remove();
      index = 0;
      previousTime = -1;
      if (player) {
        // requests can finish before youtube attaches the video
        if (noticeData) notify(noticeData);
        if (data.segments.length || data.highlight)
          for (const type of playbackEvents)
            player.addEventListener(type, playback);
        playback({ type: 'play' });
      }
    }

    async function loadSegments(id, revision) {
      try {
        const cached = cache.get(id);
        let result =
          cached && Date.now() - cached.at < 300000 ? cached.data : null;
        if (!result) {
          let path;
          if (!config.sponsorHashing)
            path =
              '/api/skipSegments?videoID=' + id + '&categories=' + categories;
          else {
            path =
              '/api/skipSegments/' +
              (await hashPrefix(id)) +
              '?categories=' +
              categories;
          }
          if (revision !== generation) return;
          const response = await apiRequest(path, 'SponsorBlock', (handle) => {
            request = handle;
          });
          if (revision !== generation) return;
          request = null;
          if (response.status === 404) result = processSegments([]);
          else {
            if (response.status !== 200)
              throw new Error('SponsorBlock returned HTTP ' + response.status);
            const payload = JSON.parse(response.responseText);
            const segments = !config.sponsorHashing
              ? payload
              : Array.isArray(payload)
                ? payload.find((item) => item.videoID === id)?.segments
                : [];
            result = processSegments(segments);
          }
          cache.delete(id);
          cache.set(id, { at: Date.now(), data: result });
          if (cache.size > 20) cache.delete(cache.keys().next().value);
        }
        if (revision !== generation || getVideoId() !== id) return;
        data = result;
        if (player && (data.segments.length || data.highlight))
          for (const type of playbackEvents)
            player.addEventListener(type, playback);
        index = 0;
        previousTime = -1;
        if (result.segments.length)
          notify({ title: 'Skippable segments found (' + result.count + ')' });
        playback({ type: 'play' });
      } catch (error) {
        if (revision === generation) {
          request = null;
          console.warn('[YouTube Skipper]', error.message);
        }
      }
    }

    function stopPlayback() {
      generation++;
      clearTimeout(theaterTimer);
      theaterTimer = null;
      request?.abort?.();
      request = null;
      clearTimeout(noticeTimer);
      noticeTimer = null;
      noticeData = null;
      bindPlayer(null);
      videoId = '';
      data = { segments: [], highlight: null, count: 0 };
      theaterVideoId = '';
      highlightNotified = false;
    }

    function navigate() {
      if (blockShortsRoute()) {
        stopPlayback();
        return;
      }
      const nextId = trackVideo ? getVideoId() : '';
      if (nextId !== videoId) {
        stopPlayback();
        videoId = nextId;
        if (videoId && skipSponsors) void loadSegments(videoId, generation);
      }
      if (videoId) {
        if (skipSponsors) bindPlayer(document.querySelector(playerSelector));
        scheduleTheater();
        applyQuality();
      }
    }

    function alreadyScanned(element, scanned) {
      while (element) {
        if (scanned.has(element)) return true;
        element = element.parentElement;
      }
      return false;
    }

    function processMutations(mutations) {
      let updateTheater = false;
      let nextPlayer = null;
      const scanned = new Set();
      for (const mutation of mutations) {
        if (!mutation.target.isConnected) continue;
        const textParent =
          mutation.target.nodeType === 1
            ? mutation.target
            : mutation.target.parentElement;
        if (scanned.size && alreadyScanned(textParent, scanned)) continue;
        if (cardWork) {
          const card = textParent?.closest(cardSelector);
          if (card) dirtyCards.add(card);
        }
        if (mutation.type === 'attributes') continue;
        const textElement = textSelector && textParent?.closest(textSelector);
        if (textElement) cleanText(textElement);
        for (const node of mutation.addedNodes) {
          if (node.nodeType !== 1 || !node.isConnected) continue;
          scanned.add(node);
          if (cardWork) {
            if (node.matches(cardSelector)) dirtyCards.add(node);
            if (node.firstElementChild) collectCards(node);
          }
          if (textSelector) {
            if (node.matches(textSelector)) cleanText(node);
            if (node.firstElementChild)
              node.querySelectorAll(textSelector).forEach(cleanText);
          }
          if (!videoId) continue;
          if (skipSponsors) {
            if (node.tagName === 'VIDEO' && node.matches(playerSelector))
              nextPlayer = node;
            else if (node.firstElementChild)
              nextPlayer ||= node.querySelector(playerSelector);
          }
          if (
            theaterMode &&
            theaterVideoId !== videoId &&
            (node.tagName === 'YTD-WATCH-FLEXY' ||
              node.matches('button.ytp-size-button') ||
              (node.firstElementChild &&
                node.querySelector('ytd-watch-flexy, button.ytp-size-button')))
          )
            updateTheater = true;
        }
      }
      if (player && !player.isConnected) bindPlayer(null);
      if (nextPlayer) bindPlayer(nextPlayer);
      if (updateTheater) scheduleTheater();
      if (dirtyCards.size) flushCards();
    }

    if (watchDOM)
      new MutationObserver(processMutations).observe(document.documentElement, {
        childList: true,
        subtree: true,
        characterData: !!textSelector || cardWork,
        ...(cardWork && { attributeFilter: ['href'] }),
      });
    if (cardWork) {
      collectCards(document);
      flushCards();
    }

    window.addEventListener('yt-navigate-start', stopPlayback);
    if (theaterMode) {
      window.addEventListener('yt-player-updated', scheduleTheater, true);
      window.addEventListener(
        'yt-set-theater-mode-enabled',
        (event) => {
          if (event.detail?.enabled) theaterVideoId = videoId;
        },
        true,
      );
    }
    for (const type of ['yt-navigate-finish', 'popstate', 'pageshow'])
      window.addEventListener(type, navigate);
    if (trackVideo)
      document.addEventListener(
        'loadedmetadata',
        (event) => {
          if (event.target.matches?.(playerSelector)) navigate();
        },
        true,
      );
    navigate();
  }

  if (document.readyState === 'loading')
    document.addEventListener('DOMContentLoaded', start, { once: true });
  else start();
})();
