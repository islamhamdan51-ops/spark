"use client";
import { useEffect, useState } from "react";
import QRCode from "qrcode";

export function QRCodeView({ text, size = 280 }: { text: string; size?: number }) {
  const [svg, setSvg] = useState("");
  useEffect(() => {
    let alive = true;
    QRCode.toString(text, { type: "svg", margin: 2, errorCorrectionLevel: "M", color: { dark: "#082A4E", light: "#FFFFFF" } })
      .then((s) => alive && setSvg(s))
      .catch(() => {});
    return () => { alive = false; };
  }, [text]);
  return (
    <div role="img" aria-label="رمز QR للانضمام" style={{ width: size, height: size }}
      className="max-w-full overflow-hidden rounded-card bg-white [&>svg]:h-full [&>svg]:w-full" dangerouslySetInnerHTML={{ __html: svg }} />
  );
}
