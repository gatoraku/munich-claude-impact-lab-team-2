// Throwaway: <script src=".../widget.js" data-partner="chamber-muc" async></script>
(() => {
  const s = document.currentScript, host = new URL(s.src).origin;
  const box = document.getElementById("grant-check") || s.parentNode.insertBefore(Object.assign(document.createElement("div"), { id: "grant-check" }), s);
  const f = document.createElement("iframe");
  f.src = `${host}/embed?partner=${encodeURIComponent(s.dataset.partner || "")}`;
  f.title = "Funding check"; f.loading = "lazy";
  f.style.cssText = "width:100%;min-height:420px;border:0";
  addEventListener("message", (e) => { if (e.origin === host && e.data?.type === "gc:height") f.style.height = e.data.px + "px"; });
  box.appendChild(f);
})();
