# Meme Gen

A meme maker that runs entirely in the browser. Upload your own images, drop them into a template (including the "Pass the ___ down" layout), edit the text and arrows, and download a PNG.

**Live site:** https://masstarvt.github.io/meme-gen/

- Upload, drag in, or paste images. They are stored in your browser only and never leave your device.
- Move, resize and rotate anything on the canvas. Images can be cropped to a circle.
- Sixteen templates with preview thumbnails (pass it down, top and bottom caption, yes / no, four levels, before / after, who would win, starter pack, poster, quote card, breaking news, tier list and more). Templates give you empty slots: click one of your images to fill the next slot.
- Animated GIF, WebP and APNG uploads keep playing, and a Download GIF button exports the result animated (up to 640px and 10 seconds).
- The "Pass the ___ down" template reproduces the original meme's animation: the picture glides to the fish, pauses, slides off the bottom-left and re-enters from the top, so stacked copies pass it along. Any image or text layer can use the same motion. The fish is built in, so the template only needs your picture.
- Any image, text or box can be animated (spin, shake, bounce, pulse, zoom, orbit, scroll across, drop in and more), and there are animated templates built on them: Intensifies, Spinning, Deal with it, Dramatic zoom, Vibing, Orbit, Parade, Bouncing logo and News ticker.
- Undo/redo, layer ordering, several canvas sizes, copy to clipboard.

No build step: it is plain HTML, CSS and JavaScript. To run it locally, serve the folder with any static server, for example `python -m http.server`.

Made by MasstarVT.
