## Twitch

### blockAds

Filters video ads and their prefetch requests. 

During a break the player uses a backup with live content when available, when Twitch announces the return to live video, the player can start prefetching it.

"Waiting for live video" means none of the checked sources had new live content, playback can then also pause when the buffer runs out.

### keepTabActive

Keeps playback running in background tabs/minimized windows.

### preferredQuality

Quality group the player starts with, names (fallback to auto):

| Value | Quality |
|---|---|
| `1080p60` | 1080p at 60 fps |
| `720p60` | 720p at 60 fps |
| `720p30` | 720p at 30 fps |
| `480p30` | 480p |
| `360p30` | 360p |
| `160p30` | 160p |
| `''` | Default |

### theatreMode

Opens channel pages in theatre mode once per channel.

### topNav

![](assets/twitch/topNav.png?raw=true)

### sideNav

#### hideStories

Stories row (that icon and stories), also the stories row at the top of the '*Following*' page:

![](assets/twitch/hideStories.png?raw=true)
![](assets/twitch/hideStoriesFollowing.png?raw=true)

#### hideRecommendedCategories

![](assets/twitch/hideRecommendedCategories.png?raw=true)

### removeCarousel

![](assets/twitch/removeCarousel.png?raw=true)

### hidePromoted

Promoted event cards in directories & promoted channels in the side nav.

### channelPage

![](assets/twitch/channelPage.png?raw=true)

#### hideGoals

![](assets/twitch/hideGoals.png?raw=true)

#### hideChannelSkins

Sponsored "channel skins" = banners above chat, ribbons below the player & artwork over the player.

#### hideCelebrations

Celebration and confetti effects over the player/chat.

### chat

![](assets/twitch/chat.png?raw=true)

When several highlights are shown above chat (drops, gifted subs, hype train, polls, predictions, pinned messages), Twitch stacks them into one card that is shown, which is only hidden when every highlight in it is hidden.

#### hidePowerUpsAndRewards

![](assets/twitch/hidePowerUpsAndRewards.png?raw=true)

#### hideWatchStreaks

"Save your streak" side nav row, the watch streak reward in the channel points menu & streak indicators.

#### hideUserNotices

Event messages in chat (values are Twitchs own event names):

| Value | Message |
|---|---|
| `sub` | New subscription |
| `resub` | Resubscription (message the viewer wrote stays visible) |
| `subgift` | Gifted sub to one viewer |
| `submysterygift` | Gift bomb, subs gifted to the community |
| `raid` | Raid |
| `viewermilestone` | Watch streak milestone (message the viewer wrote stays visible) |

![](assets/twitch/hideUserNotices.png?raw=true)

### sevenTVEmotes

Shows [7TV](https://7tv.app) & and channel emotes in chat.

### compactChat

Less padding between chat messages.
