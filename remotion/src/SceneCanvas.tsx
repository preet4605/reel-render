import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { continueRender, delayRender, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';

export interface VideoClockLike {
  setTime: (seconds: number) => void;
  draw: (ctx: CanvasRenderingContext2D, width: number, height: number, timeline?: unknown) => void;
}

export interface SceneCanvasProps {
  videoClock: VideoClockLike;
  timeline: unknown;
}

let fontsPromise: Promise<void> | null = null;

function loadBundledFontsOnce(): Promise<void> {
  if (fontsPromise) return fontsPromise;
  const specs: Array<[string, string, string]> = [
    ['Noto Sans', staticFile('fonts/NotoSans-Regular.ttf'), '400'],
    ['Noto Sans', staticFile('fonts/NotoSans-Bold.ttf'), '700'],
    ['Noto Sans Devanagari', staticFile('fonts/NotoSansDevanagari-Bold.ttf'), '700'],
  ];
  fontsPromise = Promise.all(
    specs.map(async ([family, url, weight]) => {
      try {
        const face = new FontFace(family, `url(${url})`, { weight });
        const loaded = await face.load();
        document.fonts.add(loaded);
      } catch {
        // Don't block rendering if a font fails to load
      }
    }),
  ).then(() => undefined);
  return fontsPromise;
}

export const SceneCanvas: React.FC<SceneCanvasProps> = ({ videoClock, timeline }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const [fontHandle] = useState(() => delayRender('Loading bundled Noto Sans fonts'));
  const [fontsReady, setFontsReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    loadBundledFontsOnce().then(() => {
      if (!cancelled) {
        setFontsReady(true);
        continueRender(fontHandle);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [fontHandle]);

  useLayoutEffect(() => {
    if (!fontsReady) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const tSeconds = frame / fps;
    videoClock.setTime(tSeconds);
    videoClock.draw(ctx, width, height, timeline);
  }, [fontsReady, frame, fps, width, height, videoClock, timeline]);

  return (
    <canvas
      ref={canvasRef}
      width={width}
      height={height}
      style={{
        width: '100%',
        height: '100%',
        display: 'block',
        backgroundColor: '#000',
      }}
    />
  );
};
