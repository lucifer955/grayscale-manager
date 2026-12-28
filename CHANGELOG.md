# Changelog

## 2.2.0
- Gray sites scroll faster. Pictures and controls are now grayed one by one, and the page's own colours are changed to gray once, instead of through a layer over the page. A few spots can keep their colour.
- Added a Gray the whole page setting for sites where some colour is left. Turning it off waits 30 seconds.
- Dim bright pages no longer slows down scrolling. It leaves open dialogs and fullscreen videos as they are.
- Fixed Blur pictures doing nothing on sites with Dark page on.
- Split the code into smaller files under `src/` and added tests.

## 2.1.1
- Gray pages scroll faster. The colour is now removed by a light layer over the page instead of a filter on all of it.
- The check for pages that are already dark now runs only on sites that use Dark page or Dim bright pages, and less often on busy pages.

## 2.1.0
- Added a welcome page that opens once after install, to pick the first sites and see them turn gray.

## 2.0.0
- Sites on the list are now always gray. The on/off switch and the timer that brought colour back are gone; a timer still running during the update becomes a focus lock.
- Added colour breaks with a reason, a 10 second wait and a daily allowance.
- Added focus lock with a slow emergency unlock. It also covers the settings page, which the old timer did not.
- Added Dark page for each site, with dimmer pictures, and an optional Dim bright pages setting.
- Added time and visit tracking, stored only in the browser for 7 days.
- Added a pause screen from the fifth visit of the day.
- Removing a site, lowering How gray or loosening the colour break rules now waits 30 seconds.
- Added gray strength: Soft, Half, Most or Full.
- Blur now applies to pictures and videos only, so text stays readable.
- New popup, settings page and icon. The toolbar icon shows gray, colour break or locked.
- Fixed rules like `youtube.com/shorts` not updating when moving around inside a site.
- Fixed path rules matching other sites whose address ends the same way.

## 1.2.0
- Extended timer presets to support up to 24 hours (added 1h, 3h, 6h, 12h, 24h buttons).
- Updated timer duration input to accept up to 1440 minutes (24 hours) for custom durations.
- Enhanced countdown display to show hours in "Xh Ym Zs" format for long timers.
- Added optional blur effect as a distraction intensifier, selectable per session via popup.
- Added blur intensity slider (0-5px) to customize blur strength.
- Added global blur settings in options page with default intensity control.
- Blur settings persist and sync across popup and options pages.

## 1.1.0
- Added timed enable feature with preset buttons (5, 15, 30 minutes) and custom duration input.
- Implemented countdown timer display showing time remaining until auto-disable.
- Remove buttons are now hidden when timer is active to prevent accidental disabling during distraction-free mode.
- Improved popup UI with dedicated timer panel and better visual organization.
- Enhanced timer management with ability to disable toggle/remove controls during active timer.
- Fixed Firefox AMO validation by switching the main manifest to Firefox-compatible MV2 background scripts.
- Created debug manifest (MV2) for local Firefox testing without service worker errors.

## 1.0.1
- Improved performance by applying the grayscale filter at the root `html` level instead of targeting every element.
- Added a toolbar popup for quicker site selection and easier site entry management.
- Fixed Firefox AMO manifest validation by updating `browser_specific_settings` and data collection consent.

## 1.0.0
- Initial release with named site entries and per-site grayscale behavior.
