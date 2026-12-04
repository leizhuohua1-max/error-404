import { setupUI } from "./ui.js";
import { Controls } from "./controls.js";
import { ExhibitionAudio } from "./audio.js";
import { ExhibitionScene } from "./scene.js";

const canvas = document.querySelector("#scene");
const intro = document.querySelector("#intro");
const hud = document.querySelector("#hud");
const enterButton = document.querySelector("#enter-button");
const helpOverlay = document.querySelector("#help-overlay");
const puppetOverlay = document.querySelector("#puppet-overlay");
const puppetClose = document.querySelector("#puppet-close");
const puppetTalk = document.querySelector("#puppet-talk");
const networkError = document.querySelector("#network-error");
const networkErrorContent = document.querySelector("#network-error-content");
const trollStage = document.querySelector("#troll-stage");
const retroErrorStack = document.querySelector("#retro-error-stack");
const errorSequenceHint = document.querySelector("#error-sequence-hint");
const criticalStopAudioUrl = new URL("../assets/audio/critical-stop.wav", import.meta.url).href;
const retryConnectionButton = document.querySelector("#retry-connection");
const roomName = document.querySelector("#room-name");
const roomIndex = document.querySelector("#room-index");
const roomCaption = document.querySelector("#room-caption");
const spaceLabel = document.querySelector("#space-label");
const interactionLabel = document.querySelector("#interaction-label");
const reticleNote = document.querySelector("#reticle-note");
const pathHint = document.querySelector("#path-hint");

const scene = new ExhibitionScene(canvas);
const controls = new Controls(canvas, onInteract, showPointerFallback);
let exhibitionAudio;
let running = false;
let lastFrame = 0;
let elapsed = 0;
let reticleTimer;
let currentZone = "";
let refreshAttempts = 0;
let retroErrorSequence = 0;
let retroErrorLayout = null;
let retroErrorTargetCount = 0;
const activeCriticalStopSounds = new Set();
const MAX_ACTIVE_ERROR_SOUNDS = 3;
const MAX_ERROR_WINDOW_COUNT = 30;

function onInteract() {
  if (!running || !helpOverlay.hidden || !puppetOverlay.hidden) return;
  if (scene.isNearPuppet()) {
    openPuppetDialogue();
    return;
  }
  if (scene.isNearDoor()) {
    if (!scene.hasKey) {
      interactionLabel.textContent = "The key is still with the puppet";
      return;
    }
    scene.openDoorIfNear();
    return;
  }
  const flashlightOn = scene.toggleFlashlight();
  interactionLabel.textContent = flashlightOn ? "Turn off flashlight" : "Turn on flashlight";
}

function openPuppetDialogue() {
  resetRetroErrorSequence();
  stopCriticalStopSounds();
  exhibitionAudio?.suspend().catch((error) => console.warn("Could not pause exhibition audio.", error));
  puppetOverlay.hidden = false;
  puppetOverlay.classList.remove("is-browser-error");
  retryConnectionButton.disabled = false;
  puppetClose.hidden = false;
  puppetTalk.hidden = false;
  networkError.hidden = true;
  networkErrorContent.hidden = false;
  trollStage.hidden = true;
  trollStage.classList.remove("is-revealed");
  retroErrorStack.replaceChildren();
  refreshAttempts = 0;
  controls.keys.clear();
  if (document.pointerLockElement === canvas) document.exitPointerLock();
}

function playCriticalStop() {
  if (activeCriticalStopSounds.size >= MAX_ACTIVE_ERROR_SOUNDS) {
    const oldestSound = activeCriticalStopSounds.values().next().value;
    oldestSound.pause();
    activeCriticalStopSounds.delete(oldestSound);
  }

  const sound = new Audio(criticalStopAudioUrl);
  sound.preload = "auto";
  sound.volume = 0.12;
  activeCriticalStopSounds.add(sound);
  sound.addEventListener("ended", () => activeCriticalStopSounds.delete(sound), { once: true });
  sound.play().catch((error) => {
    activeCriticalStopSounds.delete(sound);
    console.warn("Could not play the connection error sound.", error);
  });
}

function stopCriticalStopSounds() {
  for (const sound of activeCriticalStopSounds) {
    sound.pause();
    sound.currentTime = 0;
  }
  activeCriticalStopSounds.clear();
}

function resetRetroErrorSequence() {
  retroErrorLayout = null;
  retroErrorTargetCount = 0;
  retroErrorSequence = 0;
  errorSequenceHint.hidden = true;
}

function createRetroErrorWindow(layout) {
  const windowElement = document.createElement("section");
  windowElement.className = "retro-error-window";
  windowElement.setAttribute("role", "group");
  windowElement.setAttribute("aria-label", "Critical system error");

  const titleBar = document.createElement("header");
  titleBar.className = "retro-error-window__titlebar";
  const appIcon = document.createElement("span");
  appIcon.className = "retro-error-window__app-icon";
  appIcon.textContent = "!";
  const title = document.createElement("span");
  title.className = "retro-error-window__title";
  title.textContent = "Critical Stop";
  const closeButton = document.createElement("button");
  closeButton.className = "retro-error-window__close";
  closeButton.type = "button";
  closeButton.setAttribute("aria-label", "Close error window");
  closeButton.textContent = "×";
  titleBar.append(appIcon, title, closeButton);

  const message = document.createElement("div");
  message.className = "retro-error-window__message";
  const messageIcon = document.createElement("span");
  messageIcon.className = "retro-error-window__message-icon";
  messageIcon.textContent = "!";
  const messageText = document.createElement("p");
  messageText.textContent = "A critical error has occurred. The page cannot be restored.";
  message.append(messageIcon, messageText);

  const actions = document.createElement("footer");
  actions.className = "retro-error-window__actions";
  const okayButton = document.createElement("button");
  okayButton.className = "retro-error-window__button";
  okayButton.type = "button";
  okayButton.textContent = "OK";
  actions.append(okayButton);
  windowElement.append(titleBar, message, actions);

  const position = layout.positions[retroErrorSequence];
  windowElement.style.width = `${layout.windowWidth}px`;
  windowElement.style.minHeight = `${layout.windowHeight}px`;
  windowElement.style.left = `${position.left}px`;
  windowElement.style.top = `${position.top}px`;
  retroErrorSequence++;

  const closeWindow = () => windowElement.remove();
  closeButton.addEventListener("click", closeWindow);
  okayButton.addEventListener("click", closeWindow);
  retroErrorStack.append(windowElement);
  playCriticalStop();
}

function createRetroErrorLayout() {
  const width = Math.max(1, retroErrorStack.clientWidth);
  const height = Math.max(1, retroErrorStack.clientHeight);
  const windowWidth = Math.max(1, Math.min(width - 24, Math.max(360, width / 3.2)));
  const windowHeight = Math.max(1, Math.min(height - 24, Math.max(160, height / 4.5)));
  const maxLeft = Math.max(0, width - windowWidth);
  const maxTop = Math.max(0, height - windowHeight);
  const targetCount = 20 + Math.floor(Math.random() * (MAX_ERROR_WINDOW_COUNT - 19));
  const positions = [];

  for (let row = 0; row < 5; row++) {
    for (let column = 0; column < 4; column++) {
      positions.push({
        left: Math.round(column * maxLeft / 3),
        top: Math.round(row * maxTop / 4)
      });
    }
  }

  while (positions.length < targetCount) {
    positions.push({
      left: Math.round(Math.random() * maxLeft),
      top: Math.round(Math.random() * maxTop)
    });
  }

  for (let index = positions.length - 1; index > 0; index--) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    [positions[index], positions[swapIndex]] = [positions[swapIndex], positions[index]];
  }

  return { windowWidth, windowHeight, positions, targetCount };
}

function updateErrorSequenceHint() {
  if (retroErrorSequence >= retroErrorTargetCount) {
    errorSequenceHint.textContent = "Press SPACE once more to reveal the face";
    return;
  }
  errorSequenceHint.textContent = `Press SPACE to add an error window (${retroErrorSequence}/${retroErrorTargetCount})`;
}

function startRetroErrorCascade() {
  retroErrorStack.replaceChildren();
  retroErrorLayout = createRetroErrorLayout();
  retroErrorTargetCount = retroErrorLayout.targetCount;
  retroErrorSequence = 0;
  errorSequenceHint.hidden = false;
  createRetroErrorWindow(retroErrorLayout);
  updateErrorSequenceHint();
}

function revealTrollFace() {
  errorSequenceHint.hidden = true;
  trollStage.hidden = false;
  trollStage.classList.add("is-revealed");
}

function closePuppetDialogue() {
  resetRetroErrorSequence();
  stopCriticalStopSounds();
  puppetOverlay.hidden = true;
  puppetOverlay.classList.remove("is-browser-error");
  controls.keys.clear();
  if (running) {
    exhibitionAudio?.resume().catch((error) => console.warn("Could not resume exhibition audio.", error));
    controls.requestPointerLock();
  }
}

document.querySelector("#puppet-close").addEventListener("click", closePuppetDialogue);
document.querySelector("#puppet-continue").addEventListener("click", () => {
  refreshAttempts = 0;
  retryConnectionButton.disabled = false;
  resetRetroErrorSequence();
  retroErrorStack.replaceChildren();
  puppetOverlay.classList.add("is-browser-error");
  puppetClose.hidden = true;
  puppetTalk.hidden = true;
  networkError.hidden = false;
  networkErrorContent.hidden = false;
  trollStage.hidden = true;
  trollStage.classList.remove("is-revealed");
  playCriticalStop();
});
function refreshFailedPage() {
  if (puppetOverlay.hidden || !puppetOverlay.classList.contains("is-browser-error") || !trollStage.hidden) return;
  if (refreshAttempts < 5) {
    refreshAttempts++;
    playCriticalStop();
    return;
  }
  if (refreshAttempts === 5) {
    refreshAttempts++;
    networkErrorContent.hidden = true;
    retryConnectionButton.disabled = true;
    trollStage.hidden = true;
    startRetroErrorCascade();
    return;
  }
  if (retroErrorSequence < retroErrorTargetCount) {
    createRetroErrorWindow(retroErrorLayout);
    updateErrorSequenceHint();
    return;
  }
  revealTrollFace();
}

retryConnectionButton.addEventListener("click", refreshFailedPage);
document.addEventListener("keydown", (event) => {
  if (event.code !== "Space" || event.repeat ||
      puppetOverlay.hidden || !trollStage.hidden ||
      !puppetOverlay.classList.contains("is-browser-error")) return;
  event.preventDefault();
  refreshFailedPage();
});
document.querySelector("#troll-avatar").addEventListener("click", () => {
  if (!scene.claimKey()) {
    console.warn("The key can only be claimed while speaking to the puppet.");
    return;
  }
  closePuppetDialogue();
});
puppetOverlay.addEventListener("click", (event) => {
  if (event.target === puppetOverlay) closePuppetDialogue();
});

function showPointerFallback() {
  reticleNote.textContent = "WASD to move · Drag to look";
  reticleNote.classList.add("is-visible");
}

document.addEventListener("pointerlockchange", () => {
  const locked = document.pointerLockElement === canvas;
  reticleNote.textContent = locked ? "" : "WASD to move · Drag to look";
  reticleNote.classList.toggle("is-visible", running && !locked && helpOverlay.hidden);
  if (locked) {
    clearTimeout(reticleTimer);
    reticleNote.classList.remove("is-visible");
  } else if (running && helpOverlay.hidden) {
    clearTimeout(reticleTimer);
    reticleTimer = setTimeout(() => reticleNote.classList.add("is-visible"), 1800);
  }
});
setupUI({ canvas, hud, helpOverlay, puppetOverlay, controls, isRunning: () => running });

window.addEventListener("blur", () => controls.keys.clear());

enterButton.addEventListener("click", () => {
  if (running) return;
  running = true;
  try {
    exhibitionAudio = new ExhibitionAudio((event) => scene.onSoundEvent(event));
    scene.onBlackout = () => {
      if (puppetOverlay.hidden) exhibitionAudio?.playPowerCut();
    };
    exhibitionAudio.resume().catch((error) => console.warn("Could not enable exhibition audio.", error));
  } catch (error) {
    console.warn("Could not initialize exhibition audio.", error);
  }
  controls.start();
  intro.classList.add("is-hidden");
  hud.hidden = false;
  controls.requestPointerLock();
  lastFrame = performance.now();
  requestAnimationFrame(animate);
});

function animate(now) {
  if (!running) return;
  const delta = Math.min((now - lastFrame) / 1000, 0.05);
  lastFrame = now;
  elapsed += delta;
  const movement = puppetOverlay.hidden && helpOverlay.hidden ? controls.getMovement(delta) : { x: 0, z: 0 };
  scene.move(movement.x, movement.z);
  exhibitionAudio?.update(scene.position);
  const sceneTime = exhibitionAudio?.currentTime ?? elapsed;
  scene.update(sceneTime);
  scene.render(controls.yaw, controls.pitch, sceneTime);
  updateHud(scene.getZone());
  requestAnimationFrame(animate);
}

function updateHud(zone) {
  if (zone !== currentZone) {
    currentZone = zone;
    const changingElements = [roomName, roomIndex, roomCaption, spaceLabel, pathHint];
    changingElements.forEach((element) => element.classList.add("is-changing"));
    const rooms = {
      yellow: {
        name: "Yellow Room · Entrance",
        index: "01 — 02",
        caption: "<span>01 / YELLOW ROOMS</span><p>Every door opens into another familiar room.</p>",
        hint: "Follow the faded wallpaper to find the corridor"
      },
      hall: {
        name: "The Long Corridor",
        index: "CONNECTOR",
        caption: "<span>CONNECTING PASSAGE</span><p>The walls stretch on ahead.</p>",
        hint: "Keep going. Another yellow room waits ahead"
      },
      yellowSecond: {
        name: "Yellow Room · Deeper In",
        index: "02 — 02",
        caption: "<span>02 / YELLOW ROOMS</span><p>It feels familiar, though you have never been here.</p>",
        hint: "The rooms keep repeating. Take your time"
      }
    };
    const room = rooms[zone];
    roomName.textContent = room.name;
    roomIndex.textContent = room.index;
    roomCaption.innerHTML = room.caption;
    pathHint.innerHTML = `<span class="door-hint__line"></span>${room.hint}`;
    const roomColors = {
      yellow: "#d9c66c",
      hall: "#b9ad72",
      yellowSecond: "#d5c16a"
    };
    document.querySelector(".room-label i").style.background = roomColors[zone];
    requestAnimationFrame(() => {
      requestAnimationFrame(() => changingElements.forEach((element) => element.classList.remove("is-changing")));
    });
  }

  const labels = {
    yellow: "Yellow Rooms · 01",
    hall: "The Long Corridor · Connector",
    yellowSecond: "Yellow Rooms · 02"
  };
  spaceLabel.textContent = labels[zone];
  interactionLabel.textContent = scene.isNearPuppet()
    ? "Talk to the puppet"
    : scene.isNearDoor()
      ? scene.hasKey ? "Unlock the door" : "Key required"
      : scene.flashlightOn ? "Turn off flashlight" : "Turn on flashlight";
}
