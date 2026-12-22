# T3 OpenBot frontend

A custom frontend for T3 Code Desktop that shows your OpenBot agents above the thread list and opens their chats in T3 Code's own style.

This repo holds only the custom code. `setup.mjs` downloads [T3 Code](https://github.com/pingdotgg/t3code) and [OpenBot](https://github.com/openbot-hub/openbot) at pinned versions.

## What you can do

- **See your bots as tiles**, like pinned tabs in Arc. They fill the sidebar at any width, and names under them are optional.
- **Pick which bots and channels show up.** Both settings are behind the sliders button next to "OpenBot".
- **Mention T3 Code threads in a bot chat.** Type `@` and pick a thread from any machine connected to T3 Code. The bot gets a link to it, and thread links in chats open the thread. To read a linked thread, the bot needs T3 Code's tools and access to that machine.
- **Create OpenBot agents** without leaving T3 Code.

![Bots as tiles, and picking a T3 Code thread in a bot chat (sample data)](docs/tiles.png)

To update, pull this repo, delete the old `t3code` folder, run `node setup.mjs` again and choose **View → Reload** in T3 Code.

## Two looks

The frontend is built on stock T3 Code and works with any theme. The compact look is optional.

**Default T3 Code** (sample data). Nothing extra to install.

**Compact Sidebar**, a minimal theme. It shortens thread rows and hides rarely used sidebar buttons and the conversation minimap.

![OpenBot agents in T3 Code with the Compact Sidebar theme](docs/screenshot.png)

To use it, open **Settings → Appearance** in T3 Code, choose **Add theme** and pick `themes/t3-code-compact-sidebar.json`. Switch back to a built-in theme there at any time.

## Set up

Needs macOS or Linux (systemd), git, Node, pnpm and bun.

```sh
node setup.mjs
node t3code/scripts/install-openbot-proxy-agent.mjs
```

The second command starts the local connector to OpenBot, now and at every login. Add `--uninstall` to remove it.

Then in T3 Code Desktop choose **View → Use Custom Frontend…** and pick `t3code/apps/web/dist`.

## What is where

- `overlay/`: files added to T3 Code
  - `apps/web/src/openbot/`: sidebar, chat, composer, sign-in
  - `openbot-embed/`: connection to OpenBot, built against OpenBot's source
  - `scripts/`: connector and build scripts
  - `docs/t3-openbot/`: architecture and plan
- `t3code.patch`: small edits to T3 Code's own files
- `themes/`: the optional Compact Sidebar theme
- `versions.json`: the T3 Code commit it is built on. OpenBot's tag is set in `overlay/scripts/build-openbot-embed.mjs`.

## Save changes

Edit and commit in the T3 Code checkout, then copy the result back here:

```sh
node export.mjs path/to/checkout
```

T3 Code is MIT licensed. OpenBot is under the PolyForm Noncommercial License.

Compact Sidebar theme by [Wojciech Sacewicz](https://github.com/wojciechsacewicz).
