// Center Stage: boots the theatre, wires the buttons and runs the frame loop.
import * as THREE from 'three';
import { renderer, scene, camera, environment, resize } from './engine/renderer.js';
import { updateCamera } from './engine/camera.js';
import { THEATRE } from './theatre/index.js';
import { loadPeople } from './people/avatars.js';
import { audio, ready as audioReady, setRoom } from './audio/context.js';
import { setMurmur, chime } from './audio/effects.js';
import { readLevel } from './audio/mic.js';
import { session, stage } from './state.js';
import { buildCrowd, chatterLevel } from './session/crowd.js';
import { direct } from './session/director.js';
import { walkOn, finishTalk, backToSetup } from './session/talk.js';
import { bindSetup, renderRungs, topic, openPrep } from './ui/setup.js';
import { updateHud, updateMeter, toggleStats } from './ui/hud.js';
import { bindReport, saveReport, showReport } from './ui/report.js';
import { $, toast, show, hide } from './ui/dom.js';
import { previewRung, installDebugConsole } from './debug.js';
import { damp } from './util.js';

async function buildTheatre() {
  const group = new THREE.Group();
  const env = await environment(THEATRE.hdri, THEATRE.env);
  stage.group = group;
  stage.theatre = THEATRE.build(group);
  scene.add(group);
  scene.environment = env;
  scene.background = new THREE.Color(0x07060a);
  scene.fog = stage.theatre.fog;
  renderer.toneMappingExposure = THEATRE.exposure;
  setRoom(THEATRE.reverb);
  stage.theatre.setTopic(topic());
  renderRungs();
  buildCrowd();
}

function bindButtons() {
  bindSetup();
  bindReport();
  $('go').addEventListener('click', openPrep);
  $('goStage').addEventListener('click', walkOn);
  $('finish').addEventListener('click', finishTalk);
  $('toggleStats').addEventListener('click', toggleStats);
  $('again').addEventListener('click', () => {
    saveReport();
    hide($('report'));
    openPrep();
  });
  $('changeSetup').addEventListener('click', () => {
    saveReport();
    hide($('report'));
    backToSetup();
  });
  // browsers only allow sound after the first click
  window.addEventListener(
    'pointerdown',
    () => {
      const fresh = !audioReady();
      const ctx = audio();
      if (ctx.state === 'suspended') ctx.resume();
      if (!fresh) return;
      setRoom(THEATRE.reverb);
      if (session.phase === 'setup') setMurmur(chatterLevel());
    },
    { once: true },
  );
  window.addEventListener('resize', resize);
}

// Mic level, pauses and the time limit while you are live.
let hudTimer = 0;
function updateLive(dt) {
  session.elapsed = (performance.now() - session.start) / 1000;
  const { rms, speaking, feedback } = readLevel(dt);
  if (feedback) {
    toast(
      'Feedback from your speakers, so your voice effect is off. Use headphones to hear the room.',
    );
  }
  stage.speaking = speaking;
  session.level = damp(session.level, rms, 12, dt);
  if (speaking) {
    session.hadSpeech = true;
    session.silence = 0;
    session.speakMs += dt * 1000;
  } else if (session.hadSpeech) {
    session.silence += dt;
    session.longestPause = Math.max(session.longestPause, session.silence);
  }
  if (!session.chimed && session.elapsed >= session.sec) {
    session.chimed = true;
    chime();
    $('clock').parentElement.classList.add('over');
    toast('Time is up. Wrap up with one closing line, then press Finish.');
  }
  stage.theatre.led.color.setRGB(0.6 + Math.min(session.level * 25, 0.4), 0.08, 0.12);
  updateMeter(session.level);
  hudTimer -= dt;
  if (hudTimer <= 0) {
    hudTimer = 0.25;
    updateHud();
  }
}

const clock = new THREE.Clock();
function frame() {
  requestAnimationFrame(frame);
  const dt = Math.min(clock.getDelta(), 0.1);
  const theatre = stage.theatre;
  if (!theatre) {
    renderer.render(scene, camera);
    return;
  }
  session.live = damp(session.live, session.liveGoal, 1.4, dt);
  theatre.setLive(session.live);
  stage.speaking = false;
  if (session.phase === 'live') updateLive(dt);
  direct(dt);
  updateCamera(theatre.cam, dt, clock.elapsedTime);
  theatre.doors.update(dt);
  for (const p of stage.people) p.update(dt, camera.position);
  renderer.render(scene, camera);
}

async function init() {
  installDebugConsole();
  const preview = previewRung();
  if (preview !== null) session.rung = preview;
  bindButtons();
  resize();
  frame();
  try {
    await loadPeople((k) => {
      $('loadBar').style.width = `${Math.round(k * 85)}%`;
    });
    $('loadMsg').textContent = 'Setting the stage…';
    await buildTheatre();
  } catch (err) {
    console.error(err);
    $('loadMsg').textContent =
      'Some files are missing. Run "python tools/fetch_assets.py" and bake the animations (see README), then reload.';
    return;
  }
  $('loadBar').style.width = '100%';
  $('loading').classList.add('done');
  if (preview !== null) {
    // skip the setup panel: the house goes dark and everyone looks at you
    session.phase = 'countdown';
    stage.attention = 1;
    session.liveGoal = 1;
    return;
  }
  session.phase = 'setup';
  show($('setup'));
  if (location.hash.includes('prep')) openPrep();
  if (location.hash.includes('hud')) previewHud();
  if (location.hash.includes('report')) previewReport();
}

// Design previews for the panels you normally only see mid-talk (#hud, #report).
function previewHud() {
  hide($('setup'));
  $('cueTopic').textContent = topic();
  show($('hud'));
}
function previewReport() {
  hide($('setup'));
  Object.assign(session, { elapsed: 95, longestPause: 3.2, speakMs: 71000 });
  showReport();
}

init();
