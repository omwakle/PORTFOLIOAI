export const Avatar = ({ name, size = 48 }) => {
    const colors = ["#0D9488", "#0EA5E9", "#8B5CF6", "#F59E0B", "#EC4899", "#10B981"];
    const idx = name.charCodeAt(0) % colors.length;
    return (
      <div
        style={{
          width: size,
          height: size,
          borderRadius: size * 0.35,
          background: `${colors[idx]}22`,
          border: `1.5px solid ${colors[idx]}55`,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          fontFamily: "var(--font-display)",
          fontStyle: "italic",
          fontWeight: 400,
          fontSize: size * 0.38,
          color: colors[idx],
          flexShrink: 0,
        }}
      >
        {name
          .split(" ")
          .map((w) => w[0])
          .slice(0, 2)
          .join("")}
      </div>
    );
  };