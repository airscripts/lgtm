# Browser Extension

A button at the comment field of a pull request on GitHub, and in the review dialog, puts in a random meaning of LGTM as a short sentence, with a link to its page. Another click replaces that sentence. What you wrote stays, and nothing is sent until you press GitHub's own button.

The small window of the extension chooses a category and a rarity. The odds are the ones of the site.

## Build

```sh
pnpm build:extension
```

This writes `extension/dist/lgtm-extension-<version>.zip`, one package for Chrome, Edge, and Firefox, and the same files in `extension/dist/unpacked`. The same source always gives the same bytes. The package holds the files of `extension/src` as they are, and `data.js`, which is made from `data/lgtm.json`.

To try it:

- **Chrome and Edge:** open `chrome://extensions` or `edge://extensions`, turn on the developer mode, and load `extension/dist/unpacked`.
- **Firefox:** open `about:debugging#/runtime/this-firefox`, and load the zip file as a temporary add-on.

## What Differs Between The Browsers

- **Firefox** needs an ID of its own and a statement about data in the manifest (`browser_specific_settings`). Chrome does not read this part. The statement exists since Firefox 140, which is therefore the oldest version.
- **Firefox** shows the access to `github.com` when somebody installs the extension, and lets them take it back later. The button is then gone from every page that is loaded after that.
- **Chrome** wants its icons as PNG files.
- **Chrome** calls the interface `chrome`, and only newer versions know `browser` as well. The code takes the one that is there.
- **Edge** takes the package of Chrome as it is.

## Permissions

| Permission   | Reason                                                        |
| :----------- | :------------------------------------------------------------ |
| `github.com` | To find the comment field and put the button below it         |
| `storage`    | To remember the category and the rarity, only on the computer |

The content script is loaded on all pages of `github.com`, because GitHub goes from one page to the next without loading a new one. It does nothing outside of pull requests.

## Privacy

LGTM collects nothing. It sends no data to anybody and makes no requests. All meanings are inside the extension. The category and the rarity that you choose are kept in your browser, and they go when you remove the extension. On a pull request, it reads the comment field when you press its button, only to find the meaning that it put there. The text never leaves the page.

The link in a comment leads to `lgtm.airscript.it`. It is opened only by somebody who clicks it.

## Limits

- GitHub changes its pages without notice. The extension looks for the comment field by names, roles, and one ID. When it does not find it, the button is missing, and nothing else changes. All of this is in `src/page.js`.
- Comments on a line of code and answers in a thread have no button.
- It works on `github.com`, and not on a GitHub Enterprise server.
- It is not offered for Firefox on Android.

## Publish

Raise `version` in `src/manifest.json` for each package, because the stores take a version only once. Then build, and send the zip file to each store:

### Chrome Web Store

1. Register at the [developer dashboard](https://chrome.google.com/webstore/devconsole). It costs a fee, once.
2. Upload the zip file as a new item.
3. Fill in the listing. It needs at least one screenshot of 1280 x 800 pixels, and the icon that is in the package.
4. In the privacy tab, state the single purpose ("Puts a random meaning of LGTM into a review on GitHub"), the reasons for the permissions above, no remote code, and no data collected. Link to the privacy section of this page.
5. Submit it for review.

### Microsoft Edge Add-Ons

1. Register for the Edge program at the [Partner Center](https://partner.microsoft.com/dashboard/microsoftedge/public/login).
2. Create a new extension, and upload the same zip file.
3. Fill in the listing. It needs a description of at least 250 characters and a logo, best of 300 x 300 pixels.
4. Give the same answers about privacy as for Chrome.
5. Publish it. The check can take up to seven business days.

### Firefox Add-Ons

1. Sign in to the [developer hub](https://addons.mozilla.org/developers/) with a Mozilla account.
2. Submit the same zip file, to be listed on the site.
3. When asked for source code, say yes, because `data.js` is made by a tool. Send the source of the release, with `pnpm install` and `pnpm build:extension` as the steps.
4. Fill in the listing, with a license.

The ID `lgtm@airscript.it` in the manifest belongs to the extension for good once it is there.
