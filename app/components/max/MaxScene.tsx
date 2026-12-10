import type { ReactNode } from "react";
import Max, { type Look } from "./Max";
import { INDEPENDENCE } from "./brand";
import s from "./Max.module.css";

// Landing helper: Max waves beside the content (children), with the independence line as visible text beside him. Size follows the viewport.
export default function MaxScene({ children, look }: { children: ReactNode; look?: Look }) {
  return (
    <div className={s.scene}>
      <Max look={look} pose="wave" size="clamp(56px, 9vw, 120px)" />
      <div>
        {children}
        <p className={s.indep}>{INDEPENDENCE}</p>
      </div>
    </div>
  );
}
