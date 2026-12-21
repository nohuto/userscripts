## YouTube

### blockAds

Removes video ads (pre/mid-rolls, companion & overlay ads) from the player data before the player sees them, hides sponsored cards in feeds, search & on watch pages, merch/product shelves, the "Includes paid promotion" label and the download buttons (they only work with *Premium*).

### theaterMode

Opens desktop watch pages in theater mode (once per video).

### preferredQuality

Sets the video quality once per video, if a video doesn't have the chosen height, the lower (available) one is used.

| Value | Quality |
|---|---|
| `4320` | 8K |
| `2160` | 4K |
| `1440` | 1440p |
| `1080` | 1080p |
| `720` | 720p |
| `480` / `360` / `240` / `144` | SD |
| `0` | YouTube default |

### sponsorBlock

Skips segments submitted to [SponsorBlock](https://sponsor.ajay.app), which are shown in the top left in the player.

![](assets/youtube/sponsorBlock.png?raw=true)

#### sponsorCategories

Segment categories to skip:

| Category | Segment |
|---|---|
| `sponsor` | Paid promotion, paid referrals, direct ads |
| `selfpromo` | Unpaid/self promotion |
| `interaction` | Reminders to like, subscribe or follow |
| `intro` | Intermission/intro animation without actual content |
| `outro` | End cards & credits |
| `preview` | Previews/recaps of whats coming up or what happened before |
| `hook` | Narrated teasers for the upcoming video, greetings, goodbyes |
| `filler` | Notes/jokes not needed to understand the main content |
| `music_offtopic` | Non music parts of music videos |
| `poi_highlight` | Shows a "Highlight at x:xx (jump)" notice that jumps to the part most people look for (not skipped) |

`[]` disables skipping.

#### sponsorMinVotes

Minimum votes a segment needs, negative values can be used to skip segments that got downvoted, `-2` skips everything except actually rejected segments.

#### sponsorNotifications

Shows "Skippable segments found", "Skipped ... segment" and highlight notices in the top left of the player.

#### sponsorHashing

`true` only sends the first 4 characters of the video IDs SHA-256 hash, so the server doesn't learn which video you watch, `false` sends the video id (also used for DeArrow lookups).

#### sponsorServer

API host without `https://` or a path, `sponsor.ajay.app` is the official SponsorBlock & DeArrow API (thumbnail images come from `dearrow-thumb.ajay.app`).

### deArrow

Replaces clickbait titles & thumbnails on video cards with community submissions from [DeArrow](https://dearrow.ajay.app).

![](assets/youtube/deArrow-before.png?raw=true)

![](assets/youtube/deArrow-after.png?raw=true)

#### replaceTitles

Replaces the title with suggested ones from the community.

#### replaceThumbnails

Uses the community thumbnail (frame picked from the video).

### filterVideos

#### hidePaidVideos

Videos you've to pay for, members only videos (YT uses the same badge for "Members first" early access, so those are hidden too) and movies/videos you've to buy/rent.

![](assets/youtube/hideMembersOnly.png?raw=true)

![](assets/youtube/hideBuyOrRent.png?raw=true)

#### filterTitles

Hides videos that have a matching title, each entry is a case insensitive [regular expression](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Regular_expressions), e.g. `['giveaway', 'reaction', '\\bpodcast\\b']`.

#### filterChannels

Hides videos from channels, by name or @handle, case insensitive, e.g. `['Channel', '@handle']`.

#### filterMinDuration

Hides videos shorter than the amount many seconds, e.g. `600` for 10 minutes, `0` turns it off.

### blockShorts

Hides 'Shorts' shelves, cards, tabs, sidebar entries, and redirects `/shorts/` pages to the home page.

![](assets/youtube/blockShorts.png?raw=true)

### masthead (top bar)

![](assets/youtube/masthead.png?raw=true)

### guide

The sidebar (YouTube calls it the "guide").

When YT groups links under "More":

- `hideExplore` hides discovery links
- `hideMoreFromYouTube` hides YouTube products

![](assets/youtube/guide.png?raw=true)

#### hideMemberships

Hides "More > Memberships".

### feeds

#### hideFilterChips

Filter bars like "All / Shorts / Videos" or "Latest / Popular / Oldest":

![](assets/youtube/hideFilterChips.png?raw=true)

#### hideSearchShelves

Recommendation shelves inside search results ("Latest from ...", "People also watched", "For you", related searches).

#### hideMostRelevant

![](assets/youtube/hideMostRelevant.png?raw=true)

#### hideThumbnails

All video thumbnails, titles and metadata take the full width.

### watchPage

#### hideJoin

![](assets/youtube/hideJoin.png?raw=true)

#### hideSuperThanks

The "Thanks" donation button below videos that enabled *Super Thanks*.

#### hideComments

Block below the video metadata:

![](assets/youtube/hideComments.png?raw=true)

#### hideDescription

The description box with views and upload date:

![](assets/youtube/hideDescription.png?raw=true)

#### hideRelatedVideos

The recommended videos next to or below the player. Live chat, playlists and open panels stay, otherwise the column is removed.

![](assets/youtube/hideRelatedVideos.png?raw=true)

### gridItemsPerRow

Most videos per row in video grids (home, subscriptions, channel pages), `0` keeps YT default.

![](assets/youtube/gridItemsPerRow-before.png?raw=true)

![](assets/youtube/gridItemsPerRow-after.png?raw=true)

### disableInlinePlayback

Turns off the "Inline playback" setting, so hovering a thumbnail never starts a preview & thumbnails don't animate.

### disableAnimations

Useful for browsers where you can enable reduced motion directly (e.g. Mullvad), it removes CSS animations and transitions across the site (sidebar, menus, search results,player controls, it also hides the animated ambient background behind the player.

This causes a few (I measured 5-10) ms worse page loads.
