// The app inside a phone, on the website. It is the real app, not a picture.
import { Compass, Share, SquareArrowOutUpRight } from "lucide-react";
import { Icon } from "../ui/Icon";
import { Page } from "../ui/Page";
import { PhonePreview } from "../ui/PhonePreview";
import css from "./phone.module.css";

export const metadata = { title: "Use it on your phone" };

const STEPS = [
  { icon: Compass, text: "Open this site in Safari." },
  { icon: Share, text: "Tap Share, then Add to Home Screen." },
  { icon: SquareArrowOutUpRight, text: "Open it from the icon." },
];

export default function Phone() {
  return (
    <Page>
      <div className={css.page}>
        <div>
          <h1>Use it on your phone.</h1>
          <p className={css.sub}>This is the real app.</p>
          <ol className={css.steps}>{STEPS.map(({ icon, text }) => <li key={text}><Icon of={icon} size={22} />{text}</li>)}</ol>
        </div>
        <div className={css.phone}><PhonePreview width={320} /></div>
      </div>
    </Page>
  );
}
