// A quiet shoreline and a pentatonic instrument. Created only on a user gesture.
export function soundscape() {
  const audio = new AudioContext();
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
  const phrase = [0, 0.42, 0.58, 0.75, 0.25, 0.58, 0.5, 0.17];
  let beat = 0;
  const timer = window.setInterval(() => {
    if (audio.state !== "running") return;
    note(phrase[beat++ % phrase.length], 0, 0.034);
    if (beat % 4 === 1) note(0.33, 0.52, 0.024);
  }, 3200);
  out.gain.setTargetAtTime(0.85, audio.currentTime, 0.18);
  void audio.resume();
  note(0.25);
  note(0.42, 0.21);
  note(0.58, 0.45);
  const visibility = () => {
    if (document.hidden) void audio.suspend();
    else void audio.resume();
  };
  document.addEventListener("visibilitychange", visibility);
  return {
    note,
    close() {
      document.removeEventListener("visibilitychange", visibility);
      window.clearInterval(timer);
      out.gain.setTargetAtTime(0, audio.currentTime, 0.025);
      setTimeout(() => void audio.close(), 160);
    },
  };
}
