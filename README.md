# zotor

zotor finds the image links in your Markdown files and rewrites them in bulk, for jobs like moving images to a CDN or turning relative paths into absolute URLs.

## Before and after

Given `sample.md`, asking for two changes at once previews like this:

```console
$ node mdimg.mjs --replace http://old.example.com/=https://cdn.example.com/ \
    --base https://cdn.example.com/docs sample.md
```

```text
sample.md:3: img/flow.png -> https://cdn.example.com/docs/img/flow.png
sample.md:5: ./img/photo.jpg -> https://cdn.example.com/docs/img/photo.jpg
sample.md:12: http://old.example.com/assets/logo.svg -> https://cdn.example.com/assets/logo.svg
3 link(s) would change; add --write to apply
```

And what it deliberately leaves alone in that file: an ordinary `[link](img/flow.png)`, an image written inside backticks, and one inside a fenced block.

Run it with neither `--replace` nor `--base` to get an inventory:

```console
$ node mdimg.mjs sample.md
sample.md:3: img/flow.png
sample.md:5: ./img/photo.jpg
sample.md:12: http://old.example.com/assets/logo.svg
```

## Which syntax counts as an image

1. Inline: `![alt](url)` and `![alt](url "title")`, including `<url with spaces>`.
2. Reference style: the `[id]: url` definition, but only when some `![...][id]` or `![id]` uses it. Definitions used only by text links are not touched.
3. Raw HTML: the `src` of an `<img>` tag.

## Rewrite rules

`--replace OLD=NEW` is a prefix match on the URL, not a regular expression. Give it several times; the first prefix that matches wins.

`--base URL` is applied afterwards, and only to relative paths. Anything with a scheme (`https:`, `data:`), a protocol-relative `//host`, a root-relative `/path` or a bare `#anchor` stays as it was. A leading `./` is dropped when joining. Paths containing `../` are appended literally and not resolved.

Alt text, titles and everything outside the URL are preserved byte for byte.

## Writing changes

Nothing on disk changes without `--write`. With it, only files that actually differ are saved, in place and without a backup, so commit first. Pass as many files as you like; let the shell expand `docs/*.md`.

## Not handled

This is pattern matching, not a full Markdown parser. Indented (four space) code blocks are treated as prose, so image syntax inside them would be rewritten. Also missed: links split over two lines, `srcset` attributes, unquoted HTML `src` values, and images whose alt text contains its own `[brackets]`.

Needs Node 20 or newer. A file that cannot be read stops the run with exit status 1.

## A typical migration

First list what you have and check nothing surprising is in there. Then preview with `--replace`, pointing the old host at the new one, and read the changed lines. When they look right, repeat the same command with `--write`, run it once more to confirm it reports `0 link(s) would change`, and review the `git diff`. Note that a second run with an absolute or root-relative `--base` is safe too, because such URLs are never prefixed again.
