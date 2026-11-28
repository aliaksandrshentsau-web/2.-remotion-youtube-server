import React from 'react';
import {
  Composition,
  Series,
  OffthreadVideo,
  Audio,
  AbsoluteFill,
  Loop,
  useCurrentFrame,
  useVideoConfig,
  interpolate,
} from 'remotion';
import { getAudioDurationInSeconds, getVideoMetadata } from '@remotion/media-utils';

const FPS = 30;
const BG_MUSIC_URL = "https://res.cloudinary.com/oxzybd7h/video/upload/v1795837860/arctsound-dark-cinematic-documentary-suspense-226709.mp3";

const SceneItem = ({ scene, index }) => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();

  const isEven = index % 2 === 0;
  const scale = interpolate(
    frame,
    [0, durationInFrames],
    isEven ? [1, 1.08] : [1.08, 1],
    { extrapolateRight: 'clamp' }
  );

  return (
    <AbsoluteFill style={{ overflow: 'hidden', backgroundColor: 'black' }}>
      <div
        style={{
          width: '100%',
          height: '100%',
          transform: `scale(${scale})`,
          transformOrigin: 'center center',
        }}
      >
        <Loop durationInFrames={scene.videoDurationInFrames}>
          <OffthreadVideo
            src={scene.videoUrl}
            muted
            style={{
              width: '100%',
              height: '100%',
              objectFit: 'cover',
              filter: 'contrast(1.06) saturate(0.92)',
            }}
          />
        </Loop>
      </div>

      <AbsoluteFill
        style={{
          background:
            'radial-gradient(circle, rgba(0,0,0,0) 55%, rgba(0,0,0,0.55) 100%)',
          pointerEvents: 'none',
        }}
      />

      <Audio src={scene.audioUrl} />
    </AbsoluteFill>
  );
};

export const DocumentaryVideo = ({ scenes, totalFrames, bgMusicFrames }) => {
  return (
    <AbsoluteFill style={{ backgroundColor: 'black' }}>
      <Series>
        {scenes.map((scene, index) => (
          <Series.Sequence key={index} durationInFrames={scene.durationInFrames}>
            <SceneItem scene={scene} index={index} />
          </Series.Sequence>
        ))}
      </Series>

      {BG_MUSIC_URL && bgMusicFrames > 0 && (
        <Loop durationInFrames={bgMusicFrames}>
          <Audio src={BG_MUSIC_URL} volume={0.12} />
        </Loop>
      )}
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
      defaultProps={{ scenes: [], totalFrames: 300, bgMusicFrames: 0 }}
      calculateMetadata={async ({ props }) => {
        const enrichedScenes = await Promise.all(
          props.scenes.map(async (scene) => {
            const [audioSec, videoMeta] = await Promise.all([
              getAudioDurationInSeconds(scene.audioUrl),
              getVideoMetadata(scene.videoUrl),
            ]);
            const durationInFrames = Math.max(30, Math.ceil(audioSec * FPS));
            const videoDurationInFrames = Math.max(
              30,
              Math.floor(videoMeta.durationInSeconds * FPS)
            );
            return { ...scene, durationInFrames, videoDurationInFrames };
          })
        );

        let bgMusicFrames = 0;
        if (BG_MUSIC_URL) {
          try {
            const musicSec = await getAudioDurationInSeconds(BG_MUSIC_URL);
            bgMusicFrames = Math.max(30, Math.floor(musicSec * FPS));
          } catch (e) {
            console.warn('Не удалось загрузить фоновую музыку:', e);
          }
        }

        const totalFrames = Math.max(
          30,
          enrichedScenes.reduce((acc, s) => acc + s.durationInFrames, 0)
        );

        return {
          durationInFrames: totalFrames,
          props: { scenes: enrichedScenes, totalFrames, bgMusicFrames },
        };
      }}
    />
  );
};
