# Center Stage

Practise public speaking from the stage of a realistic 3D theatre. You stand behind a lectern with a microphone and your notes, and look out at an audience of realistic people who sit, breathe, fidget, check their phones, look you in the eye, nod while you talk, and clap when you finish.

## Run it

The site needs a local server, because browsers only allow the microphone and JavaScript modules on `http://localhost`.

```
python -m http.server 8000
```

Open http://localhost:8000 in Chrome or Edge, with headphones on.

### Assets

The people, materials and lighting live in `assets/` (about 40 MB). To download and prepare them again from the original sources:

```
pip install pillow
python tools/fetch_assets.py
cd tools
npm install
node bake_anims.mjs
```

`fetch_assets.py` downloads 20 people and their animations from Microsoft Rocketbox, plus materials and lighting from Poly Haven, and shrinks the textures. `bake_anims.mjs` turns the large animation files into compact clips. You can delete `tools/.cache` afterwards.

## How a session works

1. Pick an audience size (your fear ladder: an empty hall, then 20, 50 and 100 people), a crowd mood, a topic and a time.
2. Before you start, people chat with their neighbours and look at their phones.
3. When you walk on, the house lights go down and everyone turns to look at you.
4. While you talk, they keep eye contact and nod. You hear your own voice through the theatre's PA and hall echo. In the Realistic and Tough moods, people drift to their phones or look around if you go quiet for more than 5 seconds, and some cough or yawn.
5. When you finish, they clap, and after a longer talk some stand up.
6. The report shows your time, longest pause, speaking pace, filler words (with the transcript), and how nervous you felt before and after. A rung counts as cleared after two talks at 3/10 or calmer.

Add `#view-4` to the address (or `#view-2`, `#view-3`) to jump straight into the theatre with that audience watching you.

## Privacy

The microphone only listens while you're live, and nothing is recorded. Word and filler counting uses the browser's built-in speech recognition, which in Chrome and Edge sends the audio to the browser maker for transcription. Untick "Count words and filler words" to keep everything on your device. Session scores are saved in this browser only.

## Credits

- People and animations: [Microsoft Rocketbox Avatar Library](https://github.com/microsoft/Microsoft-Rocketbox), MIT licence (see `assets/CREDITS.md`)
- Materials and lighting: [Poly Haven](https://polyhaven.com), CC0
- 3D engine: [three.js](https://threejs.org)
