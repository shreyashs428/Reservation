# Farmhouse photos

Photos you put in this folder appear on the website's **Photos** page.
Until there are photos here, that page shows a "Photos are coming soon" message.

## Adding photos

1. Copy your photo files into this folder (`backend/photos/`).
   - Accepted types: `.jpg`, `.jpeg`, `.png`, `.webp`, `.avif`
   - Other files (like this README) are ignored.
   - Files whose names start with a dot are ignored.
2. Open the Photos page and refresh. That's it.

You do **not** need to restart the server. The folder is checked every time
someone opens the Photos page, so new, renamed or deleted photos show up
straight away.

Tips:

- Use only photos you took or have permission to use.
- Photos straight from a phone are fine, but resizing them to about
  2000 pixels on the long side keeps the page fast.
- A descriptive file name helps: `front-verandah.jpg` is shown to screen
  readers as "Front verandah". Camera names like `IMG_1234.jpg` become
  "Farmhouse photo 1".
- Photos appear in alphabetical order of file name unless you set an order
  (see below). Starting names with numbers, like `01-gate.jpg`,
  `02-verandah.jpg`, is an easy way to control the order without captions.

## Captions and order (optional)

Create a file called `captions.json` in this folder. For each photo, use its
exact file name (same capitals) and add any of these:

- `caption`: a short line shown under the photo
- `alt`: a description for people using screen readers
- `order`: a number; lower numbers come first. Photos without an order come
  after the numbered ones, alphabetically.

Example:

```json
{
  "gate.jpg": { "caption": "The main gate", "alt": "Iron gate set in the compound wall", "order": 1 },
  "verandah.jpg": { "caption": "Evening on the verandah", "order": 2 },
  "IMG_2041.jpg": { "caption": "View from the terrace" }
}
```

You can also give just a caption: `"gate.jpg": "The main gate"`.

If `captions.json` has a typing mistake (for example a missing comma), the
photos still show, just without captions, and the server log mentions the
problem. Tools like https://jsonlint.com can spot the mistake.

## Using a different folder

Set the environment variable `PHOTOS_DIR` to another folder's path if you
would rather keep the photos elsewhere (for example on a mounted disk).

## Deploying with Docker

The Docker image copies this folder when it is built, so add your photos
before building, or point `PHOTOS_DIR` at a mounted volume to add them
later without rebuilding.
