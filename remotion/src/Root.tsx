import React from 'react';
import { Composition } from 'remotion';
import timeline from '../../films/fake3d-demo/timeline.json';
import { VideoClock } from '../../films/fake3d-demo/scene.mjs';
import { SceneCanvas } from './SceneCanvas';

const FPS = timeline.fps ?? 30;
const WIDTH = timeline.width ?? 1080;
const HEIGHT = timeline.height ?? 1920;
const DURATION_IN_FRAMES = Math.round((timeline.duration_s ?? 15) * FPS);

const FakeDemoScene: React.FC = () => {
  return <SceneCanvas videoClock={VideoClock} timeline={timeline} />;
};

export const RemotionRoot: React.FC = () => {
  return (
    <>
      <Composition
        id="FakeDemo"
        component={FakeDemoScene}
        durationInFrames={DURATION_IN_FRAMES}
        fps={FPS}
        width={WIDTH}
        height={HEIGHT}
      />
    </>
  );
};
