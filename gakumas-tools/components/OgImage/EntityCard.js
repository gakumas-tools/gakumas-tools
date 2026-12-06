import { Footer, Page, Raised } from "./parts";
import { COLORS, SITE_HOST } from "./theme";

// A card, P-item or P-drink's link preview: the game's own detail panel
// (name and text as the game shows them), so a posted link shows the entity.
export const DETAIL_WIDTH = 1000;
export const DETAIL_HEIGHT = 430;

export default function EntityCard({ src }) {
  return (
    <Page style={{ flexDirection: "column", padding: "34px 56px 30px" }}>
      <Footer size={38} host={SITE_HOST} />
      <div
        style={{
          display: "flex",
          flexGrow: 1,
          justifyContent: "center",
          alignItems: "center",
        }}
      >
        <Raised
          radius={24}
          edge={COLORS.edge}
          depth={6}
          style={{
            backgroundColor: COLORS.panel,
            padding: 20,
            overflow: "hidden",
          }}
        >
          <img
            src={src}
            width={DETAIL_WIDTH}
            height={DETAIL_HEIGHT}
            style={{ borderRadius: 12 }}
          />
        </Raised>
      </div>
    </Page>
  );
}
