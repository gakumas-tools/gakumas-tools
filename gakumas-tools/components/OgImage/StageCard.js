import { Footer, Page, Raised } from "./parts";
import { COLORS, SITE_HOST } from "./theme";

// The stage page's own parameter colors (styles/colors.scss).
const PARAM_COLORS = {
  vocal: "#f23584",
  dance: "#1c85ed",
  visual: "#f7b12e",
};
const PARAMS = ["vocal", "dance", "visual"];
const BAR_WIDTH = 1000;

// A stage's link preview: its name and kind, then its criteria and turns per
// parameter as the stage page's table shows them, over the criteria bar.
// labels: { type, plan, criteria, turns, total, vocal, dance, visual }.
export default function StageCard({ name, labels, criteria, turns, total }) {
  const widths = PARAMS.map((p) => Number(criteria?.[p]) || 0);
  const barTotal = widths.reduce((a, b) => a + b, 0);
  // An Idol Road stage's name already says it is one.
  const tags = [labels.type, labels.plan].filter(
    (tag) => tag && !name.includes(tag),
  );
  return (
    <Page style={{ flexDirection: "column", padding: "30px 56px 26px" }}>
      <Footer size={38} host={SITE_HOST} />
      {/* The panel sits centred in the space under the header. */}
      <div style={{ display: "flex", flexGrow: 1, alignItems: "center" }}>
        <Raised
          radius={24}
          edge={COLORS.edge}
          depth={6}
          style={{
            backgroundColor: COLORS.panel,
            flexDirection: "column",
            padding: "32px 44px",
            width: 1088,
            gap: 26,
          }}
        >
          <div
            style={{
              display: "flex",
              fontSize: name.length > 24 ? 48 : 60,
              fontWeight: 700,
              lineHeight: 1.15,
            }}
          >
            {name}
          </div>
          {tags.length > 0 && (
            <div style={{ display: "flex", gap: 12 }}>
              {tags.map((tag) => (
                <div
                  key={tag}
                  style={{
                    display: "flex",
                    fontSize: 26,
                    fontWeight: 600,
                    color: COLORS.muted,
                    backgroundColor: COLORS.fillMuted,
                    borderRadius: 999,
                    padding: "4px 18px",
                  }}
                >
                  {tag}
                </div>
              ))}
            </div>
          )}
          <div style={{ display: "flex", gap: 20 }}>
            {PARAMS.map((p, i) => (
              <div
                key={p}
                style={{
                  display: "flex",
                  flexDirection: "column",
                  flexGrow: 1,
                  flexBasis: 0,
                  gap: 4,
                }}
              >
                <div
                  style={{
                    display: "flex",
                    fontSize: 28,
                    fontWeight: 700,
                    color: PARAM_COLORS[p],
                  }}
                >
                  {labels[p]}
                </div>
                <div style={{ display: "flex", fontSize: 64, fontWeight: 800 }}>
                  {`${Math.round(widths[i] * 100)}%`}
                </div>
                <div style={{ display: "flex", fontSize: 28, color: COLORS.muted }}>
                  {`${labels.turns} ${turns[i]}`}
                </div>
              </div>
            ))}
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                flexGrow: 1,
                flexBasis: 0,
                gap: 4,
              }}
            >
              <div
                style={{
                  display: "flex",
                  fontSize: 28,
                  fontWeight: 700,
                  color: COLORS.muted,
                }}
              >
                {labels.total}
              </div>
              <div style={{ display: "flex", fontSize: 64, fontWeight: 800 }}>
                {String(total)}
              </div>
              <div style={{ display: "flex", fontSize: 28, color: COLORS.muted }}>
                {labels.turns}
              </div>
            </div>
          </div>
          {barTotal > 0 && (
            <div style={{ display: "flex", gap: 6, width: BAR_WIDTH }}>
              {PARAMS.map((p, i) => (
                <div
                  key={p}
                  style={{
                    display: "flex",
                    height: 18,
                    borderRadius: 9,
                    backgroundColor: PARAM_COLORS[p],
                    width: Math.round(
                      ((BAR_WIDTH - 12) * widths[i]) / barTotal,
                    ),
                  }}
                />
              ))}
            </div>
          )}
        </Raised>
      </div>
    </Page>
  );
}
