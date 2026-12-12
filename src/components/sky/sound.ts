export type SoundState = "off" | "starting" | "playing" | "failed";

// WebKit treats Web Audio as ambient by default, so the iPhone ringer
// switch can silence even a running context. Opt in only for this music.
function playbackSession() {
  try {
    const session = (navigator as Navigator & { audioSession?: { type: string } }).audioSession;
    if (!session || session.type === "playback") return;
    const previous = session.type;
    session.type = "playback";
    return () => {
      try {
        if (session.type === "playback") session.type = previous;
      } catch {
        // The document may no longer own the session during teardown.
      }
    };
  } catch {
    // Web Audio also works in browsers that restrict session selection.
  }
}

export function soundscape(report: (state: SoundState) => void) {
  const release = playbackSession();
  let audio: AudioContext | undefined;
  try {
    audio = new AudioContext();
    return play(audio, report, release);
  } catch (error) {
    release?.();
    void audio?.close().catch(() => {});
    throw error;
  }
}

function play(audio: AudioContext, report: (state: SoundState) => void, release?: () => void) {
  const { note, out } = instrument(audio);
  let closed = false;
  let check: number | undefined;
  let beat = 0;
  const phrase = [0, 0.42, 0.58, 0.75, 0.25, 0.58, 0.5, 0.17];
  const timer = window.setInterval(() => {
    if (audio.state !== "running" || document.hidden || check !== undefined) return;
    note(phrase[beat++ % phrase.length], 0, 0.034);
    if (beat % 4 === 1) note(0.33, 0.52, 0.024);
  }, 3200);

  function stopChecking() {
    window.clearInterval(check);
    check = undefined;
  }

  function close() {
    if (closed) return;
    closed = true;
    stopChecking();
    window.clearInterval(timer);
    audio.onstatechange = null;
    document.removeEventListener("visibilitychange", visibility);
    release?.();
    const dispose = () => void audio.close().catch(() => {});
    if (audio.state === "running") {
      out.gain.setTargetAtTime(0, audio.currentTime, 0.025);
      window.setTimeout(dispose, 160);
    } else if (audio.state !== "closed") dispose();
  }

  function fail() {
    close();
    report("failed");
  }

  function resume() {
    report("starting");
    // A blocked resume can stay pending, and a running context can stall
    // after an interruption. Wait for real rendering before animating.
    const start = audio.currentTime;
    const deadline = performance.now() + 2500;
    const attempt = window.setInterval(() => {
      if (audio.state === "running" && audio.currentTime > start) {
        stopChecking();
        report("playing");
      } else if (performance.now() >= deadline) fail();
    }, 80);
    check = attempt;
    void audio.resume().catch(() => {
      if (check === attempt) fail();
    });
  }

  function visibility() {
    stopChecking();
    if (document.hidden) {
      report("starting");
      void audio.suspend().catch(() => {});
    } else resume();
  }
  audio.onstatechange = () => {
    if (audio.state === "closed") fail();
    else if (!document.hidden && audio.state !== "running" && check === undefined) resume();
  };
  document.addEventListener("visibilitychange", visibility);
  resume();
  return {
    note(height: number, delay = 0) {
      if (!closed && !document.hidden && audio.state === "running") note(height, delay);
    },
    close,
  };
}

// A quiet shoreline and a pentatonic instrument.
function instrument(audio: AudioContext) {
  const out = audio.createGain();
  out.gain.value = 0;
  out.connect(audio.destination);
  const echo = audio.createDelay();
  const feedback = audio.createGain();
  echo.delayTime.value = 0.42;
  feedback.gain.value = 0.28;
  echo.connect(feedback).connect(echo);
  feedback.connect(out);

  const wind = audio.createBuffer(2, audio.sampleRate * 4, audio.sampleRate);
  for (let i = 0; i < 2; i++) {
    const data = wind.getChannelData(i);
    for (let j = 0; j < data.length; j++) data[j] = Math.random() * 2 - 1;
  }
  for (const frequency of [330, 1200]) {
    const noise = audio.createBufferSource();
    noise.loop = true;
    noise.buffer = wind;
    const band = audio.createBiquadFilter();
    band.type = "bandpass";
    band.frequency.value = frequency;
    band.Q.value = 0.73;
    const gain = audio.createGain();
    gain.gain.value = frequency === 330 ? 0.115 : 0.028;
    const tide = audio.createOscillator();
    tide.frequency.value = frequency === 330 ? 0.107 : 0.156;
    const depth = audio.createGain();
    depth.gain.value = gain.gain.value * 0.7;
    tide.connect(depth).connect(gain.gain);
    noise.connect(band).connect(gain).connect(out);
    tide.start();
    noise.start();
  }

  const scale = [0, 7, 12, 14, 16, 19, 21, 24, 26, 28, 31, 33, 36];
  function note(height: number, delay = 0, volume = 0.075) {
    const n = Math.round(Math.max(0, Math.min(1, height)) * (scale.length - 1));
    const start = audio.currentTime + delay;
    const fundamental = 130.81 * 2 ** (scale[n] / 12);
    for (const ratio of [1, 2.003, 3.01]) {
      const osc = audio.createOscillator();
      osc.frequency.value = fundamental * ratio;
      const env = audio.createGain();
      env.gain.setValueAtTime(0, start);
      env.gain.linearRampToValueAtTime(volume / ratio ** 2, start + 0.022);
      env.gain.exponentialRampToValueAtTime(0.00001, start + 3.4 / ratio);
      osc.connect(env);
      env.connect(out);
      env.connect(echo);
      osc.start(start);
      osc.stop(start + 3.5);
    }
  }
  out.gain.setTargetAtTime(0.85, audio.currentTime, 0.18);
  note(0.25);
  note(0.42, 0.21);
  note(0.58, 0.45);
  return { note, out };
}
