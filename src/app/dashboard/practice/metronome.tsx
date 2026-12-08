'use client';
import { useEffect, useRef, useState } from 'react';

const MIN_BPM = 40;
const MAX_BPM = 208;

// Metronome built on the Web Audio API. Runs entirely in the browser.
export default function Metronome() {
  const [bpm, setBpm] = useState(100);
  const [playing, setPlaying] = useState(false);
  const [beat, setBeat] = useState(0);
  const audioRef = useRef<AudioContext | null>(null);

  useEffect(() => {
    if (!playing) return;
    const ctx = audioRef.current;
    if (!ctx) return;
    let count = 0;
    const click = () => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const accent = count % 4 === 0;
      osc.frequency.value = accent ? 1400 : 1000;
      gain.gain.setValueAtTime(accent ? 0.35 : 0.2, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.05);
      osc.connect(gain).connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.06);
      setBeat(count % 4);
      count += 1;
    };
    click();
    const id = window.setInterval(click, 60000 / bpm);
    return () => window.clearInterval(id);
  }, [playing, bpm]);

  useEffect(() => {
    return () => {
      void audioRef.current?.close();
      audioRef.current = null;
    };
  }, []);

  function toggle() {
    if (playing) {
      setPlaying(false);
      return;
    }
    audioRef.current ??= new AudioContext();
    void audioRef.current.resume();
    setBeat(0);
    setPlaying(true);
  }

  return (
    <section className="rounded-2xl border border-white/10 bg-[#11111b] p-5">
      <div className="flex items-center justify-between">
        <h2 className="font-semibold">Metronome</h2>
        <span className="text-sm tabular-nums text-zinc-400">{bpm} BPM</span>
      </div>
      <div className="mt-4 flex items-center gap-4">
        <button
          onClick={() => setBpm((b) => Math.max(MIN_BPM, b - 1))}
          aria-label="Slower"
          className="h-10 w-10 rounded-xl border border-white/10 hover:bg-white/5"
        >−</button>
        <input
          type="range"
          min={MIN_BPM}
          max={MAX_BPM}
          value={bpm}
          onChange={(e) => setBpm(Number(e.target.value))}
          aria-label="Tempo in beats per minute"
          className="flex-1 accent-violet-500"
        />
        <button
          onClick={() => setBpm((b) => Math.min(MAX_BPM, b + 1))}
          aria-label="Faster"
          className="h-10 w-10 rounded-xl border border-white/10 hover:bg-white/5"
        >+</button>
      </div>
      <div className="mt-4 flex items-center justify-between gap-4">
        <div className="flex gap-2" aria-hidden="true">
          {[0, 1, 2, 3].map((i) => (
            <span key={i} className={`h-3 w-3 rounded-full ${playing && beat === i ? 'bg-violet-400' : 'bg-white/10'}`} />
          ))}
        </div>
        <button onClick={toggle} className="rounded-xl bg-violet-500 px-6 py-2.5 text-sm font-semibold">
          {playing ? 'Stop' : 'Start'}
        </button>
      </div>
    </section>
  );
}
