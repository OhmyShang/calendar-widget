import { StoreProvider, useStore } from "./state/store";
import { useGoogleSync } from "./sync/useGoogleSync";
import { Style3a } from "./components/Style3a";
import { Style2a } from "./components/Style2a";
import { Style2b } from "./components/Style2b";

function Widget() {
  const { settings } = useStore();
  useGoogleSync();
  switch (settings.style) {
    case "2a":
      return <Style2a />;
    case "2b":
      return <Style2b />;
    default:
      return <Style3a />;
  }
}

export default function App() {
  return (
    <StoreProvider>
      <div className="cw-shell">
        <Widget />
      </div>
    </StoreProvider>
  );
}
