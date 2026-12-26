# Contributing to Center Stage

Thanks for helping people get braver at public speaking. Bug reports, ideas and pull requests are all welcome.

## Run it locally

```bash
git clone https://github.com/jelu027/center-stage.git
cd center-stage
python -m http.server 8000
```

Open http://localhost:8000 in Chrome or Edge. There's no build step: edit a file and reload.

Handy addresses while developing:

- `#view-4` skips the setup and opens the theatre with 100 people watching you (`#view-1` to `#view-4`).
- `#prep`, `#hud` and `#report` open the "Before you go on" card, the live stats and a sample report, for working on their design.
- `#debug` shows console messages on screen. You can combine them: `#view-2&debug`.

## Where things live

| Folder         | What's in it                                                                 |
| -------------- | ---------------------------------------------------------------------------- |
| `js/engine/`   | Renderer, camera, materials and geometry helpers                             |
| `js/theatre/`  | The hall, seats, lectern and mic, and the lights                             |
| `js/people/`   | Loading avatars and animations, aiming heads and eyes, one person, the crowd |
| `js/audio/`    | The audio graph, crowd sounds, microphone, PA voice effect, speech-to-text   |
| `js/session/`  | The talk flow, the audience director, metrics and saved progress             |
| `js/ui/`       | DOM helpers, the setup console and card, live stats and the report           |
| `js/config.js` | Talk topics and crowd moods: the easiest place to start                      |

## Formatting

The project uses [Prettier](https://prettier.io) for JavaScript, CSS, HTML, JSON and Markdown, and [Black](https://black.readthedocs.io) for Python. Before opening a pull request:

```bash
npm install          # once, installs Prettier
pip install black    # once
npm run format       # formats everything
npm run check        # what CI would check
```

`.editorconfig` sets the basics (UTF-8, LF line endings, 2-space indents, 4 for Python) for most editors.

## Pull requests

- Keep each pull request to one change, and describe what it does and how you tested it.
- Try the change in the browser: walk on stage, give a short talk, and check the report.
- If you change how the audience looks or behaves, a screenshot helps.

## Assets

Everything in `assets/` comes from Microsoft Rocketbox (MIT) and Poly Haven (CC0). See `assets/CREDITS.md`. If you add assets, use ones with a licence that allows redistribution, and credit them there.

By contributing, you agree that your contributions are licensed under the [MIT License](LICENSE).
