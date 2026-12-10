// The real app inside a phone frame. Put it on any page: <PhonePreview /> or <PhonePreview start="/buyer" width={320} />
import css from "./PhonePreview.module.css";

const SCREEN = { width: 390, height: 780 }; // the app always thinks it runs on a phone of this size

/** `start` is the first page to show, `width` the width of the whole phone in pixels. It brings its own look and needs no other styles. */
export function PhonePreview({ start = "/demo", width = 360 }: { start?: "/demo" | "/join" | "/buyer"; width?: number }) {
  const frame = width * 0.03;
  const scale = (width - 2 * frame) / SCREEN.width;
  return (
    <div className={css.phone} style={{ width, height: SCREEN.height * scale + 2 * frame, padding: frame, borderRadius: width * 0.13 }}>
      <div className={css.screen} style={{ borderRadius: width * 0.1 }}>
        <iframe src={start} title="The app, ready to use" loading="lazy" style={{ width: SCREEN.width, height: SCREEN.height, transform: `scale(${scale})` }} />
      </div>
    </div>
  );
}
