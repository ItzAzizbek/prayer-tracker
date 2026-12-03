import { ImageResponse } from "next/og";

/** The app icon: five dots on the path the sun takes across the day. */
export function drawIcon(size: number): ImageResponse {
  const dots = [0.04, 0.28, 0.5, 0.72, 0.96].map((f, i) => {
    const a = Math.PI * f;
    const r = (i === 2 ? 0.075 : 0.058) * size;
    return {
      r,
      x: size * (0.5 - 0.31 * Math.cos(a)),
      y: size * (0.66 - 0.36 * Math.sin(a)),
    };
  });
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          position: "relative",
          background: "#1b1915",
        }}
      >
        {dots.map((d, i) => (
          <div
            key={i}
            style={{
              position: "absolute",
              left: d.x - d.r,
              top: d.y - d.r,
              width: d.r * 2,
              height: d.r * 2,
              borderRadius: d.r,
              background: i === 2 ? "#ecb23e" : "#f3f0e8",
            }}
          />
        ))}
      </div>
    ),
    { width: size, height: size },
  );
}
