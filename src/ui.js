export function setupUI({ canvas, hud, helpOverlay, puppetOverlay, controls, isRunning }) {
  const exhibition = document.querySelector("#exhibition");
  const closeButton = document.querySelector("#close-help");
  let previousFocus;

  function openHelp() {
    previousFocus = document.activeElement;
    controls.keys.clear();
    helpOverlay.hidden = false;
    if (document.pointerLockElement === canvas) document.exitPointerLock();
    closeButton.focus();
  }

  function closeHelp(restorePointer = true) {
    helpOverlay.hidden = true;
    previousFocus?.focus();
    if (restorePointer && isRunning()) controls.requestPointerLock();
  }

  async function toggleFullscreen() {
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen?.();
      } else {
        await exhibition.requestFullscreen?.();
      }
    } catch (error) {
      console.warn("Could not toggle presentation mode.", error);
    }
  }

  document.querySelector("#help-button").addEventListener("click", openHelp);
  document.querySelector("#intro-help").addEventListener("click", openHelp);
  closeButton.addEventListener("click", () => closeHelp());
  document.querySelector("#close-help-cta").addEventListener("click", () => closeHelp());
  helpOverlay.addEventListener("click", (event) => {
    if (event.target === helpOverlay) closeHelp();
  });
  document.querySelector("#fullscreen-button").addEventListener("click", toggleFullscreen);

  window.addEventListener("keydown", (event) => {
    if (event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;

    if (event.key === "Escape" && document.fullscreenElement) {
      event.preventDefault();
      toggleFullscreen();
      return;
    }

    if (!puppetOverlay.hidden ||
        event.target?.closest?.("input, textarea, select, [contenteditable]")) return;

    if (event.key === "1") {
      event.preventDefault();
      if (helpOverlay.hidden) openHelp();
      else closeHelp();
    } else if (event.key === "Escape" && !helpOverlay.hidden) {
      event.preventDefault();
      closeHelp(false);
    } else if (isRunning() && event.key === "2") {
      event.preventDefault();
      hud.hidden = !hud.hidden;
    } else if (isRunning() && event.code === "KeyF") {
      event.preventDefault();
      toggleFullscreen();
    }
  });
}
