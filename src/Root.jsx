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

  // Плавный кинематографичный наезд или отъезд камеры (без резких скачков)
  const isEven = index % 2 === 0;
  const scale = interpolate(
    frame,
    [0, durationInFrames],
    isEven ? [1.0, 1.07] : [1.07, 1.0],
    { extrapolateRight: 'clamp' }
  );

  // Мягкое проявление и затухание кадра (6 кадров = 0.2 сек)
  const opacity = interpolate(
    frame,
    [0, 6, Math.max(7, durationInFrames - 6), durationInFrames],
    [0.35, 1, 1, 0.35],
    { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }
  );

  return (
    <AbsoluteFill style={{ overflow: 'hidden', backgroundColor: 'black' }}>
      <div
        style={{
          width: '100%',
          height: '100%',
          opacity,
          transform: `scale(${scale})`,
          transformOrigin: 'center center',
        }}
      >
        <OffthreadVideo
          src={scene.videoUrl}
          startFrom={scene.startFromFrame}
          playbackRate={scene.playbackRate}
          muted
          style={{
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            filter: 'contrast(1.06) saturate(0.92)',
          }}
        />
      </div>

      {/* Кинематографичная виньетка по краям */}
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
          props.scenes.map(async (scene, idx) => {
            const [audioSec, videoMeta] = await Promise.all([
              getAudioDurationInSeconds(scene.audioUrl),
              getVideoMetadata(scene.videoUrl),
            ]);
            const durationInFrames = Math.max(30, Math.ceil(audioSec * FPS));
            const videoDurationInFrames = Math.max(
              30,
              Math.floor(videoMeta.durationInSeconds * FPS)
            );

            // Если видео короче озвучки (например, 5-сек AI клип), плавно замедляем его вместо повтора
            const playbackRate =
              videoDurationInFrames < durationInFrames
                ? Math.max(0.55, videoDurationInFrames / durationInFrames)
                : 1;

            // Если это длинный сток с Pixabay, смещаем старт, чтобы не брать всегда скучную 0-ю секунду
            const availableOffset = Math.max(0, videoDurationInFrames - durationInFrames - 15);
            const startFromFrame =
              availableOffset > 30 ? Math.min(availableOffset, ((idx * 47) % availableOffset)) : 0;

            return {
              ...scene,
              durationInFrames,
              videoDurationInFrames,
              playbackRate,
              startFromFrame,
            };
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
