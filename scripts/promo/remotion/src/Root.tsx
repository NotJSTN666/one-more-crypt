import { Composition, staticFile } from 'remotion';
import { Promo, type PromoProps } from './Promo';

/** The edit (prep.mjs) and the take's marks come from the public dir: the take itself. */
export const Root = () => (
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
