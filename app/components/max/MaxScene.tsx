import type { ReactNode } from "react";
import Max, { type Look } from "./Max";
import s from "./Max.module.css";

// Landing helper: Max waves beside the address field (children). Size follows the viewport.
export default function MaxScene({ children, look }: { children: ReactNode; look?: Look }) {
  return (
    <div className={s.scene}>
      <Max look={look} pose="wave" size="clamp(56px, 9vw, 120px)" />
      <div>{children}</div>
    </div>
  );
}
