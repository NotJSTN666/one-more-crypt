import { Composition, staticFile } from 'remotion';
import { Promo, type PromoProps } from './Promo';
import { Merch, merchFrames, type MerchProps } from './Merch';

/** The edit (prep.mjs) and the take's marks come from the public dir: the take itself. */
const PromoRoot = () => (
  <Composition
    id="Promo"
    component={Promo}
    fps={30}
    width={1920}
    height={1080}
    durationInFrames={1}
    defaultProps={{} as PromoProps}
    calculateMetadata={async () => {
      const edit = await (await fetch(staticFile('edit.json'))).json();
      const marks = await (await fetch(staticFile('marks.json'))).json();
      return { durationInFrames: edit.frames, props: { edit, track: marks.track } };
    }}
  />
);

/** The merch launch video, vertical; render with --props='{"code":false}' for the cut without the launch code. */
const MerchRoot = () => (
  <>
  <Composition
    id="Merch"
    component={Merch}
    fps={30}
    width={1080}
    height={1920}
    durationInFrames={merchFrames(true)}
    defaultProps={{ code: true } as MerchProps}
    calculateMetadata={({ props }) => ({ durationInFrames: merchFrames(props.code) })}
  />
  {/* the same film, 16:9 for Discord and X */}
  <Composition
    id="MerchWide"
    component={Merch}
    fps={30}
    width={1920}
    height={1080}
    durationInFrames={merchFrames(true)}
    defaultProps={{ code: true, wide: true } as MerchProps}
    calculateMetadata={({ props }) => ({ durationInFrames: merchFrames(props.code) })}
  />
  </>
);

export const Root = () => (
  <>
    <PromoRoot />
    <MerchRoot />
  </>
);
