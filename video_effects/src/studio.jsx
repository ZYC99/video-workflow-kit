import React, { useLayoutEffect, useRef } from 'react';
import { Composition, Html5Audio, registerRoot, useCurrentFrame, useVideoConfig } from 'remotion';
import { paint } from './paint.mjs';
import music from '../assets/eclipse.m4a';
import bass from '../assets/beats.json';

const make = (w, h) => {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  return canvas;
};
function Eclipse({ text, subtitle }) {
  const canvas = useRef(null),
    cache = useRef(new Map()),
    frame = useCurrentFrame();
  const { width, height, fps, durationInFrames } = useVideoConfig();
  useLayoutEffect(() => {
    const settings = {
      width,
      height,
      fps,
      duration: durationInFrames / fps,
      background: '#030711',
      layers: [{ type: 'eclipse', text, subtitle }],
    };
    paint(
      canvas.current.getContext('2d'),
      settings,
      frame,
      cache.current,
      make,
      Array(48).fill(bass[frame] ?? 0),
    );
  }, [frame, width, height, fps, durationInFrames, text, subtitle]);
  return (
    <>
      <canvas width={width} height={height} ref={canvas} />
      <Html5Audio src={music} />
    </>
  );
}
const Root = () => (
  <Composition
    id="Eclipse"
    component={Eclipse}
    durationInFrames={480}
    width={1920}
    height={1080}
    fps={30}
    defaultProps={{ text: 'ECLIPSE', subtitle: '日 蚀' }}
  />
);
registerRoot(Root);
