'use client';
import { useEffect, useRef, useState } from 'react';
import { tempoName } from '@/lib/hub';

const PRESETS: { bpm: number; name: string }[] = [
  { bpm: 60, name: 'Largo' },
  { bpm: 76, name: 'Adagio' },
  { bpm: 100, name: 'Andante' },
  { bpm: 120, name: 'Moderato' },
  { bpm: 144, name: 'Allegro' },
  { bpm: 180, name: 'Presto' },
];

const clampBpm = (n: number) => Math.max(30, Math.min(240, Math.round(n) || 80));

// Web Audio metronome. Audio starts only after the student presses Start.
export default function MetronomePage() {
  const [bpm, setBpm] = useState(80);
  const [beats, setBeats] = useState(4);
  const [volume, setVolume] = useState(55);
  const [running, setRunning] = useState(false);
  const [beat, setBeat] = useState(0);
  const audioRef = useRef<AudioContext | null>(null);
  const volumeRef = useRef(volume);

  useEffect(() => {
    volumeRef.current = volume;
  }, [volume]);

  useEffect(() => {
    if (!running) return;
    const ctx = audioRef.current;
    if (!ctx) return;
    let index = 0;
    const click = () => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const accent = index === 0;
      osc.frequency.value = accent ? 1100 : 780;
      gain.gain.setValueAtTime((volumeRef.current / 100) * 0.18, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.055);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.06);
      setBeat(index);
      index = (index + 1) % beats;
    };
    click();
    const id = window.setInterval(click, 60_000 / bpm);
    return () => window.clearInterval(id);
  }, [running, bpm, beats]);

  useEffect(() => {
    return () => {
      void audioRef.current?.close();
      audioRef.current = null;
    };
  }, []);

  async function toggle() {
    if (running) {
      setRunning(false);
      return;
    }
    const AudioCtor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtor) return;
    audioRef.current ??= new AudioCtor();
    await audioRef.current.resume();
    setBeat(0);
    setRunning(true);
  }

  return (
    <section className="page active">
      <div className="page-intro">
        <div className="eyebrow">LOCK IN YOUR TEMPO</div>
        <h1>Metronome</h1>
        <p className="muted">Find a steady pulse for scales, technical work, and repertoire.</p>
      </div>
      <div className="metronome-layout">
        <article className="panel metro-main">
          <div className="eyebrow">BEATS PER MINUTE</div>
          <div className="bpm-display">
            <button className="round-btn" onClick={() => setBpm((b) => clampBpm(b - 1))} aria-label="Slower">−</button>
            <strong>{bpm}</strong>
            <button className="round-btn" onClick={() => setBpm((b) => clampBpm(b + 1))} aria-label="Faster">＋</button>
          </div>
          <input type="range" min={30} max={240} value={bpm} onChange={(e) => setBpm(clampBpm(Number(e.target.value)))} aria-label="Tempo" />
          <div className="tempo-label">{tempoName(bpm)}</div>
          <div className="beat-dots">
            {Array.from({ length: beats }, (_, i) => <span key={i} className={`beat ${running && beat === i ? 'active' : ''}`} />)}
          </div>
          <div className="metro-controls">
            <button className="btn primary" onClick={() => void toggle()}>{running ? 'Ⅱ Stop metronome' : '▶ Start metronome'}</button>
            <label className="field compact">Beats per bar
              <select value={beats} onChange={(e) => { setBeats(Number(e.target.value)); setBeat(0); }}>
                {[4, 3, 2, 6].map((n) => <option key={n} value={n}>{n}</option>)}
              </select>
            </label>
          </div>
          <div className="metro-volume">
            <label>Volume</label>
            <input type="range" min={0} max={100} value={volume} onChange={(e) => setVolume(Number(e.target.value))} aria-label="Volume" />
          </div>
        </article>
        <article className="panel">
          <div className="eyebrow">TEMPO QUICK PICKS</div>
          <h3>Common markings</h3>
          <div className="tempo-presets">
            {PRESETS.map((p) => (
              <button key={p.bpm} onClick={() => setBpm(p.bpm)}><b>{p.bpm}</b><span>{p.name}</span></button>
            ))}
          </div>
          <div className="tip-box">🎵 <span>Start difficult passages slowly. Increase the tempo only when you can play them accurately and comfortably.</span></div>
        </article>
      </div>
    </section>
  );
}
