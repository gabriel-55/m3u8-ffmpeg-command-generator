# M3U8 FFmpeg Command Generator

A Chrome extension that finds M3U8 URLs in DPlayer configuration on the current page, shows available videos, and copies FFmpeg MP4 download commands for selected items.

## Install for development

1. Open `chrome://extensions` in Chrome.
2. Enable **Developer mode**.
3. Choose **Load unpacked** and select this directory.
4. Open a page with DPlayer video embeds, then open the extension.

The extension reads each `.dplayer` element's `config` attribute and extracts M3U8 URLs from its `video` object. Commands use stream copy, use `display_title` (or `video_title`) as the MP4 title, and pass through every `data-*` value as an FFmpeg metadata field. The URL and metadata arguments are shell-quoted for a POSIX shell; run the copied command in a shell where FFmpeg is installed. The popup previews the metadata arguments that will be written for each stream.
