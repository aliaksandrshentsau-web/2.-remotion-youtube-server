import React from 'react';
import { Composition, Series, OffthreadVideo, Audio, AbsoluteFill } from 'remotion';
import { getAudioDurationInSeconds } from '@remotion/media-utils';

const FPS = 30;

export const DocumentaryVideo = ({ scenes }) => {
  return (
    <AbsoluteFill style={{ backgroundColor: 'black' }}>
      <Series>
        {scenes.map((scene, index) => (
          <Series.Sequence key={index} durationInFrames={scene.durationInFrames}>
            <AbsoluteFill>
              <OffthreadVideo
                src={scene.videoUrl}
                muted
                style={{ width: '100%', height: '100%', objectFit: 'cover' }}
              />
              <Audio src={scene.audioUrl} />
            </AbsoluteFill>
          </Series.Sequence>
        ))}
      </Series>
    </AbsoluteFill>
  );
};

export const RemotionRoot = () => {
  return (
    <Composition
      id="Documentary"
      component={DocumentaryVideo}
      durationInFrames={300}
      fps={FPS}
      width={1920}
      height={1080}
      defaultProps={{ scenes: [] }}
      calculateMetadata={async ({ props }) => {
        const enrichedScenes = await Promise.all(
          props.scenes.map(async (scene) => {
            const audioSec = await getAudioDurationInSeconds(scene.audioUrl);
            const durationInFrames = Math.max(30, Math.ceil(audioSec * FPS));
            return { ...scene, durationInFrames };
          })
        );
        const totalFrames = enrichedScenes.reduce((acc, s) => acc + s.durationInFrames, 0);
        return {
          durationInFrames: Math.max(30, totalFrames),
          props: { scenes: enrichedScenes },
        };
      }}
    />
  );
};
