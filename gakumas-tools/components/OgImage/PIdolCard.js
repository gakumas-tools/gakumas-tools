import { Footer, Page, Raised } from "./parts";
import { COLORS, SITE_HOST } from "./theme";

// A P-idol's link preview: its picture (96×128 in the game files, drawn at
// 1.75×) beside the game's own detail panels of its skill card and P-item.
export const ICON_WIDTH = 168;
export const ICON_HEIGHT = 224;
export const PANEL_WIDTH = 540;
export const PANEL_HEIGHT = 232;

export default function PIdolCard({ icon, panels }) {
  return (
    <Page style={{ flexDirection: "column", padding: "30px 56px 26px" }}>
      <Footer size={38} host={SITE_HOST} />
      <div
        style={{
          display: "flex",
          flexGrow: 1,
          justifyContent: "center",
          alignItems: "center",
          gap: 40,
        }}
      >
        {icon && (
          <Raised
            radius={24}
            edge={COLORS.edge}
            depth={6}
            style={{ backgroundColor: COLORS.panel, overflow: "hidden" }}
          >
            <img src={icon} width={ICON_WIDTH} height={ICON_HEIGHT} />
          </Raised>
        )}
        <Raised
          radius={24}
          edge={COLORS.edge}
          depth={6}
          style={{
            backgroundColor: COLORS.panel,
            padding: 16,
            flexDirection: "column",
            gap: 12,
            overflow: "hidden",
          }}
        >
          {panels.map((src, i) => (
            <img
              key={i}
              src={src}
              width={PANEL_WIDTH}
              height={PANEL_HEIGHT}
              style={{ borderRadius: 10 }}
            />
          ))}
        </Raised>
      </div>
    </Page>
  );
}
