# Meme Gen

A meme maker that runs entirely in the browser. Upload your own images, drop them into a template (including the "Pass the ___ down" layout), edit the text and arrows, and download a PNG.

**Live site:** https://masstarvt.github.io/meme-gen/

- Upload, drag in, or paste images. They are stored in your browser only and never leave your device.
- Move, resize and rotate anything on the canvas. Images can be cropped to a circle.
- Templates give you empty slots: click one of your images to fill the next slot.
- Animated GIF, WebP and APNG uploads keep playing, and a Download GIF button exports the result animated (up to 640px and 10 seconds).
- Any image or text can "follow the arrows", so the profile picture slides down the arrows like the original meme. The fish is built in, so the "Pass the ___ down" template only needs your picture.
- Undo/redo, layer ordering, several canvas sizes, copy to clipboard.

No build step: it is plain HTML, CSS and JavaScript. To run it locally, serve the folder with any static server, for example `python -m http.server`.

Made by MasstarVT.
