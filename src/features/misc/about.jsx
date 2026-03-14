import Layout from "../../components/Layout";
import BruinBidHero from "../../assets/BruinBid.png";

export default function AboutPage() {
  return (
    <Layout title="About BruinBid" subtitle="A bid website exclusively for Bruins!">
      <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
        <div
          style={{
            width: "100%",
            overflow: "hidden",
            borderRadius: 16,
            boxShadow: "0 8px 24px rgba(0,0,0,0.12)",
          }}
        >
          <img
            src={BruinBidHero}
            alt="Screenshot of BruinBid marketplace"
            style={{ display: "block", width: "100%" }}
          />
        </div>
        <p>
          BruinBid is a marketplace where Bruins can post listings, compete in live auctions, and manage
          their balances easily.
        </p>
      </div>
    </Layout>
  );
}
