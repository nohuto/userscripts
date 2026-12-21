// ==UserScript==
// @name         Twitch Script
// @namespace    nohuto/userscripts
// @homepageURL  https://github.com/nohuto/userscripts
// @supportURL   https://github.com/nohuto/userscripts/issues
// @version      0.1.3
// @description  Make Twitch usable
// @author       nohuto
// @license      AGPL-3.0-or-later
// @match        https://www.twitch.tv/*
// @match        https://player.twitch.tv/*
// @match        https://embed.twitch.tv/*
// @run-at       document-start
// @grant        none
// ==/UserScript==

(function () {
  'use strict';

  //
  // Settings
  //
  // prettier-ignore
  const config = {
    //
    // Ad blocking, video ads in the player & display ads
    //
    blockAds: true, // bool

    //
    // Background playback, keeps playback active in background tabs
    //
    keepTabActive: true, // bool

    //
    // Preferred quality
    //
    preferredQuality: '1080p60', // string (quality group: 1080p60, 720p60, 720p30, 480p30, 360p30, 160p30, source is stored by its resolution, '' = twitch default)

    //
    // Theatre mode on channel pages
    //
    theatreMode: false, // bool

    //
    // Top nav
    //
    topNav: true, // bool
      hidePromoButtons: true, // bool (get bits buttons in the top nav & channel header, prime promotions)
      hideWhispers: true, // bool
      hideNotifications: true, // bool

    //
    // Side nav
    //
    sideNav: true, // bool
      hideStories: true, // bool
      hideRecommendedCategories: true, // bool (hides suggested games, keeps channels)
      hideLiveChannels: false, // bool (recommended live channels section)
      hideViewersAlsoWatch: false, // bool ("<channel> viewers also watch" section)

    //
    // Front page carousel, also stops its video & audio
    //
    removeCarousel: true, // bool

    //
    // Promoted event cards in directories & promoted channels in the side nav
    //
    hidePromoted: true, // bool

    //
    // Channel page
    //
    channelPage: true, // bool
      hideShareButton: true, // bool
      hideSubscribe: true, // bool
      hideGiftSub: true, // bool
      hideGoals: true, // bool (channel goals heading & cards)
      hideChannelPanels: true, // bool (custom panels below about box)
      hideExtensionBanner: true, // bool
      hideChannelSkins: true, // bool (sponsored banners, ribbons & player overlays)
      hideCelebrations: true, // bool (celebration & confetti effects over player and chat)
      hideAboutPanel: false, // bool (entire about section below a stream, includes goals & panels)
      hideTags: false, // bool (tags below stream title)
      hideMoreOptions: false, // bool (more options button next to share)

    //
    // Chat
    //
    chat: true, // bool
      hideLeaderboard: true, // bool (entire bar above chat)
      hideDropsHighlights: true, // bool (drops reward cards above chat)
      hideGiftedSubHighlights: true, // bool (gifted sub cards above chat)
      hideHypeTrain: true, // bool
      hidePolls: true, // bool (poll cards above chat)
      hidePredictions: true, // bool (prediction cards above chat)
      hidePinnedMessages: true, // bool (pinned message cards above chat)
      hidePowerUpsAndRewards: true, // bool (bits & channel points button below chat that opens power-ups & rewards, cheer button in the chat input)
      hideWatchStreaks: true, // bool (save your streak sidebar row, streak rewards & indicators)
      hideUserNotices: [
        'sub',
        'resub',
        'subgift',
        'submysterygift',
        'viewermilestone',
      ], // string[] (twitch msg-ids: sub, resub, subgift, submysterygift, raid, viewermilestone, user written messages stay visible, [] = none)

    //
    // 7TV emotes in chat, global & channel emotes
    //
    sevenTVEmotes: true, // bool

    //
    // Compact chat, less padding between messages
    //
    compactChat: true, // bool
  };

  const groups = {
    topNav: ['hidePromoButtons', 'hideWhispers', 'hideNotifications'],
    sideNav: [
      'hideStories',
      'hideRecommendedCategories',
      'hideLiveChannels',
      'hideViewersAlsoWatch',
    ],
    channelPage: [
      'hideShareButton',
      'hideSubscribe',
      'hideGiftSub',
      'hideGoals',
      'hideChannelPanels',
      'hideExtensionBanner',
      'hideChannelSkins',
      'hideCelebrations',
      'hideAboutPanel',
      'hideTags',
      'hideMoreOptions',
    ],
    chat: [
      'hideLeaderboard',
      'hideDropsHighlights',
      'hideGiftedSubHighlights',
      'hideHypeTrain',
      'hidePolls',
      'hidePredictions',
      'hidePinnedMessages',
      'hidePowerUpsAndRewards',
      'hideWatchStreaks',
      'hideUserNotices',
    ],
  };
  for (const [main, subs] of Object.entries(groups))
    if (!config[main])
      for (const sub of subs)
        config[sub] = Array.isArray(config[sub]) ? [] : false;

  // player reads this on mount
  if (
    config.preferredQuality &&
    /^(www|player)\.twitch\.tv$/.test(location.hostname)
  )
    try {
      localStorage.setItem(
        'video-quality',
        JSON.stringify({ default: config.preferredQuality }),
      );
    } catch {}

  config.blockAds &&
    (function () {
      // only player frames need interception and clip pages do not use live playlists
      if (
        window.self !== window.top &&
        location.hostname === 'www.twitch.tv' &&
        !location.pathname.startsWith('/embed/')
      )
        return;
      if (/^\/[^/]+\/clip\/[^/]+/.test(location.pathname)) return;
      // serialize helpers and defaults because workers have a separate global scope
      function declareOptions(scope) {
        scope.AdSignifiers = [
          'stitched-ad',
          'EXT-X-CUE-OUT',
          'twitch-stitched',
          '/adsquared/',
        ];
        scope.AdSegmentURLPatterns = ['/adsquared/', '/_404/', '/processing'];
        scope.UriAttributeRegex = /URI="([^"]+)"/;
        scope.ClientID = 'kimne78kx3ncx6brgo4mv6wki5h1ko';
        // preferred first, autoplay is 360p
        scope.BackupPlayerTypes = ['embed', 'popout', 'autoplay'];
        scope.StreamInfos = Object.create(null);
        scope.StreamInfosByUrl = Object.create(null);
        scope.AdSegmentCache = new Map();
        scope.AdSegmentCachePrunedAt = 0;
        scope.StreamInfoMaxAgeMs = 30 * 60 * 1e3;
      }
      function pruneStreamInfos() {
        // channel navigation leaves old playlist mappings behind in a long lived worker
        const now = Date.now();
        for (const url in StreamInfosByUrl)
          now - StreamInfosByUrl[url].LastSeenAt > StreamInfoMaxAgeMs &&
            delete StreamInfosByUrl[url];
        for (const channelName in StreamInfos)
          now - StreamInfos[channelName].LastSeenAt > StreamInfoMaxAgeMs &&
            delete StreamInfos[channelName];
      }
      function createStreamInfo(channelName, encodingsM3u8, usherUrl) {
        return {
          ChannelName: channelName,
          LastSeenAt: Date.now(),
          EncodingsM3U8: encodingsM3u8,
          UsherUrl: usherUrl,
          Urls: Object.create(null),
          AdPlacement: '',
          CleanPlaylistCount: 0,
          Poll: 0,
          LatestPlaylist: 0,
          BackupSessions: Object.create(null),
          AdSource: '',
        };
      }
      function maskAsNative(fn, name) {
        fn.toString = () => 'function ' + name + '() { [native code] }';
        return fn;
      }
      const nativeFetch = window.fetch;
      let cachedPlayerRootDiv = null;
      let cachedPlayer = null;
      let recoveryTimer;

      let injectedBlobUrl = null;
      function hookWindowWorker() {
        // inherit existing worker hooks without editing their prototype chains
        const NativeWorker = window.Worker;
        const newWorker = class extends NativeWorker {
          constructor(twitchBlobUrl, options) {
            let isTwitchWorker = false;
            try {
              isTwitchWorker = new URL(twitchBlobUrl).origin.endsWith(
                '.twitch.tv',
              );
            } catch {}
            if (!isTwitchWorker) {
              super(twitchBlobUrl, options);
              return;
            }
            let prefetchedWorkerJs = null;
            try {
              prefetchedWorkerJs = getWasmWorkerJs(twitchBlobUrl);
            } catch {}
            if (!prefetchedWorkerJs) {
              console.warn(
                '[Twitch AdBlock] worker source unreadable, ads are not blocked',
              );
              super(twitchBlobUrl, options);
              return;
            }
            // source is already a hooked blob (second copy of this script, or another blocker built on the same worker hook)
            const alreadyHooked =
              prefetchedWorkerJs.includes('hookWorkerFetch');
            const newBlobStr = alreadyHooked
              ? null
              : `
    const pendingFetchRequests = new Map();
    ${hasAdTags.toString()}
    ${stripAdSegments.toString()}
    ${getStreamUrlForResolution.toString()}
    ${getCleanBackup.toString()}
    ${processM3U8.toString()}
    ${hookWorkerFetch.toString()}
    ${declareOptions.toString()}
    ${getAccessToken.toString()}
    ${gqlRequest.toString()}
    ${parseRenditions.toString()}
    ${replaceServerTime.toString()}
    ${pruneStreamInfos.toString()}
    ${createStreamInfo.toString()}
    // reuse the source fetched by the constructor instead of issuing another synchronous request
    const workerString = ${JSON.stringify(prefetchedWorkerJs)};
    declareOptions(self);
    self.addEventListener('message', function(e) {
        if (e.data.key == 'FetchResponse') {
            const responseData = e.data.value;
            const pending = pendingFetchRequests.get(responseData.id);
            if (pending) {
                clearTimeout(pending.timeoutId);
                pendingFetchRequests.delete(responseData.id);
                // token lookups only read status and body
                try {
                    if (responseData.error) throw new Error(responseData.error);
                    pending.resolve(new Response(responseData.body, { status: responseData.status }));
                } catch (error) {
                    pending.reject(error);
                }
            }
        }
    });
    hookWorkerFetch();
    try { eval(workerString); } catch (e) { console.error('[Twitch AdBlock] worker eval failed, twitch player logic not loaded', e); }
`;
            if (alreadyHooked) super(twitchBlobUrl, options);
            else {
              injectedBlobUrl && URL.revokeObjectURL(injectedBlobUrl);
              injectedBlobUrl = URL.createObjectURL(new Blob([newBlobStr]));
              super(injectedBlobUrl, options);
            }
            this.addEventListener('message', async (e) => {
              const key = e.data.key;
              if (key == 'UpdateAdBlockBanner') updateAdblockBanner(e.data);
              else if (key == 'FetchRequest')
                this.postMessage({
                  key: 'FetchResponse',
                  value: await handleWorkerFetchRequest(e.data.value),
                });
            });
          }
        };
        window.Worker = newWorker;
      }
      function getWasmWorkerJs(twitchBlobUrl) {
        // constructors are synchronous and only the latest worker source needs caching
        if (getWasmWorkerJs.url === twitchBlobUrl)
          return getWasmWorkerJs.source;
        const req = new XMLHttpRequest();
        req.open('GET', twitchBlobUrl, false);
        req.overrideMimeType('text/javascript');
        req.send();
        getWasmWorkerJs.url = twitchBlobUrl;
        return (getWasmWorkerJs.source = req.responseText);
      }
      function hookWorkerFetch() {
        // valid empty mp4 keeps the decoder alive when a cached ad segment is requested
        const BLANK_MP4 = new Blob(
          [
            Uint8Array.from(
              atob(
                'AAAAKGZ0eXBtcDQyAAAAAWlzb21tcDQyZGFzaGF2YzFpc282aGxzZgAABEltb292AAAAbG12aGQAAAAAAAAAAAAAAAAAAYagAAAAAAABAAABAAAAAAAAAAAAAAAAAQAAAAAAAAAAAAAAAAAAAAEAAAAAAAAAAAAAAAAAAEAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAADAAABqHRyYWsAAABcdGtoZAAAAAMAAAAAAAAAAAAAAAEAAAAAAAAAAAAAAAAAAAAAAAAAAAEAAAAAAQAAAAAAAAAAAAAAAAAAAAEAAAAAAAAAAAAAAAAAAEAAAAAAAAAAAAAAAAAAAURtZGlhAAAAIG1kaGQAAAAAAAAAAAAAAAAAALuAAAAAAFXEAAAAAAAtaGRscgAAAAAAAAAAc291bgAAAAAAAAAAAAAAAFNvdW5kSGFuZGxlcgAAAADvbWluZgAAABBzbWhkAAAAAAAAAAAAAAAkZGluZgAAABxkcmVmAAAAAAAAAAEAAAAMdXJsIAAAAAEAAACzc3RibAAAAGdzdHNkAAAAAAAAAAEAAABXbXA0YQAAAAAAAAABAAAAAAAAAAAAAgAQAAAAALuAAAAAAAAzZXNkcwAAAAADgICAIgABAASAgIAUQBUAAAAAAAAAAAAAAAWAgIACEZAGgICAAQIAAAAQc3R0cwAAAAAAAAAAAAAAEHN0c2MAAAAAAAAAAAAAABRzdHN6AAAAAAAAAAAAAAAAAAAAEHN0Y28AAAAAAAAAAAAAAeV0cmFrAAAAXHRraGQAAAADAAAAAAAAAAAAAAACAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAEAAAAAAAAAAAAAAAAAAAABAAAAAAAAAAAAAAAAAABAAAAAAoAAAAFoAAAAAAGBbWRpYQAAACBtZGhkAAAAAAAAAAAAAAAAAA9CQAAAAABVxAAAAAAALWhkbHIAAAAAAAAAAHZpZGUAAAAAAAAAAAAAAABWaWRlb0hhbmRsZXIAAAABLG1pbmYAAAAUdm1oZAAAAAEAAAAAAAAAAAAAACRkaW5mAAAAHGRyZWYAAAAAAAAAAQAAAAx1cmwgAAAAAQAAAOxzdGJsAAAAoHN0c2QAAAAAAAAAAQAAAJBhdmMxAAAAAAAAAAEAAAAAAAAAAAAAAAAAAAAAAoABaABIAAAASAAAAAAAAAABAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAGP//AAAAOmF2Y0MBTUAe/+EAI2dNQB6WUoFAX/LgLUBAQFAAAD6AAA6mDgAAHoQAA9CW7y4KAQAEaOuPIAAAABBzdHRzAAAAAAAAAAAAAAAQc3RzYwAAAAAAAAAAAAAAFHN0c3oAAAAAAAAAAAAAAAAAAAAQc3RjbwAAAAAAAAAAAAAASG12ZXgAAAAgdHJleAAAAAAAAAABAAAAAQAAAC4AAAAAAoAAAAAAACB0cmV4AAAAAAAAAAIAAAABAACCNQAAAAACQAAA',
              ),
              (c) => c.charCodeAt(0),
            ),
          ],
          {
            type: 'video/mp4',
          },
        );
        const realFetch = fetch;
        fetch = async function (url, options) {
          if (typeof url === 'string') {
            url = url.trimEnd();
            if (AdSegmentCache.has(url)) return new Response(BLANK_MP4);
            // raw v2 variant urls have no extension so the master playlist supplies their identity
            if (
              !url.includes('/channel/hls/') &&
              (StreamInfosByUrl[url] ||
                url.endsWith('.m3u8') ||
                url.includes('.m3u8?'))
            ) {
              const info = StreamInfosByUrl[url];
              const poll = info && ++info.Poll;
              const response = await realFetch(url, options);
              if (!info || response.status !== 200) return response;
              const playlist = await response.text();
              const result = await processM3U8(
                info,
                playlist,
                realFetch,
                poll,
                info.Urls[url],
                options?.signal,
              );
              return new Response(result);
            }
            if (
              url.includes('/channel/hls/') &&
              !url.includes('picture-by-picture')
            ) {
              // prune on stream requests instead of waking an idle worker
              pruneStreamInfos();
              const channelName = new URL(url).pathname.match(
                /([^\/]+)(?=\.\w+$)/,
              )?.[0];
              const response = await realFetch(url, options);
              if (response.status == 200) {
                const encodingsM3u8 = await response.text();
                let streamInfo = StreamInfos[channelName];
                const cachedVariantUrl =
                  streamInfo && Object.keys(streamInfo.Urls)[0];
                if (cachedVariantUrl) {
                  try {
                    const timeout = AbortSignal.timeout(2000);
                    const signal = options?.signal
                      ? AbortSignal.any([options.signal, timeout])
                      : timeout;
                    const probe = await realFetch(cachedVariantUrl, { signal });
                    if (
                      probe.status !== 200 ||
                      !/^#EXTM3U\r?\n/.test(await probe.text())
                    )
                      streamInfo = null;
                  } catch {
                    options?.signal?.throwIfAborted();
                    streamInfo = null;
                  }
                }
                if (!streamInfo) {
                  StreamInfos[channelName] = streamInfo = createStreamInfo(
                    channelName,
                    encodingsM3u8,
                    url,
                  );
                  for (const rendition of parseRenditions(encodingsM3u8)) {
                    rendition.Resolution &&
                      (streamInfo.Urls[rendition.Url] = rendition);
                    StreamInfosByUrl[rendition.Url] = streamInfo;
                  }
                }
                streamInfo.LastSeenAt = Date.now();
                return new Response(
                  replaceServerTime(streamInfo.EncodingsM3U8, encodingsM3u8),
                );
              } else return response;
            }
          }
          return realFetch.apply(this, arguments);
        };
      }
      function replaceServerTime(encodingsM3u8, freshM3u8) {
        // cached master needs the server time of this request, v2 carries it as session data, v1 in its info tag
        const serverTimePattern =
          /(?:DATA-ID="SERVER-TIME",VALUE="|,SERVER-TIME=")[^"]+"/;
        const serverTime = freshM3u8.match(serverTimePattern)?.[0];
        return serverTime
          ? encodingsM3u8.replace(serverTimePattern, () => serverTime)
          : encodingsM3u8;
      }
      function hasAdTags(textStr) {
        return (
          AdSignifiers.some((s) => textStr.includes(s)) ||
          /^#EXTINF:[\d.]+,(?:ad|amazon|dcm)\b/im.test(textStr)
        );
      }
      function stripAdSegments(textStr) {
        const now = Date.now();
        const blocked = (uri) =>
          AdSegmentCache.has(uri) ||
          AdSegmentURLPatterns.some((pattern) => uri.includes(pattern));
        let liveEdge = false;
        let liveHints = false;
        let inCueOut = false;
        let pendingBreak = false;
        let placement = '';
        let segment = '';
        let firstPart = -1;
        const lines = textStr.split(/\r?\n/);
        for (let i = 0; i < lines.length; i++) {
          const line = lines[i];
          if (line.startsWith('#EXT-X-CUE-OUT')) inCueOut = true;
          else if (line.startsWith('#EXT-X-CUE-IN')) inCueOut = false;
          else if (
            line.startsWith('#EXT-X-DATERANGE:') &&
            line.includes('stitched-ad')
          ) {
            const roll = line.match(
              /X-TV-TWITCH-AD-ROLL-TYPE="(PREROLL|MIDROLL)"/i,
            )?.[1];
            if (roll) placement = roll.toUpperCase();
            pendingBreak = true;
            lines[i] = '';
          } else if (
            line.startsWith('#EXT-X-DATERANGE:') &&
            line.includes('CLASS="twitch-stream-source"')
          ) {
            // Twitch can announce the return to live before the first full segment
            liveHints = line.includes('X-TV-TWITCH-STREAM-SOURCE="live"');
          } else if (line.startsWith('#EXTINF:')) {
            segment = line;
          } else if (segment && line && !line.startsWith('#')) {
            // byte ranges and discontinuities can separate EXTINF from its media URI
            const uri = line.trim();
            liveEdge = !inCueOut && segment.includes(',live') && !blocked(uri);
            liveHints = liveEdge;
            if (!liveEdge) {
              pendingBreak = false;
              AdSegmentCache.set(uri, now);
              if (firstPart >= 0)
                for (let j = firstPart; j < i; j++)
                  if (lines[j].startsWith('#EXT-X-PART:')) lines[j] = '';
            }
            firstPart = -1;
            segment = '';
          } else if (line.startsWith('#EXT-X-PART:')) {
            if (firstPart < 0) firstPart = i;
            const uri = line.match(UriAttributeRegex)?.[1];
            if (pendingBreak || inCueOut || (uri && blocked(uri)))
              lines[i] = '';
          } else if (
            line.startsWith('#EXT-X-TWITCH-PREFETCH:') ||
            (line.startsWith('#EXT-X-PRELOAD-HINT:') &&
              !line.includes('TYPE=MAP'))
          ) {
            // hints can show the first ad before its EXTINF comes, never cache a speculative URI
            const uri = line.startsWith('#EXT-X-TWITCH-PREFETCH:')
              ? line.slice('#EXT-X-TWITCH-PREFETCH:'.length).trim()
              : line.match(UriAttributeRegex)?.[1];
            if (pendingBreak || inCueOut || !liveHints || (uri && blocked(uri)))
              lines[i] = '';
          }
        }
        if (now - AdSegmentCachePrunedAt > 6e4) {
          AdSegmentCachePrunedAt = now;
          AdSegmentCache.forEach((value, key, map) => {
            value < now - 12e4 && map.delete(key);
          });
          if (AdSegmentCache.size > 1e3) {
            let evicted = 0;
            for (const url of AdSegmentCache.keys()) {
              AdSegmentCache.delete(url);
              if (++evicted >= 200) break;
            }
          }
        }
        return {
          playlist: lines.join('\n'),
          liveEdge,
          placement,
          pendingBreak,
        };
      }
      function getStreamUrlForResolution(encodingsM3u8, resolutionInfo) {
        const [targetWidth, targetHeight] =
          resolutionInfo.Resolution.split('x').map(Number);
        let matchedResolutionUrl = null;
        let closestResolutionUrl = null;
        let closestResolutionDifference = 1 / 0;
        for (const {
          Resolution: resolution,
          FrameRate: frameRate,
          Url: url,
        } of parseRenditions(encodingsM3u8)) {
          if (!resolution) continue;
          if (resolution == resolutionInfo.Resolution) {
            if (frameRate == resolutionInfo.FrameRate) return url;
            matchedResolutionUrl ||= url;
          }
          const [width, height] = resolution.split('x').map(Number);
          const difference = Math.abs(
            width * height - targetWidth * targetHeight,
          );
          if (difference < closestResolutionDifference) {
            closestResolutionUrl = url;
            closestResolutionDifference = difference;
          }
        }
        return matchedResolutionUrl || closestResolutionUrl;
      }
      async function getCleanBackup(streamInfo, resolution, realFetch, caller) {
        // new sessions often start with their own preroll, so each type keeps one session per break, checked in parallel,
        // its variant follows the rendition the player currently requests, a slow lookup must not hold the player playlist
        const controller = new AbortController();
        const signal = caller
          ? AbortSignal.any([controller.signal, caller])
          : controller.signal;
        let timer;
        const deadline = new Promise((resolve) => {
          timer = setTimeout(resolve, 2000, null);
        });
        // lookups can outlive the deadline and the break, so they only write to the sessions of this break
        const sessions = streamInfo.BackupSessions;
        async function readPlaylist(playerType) {
          try {
            let encodings = sessions[playerType];
            if (encodings === void 0) {
              // null while the lookup runs, kept for the rest of the break when twitch gives this type no token or master
              sessions[playerType] = null;
              const tokenResponse = await getAccessToken(
                streamInfo.ChannelName,
                playerType,
              );
              const token =
                tokenResponse.status === 200
                  ? (await tokenResponse.json())?.data
                      ?.streamPlaybackAccessToken
                  : null;
              if (!token) return null;
              signal.throwIfAborted();
              const usherUrl = new URL(streamInfo.UsherUrl);
              usherUrl.searchParams.set('sig', token.signature);
              usherUrl.searchParams.set('token', token.value);
              const encodingsResponse = await realFetch(usherUrl.href, {
                signal,
              });
              if (encodingsResponse.status !== 200) return null;
              encodings = sessions[playerType] = await encodingsResponse.text();
            }
            const variantUrl =
              encodings && getStreamUrlForResolution(encodings, resolution);
            if (!variantUrl) return null;
            const response = await realFetch(variantUrl, { signal });
            const text = response.status === 200 ? await response.text() : '';
            if (
              !/^#EXTM3U\r?\n/.test(text) ||
              !/^#EXTINF:[\d.]+,live\r?\n[^#\s<]/m.test(text)
            )
              return null;
            // a backup can also have live footage after the last ad in its window
            if (hasAdTags(text)) {
              const filtered = stripAdSegments(text);
              return filtered.liveEdge && !filtered.pendingBreak
                ? filtered.playlist
                : null;
            }
            if (AdSegmentURLPatterns.some((p) => text.includes(p))) return null;
            return text;
          } catch {
            // lookup that threw (network error, gql timeout) is retried on the next poll
            sessions[playerType] === null && delete sessions[playerType];
            return null;
          }
        }
        const playlists = BackupPlayerTypes.map((playerType) =>
          Promise.race([deadline, readPlaylist(playerType)]),
        );
        try {
          for (const [index, pending] of playlists.entries()) {
            const m3u8 = await pending;
            if (m3u8) return { playerType: BackupPlayerTypes[index], m3u8 };
          }
          return null;
        } finally {
          clearTimeout(timer);
          controller.abort();
        }
      }
      async function processM3U8(
        streamInfo,
        textStr,
        realFetch,
        poll,
        currentResolution,
        signal,
      ) {
        signal?.throwIfAborted();
        if (poll < streamInfo.LatestPlaylist)
          return hasAdTags(textStr)
            ? stripAdSegments(textStr).playlist
            : textStr;
        streamInfo.LatestPlaylist = poll;
        const now = Date.now();
        streamInfo.LastSeenAt = now;
        const previous = streamInfo.AdSource;
        const placement = streamInfo.AdPlacement;
        let source = '';
        if (hasAdTags(textStr)) {
          const primary = stripAdSegments(textStr);
          textStr = primary.playlist;
          // old ad segments can stay in the window for 30s after live video returns
          if (!primary.liveEdge) {
            const backup =
              currentResolution &&
              (await getCleanBackup(
                streamInfo,
                currentResolution,
                realFetch,
                signal,
              ));
            signal?.throwIfAborted();
            if (poll !== streamInfo.LatestPlaylist) return textStr;
            source = backup?.playerType || 'waiting';
            if (backup) textStr = backup.m3u8;
            streamInfo.AdPlacement = primary.placement || placement;
          }
        } else if (!previous && !streamInfo.CleanPlaylistCount) return textStr;

        if (source) streamInfo.CleanPlaylistCount = 0;
        else if (previous || streamInfo.CleanPlaylistCount) {
          if (++streamInfo.CleanPlaylistCount >= 3) {
            streamInfo.BackupSessions = Object.create(null);
            streamInfo.AdPlacement = '';
            streamInfo.CleanPlaylistCount = 0;
          }
        }
        if (
          source === previous &&
          (!source || placement === streamInfo.AdPlacement)
        )
          return textStr;
        streamInfo.AdSource = source;
        postMessage({
          key: 'UpdateAdBlockBanner',
          adPlacement: streamInfo.AdPlacement,
          hasAds: !!source,
          waitingForLive: source === 'waiting',
          activeBackupPlayerType: source === 'waiting' ? '' : source,
          checkPlayback:
            !!previous && previous !== source && source !== 'waiting',
        });
        return textStr;
      }
      function parseRenditions(encodingsM3u8) {
        // renditions are matched by resolution and frame rate only
        const lines = encodingsM3u8.split(/\r?\n/);
        const renditions = [];
        for (let i = 0; i < lines.length - 1; i++)
          if (
            lines[i].startsWith('#EXT-X-STREAM-INF') &&
            /^https?:\/\//.test(lines[i + 1])
          )
            renditions.push({
              Resolution: lines[i].match(/RESOLUTION=(\d+x\d+)/)?.[1],
              FrameRate: Number(
                lines[i].match(/FRAME-RATE=([\d.]+)/)?.[1] || 0,
              ),
              Url: lines[i + 1],
            });
        return renditions;
      }
      function getAccessToken(channelName, playerType) {
        const body = {
          operationName: 'PlaybackAccessToken',
          variables: {
            isLive: true,
            login: channelName,
            isVod: false,
            vodID: '',
            playerType: playerType,
            platform: playerType == 'autoplay' ? 'android' : 'web',
          },
          extensions: {
            persistedQuery: {
              version: 1,
              sha256Hash:
                'ed230aa1e33e07eebb8928504583da78a5173989fadfb1ac94be06a04f3cdbe9',
            },
          },
        };
        return gqlRequest(body);
      }
      function gqlRequest(body) {
        // anonymous with a new device id per request, tokens with the viewer login, device id or integrity token
        // carried the viewer ad to every backup type
        const headers = {
          'Client-ID': ClientID,
          'X-Device-Id': Array.from(
            { length: 32 },
            () =>
              'abcdefghijklmnopqrstuvwxyz0123456789'[
                Math.floor(Math.random() * 36)
              ],
          ).join(''),
        };
        return new Promise((resolve, reject) => {
          const requestId = Math.random().toString(36).substring(2, 15);
          const fetchRequest = {
            id: requestId,
            url: 'https://gql.twitch.tv/gql',
            options: {
              method: 'POST',
              body: JSON.stringify(body),
              headers: headers,
            },
          };
          const timeoutId = setTimeout(() => {
            if (pendingFetchRequests.has(requestId)) {
              pendingFetchRequests.delete(requestId);
              reject(new Error('FetchRequest timed out'));
            }
          }, 15e3);
          pendingFetchRequests.set(requestId, {
            resolve: resolve,
            reject: reject,
            timeoutId: timeoutId,
          });
          postMessage({
            key: 'FetchRequest',
            value: fetchRequest,
          });
        });
      }
      function updateAdblockBanner(data) {
        clearTimeout(recoveryTimer);
        (cachedPlayerRootDiv && cachedPlayerRootDiv.isConnected) ||
          (cachedPlayerRootDiv = document.querySelector('.video-player'));
        const playerRootDiv = cachedPlayerRootDiv;
        if (playerRootDiv != null) {
          if (data.checkPlayback)
            checkPlayback(playerRootDiv.querySelector('video'));
          let adBlockDiv = playerRootDiv.querySelector('.tas-adblock-overlay');
          if (!data.hasAds) {
            if (adBlockDiv) adBlockDiv.style.display = 'none';
            return;
          }
          if (adBlockDiv == null) {
            adBlockDiv = document.createElement('div');
            adBlockDiv.className = 'tas-adblock-overlay';
            adBlockDiv.innerHTML =
              '<div class="player-adblock-notice" style="color: white; background-color: rgba(0, 0, 0, 0.8); position: absolute; top: 0px; left: 0px; padding: 5px;"><p></p></div>';
            adBlockDiv.style.display = 'none';
            adBlockDiv.P = adBlockDiv.querySelector('p');
            playerRootDiv.appendChild(adBlockDiv);
          }
          const placement =
            data.adPlacement === 'MIDROLL'
              ? 'Mid-roll ad'
              : data.adPlacement === 'PREROLL'
                ? 'Pre-roll ad'
                : 'Ad break';
          const bannerText =
            placement +
            (data.waitingForLive
              ? ' - Waiting for live video'
              : ' - Blocking (' + data.activeBackupPlayerType + ')');
          adBlockDiv.P.textContent !== bannerText &&
            (adBlockDiv.P.textContent = bannerText);
          if (adBlockDiv.style.display !== 'block')
            adBlockDiv.style.display = 'block';
        }
      }
      function getPlayer() {
        // react can replace the player and its media element on navigation
        if (cachedPlayer?.getHTMLVideoElement?.()?.isConnected)
          return cachedPlayer;
        function findReactNode(root, constraint) {
          if (root.stateNode && constraint(root.stateNode))
            return root.stateNode;
          for (let node = root.child; node; node = node.sibling) {
            const result = findReactNode(node, constraint);
            if (result) return result;
          }
          return null;
        }
        const rootNode = document.getElementById('root');
        const containerName =
          rootNode &&
          Object.keys(rootNode).find(
            (x) =>
              x.startsWith('__reactContainer') || x.startsWith('__reactFiber'),
          );
        const reactRootNode =
          rootNode?._reactRootContainer?._internalRoot?.current ||
          (containerName && rootNode[containerName]);
        if (!reactRootNode) return null;
        const player = findReactNode(
          reactRootNode,
          (node) => node.setPlayerActive && node.props?.mediaPlayerInstance,
        )?.props.mediaPlayerInstance;
        return (cachedPlayer =
          player?.playerInstance ||
          player ||
          findReactNode(
            reactRootNode,
            (node) =>
              node.getHTMLVideoElement &&
              node.getBufferDuration &&
              node.core?.state,
          ));
      }
      function checkPlayback(video) {
        if (!video || video.ended || (video.paused && !video.currentTime))
          return;
        const path = location.pathname;
        let time = video.currentTime;
        const bufferedEnd = () => {
          const ranges = video.buffered;
          return ranges.length ? ranges.end(ranges.length - 1) : 0;
        };
        const previousEnd = bufferedEnd();
        let checks = 0;
        function verify() {
          if (
            !video.isConnected ||
            location.pathname !== path ||
            video.ended ||
            video.seeking ||
            video.error
          )
            return;
          const current = video.currentTime;
          if (current !== time) {
            if (current < time) return;
            if (
              ++checks >= 4 &&
              (checks >= 20 ||
                current > previousEnd ||
                bufferedEnd() !== previousEnd)
            )
              return;
            time = current;
            recoveryTimer = setTimeout(verify, 2000);
            return;
          }
          if (video.paused) {
            // Twitch pauses the media element while buffering, even with playback enabled
            if (
              !video
                .closest('.video-player')
                ?.querySelector(
                  '[data-a-target="player-play-pause-button"][data-a-player-state="playing"]',
                )
            )
              return;
          } else {
            // the seekable end can be unbounded on a live MediaSource
            const ranges = video.buffered;
            for (let i = 0; i < ranges.length; i++) {
              if (ranges.end(i) <= time + 0.1) continue;
              const start = ranges.start(i);
              if (start > time && ranges.end(i) - start > 0.1) {
                video.currentTime = start + 0.05;
                return;
              }
              break;
            }
          }
          const player = getPlayer();
          if (player?.getHTMLVideoElement?.() !== video || player.isPaused())
            return;
          player.pause();
          player.play()?.catch?.(() => {});
        }
        recoveryTimer = setTimeout(verify, 2000);
      }
      async function handleWorkerFetchRequest(fetchRequest) {
        try {
          const response = await nativeFetch.call(window, fetchRequest.url, {
            ...fetchRequest.options,
            signal: AbortSignal.timeout(5e3),
          });
          return {
            id: fetchRequest.id,
            status: response.status,
            // Response rejects even an empty string for a bodyless status
            body: [204, 205, 304].includes(response.status)
              ? null
              : await response.text(),
          };
        } catch (error) {
          return {
            id: fetchRequest.id,
            error: error.message,
          };
        }
      }
      function hookFetch() {
        window.fetch = maskAsNative(function (url, init) {
          const requestUrl =
            typeof url === 'string'
              ? url
              : url instanceof URL
                ? url.href
                : url instanceof Request
                  ? url.url
                  : '';
          if (requestUrl) {
            if (requestUrl.includes('gql')) {
              // hidden front page carousel would otherwise keep downloading its stream
              init &&
                typeof init?.body === 'string' &&
                init.body.includes('PlaybackAccessToken') &&
                (init.body.includes('picture-by-picture') ||
                  (config.removeCarousel &&
                    init.body.includes('"playerType":"frontpage"'))) &&
                (init = {
                  ...init,
                  body: '',
                });
            }
          }
          return nativeFetch.call(this, url, init);
        }, 'fetch');
      }

      hookWindowWorker();
      hookFetch();
      // vods and client side ad slots request vast ads in the page, twitch answers an empty vast when it has none and the player goes on
      const nativeOpen = XMLHttpRequest.prototype.open;
      XMLHttpRequest.prototype.open = maskAsNative(function (method, url) {
        /^(?:https?:)?\/\/edge\.ads\.twitch\.tv(?::\d+)?(?:[/?#]|$)/i.test(
          String(url).trim(),
        ) &&
          (arguments[1] =
            'data:text/xml,' +
            encodeURIComponent('<VAST version="3.0"></VAST>'));
        return nativeOpen.apply(this, arguments);
      }, 'open');
      // worker only reports live playlists, so a reset player (vod, another channel) must not keep the banner of a break
      document.addEventListener(
        'emptied',
        (event) => {
          const banner = event.target
            .closest?.('.video-player')
            ?.querySelector('.tas-adblock-overlay');
          banner && (banner.style.display = 'none');
        },
        true,
      );
    })();
  const nativePause = HTMLMediaElement.prototype.pause;
  const cleanedVideos = new WeakSet();
  const clickedGates = new WeakSet();
  const gateSelector =
    '[data-a-target="content-classification-gate-overlay-start-watching-button"], [data-a-target="player-overlay-content-gate"]';
  const fragmentSelector = '.chat-line__message .text-fragment';
  const noticeSelector = '[data-test-selector="user-notice-line"]';
  const noticeTypes = new Set(config.hideUserNotices);
  const highlightSelector = [
    config.hideDropsHighlights ? '[class*="dropsHighlight"]' : '',
    config.hideGiftedSubHighlights ? '.gift-highlight-gradient-container' : '',
    config.hideHypeTrain ? '[class*="hypeTrainBanner"]' : '',
    config.hidePolls
      ? '[data-test-selector^="choice-progress__fill--"], .top-poll-community-points-contributor'
      : '',
    config.hidePredictions
      ? '[data-test-selector^="community-prediction-highlight-"], [data-test-selector^="prediction-highlight-scroll-text-"], .community-prediction-highlight-body__icon'
      : '',
    config.hidePinnedMessages ? '.pinned-chat__highlight-card' : '',
  ]
    .filter(Boolean)
    .join(', ');
  const sectionSelector =
    config.hideLiveChannels || config.hideViewersAlsoWatch
      ? '.side-nav-section'
      : '';
  const addedSelector = [
    config.removeCarousel ? 'video, source' : '',
    config.keepTabActive ? gateSelector : '',
    config.sevenTVEmotes ? fragmentSelector : '',
    noticeTypes.size ? noticeSelector : '',
    highlightSelector ? '.community-highlight' : '',
    sectionSelector,
  ]
    .filter(Boolean)
    .join(', ');
  const emoteSets = new Map();
  const doneFragments = new WeakSet();
  let globalEmotes = null;
  let emoteLogin = '';
  let emotes = null;
  let theaterRoute = '';
  function reactProps(element, matches, limit = 20) {
    const key = Object.keys(element).find((key) =>
      key.startsWith('__reactFiber$'),
    );
    for (
      let fiber = key && element[key], depth = 0;
      fiber && depth < limit;
      fiber = fiber.return, depth++
    ) {
      const props = fiber.memoizedProps;
      if (props && matches(props)) return props;
    }
  }
  function fetchJson(url, init) {
    // 7tv answers 404 for channels without an account, other failures leave emotes out until the next page load
    return fetch(url, init)
      .then((response) => {
        if (response.ok) return response.json();
        response.status !== 404 &&
          console.warn('[Twitch 7TV] HTTP ' + response.status, url);
        return null;
      })
      .catch((error) => {
        console.warn('[Twitch 7TV]', error.message, url);
        return null;
      });
  }
  function toEmoteMap(list) {
    const map = new Map();
    for (const emote of list || []) {
      const host = emote.data?.host;
      const file = host?.files?.find((file) => file.name === '1x.webp');
      file &&
        map.set(emote.name, {
          url: 'https:' + host.url + '/1x.webp',
          width: file.width,
          height: file.height,
        });
    }
    return map;
  }
  async function channelEmotes(login, fragment) {
    // chat can still show the previous channel while navigation is in progress
    const line = fragment.closest('.chat-line__message');
    let id = reactProps(
      line,
      (props) => props.channelLogin === login && props.channelID,
    )?.channelID;
    if (!id) {
      const result = await fetchJson('https://gql.twitch.tv/gql', {
        method: 'POST',
        headers: { 'Client-ID': 'kimne78kx3ncx6brgo4mv6wki5h1ko' },
        body: JSON.stringify({
          query: 'query($login: String!) { user(login: $login) { id } }',
          variables: { login },
        }),
      });
      id = result?.data?.user?.id;
    }
    if (id) return fetchJson('https://7tv.io/v3/users/twitch/' + id);
  }
  function loadEmotes(login, fragment) {
    emoteLogin = login;
    emotes = null;
    if (!emoteSets.has(login)) {
      globalEmotes ||= fetchJson('https://7tv.io/v3/emote-sets/global').then(
        (set) => toEmoteMap(set?.emotes),
      );
      emoteSets.set(
        login,
        Promise.all([globalEmotes, channelEmotes(login, fragment)]).then(
          ([global, user]) =>
            new Map([...global, ...toEmoteMap(user?.emote_set?.emotes)]),
        ),
      );
      if (emoteSets.size > 20) emoteSets.delete(emoteSets.keys().next().value);
    }
    emoteSets.get(login).then((map) => {
      if (emoteLogin !== login || emotes) return;
      emotes = map;
      map.size &&
        document
          .querySelectorAll(
            '.chat-scrollable-area__message-container ' + fragmentSelector,
          )
          .forEach(addEmotes);
    });
  }
  function addEmotes(fragment) {
    if (doneFragments.has(fragment)) return;
    const login = location.pathname
      .match(
        /^\/(?:popout\/|embed\/|moderator\/)?([a-z0-9_]{2,25})(?:\/|$)/i,
      )?.[1]
      .toLowerCase();
    if (!login) return;
    login !== emoteLogin && loadEmotes(login, fragment);
    if (!emotes) return;
    doneFragments.add(fragment);
    const parts = fragment.textContent.split(/(\s+)/);
    if (!parts.some((part) => emotes.has(part))) return;
    fragment.replaceChildren(
      ...parts.map((part) => {
        const emote = emotes.get(part);
        if (!emote) return part;
        const img = document.createElement('img');
        img.className = 'nh-emote';
        img.src = emote.url;
        img.alt = img.title = part;
        img.width = emote.width;
        img.height = emote.height;
        img.loading = 'lazy';
        return img;
      }),
    );
  }
  function noticeType(message) {
    // prop shapes first, twitch renumbers its message type enum, names follow twitchs irc msg-id
    if ('watchStreak' in message) return 'viewermilestone';
    if ('massGiftCount' in message) return 'submysterygift';
    if ('recipientLogin' in message) return 'subgift';
    if ('cumulativeMonths' in message) return 'resub';
    if ('methods' in message) return 'sub';
    return message.type === 26 ? 'raid' : '';
  }
  function hideNotice(notice) {
    const message = reactProps(
      notice,
      (props) => typeof props.message?.type === 'number',
    )?.message;
    if (!message || !noticeTypes.has(noticeType(message))) return;
    const target = notice.querySelector('.chat-line__message')
      ? notice.firstElementChild
      : notice.closest('.chat-scrollable-area__message-container > *');
    target?.setAttribute('data-nh-hidden', '');
  }
  function applyTheater(event) {
    if (event.target.tagName !== 'VIDEO') return;
    const player = event.target.closest('.persistent-player');
    if (!player) return;
    const path = location.pathname;
    if (theaterRoute === path) return;
    theaterRoute = '';
    if (
      !/^\/[a-z0-9_]{2,25}\/?$/i.test(path) ||
      /^\/(directory|search|settings|downloads|subscriptions|inventory|wallet|drops|turbo|prime|store|jobs|friends|messages|login|signup)\/?$/i.test(
        path,
      )
    )
      return;
    // Twitch ignores clicks before loadeddata and may replace the player while controls load
    function enter() {
      if (
        !player.isConnected ||
        location.pathname !== path ||
        theaterRoute === path
      )
        return true;
      const state = player.getAttribute('data-a-player-state');
      if (state !== 'theatre') {
        const button =
          state === '' && player.querySelector('button[aria-label*="alt+t" i]');
        if (!button || button.disabled) return false;
        button.click();
      }
      theaterRoute = path;
      return true;
    }
    if (enter()) return;
    const observer = new MutationObserver(() => {
      if (enter()) observer.disconnect();
    });
    observer.observe(player, {
      childList: true,
      subtree: true,
      attributeFilter: ['data-a-player-state', 'aria-label', 'disabled'],
    });
  }
  function cleanVideo(video) {
    if (!config.removeCarousel) return;
    if (video.tagName === 'SOURCE') {
      video = video.closest('video');
      if (!video) return;
      cleanedVideos.delete(video);
    }
    if (cleanedVideos.has(video) || !video.closest('[class*="carousel"]'))
      return;
    cleanedVideos.add(video);
    video.muted = true;
    // css alone leaves carousel audio and downloads running
    nativePause.call(video);
    if (video.srcObject) video.srcObject = null;
    video.removeAttribute('src');
    video.querySelectorAll('source').forEach((source) => source.remove());
    video.load();
  }
  function dismissGate(element) {
    if (!config.keepTabActive) return;
    const gate = element.closest(gateSelector);
    if (!gate) return;
    const button =
      gate.tagName === 'BUTTON'
        ? gate
        : gate.querySelector('button:not([disabled])');
    if (button && !button.disabled && !clickedGates.has(button)) {
      clickedGates.add(button);
      button.click();
    }
  }
  const observedHighlights = new WeakSet();
  function watchHighlight(highlight) {
    if (observedHighlights.has(highlight)) return;
    observedHighlights.add(highlight);
    const update = () =>
      highlight.toggleAttribute(
        'data-nh-highlight',
        !!highlight.querySelector(highlightSelector),
      );
    update();
    new MutationObserver(update).observe(highlight, {
      childList: true,
      subtree: true,
      attributeFilter: ['class', 'data-test-selector'],
    });
  }
  function markSection(section) {
    // collapsed side nav sections only differ by localized labels, react props carry the section id
    const props = reactProps(
      section,
      (props) => typeof props.section?.sectionId === 'string',
      6,
    );
    if (props) section.setAttribute('data-nh-section', props.section.sectionId);
  }
  function processMatch(match) {
    match.tagName === 'VIDEO' || match.tagName === 'SOURCE'
      ? cleanVideo(match)
      : match.classList.contains('text-fragment')
        ? addEmotes(match)
        : match.classList.contains('community-highlight')
          ? watchHighlight(match)
          : match.classList.contains('side-nav-section')
            ? markSection(match)
            : match.matches(noticeSelector)
              ? hideNotice(match)
              : dismissGate(match);
  }
  function processAddedElement(element) {
    if (element.nodeType !== 1) return;
    (element.tagName === 'BUTTON' || element.hasAttribute('data-a-target')) &&
      dismissGate(element);
    element.matches(addedSelector) && processMatch(element);
    element.firstElementChild &&
      element.querySelectorAll(addedSelector).forEach(processMatch);
  }
  function startUI() {
    // css handles later react renders without rescanning chat messages
    const rules = [];
    function hide(enabled, selectors) {
      if (enabled) rules.push(selectors + ' { display: none !important; }');
    }
    // expanded and collapsed story controls have different wrappers with their own margins
    hide(
      config.hideStories,
      '#side-nav [class*="storiesLeftNavSection"], [data-a-target="side-nav-stories"], #side-nav div:has(> button):has(> button [aria-label="Open stories"], > button [aria-label$="channels with unread Stories" i]), #side-nav div:has(> div > button > [class*="storiesLeftNavSectionCollapsedButton"]), .common-centered-column div:has(> .scrollable-area [class*="avatarHaloContainer--"])',
    );
    hide(
      config.hideRecommendedCategories,
      '.side-nav-section:has(a[href^="/directory/category/"]), .side-nav-section:has(a[href^="/directory/game/"]), [data-a-target="side-nav-games-list"], [data-a-target="side-nav-recommended-games"]',
    );
    hide(
      config.hideLiveChannels,
      '.side-nav-section[data-nh-section*="-recommended-"]',
    );
    hide(
      config.hideViewersAlsoWatch,
      '.side-nav-section[data-nh-section*="-similar-"]',
    );
    hide(
      config.removeCarousel,
      '[class*="carousel"]:has(video), [data-a-target="front-page-carousel"]',
    );
    hide(
      config.hidePromoButtons,
      '.top-nav div:has(> div > button[data-a-target="top-nav-get-bits-button"]), div:is([data-target="channel-header-right"] > *):has(button[data-a-target="top-nav-get-bits-button"]), button[data-a-target="top-nav-get-bits-button"], .top-nav__prime, [data-a-target="prime-offers-icon"], .prime-offers__pill, button:has(path[d^="m13 8-5.349"])',
    );
    hide(
      config.hideExtensionBanner,
      '[data-test-selector="extension-disclaimer"]',
    );
    hide(
      config.hideWhispers,
      '[data-a-target="whisper-box-button"], [data-a-target="whispers-button"], .top-nav [aria-label="Whispers"], .top-nav [aria-label="Flüstern"]',
    );
    const notifications =
      '[data-a-target="notifications-button"], [data-a-target="activity-feed-button"], .top-nav :is(button, [role="button"]):is([aria-label*="Notifications" i], [aria-label*="Benachrichtigungen" i], [title="Notifications"], [title="Benachrichtigungen"])';
    hide(
      config.hideNotifications,
      notifications +
        ', .top-nav div:has(> :is(' +
        notifications +
        '):only-child), .top-nav [data-test-selector="onsite-notifications__badge"]',
    );
    hide(
      config.hideShareButton,
      '[data-a-target="share-button"], div:has(> button[data-a-target="share-button"]:only-child)',
    );
    hide(
      config.hideMoreOptions,
      '.channel-info-content [data-a-target="report-button-more-button"], .channel-info-content [data-a-target="share-button"] ~ button',
    );
    hide(
      config.hideShareButton && config.hideMoreOptions,
      '.channel-info-content div:has(> [data-a-target="share-button"] + button)',
    );
    hide(
      config.hideAboutPanel,
      '.channel-info-content div:has(> div > #live-channel-about-panel)',
    );
    hide(
      config.hideTags,
      '.channel-info-content div:has(> div > div > a.tw-tag)',
    );
    hide(
      config.hideHypeTrain,
      '.sticky-community-highlight:has([aria-controls="hype-train-expanded-view"], #hype-train-expanded-view), #hype-train-expanded-view',
    );
    hide(
      config.hideSubscribe,
      '[data-a-target="subscribe-button"], [data-a-target="subscribe-button-dropdown"]',
    );
    const giftWrapper =
      '[data-target="channel-header-right"] div:has(> div:only-child > div:only-child > button[data-a-target="gift-button"])';
    hide(
      config.hideGiftSub,
      '[data-a-target="gift-button"], [data-a-target="gift-sub-button"], ' +
        giftWrapper,
    );
    if (config.hideSubscribe)
      rules.push(giftWrapper + ' { margin-right: 0 !important; }');
    hide(
      config.hideSubscribe && config.hideGiftSub,
      'div:is([data-target="channel-header-right"] > *):has([data-a-target="subscribe-button"]):has([data-a-target="gift-button"])',
    );
    // outer goals wrapper keeps a bottom margin when only its content is hidden
    hide(
      config.hideGoals,
      '.about-section__actions, div:is(.about-section > *):has(> .about-section__actions)',
    );
    hide(config.hideChannelPanels, '.channel-panels');
    // first chat child wraps the leaderboard and its navigation arrows, anchoring on any child rescanned the whole chat on every message
    hide(
      config.hideLeaderboard,
      '.chat-room__content > div:first-child:has([data-testid^="leaderboard-"], [class*="bitsLeaderboard"], button[aria-label="Next leaderboard set"], button[aria-label="Previous leaderboard set"]), [data-test-selector="channel-leaderboard-container"], .channel-leaderboard',
    );
    // backlog card sits beside the stack and would stay as an empty box once every highlight is hidden
    hide(
      highlightSelector,
      '.community-highlight-stack__card:has(.community-highlight[data-nh-highlight]):not(:has(.community-highlight:not([data-nh-highlight]))), .sticky-community-highlight:has(' +
        highlightSelector +
        '), .tw-transition:has(> div > .community-highlight-stack__backlog-card):not(:has(~ .scrollable-area .community-highlight:not([data-nh-highlight])))',
    );
    hide(
      config.hidePowerUpsAndRewards,
      '.chat-input__buttons-container .community-points-summary, .chat-input__textarea div:has(> div > button[data-a-target="bits-button"])',
    );
    hide(
      noticeTypes.size,
      '.chat-scrollable-area__message-container [data-nh-hidden]',
    );
    hide(
      config.hidePromoted,
      'div:is(.tw-tower > *):has(a[data-a-target="tw-box-art-card-link"][href^="/directory/event/"]), .side-nav .tw-transition:has(a[class*="side-nav-card__link--promoted"])',
    );
    hide(
      config.hideChannelSkins,
      'html [data-test-selector^="channel-skins-"], div:has(> .channel-skins-banner__interactive, > .channel-skins-ribbon__container), html .channel-skins-overlay__background, html .channel-skins-overlay__interactive',
    );
    hide(
      config.hideWatchStreaks,
      '.side-nav div[role="group"]:has(a[class*="saveYourStreakSideNavRow"]), div:is(.rewards-list > *):has([class*="watchStreakMilestone"]), [class*="watchStreakFooter--"]',
    );
    hide(
      config.hideCelebrations,
      'html .celebration__overlay, html .confetti-layer, html .confetti-curtain',
    );
    hide(
      config.blockAds,
      'html :is([data-a-target="frontpage-headliner-layout"], [data-a-target="browse-banner-ad-slot"], [data-a-target="directory-banner-ad-slot"], [data-a-target="search-banner-ad-slot"], [data-test-selector="sda-wrapper"], [data-test-selector="shoppable-sda-wrapper"], .stream-display-ad__wrapper_left-third, .stream-display-ad__iframe_pushdown)',
    );
    // display ads still shrink the video beside the hidden ad through these classes and inline sizes on its container
    if (config.blockAds)
      rules.push(
        '.video-player--stream-display-ad_squeezeback, .video-player--stream-display-ad_lower-third, .video-player--stream-display-ad_left-third, .video-player--stream-display-ad_vertical-video { position: static !important; width: 100% !important; height: 100% !important; transform: none !important; }',
      );
    if (config.sevenTVEmotes)
      rules.push('.nh-emote { vertical-align: middle; margin: -.5rem 0; }');
    if (config.compactChat)
      rules.push(
        '.chat-line__message { padding-top: .1rem !important; padding-bottom: .1rem !important; line-height: 1.4 !important; } .chat-line__message .chat-badge { margin: 0 .2rem 0 0 !important; }',
      );
    if (rules.length) {
      const style = document.createElement('style');
      style.textContent = rules.join('\n');
      (document.head || document.documentElement).appendChild(style);
    }
    if (!addedSelector) return;
    processAddedElement(document.documentElement);
    new MutationObserver((mutations) => {
      for (const mutation of mutations)
        if (mutation.type === 'attributes')
          if (
            mutation.attributeName === 'src' &&
            (mutation.target.tagName === 'VIDEO' ||
              mutation.target.tagName === 'SOURCE') &&
            mutation.target.hasAttribute('src')
          ) {
            cleanedVideos.delete(mutation.target);
            cleanVideo(mutation.target);
          } else
            mutation.attributeName === 'disabled' &&
              dismissGate(mutation.target);
        else {
          if (
            highlightSelector &&
            mutation.target.classList?.contains('community-highlight')
          )
            watchHighlight(mutation.target);
          for (const node of mutation.addedNodes) processAddedElement(node);
        }
    }).observe(document.documentElement, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: [
        ...(config.keepTabActive ? ['disabled'] : []),
        ...(config.removeCarousel ? ['src'] : []),
      ],
    });
  }
  if (config.theatreMode)
    document.addEventListener('loadeddata', applyTheater, true);
  if (document.documentElement) startUI();
  else {
    const observer = new MutationObserver(() => {
      if (document.documentElement) {
        observer.disconnect();
        startUI();
      }
    });
    observer.observe(document, {
      childList: true,
    });
  }
  // worker media sources bypass src mutations and can restart the carousel
  if (config.removeCarousel)
    for (const type of ['loadstart', 'play'])
      document.addEventListener(
        type,
        (event) => {
          const video = event.target;
          if (video.tagName === 'VIDEO' && (video.srcObject || !video.paused)) {
            cleanedVideos.delete(video);
            cleanVideo(video);
          }
        },
        true,
      );
  if (config.keepTabActive) {
    // spoof visibility instead of overriding pause so normal user controls keep working
    for (const [property, value] of [
      ['hidden', false],
      ['webkitHidden', false],
      ['visibilityState', 'visible'],
    ])
      try {
        Object.defineProperty(Document.prototype, property, {
          configurable: true,
          get: () => value,
        });
      } catch {}
    try {
      Object.defineProperty(Document.prototype, 'hasFocus', {
        configurable: true,
        value: () => true,
      });
    } catch {}
    for (const type of ['visibilitychange', 'webkitvisibilitychange'])
      document.addEventListener(
        type,
        (event) => event.stopImmediatePropagation(),
        true,
      );
    window.addEventListener(
      'blur',
      (event) => {
        event.target === window && event.stopImmediatePropagation();
      },
      true,
    );
  }
})();
