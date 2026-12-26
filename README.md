<div align="center">

# 🎭 Center Stage

### Step onto a real stage and speak to a full house that isn't real. Yet.

A 3D public-speaking simulator for people who get nervous in front of a crowd.<br>
Stand behind the lectern, look out at a hundred faces, and practise until it stops being scary.

<br>

[![Try it live](https://img.shields.io/badge/▶_Try_it_live-jelu027.github.io/center--stage-F2B544?style=for-the-badge&labelColor=1a1520)](https://jelu027.github.io/center-stage/)

![three.js](https://img.shields.io/badge/three.js-r160-black?style=flat-square&logo=three.js)
![No build step](https://img.shields.io/badge/build-none_needed-7BD8A6?style=flat-square)
![Runs in the browser](https://img.shields.io/badge/runs_in-Chrome_%7C_Edge-4285F4?style=flat-square&logo=googlechrome&logoColor=white)
![Private](https://img.shields.io/badge/recordings-never_saved-FF5A66?style=flat-square)
[![MIT License](https://img.shields.io/badge/license-MIT-blue?style=flat-square)](LICENSE)

<br>

<img src="docs/full-house.jpg" alt="The view from the lectern: a dark theatre with a hundred people looking at you, your notes under the stage light" width="100%">

<sub>A full house of 100. Every one of them is looking at you.</sub>

</div>

> [!IMPORTANT]
>
> ### 🎧 Wear headphones
>
> Center Stage plays your own voice back through the theatre's PA and hall echo. **On laptop or desktop speakers, the microphone picks up that sound and feeds back into a squeal.** Use wired or Bluetooth headphones (earbuds are fine). If feedback does start, the site turns the voice effect off by itself, and you can also untick _"Hear your voice in the room"_ before you start.

---

## Why

Fear of public speaking is one of the most common fears there is, and the usual advice ("just practise") skips the hard part: practising in front of people is the thing you're scared of.

Center Stage gives you the room without the risk. You get the dark hall, the stage light, the silence when everyone turns to look at you, and the applause at the end. Start with an empty hall and work your way up to a full house, one rung at a time.

## What it feels like

<table>
<tr>
<td width="50%" valign="top">

**👀 They look at you.**
Real-looking people sit in velvet seats, breathe, shift around, and make eye contact with you. Their eyes follow you as you look around the hall.

**🎙️ You hear yourself in the hall.**
Your voice comes back through the theatre's PA, with the mic's tone, a slight delay from the speakers, and a long hall echo.

**👋 You meet some of them first.**
Before you start, a couple of people from the front row walk down to the stage, introduce themselves and wait for you to say hi back into the mic.

**📱 They react to you.**
They nod while you talk. Go quiet for too long and some drift to their phones, look around, cough or yawn. In a tougher crowd, a phone goes off or someone gets up and walks out the side door.

**👏 They clap when you finish.**
After a longer talk, some of them stand up.

</td>
<td width="50%" valign="top">

<img src="docs/first-rung.jpg" alt="A smaller audience of 20 scattered through the front rows" width="100%">
<sub>Rung 2: twenty people, front rows.</sub>

</td>
</tr>
</table>

## How a session works

<img src="docs/setup.jpg" alt="The theatre with the setup console along the bottom: audience size, crowd, minutes, topic and a Walk on button" width="100%">

Everything starts from the console along the bottom of the stage.

1. **Choose your rung.** An empty hall, then 20, 50 or 100 people. This is your fear ladder.
2. **Choose the crowd's mood.**
   | Mood | What they do |
   |---|---|
   | 😊 Friendly | Smile, nod and stay with you, even when you pause |
   | 😐 Realistic | Most listen; a few check their phones if you go quiet, and a phone might go off |
   | 😴 Tough | Tired and distracted; phones go off, someone may walk out, and you have to win them back |
3. **Pick a topic** (or shuffle for a random one) and a time from 1 to 5 minutes. Your notes appear on the lectern.
4. **Walk on.** A short "Before you go on" card asks how nervous you are, reminds you to put on headphones, and lets you switch meeting people, the voice effect and word counting on or off. Then **Go on stage**: a couple of people come down to say hi (say hi back to warm up your voice), then the house lights go down, the chatter stops, and everyone turns to look at you.

   <img src="docs/before-you-go-on.jpg" alt="The Before you go on card: a nervousness rating from 0 to 10, a headphones reminder and two switches" width="100%">

5. **Talk.** Live stats show your pace, filler words and how much of the crowd is with you. You can hide them if they make you more nervous.
6. **Take your bow.** You get applause, then a report.

### The report

<img src="docs/report.jpg" alt="The curtain call report: time speaking, voice on, longest pause, nervousness after the talk and the fear ladder" width="100%">

|                                |                                                                              |
| ------------------------------ | ---------------------------------------------------------------------------- |
| ⏱️ **Time on stage**           | against your target                                                          |
| 🗣️ **Voice on**                | how much of the time you were actually speaking                              |
| ⏸️ **Longest pause**           | and whether it was too long                                                  |
| 🏃 **Pace**                    | words per minute (110–165 is the sweet spot)                                 |
| 🤔 **Filler words**            | "um", "uh", "like", "basically"… counted, and highlighted in your transcript |
| 💛 **Nervous before vs after** | the number that shows you're improving                                       |

A rung counts as **cleared** after two talks where you finish at 3/10 nervous or calmer. Then it's time for a bigger crowd.

## Try it

**Online:** open **[jelu027.github.io/center-stage](https://jelu027.github.io/center-stage/)** in Chrome or Edge, **put on your headphones** 🎧, and allow the microphone when asked.

> [!NOTE]
> The theatre loads about 35 MB of people, materials and lighting the first time. The full house of 100 is the heaviest rung; on a laptop without a graphics card, start with 20 or 50.

**On your own computer:**

```bash
git clone https://github.com/jelu027/center-stage.git
cd center-stage
python -m http.server 8000
```

Then open http://localhost:8000. Browsers only allow the microphone on `localhost` or `https`, so opening `index.html` by double-clicking won't work.

Add `#view-4` to the address (or `#view-2`, `#view-3`) to jump straight onto the stage with that crowd watching you.

## Under the hood

No framework and no build step: plain HTML, CSS and JavaScript modules.

| Part        | How                                                                                                                                                                                       |
| ----------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 3D          | [three.js](https://threejs.org) with physically based materials, tone mapping and photographed lighting from a real theatre                                                               |
| People      | 20 rigged [Rocketbox](https://github.com/microsoft/Microsoft-Rocketbox) avatars, each cloned with its own skeleton                                                                        |
| Movement    | Seated idle, look-around, yawn, cough, phone and clapping clips, with reactions layered on the upper body over a seated lower body; walking, waving and chatting for people on their feet |
| Eye contact | Neck, head and eye bones aimed at you every frame, on top of the animation                                                                                                                |
| Sound       | Web Audio: crowd murmur, coughs, applause and a convolution reverb for the hall; your mic runs through EQ, compression and delay to sound like a PA                                       |
| Speech      | The browser's Web Speech API for words, pace and filler words                                                                                                                             |
| Progress    | Your session scores, saved in your browser only                                                                                                                                           |

```
center-stage/
├── index.html              the page
├── style.css               the theatre UI
├── js/
│   ├── main.js             boots the theatre and runs the frame loop
│   ├── config.js           talk topics and crowd moods
│   ├── state.js            shared session state
│   ├── engine/             renderer, camera, materials, geometry
│   ├── theatre/            hall, seats, lectern and mic, lights
│   ├── people/             avatars, animation clips, eye contact, a person, the crowd
│   ├── audio/              audio graph, crowd sounds, mic, PA voice, speech-to-text
│   ├── session/            the talk, audience director, metrics, saved progress
│   └── ui/                 setup console, before-you-go-on card, live stats, report
├── assets/                 people, animations, materials, lighting
├── tools/                  scripts that download and prepare the assets
└── docs/                   screenshots for this README
```

<details>
<summary><b>Rebuilding the assets from the original sources</b></summary>

<br>

Everything in `assets/` is already in the repo. To download and prepare it again:

```bash
pip install pillow
python tools/fetch_assets.py   # people, animations, materials, lighting; shrinks textures
cd tools
npm install
node bake_anims.mjs            # about 100 MB of animation FBX → about 6 MB of compact clips
```

You can delete `tools/.cache` afterwards.

</details>

## Privacy

- The microphone only listens while you're on stage. **Nothing is recorded.**
- Word and filler counting uses your browser's built-in speech recognition. In Chrome and Edge that sends the audio to the browser maker to transcribe. Untick **"Count words and filler words"** to keep everything on your device.
- Your scores stay in your browser. There are no accounts and no servers.

## Contributing

Ideas, bug reports and pull requests are welcome. See **[CONTRIBUTING.md](CONTRIBUTING.md)** for how to run it locally, where things live, and how to format your changes (`npm run format`). A good first change: add your own talk topics in [`js/config.js`](js/config.js).

## License

The code is released under the **[MIT License](LICENSE)**: use it, change it and share it, including commercially, as long as you keep the copyright notice. The people and animations (Rocketbox, MIT) and the materials and lighting (Poly Haven, CC0) keep their own licences; see [`assets/CREDITS.md`](assets/CREDITS.md).

## Credits

- **People and animations:** [Microsoft Rocketbox Avatar Library](https://github.com/microsoft/Microsoft-Rocketbox), MIT licence ([details](assets/CREDITS.md))
- **Materials and lighting:** [Poly Haven](https://polyhaven.com), CC0
- **3D engine:** [three.js](https://threejs.org)

<div align="center">
<br>

**Break a leg.** 🎤

</div>
