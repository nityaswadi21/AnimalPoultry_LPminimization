import { useEffect, useState } from 'react';
import { Button } from './ui';

/** Playback state for stepping through a solver trace. Resets whenever `resetKey` changes. */
export function useStepPlayer(count: number, resetKey: unknown) {
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [delay, setDelay] = useState(900);

  useEffect(() => setIndex(0), [resetKey]);

  useEffect(() => {
    if (!playing) return;
    if (index >= count - 1) {
      setPlaying(false);
      return;
    }
    const t = setTimeout(() => setIndex((i) => Math.min(i + 1, count - 1)), delay);
    return () => clearTimeout(t);
  }, [playing, index, count, delay]);

  const i = Math.min(index, Math.max(count - 1, 0));
  return { index: i, setIndex, playing, setPlaying, delay, setDelay, count };
}

export type StepPlayer = ReturnType<typeof useStepPlayer>;

export function PlayerControls({ player }: { player: StepPlayer }) {
  const { index, setIndex, playing, setPlaying, delay, setDelay, count } = player;
  const last = count - 1;
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button onClick={() => setIndex(0)} disabled={index === 0} title="First step">⏮</Button>
      <Button onClick={() => setIndex(Math.max(0, index - 1))} disabled={index === 0} title="Previous step">◀</Button>
      <Button
        variant="primary"
        onClick={() => {
          if (index >= last) setIndex(0);
          setPlaying(!playing);
        }}
        disabled={count < 2}
      >
        {playing ? '❚❚ Pause' : '▶ Play'}
      </Button>
      <Button onClick={() => setIndex(Math.min(last, index + 1))} disabled={index >= last} title="Next step">▶</Button>
      <Button onClick={() => setIndex(last)} disabled={index >= last} title="Last step">⏭</Button>
      <span className="text-xs tabular-nums text-stone-600">
        Step {count ? index + 1 : 0} / {count}
      </span>
      <label className="ml-auto flex items-center gap-2 text-xs text-stone-600">
        Speed
        <input
          type="range"
          min={150}
          max={2000}
          step={50}
          value={2150 - delay}
          onChange={(e) => setDelay(2150 - Number(e.target.value))}
          className="w-24 accent-emerald-700"
        />
      </label>
      <input
        type="range"
        aria-label="Scrub through steps"
        min={0}
        max={Math.max(last, 0)}
        value={index}
        onChange={(e) => setIndex(Number(e.target.value))}
        className="w-full accent-emerald-700"
      />
    </div>
  );
}
