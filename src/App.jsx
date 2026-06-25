import { useState, useEffect, useCallback } from "react";
import { GlobalStyles } from "./styles/global";
import { ErrorBoundary } from "./components/ErrorBoundary";
import { LoginScreen } from "./screens/LoginScreen";
import { DashboardScreen } from "./screens/DashboardScreen";
import { RebalancerScreen } from "./screens/RebalancerScreen";
import { AssetDetailScreen } from "./screens/AssetDetailScreen";
import { ReviewScreen } from "./screens/ReviewScreen";
import { HoldingsManagerScreen } from "./screens/HoldingsManagerScreen";

export default function App() {
  const [screen, setScreen] = useState("login");
  const [customer, setCustomer] = useState(null);
  const [focusedAsset, setFocusedAsset] = useState(null);
  const [proposedAlloc, setProposedAlloc] = useState(null);
  const [presetAsset, setPresetAsset] = useState(null);
  const [isPostConfirmHoldings, setIsPostConfirmHoldings] = useState(false);
  const [key, setKey] = useState(0);
  const [assetData, setAssetData] = useState(null);

  useEffect(() => {
    fetch("/api/asset-data")
      .then((r) => r.json())
      .then((data) => setAssetData(data))
      .catch((err) =>
        console.warn("Could not load asset data from server:", err.message)
      );
  }, []);

  const navigate = useCallback((s) => {
    setKey((k) => k + 1);
    setScreen(s);
  }, []);

  // Keyboard: Escape navigates back
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === "Escape") {
        if (screen === "dashboard") navigate("login");
        else if (screen === "rebalance") navigate("dashboard");
        else if (screen === "assetdetail") navigate("dashboard");
        else if (screen === "review") navigate("rebalance");
        else if (screen === "holdings") {
          if (isPostConfirmHoldings) {
            setIsPostConfirmHoldings(false);
            navigate("dashboard");
          } else {
            navigate("rebalance");
          }
        }
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [screen, navigate, isPostConfirmHoldings]);

  return (
    <div className="app" role="application" aria-label="PortfolioIQ wealth management kiosk">
      <GlobalStyles />
      <a href="#main-content" className="skip-link">Skip to content</a>
      <div
        id="main-content"
        key={key}
        className="screen-enter"
        style={{ height: "100%", width: "100%", position: "relative" }}
      >
        {screen === "login" && (
          <ErrorBoundary>
            <LoginScreen
              onLogin={(c) => {
                setCustomer(c);
                navigate("dashboard");
              }}
            />
          </ErrorBoundary>
        )}

        {screen === "dashboard" && customer && (
          <ErrorBoundary>
            <DashboardScreen
              customer={customer}
              onBack={() => navigate("login")}
              onRebalance={() => {
                setPresetAsset(null);
                navigate("rebalance");
              }}
              onAssetClick={(a) => {
                setFocusedAsset(a);
                navigate("assetdetail");
              }}
            />
          </ErrorBoundary>
        )}

        {screen === "rebalance" && customer && (
          <ErrorBoundary>
            <RebalancerScreen
              customer={customer}
              onBack={() => navigate("dashboard")}
              onReview={(alloc) => {
                setProposedAlloc(alloc);
                navigate("review");
              }}
              onManageHoldings={() => {
                setIsPostConfirmHoldings(false);
                navigate("holdings");
              }}
              presetAsset={presetAsset}
            />
          </ErrorBoundary>
        )}

        {screen === "holdings" && customer && (
          <ErrorBoundary>
            <HoldingsManagerScreen
              customer={customer}
              isPostConfirm={isPostConfirmHoldings}
              proposedAlloc={isPostConfirmHoldings ? proposedAlloc : null}
              onBack={() => {
                if (isPostConfirmHoldings) {
                  setIsPostConfirmHoldings(false);
                  navigate("dashboard");
                } else {
                  navigate("rebalance");
                }
              }}
              onSave={() => {
                if (isPostConfirmHoldings) {
                  setIsPostConfirmHoldings(false);
                  navigate("dashboard");
                } else {
                  navigate("rebalance");
                }
              }}
            />
          </ErrorBoundary>
        )}

        {screen === "assetdetail" && focusedAsset && (
          <ErrorBoundary>
            <AssetDetailScreen
              asset={focusedAsset}
              customer={customer}
              assetData={assetData}
              onBack={() => navigate("dashboard")}
              onRebalance={(asset, direction) => {
                setPresetAsset({ ...asset, direction });
                navigate("rebalance");
              }}
            />
          </ErrorBoundary>
        )}

        {screen === "review" && proposedAlloc && (
          <ErrorBoundary>
            <ReviewScreen
              customer={customer}
              proposed={proposedAlloc}
              onBack={() => navigate("rebalance")}
              onConfirm={async () => {
                const newAllocation = proposedAlloc.map((a) => ({
                  class: a.class,
                  pct: Math.round(a.proposed * 10) / 10,
                  value: a.value,
                  color: a.color,
                }));
                const newDate = new Date().toISOString().split("T")[0];
                const snapshot = customer.allocation.map((a) => ({
                  class: a.class,
                  pct: a.pct,
                  value: a.value,
                  color: a.color,
                }));
                try {
                  await fetch("/api/portfolio-state", {
                    method: "POST",
                    headers: { "content-type": "application/json" },
                    body: JSON.stringify({
                      customerId: customer.id,
                      customerName: customer.name,
                      currentAllocation: newAllocation,
                      previousAllocation: snapshot,
                      lastRebalanced: newDate,
                    }),
                  });
                } catch (e) {
                  console.warn(
                    "Could not save portfolio state:",
                    e.message
                  );
                }

                setCustomer((c) => ({
                  ...c,
                  allocation: newAllocation,
                  previousAllocation: snapshot,
                  lastRebalanced: newDate,
                }));

                setIsPostConfirmHoldings(true);
                navigate("holdings");
              }}
            />
          </ErrorBoundary>
        )}
      </div>
    </div>
  );
}